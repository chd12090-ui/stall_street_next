import {useLayoutEffect,useRef,useState} from 'react';
import {fmtMoney,stocks} from '../game/world.mjs';
import {aiGlassesAccuracy,aiGlassesAssetPercent,aiGlassesBasePrice,glassesCount,glassesPrice} from '../game/ai-glasses.mjs';
import {clockText,dayLabel} from '../game/clock-calendar.mjs';
import {Icon,LabDialog} from './controls.jsx';
import {CompanyMark} from './exchange-controls.jsx';
import {PixelArt} from './home-art.jsx';
import {PetHand,PetTarget} from './petting.jsx';
import {petCharacter,petDuration} from '../game/player-character.mjs';
import {playGameSound} from '../game/game-audio.mjs';

function GlassesArt(){
  return <span className="shop-product-art"><img className="sprite" src="/art/shop/ai-glasses.webp" width="56" height="56" alt=""/></span>;
}

export function ShopSheet({sound,state,problem}) {
  const [notice,setNotice]=useState('');
  const [details,setDetails]=useState(false);
  const opener=useRef(null),detailClose=useRef(null);
  const glasses=state?glassesCount(state):0;
  const price=state?glassesPrice(state):aiGlassesBasePrice;
  const priceLabel=glasses?glasses+'회 사용 가능':fmtMoney(price,'KRW');
  useLayoutEffect(()=>{
    if(details)detailClose.current?.focus();
    else opener.current?.focus({preventScroll:true});
  },[details]);
  function petVendor(button){
    if(!petCharacter(button))return;
    if(sound)playGameSound('pet');
    setNotice('마눌고양이가 귀를 눕히고 살짝 눈을 감았어.');
  }
  return <section className="sheet shop-sheet" role={details?undefined:'dialog'} aria-modal={details?undefined:true}
    aria-labelledby={details?undefined:'shop-title'} onKeyDown={event=>{
      if(details&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setDetails(false);}
    }}>
    <div className="shop-main" inert={details}>
    <button type="button" className="shop-close ui-control ui-icon" data-act="dismiss" aria-label="닫기"><Icon name="close"/></button>
    <div className="shop-scroll">
      <header className="shop-scene">
        <div className="shop-alley" data-pet-stage="" style={{'--pet-duration':petDuration+'ms'}}>
          <PixelArt id="black-market" className="shop-backdrop sprite" width={108} height={126} eager
            alt="깊고 어두운 골목 끝, 문틈에서 새는 누런빛이 마눌고양이의 귀와 앞발 가장자리에 걸린다. 그림자 속에서 검은 봉투가 살짝 흔들린다."/>
          <img className="shop-pet-face sprite" src="/art/pixel/black-market-pet.webp" width="8" height="8" draggable={false} alt=""/>
          <PetHand className="shop-pet-hand"/>
          <PetTarget className="shop-pet-target" label="암시장 마눌고양이 쓰다듬기" onPet={petVendor}/>
        </div>
        <h2 id="shop-title">암시장</h2>
      </header>
      <ul className="shop-products" aria-label="상품 목록">
        <li><button className="shop-product" type="button" aria-haspopup="dialog"
          onClick={event=>{opener.current=event.currentTarget;setDetails(true);}}>
          <GlassesArt/>
          <span className="shop-product-name">AI 안경</span>
          <span className="shop-product-price">{priceLabel}</span>
        </button></li>
      </ul>
    </div>
    <p className="shop-status" role="status">{notice}</p>
    </div>
    {details&&<div className="shop-detail-layer" onClick={event=>{if(event.target===event.currentTarget)setDetails(false);}}>
      <section className="shop-detail" role="dialog" aria-modal="true" aria-labelledby="shop-product-title" aria-describedby="shop-product-about">
        <header className="shop-detail-head"><h3 id="shop-product-title">AI 안경</h3>
          <button ref={detailClose} type="button" className="square-btn ui-control ui-icon ui-compact"
            aria-label="상품 설명 닫기" onClick={()=>setDetails(false)}><Icon name="close"/></button>
        </header>
        <GlassesArt/>
        <p id="shop-product-about">거래소 종목 화면에서 현재가 대비 게임 시간 1시간 뒤의 상승·하락 확률을 볼 수 있어.</p>
        <details className="shop-detail-more">
          <summary className="ui-disclosure ui-control ui-compact">자세히 보기</summary>
          <p className="shop-detail-note">
            가격은 {fmtMoney(aiGlassesBasePrice,'KRW')}에 총자산의 {aiGlassesAssetPercent}%를 더한 금액이야.
            예측 방향의 정답률은 {aiGlassesAccuracy}%이고, 한 번 예측하면 안경은 소모돼.
          </p>
        </details>
        {problem&&!glasses&&<p role="alert" className="shop-detail-error">{problem}</p>}
        <div className="shop-detail-actions">
          <b aria-live="polite">{priceLabel}</b>
          {!glasses&&<button type="button" className="ui-control" data-act="shop-buy" data-price={price}>구매하기</button>}
        </div>
      </section>
    </div>}
  </section>;
}

