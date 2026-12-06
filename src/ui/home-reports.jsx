import React from 'react';
import {dayLabel} from '../game/clock-calendar.mjs';
import {mentalBurdenCap, mentalDebtBurdenCap, mentalConnectionReduction, estimatedDepositInterest, creditStatus} from '../game/market.mjs';
import {benefitPercent, scoreLabel, sheetValues} from '../game/mental-sheet.mjs';
import {bingoReductions} from '../game/fortune-rules.mjs';
import {mentalBenefits} from '../game/mental-rules.mjs';
import {closedAmounts, reviewValues} from '../game/day-report.mjs';
import {homeGiftIncome} from '../game/home-gift.mjs';
import {workshopPayroll} from '../game/workshop-wages.mjs';
import {dailySalary} from '../game/salary-negotiation.mjs';
import {activityValue} from '../game/investment-activity.mjs';
import {deskLoanBalance} from '../game/loan-desk.mjs';
import {recordedDepositInterest, recordedWageDeposits} from '../game/living.mjs';
import {fmtMoney,stocks} from '../game/world.mjs';
import {Icon,LabDialog,TermHelp} from './controls.jsx';
import {Select} from './exchange-controls.jsx';
import {MentalBrain} from './home-art.jsx';
import {MentalRecovery} from './mental-recovery.jsx';
import {friendAvatars} from '../game/friend-avatar.mjs';

const won=amount=>fmtMoney(amount,'KRW');

function Line({label,children,...props}) {
  return <div {...props}><dt>{label}</dt><dd>{children}</dd></div>;
}
function MentalField({name,value}) {
  return <span data-mental-field={name}>{value}</span>;
}

function MentalCalculation({values}) {
  const capNote=cap=>'최대 '+cap+'p야. 순자산이 0 이하면 상한을 써.';
  return <TermHelp label="시간당 정신력 변화 계산" iconOnly>
    <span className="lab-calculation">
      <span><strong>기본 정신력 소모 {values.base}</strong> 다른 효과를 적용하기 전의 시간당 변화야.</span>
      <span><strong>투자 영향 {values.investment}</strong> 당일 순손실 ÷ 순자산 × 기본 소모. 실현손익과 평가손익 변동, 배당을 합쳐 손실일 때만 적용해. {capNote(mentalBurdenCap)}</span>
      <span><strong>대출 부담 {values.debt}</strong> 은행과 대부 잔액 ÷ 순자산 × 기본 소모. {capNote(mentalDebtBurdenCap)}</span>
      <span><strong>접속 버프 {values.connection}</strong> 게임 화면을 보는 동안 시간당 소모가 {mentalConnectionReduction}p 줄어.</span>
      {values.avatar&&<span><strong>아바타 버프 {values.avatar}</strong> 착용한 고양이의 효과야.</span>}
      <span><strong>운세뽑기 {values.fortune}</strong> 빙고가 0·1·2·3줄이면 시간당 총소모가 각각 {bingoReductions.join('·')}% 줄어. 자정까지 적용돼.</span>
    </span>
  </TermHelp>;
}

function MentalBenefits({score}) {
  const perk=mentalBenefits(score),percent=value=>benefitPercent.format(value);
  return <dl className="lab-slip" aria-label="현재 정신력 버프">
    <Line label="업그레이드 비용">{percent(perk.upgradeDiscount)} 감소</Line>
    <Line label="주식 매매 수수료">{percent(perk.tradeDiscount)} 감소</Line>
    <Line label="환전 수수료">{percent(perk.fxDiscount)} 감소</Line>
    <Line label="성과급 단가">{percent(perk.performanceBonus)} 증가</Line>
    <Line label="일 예금 이자율">{percent(perk.depositBonus)} 증가</Line>
  </dl>;
}

