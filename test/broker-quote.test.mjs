import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {selectSymbol,handleBroker,matchingInstruments,searchInstruments,currentPositions,reg,
  instrumentSectors,sectorOptions,findRows,brokerChange,detailTabs,historyData} from '../src/game/broker.mjs';
import {selectStock} from '../src/game/terminal.mjs';
import {toggleWatch,watch} from '../src/game/discovery.mjs';
import {sentimentBands,sentimentHistory,sentimentIndex,shortValue} from '../src/game/broker-data.mjs';
import {plotChart} from '../src/game/plot.mjs';
import {calculate,defaultStudies} from '../src/game/studies.mjs';
import {chartBars,fundHistoryReady,investorActivity,loadFundHistory,prepareMarketQuotes,quoteInfo,quoteTrend,releaseChartSeries,sessionBars,sourceSessionBars} from '../src/game/tape.mjs';
import {packHistory,unpackHistory,historySignature} from '../src/game/chart-archive-codec.mjs';
import {fundHistoryLoaders} from '../src/game/fund-history/index.mjs';
import {dollarQuote,initial,leveragedPurchaseLock,localRates,placeOrder,position} from '../src/game/market.mjs';
import {exchangeSpread,fxDebitFor,fxQuote,fxRates} from '../src/game/fx.mjs';
import {publicCompanyHistory} from '../src/game/company-filings.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
const {MarketPage,MarketSearchSheet}=await loadJsx(new URL('../src/ui/exchange.jsx',import.meta.url));
const detail=(state,assetId)=>renderView(MarketPage,{state,assetId});
const {ActivityBody,FxBody}=await loadJsx(new URL('../src/ui/accounts.jsx', import.meta.url));
const activityBody=(state,kind)=>renderView(ActivityBody,{state,modal:{kind}});
import {actualTimestamp,civilDate,continuousTradingDay,gameDayStart,marketClock} from '../src/game/clock-calendar.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';
import {fmtMoney,stocks,markets,symbolIndex,previousSession} from '../src/game/world.mjs';
import {instrumentIndustryIds,isSpot} from '../src/game/securities-data.mjs';
import {industryLabels} from '../src/game/industries.mjs';

