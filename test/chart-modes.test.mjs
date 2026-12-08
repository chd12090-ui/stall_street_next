import test from 'node:test';
import assert from 'node:assert/strict';
import {colors,plotChart} from '../src/game/plot.mjs';
import {defaultStudies,calculate} from '../src/game/studies.mjs';
import {averagePurchasePrice,initial,position,placeOrder,advanceMarket} from '../src/game/market.mjs';
import {symbolIndex} from '../src/game/world.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';

test('the chart mode and explicitly enabled SMA survive reloads, with SMA off by default',async()=>{
  const store=new Map();
  globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  const state=initial(),i=symbolIndex.MOON;
  const chart=await import('../src/game/terminal.mjs?chart-test-default');
  chart.selectStock(i);
  const prefsKey='stall-street:chart-settings:1';
  assert.equal(JSON.parse(store.get(prefsKey)).count,undefined);
  assert.equal(chart.chartView(state).detailed,true);
  assert.doesNotMatch(chart.chartView(state).legend.map(item=>item.label).join(' '),/SMA/);
  chart.adjust('interval','W');
  chart.setChartDetail(false);
  const reloaded=await import('../src/game/terminal.mjs?chart-test-restored');
  const simple=reloaded.chartView(state);
  assert.equal(simple.detailed,false);
  assert.equal(simple.tf,'W');
  assert.deepEqual(simple.legend,[]);
  assert.ok(reloaded.orderLevels(state,i).levels.length);
  reloaded.setChartDetail(true);
  assert.deepEqual(reloaded.chartView(state).legend,[]);

  // A returning player who enabled SMA keeps it in the detailed chart.
  const prefs=JSON.parse(store.get(prefsKey));
  prefs.studies.sma.on=true;
  store.set(prefsKey,JSON.stringify(prefs));
  const {MarketPage}=await loadJsx(new URL('../src/ui/exchange.jsx',import.meta.url));
  const mounted=await import('../src/game/terminal.mjs'),render=()=>renderView(MarketPage,{state,assetId:i});
  assert.match(render(),/data-act="chart-mode" data-value="candle" aria-label="봉 차트"[^>]+aria-pressed="true"><svg[^>]*>.*?<\/svg><\/button>/);
  assert.match(render(),/class="plot-legend".*?SMA 60/);
  mounted.setChartDetail(false);
  const simpleHtml=render();
  assert.match(simpleHtml,/data-act="chart-mode" data-value="line" aria-label="선 차트"[^>]+aria-pressed="true"><svg[^>]*>.*?<\/svg><\/button>/);
  assert.match(simpleHtml,/data-value="W" aria-pressed="true"/);
  assert.doesNotMatch(simpleHtml,/class="plot-legend"|class="readouts"|data-act="study-settings"/);
  delete globalThis.localStorage;
});

test('resetting drawings clears the current symbol and interval and cancels the selected tool',async t=>{
  const chart=await import('../src/game/terminal.mjs?drawing-reset');
  const mark={tool:'level',points:[{key:288,v:102}]};
  const selected=symbolIndex.MOON+'/D',weekly=symbolIndex.MOON+'/W',other=symbolIndex.CORL+'/D';
  const remaining={[weekly]:[mark],[other]:[mark]};
  const writes=[];
  chart.bindChartDrawings({drawings:{...remaining,[selected]:[mark,mark]}},records=>writes.push(structuredClone(records)));
  globalThis.document={getElementById:()=>null};
  t.after(()=>delete globalThis.document);
  chart.selectStock(symbolIndex.MOON);
  chart.adjust('interval','D');
  chart.adjust('draw','trend');
  assert.equal(chart.settingsSnapshot().canReset,true);
  chart.adjust('draw','reset');
  assert.equal(chart.settingsSnapshot().active,null);
  assert.equal(chart.settingsSnapshot().canReset,false);
  assert.deepEqual(chart.chartDrawings(),remaining);
  chart.adjust('draw','reset');
  assert.deepEqual(writes,[remaining]);
});

function draw(average,detailed,prices=[101,104,99,103],volumes=[100,50,0,25],{count=10,offset=0,measureText=text=>({width:text.length*7})}={}){
  const bars=prices.map((c,day)=>({key:day*288,step:0,o:c-1,c,h:c+2,l:c-2,v:volumes[day],day}));
  const texts=[],strokes=[],fills=[];
  let path=[],dash=[];
  const ctx=new Proxy({
    measureText,
    fillText(text,x,y){texts.push({text,x,y,font:this.font,color:this.fillStyle});},
    fillRect(x,y,w,h){fills.push({x,y,w,h,color:this.fillStyle});},
    beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},
    setLineDash(pattern){dash=pattern;},
    stroke(){
      strokes.push({color:this.strokeStyle,path:[...path],dash:[...dash],dashOffset:this.lineDashOffset??0,
        width:this.lineWidth,cap:this.lineCap});
    }
  },{get:(target,key)=>key in target?target[key]:()=>{}});
  const params=defaultStudies(),model={bars,tf:'D',params,data:detailed?calculate(bars,params):null,
    currency:'USD',digits:2,currentPrice:bars.at(-1).c,average,fills:new Map(),target:null};
  const metric=plotChart({isConnected:true,clientWidth:310,style:{},getContext:()=>ctx},model,
    {count,offset,selected:null,detailed,drawings:[]});
  return {metric,texts,strokes,fills};
}

