import React from 'react';
import {clockText, dayLabel, usesKst} from '../game/clock-calendar.mjs';
import {householdLedger, householdSnapshot, investmentReturn, gainTone, signed, ledgerIcons} from '../game/status.mjs';
import {currencies, fmtMoney} from '../game/world.mjs';
import {workshopPayroll} from '../game/workshop-wages.mjs';
import {homeGiftIncome} from '../game/home-gift.mjs';
import {stallMouseIncome} from '../game/stall-mouse.mjs';
import {balance,estimatedDepositInterest} from '../game/market.mjs';
import {dailySalary} from '../game/salary-negotiation.mjs';
import {recordedDepositInterest,recordedFixedPay,recordedPerformancePay} from '../game/living.mjs';
import {dailyDepositRate} from '../game/mental-rules.mjs';
import {benefitPercent} from '../game/mental-sheet.mjs';
import {HelpRows,Icon,TermHelp} from './controls.jsx';
import {PixelArt} from './home-art.jsx';
import {ShareButton} from './exchange-controls.jsx';

const won=amount=>fmtMoney(amount,'KRW');

function Detail({label,children,className}) {
  return <div className="st-line"><dt>{label}</dt><dd className={className}>{children}</dd></div>;
}

function AssetOverview({state}) {
  const snap=householdSnapshot(state);
  const {credit,desk,balances,securities}=snap;
  const deposit=won(snap.available);
  const loan=credit.loan;
  const investment=investmentReturn(state,securities);
  const {total,deposited}=workshopPayroll(state);
  const todayEarned=state.phase==='open'?deposited:0;
  const earned=state.history.reduce((sum,{bill})=>sum+(Number.isFinite(bill?.income)?bill.income:0)+recordedDepositInterest(bill),
    todayEarned+homeGiftIncome(state)+stallMouseIncome(state));
  const closedBill=state.phase==='closed'?state.history.findLast(({day})=>day===state.day)?.bill:null;
  const interest=closedBill?recordedDepositInterest(closedBill):estimatedDepositInterest(state);
  const performancePay=closedBill?recordedPerformancePay(closedBill):total;
  return <>
    <section className="st-statement" aria-label="자산 명세">
      <strong className="st-wealth-head"><TermHelp label="내 순자산" description="자산 합계에서 갚을 돈(원금과 이자)을 뺀 금액이야."/></strong>
      <strong className="st-balance" data-status-net="">{won(snap.net)}</strong>
      <ShareButton kind="assets"/>
      <div className="st-breakdown">
        <span>예금<b>{deposit}</b></span>
        <span><TermHelp label="자산 합계" description="원화와 외화 잔액, 보유 종목의 현재 가치를 원화로 합친 금액이야."/>
          <b data-status-assets="">{won(snap.assetsTotal)}</b></span>
      </div>
    </section>
    <nav className="st-offices" aria-label="대출 창구">
      <button className="st-bank" data-act="tab" data-tab="credit" aria-label="은행 창구 열기">
        <PixelArt id="bank" width={108} height={192}/><span><strong>은행 창구</strong></span>
      </button><button className="st-bank st-private" data-act="tab" data-tab="loan-desk" aria-label="대부 창구 열기">
        <PixelArt id="loan-office" width={108} height={192}/><span><strong>대부 창구</strong></span>
      </button>
    </nav>
    <section className="st-detail-group" data-status-investment=""><h2>투자</h2>
      <dl className="st-data">
        <Detail label="투자한 돈">{won(investment.principal)}</Detail>
        <Detail label="현재 수익률"><span data-status-return="" className={investment.tone}>
          {investment.principal?won(investment.profit)+'('+investment.text+')':won(0)}
        </span></Detail>
        <Detail label="누적 판매수익" className={gainTone(state.realizedKRW)||undefined}>{signed(state.realizedKRW,won)}</Detail>
      </dl>
      {(state.realizedEstimated||state.basisEstimated.some(Boolean))&&<p className="st-note">이전 거래는 남아 있는 기록을 기준으로 계산했어.</p>}
    </section>
    <section className="st-detail-group"><h2>소득 및 저축</h2>
      <dl className="st-data">
        <Detail label="예금">{deposit}</Detail>
        <Detail label={<TermHelp label="이자">
          <HelpRows rows={[[ '일 이자율', benefitPercent.format(dailyDepositRate(state.mental)), '자정 직전 원화 잔액에 적용돼.' ]]}/>
        </TermHelp>}>{won(interest)}</Detail>
        <Detail label="고정급">{won(recordedFixedPay(closedBill)??dailySalary(state))}</Detail>
        <Detail label="성과급">{won(performancePay)}</Detail>
        <Detail label="누적 소득">{won(earned)}</Detail>
      </dl>
    </section>
    <section className="st-detail-group"><h2>계좌 잔액</h2>
      <dl className="st-data">
        <Detail label="원화 잔액" className="st-krw-balance">{won(snap.cash)}</Detail>
        <Detail label="외화 잔액">{fmtMoney(balance(state,'USD'),'USD')}</Detail>
        {balances.filter(b=>b.currency!=='KRW'&&b.currency!=='USD'&&b.amount).map(b=>
          <Detail key={b.currency} label={currencies[b.currency].name+' · '+b.currency}>{fmtMoney(b.amount,b.currency)}</Detail>)}
      </dl>
    </section>
    <section className="st-detail-group"><h2>갚을 돈</h2>
      <dl className="st-data">
        <Detail label="빌린 돈">{won(snap.principal)}</Detail>
        <Detail label="쌓인 이자">{won(snap.interest)}</Detail>
        {desk?.upfrontInterest>0 && <Detail label="남은 대부 선이자">{won(desk.upfrontInterest)}</Detail>}
        {loan?<Detail label="은행 대출 금리">연 {loan.apr.toFixed(2)}%</Detail>
          :credit.used?<Detail label="은행 대출">모두 갚음</Detail>:null}
        {desk&&<><Detail label="대부 창구에 갚을 돈">{won(desk.total)}</Detail><Detail label="대부 창구 금리">연 {desk.aprBps/100}%</Detail></>}
      </dl>
    </section>
  </>;
}

