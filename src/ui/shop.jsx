import {useLayoutEffect,useRef,useState} from 'react';
import {fmtMoney,stocks} from '../game/world.mjs';
import {aiGlassesAccuracy,aiGlassesAssetPercent,aiGlassesBasePrice,glassesPrice,hasGlasses} from '../game/ai-glasses.mjs';
import {avatarOffers,avatarUnlocked,friendAvatars,friendAvatarSrc} from '../game/friend-avatar.mjs';
import {clockText,dayLabel} from '../game/clock-calendar.mjs';
import {Icon} from './controls.jsx';
import {PixelArt} from './home-art.jsx';
import {PetHand,PetTarget} from './petting.jsx';
import {petCharacter,petDuration} from '../game/player-character.mjs';
import {playGameSound} from '../game/game-audio.mjs';

const products=[
  {id:'ai-glasses',name:'AI 안경',
    description:'거래소 종목 화면에서 현재가 대비 게임 시간 1시간 뒤의 상승·하락 확률을 볼 수 있어.'},
  ...avatarOffers.map(offer=>({...offer,id:'avatar-'+offer.avatar,name:friendAvatars[offer.avatar],
    description:'설정에서 이 고양이를 선택하면 게임 시간당 정신력에 +'+offer.mentalBonus+'p가 적용돼.'})),
];

function ProductArt({product}){
  const src=product.avatar?friendAvatarSrc(product.avatar):'/art/shop/ai-glasses.webp';
  return <span className="shop-product-art"><img className="sprite" src={src} width="56" height="56" alt=""/></span>;
}

export function ShopSheet({sound,state,problem}) {
  const [notice,setNotice]=useState('');
  const [product,setProduct]=useState(null);
  const opener=useRef(null),detailClose=useRef(null);
  const glasses=state&&hasGlasses(state),special=product?.id==='ai-glasses';
  const price=state?glassesPrice(state):aiGlassesBasePrice;
  const owned=item=>item.avatar?avatarUnlocked(state,item.avatar):glasses;
  useLayoutEffect(()=>{
    if(product)detailClose.current?.focus();
    else opener.current?.focus({preventScroll:true});
  },[product]);
  function petVendor(button){
    if(!petCharacter(button))return;
    if(sound)playGameSound('pet');
    setNotice('마눌고양이가 귀를 눕히고 살짝 눈을 감았어.');
  }
  function priceLabel(item){
    if(item.id==='ai-glasses')return glasses?'1회 사용 가능':fmtMoney(price,'KRW');
    return owned(item)?'해금 완료':fmtMoney(item.price,'KRW');
  }
  return <section className="sheet shop-sheet" role={product?undefined:'dialog'} aria-modal={product?undefined:true}
    aria-labelledby={product?undefined:'shop-title'} onKeyDown={event=>{
      if(product&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setProduct(null);}
    }}>
    <div className="shop-main" inert={Boolean(product)}>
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
        {products.map(item=><li key={item.id}><button className="shop-product" type="button" aria-haspopup="dialog"
          onClick={event=>{opener.current=event.currentTarget;setProduct(item);}}>
          <ProductArt product={item}/>
          <span className="shop-product-name">{item.name}</span>
          <span className="shop-product-price">{priceLabel(item)}</span>
        </button></li>)}
      </ul>
    </div>
    <p className="shop-status" role="status">{notice}</p>
    </div>
    {product&&<div className="shop-detail-layer" onClick={event=>{if(event.target===event.currentTarget)setProduct(null);}}>
      <section className="shop-detail" role="dialog" aria-modal="true" aria-labelledby="shop-product-title" aria-describedby="shop-product-about">
        <header className="shop-detail-head"><h3 id="shop-product-title">{product.name}</h3>
          <button ref={detailClose} type="button" className="square-btn ui-control ui-icon ui-compact"
            aria-label="상품 설명 닫기" onClick={()=>setProduct(null)}><Icon name="close"/></button>
        </header>
        <ProductArt product={product}/>
        <p id="shop-product-about">{product.description}</p>
        {special&&<details className="shop-detail-more">
          <summary className="ui-disclosure ui-control ui-compact">자세히 보기</summary>
          <p className="shop-detail-note">
            가격은 {fmtMoney(aiGlassesBasePrice,'KRW')}에 총자산의 {aiGlassesAssetPercent}%를 더한 금액이야.
            예측 방향의 정답률은 {aiGlassesAccuracy}%이고, 한 번 예측하면 안경은 소모돼.
          </p>
        </details>}
        {problem?.item===product.id&&!owned(product)&&<p role="alert" className="shop-detail-error">{problem.message}</p>}
        <div className="shop-detail-actions">
          <b aria-live="polite">{priceLabel(product)}</b>
          {!owned(product)&&<button type="button" className="ui-control" data-act="shop-buy"
            data-value={product.id} data-price={special?price:undefined}>구매하기</button>}
        </div>
      </section>
    </div>}
  </section>;
}

function forecastTime(state,stamp){
  const day=Math.floor(stamp/86400),minute=Math.floor(stamp/60)-day*1440;
  return dayLabel(state,day)+' '+clockText(0,true,minute);
}

export function ForecastBody({state,index,prediction}){
  const asset=stocks[index],{from,until,price,up}=prediction;
  const upPercent=up?aiGlassesAccuracy:100-aiGlassesAccuracy;
  return <div className="ai-forecast-body">
    <h3>{asset.name} · 1시간 뒤 가격 방향</h3>
    <dl className="ai-forecast-data">
      <div><dt>기준가</dt><dd>{fmtMoney(price,asset.currency)}</dd></div>
      <div><dt>기준 시각</dt><dd>{forecastTime(state,from)}</dd></div>
      <div><dt>예측 시각</dt><dd>{forecastTime(state,until)}</dd></div>
    </dl>
    {up===null?<p>상승·하락 신호가 뚜렷하지 않아. AI 안경을 다른 종목에 쓸 수 있어.</p>:
      <dl className="ai-forecast-odds">
        <div><dt>상승</dt><dd>{upPercent}%</dd></div>
        <div><dt>하락</dt><dd>{100-upPercent}%</dd></div>
      </dl>}
    {up!==null&&<p className="ai-forecast-note">AI 안경을 사용했어. 예측 방향의 정답률은 {aiGlassesAccuracy}%야.</p>}
  </div>;
}
