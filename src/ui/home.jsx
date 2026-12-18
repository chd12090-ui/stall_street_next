import React, {memo, useEffect, useRef, useState} from 'react';
import {dayLabel, gameClockRate, venueClockText} from '../game/clock-calendar.mjs';
import {investmentSummary, mentalLabel, nextSettlementWait, panelMoney, panelProfit, profitSign} from '../game/home-desk.mjs';
import {exchangeable} from '../game/market.mjs';
import {homeHandOrigin, homeHandSize, petDuration, whenHomePoseReady} from '../game/player-character.mjs';
import {shortcutState} from '../game/election.mjs';
import {Icon,Sheet} from './controls.jsx';
import {HomePoseArt, MentalBrain} from './home-art.jsx';
import {HomePetCloseUp,HomePetScene,HomePetTail,useHomePetReaction} from './home-pet.jsx';
import {HomeGift} from './home-gift.jsx';
import {HomeRoom} from './home-room.jsx';

export {AssetsPage} from './home-assets.jsx';
export {DayReview, DaySlip, MentalBody, SettlementSummary} from './home-reports.jsx';

export const HomeCharacter=memo(function HomeCharacter({pose,avatar=0}) {
  const sprite=useRef(null);
  const [drawing,setDrawing]=useState(pose);
  const reaction=useHomePetReaction(sprite);
  const phase=reaction?.phase;
  const visiting=Boolean(phase&&phase!=='tail');
  useEffect(()=>{
    if(drawing===pose)return;
    return whenHomePoseReady(pose,()=>sprite.current?.classList.contains('petting')||sprite.current?.dataset.petReaction,setDrawing);
  },[drawing,pose]);
  const [handX,handY]=homeHandOrigin(drawing);
  const [left,top,width,height]=drawing.petBounds;
  const hitArea={
    left:`${left/drawing.width*100}%`, top:`${top/drawing.height*100}%`,
    width:`${width/drawing.width*100}%`, height:`${height/drawing.height*100}%`,
  };
  const hand=<g transform={`translate(${handX} ${handY})`}><g className="pov-pet-hand">
    <use className="pet-open" href="/art/player/petting-hand.svg#open" {...homeHandSize}/>
    <use className="pet-contact" href="/art/player/petting-hand.svg#contact" {...homeHandSize}/>
  </g></g>;
  return <span ref={sprite} className="character-art pov-pet-sprite" data-pet-stage="" data-character-pose={drawing.id}
    data-home-pet-coat={avatar} data-pet-reaction={phase}
    style={{'--pet-duration':petDuration+'ms'}}>
    <svg aria-hidden="true" viewBox={`0 0 ${drawing.width} ${drawing.height}`} shapeRendering="crispEdges">
      {visiting?<HomePetScene pose={drawing} avatar={avatar} phase={phase}>{hand}</HomePetScene>:
        <HomePoseArt pose={drawing} avatar={avatar}
          tail={phase==='tail'&&<HomePetTail key={reaction.id} duration={reaction.duration}/>}>{hand}</HomePoseArt>}
    </svg>
    <button className="pov-pet-target" style={hitArea} type="button" data-act="pet-cat" disabled={visiting}
      aria-label="고양이 쓰다듬기" aria-description={phase==='tail'?'고양이가 꼬리를 살랑이다가 꼬리 끝으로 작은 권총을 꺼낸다.':drawing.alt}/>
    {phase==='peek'&&<HomePetCloseUp stage={sprite.current?.closest('.pov-stage')} avatar={avatar}/>}
  </span>;
});

function HomeInvestment({investment,disabled=false}) {
  const {held,value,profit}=investment;
  const valueLabel=panelMoney(value),profitLabel=panelProfit(profit);
  return <button type="button" className="pov-investment" data-pov-investment="" data-act="tab" data-tab="market" disabled={disabled}>
    <span className="pov-widget-title"><Icon name="market"/><b>내 투자</b></span>
    <span className="pov-investment-metrics" data-pov-invest-metrics="" hidden={!held}>
      <b data-pov-invest-value="" aria-label={'평가액 '+valueLabel}>{valueLabel}</b>
      <b data-pov-invest-profit={profitSign(profit)} aria-label={'평가손익 '+profitLabel}>{profitLabel}</b>
    </span>
    <span className="pov-investment-empty" data-pov-invest-empty="" hidden={held}>보유 종목 없음</span>
  </button>;
}

function todayAction(due) {
  return due?{'data-today-action':'','aria-describedby':'home-today-action'}:{};
}

function ElectionShortcut() {
  const {phase,caption,label}=shortcutState(Date.now());
  return <button className="pov-action pov-election" data-act="tab" data-tab="election"
    data-election-day={caption==='D-Day'?'':undefined}
    data-voting={phase==='voting'?'':undefined} data-voted={phase==='voted'?'':undefined} aria-label={label}
    {...todayAction(phase==='voting')}>
    <Icon name="election-mark"/><span>대통령 선거</span><strong data-election-days="">{caption}</strong>
  </button>;
}

export function GameClockSheet({state}){
  const time=venueClockText(state),remaining=nextSettlementWait(state);
  return <Sheet title="게임 시간" theme="game-clock-sheet">
    <div className="game-clock-readout"><b>{dayLabel(state)}</b><time dateTime={time}>{time}</time></div>
    <dl className="game-clock-facts">
      <div><dt>진행 속도</dt><dd>{gameClockRate}배속</dd></div>
      {remaining&&<div><dt>다음 정산</dt><dd className="game-clock-remaining">실제 시간으로 {remaining} 남음</dd></div>}
    </dl>
  </Sheet>;
}

export function HomeHud({state,workshop=false,playing=false}){
  const day=dayLabel(state),value=state.mental,investment=investmentSummary(state);
  const deposit=workshop?'':panelMoney(exchangeable(state,'KRW'));
  const accounts=<div className="pov-widget-column pov-accounts">
    <HomeInvestment investment={investment} disabled={playing}/>
  </div>;
  return <div className={'pov-top'+(workshop?' workshop-hud':'')} slot={workshop?'home-hud':undefined} inert={playing}>
    {workshop?accounts:<div className="pov-bathroom-hud">
      <div className="pov-summary">
        <button type="button" className="pov-deposit" data-act="tab" data-tab="assets" aria-label={'예금 '+deposit}>
          <Icon name="coin"/><strong data-pov-deposit="">{deposit}</strong></button>
        <button type="button" className="pov-day" data-act="game-clock" aria-haspopup="dialog" aria-label={'게임 시간 정보 · '+day}>
          <b data-pov-day="">{day}</b></button>
      </div>
      {accounts}
      <div className="pov-widget-column pov-indicators">
        <button type="button" className={'pov-condition'+(value<25?' pov-low':'')} data-act="mental" aria-haspopup="dialog" aria-label={mentalLabel(value)}>
          <MentalBrain value={value}/><strong>{value}<small>/100</small></strong>
        </button>
        <div className="pov-election-row"><ElectionShortcut/><HomeGift gift={state.homeGift}/></div>
      </div>
    </div>}
    <button type="button" className="pov-workshop-link" data-act="tab" data-tab={workshop?'home':'home/workshop'} disabled={playing}>
      <span className="home-switch-arrow"><Icon name="down"/></span>
      <span className="home-switch-label">{workshop?'추노':'코팡'}</span>
    </button>
  </div>;
}

export function HomePage({state,avatar=0}) {
  return <HomeRoom run={state.resetId} avatar={avatar}/>;
}
