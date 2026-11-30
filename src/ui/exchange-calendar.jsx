import React,{useLayoutEffect,useRef,useState} from 'react';
import {calendarDay,calendarEvents,calendarKinds} from '../game/exchange-calendar.mjs';
import {civilDate,firstGameDay} from '../game/clock-calendar.mjs';
import {Icon,Sheet} from './controls.jsx';

const daysPerLoad=14;
const dateLabel=(state,day)=>'Day'+(day-firstGameDay(state)+1);

function CalendarMark({kind}){
  return <i className="bk-calendar-mark" data-kind={kind} aria-hidden="true"/>;
}

function CalendarDate({state,day}){
  const date=civilDate(day);
  const events=calendarEvents(state,date);
  const today=state.day===day;
  const label=dateLabel(state,day);
  const summaries=Object.entries(calendarKinds).flatMap(([kind,name])=>{
    const matching=events.filter(event=>event.kind===kind);
    if(!matching.length)return [];
    return [{kind,title:matching.length===1?matching[0].title:name+' '+matching.length+'건'}];
  });
  return <li><button type="button" className="bk-calendar-date" data-act="calendar-day" data-value={date}
    aria-current={today?'date':undefined} aria-haspopup="dialog">
    <span className="bk-calendar-day-label"><strong>{label}</strong>{today&&<small>오늘</small>}</span>
    <span className="bk-calendar-schedule">
      {summaries.length?summaries.map(({kind,title})=>
        <span key={kind} className="bk-calendar-summary"><CalendarMark kind={kind}/>{title}</span>)
        :<span className="bk-calendar-no-events">일정 없음</span>}
    </span>
    <Icon name="down"/>
  </button></li>;
}

export function ExchangeCalendar({state}){
  const opening=firstGameDay(state);
  const [range,setRange]=useState(()=>({start:Math.max(opening,state.day-3),end:state.day+daysPerLoad}));
  const start=Math.max(opening,range.start),end=Math.max(state.day,range.end);
  const target=useRef(null),list=useRef(null);

  useLayoutEffect(()=>{
    if(!target.current)return;
    const row=list.current?.querySelector('[data-value="'+target.current+'"]');
    row?.focus({preventScroll:true});
    row?.scrollIntoView({block:'nearest'});
    target.current=null;
  },[start,end]);

  function loadDays(direction){
    const next=direction<0
      ?{start:Math.max(opening,start-daysPerLoad),end}
      :{start,end:end+daysPerLoad};
    target.current=civilDate(direction<0?start-1:end+1);
    setRange(next);
  }

  return <div className="broker bk-calendar" role="region" aria-label="거래소 캘린더">
    <header className="view-heading bk-calendar-top">
      <button className="detail-back bk-back" type="button" data-act="tab" data-tab="market" aria-label="뒤로가기"><Icon name="down"/></button>
      <h1>캘린더</h1>
    </header>
    <ul className="bk-calendar-legend" aria-label="일정 종류">
      {Object.entries(calendarKinds).map(([kind,label])=><li key={kind}><CalendarMark kind={kind}/>{label}</li>)}
    </ul>
    {start>opening&&<button className="ui-control bk-calendar-more" type="button" onClick={()=>loadDays(-1)}>이전 일정</button>}
    <ol className="bk-calendar-days" ref={list} aria-label="게임 일자별 일정">
      {Array.from({length:end-start+1},(_,i)=><CalendarDate key={start+i} day={start+i} state={state}/>)}
    </ol>
    <button className="ui-control bk-calendar-more" type="button" onClick={()=>loadDays(1)}>이후 일정</button>
  </div>;
}

export function CalendarDaySheet({state,date}){
  const day=calendarDay(date);
  const events=calendarEvents(state,date);
  return <Sheet title={day===null?'일정':dateLabel(state,day)} theme="bk-calendar-sheet">
    {events.length?<ul className="bk-calendar-events">{events.map(event=><li key={event.id}>
      <div className="bk-calendar-event-meta"><CalendarMark kind={event.kind}/><b>{calendarKinds[event.kind]}</b>
        <span>{event.time&&event.time+' · '}{event.upcoming?'예정':'공시 완료'}</span></div>
      <h3>{event.title}</h3>{event.description&&<p>{event.description}</p>}
      {event.kind==='earnings'&&<p className="bk-calendar-companies">{event.companies.join(' · ')}</p>}
    </li>)}</ul>:<p className="bk-calendar-empty">이날 등록된 일정은 없어.</p>}
  </Sheet>;
}
