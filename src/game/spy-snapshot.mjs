import {gameDayStart,gameTime,marketClock,realTime} from './clock-calendar.mjs';
import {spyWindowMs} from './desk-charges.mjs';
import {stocks,symbolIndex,nyangUnitsPerLegacyCoin,quantityRound} from './securities-data.mjs';
import {fxRates} from './fx.mjs';
import {quoteAt} from './tape.mjs';
import {friendBuyPercent,recentFriendActivity} from './friend-activity.mjs';
import {companyHoldingHistory,ownershipCode} from './company-ownership.mjs';

// The report protocol keeps the denomination even if an older client submits a snapshot.
const reportCode=asset=>asset.code==='BIT'?asset.ticker:asset.code;
export function currentReportRow(row){
  if(row.code==='NYAN')return {...row,code:'BIT'};
  if(row.code!=='BIT')return row;
  const converted={...row,qty:quantityRound(row.qty*nyangUnitsPerLegacyCoin)};
  for(const key of ['average','price'])if(Number.isFinite(row[key]))converted[key]=row[key]/nyangUnitsPerLegacyCoin;
  return converted;
}
function appendFills(trades,rows,day,from,until,forced=false){
  for(const row of rows??[]){
    const stock=stocks[row.i];
    if(!stock||!Number.isFinite(row.qty)||!row.qty)continue;
    const at=gameDayStart(day)+(forced?288:(row.step??0))*300_000+(forced?0:(row.second??0))*1000;
    if(at<from||at>until)continue;
    const price=forced?row.amount/row.qty:row.price;
    trades.push({at,code:reportCode(stock),qty:forced?-row.qty:row.qty,price:Number.isFinite(price)?price:null,
      currency:row.currency??stock.currency,forced});
  }
}

// Only executed investment activity and open positions leave the player's device.
export function tradingSnapshot(state,capturedAt){
  const trades=[],from=capturedAt-spyWindowMs;
  for(let i=state.history.length-1;i>=0;i--){
    const record=state.history[i];
    if(gameDayStart(record.day+1)<from)break;
    appendFills(trades,record.trades,record.day,from,capturedAt);
    appendFills(trades,record.bill?.sales,record.day,from,capturedAt,true);
  }
  if(state.phase==='open')appendFills(trades,state.fills,state.day,from,capturedAt);
  const positions=state.holdings.flatMap((qty,i)=>qty>0?[{code:reportCode(stocks[i]),qty,average:state.costs[i]/qty,costKRW:state.costsKRW[i]}]:[]);
  return {capturedAt,positions,trades:trades.sort((a,b)=>b.at-a.at),activity:recentFriendActivity(state,capturedAt),
    ...(state.day===realTime(capturedAt).day&&{ownership:companyHoldingHistory(state)})};
}

const botStrategies={
  'bot-bid':{core:[['MOON',22],['ARC',8]],companyLot:72,traded:'NOVA',qty:3,buyMinute:45,sellMinute:220},
  'bot-rebound':{core:[['VOLT',34],['MART',20]],companyLot:48,traded:'RAIL',qty:8,buyMinute:570,sellMinute:855},
  'bot-scale':{core:[['HRIDX',25],['AMIDX',9]],companyLot:56,rebalance:true,traded:'MOON',qty:11,buyMinute:510,sellMinute:935},
  'bot-dividend':{core:[['VOLT',28],['MART',23]],companyLot:120,traded:'HARB',qty:4,buyMinute:655,sellMinute:1070},
  'bot-chart':{core:[['NOVA',8],['RAIL',19]],companyLot:30,traded:'ARC',qty:5,buyMinute:275,sellMinute:680},
};
// The new strategy starts on the game's release day for this feature. Earlier
// closes and the already-published profit rankings keep their original trades.
const companyDebut=gameTime(Date.UTC(2026,11,4,15)).day;
const rebalanceMinute=600;
function companyLotBoughtAt(plan,day,minute){
  const elapsed=day-companyDebut;
  if(elapsed<0)return null;
  const offset=plan.rebalance?elapsed%14:elapsed;
  if(offset===0&&minute<rebalanceMinute||plan.rebalance&&(offset>7||offset===7&&minute>=rebalanceMinute))return null;
  return gameDayStart(day-offset)+rebalanceMinute*60_000;
}
function* companyLotFills(plan,from,through){
  const last=realTime(through).day;
  for(let day=Math.max(companyDebut,realTime(from).day);day<=last;day++){
    const elapsed=day-companyDebut,at=gameDayStart(day)+rebalanceMinute*60_000;
    if((elapsed===0||plan.rebalance&&elapsed%7===0)&&at>=from&&at<=through)
      yield {at,quantity:elapsed%14===0?plan.companyLot:-plan.companyLot};
  }
}
export function botCompanyShares(friend,day,minute){
  const plan=botStrategies[friend.room];
  return companyLotBoughtAt(plan,day,minute)!=null?plan.companyLot:0;
}
function* botFills({qty,buyMinute,sellMinute},from,through){
  const today=realTime(through).day;
  for(let day=realTime(from).day;day<=today;day++){
    const start=gameDayStart(day);
    for(const [minute,quantity] of [[buyMinute,qty],[sellMinute,-qty]]){
      const at=start+minute*60_000;
      if(at>=from&&at<=through)yield {day,at,quantity};
    }
  }
}

