import {memo,useState} from 'react';
import {exchangeable} from '../../game/market.mjs';
import {fmtMoney} from '../../game/world.mjs';
import {subcontractBaseRate,subcontractPay,workshopInvestment} from '../../game/workshop-investment.mjs';
import {subcontractClockUpdates} from '../../game/exchange-events.mjs';
import {workerFaceRects,workerFacesPath,workerFacesSize} from '../../game/rhythm/worker-faces.js';
import {Icon} from '../controls.jsx';
import {useViewUpdate} from '../exchange-controls.jsx';

function WorkerPortrait({avatar,...props}){
  const {x,y,width,height}=workerFaceRects[avatar];
  return <svg {...props} viewBox={`${x} ${y} ${width} ${height}`} overflow="hidden">
    <image href={workerFacesPath} {...workerFacesSize}/>
  </svg>;
}

function PackingStation({hired}){
  return <>
    {hired&&<g className="subcontract-operator">
      <path fill="#82909a" d="M6-19h6v3h6v-4h2v-6h4v9h-2v5h-4v2H7z"/>
      <path fill="#596d7a" d="M20-26h4v4h-4zM18-16h4v3h-4z"/>
      <path fill="#87969c" d="M-7-25H6v4h5v13h-22v-11h4z"/>
      <path fill="#677e84" d="M5-17h5v8H5z"/>
      <WorkerPortrait avatar={1} className="packing-head" x="-11" y="-39" width="22" height="20"/>
      <path fill="#bd865e" d="M-7-22h13v3H2v4H0v-2h-3v-2h-4z"/>
    </g>}
    <path fill="#a47c54" d="M-14-17h25v9h-25z"/>
    <path fill="#d5ad79" d="M-17-18h8v2h7v2h-11v-2h-4zM-1-16h7v-3h8v2h-5v3H-1z"/>
    <path fill="#d8bf90" d="M-3-15h3v6h-3z"/>
    <path fill="#76674f" d="M4-11h4v1H4zM6-13h2v1H6z"/>
    {hired&&<>
      <g className="packing-paw packing-left">
        <path fill="#87969c" d="M-9-22h6v6h-2v2h-5v-6h1z"/>
        <path fill="#c3c3b4" d="M-10-17h6v3h-6z"/>
      </g>
      <g className="packing-paw packing-right">
        <path fill="#87969c" d="M4-22h5v2h1v6H4z"/>
        <path fill="#c3c3b4" d="M4-17h6v3H4z"/>
      </g>
    </>}
  </>;
}

function SortingStation({hired}){
  return <>
    {hired&&<g className="subcontract-operator">
      <path fill="#b57c53" d="M11-17h4v-5h2v-9h-3v-4h5v2h2v14h-2v5h-7z"/>
      <path fill="#575259" d="M14-35h5v2h2v4h-4v-2h-3z"/>
      <path fill="#ead6af" d="M-7-24H5v-2h7v3h3v3h2v11H-9v-10h2z"/>
      <path fill="#ad7957" d="M4-25h7v2h3v6H7v-2H4z"/>
      <path fill="#62595a" d="M9-14h7v5H6v-3h3z"/>
      <WorkerPortrait avatar={2} className="sorting-head" x="-15" y="-34" width="19" height="18"/>
      <path fill="#698575" d="M-10-21h9v2h-3v3h-3v-3h-3z"/>
    </g>}
    <path fill="#5c695c" d="M-24-11h16v2h-16zM-24-14h2v3h-2zM-9-13h2v3h-2z"/>
    <path fill="#b0b79d" d="M-24-12h16v1h-16z"/>
    <g className={hired?'sorting-nut':undefined}>
      <path fill="#c0c8b6" d="M-14-17h4v1h1v3h-1v1h-4v-1h-1v-3h1z"/>
      <path fill="#5f7068" d="M-13-16h2v2h-2zM-14-13h4v1h-4z"/>
    </g>
    {hired&&<g className="sorting-paw">
      <path fill="#bc8760" d="M-3-18h4v6h-7v-4h3z"/>
      <path fill="#e8d7b7" d="M-9-15h6v4h-7v-3h1z"/>
    </g>}
  </>;
}

