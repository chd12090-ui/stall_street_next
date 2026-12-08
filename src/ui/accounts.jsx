import React, {useLayoutEffect} from 'react';
import {AmountField, DataRow, Icon} from './controls.jsx';
import {CompanyMark} from './exchange-controls.jsx';
import {clockText, dayLabel, firstGameDay, usesKst} from '../game/clock-calendar.mjs';
import {flagPath} from '../game/country-flags.mjs';
import {exchangeCurrencies, exchangeSpread, fxDebitFor, fxQuote} from '../game/fx.mjs';
import {activityNames, activityValue, collectActivity, relativeDay} from '../game/investment-activity.mjs';
import {deskLoanBalance} from '../game/loan-desk.mjs';
import {balance, creditStatus, exchangeable, localRates, netWealth, stockValue} from '../game/market.mjs';
import {amountFromText, groupAmount} from '../game/number-entry.mjs';
import {listingDescription} from '../game/securities-data.mjs';
import {quoteInfo} from '../game/tape.mjs';
import {currencies, fmtMoney, quantityUnit, stocks} from '../game/world.mjs';

const won = value => fmtMoney(value, 'KRW');
const signedWon = value => (value > 0 ? '+' : '') + won(value);
const signedNumber = value => (value > 0 ? '+' : '') + value.toLocaleString('ko-KR', {maximumFractionDigits: 2});
const quantity = (value, index) => Math.abs(value).toLocaleString('ko-KR', {maximumFractionDigits: 8}) + quantityUnit(index);
const tone = value => value > 0 ? 'gain' : value < 0 ? 'loss' : '';

function Flag({country}) {
  const src = flagPath(country);
  return src ? <img className="country-flag" src={src} width="24" height="16" decoding="async" alt=""/> : null;
}

const currencyLabel = code => code === 'KRW' ? '원화' : currencies[code].name;
const fxPresets = [['100000','10만'],['500000','50만'],['1000000','100만'],['all','전액']];
const fxPercent = new Intl.NumberFormat('ko-KR', {style:'percent', maximumFractionDigits:1});

export function FxBody({state, modal}) {
  const {from, to, amount: text = '', sourceAmount} = modal;
  const digits = currencies[to].digits;
  const rates = localRates(state), fee = exchangeSpread(state.mental);
  const target = amountFromText(text, digits);
  const offered = fxQuote(rates, from, to, sourceAmount ?? fxDebitFor(rates, from, to, target, fee), fee);
  const inputText = sourceAmount === undefined || !offered ? text : groupAmount(offered.received.toFixed(digits), digits);
  const free = exchangeable(state, from);
  const error = state.phase === 'closed' ? '다음 날을 시작하면 환전할 수 있어요.'
    : offered?.amount > free ? '사용 가능한 돈보다 큰 금액이에요.'
    : inputText && (!offered || offered.received <= 0) ? '통화의 최소 단위와 받을 금액을 확인해 주세요.' : '';
  useLayoutEffect(() => {
    // Commit the displayed quote before a conversion can be submitted.
    modal.offered = offered;
  });
  return <form id="exchange-form">
    <div className="fx-balances">{exchangeCurrencies.map(c => <div key={c}><span>{currencyLabel(c)} 잔액</span><b>{fmtMoney(balance(state, c), c)}</b></div>)}</div>
    <div className="fx-directions" role="group" aria-label="환전 방향">
      {['USD','KRW'].map(code => <button type="button" className="ui-control" key={code} data-act="fx-direction" data-value={code}
        aria-pressed={to === code}><Flag country={currencies[code].market}/>{currencyLabel(code)}로 환전</button>)}
    </div>
    <div className="fx-box">
      <label className="fx-input">
        {to === 'USD' && <span aria-hidden="true">$</span>}
        <AmountField required id="fx-amount" aria-label={'환전할 금액 ('+currencyLabel(to)+')'}
          inputMode={digits ? 'decimal' : 'numeric'} placeholder="환전할 금액" text={inputText}/>
        {to === 'KRW' && <span aria-hidden="true">원</span>}
      </label>
      <div className="fx-presets" role="group" aria-label="환전 금액 선택">
        {fxPresets.map(([value,label]) => <button type="button" className="ui-control ui-compact" key={value}
          data-act="fx-preset" data-value={value} disabled={value==='all'&&!free}>{label}</button>)}
      </div>
      <div className="fx-estimate">
        <span aria-hidden="true">≈</span><b id="fx-debit"><span className="sr-only">예상 차감액 </span>{fmtMoney(offered?.amount ?? 0, from)}</b>
      </div>
    </div>
    <div className="fx-info">
      <span id="fx-rate">1달러 = {rates.USD.toLocaleString('ko-KR', {maximumFractionDigits: 2})}원</span>
      <span className="fx-fee">{'수수료 '+fxPercent.format(fee)}</span>
    </div>
    <p id="fx-error" className="trade-error" role="status">{error}</p>
    <button className="btn primary full" type="submit" id="fx-submit" disabled={Boolean(error) || !offered || offered.received <= 0}>
      환전 확정
    </button>
  </form>;
}

