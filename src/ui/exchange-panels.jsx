import React,{useLayoutEffect,useMemo,useRef} from 'react';
import {brokerView as view,historyData,historyDate,labelsPeriod,flowData,productInfo,newsData} from '../game/broker.mjs';
import {stocks,currencies,symbolIndex} from '../game/world.mjs';
import {chartBars,investorActivity} from '../game/tape.mjs';
import {number,cash,cls,percent,sentimentBands,sentimentHistory,sentimentIndex} from '../game/broker-data.mjs';
import {firstGameDay,marketClock,shortDayLabel} from '../game/clock-calendar.mjs';
import {publicationLabel,publicationMinute,headline} from '../game/newsroom.mjs';
import {TopicBadge} from './news-marks.jsx';
import {Icon,TermHelp} from './controls.jsx';
import {CompanyMark,useViewUpdate} from './exchange-controls.jsx';
import {marketQuotes} from '../game/exchange-events.mjs';
import {CompanyFinancials, MetricsSection} from './exchange-financials.jsx';

function Title({children,side,id}){
  return <div className="bk-panel-title"><h2 id={id}>{children}</h2>{side}</div>;
}
function Segment({items,action,selected}){
  return <div className="bk-segment">{items.map(([id,title])=><button type="button" key={id} data-act={action} data-value={id} aria-pressed={id===selected} className={id===selected?'active':''}>{title}</button>)}</div>;
}
function Table({name,columns,children}){
  return <div className="bk-table-scroll" role="region" aria-label={name} tabIndex={0}><table className="bk-table"><thead><tr>{columns.map(title=><th scope="col" key={title}>{title}</th>)}</tr></thead>
    <tbody>{children}</tbody></table></div>;
}
function HistoryPanel({state,index}){
  const {data,edge,selected,tf,maxPage,subset}=historyData(state,index),currency=stocks[index].currency;
  return <section className="bk-history" aria-labelledby="bk-history-heading">
    <Title id="bk-history-heading" side={<Segment items={Object.entries(labelsPeriod)} action="bk-period" selected={tf}/>}>시세</Title>
    {selected&&<div className="bk-history-summary">
      <dl className="bk-ohlc">{[['시작',selected.o],['최고',selected.h],['마지막',selected.c],['최저',selected.l]].map(([name,value])=>
        <div className="bk-stat" key={name}><dt>{name}</dt><dd>{cash(value,currency)}</dd></div>)}</dl></div>}
    <Table name="시세 내역" columns={['일시','종가','등락률']}>{subset.map((bar,j)=>{
      const prior=data[edge-j-2],change=prior?.c?(bar.c/prior.c-1)*100:null,date=historyDate(state,bar,tf),active=bar===selected;
      return <tr className={active?'sel':''} key={bar.key}><th scope="row"><button data-act="bk-bar" data-value={bar.key} aria-pressed={active} aria-label={date+' 가격 범위 보기'}>{date}</button></th>
        <td>{number(bar.c,currencies[currency]?.digits??2)}</td><td className={cls(change)}>{percent(change,true)}</td></tr>;
    })}</Table>{data.length?<nav className="bk-pages" aria-label="시세 내역 페이지">
      <button type="button" className="ui-control ui-icon ui-compact" data-act="bk-page" data-value="-1" aria-label="이전 페이지" disabled={view.historyPage===0}><Icon name="down"/></button>
      <span aria-live="polite">{number(view.historyPage+1)+' / '+number(maxPage+1)}</span>
      <button type="button" className="ui-control ui-icon ui-compact" data-act="bk-page" data-value="1" aria-label="다음 페이지" disabled={view.historyPage>=maxPage}><Icon name="down"/></button>
    </nav>:<p className="bk-empty">아직 완성된 봉이 없어.</p>}
  </section>;
}
function FlowPanel({state,index}){
  const {labels,totals,rows,high,fmt}=flowData(state,index);
  const openingDay=firstGameDay(state);
  return <section aria-labelledby="bk-flow-heading">
    <Title id="bk-flow-heading" side={<Segment items={[1,5,20].map(n=>[n,n+'일'])} action="bk-flow-range" selected={view.flowPeriod}/>}>투자자 동향</Title>
    <div className="bk-flow-bars">{totals.map(({net},j)=><div key={labels[j]}><span>{labels[j]}</span><i><em className={net>=0?'positive':'negative'} style={{'--width':Math.abs(net)/high*49+'%'}}/></i>
      <b className={cls(net)}>{(net>0?'+':'')+fmt(net)}</b></div>)}</div>
    <Table name="투자자별 순매수 내역" columns={['기준일',...labels]}>{[...rows].reverse().map(({b,net})=><tr key={b.key}><th scope="row">{shortDayLabel(b.day,openingDay)}</th>
      {net.map((amount,i)=><td key={labels[i]} className={cls(amount)}>{(amount>0?'+':'')+fmt(amount)}</td>)}</tr>)}</Table>
  </section>;
}
export function TradeActivityPanel({state:initial,index}){
  const state=useViewUpdate(initial,marketQuotes);
  return <><FlowPanel state={state} index={index}/><HistoryPanel state={state} index={index}/></>;
}