function InspectionStation({hired}){
  return <>
    {hired&&<g className="subcontract-operator">
      <path className="inspection-tail" fill="#494d50" d="M9-14h7v-4h3v-10h-2v-4h-3v-3h5v2h3v15h-2v7H9z"/>
      <path fill="#424a50" d="M-6-26H6v3h5v4h3v10H-9v-11h3z"/>
      <path fill="#e9e0c9" d="M-7-23h7v3h-2v7h-3v4h-3z"/>
      <g className="inspection-head">
        <WorkerPortrait avatar={3} x="-13" y="-36" width="21" height="19"/>
        <path fill="#c0aa83" d="M-14-25h3v1h-3zM-15-22h3v1h-3z"/>
      </g>
      <path fill="#798f8c" d="M1-20h5v3H3v3H1z"/>
      <path fill="#ebe0c9" d="M4-12h5v3H4z"/>
    </g>}
    <image x="-25" y="-20" width="17" height="12" href="/rhythm/lower.webp"/>
    <path fill="#a48560" d="M12-12h8v3h-8z"/>
    <path fill="#93675a" d="M13-13h6v2h-6z"/>
  </>;
}

const crew=[
  {x:94,Station:PackingStation},
  {x:33,Station:SortingStation},
  {x:155,Station:InspectionStation},
];

function Workbench({worker,hired}){
  const {x,Station}=worker;
  return <g transform={'translate('+x+' 78)'}>
    <path fill="#685947" d="M-22 16h48v3h-48z"/>
    <path fill="#574b40" d="M-20 -4h3v20h-3zM17 -4h3v20h-3z"/>
    <path fill="#697b70" d="M-20 -4h2v18h-2zM17 -4h2v18h-2zM-19 11h38v2h-38z"/>
    {!hired&&<g>
      <path fill="#665b4c" d="M-1 -15h10v13H-1zM-2 -3h2v13h-2zM8 -3h2v13H8z"/>
      <path fill="#86765c" d="M-1 -16H9v3H-1zM-4 -5h15v3H-4z"/>
    </g>}
    <path fill="#ae9a73" d="M-24 -8h49v3h-49z"/>
    <path fill="#485b54" d="M-24 -5h49v4h-49zM-19 -1h38v7h-38z"/>
    <path fill="#607569" d="M-18 0h16v4h-16zM1 0h16v4H1z"/>
    <path fill="#a3aa91" d="M-12 1h5v1h-5zM6 1h5v1H6z"/>
    <path fill="#e1c69a" d="M-24 -9h48v1h-48z"/>
    <Station hired={hired}/>
    <path fill="#33453f" d="M17 -4h5v2h-5z"/>
    <path fill={hired?'#e8b762':'#9c8971'} d="M18 -4h3v1h-3z"/>
  </g>;
}