export function botFriendBuyPercent(friends,code,from,through){
  let buy=0,sell=0;
  for(const friend of friends){
    const plan=botStrategies[friend.room];
    if(plan&&code===ownershipCode){
      for(const {quantity} of companyLotFills(plan,from,through)){
        if(quantity>0)buy++;
        else sell++;
      }
    }
    if(plan?.traded!==code)continue;
    for(const {quantity} of botFills(plan,from,through)){
      if(quantity>0)buy++;
      else sell++;
    }
  }
  return friendBuyPercent(buy,sell);
}

function quoteClock(at){
  const {day,minute,cursor,second}=realTime(at);
  return {clockMode:'kst',phase:'open',day,cursor,wallMinute:minute,wallSecond:second};
}
function botPosition(code,qty,average,rate){
  return {code,qty,average,costKRW:Math.round(qty*average*rate)};
}

export function botDayProfit(friend,day){
  const {core,traded,qty,buyMinute,sellMinute}=botStrategies[friend.room];
  const start=gameDayStart(day);
  const worth=(code,minute,quantity)=>{
    const i=symbolIndex[code],at=quoteClock(start+minute*60000),market=marketClock(at);
    return quantity*quoteAt(at,i)*fxRates(market.day,market.cursor)[stocks[i].currency];
  };
  const held=core.reduce((sum,[code,quantity])=>sum+worth(code,1440,quantity)-worth(code,0,quantity),0);
  const opening=botCompanyShares(friend,day,0),closing=botCompanyShares(friend,day,1439);
  let lotProfit=closing?worth(ownershipCode,1440,closing):0;
  if(opening)lotProfit-=worth(ownershipCode,0,opening);
  if(closing!==opening)lotProfit-=worth(ownershipCode,rebalanceMinute,closing-opening);
  return Math.round(held+lotProfit+worth(traded,sellMinute,qty)-worth(traded,buyMinute,qty));
}

export function botTradingSnapshot(friend,issuedAt){
  const plan=botStrategies[friend.room],{core,traded,sellMinute}=plan;
  const positions=core.map(([code,qty])=>{
    const stock=stocks[symbolIndex[code]];
    return botPosition(code,qty,stock.base,fxRates(0,0)[stock.currency]);
  });
  const trades=[],from=issuedAt-spyWindowMs;
  const stock=stocks[symbolIndex[traded]],today=realTime(issuedAt).day;
  for(const {day,at,quantity} of botFills(plan,from,issuedAt)){
    const clock=quoteClock(at),price=quoteAt(clock,symbolIndex[traded]);
    trades.push({at,code:traded,qty:quantity,price,currency:stock.currency,forced:false});
    if(day===today&&quantity>0&&issuedAt<gameDayStart(day)+sellMinute*60_000){
      const market=marketClock(clock);
      positions.push(botPosition(traded,quantity,price,fxRates(market.day,market.cursor)[stock.currency]));
    }
  }
  const boughtAt=companyLotBoughtAt(plan,today,realTime(issuedAt).minute),i=symbolIndex[ownershipCode];
  if(boughtAt!=null)positions.push(botPosition(ownershipCode,plan.companyLot,quoteAt(quoteClock(boughtAt),i),1));
  for(const {at,quantity} of companyLotFills(plan,from,issuedAt)){
    trades.push({at,code:ownershipCode,qty:quantity,price:quoteAt(quoteClock(at),i),currency:'KRW',forced:false});
  }
  return {capturedAt:issuedAt,positions,trades:trades.sort((a,b)=>b.at-a.at)};
}
