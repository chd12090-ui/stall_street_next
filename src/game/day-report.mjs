import {estimatedDepositInterest,financialMood,grossAssets,netWealth} from './market.mjs';
import {workshopPayroll} from './workshop-wages.mjs';
import {workshopExpenses} from './workshop-investment.mjs';
import {dailySalary} from './salary-negotiation.mjs';
import {recordedBillPaid,recordedPurchase} from './living.mjs';
import {householdLedger,householdLedgerTotals,rehabilitationIncomeOnDay} from './status.mjs';
import {fmtMoney,quantityRound,stocks,symbolIndex} from './world.mjs';
import {nativeRound} from './fx.mjs';
import {weekdayIndex} from './clock-calendar.mjs';
import {dailyBankInterest} from './credit.mjs';
import {collectActivity} from './investment-activity.mjs';
import {glassesPurchases} from './ai-glasses.mjs';
import {homeGiftIncome} from './home-gift.mjs';
import {stallMouseIncome} from './stall-mouse.mjs';

const won=amount=>fmtMoney(amount,'KRW');
const sumOnDay=(rows,day,field)=>(rows??[]).reduce((sum,row)=>sum+(row.day===day?(row[field]??0):0),0);

const ritualSpend=(state,day)=>sumOnDay(state.ritualCharges,day,'cost')+(state.ritualPending?.day===day?state.ritualPending.cost:0);
const glassesSpend=(state,day)=>sumOnDay(glassesPurchases(state),day,'cost');
const interestPaidOnDay=(state,day)=>sumOnDay(state.credit?.ledger,day,'interest')+
  sumOnDay(state.loanDesk?.ledger,day,'interest')+sumOnDay(state.loanDesk?.ledger,day,'upfrontInterest');

export function closingNetAssets(state,record,ledger){
  if(Number.isFinite(record.netAssets))return record.netAssets;
  if(record.legacy)return null;
  if(record.day>=state.day)return record.day===state.day&&state.phase==='closed'?netWealth(state):null;
  // Newer receipts store the total. Rewind later cash movements and trades for earlier receipts.
  if(state.rehabilitationSettlements?.some(row=>row.day>record.day))return null;
  const later=(ledger??householdLedger(state)).filter(row=>row.day>record.day);
  if(later.some(row=>row.type==='trade'&&!row.legs.length))return null;
  const {byCurrency}=householdLedgerTotals(later);
  const open=state.phase==='open',days=state.history.filter(row=>row.day>record.day);
  // Debits from older versions remain part of the historical closing balance.
  const legacyDebit=days.reduce((sum,row)=>sum+(row.legacyCashDebit??row.liveSpending?.total??0),0)
    +(open&&state.liveSpending?.day===state.day?state.liveSpending.total:0);
  const cash=state.cash-(byCurrency.KRW??0)+legacyDebit;
  const wallets=Object.fromEntries(Object.entries(state.wallets).map(([currency,amount])=>
    [currency,nativeRound(amount-(byCurrency[currency]??0),currency)]));
  const holdings=state.holdings.slice();
  const trades=days.flatMap(row=>[...(row.trades??[]),...(row.bill?.sales??[]).map(sale=>({i:sale.i,qty:-Math.abs(sale.qty)}))]);
  if(open)trades.push(...state.fills);
  for(const {i,qty} of trades){
    if(!stocks[i]||!Number.isFinite(qty))return null;
    holdings[i]=quantityRound(holdings[i]-qty);
  }
  if(state.tutorialShare?.day>record.day)holdings[symbolIndex.BTJH]--;
  if(state.companyStockRemainder?.day>record.day)holdings[symbolIndex.BTJH]=quantityRound(
    holdings[symbolIndex.BTJH]+state.companyStockRemainder.qty
  );
  if([cash,...Object.values(wallets),...holdings].some(value=>!Number.isFinite(value)||value<0))return null;
  const debt=(record.credit?.total??0)+(record.loanDesk?.total??0);
  return grossAssets({...state,day:record.day,cursor:288,phase:'closed',cash,wallets,holdings})-debt;
}