function KilnRoomBackdrop(){
  return <g aria-hidden="true">
    {/* The roof trusses stay in shade behind the heading. */}
    <path fill="#364541" d="M0-45h192V76H0z"/>
    <path fill="#3e4d46" d="M0-42h192v12H0zM0-27h192v16H0z"/>
    <path fill="#2e3e39" d="M0-45h192v4H0zM0-29h192v2H0zM0-10h192v4H0z"/>
    <path fill="#506056" d="M0-10h192v1H0zM9-42h5v4h5v4h5v4h5v3h-6v-3h-5v-4h-5v-4H9zM65-42h5v4h5v4h5v4h5v3h-6v-3h-5v-4h-5v-4h-4zM146-42h-5v4h-5v4h-5v4h-5v3h6v-3h5v-4h5v-4h4z"/>
    <path fill="#54635a" d="M0-5h192v76H0z"/>

    {/* Sunset comes through the raised timber-framed loading bay. */}
    <path fill="#374e49" d="M30 3h105v51H30z"/>
    <path fill="#95a89b" d="M33 6h99v45H33z"/>
    <path fill="#b9bf9f" d="M33 14h99v37H33z"/>
    <path fill="#ddbd91" d="M33 22h99v29H33z"/>
    <path fill="#e9c29a" d="M33 29h99v22H33z"/>
    <path fill="#eed8a5" d="M103 19h6v1h2v2h1v6h-2v2h-7v-1h-2v-2h-1v-6h2v-2z"/>
    <path fill="#d8c7a6" d="M39 16h11v-1h8v2h-6v1H39zM78 11h7v-1h7v1h8v1H78zM113 33h19v1h-19z"/>
    <path fill="#b69c7d" d="M33 35h7v-3h2v-3h6v-2h6v3h3v5h5v-4h5v4h6v-2h4v-2h7v-3h2v5h5v3h7v-2h5v-4h5v-2h6v5h7v-2h5v3h6v17H33z"/>
    <path fill="#858f7e" d="M33 40h8v-3h4v-3h4v6h8v-2h4v-2h4v-9h6v12h8v-2h3v-2h3v4h6v-3h4v-2h4v7h7v-3h7v-3h3v-3h3v-3h3v11h10v11H33z"/>
    <path fill="#657870" d="M43 33h8v1h-8zM64 26h8v2h-8zM65 31h6v1h-6zM33 44h99v7H33z"/>
    <path fill="#65736a" d="M31 17h103v2H31zM53 5h2v45h-2zM81 5h2v45h-2zM109 5h2v45h-2z"/>
    <path fill="#a59e7e" d="M32 4h101v2H32zM55 7h1v40h-1zM83 7h1v40h-1zM111 7h1v40h-1z"/>
    <path fill="#3f534c" d="M29 3h3v48h-3zM132 3h3v49h-3zM28 49h108v5H28z"/>
    <path fill="#bbc0a1" d="M29 48h106v2H29z"/>

    <path fill="#788477" d="M0 54h192v19H0z"/>
    <path fill="#69796c" d="M0 59h192v2H0zM0 66h192v2H0zM22 54h1v5h-1zM67 54h1v5h-1zM111 54h1v5h-1zM43 61h1v5h-1zM89 61h1v5h-1z"/>
    <path fill="#495f55" d="M0 71h192v4H0z"/>
    <path fill="#817e68" d="M0 75h192v24H0z"/>
    <path fill="#969077" d="M31 75h64v2h-6v2h-6v2h-6v2h-6v2h-6v1H7v-2h5v-2h5v-2h5v-2h5v-2h4z"/>
    <path fill="#6e7260" d="M0 86h192v1H0zM0 97h192v1H0zM47 75h2v5h-2v4h-2v2h-2v-3h2v-5h2zM131 75h2v5h2v5h2v4h2v6h2v4h-2v-4h-2v-5h-2v-4h-2v-6h-2z"/>

    {/* Glazed bowl blanks dry in the rack underneath the shop cat's box. */}
    <path fill="#354d47" d="M0 11h31v49H0z"/>
    <path fill="#485e53" d="M3 14h25v45H3z"/>
    <path fill="#657267" d="M1 10h2v52H1zM27 11h3v51h-3z"/>
    <path fill="#8e8d70" d="M0 10h31v2H0zM0 34h31v2H0zM0 48h31v2H0zM0 60h31v2H0z"/>
    <g className="shelf-sleeper">
      <path fill="#b88d64" d="M5 28v-3h3v-4h3v2h3v-3h2v5h2v-2h5v1h3v2h2v4H5z"/>
      <path fill="#dfb987" d="M6 26h10v4H6zM18 24h5v2h-5z"/>
      <path fill="#896d56" d="M8 26h2v1H8zM13 26h2v1h-2zM23 25h2v2h-2z"/>
    </g>
    <path fill="#a07e58" d="M4 28h8v2h5v-2h11v6H4z"/>
    <path fill="#d2b588" d="M4 27h8v2H4zM17 27h12v2H17zM24 29h2v3h-2z"/>
    <use href="#contract-drying-bowl" x="0" y="39"/><use href="#contract-drying-bowl" x="14" y="39"/>
    <use href="#contract-drying-bowl" x="7" y="51"/>

    {/* The kiln's angled flue leads up into the rafters. */}
    <path fill="#3d4c46" d="M172-10h11v18h-3v3h-3v4h-16V8h7V5h4z"/>
    <path fill="#758075" d="M173-9h6V7h-3v3h-3v3h-10V9h7V6h3z"/>
    <path fill="#989b84" d="M173-9h2V7h-3V6h1zM172-1h10v2h-10zM160 9h14v2h-14z"/>
    <path fill="#6d6655" d="M136 24h3v-5h5v-4h7v-3h20v2h7v3h6v4h4v5h3v42h-56z"/>
    <path fill="url(#contract-firebrick)" d="M138 27h3v-6h4v-4h7v-3h18v2h7v3h5v4h4v5h3v37h-51z"/>
    <path fill="#84644e" d="M179 21h3v4h4v3h3v37h-7V27h-3zM138 59h43v5h-43z"/>
    <path fill="#616f61" d="M134 64h58v6h-58zM138 26h48v2h-48z"/>
    <path fill="#a0a184" d="M135 63h56v2h-56zM141 25h42v1h-42z"/>
    <path fill="#d1a475" d="M149 46v-9h2v-4h4v-3h12v2h4v4h3v10z"/>
    <path fill="#534e41" d="M152 46v-8h2v-3h3v-3h9v2h4v4h2v8z"/>
    <path fill="#ac7053" d="M155 43v-5h2v-3h8v2h3v2h1v4z"/>
    <g className="subcontract-embers">
      <path fill="#d99967" d="M155 44v-4h4v-2h2v2h4v-3h2v4h2v3z"/>
      <path fill="#efbd79" d="M157 43v-2h3v-1h2v3zM164 43v-1h3v1z"/>
    </g>
    <path fill="#656d5d" d="M148 45h27v3h-27zM148 51h23v4h-23z"/>
    <path fill="#89917a" d="M149 44h24v1h-24zM151 52h12v1h-12z"/>
  </g>;
}