export function MentalBody({state,onRecover}) {
  const values=sheetValues(state), score=state.mental;
  const field=name=><MentalField name={name} value={values[name]}/>;
  const trace=score===0?'M0 10H64':score<25?'M0 10h14l3-2 3 2h8l3-4 3 6 3-2h27':
    'M0 10h9l3-2 3 2h6l4-8 4 15 4-9 3 2h7l3-4 4 4h14';
  return <LabDialog title="정신력">
    <div className="lab-instrument">
      <div className="lab-chamber" aria-hidden="true">
        <div className="lab-vat"><span className="lab-sample"><MentalBrain value={score}/></span></div>
      </div>
      <div className="lab-scope">
        <div className="lab-signal"><b>{field('mood')}</b>
          <svg viewBox="0 0 64 20" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d={trace}/>{score>0&&<path className="lab-scan" d={trace} pathLength="100"/>}
          </svg>
        </div>
        <div className="lab-value" data-fraction={Number.isInteger(score)?undefined:''}>
          <strong>{field('score')}</strong><small>/100</small>
        </div>
        <span className={'gauge big'+(score<25?' low':'')} role="img" aria-label={scoreLabel(score)}>
          {Array.from({length:10},(_,i)=>{
            const points=score-i*10;
            return <b key={i} className={points>0?'fill':undefined}
              style={points>0&&points<10?{'--segment-fill':points*10+'%'}:undefined}/>;
          })}
        </span>
        <div className="lab-rate" role="group" aria-label={values.rateLabel}>
          <span>{values.rateCaption}</span><span className="lab-rate-reading"><b>
            {values.rateDirection&&<i className="lab-rate-arrow" data-direction={values.rateDirection} aria-hidden="true"/>}
            {field('rate')}
          </b><MentalCalculation values={values}/></span>
        </div>
      </div>
    </div>
    <div className="lab-printer"><MentalBenefits score={score}/></div>
    <MentalRecovery state={state} onRecover={onRecover}/>
  </LabDialog>;
}

export function DaySlip({title, date, tag, leading, centered=false, focusHeading=false, children}) {
  const close=<button className="day-close ui-control ui-icon ui-compact" type="button" data-act="dismiss" aria-label="닫기"><Icon name="close"/></button>;
  return <section className={'day-paper-dialog'+(centered?' day-centered':'')} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    {!centered&&close}
    <article className="sheet day-slip">
      <header className="day-slip-head">
        {leading}
        <div className="day-slip-title">{tag&&<span className="sheet-tag">{tag}</span>}<h2 id="dialog-title" tabIndex={focusHeading?-1:undefined}>{title}</h2></div>
        {date&&<span className="day-slip-date">{date}</span>}{centered&&close}
      </header>
      {children}
    </article>
  </section>;
}

export function DayReview({state}) {
  const {otherExpenses,rehabilitation,giftIncome,workshopDeposited,values}=reviewValues(state);
  const field=name=><span data-day-field={name}>{values[name]}</span>;
  return <div className="day-summary">
    <dl className="day-balance">
      <Line label="정신력"><strong>{field('mental')}<small>/100</small></strong></Line>
      <Line label="투자 손익"><strong>{field('profit')}</strong></Line>
    </dl>
    <section className="day-midnight" aria-label="예상 정산">
      <dl className="day-cash-flow">
        <Line data-day-extra="" label={<TermHelp label="지출">
          {otherExpenses.length?<>오늘 빠져나간 금액이야.
            <span className="day-extra-items">{otherExpenses.map(([name,amount])=><span key={name}>{name}<b>{won(-amount)}</b></span>)}</span>
          </>:<>오늘 지출은 0원이야. 설비 강화, 직원 고용, 살굿, 암시장 구매, 보고서 발급, 협박, 환전 비용, 납부한 대출 이자가 여기에 들어가.</>}
        </TermHelp>}>{field('extra')}</Line>
        {rehabilitation>0&&<Line label="받은 회생 지원금">{field('rehabilitation')}</Line>}
        {giftIncome>0&&<Line label="선물 상자 입금">{field('giftIncome')}</Line>}
        {workshopDeposited>0&&<Line label="받은 작업 성과급">{field('workshopDeposited')}</Line>}
        <Line label={<TermHelp label="예금 이자 입금 예정">자정 직전 원화 잔액에 그날의 일 이자율을 곱해 입금해.</TermHelp>}>{field('interest')}</Line>
        <Line label={<TermHelp label="고정급 입금 예정">
          게임 시각 00:00에 들어오는 일 고정급이야. 급여 협상에서 합의한 금액이 반영돼.
        </TermHelp>}>{field('income')}</Line>
        <Line label={<TermHelp label="성과급 입금 예정">
          하청 수입은 게임 시각 00:00에 들어와. 직접 조립해서 번 성과급은 작업을 마칠 때 바로 들어와.
        </TermHelp>}>{field('workshopPay')}</Line>
      </dl>
      <dl className="day-cash-flow day-net"><Line label="예상 합계">{field('net')}</Line></dl>
    </section>
    <button className="day-last ui-control" type="button" data-act="settlement-history">
      <Icon name="receipt"/>지난 정산 보고서 보기
    </button>
  </div>;
}

