export const recordedPerformancePay=bill=>bill?.workshopPay??bill?.bonus??0;

export function wageLabel(bill){
  if(Number.isFinite(bill?.fixedPay)||Number.isFinite(bill?.bonus)){
    return recordedPerformancePay(bill)>0?'고정급 및 성과급':'고정급';
  }
  return bill?.income&&bill.incomePeriod!=='day'?'이전 급여 정산':'고정급';
}
export const recordedBillPaid=bill=>Math.max(0,(bill?.due??0)-(bill?.debt??0));

export function recordedPurchase(record){
  if(!record?.buyItem&&!record?.purchase)return null;
  return {amount:record.purchase?.amount??80_000,seq:record.purchase?.seq};
}