// The shop-floor scene shares the workshop's original cat and porcelain sprites.
// Its three benches stay in place, so each hire visibly fills an empty station.
const SubcontractRoom=memo(function SubcontractRoom({count,ratePerWorker}){
  const pace=Math.log2(ratePerWorker/subcontractBaseRate)+1;
  return <svg className="subcontract-room" viewBox="0 -45 192 152" shapeRendering="crispEdges" role="img"
    style={{'--crew-beat':Math.max(.8,2.8/pace)+'s','--dispatch-period':Math.max(3,9/pace)+'s'}}
    aria-label={'부품 조립 작업대 세 곳 중 '+count+'곳에서 고양이 직원이 일하는 하청 작업실'}>
    <defs>
      <pattern id="contract-firebrick" width="12" height="8" patternUnits="userSpaceOnUse">
        <path fill="#996d51" d="M0 0h12v8H0z"/><path fill="#b38460" d="M0 0h8v3H0zM9 0h3v3H9zM0 4h2v3H0zM3 4h9v3H3z"/>
      </pattern>
      <g id="contract-drying-bowl">
        <path fill="#788881" d="M0 0h13v3h-2v2H8v3h1v1H4V6h1V5H3V3H1V2H0z"/>
        <path fill="#c1c7ae" d="M0 0h13v1H0zM1 1h9v2H3V2H1z"/>
      </g>
      <g id="contract-parcel">
        <path fill="#75573e" d="M0 0h16v10H0z"/><path fill="#ba8d5f" d="M1 0h14v8H1z"/>
        <path fill="#e3c28b" d="M1 0h14v1H1zM6 0h3v3H6z"/>
        <path fill="#e4d7aa" d="M9 2h6v6H9z"/>
        <path fill="#776e59" d="M10 4h1v1h-1zM12 3h1v1h-1zM14 4h1v1h-1zM11 5h3v2h-3z"/>
      </g>
    </defs>
    <KilnRoomBackdrop/>
    {crew.map((worker,i)=><g key={worker.x} transform={'translate('+worker.x+' 0)'}>
      {i<count&&<path fill="#f7d890" opacity=".15" d="M-9 18H9v5h3v8h4v13h4v26h-40V44h4V31h4v-8h3z"/>}
      <path fill="#39483d" d="M-1-45h2v49h-2z"/>
      <path fill="#50594e" d="M-1 4h2v7h-2zM-5 11h10v2h3v2h3v3h-22v-3h3v-2h3z"/>
      <path fill="#a2a28b" d="M-4 12h7v1h-7zM-8 14h5v1h-5z"/>
      <path fill={i<count?'#f6ce81':'#a39d83'} d="M-9 17H9v2H-9z"/>
      <path fill={i<count?'#fff1b4':'#b3aa8b'} d="M-5 19H5v1H-5z"/>
    </g>)}
    {crew.map((worker,i)=><Workbench key={worker.x} worker={worker} hired={i<count}/>)}
    <path fill="#394e49" d="M0 99h192v8H0z"/><path fill="#a1a78e" d="M0 98h192v2H0z"/>
    <path fill="#536861" d="M0 101h192v4H0z"/>
    {Array.from({length:16},(_,i)=><path key={i} fill="#758779" d={'M'+(i*12+3)+' 102h5v1h-5z'}/>)}
    {crew.slice(0,count).map((worker,i)=><g key={worker.x} className="subcontract-parcel"
      style={{animationDelay:'calc(var(--dispatch-period) * '+(-.17-i/crew.length)+')'}}>
      <use href="#contract-parcel" x="-16" y="89"/>
    </g>)}
  </svg>;
});