const dialWidth=126,dialHeight=68,dialRadius=dialWidth/2,dialInnerRadius=dialRadius-16;
const dialAngle=Math.PI/sentimentBands.length,scaleRadius=dialInnerRadius-7;
function dialPosition(angle,radius){
  return {
    left:(50-100*radius*Math.cos(angle)/dialWidth)+'%',
    top:(100*(dialRadius-radius*Math.sin(angle))/dialHeight)+'%',
  };
}
function scoreAngle(score,index=sentimentBands.findIndex(({max})=>score<=max)){
  const {min,max}=sentimentBands[index];
  // Each stage occupies the same arc width, so interpolate within its score range.
  const start=min===0?0:min-.5,end=max===100?100:max+.5;
  return (index+(score-start)/(end-start))*dialAngle;
}
const sentimentLabelPositions=sentimentBands.map((_,index)=>{
  const angle=(index+.5)*dialAngle;
  return {
    ...dialPosition(angle,(dialRadius+dialInnerRadius)/2),
    transform:'translate(-50%,-50%) rotate('+(angle*180/Math.PI-90)+'deg)',
  };
});
const sentimentScale=Array.from({length:21},(_,index)=>{
  const value=index*5;
  return {value,position:dialPosition(scoreAngle(value),scaleRadius)};
});

function drawSentimentDial(canvas,score,selected){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const {width,height}=canvas;
  const bandCount=sentimentBands.length;
  const style=getComputedStyle(canvas);
  const track=style.getPropertyValue('--sentiment-track').trim();
  const fill=style.getPropertyValue('--sentiment-fill').trim();
  ctx.clearRect(0,0,width,height);

  for(let row=0;row<dialRadius;row++){
    const y=dialRadius-row-.5;
    for(let col=0;col<width;col++){
      const x=col+.5-dialRadius,radius=Math.hypot(x,y);
      if(radius<dialInnerRadius||radius>dialRadius)continue;
      const step=Math.atan2(y,-x)/dialAngle,boundary=Math.round(step);
      const gap=boundary>0&&boundary<bandCount?1.3:0;
      if(Math.sin(Math.abs(step-boundary)*dialAngle)*radius<gap)continue;
      ctx.fillStyle=Math.floor(step)===selected?fill:track;
      ctx.fillRect(col,row,1,1);
    }
  }

  if(selected<0)return;
  const angle=scoreAngle(score,selected);
  const directionX=-Math.cos(angle),directionY=Math.sin(angle),length=scaleRadius-9;
  ctx.fillStyle=style.color;
  for(let row=0;row<height;row++){
    const y=dialRadius-row-.5;
    for(let col=0;col<width;col++){
      const x=col+.5-dialRadius,distance=x*directionX+y*directionY;
      if(distance<0||distance>length)continue;
      const offset=Math.abs(x*directionY-y*directionX);
      if(offset<=1.2+2*(1-distance/length))ctx.fillRect(col,row,1,1);
    }
  }
  ctx.fillRect(dialRadius-3,dialRadius-3,6,6);
}

function SentimentGauge({score}){
  const selected=score===null?-1:sentimentBands.findIndex(({max})=>score<=max);
  const active=sentimentBands[selected],canvas=useRef(null);
  useLayoutEffect(()=>drawSentimentDial(canvas.current,score,selected),[score,selected]);
  return <div className="bk-sentiment-gauge" data-band={active?.id}>
    <div className="bk-sentiment-face" aria-hidden="true">
      <canvas className="bk-sentiment-dial" ref={canvas} width={dialWidth} height={dialHeight} aria-hidden="true"/>
      {sentimentBands.map(({id,label},index)=><span key={id} className="bk-sentiment-label"
        data-active={index===selected?'':undefined} style={sentimentLabelPositions[index]}>{label}</span>)}
      <div className="bk-sentiment-ticks">
        {sentimentScale.map(({value,position})=><span key={value} style={position}>{value%25===0?value:null}</span>)}
      </div>
    </div>
    {active?<div className="bk-sentiment-score" role="meter" aria-label="공포·탐욕 지수"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={score+'점, '+active.label}>
      <b>{score}</b><span>/ 100</span>
    </div>:<p className="bk-sentiment-score">집계 전</p>}
  </div>;
}

