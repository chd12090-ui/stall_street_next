import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {cash,cls} from '../game/broker-data.mjs';
import {orderAmounts,orderFeeRate,limit} from '../game/market.mjs';
import {stocks,symbolIndex} from '../game/world.mjs';
import {plotChart} from '../game/plot.mjs';
import {defaultStudies} from '../game/studies.mjs';
import {playGameSound} from '../game/game-audio.mjs';
import {tutorialSharePrice as base} from '../game/tutorial-practice.mjs';
import {GuidedInstrument,MarketTrendInk,OwnStockListing} from './exchange.jsx';
import {InstrumentListRow} from './exchange-list.jsx';
import {Icon} from './controls.jsx';
import {OrderScreen} from './order.jsx';

const index=symbolIndex.BTJH;
const asset=stocks[index];
const pastPrices=[.977,.988,.984,.993,.99,1.002,.997,1];
// Each tick updates the current candle's close, high and low. The second column advances the candle.
const priceTicks=[
  [160,0,22],[315,0,-12],[510,0,132],
  [655,1,111],[820,1,56],[1030,1,75],
  [1180,2,118],[1330,2,236],[1500,2,308],
  [1660,3,265],[1810,3,212],[1945,3,252],
  [2070,4,310],[2200,4,408],[2335,4,380],[2520,4,500],
];
const priceAt=(base,basisPoints)=>base+Math.round(base*basisPoints/10_000);
const lastTick=priceTicks.length;
const params=defaultStudies();
const emptyFills=new Map();
const oneShareOrder={i:index,qty:1,side:'buy',kind:'market'};
const emptyPositions=Object.freeze(Array(stocks.length).fill(0));
const openingAccount={mental:75,orders:emptyPositions,orderPrices:[],holdings:emptyPositions,costs:emptyPositions};

function PracticeChart({price,average,tickCount}){
  const canvas=useRef(null);
  useLayoutEffect(()=>{
    const node=canvas.current;
    const closing=[...pastPrices,1].map(factor=>Math.round(base*factor));
    const wick=Math.max(1,Math.round(base*.004));
    const bars=closing.map((c,i)=>{
      const o=closing[i-1]??c-wick;
      return {key:i*288,day:i,o,h:Math.max(o,c)+wick,l:Math.min(o,c)-wick,c,v:8+i%5};
    });
    const low=Math.min(...bars.map(bar=>bar.l));
    const high=priceAt(base,priceTicks.at(-1)[2])+wick;
    const first=bars.length-1;
    for(const [,candle,basisPoints] of priceTicks.slice(0,tickCount)){
      const i=first+candle,c=priceAt(base,basisPoints),o=bars[i-1].c;
      const bar=bars[i]??(bars[i]={key:i*288,day:i,o,h:o,l:o,c:o,v:8});
      bar.h=Math.max(bar.h,c+wick);
      bar.l=Math.min(bar.l,c-wick);
      bar.c=c;
      bar.v+=4;
    }
    const model={bars:bars.slice(-closing.length),tf:'D',params,fills:emptyFills,digits:0,currentPrice:price,average};
    const view={count:closing.length+3,offset:0,detailed:true,drawings:[]};
    const review=average!==undefined?node.closest('.tutorial-exchange'):null;
    if(review)view.priceRange={low,high};
    const render=()=>{
      if(review)view.maxPricePlotHeight=Math.floor(review.getBoundingClientRect().bottom-node.getBoundingClientRect().top);
      plotChart(node,model,view);
    };
    render();
    const observer=new ResizeObserver(render);
    observer.observe(node);
    if(review)observer.observe(review);
    return ()=>observer.disconnect();
  },[price,average,tickCount]);
  return <section className="terminal pro-chart tutorial-quote-chart" aria-label="가격 차트">
    <canvas ref={canvas} role="img" aria-label={tickCount===lastTick?'매수 뒤 주가가 5% 오른 차트':'변투지주 주가 차트'}/>
  </section>;
}

function PracticeMarket({onOpen,interactive}){
  return <div className="broker bk-overview" role="region" aria-label="거래소">
    <header className="bk-toolbar view-heading tutorial-exchange-heading">
      <Icon name="market"/><h1>거래소</h1>
    </header>
    <MarketTrendInk/>
    <OwnStockListing showHeading={false}>
      <p id="guide-stock-open" className="tutorial-cue">변투지주를 눌러 1주 가격을 확인해 보자.</p>
      <InstrumentListRow asset={asset} index={index} rank={1} onOpen={onOpen}
        guideHintId={interactive?'guide-stock-open':undefined} price={cash(base)} pct={0} trend={pastPrices.map(factor=>factor*base)}/>
    </OwnStockListing>
  </div>;
}

export function TutorialExchange({step,pay,onStep,sound,interactive=true}){
  const page=useRef(null);
  const [tick,setTick]=useState(0);
  useEffect(()=>{
    if(step!=='wait')return;
    const timers=priceTicks.map(([delay],i)=>setTimeout(()=>{
      if(sound&&!document.hidden)playGameSound('tutorialChartTick');
      if(i+1===lastTick)onStep('rise');
      else setTick(i+1);
    },delay));
    return ()=>timers.forEach(clearTimeout);
  },[step,onStep,sound]);
  const tickCount=step==='rise'?lastTick:step==='wait'?tick:0;
  const price=priceAt(base,priceTicks[tickCount-1]?.[2]??0);
  const quote={price,change:price-base,pct:(price-base)/base*100};
  const held=step==='filled'||step==='wait'||step==='rise';
  const feeRate=orderFeeRate(openingAccount,index,oneShareOrder.qty,base);
  const amounts=orderAmounts(index,oneShareOrder.qty,base,feeRate);
  const orderMath={valid:true,max:limit(openingAccount,index,oneShareOrder.side,base,pay),buyingPower:pay,
    fitsLot:true,over:amounts.total>pay,feeRate,decrease:null,increase:null,...amounts};
  useLayoutEffect(()=>{
    if(!interactive)return;
    page.current.querySelector('button[data-guide-target]:enabled')?.focus({preventScroll:true});
  },[step,interactive]);
  return <div ref={page} className="tutorial-exchange" data-tutorial-screen={step}>
    {step==='market'?<PracticeMarket interactive={interactive} onOpen={()=>onStep('detail')}/>:
      step==='buy'?<OrderScreen state={openingAccount} modal={oneShareOrder} math={orderMath}
        guide={{quote,onBuy:()=>onStep('filled'),hint:'결제액을 확인하고 1주를 사 보자.'}}/>:
      <GuidedInstrument index={index} quote={quote} held={held} onBuy={()=>onStep('buy')}>
        <PracticeChart price={price} tickCount={tickCount} average={held?amounts.total:undefined}/>
        {held&&<dl className="tutorial-exchange-facts">
          <div><dt>보유 수량</dt><dd>1주</dd></div>
          <div><dt>매수 가격</dt><dd>{cash(base)}</dd></div>
          <div><dt>평가 손익</dt><dd className={cls(price-amounts.total)}>
            {price>amounts.total?'+':''}{cash(price-amounts.total)}
          </dd></div>
        </dl>}
      </GuidedInstrument>}
  </div>;
}