function ReportSection({title,children}) {
  return <section className="day-living"><h3>{title}</h3><dl className="day-expense-lines">{children}</dl></section>;
}
function ReportTotal({amount}) {
  return <div className="spent-total"><span><Icon name="receipt"/>순자산 합계</span><strong>{won(amount)}</strong></div>;
}

function settlementSpending({bill,paid,purchase,intimidation,ritual,glasses,avatars,workshopExpenses,spy,exchangeCost,paidInterest}){
  const conversionCost=(bill?.conversions??[]).reduce((total,{cost})=>total+(cost??0),0);
  return [
    ['이전 소비 기록',paid+(purchase?.amount??0)],
    ['협박 비용',intimidation],
    ['살굿 제물',ritual],
    ['AI 안경 구매',glasses],
    ...avatars.map(({avatar,cost})=>[friendAvatars[avatar]+' 해금',cost]),
    ...workshopExpenses,
    ['염탐 보고서 발급',spy],
    ['일반 환전 비용',exchangeCost],
    ['자동 환전 비용',conversionCost],
    ['납부한 대출 이자',paidInterest],
  ].filter(([,amount])=>amount>0);
}

function SettlementHighlights({row,income,spending}) {
  const spendingTotal=spending.reduce((total,[,amount])=>total+amount,0);
  return <dl className="day-expense-lines settlement-highlights">
    {Number.isFinite(income)&&<Line label="소득">{won(income)}</Line>}
    <Line label="소비">{won(spendingTotal)}</Line>
    {Number.isFinite(row.gains)&&<Line label="투자 손익">{row.gains>0?'+':''}{won(row.gains)}</Line>}
  </dl>;
}

function SettlementDate({state,row}){
  return <div className="settlement-day-select">
    <Select className="ui-compact" value={row.day} id="settlement-date" aria-label="정산 날짜 선택">
      {state.history.map(record=><option key={record.day} value={record.day}>{dayLabel(state,record.day)}</option>)}
    </Select>
  </div>;
}

function ClosedReport({row,amounts,spending}) {
  const {bill,refund,dividends,rehabilitation,giftIncome,repayment,bankInterest,deskInterest,sales}=amounts;
  const bondInterest=(row.dividends??[]).reduce((sum,r)=>sum+(stocks[r.i]?.bond?r.amountKRW:0),0);
  const bank=row.credit,desk=row.loanDesk,conversions=bill?.conversions??[],wages=recordedWageDeposits(bill);
  return <><ReportSection title="소득 및 저축">
      {bill?.depositInterest!==undefined&&<Line label="예금 이자 입금">{won(recordedDepositInterest(bill))}</Line>}
      {wages.length?wages.map(({type,title,amount})=><Line key={type} label={title}>{won(amount)}</Line>):
        <Line label="입금 내역">기록 없음</Line>}
    </ReportSection>
    {(dividends>0||refund>0||rehabilitation>0||giftIncome>0)&&<ReportSection title="기타 입금">
      {dividends>bondInterest&&<Line label="받은 배당금 (원화로)">{won(dividends-bondInterest)}</Line>}
      {bondInterest>0&&<Line label="받은 채권 이자 (원화로)">{won(bondInterest)}</Line>}
      {refund>0&&<Line label="식비 환급">{won(refund)}</Line>}
      {rehabilitation>0&&<Line label="회생 지원금">{won(rehabilitation)}</Line>}
      {giftIncome>0&&<Line label="선물 상자 입금">{won(giftIncome)}</Line>}
    </ReportSection>}
    <ReportSection title="소비">
      {spending.map(([label,amount])=><Line key={label} label={label}>{won(amount)}</Line>)}
    </ReportSection>
    <ReportSection title="대출"><Line label="이날 붙은 은행 이자">{won(bankInterest)}</Line><Line label="이날 붙은 대부 이자">{won(deskInterest)}</Line>
      {repayment>0&&<Line label="갚은 돈">{won(repayment)}</Line>}
      {bank?.maturityPaid>0&&<Line label="그중 만기에 자동으로 갚은 돈">{won(bank.maturityPaid)}</Line>}
      {desk?.upfrontInterestPaid>0&&<Line label="그중 납부한 대부 선이자">{won(desk.upfrontInterestPaid)}</Line>}
      {bank?.total>0&&<Line label="마감 때 남은 은행 대출">{won(bank.total)}</Line>}
      {desk?.total>0&&<Line label="마감 때 남은 대부 대출">{won(desk.total)}</Line>}
    </ReportSection>
    {conversions.length>0&&<ReportSection title="정산 환전">
      {conversions.map((q,i)=><Line key={i} label={<>자동 환전 · {fmtMoney(q.amount,q.from)}<br/><small>환전 비용 {won(q.cost)}</small></>}>+{won(q.received)}</Line>)}
    </ReportSection>}
    <ReportSection title="투자 손익">
      {Number.isFinite(row.gains)&&<Line label="이날 투자 손익">{row.gains>0?'+':''}{won(row.gains)}</Line>}
      <Line label="매도 손익">{activityValue('sales',sales)}</Line>
    </ReportSection>
  </>;
}