export function SentimentPanel({state:initial,index}){
  const state=useViewUpdate(initial,marketQuotes);
  const title='공포·탐욕 지수',daily=chartBars(state,index,'D'),openingDay=firstGameDay(state);
  const {score}=sentimentIndex(daily,investorActivity(state,index)),history=sentimentHistory(state,index,daily);
  return <>
    <Title side={<TermHelp label={title} iconOnly description="최근 주가와 거래 흐름으로 투자 심리를 보여줘. 낮을수록 공포, 높을수록 탐욕이야."/>}>{title}</Title>
    <SentimentGauge score={score}/>
    {history.length>0&&<ol className="bk-sentiment-history" aria-label="최근 거래일 마감 지수">
      {history.map(({day,score})=>{
        const band=sentimentBands.find(({max})=>score<=max);
        return <li key={day} data-band={band.id}>
          <div><small>{shortDayLabel(day,openingDay)}</small><strong>{band.label}</strong></div>
          <b className="bk-sentiment-history-score">{score}<span className="bk-sr">점</span></b>
        </li>;
      })}
    </ol>}
  </>;
}
function FundMembers({codes,weight}){
  return <ul className="bk-fund-members">{codes.map(code=>{
    const index=symbolIndex[code],member=stocks[index];
    const row=<>
      <span className="bk-fund-mark"><CompanyMark asset={member} size={26}/></span>
      <span className="bk-fund-name">{member.name}</span>
      {weight&&<b className="bk-fund-weight">{weight}</b>}
      {!member.archiveOnly&&<Icon name="down"/>}
    </>;
    return <li key={code}>{member.archiveOnly?<span className="bk-fund-member">{row}</span>:
      <button type="button" className="bk-fund-member" data-act="symbol" data-id={index}>{row}</button>}</li>;
  })}</ul>;
}

function FundTrackingSection({codes}){
  const basket=codes.length>1,weight=basket?percent(100/codes.length):null;
  const note=basket?'기준 비중은 추종 대상의 수익률을 계산할 때 각 종목이 차지하는 비율이야.':
    '이 ETF가 수익률을 따라가는 상품이야.';
  return <section className="bk-finance-section" aria-labelledby="bk-fund-tracking-heading">
    <header className="bk-finance-heading"><h2 id="bk-fund-tracking-heading">추종 대상</h2>
      <TermHelp label="추종 대상" iconOnly description={note}/></header>
    {basket&&<div className="bk-fund-basis"><span>{codes.length}종</span><span>기준 비중</span></div>}
    <FundMembers codes={codes} weight={weight}/>
  </section>;
}

export function InstrumentInfo({state:initial,index}){
  const state=useViewUpdate(initial,marketQuotes);
  const issue=stocks[index],focus=view.analysisFocus?.code===issue.code?view.analysisFocus:null;
  if(issue.kind==='주식')return <CompanyFinancials state={state} index={index} focus={focus}/>;
  const {title,rows,metadataTitle,metadata,tracking,explanation}=productInfo(state,index);
  if(metadata)return <div className="bk-financials">
    <MetricsSection headingId="bk-investment-heading" title={title} rows={rows}/>
    <MetricsSection headingId="bk-product-details-heading" title={metadataTitle} rows={metadata} list/>
    {tracking&&<FundTrackingSection codes={tracking}/>}
  </div>;
  return <><Title>{title}</Title><dl className="bk-metrics bk-metrics-key">
    {rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>{explanation&&<p className="bk-note">{explanation}</p>}</>;
}
const impactLabels={positive:'호재',negative:'악재',neutral:'중립'};
export function InstrumentNews({state:initial,index}){
  const state=useViewUpdate(initial,marketQuotes),{day,cursor}=marketClock(state);
  const minute=publicationMinute(state,day*288+cursor),openingDay=firstGameDay(state);
  const stories=useMemo(()=>newsData(state,index),[day,cursor,index,state.ritualEvents]);
  const rows=useMemo(()=>stories.map(({story,impact})=>
    <button type="button" className="bk-story" key={story.id} data-act="article" data-value={story.id}>
      <span className="bk-story-impact" data-impact={impact}><span className="bk-story-impact-label">{impactLabels[impact]}</span></span>
      <span className="bk-story-copy">
        <span className="bk-story-meta"><small>{publicationLabel(story,minute,openingDay)}</small><TopicBadge story={story}/></span>
        <span className="news-story-title"><b>{headline(story)}</b></span>
      </span>
    </button>),[stories,minute,openingDay]);
  return <section className="bk-chart-news" aria-labelledby="bk-chart-news-heading">
    <header className="bk-panel-title"><h2 id="bk-chart-news-heading">소식</h2></header>
    {rows.length?rows:<p className="bk-empty">현재 시각까지 발행된 관련 소식이 없어.</p>}
  </section>;
}
