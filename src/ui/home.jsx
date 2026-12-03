import React, {memo, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {dayLabel, gameClockRate, venueClockText} from '../game/clock-calendar.mjs';
import {investmentSummary, mentalLabel, nextSettlementWait, panelMoney, panelProfit, profitSign} from '../game/home-desk.mjs';
import {netWealth,todayLiveSpending} from '../game/market.mjs';
import {fmtMoney} from '../game/world.mjs';
import {characterPose, floorBleed, homeHandOrigin, homeHandSize, petDuration, whenHomePoseReady} from '../game/player-character.mjs';
import {shortcutState} from '../game/election.mjs';
import {Icon,Sheet} from './controls.jsx';
import {HomePoseArt, MentalBrain, PixelArt, StallMouse} from './home-art.jsx';
import {newsCategories} from '../game/news-category.mjs';
import {homeClockUpdates} from '../game/exchange-events.mjs';
import {useViewUpdate} from './exchange-controls.jsx';

export {AssetsPage} from './home-assets.jsx';
export {DayReview, DaySlip, MentalBody, SpendingBody, SettlementSummary} from './home-reports.jsx';

export const HomeCharacter=memo(function HomeCharacter({pose,avatar=0}) {
  const sprite=useRef(null);
  const [drawing,setDrawing]=useState(pose);
  useEffect(()=>{
    if(drawing===pose)return;
    return whenHomePoseReady(pose,()=>sprite.current?.classList.contains('petting'),setDrawing,avatar);
  },[drawing,pose,avatar]);
  const [handX,handY]=homeHandOrigin(drawing);
  const [left,top,width,height]=drawing.petBounds;
  const hitArea={
    left:`${left/drawing.width*100}%`, top:`${top/drawing.height*100}%`,
    width:`${width/drawing.width*100}%`, height:`${height/drawing.height*100}%`,
  };
  return <span ref={sprite} className="character-art pov-pet-sprite" data-pet-stage="" data-character-pose={drawing.id}
    style={{'--pet-duration':petDuration+'ms',transform:`translateY(${100*floorBleed/drawing.height}%)`}}>
    <svg aria-hidden="true" viewBox={`0 0 ${drawing.width} ${drawing.height}`} shapeRendering="crispEdges">
      <HomePoseArt pose={drawing} avatar={avatar}>
        <g transform={`translate(${handX} ${handY})`}><g className="pov-pet-hand">
          <use className="pet-open" href="/art/player/petting-hand.svg#open" {...homeHandSize}/>
          <use className="pet-contact" href="/art/player/petting-hand.svg#contact" {...homeHandSize}/>
        </g></g>
      </HomePoseArt>
    </svg>
    <button className="pov-pet-target" style={hitArea} type="button" data-act="pet-cat" aria-label="고양이 쓰다듬기" aria-description={drawing.alt}/>
  </span>;
});

function HomeInvestment({investment,disabled=false}) {
  const {held,value,profit}=investment;
  const valueLabel=panelMoney(value),profitLabel=panelProfit(profit);
  return <button type="button" className="pov-investment" data-pov-investment="" data-act="tab" data-tab="market" disabled={disabled}>
    <span className="pov-widget-title"><Icon name="market"/><b>내 투자 현황</b></span>
    <span className="pov-investment-metrics" data-pov-invest-metrics="" hidden={!held}>
      <b data-pov-invest-value="" aria-label={'평가액 '+valueLabel}>{valueLabel}</b>
      <b data-pov-invest-profit={profitSign(profit)} aria-label={'평가손익 '+profitLabel}>{profitLabel}</b>
    </span>
    <span className="pov-investment-empty" data-pov-invest-empty="" hidden={held}>보유 종목 없음</span>
  </button>;
}

function Headline({latest}) {
  const current=useRef(null), previous=useRef(null);
  const [titles,setTitles]=useState(()=>({current:latest.title,previous:null,id:latest.id}));
  if(titles.id!==latest.id || titles.current!==latest.title){
    setTitles({id:latest.id,current:latest.title,previous:titles.current});
  }
  useLayoutEffect(()=>{
    if(titles.previous===null)return;
    const finish=()=>setTitles(value=>value===titles?{...value,previous:null}:value);
    if(!current.current?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches){
      finish();
      return;
    }
    const options={duration:330,easing:'cubic-bezier(.25,.65,.3,1)',fill:'both'};
    const exit=previous.current.animate([{transform:'translateY(0)'},{transform:'translateY(-100%)'}],options);
    const enter=current.current.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],options);
    enter.onfinish=finish;
    return ()=>{enter.onfinish=null;enter.cancel();exit.cancel();};
  },[titles]);
  const key=Object.hasOwn(newsCategories,latest.category)?latest.category:'market';
  const {label,icon}=newsCategories[key];
  return <button className="pov-headline" data-act="article" data-value={latest.id}>
    <span className="news-category" data-news-category={key} title={label+' 뉴스'}><Icon name={icon}/>{label}</span>
    <span className="pov-headline-window">
      {titles.previous!==null && <span className="pov-headline-text" ref={previous} aria-hidden="true">{titles.previous}</span>}
      <span className="pov-headline-text" ref={current} data-headline="">{titles.current}</span>
    </span>
  </button>;
}

