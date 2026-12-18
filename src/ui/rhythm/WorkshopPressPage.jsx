import {useState} from 'react';
import {exchangeable} from '../../game/market.mjs';
import {fmtMoney} from '../../game/world.mjs';
import {workshopInvestment} from '../../game/workshop-investment.mjs';
import {Icon} from '../controls.jsx';
import {WorkshopPressArt} from './WorkshopPressArt.jsx';

const parts={
  recharge:{name:'피버캣',effect:'피버 재충전',label:'재충전에 필요한 포장 횟수',action:'피버캣 강화',
    note:'피버캣이 꾹꾹이로 배터리를 채워 줘. 강화하면 더 적게 포장해도 피버가 돌아와.',
    format:value=>value+'회'},
  guard:{name:'라벨기',effect:'콤보 보호',label:'MISS가 PASS가 될 확률',action:'라벨기 강화',
    note:'라벨기를 강화하면 실수해도 가끔 PASS가 떠서 콤보를 이어 갈 수 있어.',
    format:value=>(value*100).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%'},
};

function PressStage({investment,selection,onSelect}){
  return <div className="press-bay-stage" role="group" aria-label="강화할 대상 선택">
    <div className="press-bay-scene">
      <WorkshopPressArt selection={selection}
        catLevel={investment.recharge.level} pressLevel={investment.guard.level}/>
      {Object.entries(parts).map(([kind,{name}])=>
        <button key={kind} type="button" className="press-part" data-press-part={kind}
          aria-label={name+' 선택'} aria-pressed={kind===selection.kind}
          aria-controls="press-upgrade-controls" onClick={()=>onSelect(kind)}>
          <span className="workshop-upgrade-tag">{name}</span>
        </button>)}
    </div>
  </div>;
}

export function WorkshopPressPage({state}){
  const [selection,setSelection]=useState({kind:'guard',guard:0,recharge:0});
  const investment=workshopInvestment(state),quote=investment[selection.kind],part=parts[selection.kind];
  const cash=exchangeable(state,'KRW'),maxed=quote.nextValue===null;
  function select(kind){
    setSelection(current=>({...current,kind,[kind]:current[kind]+1}));
  }
  return <section className="workshop-upgrade-page" aria-labelledby="press-bay-title">
    <header className="view-heading press-bay-heading">
      <div className="detail-title">
        <button type="button" className="detail-back" data-act="workshop-back" aria-label="뒤로가기"><Icon name="down"/></button>
        <h1 id="press-bay-title">설비 투자</h1>
      </div>
      <span className="press-wallet"><span className="sr-only">사용 가능 원화 </span><Icon name="coin"/>{fmtMoney(cash)}</span>
    </header>
    <PressStage investment={investment} selection={selection} onSelect={select}/>
    <section id="press-upgrade-controls" className="workshop-upgrade-console" aria-labelledby="press-upgrade-title">
      <div className="workshop-upgrade-description">
        <div className="workshop-upgrade-heading">
          <h2 id="press-upgrade-title">{part.effect}</h2>
          <span className="workshop-upgrade-level">Lv. {quote.level} <span className="workshop-upgrade-limit">/ {quote.maxLevel}</span></span>
        </div>
        <p className="workshop-upgrade-note">{part.note}</p>
      </div>
      <dl className="workshop-upgrade-effect">
        <dt>{part.label}</dt>
        <dd>{part.format(quote.value)}{!maxed&&<><span aria-hidden="true">→</span>
          <span className="sr-only">다음 단계 </span><strong>{part.format(quote.nextValue)}</strong></>}</dd>
      </dl>
    </section>
    <footer className="workshop-upgrade-footer">
      <button type="button" className="ui-control ui-primary workshop-upgrade-buy" data-act="workshop-buy"
        data-kind={selection.kind} data-level={quote.level} data-cost={quote.cost} disabled={maxed||cash<quote.cost||state.phase!=='open'}>
        <span>{maxed?'최대 강화 완료':part.action}</span>
        {!maxed&&<strong><Icon name="coin"/>{fmtMoney(quote.cost)}</strong>}
      </button>
    </footer>
  </section>;
}
