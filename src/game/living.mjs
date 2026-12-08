export const recordedPerformancePay=bill=>bill?.workshopPay??bill?.bonus??0;
export const recordedDepositInterest=bill=>Number.isSafeInteger(bill?.depositInterest)&&bill.depositInterest>0?bill.depositInterest:0;
export const recordedFixedPay=bill=>bill?.fixedPay??(Number.isFinite(bill?.income)?bill.income-recordedPerformancePay(bill):null);

export function recordedWageDeposits(bill){
  if(!Number.isFinite(bill?.income))return [];
  const {income,incomeSeq}=bill;
  const performance=recordedPerformancePay(bill);
  const fixed=recordedFixedPay(bill);
  const hasBreakdown=[bill.fixedPay,bill.workshopPay,bill.bonus].some(Number.isFinite);
  if(hasBreakdown&&fixed>=0&&performance>=0&&fixed+performance===income){
    return [
      {type:'salary',title:'고정급 입금',amount:fixed,seq:incomeSeq},
      {type:'performance-pay',title:'성과급 입금',amount:performance,seq:bill.workshopPaySeq??incomeSeq},
    ];
  }
  const title=bill.incomePeriod==='day'?'고정급 입금':'이전 소득 입금';
  return [{type:'salary',title,amount:income,seq:incomeSeq}];
}
export const recordedBillPaid=bill=>Math.max(0,(bill?.due??0)-(bill?.debt??0));

export function recordedPurchase(record){
  if(!record?.buyItem&&!record?.purchase)return null;
  return {amount:record.purchase?.amount??80_000,seq:record.purchase?.seq};
}