function LedgerEntry({row,live}){
  const when=row.step==null?'':row.step===288&&row.minute===undefined?'23:59':clockText(row.step,live,row.minute);
  const icon=row.type==='consumption'?'spark':ledgerIcons[row.category]||'receipt';
  const cash=row.type==='rehabilitation-settlement'?{currency:'KRW',amount:-row.clearedAssets}:
    row.type==='retired-fx'?row.legs[1]:row.fxCost===undefined?row.legs[0]:{currency:'KRW',amount:-row.fxCost};
  const sign=cash?.amount<0?'−':cash?.amount>0?'+':'';
  const tone=sign==='−'||row.accruedInterest?' st-out':sign==='+'?' st-in':'';
  const amount=cash?sign+fmtMoney(Math.abs(cash.amount),cash.currency):row.accruedInterest?won(row.accruedInterest):'—';
  return <li className="st-entry"><span className={'st-entry-icon entry-'+row.category}><Icon name={icon}/></span>
    <div className="st-entry-text"><h3>{row.title}</h3>{when&&<div className="st-entry-meta">{when}{row.clearedDebt>0&&' · 대출 '+won(row.clearedDebt)+' 정리'}</div>}</div>
    <b className={'st-entry-amount'+tone}>{amount}</b>
  </li>;
}

function Ledger({state}){
  const groups=new Map(),live=usesKst(state);
  for(const row of householdLedger(state)){
    if(!groups.has(row.day))groups.set(row.day,[]);
    groups.get(row.day).push(row);
  }
  return [...groups].sort(([a],[b])=>(b??-1)-(a??-1)).map(([day,rows])=>
    <section key={day??'archive'} className="st-ledger-day"><h2>{day===null?'이전 기록':dayLabel(state,day)}</h2>
      <ul className="st-ledger-list" role="list">{rows.map(row=><LedgerEntry key={row.id} row={row} live={live}/>)}</ul>
    </section>);
}

export function AssetsPage({state,view='overview'}) {
  const overview=view==='overview';
  return <div className="status-desk">
    <header className="st-header view-heading">
      <h1>자산</h1>
      <nav className="section-switch" aria-label="자산 메뉴">
        <button type="button" data-act="status-view" data-value="overview" aria-current={overview?'page':undefined}><Icon name="coin"/>자산</button>
        <button type="button" data-act="status-view" data-value="ledger" aria-current={!overview?'page':undefined}><Icon name="receipt"/>내역</button>
      </nav>
    </header>
    {overview?<AssetOverview state={state}/>:<Ledger state={state}/>}
  </div>;
}
