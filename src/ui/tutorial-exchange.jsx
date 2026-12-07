import {useLayoutEffect,useRef} from 'react';
import {cash,cls} from '../game/broker-data.mjs';
import {orderAmounts,orderFeeRate,limit} from '../game/market.mjs';
import {stocks,symbolIndex} from '../game/world.mjs';
import {plotChart} from '../game/plot.mjs';
import {defaultStudies} from '../game/studies.mjs';
import {GuidedInstrument,MarketTrendInk,OwnStockListing} from './exchange.jsx';
import {InstrumentListRow} from './exchange-list.jsx';
import {Icon} from './controls.jsx';
import {OrderScreen} from './order.jsx';

const index=symbolIndex.BTJH;
const asset=stocks[index];
const pastPrices=[.977,.988,.984,.993,.99,1.002,.997,1];
const params=defaultStudies();
const emptyFills=new Map();
const oneShareOrder={i:index,qty:1,side:'buy',kind:'market'};
const emptyPositions=Object.freeze(Array(stocks.length).fill(0));
const openingAccount={mental:75,orders:emptyPositions,orderPrices:[],holdings:emptyPositions,costs:emptyPositions};

function PracticeChart({base,price,average}){
  const canvas=useRef(null);
  useLayoutEffect(()=>{
    const node=canvas.current;
    const closing=pastPrices.map(factor=>Math.round(base*factor));
    const rising=price>base;
    closing.push(price);
    const wick=Math.max(1,Math.round(base*.004));
    const bars=closing.map((c,i)=>{
      const o=closing[i-1]??c-wick;
      return {key:i*288,day:i,o,h:Math.max(o,c)+wick,l:Math.min(o,c)-wick,c,
        v:rising&&i===closing.length-1?28:8+(i%5)};
    });
    const model={bars,tf:'D',params,fills:emptyFills,digits:0,currentPrice:price,average};
    const view={count:bars.length+3,offset:0,detailed:true,drawings:[]};
    const review=average!==undefined?node.closest('.tutorial-exchange'):null;
    const render=()=>{
      if(review)view.maxPricePlotHeight=Math.floor(review.getBoundingClientRect().bottom-node.getBoundingClientRect().top);
      plotChart(node,model,view);
    };
    render();
    const observer=new ResizeObserver(render);
    observer.observe(node);
    if(review)observer.observe(review);
    return ()=>observer.disconnect();
  },[base,price,average]);
  return <section className="terminal pro-chart tutorial-quote-chart" aria-label="가격 차트">
    <canvas ref={canvas} role="img" aria-label={price>base?'매수 뒤 주가가 5% 오른 차트':'변투지주 주가 차트'}/>
  </section>;
}

function PracticeMarket({pay,base,onOpen,interactive}){
  return <div className="broker bk-overview" role="region" aria-label="거래소">
    <header className="bk-toolbar view-heading tutorial-exchange-heading">
      <Icon name="market"/><h1>거래소</h1>
    </header>
    <MarketTrendInk/>
    <div className="bk-overview-sections">
      <section className="bk-explore">
        <div className="bk-heading bk-explore-heading"><h2>탐색</h2></div>
        <p id="guide-stock-open" className="tutorial-exchange-cue">변투지주를 눌러 1주 가격을 살펴보자.</p>
        <OwnStockListing>
          <InstrumentListRow asset={asset} index={index} rank={1} onOpen={onOpen}
            guideHintId={interactive?'guide-stock-open':undefined} price={cash(base)} pct={0} trend={pastPrices.map(factor=>factor*base)}/>
        </OwnStockListing>
        <dl className="tutorial-exchange-facts">
          <div><dt>구매 가능 금액</dt><dd>{cash(pay)}</dd></div>
        </dl>
      </section>
    </div>
  </div>;
}

export function TutorialExchange({step,pay,onStep,interactive=true}){
  const page=useRef(null);
  // Keep the percentage exact and leave enough cash to pay for even a single successful hit.
  const base=Math.max(20,Math.floor(pay/40)*20);
  const price=step==='rise'?base+base/20:base;
  const rising=price>base;
  const quote={price,change:price-base,pct:rising?5:0};
  const held=step==='filled'||step==='wait'||rising;
  const feeRate=orderFeeRate(openingAccount,index,oneShareOrder.qty,base);
  const amounts=orderAmounts(index,oneShareOrder.qty,base,feeRate);
  const orderMath={valid:true,max:limit(openingAccount,index,oneShareOrder.side,base,pay),buyingPower:pay,
    fitsLot:true,over:amounts.total>pay,feeRate,decrease:null,increase:null,...amounts};
  useLayoutEffect(()=>{
    if(!interactive)return;
    page.current.querySelector('button[data-guide-target]:enabled')?.focus({preventScroll:true});
  },[step,interactive]);
  return <div ref={page} className="tutorial-exchange" data-tutorial-screen={step}>
    {step==='market'?<PracticeMarket pay={pay} base={base} interactive={interactive} onOpen={()=>onStep('detail')}/>:
      step==='buy'?<OrderScreen state={openingAccount} modal={oneShareOrder} math={orderMath}
        guide={{quote,onBuy:()=>onStep('filled'),hint:'결제액을 확인하고 변투지주 1주를 사 보자.'}}/>:
      <GuidedInstrument index={index} quote={quote} held={held} onBuy={()=>onStep('buy')}>
        <PracticeChart base={base} price={price} average={held?amounts.total:undefined}/>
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