function todayAction(due) {
  return due?{'data-today-action':'','aria-describedby':'home-today-action'}:{};
}

function ElectionShortcut() {
  const {phase,caption,label}=shortcutState(Date.now());
  return <button className="pov-action pov-election" data-act="tab" data-tab="election"
    data-voting={phase==='voting'?'':undefined} data-voted={phase==='voted'?'':undefined} aria-label={label}
    {...todayAction(phase==='voting')}>
    <Icon name="election-mark"/><span>대통령 선거</span><strong data-election-days="">{caption}</strong>
  </button>;
}

function HomeTime({initial,interactive=false}){
  const state=useViewUpdate(initial,homeClockUpdates),day=dayLabel(state),time=venueClockText(state);
  const readout=<><b data-pov-day="">{day}</b><time className="pov-clock-text" dateTime={time} data-pov-minutes="">{time}</time></>;
  return interactive?<button type="button" className="pov-time" data-act="game-clock" aria-haspopup="dialog"
    aria-label={'게임 시간 정보 · '+day+' '+time}>{readout}</button>:<div className="pov-time">{readout}</div>;
}

export function GameClockSheet({state}){
  const time=venueClockText(state),remaining=nextSettlementWait(state);
  return <Sheet title="게임 시간" theme="game-clock-sheet">
    <div className="game-clock-readout"><b>{dayLabel(state)}</b><time dateTime={time}>{time}</time></div>
    <dl className="game-clock-facts">
      <div><dt>진행 속도</dt><dd>{gameClockRate}배속</dd></div>
      <div><dt>다음 정산</dt><dd><time dateTime="00:00">00:00</time>
        {remaining&&<small>실제 시간으로 {remaining} 남음</small>}</dd></div>
    </dl>
  </Sheet>;
}

export function HomeHud({state,workshop=false,playing=false}){
  const value=state.mental,investment=investmentSummary(state);
  const net=workshop?'':panelMoney(netWealth(state,investment.value));
  const spent=workshop?'':fmtMoney(todayLiveSpending(state)?.total??0);
  const accounts=<div className="pov-widget-column pov-accounts">
    {workshop?<HomeTime initial={state}/>:<button type="button" className="pov-budget" data-act="spending" aria-haspopup="dialog" aria-label={'오늘 소비 '+spent}>
      <Icon name="spending"/><strong data-pov-budget="">{spent}</strong></button>}
    <HomeInvestment investment={investment} disabled={playing}/>
  </div>;
  return <div className={'pov-top'+(workshop?' workshop-hud':'')} slot={workshop?'home-hud':undefined} inert={playing}>
    {workshop?accounts:<div className="pov-bathroom-hud">
      <div className="pov-summary">
        <HomeTime initial={state} interactive/>
        <button type="button" className="pov-net" data-act="tab" data-tab="assets" aria-label={'내 순자산 '+net}>
          <Icon name="coin"/><strong data-pov-net="">{net}</strong></button>
      </div>
      {accounts}
      <div className="pov-widget-column pov-indicators">
        <button type="button" className={'pov-condition'+(value<25?' pov-low':'')} data-act="mental" aria-haspopup="dialog" aria-label={mentalLabel(value)}>
          <MentalBrain value={value}/><strong>{value}<small>/100</small></strong>
        </button>
        <ElectionShortcut/>
      </div>
    </div>}
    <button type="button" className="pov-workshop-link" data-act="tab" data-tab={workshop?'home':'home/workshop'} disabled={playing}>
      <span className="home-switch-arrow"><Icon name="down"/></span>
      <span className="home-switch-label">{workshop?'화장실':'일하기'}</span>
    </button>
  </div>;
}

export function HomePage({state,options,avatar=0}) {
  const value=state.mental;
  const dayOpen=state.phase==='open';
  const {latest,characterPreview}=options;
  return <section className="pov-stage" aria-labelledby="pov-title">
    <h1 id="pov-title" className="pov-sr">변기투자</h1>
    <span id="home-today-action" hidden>오늘 할 일</span>
    <div className="pov-art-plane">
      <PixelArt id="room-stall" className="pov-art" width={160} height={320} eager/>
      <img className="pov-wall-notice" src="/art/player/wall-notice.webp" width="63" height="93" alt="총무과 공고. 근무시간 중 주식 금지." draggable={false}/>
      <StallMouse/>
      <figure className="pov-character-stage"><HomeCharacter pose={characterPose(value,characterPreview)} avatar={avatar}/></figure>
    </div>
    <HomeHud state={state}/>
    <div className="pov-dock">{latest && <Headline latest={latest}/>}
      <div className="pov-actions"><button className="scene-action pov-fortune ui-control" data-act="fortune"
        {...todayAction(dayOpen&&!state.luck)}><Icon name="fortune-slot"/><span data-pov-fortune="">{state.luck?'운세 확인':'운세 뽑기'}</span></button>
        <button className="scene-action ui-control" data-act="day-summary"><Icon name="receipt"/>하루 정산</button>
        <button type="button" className="scene-action ui-control" data-act="shop" aria-haspopup="dialog"><Icon name="news-stock"/>쇼핑하기</button>
      </div>
    </div>
  </section>;
}