test('both chart modes label the live quote and purchase average separately on dashed lines',()=>{
  globalThis.window={devicePixelRatio:2};
  const measureText=text=>({width:text.length*7,actualBoundingBoxLeft:text.startsWith('1')?-2:-.5});
  for(const detail of [true,false]){
    const {metric,texts,strokes,fills}=draw(100.5,detail,undefined,undefined,{measureText});
    const avg=texts.find(v=>v.text==='내 평균 100.50'&&v.color===colors.averagePrice);
    const live=texts.find(v=>v.text==='103.00'&&v.color===colors.livePrice);
    const averageRule=strokes.find(s=>s.dash.length&&s.color===colors.averagePrice);
    const liveRule=strokes.find(s=>s.dash.length&&s.color===colors.livePrice);
    assert.ok(avg&&live);
    for(const caption of [avg,live]){
      assert.equal(caption.x-measureText(caption.text).actualBoundingBoxLeft,metric.left+2);
      assert.ok(caption.font.startsWith('12.5px '));
    }
    assert.ok(!texts.some(v=>v.text==='내 평균'));
    assert.deepEqual(averageRule.path.map(p=>p[0]),[metric.left,metric.right]);
    assert.deepEqual(liveRule.path.map(p=>p[0]),[metric.left,metric.right]);
    for(const rule of [averageRule,liveRule]){
      assert.deepEqual(rule.dash,[1.5,6.5]);
      assert.equal(rule.dash[0],rule.width);
      assert.equal(rule.cap,'butt');
    }
    assert.equal(avg.y,averageRule.path[0][1]);
    assert.equal(live.y,liveRule.path[0][1]);
    assert.ok(Math.abs(metric.valueAt(averageRule.path[0][1])-100.5)<.001);
    assert.ok(Math.abs(metric.valueAt(liveRule.path[0][1])-103)<.001);
    const extremes=texts.filter(x=>/^최[고저]/.test(x.text));
    assert.deepEqual(extremes.map(x=>x.text).sort(),detail?['최고 106.00','최저 97.00']:['최고 104.00','최저 99.00']);
    assert.ok(extremes.every(x=>x.font.startsWith('12.5px ')));
    assert.equal(fills.filter(fill=>fill.color==='rgba(255,255,255,.5)').length,4);
    assert.equal(metric.dataRight,metric.left+4*metric.unit);
    assert.ok(Math.abs(metric.right-metric.dataRight-3*metric.unit)<.001);
    assert.ok(texts.every(({x,text})=>x<metric.right&&!/\d+\/\d+/.test(text)));
    assert.equal(metric.right,metric.width-4);
    assert.equal(metric.height,metric.priceH+metric.volumeH);
    const bands=fills.filter(fill=>fill.color===colors.timeBand&&fill.y===0&&fill.h===metric.height);
    assert.deepEqual(bands.map(({x,w})=>[x,w]),[1,3].map(i=>[metric.left+i*metric.unit,metric.unit]));
    const volumes=fills.filter(fill=>fill.color===colors.volume);
    assert.deepEqual(volumes.map(({h})=>h),[24,12,6]);
    volumes.forEach(({x,y,w,h},i)=>{
      const candleCenter=metric.left+([0,1,3][i]+.5)*metric.unit;
      assert.equal(x+w/2,candleCenter);
      assert.equal(y+h,metric.height-2);
    });
    const empty=draw(null,detail,undefined,[0,NaN,0]);
    assert.equal(empty.metric.height,empty.metric.priceH);
    assert.ok(empty.fills.every(fill=>fill.color!==colors.volume));
    assert.ok(!empty.texts.some(x=>x.text.includes('내 평균')));
    assert.deepEqual(empty.strokes.filter(s=>s.dash.length).map(s=>s.color),[colors.livePrice]);
    const distant=draw(12000,detail);
    assert.ok(distant.texts.some(x=>x.text==='↑ 내 평균 12,000.00'&&x.color===colors.averagePrice));
    assert.ok(distant.metric.valueAt(15)<150,'an offscreen cost should not flatten the price trace');
  }
  const {texts,strokes}=draw(null,false);
  assert.ok(texts.some(x=>x.text==='최고 104.00'));
  assert.ok(texts.some(x=>x.text==='최저 99.00'));
  assert.ok(strokes.some(s=>s.path.length===4));
  assert.ok(!texts.some(x=>x.text.startsWith('VOL')));
  assert.ok(draw(null,false,[103]).texts.some(x=>x.text==='최고·최저 103.00'));
  delete globalThis.window;
});

