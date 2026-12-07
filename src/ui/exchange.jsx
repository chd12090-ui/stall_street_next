import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import * as broker from '../game/broker.mjs';
import * as terminal from '../game/terminal.mjs';
import {marketQuotes,chartReadouts} from '../game/exchange-events.mjs';
import {quoteInfo,quoteTrend} from '../game/tape.mjs';
import {stocks,symbolIndex} from '../game/world.mjs';
import {dollarQuote,leveragedPurchaseLock,localRates} from '../game/market.mjs';
import {hasGlasses} from '../game/ai-glasses.mjs';
import {cash,cls,number} from '../game/broker-data.mjs';
import {ActivityLinks} from './accounts.jsx';
import {countries} from '../game/atlas-data.mjs';
import {watch} from '../game/discovery.mjs';
import {Flag} from './news-marks.jsx';
import {InstrumentArt,InstrumentListRow,QuoteChange} from './exchange-list.jsx';
import {TradeActivityPanel,SentimentPanel,InstrumentInfo,InstrumentNews} from './exchange-panels.jsx';
import {FriendActivity} from './exchange-friend-activity.jsx';
import {BrokerAccount} from './exchange-account.jsx';
import {Select,useFundHistory,useViewUpdate,ShareButton} from './exchange-controls.jsx';
import {Icon,Sheet} from './controls.jsx';
import {ExchangeCalendar} from './exchange-calendar.jsx';
export {NewsPage} from './newspaper.jsx';
export {ChartSettings} from './chart-settings.jsx';