test('the exchange shows the company stock above twelve ranked listings',()=>{
  const state=initial(),market=detail(state,null);
  const active=stocks.filter(asset=>!asset.archiveOnly);
  const listed=stocks.filter(asset=>!asset.archiveOnly&&asset.kind==='주식');
  const ranked=findRows(state).filter(({a})=>!a.companyStock).slice(0,12);
  const quoted=ranked.filter(({i})=>!leveragedPurchaseLock(state,i)).length;
  const own=market.match(/<section class="bk-own-listing"[^>]*>(.*?)<\/section>/)?.[1];
  assert.equal(listed.length,17);
  assert.match(market,/aria-label="탐색 필터".*id="bk-own-listing-title">자사주<.*종목 <b>29<\/b>/);
  assert.deepEqual([...own.matchAll(/data-live-symbol="(\d+)"/g)].map(([,id])=>Number(id)),[symbolIndex.BTJH]);
  assert.match(own,/class="bk-rank" aria-hidden="true">1<\/span><span class="bk-symbol-art"[^>]*>.*art\/companies\/btjh\.webp.*title="변투지주"/);
  const rankedList=market.match(/id="bk-explore-list">(.*?)<\/div><button type="button" class="bk-show-more"/)?.[1];
  assert.deepEqual([...rankedList.matchAll(/data-live-symbol="(\d+)"/g)].map(([,id])=>Number(id)),ranked.map(row=>row.i));
  assert.equal(rankedList.match(/class="bk-spark"/g).length,quoted);
  assert.match(market,/class="bk-show-more" aria-controls="bk-explore-list" aria-expanded="false">펼치기<\/button>/);
  assert.equal(findRows(state).length,active.length);
  for(const fund of active.filter(asset=>asset.reference)){
    const path='art/companies/'+fund.id+'.webp';
    assert.ok(existsSync(new URL('../public/'+path,import.meta.url)),path);
  }
  assert.match(market,/data-tab="market\/calendar" aria-label="캘린더"/);
  assert.match(market,/aria-label="시장 지수 및 원·달러 환율".*한국지수.*data-act="market-search" aria-haspopup="dialog".*i-search.*aria-label="캘린더"/);
  assert.match(market,/<header class="bk-toolbar view-heading"><div class="bk-index-ticker"/);
  assert.match(market,/aria-label="캘린더".*?<\/button><button[^>]*data-act="shop" aria-haspopup="dialog" aria-label="암시장"[^>]*>.*?i-black-market/);
  assert.doesNotMatch(market,/<h1>거래소<\/h1>/);
  assert.match(market,/class="bk-quote-move bk-\w+ bk-index-change">.*?[\d.]+%<\/span>/);
  assert.match(market,/<h2>보유 종목<\/h2>.*class="bk-empty-hold-cat" aria-hidden="true".*보유한 종목이 없어요/);
  assert.doesNotMatch(market,/bk-product-tabs|data-act="chat-share"|bk-wallet-exchange|<input[^>]*id="bk-search"|거래량순/);
  const calendar=renderView(MarketPage,{state,assetId:null,calendar:true});
  assert.match(calendar,/data-tab="market" aria-label="뒤로가기"/);
  assert.match(calendar,/상장공시.*합병공시.*실적발표/);
  assert.match(calendar,/data-act="calendar-day"[^>]*aria-current="date"[^>]*><strong class="bk-calendar-day-label">Day1<\/strong>.*?<strong class="bk-calendar-day-label">Day2<\/strong>/);
  assert.match(calendar,/이후 일정/);
  assert.doesNotMatch(calendar,/이전 달|다음 달|\d+년 \d+월|bk-search|bk-results|data-act="chat-share"/);
  const firstRow=rankedList;
  const changes=[...firstRow.matchAll(/<small data-live-change=""><span class="bk-quote-move (bk-\w+)">([^]*?)<\/small>/g)];
  assert.equal(changes.length,quoted);
  for(const [,tone,content] of changes){
    assert.doesNotMatch(content,/[+-]\d/);
    if(tone==='bk-flat')assert.doesNotMatch(content,/bk-quote-triangle/);
    else assert.match(content,/bk-quote-triangle[^>]+aria-hidden="true".*?class="bk-sr">(?:상승|하락) <\/span>/);
  }
  assert.ok(firstRow.indexOf('class="bk-spark"')<firstRow.indexOf('data-live-price'));
  assert.match(firstRow,/class="bk-rank" aria-hidden="true">1<\/span><span class="bk-symbol-art"[^>]*>.*?class="country-flag"/);
  assert.doesNotMatch(market,/data-act="favorite"/);
  assert.match(detail(state,symbolIndex.MOON),/data-act="favorite"[^>]+aria-label="달밤물류 관심 추가" aria-pressed="false"><i[^>]+class="ico i-star"/);
  assert.match(market,/<div class="bk-wallet-pair"><button[^>]+data-act="fx" data-value="KRW"[^>]+>.*?<\/button><button[^>]+data-act="fx" data-value="USD"/);
  assert.equal(market.match(/data-act="fx"/g).length,2);
  assert.doesNotMatch(market,/계좌 상세|종목 더 보기|일본|중국|JPY|CNY/);
  assert.ok(listed.every(asset=>asset.formerNames));
  assert.match(market,/클릭파인드 종목 상세[^>]*>.*?art\/companies\/altq\.webp/);
  for(const {a} of ranked){
    if(a.kind!=='주식')continue;
    const label=a.market==='arden'?a.ticker:a.name;
    assert.ok(market.includes('class="bk-instrument-name" title="'+a.name+'"><b>'+label+'</b>'));
  }
  assert.match(detail(state,symbolIndex.FLFX),/<h1 class="bk-symbol-name">플레어폭스<\/h1>/);
  const foreign=renderView(FxBody,{state,modal:{from:'USD',to:'KRW',amount:'50,000'}});
  assert.match(foreign,/data-value="KRW" aria-pressed="true"><img[^>]+src="\/art\/flags\/mora.png"[^>]*>원화로 환전/);
  assert.match(foreign,/aria-label="환전할 금액 \(원화\)" inputMode="numeric" placeholder="환전할 금액"[^>]*value="50,000"[^>]*><span aria-hidden="true">원<\/span>/);
  assert.match(foreign,/class="fx-estimate"><span aria-hidden="true">≈<\/span>/);
  assert.ok(foreign.includes('예상 차감액 </span>'+fmtMoney(fxDebitFor(localRates(state),'USD','KRW',50_000,exchangeSpread(state.mental)),'USD')));
  assert.deepEqual([...foreign.matchAll(/data-act="fx-preset"[^>]*>([^<]+)<\/button>/g)].map(([,label])=>label),
    ['10만','50만','100만','전액']);
  assert.doesNotMatch(foreign,/<select|JPY|CNY|보낼 달러|받을 원화|환전 가능|환전 내역/);
  const exchangeDraft={from:'KRW',to:'USD',amount:''};
  const regular=renderView(FxBody,{state,modal:{...exchangeDraft}});
  const fromOrder=renderView(FxBody,{state,modal:{...exchangeDraft,amount:'123.45',returning:{i:symbolIndex.ARC}}});
  assert.match(fromOrder,/data-value="USD" aria-pressed="true"><img[^>]+src="\/art\/flags\/arden.png"[^>]*>달러로 환전/);
  assert.match(fromOrder,/<label class="fx-input"><span aria-hidden="true">\$<\/span><input[^>]+aria-label="환전할 금액 \(달러\)" inputMode="decimal"[^>]*value="123.45"/);
  const rate=html=>html.match(/id="fx-rate">([^<]+)<\/span>/)?.[1];
  assert.match(rate(regular),/^1달러 = [\d,.]+원$/);
  assert.equal(rate(fromOrder),rate(regular));
  assert.equal(rate(foreign),rate(regular));
  assert.match(regular,/<div class="fx-info"><span id="fx-rate">[^<]+<\/span><span class="fx-fee">수수료 1\.3%<\/span>/);
  assert.match(foreign,/<span class="fx-fee">수수료 1\.3%<\/span>/);
  const undiscounted=renderView(FxBody,{state:{...state,mental:0},modal:{...exchangeDraft}});
  assert.match(undiscounted,/<span class="fx-fee">수수료 1\.5%<\/span>/);
  assert.doesNotMatch(fromOrder,/적용 환율|환전 비용|매수 부족액|환전하고 주문으로/);
  const preset=renderView(FxBody,{state,modal:{...exchangeDraft,sourceAmount:100_000}});
  const converted=fxQuote(localRates(state),'KRW','USD',100_000,exchangeSpread(state.mental));
  assert.ok(preset.includes('value="'+converted.received.toFixed(2)+'"'));
  assert.ok(preset.includes('예상 차감액 </span>100,000원'));
});