export function closedAmounts(state, record) {
  const bill = record.bill;
  const paid = recordedBillPaid(bill);
  const purchase = recordedPurchase(record);
  const intimidation=sumOnDay(state.intimidationCharges,record.day,'cost');
  const spy=sumOnDay(state.spyCharges,record.day,'cost');
  const ritual=ritualSpend(state,record.day);
  const ledger=weekdayIndex(record.day)>=5?householdLedger(state):null;
  const refund=ledger?.filter(row=>row.type==='rebate'&&row.day===record.day).reduce((sum,row)=>sum+row.legs[0].amount,0)??0;
  const dividends=(record.dividends??[]).reduce((sum,row)=>sum+(row.amountKRW??0),0);
  const rehabilitation=rehabilitationIncomeOnDay(state,record.day);
  const bank=record.credit,desk=record.loanDesk;
  const repayment=(bank?.paidToday??0)+(desk?.paidToday??0),deskInterest=desk?.interestToday??0;
  let bankInterest=0;
  for(const {record:day,amount} of dailyBankInterest(state.history)){
    if(day.day===record.day){bankInterest=amount;break;}
  }
  const exchangeCost=sumOnDay(state.fxLog,record.day,'cost');
  const sales=collectActivity(state,record.day,false);
  const avatars=(state.avatarPurchases??[]).filter(row=>row.day===record.day);
  return {bill,paid,purchase,refund,intimidation,spy,ritual,glasses:glassesSpend(state,record.day),avatars,
    workshopExpenses:workshopExpenses(state,record.day),dividends,rehabilitation,giftIncome:homeGiftIncome(state,record.day),mouseIncome:stallMouseIncome(state,record.day),
    repayment,bankInterest,deskInterest,exchangeCost,paidInterest:interestPaidOnDay(state,record.day),
    sales,netAssets:closingNetAssets(state,record,ledger)};
}

const flow=amount=>(amount>0?'+':'')+won(amount);
export function reviewValues(state){
  const {day,mental}=state;
  const profit=financialMood(state)?.profit??0;
  const interest=estimatedDepositInterest(state);
  const salary=dailySalary(state),{total:workshopPay,deposited}=workshopPayroll(state);
  const rehabilitation=rehabilitationIncomeOnDay(state,day);
  const giftIncome=homeGiftIncome(state,day),mouseIncome=stallMouseIncome(state,day);
  const otherExpenses=[
    ['살굿 제물',ritualSpend(state,day)],
    ['AI 안경',glassesSpend(state,day)],
    ['아바타 해금',sumOnDay(state.avatarPurchases,day,'cost')],
    ...workshopExpenses(state,day),
    ['협박 비용',sumOnDay(state.intimidationCharges,day,'cost')],
    ['염탐 보고서',sumOnDay(state.spyCharges,day,'cost')],
    ['환전 비용',sumOnDay(state.fxLog,day,'cost')],
    ['납부한 대출 이자',interestPaidOnDay(state,day)],
  ].filter(([,amount])=>amount>0);
  const extras=otherExpenses.reduce((sum,[,amount])=>sum+amount,0);
  return {extras,otherExpenses,rehabilitation,giftIncome,mouseIncome,workshopDeposited:deposited,values:{
    mental:String(mental),
    profit:flow(profit),
    extra:flow(-extras),
    interest:flow(interest),
    income:flow(salary),
    workshopPay:flow(workshopPay-deposited),
    workshopDeposited:flow(deposited),
    rehabilitation:flow(rehabilitation),
    giftIncome:flow(giftIncome),
    mouseIncome:flow(mouseIncome),
    net:flow(salary+workshopPay+interest+rehabilitation+giftIncome+mouseIncome-extras)
  }};
}
