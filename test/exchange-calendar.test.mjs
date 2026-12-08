import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay,calendarEvents} from '../src/game/exchange-calendar.mjs';
import {civilDate} from '../src/game/clock-calendar.mjs';
import {filingOnDay,publicCompanyHistory} from '../src/game/company-filings.mjs';
import {initial} from '../src/game/market.mjs';
import {stocks,symbolIndex} from '../src/game/world.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

test('exchange dates use listing records and the same releases as public filings',()=>{
  const state=initial();
  assert.equal(calendarDay('2026-11-31'),null);
  assert.deepEqual(calendarEvents(state,'invalid'),[]);
  const asset=stocks[symbolIndex.BMEM];
  assert.ok(calendarEvents(state,asset.listed).some(event=>event.kind==='listing'&&event.title===asset.name+' 상장'));

  const day=Array.from({length:4},(_,i)=>state.day+i).find(day=>filingOnDay(day));
  const filing=filingOnDay(day),date=civilDate(day);
  const result=calendarEvents(state,date).find(event=>event.kind==='earnings');
  assert.equal(result.time,filing.time);
  assert.ok(result.companies.includes(asset));
  const released=publicCompanyHistory(symbolIndex.BMEM,filing.tick).current;
  assert.equal(released.publishedTick,filing.tick);
  assert.equal(released.publishedLabel,date+' '+result.time);
  assert.ok(publicCompanyHistory(symbolIndex.BMEM,filing.tick-1).current.publishedTick<filing.tick);
});

test('earnings fit the daily event limit across successive reporting weeks',()=>{
  const firstDay=calendarDay('2026-12-20');
  const state={...initial(),day:firstDay,clockMode:'kst'};
  const codes=stocks.filter(asset=>asset.kind==='주식'&&!asset.archiveOnly&&asset.listed<=civilDate(firstDay))
    .map(asset=>asset.code).sort();
  for(const start of [firstDay,firstDay+7,firstDay+14]){
    const {period}=filingOnDay(start);
    const groups=Array.from({length:7},(_,i)=>{
      const day=start+i,date=civilDate(day),filing=filingOnDay(day);
      const events=calendarEvents(state,date),earnings=events.find(event=>event.kind==='earnings');
      assert.equal(earnings.time,'15:00');
      assert.equal(earnings.upcoming,true);
      assert.deepEqual(filing.period,period);
      assert.deepEqual(earnings.companies,filing.companies);
      assert.ok(earnings.companies.length>0);
      assert.ok(events.length-1+earnings.companies.length<=3);
      for(const company of earnings.companies){
        const {current,previous}=publicCompanyHistory(company,filing.tick);
        assert.deepEqual(current.period,period);
        assert.equal(current.publishedTick,filing.tick);
        assert.equal(current.publishedLabel,date+' '+earnings.time);
        assert.ok(current.periodEndTick<filing.tick);
        assert.equal(publicCompanyHistory(company,filing.tick-1).current,previous);
      }
      return earnings.companies.map(company=>company.code);
    });
    assert.deepEqual(groups.flat().sort(),codes);
  }
});

test('a calendar day sheet shows disclosure details or a message for an empty date',async()=>{
  const {CalendarDaySheet}=await loadJsx(new URL('../src/ui/exchange-calendar.jsx',import.meta.url));
  const start=calendarDay('2026-11-25');
  const state={...initial(),day:start,openingDay:start};
  const listing=renderView(CalendarDaySheet,{state,date:'2026-11-27'});
  assert.match(listing,/<h2 id="dialog-title">Day3<\/h2>/);
  assert.match(listing,/상장공시.*>10:00<\/time><span data-upcoming="true">예정<\/span>.*한강 중소형주 ETF 상장 예비공시/);
  const merger=renderView(CalendarDaySheet,{state,date:'2026-11-29'});
  assert.match(merger,/<h2 id="dialog-title">Day5<\/h2>/);
  assert.match(merger,/합병공시.*>11:00<\/time><span data-upcoming="true">예정<\/span>.*이음철도 물류 자회사 흡수합병 추진/);
  assert.match(merger,/\/art\/companies\/rail\.webp/);
  const earnings=renderView(CalendarDaySheet,{state,date:'2026-11-26'});
  assert.match(earnings,/<h2 id="dialog-title">Day2<\/h2>/);
  assert.doesNotMatch(earnings,/bk-calendar-event-head|15:00|예정|실적 발표/);
  assert.match(earnings,/한국 증시.*aria-label="한국 발표 기업".*\/art\/companies\/moon\.webp.*미국 증시.*aria-label="미국 발표 기업"/);
  const result=calendarEvents(state,'2026-11-26').find(event=>event.kind==='earnings');
  assert.equal((earnings.match(/class="bk-badge-art/g)||[]).length,result.companies.length);
  assert.doesNotMatch(merger+earnings,/\d{4}-\d{2}-\d{2}|\d+년 \d+월/);
  const day=Array.from({length:7},(_,i)=>state.day+i).find(day=>!calendarEvents(state,civilDate(day)).length);
  assert.match(renderView(CalendarDaySheet,{state,date:civilDate(day)}),/이날 등록된 일정은 없어/);
});

test('calendar rows remain consecutive across a civil month boundary and match the game run',async()=>{
  const {ExchangeCalendar}=await loadJsx(new URL('../src/ui/exchange-calendar.jsx',import.meta.url));
  const openingDay=calendarDay('2026-11-25');
  const state={...initial(),openingDay,day:calendarDay('2026-12-01')};
  const list=renderView(ExchangeCalendar,{state});
  assert.deepEqual([...list.matchAll(/<strong class="bk-calendar-day-label">Day(\d+)<\/strong>/g)].map(match=>Number(match[1])),
    Array.from({length:18},(_,i)=>i+4));
  assert.match(list,/이전 일정/);
  assert.match(list,/data-value="2026-12-01" aria-current="date"[^>]*><strong class="bk-calendar-day-label">Day7<\/strong>/);
  assert.doesNotMatch(list,/>오늘<|분기 실적 발표|개의 이벤트/);
  const mixedDay=list.match(/data-value="2026-12-08"[^>]*>.*?<\/button>/)?.[0];
  assert.ok(mixedDay);
  assert.match(mixedDay,/data-kind="merger".*data-kind="earnings"/);
  assert.match(mixedDay,/\/art\/companies\/mart\.webp/);
  assert.equal((mixedDay.match(/class="bk-calendar-preview"/g)||[]).length,3);
  assert.ok([...list.matchAll(/class="bk-calendar-date"[^>]*>.*?<\/button>/g)].every(([row])=>
    (row.match(/class="bk-calendar-preview"/g)||[]).length<=3));
});