const view=broker.brokerView;
const marketIndices=[symbolIndex.HRIDX,symbolIndex.AMIDX];
const indexRefreshMs=900,readingsPerIndex=5;
const collapsedResultCount=12;
const readIndexQuotes=state=>[
  ...marketIndices.map(index=>({label:stocks[index].name,...quoteInfo(state,index)})),
  {label:'원·달러 환율',unit:'원',...dollarQuote(state)},
];
function Favorite({index}){
  const asset=stocks[index],saved=watch.has(asset.code);
  return <button type="button" className="bk-fave" data-act="favorite" data-value={asset.code} aria-label={asset.name+' 관심 '+(saved?'해제':'추가')}
    aria-pressed={saved}><Icon name={saved?'star-filled':'star'}/></button>;
}
function ActionTabs({items,action,current}){
  return items.map(([id,name])=><button key={id} type="button" data-act={action} data-value={id} aria-pressed={id===current} className={id===current?'active':''}>{name}</button>);
}
export function OwnStockListing({children,showHeading=true}){
  return <section className="bk-own-listing" aria-labelledby={showHeading?'bk-own-listing-title':undefined}
    aria-label={showHeading?undefined:'변투지주'}>
    {showHeading&&<h3 className="bk-listcap" id="bk-own-listing-title">자사주</h3>}{children}
  </section>;
}
export function MarketTrendInk(){
  return <svg className="bk-spark-ink" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="bk-trend-fill" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="3" y2="30">
      <stop stopColor="var(--px-pine)" stopOpacity=".21"/>
      <stop offset=".55" stopColor="var(--scene-accent-edge)" stopOpacity=".24"/>
      <stop offset="1" stopColor="var(--scene-accent-edge)" stopOpacity="0"/>
    </linearGradient>
  </defs></svg>;
}
function Results({initial,scope}){
  const state=useViewUpdate(initial,marketQuotes),root=useRef(null),ranking=useRef(null);
  const [expanded,setExpanded]=useState(false);
  const rates=localRates(state),rate=rates[view.money];
  // Live value rankings stay in place while a row has focus.
  const liveRank=view.sort==='turn'||view.sort==='cap';
  const keepOrder=ranking.current?.scope===scope&&(!liveRank||root.current?.contains(document.activeElement));
  const visible=keepOrder?
    ranking.current.visible.map(row=>({...row,q:quoteInfo(state,row.i),rate:rates[row.a.currency]||1})):broker.findRows(state,scope);
  ranking.current={scope,visible};
  const ownStock=view.group==='all'||view.group==='domestic'?visible.find(({a})=>a.companyStock):null;
  const listings=ownStock?visible.filter(row=>row!==ownStock):visible;
  const total=listings.length;
  function renderRow({a,i,q,rate:quoteRate},rank){
    const lock=leveragedPurchaseLock(state,i);
    return <InstrumentListRow key={i} asset={a} index={i} rank={rank} lock={lock}
      trend={lock?undefined:quoteTrend(state,i,q)} price={lock?undefined:cash(q.price*quoteRate/rate,view.money)} pct={q.pct}/>;
  }
  return <div id="bk-results" ref={root}>
    {ownStock&&<OwnStockListing>{renderRow(ownStock,1)}</OwnStockListing>}
    {(total>0||!ownStock)&&<div className="bk-listcap"><span>종목 <b>{total}</b></span></div>}
    <div id="bk-explore-list">{(expanded?listings:listings.slice(0,collapsedResultCount)).map((row,rank)=>renderRow(row,rank+1))}</div>
    {total>collapsedResultCount&&<button type="button" className="bk-show-more" aria-controls="bk-explore-list"
      aria-expanded={expanded} onClick={()=>setExpanded(open=>!open)}>{expanded?'접기':'펼치기'}</button>}
    {!total&&!ownStock&&<p className="bk-empty">{view.group==='favorites'?'즐겨찾기에 추가한 종목이 없어.':'조건에 맞는 종목이 없어.'}</p>}</div>;
}
function Account({initial}){
  const state=useViewUpdate(initial,marketQuotes);
  return <BrokerAccount state={state}/>;
}
function IndexReading({quote:{label,price,pct,unit},outgoing=false}){
  return <span className="bk-index-line" data-currency={unit?'':undefined} data-outgoing={outgoing?'':undefined} aria-hidden={outgoing||undefined}>
    <b>{label}</b><span>{number(price,2)}{unit}</span>
    <QuoteChange className="bk-index-change" value={pct}/>
  </span>;
}
function IndexTicker({initial}){
  const latest=useRef(initial);
  const [frame,setFrame]=useState(()=>({reading:0,quotes:readIndexQuotes(initial)}));
  useEffect(()=>{
    latest.current=initial;
    return marketQuotes.subscribe(state=>{latest.current=state;});
  },[initial]);
  useEffect(()=>{
    const timer=setInterval(()=>{
      const quotes=readIndexQuotes(latest.current);
      setFrame(previous=>({reading:previous.reading+1,quotes}));
    },indexRefreshMs);
    return ()=>clearInterval(timer);
  },[]);
  const {quotes}=frame;
  const step=Math.floor(frame.reading/readingsPerIndex),current=step%quotes.length;
  const previous=(current+quotes.length-1)%quotes.length;
  return <div className="bk-index-ticker" role="group" aria-label="시장 지수 및 원·달러 환율">
    <div className="bk-index-window" key={current} data-moving={step>0?'':undefined}>
      {step>0&&<IndexReading quote={quotes[previous]} outgoing/>}
      <IndexReading quote={quotes[current]}/>
    </div>
  </div>;
}
export function MarketSearchSheet({state:initial}){
  const state=useViewUpdate(initial,marketQuotes);
  const [query,setQuery]=useState('');
  const results=broker.searchInstruments(query);
  return <Sheet title="종목 검색" theme="bk-search-sheet">
    <label className="bk-search-entry">
      <Icon name="search"/>
      <input id="bk-search" type="search" aria-label="종목명, 티커, 시장 검색"
        placeholder="종목명, 티커, 시장 검색" autoComplete="off" value={query} onChange={event=>setQuery(event.target.value)}/>
    </label>
    {query.trim()&&<p className="bk-search-count" role="status">{results.length?'검색 결과 '+results.length+'개':'검색 결과가 없어요'}</p>}
    {results.length>0&&<ul className="bk-search-results" aria-label="종목 검색 결과">
      {results.map(({a,i})=>{
        const lock=leveragedPurchaseLock(state,i);
        return <li key={a.code}><button type="button" data-act="symbol" data-id={i} data-locked={lock?'':undefined}>
          <InstrumentArt asset={a} locked={Boolean(lock)}/>
          <span className="bk-search-name"><b>{a.name}</b>{!a.indexTracker&&<small>{a.ticker}</small>}</span>
          {lock?<span className="bk-lock-requirement">{lock}</span>:<strong>{cash(quoteInfo(state,i).price,a.currency)}</strong>}
        </button></li>;
      })}
    </ul>}
  </Sheet>;
}
function MarketFilters({scope}){
  const strip=useRef(null),group=view.group;
  const hasSectors=!['fund','coin','favorites'].includes(group);
  useLayoutEffect(()=>{
    const row=strip.current,selected=row.querySelector('[aria-pressed="true"]');
    if(!selected)return;
    const stripBounds=row.getBoundingClientRect(),buttonBounds=selected.getBoundingClientRect();
    if(buttonBounds.left<stripBounds.left)row.scrollLeft+=buttonBounds.left-stripBounds.left;
    else if(buttonBounds.right>stripBounds.right)row.scrollLeft+=buttonBounds.right-stripBounds.right;
  },[group]);
  return <>
    <div className="bk-heading bk-explore-heading">
      <h2>탐색</h2>
      <div className="bk-selects">
        {hasSectors&&<Select className="ui-compact" id="bk-sector" aria-label="섹터" value={view.sector}>
          {broker.sectorOptions(scope).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </Select>}
        <Select className="ui-compact" id="bk-sort" aria-label="종목 정렬" value={view.sort}>
          {broker.sortOrders.map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </Select>
      </div>
    </div>
    <div className="bk-category-strip" ref={strip} role="group" aria-label="탐색 필터">
      {broker.productFilters.map(([id,label,icon])=><button key={id} type="button" data-act="bk-group"
        data-value={id} aria-pressed={id===group}>
        <Icon name={icon}/><span>{label}</span>
      </button>)}
    </div>
    {group==='fund'&&<div className="bk-filter bk-etf-filter" role="group" aria-label="ETF 종류">
      <ActionTabs items={broker.etfFilters} action="bk-fund" current={view.fundType}/>
    </div>}
  </>;
}
function Overview({initial:state}){
  const scope=broker.matchingInstruments();
  return <div className="broker bk-overview" role="region" aria-label="거래소"><header className="bk-toolbar view-heading">
    <IndexTicker initial={state}/>
    <div className="view-toolbar-actions">
      <button className="view-toolbar-button" type="button" data-act="market-search"
        aria-haspopup="dialog" aria-label="종목 검색 열기" title="종목 검색"><Icon name="search"/></button>
      <button className="view-toolbar-button" type="button" data-act="tab" data-tab="market/calendar" aria-label="캘린더" title="캘린더"><Icon name="calendar"/></button>
      <button className="view-toolbar-button" type="button" data-act="shop" aria-haspopup="dialog" aria-label="암시장" title="암시장"><Icon name="black-market"/></button>
    </div></header>
    <MarketTrendInk/>
    <div className="bk-overview-sections">
      <Account initial={state}/>
      <section className="bk-explore"><MarketFilters scope={scope}/>
        <Results key={[view.group,view.fundType,view.sector,view.sort].join('/')} initial={state} scope={scope}/></section>
      <ActivityLinks state={state}/>
    </div></div>;
}

const initialReadout={prices:[],tone:'even',date:null};
const chartModes=[['line','선 차트'],['candle','봉 차트']];
function ChartModeIcon({mode}){
  return <svg width="22" height="16" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
    {mode==='line'
      ? <path d="M1 14l7-8 6 4 8-8" stroke="var(--color-rise-mark)" strokeWidth="2" fill="none" strokeLinejoin="round"/>
      : <>
        <path d="M5 4v11m14-14v13" stroke="var(--color-rise-mark)"/>
        <path d="M12 2v12" stroke="var(--color-fall-mark)"/>
        <path d="M3 8h4v4H3zm14-3h4v6h-4z" fill="var(--color-rise-mark)"/>
        <path d="M10 5h4v5h-4z" fill="var(--color-fall-mark)"/>
      </>}
  </svg>;
}
function CandlePrices(){
  const reading=useViewUpdate(initialReadout,chartReadouts);
  return <>
    <div className="bar-heading"><b id="candle-inspect-title">선택한 구간의 가격</b>{reading.date&&<span>{reading.date}</span>}</div>
    <dl id="ohlc" className="ohlc">{reading.prices.map(([label,num])=><div key={label}><dt>{label}</dt><dd className={reading.tone}>{num}</dd></div>)}</dl>
  </>;
}
function ChartTools({detailed}){
  const mode=detailed?'candle':'line';
  return <div className="chart-tools-row"><div className="ui-inset-switch chart-mode" role="group" aria-label="차트 유형" data-mode={mode}>
    {chartModes.map(([id,label])=><button key={id} type="button" data-act="chart-mode" data-value={id}
      aria-label={label} title={label} aria-pressed={mode===id}><ChartModeIcon mode={id}/></button>)}
  </div>
    {detailed&&<div className="analysis-toolbar">{[['draw-settings','그리기 도구','pencil'],['study-settings','지표 설정','settings']].map(([act,title,icon])=>
      <button type="button" key={act} className="t-setting ui-control ui-icon ui-compact" data-act={act} aria-haspopup="dialog" aria-label={title} title={title}><Icon name={'chart-'+icon}/></button>)}</div>}
  </div>;
}
function InstrumentControls({tab,chart}){
  return <div className="bk-detail-controls">
    <div className="bk-detail-controls-base">
      <nav className="bk-detail-tabs" aria-label="종목 정보 메뉴"><ActionTabs items={broker.detailTabs} action="bk-tab" current={tab}/></nav>
      {chart&&<ChartTools detailed={chart.detailed}/>}
    </div>
    {chart&&<section className="candle-inspect" id="candle-inspect" aria-labelledby="candle-inspect-title" hidden>
      <CandlePrices/>
    </section>}
  </div>;
}
function Chart({chart}){
  const {tf,detailed,minuteFrames,longFrames,intradayFrame}=chart;
  useLayoutEffect(()=>{
    terminal.mount();
    return terminal.unmount;
  },[detailed,tf]);
  useLayoutEffect(()=>terminal.resetChartViewport,[]);
  useLayoutEffect(()=>{terminal.repaintChart();});
  const menuItem=(id,label,selected)=><button key={id} type="button" data-act="interval" data-value={id} aria-pressed={selected} className={selected?'active':''}>{label}</button>;
  const chartName=detailed?(tf==='T'?'틱 차트':'캔들 차트'):'선형 가격 차트';
  return <section className="terminal pro-chart" aria-label="가격 차트">
    {detailed&&<div id="draw-status" role="status"/>}{chart.legend.length>0&&<div className="plot-legend">
      {chart.legend.map(({label,color})=><span key={label}>{color&&<i style={{'--swatch':color}}/>}{label}</span>)}
    </div>}
    <canvas id="terminal-plot" tabIndex={0} role="application" aria-controls="candle-inspect" aria-label={chartName+'. 탭하거나 방향키를 누르면 선택한 가격을 확인해. 드래그하거나 가로 휠로 이동해. 두 손가락, 세로 휠 또는 +와 −로 확대·축소해.'}/>
    <div className="tf-tabs" role="group" aria-label="봉 주기"><span className="tf-intraday">
      {menuItem(intradayFrame,minuteFrames.find(([id])=>id===intradayFrame)[1],chart.isIntraday)}
      <span className="tf-period-picker"><Select caretOnly className="ui-compact" id="chart-intraday" aria-label="틱·분봉 주기" value={intradayFrame}>
        {minuteFrames.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select></span></span>
      {longFrames.map(([id,label])=>menuItem(id,label,tf===id))}</div>
  </section>;
}

function QuoteHeading({a,q,day}){
  return <div className="bk-quote"><div className="bk-title-line">
    <h1 className="bk-symbol-name">{a.name}</h1>
    {!a.indexTracker&&<span className="bk-ticker"><Flag nation={a.country}/><span className="bk-sr">{(countries[a.country]?.name||'')+' 티커 '}</span>{a.ticker||a.code}</span>}
    {broker.instrumentSectors(a,day).map(([id,label])=>
      <span className="bk-ticker bk-topic" key={id} data-sector-id={id}>{label}</span>)}
    </div>
    <strong className="bk-symbol-price" data-live-price="">{cash(q.price,a.currency)}</strong>
    <div className="bk-change"><span>전일 대비</span> <b data-live-change="" className={cls(q.change)}>{broker.sessionChange(q,a.currency)}</b></div></div>;
}
function Quote({initial,index}){
  const state=useViewUpdate(initial,marketQuotes);
  return <QuoteHeading a={stocks[index]} q={quoteInfo(state,index)} day={state.day}/>;
}

function OrderButtons({index,sellDisabled,buyDisabled,buyLabel='구매하기',guided=false,onBuy,guideHintId}){
  return <div className="bk-order-buttons">
    <button type="button" className="sell ui-control ui-compact" data-act={guided?undefined:'trade'}
      data-side="sell" data-id={index} disabled={sellDisabled}>판매하기</button>
    <button type="button" className="buy ui-control ui-compact" data-act={guided?undefined:'trade'}
      data-side="buy" data-id={index} disabled={buyDisabled} onClick={onBuy}
      data-guide-target={guideHintId?'':undefined} aria-describedby={guideHintId}>{buyLabel}</button>
  </div>;
}
function OrderActions({initial,index}){
  const state=useViewUpdate(initial,marketQuotes),a=stocks[index],quantity=state.holdings[index],order=state.orders[index];
  const lock=leveragedPurchaseLock(state,index);
  if(a.archiveOnly&&!quantity&&!order)return <div className="bk-order-actions"><div className="bk-closed"><b>이전 상장 종목</b><span>시세 조회</span></div></div>;
  return <div className="bk-order-actions">
    {lock&&<div className="bk-locked-order"><Icon name="lock"/>{lock}</div>}
    {(!lock||quantity>0)&&<OrderButtons index={index} sellDisabled={a.archiveOnly&&!quantity}
      buyDisabled={a.archiveOnly||Boolean(lock)} buyLabel={a.archiveOnly?'구매 종료':lock?'구매 잠김':'구매하기'}/>}
  </div>;
}
function MarketBack({label}){
  return <button className="detail-back bk-back" type="button" data-act="tab" data-tab="market" aria-label={label}>
    <Icon name="down"/>
  </button>;
}
function InstrumentLayout({back,toolbar,quote,controls,tab='chart',busy,children,orders}){
  return <div className="broker bk-detail">
    <header className="bk-detail-top view-heading">{back}{toolbar}</header>
    {quote}{controls}
    <section className={'bk-panel bk-panel-'+tab} aria-busy={busy||undefined}>{children}</section>
    {orders}
  </div>;
}

export function GuidedInstrument({index,quote,held,onBuy,children}){
  return <InstrumentLayout
    back={<button className="detail-back bk-back" type="button" aria-label="종목 목록으로 돌아가기" disabled><Icon name="down"/></button>}
    quote={<div aria-live="polite"><QuoteHeading a={stocks[index]} q={quote}/></div>}
    controls={<div className="tutorial-stock-controls" inert><InstrumentControls tab="chart" chart={{detailed:true}}/></div>}
    orders={!held&&<div className="bk-order-actions">
      <p id="guide-order-open" className="tutorial-cue">구매하기를 눌러 결제액을 살펴보자.</p>
      <OrderButtons index={index} guided sellDisabled onBuy={onBuy} guideHintId="guide-order-open"/>
    </div>}>{children}</InstrumentLayout>;
}

function Instrument({state,index}){
  if(view.symbol!==index)broker.selectSymbol(index);
  const a=stocks[index],tab=view.tab,Panel={sentiment:SentimentPanel,flow:TradeActivityPanel,info:InstrumentInfo}[tab];
  const ready=useFundHistory(tab==='info'?null:index);
  const chart=ready&&tab==='chart'?terminal.chartView(state):null;
  return <InstrumentLayout tab={tab} busy={!ready}
    back={<MarketBack label="종목 목록으로 돌아가기"/>}
    toolbar={<div>{hasGlasses(state)&&!a.archiveOnly&&<button type="button" className="bk-ai-glasses"
      data-act="ai-forecast" data-id={index} aria-label="AI 안경으로 시세 예측" title="AI 안경" aria-haspopup="dialog">
      <Icon name="ai-glasses"/>
    </button>}<ShareButton kind="stock" content={a.code}/>{!a.archiveOnly&&<Favorite index={index}/>}</div>}
    quote={<Quote initial={state} index={index}/>}
    controls={<InstrumentControls tab={tab} chart={chart}/>}
    orders={<OrderActions initial={state} index={index}/>}>
      {!ready?<p className="bk-note" role="status">이전 시세를 불러오는 중…</p>:
        chart?<><Chart chart={chart}/><FriendActivity initial={state} code={a.code}/><InstrumentNews state={state} index={index}/></>:<Panel state={state} index={index}/>}
  </InstrumentLayout>;
}
export function MarketPage({state,assetId,calendar}){
  if(calendar)return <ExchangeCalendar state={state}/>;
  return assetId===null?<Overview initial={state}/>:<Instrument key={assetId} state={state} index={assetId}/>;
}