function WalletHolding({state, index}) {
  const asset = stocks[index], quote = quoteInfo(state, index);
  const percent = quote.pct.toLocaleString('ko-KR', {maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: 'exceptZero'});
  return <div className="wallet-holding"><small>{quantity(state.holdings[index], index)} 보유</small>
    <div className="related-row"><button data-act="symbol" data-id={index}>
      <span><b>{asset.name}</b><small><Flag country={asset.country}/> {listingDescription(asset)}</small></span>
      <span><b>{fmtMoney(quote.price, asset.currency)}</b><small className={tone(quote.pct)}>{percent}%</small></span>
    </button></div>
  </div>;
}
export function WalletBody({state}) {
  const debt = creditStatus(state).loan, desk = deskLoanBalance(state);
  const wallets = Object.keys(currencies).filter(c => c === 'KRW' || c === 'USD' || balance(state, c) > 0);
  const holdings = state.holdings.flatMap((shares, index) => shares ? [index] : []);
  return <>
    <div className="money-callout"><Icon name="coin"/><strong>{won(netWealth(state))}</strong><span>원화로 본 순자산</span></div>
    <div className="data-box">
      {wallets.map(code => <DataRow key={code} label={currencies[code].name + ' · ' + code}>{fmtMoney(balance(state, code), code)}</DataRow>)}
      <DataRow label="보유 종목의 현재 가치">{won(stockValue(state))}</DataRow>
      {Boolean(debt?.total) && <><DataRow label="은행에서 빌린 돈">−{won(debt.principal)}</DataRow>
        <DataRow label="아직 안 낸 은행 이자">−{won(debt.interest)}</DataRow></>}
      {Boolean(desk?.total) && <DataRow label="대부 창구에 갚을 돈">−{won(desk.total)}</DataRow>}
      <DataRow label="누적 투자 손익">{signedNumber(state.profit)}원</DataRow>
    </div>
    <button className="btn primary full" data-act="fx">환전하기</button>
    <button className="btn light full" data-act="tab" data-tab="credit">대출 신청 · 갚기</button>
    <button className="btn light full" data-act="orders">주문 내역</button>
    {holdings.length > 0 && <><h3 className="subhead">보유 종목</h3>{holdings.map(i => <WalletHolding key={i} state={state} index={i}/>)}</>}
  </>;
}

export function ActivityLinks({state}) {
  const activity = collectActivity(state, null, false);
  return <section className="bk-activity" aria-label="전체 투자 내역">
    {Object.entries(activityNames).map(([kind, label]) => <button type="button" data-act="activity" data-value={kind} key={kind}>
      <strong>{label}</strong>
      {kind !== 'analysis' && <span className="activity-value"><b className={kind === 'sales' && !activity.incomplete ? tone(activity.saleProfit) : ''}>
        {activityValue(kind, activity)}</b></span>}
      <span className="activity-arrow" aria-hidden="true">›</span>
    </button>)}
  </section>;
}