test('the company stock has fifteen years of lower-volatility market history',()=>{
  const state=startLive(null,Date.parse('2026-12-05T16:00:00+09:00'));
  const index=symbolIndex.BTJH;
  const days=chartBars(state,index,'D'),months=chartBars(state,index,'M'),years=chartBars(state,index,'Y');
  const fullHistory=chartBars(state,index,'A');
  assert.equal(civilDate(days[0].day),'2011-12-16');
  assert.equal(civilDate(days.at(-1).day),'2026-12-19');
  assert.equal(months.length,181);
  assert.deepEqual(years.map(bar=>civilDate(bar.day).slice(0,4)),Array.from({length:16},(_,i)=>String(2011+i)));
  assert.deepEqual(fullHistory,years.map(bar=>({...bar,bucket:'Y'})));
  assert.equal(days.at(-1).c,quoteInfo(state,index).price);
  const averageRange=bars=>bars.reduce((sum,{h,l,o})=>sum+(h-l)/o,0)/bars.length;
  assert.ok(averageRange(days.filter(bar=>bar.day<0))<.035);
  assert.ok(averageRange(days.filter(bar=>bar.day>=0&&!bar.partial))<.045);
});

test('the USD reading reflects the exchange midpoint and change since the preceding game day',()=>{
  const state=startLive(null,actualTimestamp(gameDayStart(32)+10*3_600_000));
  const previous=marketClock(state,-1),comparison=fxRates(previous.day,previous.cursor).USD;
  const quote=dollarQuote(state);
  assert.equal(quote.price,localRates(state).USD);
  assert.equal(quote.pct,100*(quote.price/comparison-1));
  syncLiveClock(state,actualTimestamp(gameDayStart(32)+16*3_600_000));
  assert.notEqual(dollarQuote(state).price,quote.price);
  assert.equal(dollarQuote(state).pct,100*(localRates(state).USD/comparison-1));
});

test('holdings use the quote rows and show the share of total holdings by market, independent of purchase cost',()=>{
  const state=initial();
  for(const [code,qty] of [['MOON',3],['ARC',2],['NOVA',1],['BIT',0.01],['CROWN',1]]){
    const i=symbolIndex[code];
    state.holdings[i]=qty;
    state.costsKRW[i]=1_000_000;
  }
  const positions=currentPositions(state);
  const html=detail(state,null),held=html.slice(html.indexOf('class="bk-hold-groups"'),html.indexOf('class="bk-explore"'));
  assert.doesNotMatch(held,/bk-fold|aria-expanded|bk-spark/);
  for(const [id,label,weight] of [['domestic','국내증권',9],['overseas','해외증권',87],['coin','코인',0],['archive','이전 보유분',4]]){
    const rows=positions.filter(p=>reg(p.a)===id);
    const group=held.match(new RegExp('aria-labelledby="bk-hold-'+id+'">(.*?)<\\/section>'))?.[1];
    assert.ok(group?.includes(label+' <span class="bk-sr">평가액 비중 </span><b>'+weight+'%</b>'));
    assert.equal(group.match(/class="bk-listrow"/g).length,rows.length);
    for(const {i} of rows)assert.ok(group.includes('data-live-holding="'+i+'"'));
  }
});

test('holding groups share leftover percentage points without exceeding 100 percent',()=>{
  const state=initial();
  // Independent rounding would show 34%, 34%, and 33%.
  for(const [code,targetValue] of [['MOON',335_100_000],['ARC',337_200_000],['BIT',327_700_000]]){
    const i=symbolIndex[code];
    state.holdings[i]=1;
    state.holdings[i]=Math.round(targetValue/position(state,i).valueKRW);
  }
  const html=detail(state,null);
  const weights=[...html.matchAll(/id="bk-hold-(\w+)"><span>[^<]*<span class="bk-sr">평가액 비중 <\/span><b>(\d+)%<\/b>/g)];
  assert.deepEqual(weights.map(([,id,weight])=>[id,Number(weight)]),[['domestic',33],['overseas',34],['coin',33]]);
});