export function SettlementSummary({state,day,notices=[],detailed=false}) {
  const row=state.history.find(record=>record.day===day)??state.history.at(-1);
  const amounts=row?closedAmounts(state,row):null;
  const spending=amounts?settlementSpending(amounts):[];
  const income=Number.isFinite(amounts?.bill?.income)?
    amounts.bill.income+recordedDepositInterest(amounts.bill)+amounts.giftIncome:amounts?.giftIncome||undefined;
  const leading=row?<SettlementDate state={state} row={row}/>:<span className="day-slip-date">{dayLabel(state)}</span>;
  const pastNotices=row?(state.intimidationNotices??[]).filter(notice=>notice.day===row.day&&!notices.some(current=>current.id===notice.id)):[];
  const visibleNotices=[...notices,...pastNotices];
  return <DaySlip title={detailed?'정산 상세':'정산보고서'} leading={leading} tag={row?.legacy?'이전 모의 정산':undefined} centered focusHeading>
    <div className="day-spending settlement-report">
      {amounts&&<ReportTotal amount={amounts.netAssets}/>}
      {!detailed&&(row?<SettlementHighlights row={row} income={income} spending={spending}/>:
        <p className="settlement-first">아직 정산한 날이 없어. 첫 보고서는 게임 시각 자정에 나와.</p>)}
      {visibleNotices.length>0&&<section className="settlement-alert"><h3>익명의 협박</h3>{visibleNotices.map(notice=>
        <div className="settlement-incident" key={notice.id}><time>{dayLabel(state,notice.day)}</time><b>정신력 −{notice.points}점</b></div>)}</section>}
      {detailed&&(row?<ClosedReport row={row} amounts={amounts} spending={spending}/>:<OpenReport state={state}/>)}
      <footer className="settlement-actions">
        <button type="button" className="btn" data-act="settlement-view" data-value={detailed?'summary':'details'}>
          {detailed?'요약 보기':'자세히 보기'}
        </button>
        <button type="button" className="btn primary" data-act="dismiss">확인</button>
      </footer>
    </div>
  </DaySlip>;
}

function OpenReport({state}) {
  const {total,deposited}=workshopPayroll(state);
  const giftIncome=homeGiftIncome(state,state.day);
  return <>
    <ReportSection title="오늘 내역">
      {deposited>0&&<Line label="받은 작업 성과급">{won(deposited)}</Line>}
      {giftIncome>0&&<Line label="선물 상자 입금">{won(giftIncome)}</Line>}
      <Line label="예금 이자 입금 예정">{won(estimatedDepositInterest(state))}</Line>
      <Line label="고정급 입금 예정">{won(dailySalary(state))}</Line>
      <Line label="성과급 입금 예정">{won(total-deposited)}</Line>
    </ReportSection>
    <ReportSection title="쌓인 대출 이자">
      <Line label="은행 창구">{won(creditStatus(state).loan?.interest??0)}</Line>
      <Line label="대부 창구">{won(deskLoanBalance(state)?.interest??0)}</Line>
    </ReportSection>
  </>;
}
