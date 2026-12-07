import {averagePurchasePrice} from '../game/market.mjs';
import {stocks,currencies,fmtMoney,unit,quantityUnit} from '../game/world.mjs';
import {quoteInfo} from '../game/tape.mjs';
import {number,percent,shareCount} from '../game/broker-data.mjs';
import {benefitPercent} from '../game/mental-sheet.mjs';
import {groupAmount} from '../game/number-entry.mjs';
import {AmountField,Icon} from './controls.jsx';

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

export function OrderScreen({state,modal,math,guide}){
  const {i,qty,side,kind}=modal,asset=stocks[i],currency=asset.currency,q=guide?.quote??quoteInfo(state,i);
  const format=value=>fmtMoney(value,currency),sell=side==='sell',market=kind==='market';
  const {valid,max,over,lock,buyingPower,decrease,increase,priceDown,priceUp,feeRate,fee,total,fitsLot}=math;
  const pending=state.orders[i],limit=state.orderPrices[i],digits=currencies[currency].digits;
  const changed=q.pct>0?'rise':q.pct<0?'fall':'even';
  const message=!sell&&lock?lock:!valid?'주문 가격을 확인해 줘.':qty>0&&!fitsLot?'수량 단위를 확인해 줘.':
    over?sell?'보유 수량을 초과했어.':'주문 가능 현금이 부족해.':'';
  const amount=Number.isFinite(qty)?number(qty,8):'';
  const selectedPercent=modal.qtyPreset?.max===max?modal.qtyPreset?.percent:undefined;
  const average=averagePurchasePrice(state,i);
  const nextAverage=valid&&fitsLot?(state.costs[i]+total)/(state.holdings[i]+qty):null;

  const title=guide?'guided-order-title':'dialog-title';
  return <section className="sheet trade-screen" role={guide?undefined:'dialog'} aria-modal={guide?undefined:true}
    aria-labelledby={title} data-side={side} data-guided-order={guide?'':undefined}>
    <header className="trade-heading view-heading">
      <button type="button" className="detail-back" data-act={guide?undefined:'dismiss'} aria-label="뒤로가기" disabled={Boolean(guide)}><Icon name="down"/></button>
      <div className="trade-quote">
        <h2 id={title}>{asset.name}</h2>
        <span className="trade-quote-values">{format(q.price)}<small className={'trade-'+changed}>{percent(q.pct,true)}</small></span>
      </div>
    </header>
    <div className="trade-body">
      <div className="ui-inset-switch trade-switch" role="group" aria-label="주문 방향" inert={Boolean(guide)}>
        {[['buy','구매'],['sell','판매']].map(([id,label])=><button key={id} type="button" data-act="side"
          data-value={id} disabled={id==='buy'&&(asset.archiveOnly||Boolean(lock))} aria-pressed={side===id}>{label}</button>)}
      </div>
      <div className="trade-fields">
        <section className="trade-card" aria-label={market?'예상 체결가':sell?'판매 가격':'구매 가격'}>
          <div className="bk-choice-switch trade-modes" role="group" aria-label="가격 입력 방식" inert={Boolean(guide)}>
            <button type="button" data-act="order-kind" data-value="limit" aria-pressed={!market}>지정가</button>
            <button type="button" data-act="order-kind" data-value="market" aria-pressed={market}>시장가</button>
          </div>
          {market?<div className="trade-number">{number(q.price,digits,digits)}{unit(i)}</div>:
            <div className="trade-input-row">
              <OrderAmount id="limit-price" aria-label="지정가" inputMode={digits?'decimal':'numeric'}
                text={groupAmount(modal.price,digits)} suffix={unit(i)}/>
              <Stepper action="price-step" label="가격" down={priceDown} up={priceUp}/>
            </div>}
        </section>
        <section className="trade-card trade-quantity-card" aria-label="수량 입력">
          <div className="bk-choice-switch trade-quantity-switch" role="group" aria-label="수량 입력 방식" inert={Boolean(guide)}>
            <button type="button" data-act="qty-manual" aria-pressed={selectedPercent===undefined}>직접 입력</button>
            {[25,50,100].map(value=><button key={value} type="button" data-act="qty-proportion" data-value={value}
              aria-pressed={selectedPercent===value} disabled={!max}>{value===100?'최대':value+'%'}</button>)}
          </div>
          <div className="trade-input-row">
            <div className="trade-quantity-value">
              {guide?<span className="trade-number">{amount}{quantityUnit(i)}</span>:
                <OrderAmount id="order-qty" aria-label="주문 수량" aria-describedby="order-amount-summary order-max"
                  inputMode={asset.lot<1?'decimal':'numeric'} text={modal.qtyText??amount} suffix={quantityUnit(i)}/>}
              <span id="order-max">최대 {shareCount(max,i)}</span>
            </div>
            <Stepper action="qty-step" label="수량" down={decrease} up={increase}/>
          </div>
        </section>
      </div>
      {!sell&&!lock&&currency==='USD'&&<label className="trade-auto-fx">
        <input id="order-auto-fx" className="sr-only" type="checkbox" defaultChecked={modal.autoFx}/>
        <span className="trade-auto-fx-mark" aria-hidden="true"><Icon name="check"/></span>
        <span>자동 환전하기</span>
      </label>}
      {Boolean(pending)&&<div className="trade-pending">
        <span>{pending>0?'매수':'매도'} 대기 {shareCount(Math.abs(pending),i)} · {limit===null?'시장가':format(limit)}</span>
        <button type="button" className="trade-cancel" data-act="cancel-order">주문 취소</button>
      </div>}
    </div>
    <footer className="trade-footer">
      <div className="trade-review">
        <dl className="trade-estimate" aria-label="주문 요약">
          <div><dt>내 평균 매수가</dt><dd>{average===null?'없음':format(average)}</dd></div>
          {sell?<div><dt>보유 수량</dt><dd>{shareCount(state.holdings[i],i)}</dd></div>:<>
            <div><dt>구매 후 예상 평균</dt><dd>{format(nextAverage)}</dd></div>
            <div><dt>구매 가능 금액</dt><dd>{format(buyingPower)}</dd></div>
            <div><dt>수수료{feeRate>0?' '+benefitPercent.format(feeRate):''}</dt><dd>{format(fee)}</dd></div>
          </>}
        </dl>
        <div className="trade-total-panel">
          {message&&<p className="trade-message" role="status">{message}</p>}
          <dl className="trade-total" id="order-amount-summary" aria-live="polite">
            <dt>{sell?'예상 수령액':market?'예상 결제액':'총 주문 금액'}</dt><dd id="order-total">{format(total)}</dd>
          </dl>
        </div>
      </div>
      {guide&&<p id="guide-order-submit" className="tutorial-exchange-cue">{guide.hint}</p>}
      <button type="button" className="trade-submit ui-control" data-act={guide?undefined:'submit-order'}
        data-guide-target={guide?'':undefined} aria-describedby={guide?'guide-order-submit':undefined}
        data-guide-sound={guide?'order':undefined} onClick={guide?.onBuy}
        disabled={!valid||!fitsLot||over||!sell&&Boolean(lock)}>{guide?'1주 구매하기':sell?'판매하기':'구매하기'}</button>
    </footer>
  </section>;
}
