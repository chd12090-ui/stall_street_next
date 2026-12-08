import {quantityRound,symbolIndex} from './securities-data.mjs';
import {firstGameDay} from './clock-calendar.mjs';

export const ownershipCode='BTJH';
export const ownershipControlPercent=51;
export const ownershipColumns=30;
export const ownershipRows=270;
export const ownershipWindows=ownershipColumns*ownershipRows;

export function ownershipWeek(openingDay,today,requested,closed=false){
  const latest=Math.max(1,1+Math.floor((today-openingDay)/7));
  const week=Math.min(latest,Math.max(1,requested??latest));
  const first=openingDay+(week-1)*7;
  return {week,latest,day:Math.min(today,first+6),complete:week<latest||closed&&today===first+6};
}

// End-of-day positions are sparse. Keep explicit zeroes for sales and resets so
// an older intraday upload can be corrected when an offline player returns.
export function companyHoldingHistory(state){
  const i=symbolIndex[ownershipCode],opening=firstGameDay(state),rows=[];
  const {tutorialShare,companyStockRemainder}=state;
  const resets=new Map();
  for(const receipt of state.rehabilitationSettlements??[])resets.set(receipt.day,receipt);
  let held=0;
  for(const record of state.history){
    if(record.day<opening||record.day>=state.day)continue;
    const reset=resets.get(record.day);
    let changed=Boolean(reset);
    if(reset)held=0;
    for(const fill of record.trades??[]){
      if(fill.i!==i||reset&&(fill.seq!=null?fill.seq<=reset.seq:fill.step<=reset.step))continue;
      held+=fill.qty;
      changed=true;
    }
    for(const sale of record.bill?.sales??[]){
      if(sale.i===i){held-=Math.abs(sale.qty);changed=true;}
    }
    if(tutorialShare?.day===record.day&&(!reset||tutorialShare.seq>reset.seq)){
      held++;
      changed=true;
    }
    if(companyStockRemainder?.day===record.day&&(!reset||companyStockRemainder.seq>reset.seq)){
      held-=companyStockRemainder.qty;
      changed=true;
    }
    if(changed)rows.push([record.day,Math.max(0,Math.floor(quantityRound(held)))]);
  }
  if(opening<state.day&&rows[0]?.[0]!==opening)rows.unshift([opening,0]);
  rows.push([state.day,state.holdings[i]??0]);
  return rows;
}

export function ownershipDistribution(people,issued){
  const ranked=people.slice().sort((a,b)=>(b.shares??-1)-(a.shares??-1));
  let place=null,known=0;
  const holders=ranked.map((person,index)=>{
    if(person.shares>0&&person.shares!==ranked[index-1]?.shares)place=index+1;
    known+=person.shares??0;
    return {...person,rank:person.shares>0?place:null};
  });
  return {issued,holders,held:known,market:Math.max(0,issued-known),pending:holders.some(p=>p.shares==null)};
}

export function ownershipWinChance(people,victory){
  const own=people.find(person=>person.own);
  if(!own)return null;
  if(victory)return victory.winners.some(winner=>winner.id===own.id)?100:0;
  if(!(own.shares>0))return 0;
  const held=people.reduce((total,person)=>total+(person.shares??0),0);
  // Keep 100% for a confirmed win and show even a small position as at least 1%.
  return Math.min(99,Math.max(1,Math.round(100*own.shares/held)));
}

// Each positive stake lights at least one whole window. When rounded stakes
// would exceed the facade, reserve the first panes and scale the extras to fit.
export function ownershipWindowRanges(people,issued){
  if(!(issued>0))return [];
  const holders=people.filter(person=>person.shares>0).slice(0,ownershipWindows);
  const extras=holders.map(({shares})=>Math.max(0,Math.round(Math.min(shares,issued)/issued*ownershipWindows)-1));
  const extraTotal=extras.reduce((total,count)=>total+count,0);
  const available=ownershipWindows-holders.length;
  const scale=extraTotal>available?available/extraTotal:1;
  let end=0,extraUsed=0;
  return holders.map(({id,color},index)=>{
    const start=end;
    extraUsed+=extras[index];
    end=index+1+Math.round(extraUsed*scale);
    return {id,color,start,end};
  });
}

export function ownershipWindowPosition(index){
  return {
    row:ownershipRows-1-Math.floor(index/ownershipColumns),
    column:ownershipColumns-1-index%ownershipColumns,
  };
}

const percentage=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:7});
export const holdingPercent=(shares,issued)=>percentage.format(100*shares/issued)+'%';