test('search opens as its own dialog and finds listings by their new or former names and tickers',()=>{
  const dialog=renderView(MarketSearchSheet,{state:initial()});
  assert.match(dialog,/role="dialog" aria-modal="true".*종목 검색.*id="bk-search"/);
  const cases=[
    ['HARB',['웨일라인','Whale Line','고래해운','웨스트헤이븐 시핑','WHVN']],
    ['AMIDX',['메리디언 미국 ETF','MAMX']],
    ['HRIDX',['한강 코리아 ETF','482260']],
    ['WFBK',['필드라인','필드라인 뱅크']],
    ['BTJH',['변투지주','009680']],
    ['ARCI2',['노스스타 인버스 2X','노스스타칩스인버스2x']],
    ['ARCL3',['노스스타 3X','노스스타 칩스 레버리지 3X']],
    ['BIT',['냥이코인']],
  ];
  for(const [code,queries] of cases){
    for(const value of queries)assert.deepEqual(searchInstruments(value).map(({a})=>a.code),[code]);
  }
  for(const [name,codes] of [
    ['노스스타',['ARC','ARCL3','ARCI2']],
    ['한국지수',['MOR2','MORI','HRIDX']],['미국지수',['AMIDX','USL2','USI2']],
  ])assert.deepEqual(searchInstruments(name).map(({a})=>a.code),codes);
  assert.deepEqual(searchInstruments('   '),[]);
  assert.deepEqual(searchInstruments('국고채 3년'),[]);
  assert.match(detail(initial(),symbolIndex.ARCI2),/<h1 class="bk-symbol-name">노스스타 인버스 2X<\/h1>/);
});

test('the exchange uses icon filters and separates stock venues and ETF types',()=>{
  const state=initial();
  const market=detail(state,null);
  assert.match(market,/aria-label="탐색 필터">.*i-market-grid.*>전체<.*>국내주식<.*>해외주식<.*>ETF<.*>코인<.*class="ico i-star"><\/i><span>즐겨찾기</);
  assert.match(market,/data-value="domestic"[^>]*><i[^>]*class="ico i-market-domestic"><\/i><span>국내주식<\/span>/);
  assert.match(market,/<h2>탐색<\/h2><div class="bk-selects">.*id="bk-sector".*id="bk-sort"/);
  assert.doesNotMatch(market,/aria-label="ETF 종류"|모든 시장|>관심<|>채권<|>옵션</);
  try{
    for(const [group,domestic] of [['domestic',true],['overseas',false]]){
      handleBroker('bk-group',{dataset:{value:group}});
      const expected=stocks.filter(asset=>!asset.archiveOnly&&asset.kind==='주식'&&(asset.market==='mora')===domestic);
      assert.deepEqual(matchingInstruments().map(({a})=>a),expected);
    }
    handleBroker('bk-group',{dataset:{value:'fund'}});
    const funds=detail(state,null);
    assert.match(funds,/aria-label="ETF 종류">.*>지수<.*>레버리지<.*>인버스</);
    assert.match(funds,/title="한국지수"><b>한국지수<\/b>/);
    assert.match(funds,/title="미국지수"><b>미국지수<\/b>/);
    assert.doesNotMatch(funds,/MAMX|한강 코리아 ETF/);
    for(const [type,codes] of [
      ['index',['HRIDX','AMIDX']],
      ['leverage',['MOR2','USL2','BMEML2','ARCL3','HZMAL2']],
      ['inverse',['MORI','USI2','BMEMI2','ARCI2','HZMAI3']],
    ]){
      handleBroker('bk-fund',{dataset:{value:type}});
      assert.deepEqual(matchingInstruments().map(({a})=>a.code),codes);
    }
    handleBroker('bk-fund',{dataset:{value:'leverage'}});
    const selected=detail(state,null);
    const rows=[...selected.matchAll(/<button type="button" class="bk-instrument"[^>]*data-id="(\d+)"[^>]*>.*?<\/button>/g)];
    for(const [fund,company] of [['BMEML2','백산칩'],['ARCL3','노스스타'],['HZMAL2','대시 EV']]){
      const row=rows.find(([,id])=>Number(id)===symbolIndex[fund])?.[0];
      assert.match(row,/data-locked="".*?class="ico i-lock bk-symbol-lock"/);
      assert.ok(row.includes(company+' 천만 원 이상 구매시 해금</span>'));
      assert.doesNotMatch(row,/bk-spark|data-live-price|data-live-change/);
    }
    for(const name of ['MOR2','USL2']){
      const row=rows.find(([,id])=>Number(id)===symbolIndex[name])?.[0];
      assert.match(row,/bk-spark.*data-live-price.*data-live-change/);
    }
    const lockedDetail=detail(state,symbolIndex.BMEML2);
    assert.match(lockedDetail,/class="bk-locked-order".*백산칩 천만 원 이상 구매시 해금/);
    assert.doesNotMatch(lockedDetail,/data-act="trade" data-side="buy"/);
    handleBroker('bk-group',{dataset:{value:'coin'}});
    assert.deepEqual(matchingInstruments().map(({a})=>a.code),['BIT']);
    assert.match(detail(state,null),/냥이코인 종목 상세[^>]*>.*?class="bk-badge-art bk-pixel-mark" src="\/art\/companies\/nyan\.webp"/);
    assert.ok(stocks.filter(asset=>asset.bond||asset.option).every(asset=>asset.archiveOnly));
  }finally{
    handleBroker('bk-group',{dataset:{value:'all'}});
    handleBroker('bk-fund',{dataset:{value:'index'}});
  }
});