function ActivityRow({name, detail, value, amountClass = '', children}) {
  return <li><div><strong>{name}</strong><small>{detail}</small></div><div><b className={amountClass}>{value}</b>{children}</div></li>;
}
function OrderHistoryEntry({state, order}) {
  const {at, i, qty, status, limit, price, fee, reason} = order;
  const day = Math.floor(at / 86400), seconds = at - day * 86400, live = usesKst(state);
  const time = clockText(Math.floor(seconds / 300), live, live ? Math.floor(seconds / 60) : null);
  const asset = stocks[i], currency = order.currency ?? asset.currency;
  const pending = status === '대기', filled = status === '체결', buy = qty > 0;
  const fillPrice = filled && Number.isFinite(price) ? fmtMoney(price, currency) : '';
  const limitPrice = Number.isFinite(limit) ? fmtMoney(limit, currency) : '';
  const difference = fillPrice && limitPrice && fillPrice !== limitPrice;
  const commission = Number.isFinite(fee) && fee > 0;
  const cancellation = reason && reason !== '직접 취소';
  const headline = <span className="order-history-main">
    <span className="order-history-mark"><CompanyMark asset={asset} size={24}/></span>
    <span className="order-history-company"><strong>{asset.name}</strong><time dateTime={time}>{relativeDay(state, day)} {time}</time></span>
    <span className="order-history-result">
      <span className="order-history-state">
        <b data-side={buy?'buy':'sell'}>{buy?'매수 ':'매도 '}{quantity(qty, i)}</b>
        <span className="order-history-badge" data-status={status}>{pending?'체결 대기':status}</span>
      </span>
      {(fillPrice || limitPrice || !filled) && <span className="order-history-price">
        {fillPrice ? <><span>체결가</span><b>{fillPrice}</b></> : limitPrice ? <><span>지정가</span><b>{limitPrice}</b></> : '시장가'}
      </span>}
    </span>
  </span>;
  return <li className="order-history-entry">
    {difference || commission || cancellation ? <details className="order-history-details">
      <summary className="order-history-heading ui-disclosure">{headline}</summary>
      <dl>
        {difference && <div><dt>지정가</dt><dd>{limitPrice}</dd></div>}
        {commission && <div><dt>수수료</dt><dd>{fmtMoney(fee, currency)}</dd></div>}
        {cancellation && <div><dt>사유</dt><dd>{reason}</dd></div>}
      </dl>
    </details> : <div className="order-history-heading">{headline}</div>}
    {pending && <button type="button" className="order-history-edit ui-control ui-compact" data-act="trade" data-id={i}>주문 수정</button>}
  </li>;
}
function ActivityOrders({state, orders}) {
  if (!orders.length) return <p className="activity-empty">아직 낸 주문이 없어.</p>;
  return <ol className="order-history" aria-label="최근 주문부터">{orders.map((order, index) =>
    <OrderHistoryEntry key={[order.i, order.at, order.seq ?? index].join('-')} state={state} order={order}/>
  )}</ol>;
}

