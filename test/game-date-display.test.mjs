import test from 'node:test';
import assert from 'node:assert/strict';
import {openAtlasRoute,handleAtlas} from '../src/game/atlas.mjs';
import {handleBroker,selectSymbol} from '../src/game/broker.mjs';
import {gameDayStart} from '../src/game/clock-calendar.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
const {MarketPage}=await loadJsx(new URL('../src/ui/exchange.jsx',import.meta.url));
const {AtlasPage}=await loadJsx(new URL('../src/ui/atlas.jsx',import.meta.url));
const atlasPage=state=>renderView(AtlasPage,{state});
const {FinanceBody}=await loadJsx(new URL('../src/ui/finance.jsx',import.meta.url));
import {ECON,initial,nextDay,settle,stockValue,upgrade} from '../src/game/market.mjs';
const {AssetsPage,SettlementSummary}=await loadJsx(new URL('../src/ui/home.jsx',import.meta.url));
import {fmtMoney,symbolIndex} from '../src/game/world.mjs';
import {recordWorkshopShift,workshopWages} from '../src/game/workshop-wages.mjs';
import {householdLedger,householdLedgerTotals,householdSnapshot} from '../src/game/status.mjs';

test('game dates agree across the map, quote screens and report archive',()=>{
  const state={...initial(),day:8,cursor:182,openingDay:5};
  const assets=renderView(AssetsPage,{state});
  const assetsHeader=assets.match(/<header[^>]*>(.*?)<\/header>/s)[1];
  assert.match(assetsHeader,/<h1>자산<\/h1>/);
  assert.doesNotMatch(assetsHeader,/data-act="chat-share"/);
  assert.match(assets,/<section class="st-statement"[^>]*>.*data-act="chat-share" data-kind="assets".*class="st-breakdown"><span>예금<b>/);
  assert.doesNotMatch(assets,/갚을 돈 합계/);
  assert.match(assets,/aria-label="내 순자산 설명" aria-expanded="false".*aria-label="자산 합계 설명" aria-expanded="false"/);
  assert.doesNotMatch(assetsHeader,/Day|KST|\d{2}:\d{2}/);
  assert.match(assets,/<h2>투자<\/h2>.*?<h2>저축 및 소득<\/h2>.*?<h2>갚을 돈<\/h2>/);
  assert.doesNotMatch(assets,/<h2>계좌 잔액<\/h2>/);
  assert.match(assets,/누적 소득<\/dt><dd>0원<\/dd>/);
  assert.doesNotMatch(assets,/보유 종목 분석|내 분석 메모/);
  openAtlasRoute('arden');
  assert.match(atlasPage(state),/게임 정치 일정<\/small><time[^>]*>Day \d+/);
  handleAtlas('atlas-section',{dataset:{value:'news'}},state);
  const coverage=atlasPage(state);
  assert.match(coverage,/<em>Day 4<\/em>/);
  assert.doesNotMatch(coverage,/<em>[월화수목금토일] /);
  const report={
    issuedAt:gameDayStart(7)+60000,
    capturedAt:gameDayStart(7)-120000,
    botRoom:'bot-bid',positions:[],
    trades:[{code:'MOON',at:gameDayStart(7)-60000,qty:1,price:20000,currency:'KRW'}],
  };
  const reportPage=renderView(FinanceBody,{kind:'desk-spy',state,modal:{report}});
  assert.match(reportPage,/발급 · Day 3 00:01/);
  assert.match(reportPage,/Day 2 23:59/);
  assert.match(reportPage,/시작 1일 전 00:01 ~ Day 3/);
  assert.doesNotMatch(reportPage,/2026\.11/);
  const i=symbolIndex.VOLT;
  selectSymbol(i);
  const page=tab=>{
    handleBroker('bk-tab',{dataset:{value:tab}},state);
    return renderView(MarketPage,{state,assetId:i});
  };
  const trading=page('flow');
  assert.match(trading,/<div class="bk-history-summary"><dl class="bk-ohlc">/);
  assert.match(trading,/aria-pressed="true" aria-label="Day 4 가격 범위 보기">Day 4<\/button>/);
  assert.match(trading,/aria-label="Day -1 가격 범위 보기">Day -1<\/button>/);
  assert.match(trading,/aria-label="이전 페이지" disabled=""><i [^>]*class="ico i-down"/);
  assert.match(trading,/aria-label="다음 페이지"><i [^>]*class="ico i-down"/);
  assert.match(trading,/<th scope="row">Day 4/);
  assert.match(trading,/<th scope="row">Day -1<\/th>/);
  assert.doesNotMatch(trading,/<th scope="row">시작 \d+일 전<\/th>/);
  assert.doesNotMatch(trading,/누적 순매수 금액/);
  handleBroker('bk-page',{dataset:{value:'1'}});
  assert.match(page('flow'),/<span aria-live="polite">2 \/ [\d,]+<\/span>/);
  const sentiment=page('sentiment');
  assert.match(sentiment,/<small>Day 1<\/small>/);
  assert.match(sentiment,/<small>Day -1<\/small>/);
  assert.doesNotMatch(sentiment,/<small>[^<]*(시작|마감)[^<]*<\/small>/);
  const info=page('info');
  assert.match(info,/<time class="bk-filing-label" dateTime="\d{4}-\d{2}-\d{2}" aria-hidden="true">Day -?\d+<\/time>/i);
  assert.doesNotMatch(info,/<time class="bk-filing-label"[^>]*>\d{2}\.\d{2}/);
});