const subcontractOptions={
  staff:{title:'직원 고용',metric:'초당 합계',action:'직원 1명 고용',complete:'전원 고용 완료'},
  productivity:{title:'생산량',metric:'초당 수입 (1명)',action:'생산량 강화',complete:'최대 생산량 도달'},
};

function SubcontractControls({state,kind,staff,quote,cash}){
  const option=subcontractOptions[kind],hire=kind==='staff',full=quote.nextValue===null;
  const locked=!hire&&staff.level===0;
  const shortfall=full?0:Math.max(0,quote.cost-cash);
  const status=locked?'직원을 고용하면 강화할 수 있어.':shortfall?'원화 '+fmtMoney(shortfall)+' 부족':'';
  return <section id="subcontract-upgrade-controls" className="workshop-upgrade-console subcontract-management"
    data-kind={kind} aria-labelledby="subcontract-upgrade-title">
    <div className="workshop-upgrade-description">
      <div className="workshop-upgrade-heading">
        <h2 id="subcontract-upgrade-title">{option.title}</h2>
        <span className="workshop-upgrade-level">{hire?'':'Lv. '}{quote.level}{' '}
          <span className="workshop-upgrade-limit">/ {quote.maxLevel}{hire?'명':''}</span></span>
      </div>
      <p className="workshop-upgrade-note">게임 시간 1초마다 수입이 쌓여. 자정에 성과급으로 입금돼.</p>
    </div>
    <dl className="workshop-upgrade-effect">
      <dt>{option.metric}</dt>
      <dd>{fmtMoney(quote.value)}{!full&&<><span aria-hidden="true">→</span>
        <span className="sr-only">{hire?'고용 후':'강화 후'} </span><strong>{fmtMoney(quote.nextValue)}</strong></>}</dd>
    </dl>
    <dl className="subcontract-income">
      <div><dt>오늘 하청 수입</dt><dd><SubcontractEarnings initial={state}/></dd></div>
      {!hire&&<div><dt>초당 합계</dt><dd>{fmtMoney(staff.value)}</dd></div>}
    </dl>
    <div className="workshop-upgrade-footer">
      {status&&<p id="subcontract-upgrade-status" className="workshop-upgrade-note">{status}</p>}
      <button type="button" className="ui-control ui-primary workshop-upgrade-buy" data-act="workshop-buy"
        data-kind={kind} data-level={quote.level} disabled={full||locked||shortfall>0||state.phase!=='open'}
        aria-describedby={status?'subcontract-upgrade-status':undefined}>
        <span>{full?option.complete:option.action}</span>
        {!full&&<strong><Icon name="coin"/>{fmtMoney(quote.cost)}</strong>}
      </button>
    </div>
  </section>;
}

function SubcontractEarnings({initial}){
  const state=useViewUpdate(initial,subcontractClockUpdates);
  return <strong>{fmtMoney(subcontractPay(state))}</strong>;
}

export function SubcontractPage({state}){
  const [kind,setKind]=useState('staff');
  const {staff,productivity}=workshopInvestment(state);
  const cash=exchangeable(state,'KRW');
  return <section className="workshop-upgrade-page subcontract-page" aria-labelledby="subcontract-title">
    <div className="subcontract-scene">
      <div className="subcontract-toolbar">
        <header className="view-heading subcontract-heading">
          <div className="detail-title"><button type="button" className="detail-back" data-act="workshop-back" aria-label="뒤로가기"><Icon name="down"/></button>
            <h1 id="subcontract-title">2차 하청</h1></div>
          <span className="subcontract-wallet"><span className="sr-only">사용 가능 원화 </span><Icon name="coin"/>{fmtMoney(cash)}</span>
        </header>
        <div className="subcontract-choices" role="group" aria-label="하청 관리 항목">
          {Object.entries(subcontractOptions).map(([id,{title}])=><button key={id} type="button" aria-pressed={kind===id}
            aria-controls="subcontract-upgrade-controls" onClick={()=>setKind(id)}><span className="workshop-upgrade-tag">{title}</span></button>)}
        </div>
      </div>
      <SubcontractRoom count={staff.level} ratePerWorker={productivity.value}/>
    </div>
    <SubcontractControls state={state} kind={kind} staff={staff} quote={kind==='staff'?staff:productivity} cash={cash}/>
  </section>;
}