test('market-cap ordering compares shares, ETF units and circulating coins in the same currency',()=>{
  const state=initial(),rates=localRates(state);
  assert.equal(brokerChange({id:'bk-sort',value:'cap'}),true);
  try{
    assert.match(detail(state,null),/<option value="cap" selected="">시가총액순<\/option>/);
    const rows=findRows(state);
    for(const {a,i,q,marketCap} of rows){
      const units=a.reference?a.units:isSpot(a)?a.circulating:publicCompanyHistory(i,state).current?.shares.end??a.shares;
      const expected=Number.isFinite(q.price)&&q.price>0?q.price*units*rates[a.currency]:null;
      assert.equal(marketCap,expected,a.code);
    }
    const order=rows.map(({marketCap})=>marketCap);
    assert.deepEqual(order,order.slice().sort((a,b)=>(b??-1)-(a??-1)));
    const funds=rows.filter(({a})=>a.reference&&a.factor<0);
    assert.ok(funds.length);
    handleBroker('bk-group',{dataset:{value:'fund'}});
    handleBroker('bk-fund',{dataset:{value:'inverse'}});
    assert.deepEqual(findRows(state).map(({a})=>a.code),funds.map(({a})=>a.code));
  }finally{
    handleBroker('bk-group',{dataset:{value:'all'}});
    handleBroker('bk-fund',{dataset:{value:'index'}});
    brokerChange({id:'bk-sort',value:'turn'});
  }
});

test('an ETF opens its own price archive without changing the live quote or loading another fund',async()=>{
  const state=initial(),index=symbolIndex.MOR2,other=symbolIndex.AMIDX;
  const quote=quoteInfo(state,index);
  assert.equal(fundHistoryReady(index),false);
  assert.equal(fundHistoryReady(symbolIndex.MOON),true);
  selectSymbol(index);selectStock(index);
  assert.match(detail(state,index),/이전 시세를 불러오는 중/);

  const loading=loadFundHistory(index);
  assert.equal(loadFundHistory(index),loading);
  await loading;

  assert.equal(fundHistoryReady(index),true);
  assert.equal(fundHistoryReady(other),false);
  assert.deepEqual(quoteInfo(state,index),quote);
  assert.ok(chartBars(state,index,'D')[0].day<0);
  assert.match(detail(state,index),/id="terminal-plot"/);
});

test('ETF archive compression preserves the previous format’s prices, volume and turnover',()=>{
  const start=174,legacy='A8gBrAKWAfoBGJ5C';
  const first={day:-2,step:start,key:-402,partial:false,o:1,h:1.5,l:.75,c:1.25,v:12,pv:14.13};
  assert.deepEqual(unpackHistory(legacy,start),[first]);
  const later={...first,day:-1,key:-114,o:1.23,h:1.28,l:1.17,c:1.18,v:10,pv:3599/300};
  const rows=[first,later];
  assert.deepEqual(unpackHistory(packHistory(rows),start),rows);
  assert.throws(()=>unpackHistory(legacy.slice(0,8),start),/Incomplete candle history/);
});

test('evicting live sessions and closing a chart preserves historical fund candles and quotes',()=>{
  const state=startLive(null,actualTimestamp(Date.UTC(2026,11,22,10,17,10)));
  const day=marketClock(state).day,index=symbolIndex.MOR2;
  const members=stocks[index].reference.map(code=>symbolIndex[code]);
  prepareMarketQuotes(state,[...members,index]);
  const quote=quoteInfo(state,index);
  const older=sourceSessionBars(day-5,index);
  const frames=['T','1','10','D'];
  const before=frames.map(tf=>chartBars(state,index,tf));

  for(let d=day+1;d<=day+6;d++)sourceSessionBars(d,index);
  releaseChartSeries();

  const reconstructed=sourceSessionBars(day-5,index);
  assert.notEqual(reconstructed,older);
  assert.deepEqual(reconstructed,older);
  assert.deepEqual(quoteInfo(state,index),quote);
  assert.deepEqual(frames.map(tf=>chartBars(state,index,tf)),before);
});

test('an incomplete ETF archive falls back to historical tape prices',async t=>{
  const state=initial(),index=symbolIndex.CLIDX,signature=historySignature(stocks[index],stocks,markets);
  const original=chartBars(state,index,'D');
  t.mock.method(fundHistoryLoaders,'CLIDX',async()=>({default:[signature,'v2:gA==']}));
  await loadFundHistory(index);
  assert.deepEqual(chartBars(state,index,'D'),original);
});

test('favorites lists the saved stock, ETF and coin and updates when a star is removed',()=>{
  const state=initial(),saved=[...watch],codes=['MOON','MOR2','BIT'];
  watch.clear();
  try{
    handleBroker('bk-group',{dataset:{value:'favorites'}});
    assert.match(detail(state,null),/즐겨찾기에 추가한 종목이 없어/);
    for(const code of codes)toggleWatch(code);
    assert.deepEqual(new Set(matchingInstruments().map(({a})=>a.code)),new Set(codes));
    const html=detail(state,null);
    assert.match(html,/data-value="favorites" aria-pressed="true"/);
    assert.doesNotMatch(html,/id="bk-sector"/);
    const listed=[...html.matchAll(/class="bk-instrument"[^>]*data-id="(\d+)"/g)].map(([,id])=>stocks[id].code);
    assert.deepEqual(new Set(listed),new Set(codes));
    toggleWatch('MOR2');
    assert.deepEqual(new Set(matchingInstruments().map(({a})=>a.code)),new Set(['MOON','BIT']));
  }finally{
    handleBroker('bk-group',{dataset:{value:'all'}});
    watch.clear();
    for(const code of saved)watch.add(code);
  }
});