test('workshop deposits appear in asset income and the daily report without duplicating old payslips',()=>{
  const state={...initial(),day:2,history:[
    {day:0,bill:{income:114_286},dividends:[{amount:900,currency:'KRW'}]},
    {day:1,bill:{income:345_000,bonus:45_000}},
  ]};
  const income=()=>renderView(AssetsPage,{state}).match(/<h2>저축 및 소득<\/h2>(.*?)<\/section>/)?.[1];
  const dailyPay=1_500,wageLine=value=>'<dt>성과급</dt><dd>'+fmtMoney(value)+'</dd>';
  recordWorkshopShift(state,{id:'test-shift',time:Date.now(),chartId:'signal',pay:dailyPay,accuracy:80,endedEarly:true});
  assert.equal(workshopWages(upgrade(JSON.parse(JSON.stringify(state)))),dailyPay);
  assert.match(income(),/<dt>고정급<\/dt><dd>700,000원<\/dd>.*<dt>누적 소득<\/dt><dd>460,786원<\/dd>/);
  assert.ok(income().includes(wageLine(dailyPay)));
  assert.equal(householdLedger(state).find(row=>row.type==='performance-pay').legs[0].amount,dailyPay);
  settle(state);
  const {workshopPay,depositInterest}=state.history.at(-1).bill;
  assert.equal(workshopPay,dailyPay);
  assert.ok(income().includes(wageLine(dailyPay)));
  assert.ok(income().includes('<dt>누적 소득</dt><dd>'+fmtMoney(459_286+ECON.salary+dailyPay+depositInterest)+'</dd>'));
  nextDay(state);
  assert.ok(income().includes(wageLine(0)));
  const report=day=>renderView(SettlementSummary,{state,day,detailed:true});
  assert.match(report(0),/<dt>이전 소득 입금<\/dt><dd>114,286원<\/dd>/);
  assert.match(report(1),/<dt>고정급 입금<\/dt><dd>300,000원<\/dd><\/div><div><dt>성과급 입금<\/dt><dd>45,000원<\/dd>/);
  assert.ok(report(2).includes('<dt>성과급 입금</dt><dd>'+fmtMoney(dailyPay)+'</dd>'));
  const payRows=householdLedger(state).filter(row=>row.type==='salary'||row.type==='performance-pay');
  assert.deepEqual(payRows.map(({day,title,legs})=>[day,title,legs[0].amount]),[
    [2,'고정급 입금',ECON.salary],[2,'성과급 입금',dailyPay],
    [1,'성과급 입금',45_000],[1,'고정급 입금',300_000],
    [0,'이전 소득 입금',114_286],
  ]);
  assert.ok(payRows[0].seq>payRows[1].seq);
  assert.equal(householdLedgerTotals(payRows).income,459_286+ECON.salary+dailyPay);
  const ledger=renderView(AssetsPage,{state,view:'ledger'});
  assert.match(ledger,/<h3>고정급 입금<\/h3>.*<h3>성과급 입금<\/h3>/);
  assert.doesNotMatch(ledger,/고정급 및 성과급 입금/);
});

test('asset share totals reconcile even when a foreign balance sits just below half a won',()=>{
  const state={...initial(),cash:500_000_000_000,cursor:1};
  state.wallets.USD=389.99;
  const snapshot=householdSnapshot(state);
  assert.equal(snapshot.assetsTotal-snapshot.loanTotal,snapshot.net);
});

test('the asset overview pairs current investment profit with its return and shows dollars at face value',()=>{
  const state=initial(),page=()=>renderView(AssetsPage,{state});
  state.wallets.USD=.08;
  const deposit=page().match(/<details class="st-deposit">(.+?)<\/details>/)?.[1];
  assert.match(deposit,/<summary[^>]*><span>예금<\/span><strong>20,000,000원<\/strong><\/summary>/);
  assert.match(deposit,/<dt>원화 잔액<\/dt><dd[^>]*>20,000,000원<\/dd>/);
  assert.match(deposit,/<dt>외화 잔액<\/dt><dd>\$0\.08<\/dd>/);
  assert.doesNotMatch(page(),/달러 · USD/);
  assert.match(page(),/data-status-return="" class="">0원<\/span>/);
  const item=symbolIndex.VOLT;
  state.holdings[item]=1;
  const value=stockValue(state);
  state.costsKRW[item]=value-2_142;
  const gain=(2_142/state.costsKRW[item]*100).toFixed(2);
  assert.ok(page().includes('class="st-rise">2,142원(+'+gain+'%)</span>'));
  state.costsKRW[item]=value+2_142;
  const loss=(-2_142/state.costsKRW[item]*100).toFixed(2);
  assert.ok(page().includes('class="st-fall">−2,142원('+loss+'%)</span>'));
});
