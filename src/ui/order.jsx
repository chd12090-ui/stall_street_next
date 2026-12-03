import {averagePurchasePrice} from '../game/market.mjs';
import {stocks,currencies,fmtMoney,unit,quantityUnit} from '../game/world.mjs';
import {quoteInfo} from '../game/tape.mjs';
import {number,percent,shareCount} from '../game/broker-data.mjs';
import {groupAmount} from '../game/number-entry.mjs';
import {AmountField,Icon} from './controls.jsx';
import {CompanyMark} from './exchange-controls.jsx';

function OrderAmount({text,suffix,...input}){
  return <label className="trade-number">
    <span className="trade-input-width">
      <span aria-hidden="true">{text||'0'}</span>
      <AmountField {...input} text={text} placeholder="0" onFocus={event=>event.currentTarget.select()}/>
    </span>
    <span className="trade-unit">{suffix}</span>
  </label>;
}

function Stepper({action,label,down,up}){
  return <div className="trade-stepper" role="group" aria-label={label+' 조절'}>
    <button type="button" className="ui-control ui-icon" data-act={action} data-value="down"
      aria-label={label+' 줄이기'} disabled={down===null}>−</button>
    <button type="button" className="ui-control ui-icon" data-act={action} data-value="up"
      aria-label={label+' 늘리기'} disabled={up===null}>+</button>
  </div>;
}

export function OrderScreen({state,modal,math}){
  const {i,qty,side,kind}=modal,asset=stocks[i],currency=asset.currency,q=quoteInfo(state,i);
  const format=value=>fmtMoney(value,currency),sell=side==='sell',market=kind==='market';
  const {valid,max,available,buyingPower,decrease,increase,priceDown,priceUp,feeRate,fee,total,fitsLot,funding}=math;
  const pending=state.orders[i],limit=state.orderPrices[i],digits=currencies[currency].digits;
  const changed=q.pct>0?'rise':q.pct<0?'fall':'even';
  const over=sell?qty>max:available<0;
  const message=!valid?'주문 가격을 확인해 줘.':qty>0&&!fitsLot?'수량 단위를 확인해 줘.':
    over&&!funding?sell?'보유 수량을 초과했어.':'주문 가능 현금이 부족해.':'';
  const submit=funding?'달러 환전 후 계속':sell?'판매하기':'구매하기';
  const amount=Number.isFinite(qty)?number(qty,8):'';
  const average=averagePurchasePrice(state,i);
  const nextAverage=valid&&fitsLot?(state.costs[i]+total)/(state.holdings[i]+qty):null;

  return <section className="sheet trade-screen" role="dialog" aria-modal="true" aria-labelledby="dialog-title" data-side={side}>
    <header className="trade-heading view-heading">
      <button type="button" className="detail-back" data-act="dismiss" aria-label="뒤로가기"><Icon name="down"/></button>
      <span className="trade-heading-title">주문</span>
    </header>
    <div className="trade-body">
      <div className="trade-security">
        <div className="trade-instrument">
          <span className="trade-mark" aria-hidden="true"><CompanyMark asset={asset}/></span>
          <div><h2 id="dialog-title">{asset.name}</h2><small>{asset.ticker||asset.code}</small></div>
        </div>
        <span className="trade-quote"><b>{format(q.price)}</b><small className={'trade-'+changed}>{percent(q.pct,true)}</small></span>
      </div>
      <div className="trade-switch" role="group" aria-label="주문 방향">
        {[['buy','구매'],['sell','판매']].map(([id,label])=><button key={id} type="button" data-act="side"
          data-value={id} disabled={id==='buy'&&asset.archiveOnly} aria-pressed={side===id}>{label}</button>)}
      </div>
      <div className="trade-modes" role="group" aria-label="가격 입력 방식">
        <button type="button" data-act="order-kind" data-value="limit" aria-pressed={!market}>지정가</button>
        <button type="button" data-act="order-kind" data-value="market" aria-pressed={market}>시장가</button>
      </div>
      <section className="trade-card" aria-labelledby="order-price-heading">
        <div className="trade-card-head">
          <h3 id="order-price-heading">{market?'예상 체결가':sell?'판매 가격':'구매 가격'}</h3>
          {!market&&<button type="button" className="trade-fx" data-act="order-current">현재가로</button>}
        </div>
        {market?<div className="trade-number">{number(q.price,digits,digits)}{unit(i)}</div>:
          <div className="trade-input-row">
            <OrderAmount id="limit-price" aria-label="지정가" inputMode={digits?'decimal':'numeric'}
              text={groupAmount(modal.price,digits)} suffix={unit(i)}/>
            <Stepper action="price-step" label="가격" down={priceDown} up={priceUp}/>
          </div>}
      </section>
      <section className="trade-card" aria-labelledby="order-quantity-heading">
        <div className="trade-card-head">
          <h3 id="order-quantity-heading">수량</h3>
          <span id="order-max">최대 <b>{shareCount(max,i)}</b></span>
        </div>
        <div className="trade-input-row">
          <OrderAmount id="order-qty" aria-label="주문 수량" aria-describedby="order-amount-summary order-max"
            inputMode={asset.lot<1?'decimal':'numeric'} text={modal.qtyText??amount} suffix={quantityUnit(i)}/>
          <Stepper action="qty-step" label="수량" down={decrease} up={increase}/>
        </div>
        <div className="trade-shortcuts" role="group" aria-label="최대 수량 기준 빠른 입력">
          {[10,25,50,100].map(value=><button key={value} type="button" className="ui-control ui-compact"
            data-act="qty-proportion" data-value={value} disabled={!max}>{value===100?'최대':value+'%'}</button>)}
        </div>
      </section>
      {Boolean(pending)&&<div className="trade-pending">
        <span>{pending>0?'매수':'매도'} 대기 {shareCount(Math.abs(pending),i)} · {limit===null?'시장가':format(limit)}</span>
        <button type="button" className="trade-fx" data-act="cancel-order">주문 취소</button>
      </div>}
      <dl className="trade-estimate" aria-label="주문 요약">
        <div><dt>내 평균 매수가</dt><dd>{format(average)}</dd></div>
        {sell?<div><dt>보유 수량</dt><dd>{shareCount(state.holdings[i],i)}</dd></div>:<>
          <div><dt>구매 후 예상 평균</dt><dd>{format(nextAverage)}</dd></div>
          <div><dt>구매 가능 금액</dt><dd className="trade-funds"><span>{format(buyingPower)}</span>
            {currency==='USD'&&<button type="button" className="trade-fx" data-act="order-fx" data-value="USD">환전</button>}
          </dd></div>
          <div><dt>수수료{feeRate>0?' '+percent(feeRate*100):''}</dt><dd>{format(fee)}</dd></div>
        </>}
      </dl>
    </div>
    <div className="trade-total-panel">
      {message&&<p className="trade-message" role="status">{message}</p>}
      <dl className="trade-total" id="order-amount-summary" aria-live="polite">
        <dt>{sell?'예상 수령액':market?'예상 결제액':'총 주문 금액'}</dt><dd id="order-total">{format(total)}</dd>
      </dl>
    </div>
    <footer className="trade-footer">
      <button type="button" className="trade-submit ui-control" data-act="submit-order"
        disabled={!valid||!fitsLot||over&&!funding}>{submit}</button>
    </footer>
  </section>;
}
