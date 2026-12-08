import React,{useLayoutEffect,useRef,useState} from 'react';
import {calendarDay,calendarEvents,calendarKinds} from '../game/exchange-calendar.mjs';
import {civilDate,firstGameDay} from '../game/clock-calendar.mjs';
import {markets} from '../game/world.mjs';
import {Icon,Sheet} from './controls.jsx';
import {CompanyMark} from './exchange-controls.jsx';

const daysPerLoad=14;
const previewsPerDay=3;
const dateLabel=(state,day)=>'Day'+(day-firstGameDay(state)+1);

function CalendarMark({kind}){
  return <i className="bk-calendar-mark" data-kind={kind} aria-hidden="true"/>;
}

function CalendarDate({state,day}){
  const date=civilDate(day);
  const events=calendarEvents(state,date);
  const today=state.day===day;
  const label=dateLabel(state,day);
  const previews=events.flatMap(({id,kind,asset,companies,title})=>kind==='earnings'
    ?companies.map(company=>({id:company.code,kind,asset:company,label:company.name+' '+calendarKinds[kind]}))
    :[{id,kind,asset,label:title}]).slice(0,previewsPerDay);
  return <li><button type="button" className="bk-calendar-date" data-act="calendar-day" data-value={date}
    aria-current={today?'date':undefined} aria-haspopup="dialog">
    <strong className="bk-calendar-day-label">{label}</strong>
    <span className="bk-calendar-schedule">
      {previews.length?previews.map(({id,kind,asset,label})=><span className="bk-calendar-preview" key={id} title={label}>
        {asset?<CompanyMark asset={asset} size={22}/>:<Icon name="news-stock"/>}
        <CalendarMark kind={kind}/><span className="bk-sr">{label} </span>
      </span>)
        :<span className="bk-calendar-no-events">일정 없음</span>}
    </span>
    <Icon name="down"/>
  </button></li>;
}

export function ExchangeCalendar({state}){
  const opening=firstGameDay(state);
  const [range,setRange]=useState(()=>({start:Math.max(opening,state.day-3),end:state.day+daysPerLoad}));
  const start=Math.max(opening,range.start),end=Math.max(state.day,range.end);
  const labelWidth=Math.max(6,dateLabel(state,end).length);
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
    <ol className="bk-calendar-days" ref={list} aria-label="게임 일자별 일정" style={{'--calendar-day-chars':labelWidth}}>
      {Array.from({length:end-start+1},(_,i)=><CalendarDate key={start+i} day={start+i} state={state}/>)}
    </ol>
    <button className="ui-control bk-calendar-more" type="button" onClick={()=>loadDays(1)}>이후 일정</button>
  </div>;
}

function CalendarCompanies({companies}){
  const groups=new Map();
  for(const company of companies){
    if(!groups.has(company.market))groups.set(company.market,[]);
    groups.get(company.market).push(company);
  }
  return <div className="bk-calendar-companies">
    {[...groups].map(([market,group])=><section key={market}>
      <div className="bk-calendar-company-heading">
        <h3>{markets[market].name} 증시</h3><span>{group.length}개</span>
      </div>
      <ul className="bk-calendar-company-grid" aria-label={markets[market].name+' 발표 기업'}>
        {group.map(company=><li key={company.code}><CompanyMark asset={company} size={24}/><span>{company.name}</span></li>)}
      </ul>
    </section>)}
  </div>;
}

export function CalendarDaySheet({state,date}){
  const day=calendarDay(date);
  const events=calendarEvents(state,date);
  return <Sheet title={day===null?'일정':dateLabel(state,day)} theme="bk-calendar-sheet">
    {events.length?<ul className="bk-calendar-events" tabIndex={0} aria-label="일정 상세">{events.map(event=><li key={event.id} data-kind={event.kind}>
      {event.kind==='earnings'?<CalendarCompanies companies={event.companies}/>:<div className="bk-calendar-event-head">
        <div className="bk-calendar-event-meta">
          <span className="bk-calendar-event-kind"><CalendarMark kind={event.kind}/>{calendarKinds[event.kind]}</span>
          <span className="bk-calendar-event-status">
            {event.time&&<time dateTime={event.time}>{event.time}</time>}
            <span data-upcoming={event.upcoming}>{event.upcoming?'예정':'공시 완료'}</span>
          </span>
        </div>
        <div className="bk-calendar-event-title">
          {event.asset&&<CompanyMark asset={event.asset} size={32}/>}<h3>{event.title}</h3>
        </div>
        {event.description&&<p>{event.description}</p>}
      </div>}
    </li>)}</ul>:<p className="bk-calendar-empty">이날 등록된 일정은 없어.</p>}
  </Sheet>;
}
