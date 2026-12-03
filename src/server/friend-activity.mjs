import {gameDayStart,gameTimestamp,realTime} from '../game/clock-calendar.mjs';
import {friendActivityDays,friendActivityStart,friendBuyPercent} from '../game/friend-activity.mjs';
import {stocks,symbolIndex} from '../game/securities-data.mjs';

export const friendActivityPath='/api/friends/activity';
const validSymbol=code=>typeof code==='string'&&stocks[symbolIndex[code]]?.code===code;
const validCount=count=>Number.isSafeInteger(count)&&count>=0;
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});

export function validateFriendActivity(input,capturedAt){
  if(!Array.isArray(input)||input.length>friendActivityDays*stocks.length)return null;
  const today=realTime(capturedAt).day,first=friendActivityStart(today),seen=new Set(),rows=[];
  for(const item of input){
    const {day,code,buy,sell}=item??{};
    if(!Number.isInteger(day)||day<first||day>today||!validSymbol(code)||
      !validCount(buy)||!validCount(sell)||!(buy||sell))return null;
    const key=day+'/'+code;
    if(seen.has(key))return null;
    seen.add(key);
    rows.push({day,code,buy,sell});
  }
  return rows;
}

// Older snapshots can still supply daily counts from their existing report window.
function legacyActivity(trades,code,from,through){
  return JSON.parse(trades).filter(trade=>!trade.forced&&trade.at>=from&&trade.at<=through&&
    (trade.code===code||(code==='BIT'&&trade.code==='NYAN')));
}

export async function serveFriendActivity(request,db,now,member){
  if(!member||member.mode!=='multiplayer')return reply({error:'친구방에 먼저 참가해 줘.'},403);
  if(request.method!=='GET')return reply({error:'지원하지 않는 요청이야.'},405);
  const code=new URL(request.url).searchParams.get('symbol');
  if(!validSymbol(code))return reply({error:'거래 종목을 확인해 줘.'},400);
  const through=gameTimestamp(now),today=realTime(through).day,first=friendActivityStart(today);
  const from=gameDayStart(first);
  const {results}=await db.prepare(`
    SELECT s.activity,CASE WHEN s.activity IS NULL THEN s.trades END AS legacy
    FROM friend_room_members m JOIN friend_trading_snapshots s ON s.member_id=m.member_id
    WHERE m.room_code=?1 AND m.member_id<>?2 AND s.captured_at BETWEEN ?3 AND ?4
  `).bind(member.code,member.id,from,through).all();
  let buy=0,sell=0;
  for(const {activity,legacy} of results){
    if(activity===null){
      for(const trade of legacyActivity(legacy,code,from,through)){
        if(trade.qty>0)buy++;
        else sell++;
      }
      continue;
    }
    for(const row of JSON.parse(activity)){
      if(row.code!==code||row.day<first||row.day>today)continue;
      buy+=row.buy;sell+=row.sell;
    }
  }
  return reply({buyPercent:friendBuyPercent(buy,sell)});
}
