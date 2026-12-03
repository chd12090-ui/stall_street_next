import {memo} from 'react';
import {cls,instrumentListLabel,percent} from '../game/broker-data.mjs';
import {CompanyMark} from './exchange-controls.jsx';
import {Flag} from './news-marks.jsx';
import {QuoteSparkline} from './quote-sparkline.jsx';

export function QuoteChange({value,className=''}){
  const tone=cls(value),direction=value>0?'상승':value<0?'하락':null;
  return <span className={`bk-quote-move ${tone} ${className}`.trim()}>
    {direction&&<><i className="bk-quote-triangle" aria-hidden="true"/><span className="bk-sr">{direction+' '}</span></>}
    {percent(Number.isFinite(value)?Math.abs(value):value)}
  </span>;
}

export const InstrumentListRow=memo(function InstrumentListRow({asset,index,rank,trend,price,pct,change,tone,quantity=null}){
  const label=instrumentListLabel(asset);
  const detail=(label===asset.name?label:label+' · '+asset.name)+' 종목 상세';
  const holding=quantity!==null;
  return <div className="bk-listrow">
    <button type="button" className="bk-instrument" data-act="symbol" data-id={index} data-etf={asset.reference?'':undefined}
      data-live-symbol={holding?undefined:index} data-live-holding={holding?index:undefined}
      aria-label={holding?detail+' · '+quantity+' · '+price+' · '+change:detail}>
      <span className="bk-rank" aria-hidden="true">{rank}</span>
      <span className="bk-symbol-art" aria-hidden="true">
        <span className="bk-mark"><CompanyMark asset={asset}/></span>
        <Flag nation={asset.country}/>
      </span>
      <span className="bk-instrument-name" title={asset.name}><b>{label}</b>{holding&&<small>{quantity}</small>}</span>
      {!holding&&<QuoteSparkline prices={trend}/>}
      <span className="bk-last"><b data-live-price="">{price}</b>
        <small data-live-change="" className={tone}>{holding?change:<QuoteChange value={pct}/>}</small>
      </span>
    </button>
  </div>;
});
