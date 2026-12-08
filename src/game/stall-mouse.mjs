export const stallMouseInterval=90_000;
const catchReward=30_000;

export function claimStallMouse(state,visitAt){
  const catches=state.mouseCatches??[],last=catches.at(-1);
  if(state.phase!=='open'||!Number.isSafeInteger(visitAt)||visitAt<=0||
    last&&visitAt<last.visitAt+stallMouseInterval)return null;
  const cash=Math.round(state.cash+catchReward),seq=(state.cashSequence??0)+1;
  if(!Number.isSafeInteger(cash)||!Number.isSafeInteger(seq))return null;
  const receipt={visitAt,day:state.day,step:state.cursor,seq,amount:catchReward};
  const minute=state.wallMinute;
  if(Number.isInteger(minute)&&minute>=0&&minute<1440)receipt.minute=minute;
  return {...state,cash,startWealth:state.startWealth+(cash-state.cash),cashSequence:seq,mouseCatches:[...catches,receipt]};
}

export function stallMouseIncome(state,day){
  return (state.mouseCatches??[]).reduce((sum,row)=>sum+(day===undefined||row.day===day?row.amount:0),0);
}

export function validMouseCatches(state){
  const rows=state.mouseCatches;
  return rows===undefined||Array.isArray(rows)&&rows.every((row,i)=>
    Number.isSafeInteger(row?.visitAt)&&row.visitAt>(i?rows[i-1].visitAt:0)&&
    Number.isSafeInteger(row.day)&&row.day<=state.day&&
    Number.isInteger(row.step)&&row.step>=0&&row.step<=288&&
    Number.isSafeInteger(row.seq)&&row.seq>(i?rows[i-1].seq:0)&&
    Number.isSafeInteger(row.amount)&&row.amount>0&&
    (row.minute===undefined||Number.isInteger(row.minute)&&row.minute>=0&&row.minute<1440)
  );
}