test('overlapping captions stay on their rules with the purchase average on top',t=>{
  globalThis.window={devicePixelRatio:2};
  t.after(()=>delete globalThis.window);
  for(const detailed of [true,false]){
    for(const cost of [102.95,103,103.05]){
      const {metric,strokes,texts}=draw(cost,detailed);
      const [live,average]=[colors.livePrice,colors.averagePrice].map(color=>strokes.find(s=>s.dash.length&&s.color===color));
      const [currentLabel,averageLabel]=texts.filter(item=>[colors.livePrice,colors.averagePrice].includes(item.color));
      assert.notEqual(average.dashOffset,live.dashOffset);
      assert.equal(currentLabel.text,'103.00');
      assert.equal(averageLabel.text,'내 평균 '+cost.toFixed(2));
      assert.equal(currentLabel.y,live.path[0][1]);
      assert.equal(averageLabel.y,average.path[0][1]);
      assert.equal(currentLabel.x,metric.left+2);
      assert.equal(averageLabel.x,currentLabel.x);
      assert.ok(Math.abs(averageLabel.y-currentLabel.y)<15);
    }
  }

  const historical=draw(null,false,[101,104,99,500],undefined,{count:3,offset:4});
  assert.equal(historical.metric.end,3);
  assert.ok(historical.texts.some(x=>x.text==='↑ 500.00'&&x.color===colors.livePrice));
  assert.ok(historical.metric.valueAt(15)<110);
});

test('purchase average uses native filled cost and trade fills add no legend',async()=>{
  const s=initial(),i=symbolIndex.ARC;
  s.wallets.USD=5000;
  advanceMarket(s,174);
  assert.equal(averagePurchasePrice(s,i),null);
  for(const qty of [3,2,-1,-4]){
    assert.equal(placeOrder(s,i,qty),'');
    advanceMarket(s,1);
    if(s.holdings[i]){
      assert.equal(averagePurchasePrice(s,i),s.costs[i]/s.holdings[i]);
      assert.equal(averagePurchasePrice(s,i),position(s,i).average);
      assert.notEqual(averagePurchasePrice(s,i),s.costsKRW[i]/s.holdings[i]);
    }
  }
  assert.equal(s.fills.length,4);
  assert.equal(averagePurchasePrice(s,i),null);
  const chart=await import('../src/game/terminal.mjs?filled-order-legend');
  chart.selectStock(i);
  assert.ok(!chart.chartView(s).legend.some(({label})=>/매수|매도/.test(label)));
});

test('long indicator legends stay inside a narrow chart and height is set only when it changes',()=>{
  globalThis.window={devicePixelRatio:2};
  const width=160,labels=[];
  const measure=text=>Array.from(text).length*9;
  const ctx=new Proxy({
    measureText:text=>({width:measure(text)}),
    fillText:(text,x,y,maxWidth)=>labels.push({text,x,y,end:x+Math.min(measure(text),maxWidth??Infinity)}),
  },{get:(target,key)=>key in target?target[key]:()=>{}});
  const bars=Array.from({length:60},(_,day)=>{
    const c=1e8+day*999_001;
    return {key:day*288,step:0,o:c-1,c,h:c+2,l:c-2,v:916_300_000,day};
  });
  const params=defaultStudies();
  params.macd.on=true;
  params.dmi.on=true;
  const model={bars,tf:'D',params,data:calculate(bars,params),currency:'KRW',digits:0,currentPrice:bars.at(-1).c,
    average:1_000_000_000,fills:new Map(),target:null};
  let height='',heightWrites=0;
  const style={get height(){return height;},set height(value){height=value;heightWrites++;}};
  const canvas={isConnected:true,clientWidth:width,style,getContext:()=>ctx};
  const view={count:10,offset:0,selected:null,drawings:[]};
  for(let i=0;i<2;i++){
    labels.length=0;
    plotChart(canvas,model,view);
    assert.ok(labels.some(({text})=>text==='↑ 내 평균 1,000,000,000'));
    for(const prefix of ['MACD ','M ','S ','H ','DMI ','ADX ','+ ','− ']){
      const legend=labels.find(({text})=>text.startsWith(prefix));
      assert.ok(legend,prefix);
      assert.ok(legend.x>=0&&legend.end<=width,legend.text);
      assert.ok(!labels.some(other=>other!==legend&&other.y===legend.y&&other.x<legend.end&&other.end>legend.x),legend.text);
    }
  }
  assert.equal(heightWrites,1);
  assert.equal(plotChart({...canvas,getContext:()=>null},model,view),null);
  delete globalThis.window;
});