function ActivitySales({state, sales}) {
  if (!sales.length) return <p className="activity-empty">아직 판매한 종목이 없어.</p>;
  return <ol className="activity-history">{sales.map((r, index) => <ActivityRow key={index} name={stocks[r.i].name}
    detail={relativeDay(state, r.day) + ' · ' + quantity(r.qty, r.i) + (r.automatic ? ' · 이전 정산 자동 판매' : ' 판매')}
    value={Number.isFinite(r.realizedKRW) ? signedWon(r.realizedKRW) : '기록 부족'} amountClass={tone(r.realizedKRW)}/>)}</ol>;
}
function ActivityDividends({state, dividends}) {
  if (!dividends.length) return <p className="activity-empty">아직 받은 배당금이나 채권 이자가 없어.</p>;
  return <ol className="activity-history">{dividends.map((r, index) => <ActivityRow key={index} name={stocks[r.i].name+(stocks[r.i].bond?' 이자':'')}
    detail={relativeDay(state, r.day) + ' · ' + quantity(r.qty, r.i) + ' 보유'} value={fmtMoney(r.amount, r.currency)}>
    {r.currency !== 'KRW' && <small>원화로 {won(r.amountKRW)}</small>}
  </ActivityRow>)}</ol>;
}
function Analysis({activity}) {
  const total = activity.saleProfit + activity.dividendIncome;
  const incomeLabel=activity.dividends.some(r=>stocks[r.i]?.bond)?'배당금·채권 이자':'배당금';
  let profit = 0, loss = 0;
  for (const sale of activity.sales) {
    if (sale.realizedKRW > 0) profit += sale.realizedKRW;
    if (sale.realizedKRW < 0) loss += sale.realizedKRW;
  }
  return <><div className="activity-total"><span>판매수익과 {incomeLabel} 합계</span>
    <strong className={tone(total)}>{activity.incomplete ? '기록 부족' : signedWon(total)}</strong></div>
    <dl className="activity-breakdown">
      <div><dt>팔아서 번 돈</dt><dd className={tone(profit)}>{signedWon(profit)}</dd></div>
      <div><dt>팔아서 잃은 돈</dt><dd className={tone(loss)}>{signedWon(loss)}</dd></div>
      <div><dt>받은 {incomeLabel}</dt><dd>{won(activity.dividendIncome)}</dd></div>
      <div><dt>판매 횟수</dt><dd>{activity.sales.length.toLocaleString('ko-KR')}건</dd></div>
    </dl></>;
}
function DayButton({value, label, disabled}) {
  return <button type="button" className="square-btn ui-control ui-icon ui-compact" data-act="activity-day" data-value={value} aria-label={label} disabled={disabled}>
    <Icon name="down"/></button>;
}

export function ActivityBody({state, modal}) {
  const {kind} = modal;
  const first = Math.min(state.day, firstGameDay(state), state.history[0]?.day ?? state.day);
  const selected = kind === 'analysis' ? Math.max(first, Math.min(modal.day ?? state.day, state.day)) : null;
  const activity = collectActivity(state, selected);
  const labels = {sales: '누적 판매수익', dividends: '누적 배당금·채권 이자'};
  return <div className="investment-activity">
    {kind === 'analysis' ? <nav className="activity-period" aria-label="투자 기록 날짜">
      <DayButton value={selected - 1} label="이전 날" disabled={selected === first}/>
      <strong aria-live="polite">{dayLabel(state, selected)}</strong>
      <DayButton value={selected + 1} label="다음 날" disabled={selected === state.day}/>
    </nav> : kind !== 'orders' && <div className="activity-total"><span>{labels[kind]}</span>
      <strong className={kind === 'sales' && !activity.incomplete ? tone(activity.saleProfit) : ''}>{activityValue(kind, activity)}</strong></div>}
    {kind === 'orders' && <ActivityOrders state={state} orders={activity.orders}/>}
    {kind === 'dividends' && <><ActivityDividends state={state} dividends={activity.dividends}/>
      <p className="activity-note">월말에 보유한 수량에 따라 연 배당금이나 채권 이자의 1/12을 종목의 통화로 받아. 합계는 입금 당시 원화 기준이야.</p></>}
    {(kind === 'sales' || kind === 'analysis') && <>
      {kind === 'sales' ? <ActivitySales state={state} sales={activity.sales}/> : <Analysis activity={activity}/>}
      <p className="activity-note">{kind === 'sales' ? '판매수익은 판 금액에서 그 수량을 사는 데 쓴 돈을 뺀 값이야.' : '아직 보유 중인 종목의 가격 변화는 이 합계에서 제외해.'} 외화 거래는 거래 당시 환율로 계산해.</p>
      {(activity.incomplete || activity.estimated) && <p className="activity-note">
        {activity.incomplete ? '일부 이전 거래의 매입 기록이 부족해. 확인 가능한 금액만 세부 내역에 표시했어.' : '이전 거래 일부는 남아 있는 기록을 바탕으로 계산했어.'}
      </p>}
    </>}
  </div>;
}
