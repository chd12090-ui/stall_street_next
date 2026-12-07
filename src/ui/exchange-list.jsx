import {memo} from 'react';
import {cls,instrumentListLabel,percent} from '../game/broker-data.mjs';
import {CompanyMark} from './exchange-controls.jsx';
import {Flag} from './news-marks.jsx';
import {QuoteSparkline} from './quote-sparkline.jsx';
import {Icon} from './controls.jsx';

export function QuoteChange({value,className=''}){
  const tone=cls(value),direction=value>0?'상승':value<0?'하락':null;
  return <span className={`bk-quote-move ${tone} ${className}`.trim()}>
    {direction&&<><i className="bk-quote-triangle" aria-hidden="true"/><span className="bk-sr">{direction+' '}</span></>}
    {percent(Number.isFinite(value)?Math.abs(value):value)}
  </span>;
}

export function InstrumentArt({asset,showFlag=false,locked=false}){
  return <span className="bk-symbol-art" data-locked={locked||undefined} aria-hidden="true">
    <span className="bk-mark"><CompanyMark asset={asset}/></span>
    {showFlag&&<Flag nation={asset.country}/>}
    {locked&&<Icon name="lock" extra="bk-symbol-lock"/>}
  </span>;
}

export const InstrumentListRow=memo(function InstrumentListRow({asset,index,rank,trend,price,pct,change,tone,quantity=null,lock=null,onOpen,guideHintId}){
  const label=instrumentListLabel(asset);
  const detail=(label===asset.name?label:label+' · '+asset.name)+' 종목 상세';
  const holding=quantity!==null;
  const description=holding?detail+' · '+quantity+' · '+price+' · '+change:lock?detail+' · '+lock:detail;
  return <div className="bk-listrow">
    <button type="button" className="bk-instrument" onClick={onOpen} data-act={onOpen?undefined:'symbol'} data-id={onOpen?undefined:index} data-etf={asset.reference?'':undefined}
      data-live-symbol={onOpen||holding?undefined:index} data-live-holding={!onOpen&&holding?index:undefined}
      data-locked={lock?'':undefined} data-guide-target={guideHintId?'':undefined}
      aria-describedby={guideHintId} aria-label={description}>
      <span className="bk-rank" aria-hidden="true">{rank}</span>
      <InstrumentArt asset={asset} showFlag locked={Boolean(lock)}/>
      <span className="bk-instrument-name" title={asset.name}><b>{label}</b>{holding&&<small>{quantity}</small>}</span>
      {lock?<span className="bk-lock-requirement">{lock}</span>:<>
        {!holding&&<QuoteSparkline prices={trend}/>}
        <span className="bk-last"><b data-live-price="">{price}</b>
          <small data-live-change="" className={tone}>{holding?change:<QuoteChange value={pct}/>}</small>
        </span>
      </>}
    </button>
  </div>;
});
