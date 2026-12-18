import {drawAnnotations} from './chart-drawings.mjs';
import {barsPerDay,candlePeriod} from './tape.mjs';
import {candleWindow} from './candle-gestures.mjs';
import {isBlackMode} from './color-mode.mjs';
import {tradingColors} from '../styles/trading-colors.mjs';

const studyBlue='#286997',donchianEdge='#32704b',keltnerEdge='#a04d8e';
export const colors={
  up:tradingColors['--color-rise-mark'],down:tradingColors['--color-fall-mark'],
  even:'#87808e',band:'#3d75a8',mid:'#7855a8',sma:'#587549',ema:'#b04d63',vwap:'#24704e',
  rsi:'#794d98',macd:studyBlue,signal:'#985360',stochK:studyBlue,stochD:'#975670',atr:'#9a5745',
  pctb:'#4769a4',bbw:'#577837',grid:'#dce3e0',axis:'#5d5666',mark:'#685182',wma:'#15797c',
  dcHi:donchianEdge,dcMid:'#687b62',dcLo:donchianEdge,kcHi:keltnerEdge,kcMid:'#a27a81',kcLo:keltnerEdge,adx:'#675480',
  plusDI:'#227a49',minusDI:'#a33d63',mfi:'#6247a8',cmf:'#297a64',cci:'#745685',willr:'#356d9a',roc:'#915473',
  livePrice:'#191820',averagePrice:tradingColors['--color-fall'],
  bandFill:'rgba(90,146,199,.095)',referenceFill:'rgba(168,142,196,.062)',histUp:'#e58591',histDown:'#86b2eb',
  timeBand:'rgba(159,176,205,.105)',volume:'rgba(117,130,147,.36)',
  noteSurface:'rgba(255,255,255,.5)',noteSolid:'rgba(255,255,255,.92)',
  paneTitle:'#314740',paneRule:'#d7e1dc',histLabel:'#556d61',
  extreme:'#82918d',selection:'#7d8b85',crosshair:'#7b8b84',cursor:'#31513e',
};
const darkColors={
  ...colors,
  up:'#eb6c80',down:'#79a7ed',even:'#aaa1b4',axis:'#cdc3d6',
  band:'#82addf',mid:'#b99cdd',sma:'#a2bc82',ema:'#e894a3',vwap:'#77be9d',wma:'#7dc6c7',
  dcHi:'#8ec39f',dcLo:'#8ec39f',dcMid:'#a3b5a2',kcHi:'#d992c8',kcLo:'#d992c8',kcMid:'#dfafb6',
  rsi:'#b994d8',macd:'#88badf',signal:'#dba1ad',stochK:'#88badf',stochD:'#d5a4c0',atr:'#dca98e',
  pctb:'#a1b8eb',bbw:'#aec98f',adx:'#bcabd2',plusDI:'#8ecaaa',minusDI:'#e78da8',
  mfi:'#b9a1ed',cmf:'#84c9ae',cci:'#bea5ce',willr:'#98bfe1',roc:'#dca3be',
  grid:'#544b60',mark:'#c9a9ee',livePrice:'#f2edf5',averagePrice:tradingColors['--color-fall-on-dark'],
  volume:'rgba(167,154,189,.35)',noteSurface:'rgba(32,30,39,.75)',noteSolid:'rgba(32,30,39,.96)',
  paneTitle:'#e2d7ec',paneRule:'#504759',histLabel:'#c3bacd',
  extreme:'#b7a9c4',selection:'#d4c5e1',crosshair:'#ac9fb9',cursor:'#ded4e9',
  annotationInk:'#a4caac',annotationFill:'rgba(164,202,172,.15)',
};
export function getChartColors(){return isBlackMode()?darkColors:colors;}
const finite=Number.isFinite;
const numberFormats=new Map();
function formatNumber(value,minimum,maximum=minimum){
  const key=minimum+':'+maximum;
  let format=numberFormats.get(key);
  if(!format){
    format=new Intl.NumberFormat('ko-KR',{minimumFractionDigits:minimum,maximumFractionDigits:maximum});
    numberFormats.set(key,format);
  }
  return format.format(value);
}
export function numeral(value,digits=2) {
  return finite(value)?formatNumber(value,digits):'—';
}
export function compact(value,fractionDigits=2) {
  if(!Number.isFinite(value))return '—';
  const n=Math.abs(value);
  for(const [magnitude,suffix] of [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']]){
    if(n>=magnitude)return Number((value/magnitude).toFixed(n>=magnitude*100?0:1))+suffix;
  }
  return n>0&&n<.05&&fractionDigits===1?(value<0?'−':'')+'<0.1':numeral(value,n%1?fractionDigits:0);
}
export const overlaySeries={
  bb:['upper','mid','lower'],sma:['sma'],ema:['ema'],vwap:['vwap'],wma:['wma'],
  don:['dcHi','dcMid','dcLo'],kelt:['kcHi','kcMid','kcLo'],
};
export const paneInfo={
  rsi:['RSI',['rsi'],59],macd:['MACD',['macd','signal','hist'],65],
  stoch:['STOCH',['stochK','stochD'],59],atr:['ATR',['atr'],56],
  pctb:['%B',['pctb'],56],bbw:['BBW %',['bbw'],56],dmi:['DMI',['adx','plusDI','minusDI'],70],mfi:['MFI',['mfi'],60],cmf:['CMF',['cmf'],58],cci:['CCI',['cci'],60],willr:['%R',['willr'],58],roc:['ROC',['roc'],59],
};
const studyGuides={stoch:[20,80],mfi:[20,80],macd:[0],cmf:[0],roc:[0],pctb:[0,1],willr:[-80,-20],cci:[-100,100],dmi:[25]};
export function studyScale(id,data,params,start,end){
  const refs=id==='rsi'?[params.rsi.low,params.rsi.high]:studyGuides[id]??[];
  if(['rsi','stoch','mfi','dmi'].includes(id))return {low:0,high:100,refs};
  if(id==='willr')return {low:-100,high:0,refs};
  const values=[...refs,...paneInfo[id][1].flatMap(key=>data[key].slice(start,end).filter(finite))];
  if(!values.length)return {low:0,high:1,refs};
  const low=Math.min(...values),high=Math.max(...values);
  const pad=Math.max((high-low)*.08,1e-5,Math.abs(high)*.001);
  return {low:low-pad,high:high+pad,refs};
}
const longestSeriesLabels={
  macd:['M -1,000.000','S -1,000.000','H -1,000.000'],
  dmi:['ADX 100.0','+ 100.0','− 100.0'],
};
const macdLabel=value=>Math.abs(value)>=1000?compact(value):numeral(value,3);
const bandSpans=[
  1/60,.05,.1,.2,.6,1,3,6,12,24,48,72,144,
  ...[1,2,4,7,14,28,91,182,365,730,1825].map(days=>days*barsPerDay),
];

function shadeTimeBands(ctx,bars,start,end,left,unit,height,fill){
  if(end-start<2)return;
  // Anchor the bands to tape time so they travel with the candles when panning.
  const pace=(bars[end-1].key-bars[start].key)/Math.min(8,end-start-1);
  if(pace<=0)return;
  const span=bandSpans.find(step=>step>=pace)??pace;
  let first=start,band=Math.floor(bars[start].key/span);
  ctx.fillStyle=fill;
  for(let i=start+1;i<=end;i++){
    const next=i<end?Math.floor(bars[i].key/span):null;
    if(next===band)continue;
    if(band%2!==0)ctx.fillRect(left+(first-start)*unit,0,(i-first)*unit,height);
    first=i;band=next;
  }
}

export function plotChart(canvas,model,view) {
  if(!canvas || !canvas.isConnected)return null;
  const detailed=view.detailed!==false;
  const labels=detailed?Object.keys(paneInfo).filter(name=>model.params[name].on):[];
  const width=canvas.clientWidth;
  if(width<80)return null;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const colors=getChartColors();
  const dpr=Math.min(window.devicePixelRatio||1,3);
  const rowHeight=20;
  const fontFamily='"Stall Street Text", sans-serif';
  const font='14px '+fontFamily,smallFont='12.5px '+fontFamily;
  const measure=text=>ctx.measureText(text).width;
  const {bars,data,params}=model, tf=model.tf==='A'?bars[0]?.bucket:model.tf;
  const {total,gap,count,offset,start,end}=candleWindow(bars.length,view.count,view.offset);
  if(!count)return null;
  view.offset=offset;
  const format=value=>numeral(value,model.digits??2);
  const chosen=view.selected==null?end-1:Math.max(start,Math.min(end-1,view.selected));
  const selectedDate=view.selected==null?null:candlePeriod(bars[chosen],tf);
  const slice=bars.slice(start,end);
  const peakVolume=slice.reduce((peak,{v})=>finite(v)?Math.max(peak,v):peak,0);
  const volumeH=peakVolume>0?28:0;
  const priceH=view.maxPricePlotHeight===undefined?220:Math.max(72,Math.min(220,view.maxPricePlotHeight-volumeH));
  const lows=slice.map(b=>detailed?b.l:b.c),highs=slice.map(b=>detailed?b.h:b.c);
  const periodLow=Math.min(...lows),periodHigh=Math.max(...highs);
  let min=Math.min(periodLow,view.priceRange?.low??periodLow),max=Math.max(periodHigh,view.priceRange?.high??periodHigh);
  const overlays=detailed?Object.entries(overlaySeries).flatMap(([id,keys])=>params[id].on?keys:[]):[];
  for(const key of overlays)for(let i=start;i<end;i++){
    if(finite(data[key][i])){min=Math.min(min,data[key][i]);max=Math.max(max,data[key][i]);}
  }
  // Include nearby cost in the price range. For distant purchases keep the window legible
  // and mark the direction explicitly at the edge instead of flattening the price path.
  const {currentPrice,average}=model;
  const extension=Math.max(max-min,max*.001,.035)*1.25;
  if(finite(average)&&average>=min-extension&&average<=max+extension){
    min=Math.min(min,average);max=Math.max(max,average);
  }
  const slack=Math.max((max-min)*.095,.035);
  const low=Math.max(0,min-slack),high=max+slack;
  const left=4,right=width-4,plotW=right-left,unit=plotW/count;
  const bodyWidth=Math.max(1,Math.min(15,unit*.62));
  const dataRight=left+(end-start)*unit;
  const x=i=>left+(i-start+.5)*unit;
  const indexAt=pos=>Math.max(start,Math.min(end-1,start+Math.floor((pos-left)/unit)));
  const py=v=>15+(high-v)/(high-low)*(priceH-30);
  const valueAt=pos=>high-(Math.max(15,Math.min(priceH-15,pos))-15)/(priceH-30)*(high-low);
  function paneLayout(id){
    const [title,keys,baseHeight]=paneInfo[id];
    const period=params[id].n || (id==='macd'?[params.macd.fast,params.macd.slow,params.macd.signal].join('/'):'');
    const heading=title+(period?' '+period:'');
    const display=id==='macd'?[['M',macdLabel(data.macd[chosen]),colors.macd],['S',macdLabel(data.signal[chosen]),colors.signal],['H',macdLabel(data.hist[chosen]),colors.histLabel]]:
      id==='stoch'?[['K',numeral(data.stochK[chosen],1),colors.stochK],['D',numeral(data.stochD[chosen],1),colors.stochD]]:
      id==='dmi'?[['ADX',numeral(data.adx[chosen],1),colors.adx],['+',numeral(data.plusDI[chosen],1),colors.plusDI],['−',numeral(data.minusDI[chosen],1),colors.minusDI]]:
      [['',numeral(data[id][chosen]),colors[id]]];
    const entries=[[heading,colors.paneTitle],...display.map(([name,value,color])=>[(name?name+' ':'')+value,color])];
    // Reserve room for typical readings so the legend stays stable as values change.
    const series=longestSeriesLabels[id];
    const budget=width-left-9;
    let offset=11,xx=left+2;
    const legend=entries.map(([text,color],i)=>{
      const textWidth=Math.max(measure(text),series?.[i-1]?measure(series[i-1]):0);
      const reserved=Math.min(textWidth,budget);
      if(xx+reserved>width-7){xx=left+2;offset+=rowHeight;}
      const item={text,color,xx,offset,maxWidth:reserved};
      xx+=reserved+10;
      return item;
    });
    const header=offset+12,chartHeight=Math.max(69,baseHeight+10);
    return {id,keys,legend,header,h:header+chartHeight};
  }
  ctx.font=font;
  const panes=labels.map(paneLayout);
  const height=priceH+volumeH+panes.reduce((n,pane)=>n+pane.h,0);
  if(canvas.style.height!==height+'px')canvas.style.height=height+'px';
  const bitmapW=Math.round(width*dpr), bitmapH=Math.round(height*dpr);
  if(canvas.width!==bitmapW)canvas.width=bitmapW;
  if(canvas.height!==bitmapH)canvas.height=bitmapH;
  ctx.setTransform(bitmapW/width,0,0,bitmapH/height,0,0);
  ctx.font=font;ctx.textBaseline='middle';ctx.clearRect(0,0,width,height);
  shadeTimeBands(ctx,bars,start,end,left,unit,height,colors.timeBand);
  const line=(x1,y1,x2,y2,color,w=1,dash=[])=>{
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;ctx.setLineDash(dash);
    ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
  };
  function tracePoints(points){
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  }
  function label(str,xx,yy,color=colors.axis,maxWidth=null,alignInk=false) {
    ctx.fillStyle=color;
    const metrics=maxWidth!==null||alignInk?ctx.measureText(str):null;
    const narrow=maxWidth!==null&&metrics.width>maxWidth;
    if(alignInk&&finite(metrics.actualBoundingBoxLeft)){
      xx+=metrics.actualBoundingBoxLeft*(narrow?maxWidth/metrics.width:1);
    }
    if(narrow)ctx.fillText(str,xx,yy,maxWidth);
    else ctx.fillText(str,xx,yy);
  }
  const notes=[];
  function annotationLabel(text,xx,yy,color,{anchor=null,guide=null}={}){
    if(yy < -rowHeight || yy > priceH+rowHeight)return;
    const noteFont=anchor?smallFont:font,noteHeight=guide?15:rowHeight;
    ctx.font=noteFont;
    const lines=[];
    for(const part of String(text).split(' · ')){
      const last=lines.at(-1);
      if(last && measure(last+' · '+part)<plotW-5)lines[lines.length-1]=last+' · '+part;
      else lines.push(part);
    }
    const width=Math.min(plotW,Math.max(...lines.map(measure))+4);
    notes.push({lines,xx:anchor&&!guide?xx-width/2:xx,yy,color,width,height:lines.length*noteHeight,noteFont,noteHeight,anchor,guide});
    ctx.font=font;
  }
  function drawNotes(){
    const used=[];
    // Let the live and average labels keep their price levels even when they overlap.
    for(const note of notes.reverse()){
      const {xx,yy,width:w,height:h,noteHeight,guide}=note;
      const x0=Math.max(left,Math.min(right-w,xx-2));
      const y0=Math.max(1,Math.min(priceH-h-1,yy-noteHeight/2));
      if(guide){used.push({x:x0,y:y0,w,h,note,y0});continue;}
      const xPositions=[...new Set([x0,left,right-w,...used.flatMap(r=>[r.x+r.w+2,r.x-w-2])])]
        .filter(x=>x>=left&&x+w<=right+.01).sort((a,b)=>Math.abs(a-x0)-Math.abs(b-x0));
      const yPositions=[...new Set([y0,1,priceH-h-1,...used.flatMap(r=>[r.y+r.h+1,r.y-h-1])])]
        .filter(y=>y>=1 && y+h<priceH).sort((a,b)=>Math.abs(a-y0)-Math.abs(b-y0));
      let box=null;
      for(const y of yPositions){
        const neighbors=used.filter(r=>y<r.y+r.h+1 && y+h>r.y-1);
        const x=xPositions.find(x=>!neighbors.some(r=>x<r.x+r.w+1 && x+w>r.x-1));
        if(x!==undefined){box={x,y,w,h,note,y0};break;}
      }
      if(box)used.push(box);
    }
    const guides=used.filter(({note})=>note.guide);
    const [liveGuide,averageGuide]=guides;
    const overlapTop=averageGuide?Math.max(liveGuide.y,averageGuide.y):0;
    const overlapBottom=averageGuide?Math.min(liveGuide.y+liveGuide.h,averageGuide.y+averageGuide.h):0;
    const overlapping=overlapBottom>overlapTop;
    if(guides.length){
      // Leave the candles visible through the labels without drawing the dashed lines through the text.
      ctx.save();ctx.beginPath();ctx.rect(left,0,plotW,priceH);
      for(const {x,y,w,h} of used)ctx.rect(x,y,w,h);
      if(overlapping)ctx.rect(liveGuide.x,overlapTop,Math.min(liveGuide.w,averageGuide.w),overlapBottom-overlapTop);
      ctx.clip('evenodd');
      const dotSize=1.5;
      ctx.lineCap='butt';
      for(const {note:{yy,color,guide}} of guides){
        ctx.lineDashOffset=guide.dashOffset;
        line(left,yy,right,yy,color,dotSize,[dotSize,8-dotSize]);
      }
      ctx.restore();
    }
    for(const box of used){
      const {x,y,w,h,note,y0}=box;
      const {lines,xx,yy,color,noteFont,noteHeight,anchor,guide}=note;
      // Mask the portion of the live label underneath the translucent average label.
      const covered=overlapping&&box===liveGuide;
      if(covered){
        ctx.save();ctx.beginPath();ctx.rect(left,0,plotW,priceH);
        ctx.rect(averageGuide.x,averageGuide.y,averageGuide.w,averageGuide.h);ctx.clip('evenodd');
      }
      if(anchor&&!guide){
        const [ax,ay]=anchor;
        line(ax,ay,Math.max(x+2,Math.min(ax,x+w-2)),Math.max(y,Math.min(ay,y+h)),color,.7);
      }else if(Math.abs(y-y0)>2)line(Math.max(left,Math.min(xx,right)),yy,x+2,y+noteHeight/2,color,.7);
      ctx.fillStyle=anchor?colors.noteSurface:colors.noteSolid;ctx.fillRect(x,y,w,h);
      ctx.font=noteFont;
      lines.forEach((str,j)=>label(str,x+2,y+(j+.5)*noteHeight,color,w-4,!!guide));
      if(covered)ctx.restore();
    }
    ctx.font=font;
  }
  function path(key,y,col,weight=1,breakDay=false){
    ctx.beginPath();ctx.lineWidth=weight;ctx.strokeStyle=col;let previous=false;
    for(let i=start;i<end;i++){
      const a=data[key][i];
      if(!finite(a)){previous=false;continue;}
      if(!previous || (breakDay && i>start&&bars[i-1].day!==bars[i].day))ctx.moveTo(x(i),y(a));
      else ctx.lineTo(x(i),y(a));previous=true;
    }
    ctx.stroke();
  }
  function clip(fn,top,h){
    ctx.save();ctx.beginPath();ctx.rect(left,top,plotW,h);ctx.clip();fn();ctx.restore();
  }
  function detailedPrice(){
    if(params.bb.on){
      let segment=[];
      const fill=()=>{
        if(segment.length>1){
          ctx.beginPath();ctx.moveTo(x(segment[0]),py(data.upper[segment[0]]));
          for(const i of segment)ctx.lineTo(x(i),py(data.upper[i]));
          for(let j=segment.length-1;j>=0;j--){const i=segment[j];ctx.lineTo(x(i),py(data.lower[i]));}
          ctx.closePath();ctx.fillStyle=colors.bandFill;ctx.fill();
        }
        segment=[];
      };
      for(let i=start;i<end;i++){if(finite(data.upper[i]))segment.push(i);else fill();}fill();
      path('upper',py,colors.band,1);path('lower',py,colors.band,1);path('mid',py,colors.mid,1);
    }
    for(let i=start;i<end;i++){
      const b=bars[i], xx=x(i);
      if(tf==='T'){
        const previous=bars[i-1],delta=previous?b.c-previous.c:0;
        const color=delta>0?colors.up:delta<0?colors.down:'#657a71';
        if(i>start&&previous.day===b.day)line(x(i-1),py(previous.c),xx,py(b.c),color,1.25);
        ctx.fillStyle=color;ctx.fillRect(xx-1,py(b.c)-1,2,2);
      }else{
        const color=b.c>b.o?colors.up:b.c<b.o?colors.down:colors.even;
        const top=py(Math.max(b.c,b.o)),bottom=py(Math.min(b.c,b.o));
        line(xx,py(b.h),xx,py(b.l),color,1);
        ctx.fillStyle=color;ctx.fillRect(xx-bodyWidth/2,top,bodyWidth,Math.max(1.1,bottom-top));
      }
    }
    for(const k of overlays)if(!['upper','lower','mid'].includes(k))path(k,py,colors[k],1.4,k==='vwap');
    for(let i=start;i<end;i++){
      const trades=model.fills.get(bars[i].key);if(!trades)continue;
      for(const side of [1,-1]){
        if(!trades.some(t=>Math.sign(t.qty)===side))continue;
        const px=x(i),v=side===1?bars[i].l:bars[i].h,y=py(v)+(side===1?3:-3);
        ctx.fillStyle=side===1?colors.up:colors.down;ctx.beginPath();ctx.moveTo(px,y);
        ctx.lineTo(px-3.5,y+side*5);ctx.lineTo(px+3.5,y+side*5);ctx.closePath();ctx.fill();
      }
    }
    drawAnnotations(view.drawings,{
      bars,start,end,x,py,left,right,priceH,line,label:(text,x,y,color)=>annotationLabel(text,x,y,color),format,measure,
      ink:colors.annotationInk,fill:colors.annotationFill,
      area(points,fill){
        tracePoints(points);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      },
      box(x,y,w,h,fill,stroke){
        ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);
        if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);}
      },
      trace(points,stroke,weight){
        tracePoints(points);ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke();
      },
    });
    if(finite(model.target))line(left,py(model.target),right,py(model.target),colors.mark,1,[6,3]);
  }
  function simplePrice(){
    const color=bars[end-1].c>=bars[start].c?colors.up:colors.down;
    ctx.beginPath();ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.moveTo(x(start),py(bars[start].c));
    for(let i=start+1;i<end;i++)ctx.lineTo(x(i),py(bars[i].c));
    ctx.stroke();
  }
  function extreme(title,i,value,above){
    const xx=x(i),yy=py(value);
    ctx.beginPath();ctx.arc(xx,yy,2.7,0,Math.PI*2);ctx.fillStyle=colors.extreme;ctx.fill();
    annotationLabel(title+' '+format(value),xx,yy+(above?-15:15),colors.axis,{anchor:[xx,yy]});
  }
  function priceGuide(price,color,prefix='',dashOffset=0){
    const edge=price>high?'↑ ':price<low?'↓ ':'';
    const y=price>high?9:price<low?priceH-9:py(price);
    annotationLabel(edge+prefix+format(price),left+2,y,color,{anchor:[left+1,y],guide:{dashOffset}});
  }
  clip(detailed?detailedPrice:simplePrice,0,priceH);
  if(volumeH){
    const base=priceH+volumeH-2,barWidth=Math.min(14,unit*.62);
    ctx.fillStyle=colors.volume;
    for(let i=start;i<end;i++){
      const volume=bars[i].v;
      if(!finite(volume)||volume<=0)continue;
      const barHeight=Math.max(1,volume/peakVolume*(volumeH-4));
      ctx.fillRect(x(i)-barWidth/2,base-barHeight,barWidth,barHeight);
    }
  }
  let y0=priceH+volumeH;
  for(const {id,keys,h,header,legend} of panes){
    const y1=y0+h;
    line(0,y0,width,y0,colors.paneRule,1);
    const {low:lo,high:hi,refs}=studyScale(id,data,params,start,end);
    const ypos=v=>y0+header+9+(hi-v)/(hi-lo)*(h-header-18);
    if(refs.length===2){
      ctx.fillStyle=colors.referenceFill;ctx.fillRect(left,ypos(refs[1]),plotW,ypos(refs[0])-ypos(refs[1]));
    }
    for(const value of refs){
      const y=ypos(value);
      line(left,y,right,y,colors.grid);
    }
    clip(()=>{
      if(id==='macd'){
        const base=ypos(0);
        for(let i=start;i<end;i++){
          const v=data.hist[i];if(!finite(v))continue;
          ctx.fillStyle=v>=0?colors.histUp:colors.histDown;const y=ypos(v),w=Math.max(1,unit*.6);
          ctx.fillRect(x(i)-w/2,Math.min(y,base),w,Math.max(1,Math.abs(y-base)));
        }
      }
      for(const key of keys)if(key!=='hist')path(key,ypos,colors[key],1.45);
    },y0+header,h-header);
    for(const {text,color,xx,offset,maxWidth} of legend)label(text,xx,y0+offset,color,maxWidth);
    y0=y1;
  }
  if(selectedDate){
    const pos=x(chosen),bar=bars[chosen];
    if(detailed&&tf!=='T'){
      const high=py(bar.h),low=py(bar.l);
      const w=Math.max(bodyWidth+1.5,Math.min(bodyWidth+5,unit*.92)),h=Math.max(8,low-high+6);
      ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(pos-w/2,(high+low-h)/2,w,h,Math.min(2,w/3));
      else ctx.rect(pos-w/2,(high+low-h)/2,w,h);
      ctx.strokeStyle=colors.selection;ctx.lineWidth=1.25;ctx.stroke();
    }else{
      const y=py(bar.c);
      line(pos,0,pos,height,colors.crosshair,.8);
      ctx.fillStyle=colors.cursor;ctx.fillRect(pos-2.5,y-2.5,5,5);
    }
  }
  clip(()=>{
    const hi=start+highs.indexOf(periodHigh),lo=start+lows.indexOf(periodLow);
    if(periodHigh===periodLow)extreme('최고·최저',hi,periodHigh,true);
    else{
      extreme('최고',hi,periodHigh,true);
      extreme('최저',lo,periodLow,false);
    }
    // Offset the blue dashes so both prices remain visible when their levels coincide.
    if(finite(average))priceGuide(average,colors.averagePrice,'내 평균 ',-4);
    if(finite(currentPrice))priceGuide(currentPrice,colors.livePrice);
    drawNotes();
  },0,priceH);
  return {width,height,priceH,volumeH,total,gap,unit,start,end,chosen,selectedDate,indexAt,valueAt,left,right,dataRight};
}