test('the chart mode shares a row with drawing and indicator controls above the plot',()=>{
  const state=initial(),i=symbolIndex.CORL;
  selectSymbol(i);selectStock(i);
  const chart=detail(state,i);
  assert.match(chart,/bk-symbol-name">세이와소재<\/h1><span class="bk-ticker">.*?4183<\/span>/);
  assert.doesNotMatch(chart,/bk-en|bk-conversion|bk-badge-art|Seiwa Materials/);
  assert.ok(chart.indexOf('class="bk-quote"')<chart.indexOf('class="bk-detail-controls"'));
  assert.ok(chart.indexOf('bk-detail-tabs')<chart.indexOf('chart-tools-row'));
  assert.ok(chart.indexOf('chart-tools-row')<chart.indexOf('id="candle-inspect"'));
  assert.match(chart,/class="candle-inspect"[^>]* hidden="">/);
  assert.match(chart,/aria-labelledby="candle-inspect-title"[^>]*>.*?id="candle-inspect-title">선택한 구간의 가격<\/b>/);
  assert.match(chart,/class="chart-tools-row"><div class="ui-inset-switch chart-mode" role="group" aria-label="차트 유형" data-mode="candle">.*?data-value="line"[^>]*aria-label="선 차트"[^>]*><svg.*?<\/svg><\/button>.*?data-value="candle"[^>]*aria-label="봉 차트"[^>]*><svg.*?<\/svg><\/button><\/div><div class="analysis-toolbar".*?data-act="draw-settings".*?data-act="study-settings".*?<\/div><\/div>.*?id="terminal-plot"/);
  assert.match(chart,/class="tf-tabs".*?class="bk-friend-activity".*?class="ico i-users"><\/i>친구 동향<\/h2>.*?bk-friend-track/);
  assert.doesNotMatch(chart,/bk-friend-list|투자자 동향/);
  assert.doesNotMatch(chart,/SMA 60|선택 봉의 지표 수치/);
  handleBroker('bk-tab',{dataset:{value:'info'}},state);
  assert.doesNotMatch(detail(state,i),/id="candle-inspect"/);
});

test('the exchange combines flow and prices in that order and paginates six prices at a time',()=>{
  const state=initial(),i=symbolIndex.MOON;
  selectSymbol(i);
  assert.deepEqual(detailTabs.map(([,label])=>label),['차트','탐욕','거래 동향','종목정보']);
  handleBroker('bk-tab',{dataset:{value:'flow'}});
  const first=detail(state,i);
  assert.match(first,/id="bk-flow-heading">투자자 동향<\/h2>.*id="bk-history-heading">시세<\/h2>/);
  assert.match(first,/<th scope="col">외국인<\/th>/);
  assert.deepEqual([...first.matchAll(/data-act="bk-period"[^>]*>([^<]+)<\/button>/g)].map(match=>match[1]),
    ['5분','일별','주별','월별']);
  assert.doesNotMatch(first,/모의 수급 집계 기준/);
  assert.equal(first.match(/data-act="bk-bar"/g).length,6);
  const {subset:firstPage,data}=historyData(state,i);
  assert.deepEqual(firstPage.map(bar=>bar.key),data.slice(-6).reverse().map(bar=>bar.key));
  handleBroker('bk-page',{dataset:{value:'1'}});
  assert.equal(detail(state,i).match(/data-act="bk-bar"/g).length,6);
  assert.deepEqual(historyData(state,i).subset.map(bar=>bar.key),data.slice(-12,-6).reverse().map(bar=>bar.key));
  handleBroker('bk-period',{dataset:{value:'M'}});
  assert.equal(historyData(state,i).subset[0].key,chartBars(state,i,'M').at(-1).key);
  handleBroker('bk-period',{dataset:{value:'W'}});
  assert.equal(historyData(state,i).subset[0].key,chartBars(state,i,'W').at(-1).key);
  const overseas=symbolIndex.ARC;
  selectSymbol(overseas);
  handleBroker('bk-tab',{dataset:{value:'flow'}});
  assert.match(detail(state,overseas),/<th scope="col">개인<\/th><th scope="col">기관<\/th><\/tr>/);
  assert.doesNotMatch(detail(state,overseas),/외국인/);
  selectSymbol(i);
});

test('the fear and greed index accounts for this instrument’s volatility and longer trend',()=>{
  const daily=values=>values.map(c=>({c}));
  const priceOnly=values=>sentimentIndex(daily(values),{buy:50,sell:50}).score;
  const flat=Array(22).fill(100);
  assert.equal(priceOnly(flat),50);
  const isolatedLoss=priceOnly([...flat.slice(1),95]);
  assert.ok(isolatedLoss>=25&&isolatedLoss<45);
  assert.ok(priceOnly([...flat.slice(1).map((_,i)=>i%2===0?100:108),95])>isolatedLoss);
  assert.ok(priceOnly(flat.map((_,i)=>100*.974**i))<=24);
  assert.ok(priceOnly(flat.map((_,i)=>100*1.026**i))>=76);
  assert.equal(sentimentIndex([],{buy:1,sell:0}).score,50);
  assert.equal(sentimentIndex([],{buy:0,sell:0}).score,null);
  const arc=symbolIndex.ARC,replay=startLive(null,actualTimestamp(Date.UTC(2026,11,16,14,1,48)));
  const quote=quoteInfo(replay,arc);
  assert.equal(quote.price,196.68);
  assert.equal(quote.change,-10.25);
  assert.equal(sentimentIndex(chartBars(replay,arc,'D'),investorActivity(replay,arc)).score,55);
  for(let score=0;score<=100;score++)assert.equal(sentimentBands.filter(band=>score>=band.min&&score<=band.max).length,1);

  const state=initial(),i=symbolIndex.MOON;
  selectSymbol(i);
  handleBroker('bk-tab',{dataset:{value:'sentiment'}});
  const screen=detail(state,i);
  assert.match(screen,/role="meter"[^>]*aria-label="공포·탐욕 지수"[^>]*aria-valuenow="\d+"/);
  assert.equal(screen.match(/class="bk-sentiment-label"/g).length,5);
  assert.equal(screen.match(/class="bk-sentiment-label" data-active=""/g).length,1);
  assert.match(screen,/<canvas class="bk-sentiment-dial" [^>]*aria-hidden="true"><\/canvas>/);
  const scale=screen.match(/class="bk-sentiment-ticks">(.*?)<\/div>/)[1];
  assert.deepEqual([...scale.matchAll(/>(\d+)<\/span>/g)].map(([,value])=>Number(value)),[0,25,50,75,100]);
  assert.match(screen,/<h2>공포·탐욕 지수<\/h2><span class="term-label" data-icon-only="true"><button[^>]*aria-label="공포·탐욕 지수 설명"/);
  assert.match(screen,/class="bk-sentiment-history" aria-label="최근 거래일 마감 지수"/);
  assert.equal(screen.match(/class="bk-sentiment-history-score"/g).length,5);
  assert.doesNotMatch(screen,/bk-sentiment-card|bk-sentiment-steps/);
  selectSymbol(i);
});

test('the daily sentiment history uses the five completed sessions and their own closing readings',()=>{
  const state={...initial(),day:continuousTradingDay+2,cursor:60},i=symbolIndex.MOON;
  const daily=chartBars(state,i,'D');
  assert.equal(daily.at(-1).partial,true);
  const history=sentimentHistory(state,i,daily);
  const completed=daily.slice(-6,-1).reverse();
  assert.deepEqual(history.map(({day})=>day),completed.map(({day})=>day));
  for(const reading of history){
    const position=daily.findIndex(bar=>bar.day===reading.day);
    const activity=investorActivity({day:reading.day,cursor:288,phase:'closed',ritualEvents:state.ritualEvents},i);
    assert.equal(reading.score,sentimentIndex(daily.slice(0,position+1),activity).score);
  }
  const later={...state,cursor:120};
  assert.deepEqual(sentimentHistory(later,i,chartBars(later,i,'D')),history);
});

test('large monetary amounts retain their currency and decimal precision',()=>{
  assert.equal(shortValue(3936096,'원'),'393.61만원');
  assert.equal(shortValue(124092000000,'',1),'1,240.9억');
});

test('quote detail chips share the exchange filter sectors and cap multi-sector companies at three',()=>{
  const state=initial();
  for(const [code,labels] of [['WFBK',['금융']],['HZMA',['자동차','에너지·전력']],['HZMAI3',['자동차','에너지·전력']]]){
    const i=symbolIndex[code];
    selectSymbol(i);selectStock(i);
    const header=detail(state,i).match(/class="bk-title-line">.*?<\/div>/)[0];
    assert.ok(header.includes(code+'</span><span class="bk-ticker bk-topic"'));
    assert.deepEqual([...header.matchAll(/class="bk-ticker bk-topic"[^>]*>([^<]+)/g)].map(match=>match[1]),labels);
  }
  const electric=stocks[symbolIndex.HZMA];
  assert.deepEqual(instrumentSectors({...electric,industryIds:['banking','insurance','cloud','automotive','power']},state.day),
    [['finance','금융'],['tech','기술·통신'],['auto','자동차']]);
  try{
    assert.ok(brokerChange({id:'bk-sector',value:'energy'}));
    assert.ok(findRows(state).some(({a})=>a.code==='HZMA'));
    assert.ok(sectorOptions(matchingInstruments()).some(([id,label])=>id==='energy'&&label==='에너지·전력 (3)'));
  }finally{brokerChange({id:'bk-sector',value:'all'});}
  for(const asset of stocks){
    const ids=instrumentIndustryIds(asset,continuousTradingDay);
    if(asset.kind==='주식')assert.ok(ids.length,asset.code);
    assert.equal(new Set(ids).size,ids.length,asset.code);
    assert.ok(ids.every(id=>Object.hasOwn(industryLabels,id)),asset.code);
  }
  const bank=symbolIndex.WFBK;
  selectSymbol(bank);selectStock(bank);
  handleBroker('bk-tab',{dataset:{value:'info'}},state);
  const bankInfo=detail(state,bank);
  assert.match(bankInfo,/자기자본비율/);
  assert.doesNotMatch(bankInfo,/게임 내 공시/);
});

test('quote reuse follows the market clock across players and refreshes live volume',()=>{
  const day=8,i=symbolIndex.MOON,start=gameDayStart(day)+9*3_600_000;
  const state=startLive(null,actualTimestamp(start));
  const opening=quoteInfo(state,i);
  const otherPlayer={...state,cash:1234,holdings:state.holdings.map(()=>1)};
  const theirQuote=quoteInfo(otherPlayer,i);
  assert.deepEqual(theirQuote,opening);
  theirQuote.price=-1;
  assert.deepEqual(quoteInfo(state,i),opening);
  syncLiveClock(state,actualTimestamp(start+59_000));
  assert.ok(quoteInfo(state,i).volume>opening.volume);
  assert.deepEqual(quoteInfo(otherPlayer,i),opening);
});

test('continuous listings show regular buy and sell actions without the market-hours badge',()=>{
  const day=continuousTradingDay+1,at=hour=>actualTimestamp(gameDayStart(day)+hour*3600000);
  const state=startLive(null,at(18)),i=symbolIndex.MOON;
  selectSymbol(i);selectStock(i);
  assert.equal(handleBroker('bk-tab',{dataset:{value:'book'}},state),false);
  assert.match(detail(state,i),/전일 대비/);
  assert.match(detail(state,i),/data-act="trade" data-side="sell"[^>]*>판매하기<\/button>.*?data-act="trade" data-side="buy"[^>]*>구매하기<\/button>/);
  assert.doesNotMatch(detail(state,i),/data-value="book"|bk-bookrow|time-sheet|장 마감|매수 예약|거래량/);

  assert.equal(placeOrder(state,i,1,1),'');
  assert.doesNotMatch(detail(state,i),/bk-order-held|주문 내역 ›/);
  assert.match(activityBody(state,'orders'),/data-status="대기">체결 대기<\/span>.*data-act="trade"[^>]*>주문 수정/);
  handleBroker('bk-tab',{dataset:{value:'flow'}},state);
  assert.doesNotMatch(detail(state,i),/거래량/);

  const archived=symbolIndex.KGEO;
  selectSymbol(archived);selectStock(archived);
  assert.match(detail(state,archived),/이전 상장 종목/);
  assert.doesNotMatch(detail(state,archived),/data-act="trade"/);
});

test('a selected candle exposes its period without adding an axis or space under the chart',()=>{
  globalThis.window={devicePixelRatio:2};
  const state={...initial(),day:8,cursor:180};
  const i=symbolIndex.VOLT;
  const params=defaultStudies();
  const labels=[],outlines=[];
  const ctx=new Proxy({
    measureText:text=>({width:Array.from(text).length*8}),
    fillText(text){labels.push(text);},
    roundRect(x,y,w,h,r){outlines.push({x,y,w,h,r});},
  },{get:(o,k)=>k in o?o[k]:()=>{}});
  const canvas={isConnected:true,clientWidth:300,style:{},getContext:()=>ctx};
  const patterns={Y:/^\d{4}년$/,M:/^\d{4}\.\d{2}$/,W:/^\d{4}\.\d{2}\.\d{2} 주$/,D:/^\d{4}\.\d{2}\.\d{2}$/};
  for(const [tf,pattern] of Object.entries(patterns)){
    const bars=chartBars(state,i,tf);
    const model={bars,tf,data:calculate(bars,params),params,fills:new Map(),digits:0};
    const view={count:24,offset:0,selected:null,drawings:[]};
    assert.equal(plotChart(canvas,model,view).selectedDate,null);
    for(const selected of [Math.max(0,bars.length-21),Math.max(0,bars.length-9),bars.length-1]){
      labels.length=0;outlines.length=0;view.selected=selected;
      const metric=plotChart(canvas,model,view);
      assert.match(metric.selectedDate,pattern);
      assert.equal(metric.height,metric.priceH+metric.volumeH);
      assert.ok(labels.length>0&&labels.every(text=>/^최[고저]/.test(text)));
      assert.equal(outlines.length,1);
      const {x,y,w,h,r}=outlines[0],bar=bars[metric.chosen];
      assert.ok(Math.abs(x+w/2-(metric.left+(metric.chosen-metric.start+.5)*metric.unit))<.001);
      assert.ok(r>0&&metric.valueAt(y)>=bar.h&&metric.valueAt(y+h)<=bar.l);
    }
  }
});

test('row trends carry previous-session closes into opening and end at the observed trade',()=>{
  const day=8,i=symbolIndex.MOON,prior=previousSession(stocks[i].market,day);
  const at=minute=>actualTimestamp(gameDayStart(day)+minute*60_000+26000);
  const state=startLive(null,at(8*60));
  const previous=sessionBars(prior,i);
  const before=quoteTrend(state,i);
  assert.deepEqual(before,previous.slice(-24).map(b=>b.c));
  assert.equal(quoteTrend(state,i),before);
  syncLiveClock(state,at(9*60+12));
  const rows=sessionBars(day,i),quote=quoteInfo(state,i);
  const live=quoteTrend(state,i,quote);
  assert.deepEqual(live,[...previous.slice(-21).map(b=>b.c),rows[0].c,rows[1].c,quote.price]);
  assert.equal(quoteTrend(state,i),live);
});