function forecastTime(state,stamp){
  const day=Math.floor(stamp/86400),minute=Math.floor(stamp/60)-day*1440;
  return dayLabel(state,day)+' '+clockText(0,true,minute);
}

function ForecastResult({state,asset,prediction}){
  const {from,until,price,up}=prediction;
  const upPercent=up?aiGlassesAccuracy:100-aiGlassesAccuracy;
  return <>
    {up===null?<p className="ai-forecast-neutral">상승·하락 신호가 뚜렷하지 않아. 안경을 다른 종목에 쓸 수 있어.</p>:
      <div className="ai-forecast-outlook">
        <dl className="ai-forecast-odds">
          <div><dt>상승</dt><dd>{upPercent}%</dd></div>
          <div><dt>하락</dt><dd>{100-upPercent}%</dd></div>
        </dl>
        <div className="ai-forecast-track" aria-hidden="true"><span style={{width:upPercent+'%'}}/></div>
      </div>}
    <dl className="ai-forecast-data">
      <div><dt>기준가</dt><dd>{fmtMoney(price,asset.currency)}</dd></div>
      <div><dt>기준 시각</dt><dd>{forecastTime(state,from)}</dd></div>
      <div><dt>예측 시각</dt><dd>{forecastTime(state,until)}</dd></div>
    </dl>
    {up!==null&&<p className="ai-forecast-note">방향 예측 적중률 {aiGlassesAccuracy}%</p>}
  </>;
}

export function GlassesForecastSheet({state,modal}){
  const {index,prediction,pending,problem}=modal,asset=stocks[index];
  const confirming=modal.type==='ai-forecast-confirm',count=confirming?glassesCount(state):0;
  return <LabDialog title={confirming?'AI 안경을 쓸까?':'AI 안경 예측 결과'} theme="ai-forecast-sheet">
    <div className="ai-forecast-body">
      <div className="ai-forecast-screen" data-result={!confirming||undefined}>
        <div className="ai-forecast-subject">
          <CompanyMark asset={asset}/>
          <div><h3>{asset.name}</h3><p>1시간 뒤 가격 방향</p></div>
        </div>
        {confirming?<div className="ai-forecast-balance"><span>사용 가능</span><b>{count}회</b></div>:
          <ForecastResult state={state} asset={asset} prediction={prediction}/>}
      </div>
      {confirming&&<p className="ai-forecast-note">방향을 예측하면 안경이 1회 소모돼.</p>}
      {problem&&<p className="ai-forecast-error" role="alert">{problem}</p>}
      <footer className="ai-forecast-actions">
        {confirming&&<button type="button" className="ui-control" data-act="dismiss">취소</button>}
        <button type="button" className="ui-control ui-primary" data-act={confirming?'ai-forecast-confirm':'dismiss'}
          disabled={confirming&&(pending||count===0)} aria-busy={pending||undefined}>
          {confirming?(pending?'예측 중…':'사용하기'):'확인'}
        </button>
      </footer>
    </div>
  </LabDialog>;
}
