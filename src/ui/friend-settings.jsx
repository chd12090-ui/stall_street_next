import {useRef,useState} from 'react';
import {getRoomSession} from '../game/room-session.mjs';
import {isBlackMode,setBlackMode} from '../game/color-mode.mjs';
import {avatarOffer,avatarUnlocked,equippedAvatar,friendAvatars,friendAvatarSrc} from '../game/friend-avatar.mjs';
import {limitNickname,nicknameLimit} from '../game/nickname.mjs';
import {exchangeable} from '../game/market.mjs';
import {fmtMoney} from '../game/world.mjs';
import {Icon,Sheet} from './controls.jsx';
import {LanguageMenu} from './language-menu.jsx';

const alertOptions=[
  ['chatAlerts','친구방 메시지','users'],
  ['newsAlerts','소식 알림','news'],
  ['marketAlerts','거래소 알림','market'],
];
const avatarChoices=friendAvatars.map((_,id)=>id).sort((a,b)=>(avatarOffer(a)?.price??0)-(avatarOffer(b)?.price??0));

function saveError(failure){
  return failure instanceof TypeError||failure?.name==='TimeoutError'
    ?'연결을 확인하고 다시 저장해 줘.':failure?.message||'설정을 저장하지 못했어. 다시 시도해 줘.';
}

function AvatarPortrait({avatar}){
  return <div className="friend-avatar-stage" data-avatar={avatar} aria-hidden="true">
    <img src={friendAvatarSrc(avatar)} alt=""/>
  </div>;
}

export function AvatarPurchaseSheet({state,modal}){
  const {avatar,problem,pending}=modal,offer=avatarOffer(avatar);
  const available=exchangeable(state,'KRW'),owned=avatarUnlocked(state,avatar);
  const unavailable=state.phase!=='open'?'다음 날부터 구매할 수 있어.':
    available<offer.price?'사용 가능한 원화가 부족해.':'';
  return <Sheet title={friendAvatars[avatar]+' 구매'} theme="friend-avatar-purchase">
    <AvatarPortrait avatar={avatar}/>
    <p className="avatar-purchase-benefit">장착하면 시간당 정신력 <b>+{offer.mentalBonus}p</b></p>
    <dl className="avatar-purchase-prices">
      <div><dt>가격</dt><dd>{fmtMoney(offer.price,'KRW')}</dd></div>
      <div><dt>사용 가능 원화</dt><dd>{fmtMoney(available,'KRW')}</dd></div>
    </dl>
    {owned?<p className="avatar-purchase-note" role="status">이미 해금했어. 프로필에서 선택할 수 있어.</p>:
      (problem||unavailable)&&<p className="settings-error avatar-purchase-note" role="status">{problem||unavailable}</p>}
    <footer className="avatar-purchase-actions">
      <button type="button" className="ui-control" data-act="dismiss">{owned?'확인':'취소'}</button>
      {!owned&&<button type="button" className="ui-control ui-primary" data-act="avatar-buy"
        disabled={pending||Boolean(unavailable)}>{pending?'구매 중…':'구매하기'}</button>}
    </footer>
  </Sheet>;
}

function ProfileForm({state,room,onSave}){
  const [savedName,setSavedName]=useState(room?.nickname??'');
  const [draft,setDraft]=useState(()=>({nickname:savedName}));
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const composing=useRef(false);
  const nickname=draft.nickname.trim().normalize('NFC');
  const equipped=equippedAvatar(state);
  const avatar=avatarUnlocked(state,draft.avatar)?draft.avatar:equipped;
  const offer=avatarOffer(avatar);
  const changed=nickname!==savedName||avatar!==equipped;
  function change(key,value){
    setError('');
    setDraft(current=>({...current,[key]:value}));
  }
  async function submit(event){
    event.preventDefault();
    if(composing.current||saving||!nickname||!changed)return;
    setSaving(true);
    try{
      const result=await onSave({avatar,nickname});
      if(result){
        setSavedName(result.nickname);
        setDraft({nickname:result.nickname});
      }
    }
    catch(failure){setError(saveError(failure));}
    finally{setSaving(false);}
  }
  return <form className="settings-section friend-settings-form" aria-labelledby="settings-profile-title" onSubmit={submit}>
      <h2 id="settings-profile-title">프로필</h2>
      <section className="friend-avatar-picker" aria-label="아바타 변경">
        <AvatarPortrait avatar={avatar}/>
        <div className="friend-avatar-strip">
          <div className="friend-avatar-info"><b>아바타</b><span aria-live="polite">{friendAvatars[avatar]}</span>
            {offer&&<span>시간당 정신력 +{offer.mentalBonus}p</span>}</div>
          <div className="friend-avatar-choices" role="group" aria-label="아바타 선택">
            {avatarChoices.map(id=>{
              const name=friendAvatars[id];
              const locked=!avatarUnlocked(state,id),hint=locked?name+' 구매':name;
              return <button key={id} type="button" className="ui-control ui-icon friend-avatar-option"
                aria-label={hint} title={hint} aria-pressed={locked?undefined:id===avatar} aria-haspopup={locked?'dialog':undefined}
                disabled={saving} data-locked={locked||undefined} data-act={locked?'avatar-purchase':undefined}
                data-value={locked?id:undefined} onClick={locked?undefined:()=>change('avatar',id)}>
                <img src={friendAvatarSrc(id)} alt=""/>{locked?<Icon name="lock"/>:id===avatar&&<Icon name="check"/>}
              </button>;
            })}
          </div>
        </div>
      </section>
      <label className="friend-settings-name"><b>닉네임</b><small>최대 {nicknameLimit}자</small>
        <input type="text" value={draft.nickname} autoComplete="off" required disabled={saving}
          onCompositionStart={()=>{composing.current=true;}}
          onCompositionEnd={event=>{composing.current=false;change('nickname',limitNickname(event.currentTarget.value));}}
          onChange={event=>change('nickname',composing.current?event.target.value:limitNickname(event.target.value))}/>
      </label>
      {error&&<p className="settings-error" role="alert">{error}</p>}
      <button type="submit" className="settings-save ui-control ui-primary" disabled={saving||!nickname||!changed}>{saving?'저장 중…':'프로필 저장'}</button>
  </form>;
}

function ToggleValue({enabled,pending}){
  return <span className="settings-toggle-value">{pending?'저장 중…':enabled?'켜짐':'꺼짐'}<i aria-hidden="true"/></span>;
}

function DisplayPreferences(){
  const [enabled,setEnabled]=useState(isBlackMode);
  return <section className="settings-section" aria-labelledby="settings-display-title">
    <h2 id="settings-display-title">화면</h2>
    <div className="settings-group">
      <button type="button" className="settings-command ui-control" role="switch" aria-label="블랙 모드"
        aria-checked={enabled} onClick={()=>{
          setBlackMode(!enabled);
          setEnabled(!enabled);
        }}>
        <Icon name="moon"/>블랙 모드<ToggleValue enabled={enabled}/>
      </button>
    </div>
  </section>;
}

function Preferences({sound,room,onSave}){
  const [pending,setPending]=useState(''),[error,setError]=useState('');
  async function toggle(key,enabled){
    if(pending)return;
    setError('');setPending(key);
    try{await onSave({[key]:enabled});}
    catch(failure){setError(saveError(failure));}
    finally{setPending('');}
  }
  return <section className="settings-section" aria-labelledby="settings-preferences-title">
    <h2 id="settings-preferences-title">소리 및 알림</h2>
    <div className="settings-group">
      <button type="button" className="settings-command ui-control" data-act="sound" aria-label="효과음" aria-pressed={sound}>
        <Icon name={sound?'speaker':'mute'}/>효과음<ToggleValue enabled={sound}/>
      </button>
      {alertOptions.map(([key,label,icon])=>{
        const enabled=room?.[key]!==false;
        return <button key={key} type="button" className="ui-control settings-command" aria-label={label}
          aria-pressed={enabled} aria-busy={pending===key||undefined} disabled={Boolean(pending)} onClick={()=>toggle(key,!enabled)}>
          <Icon name={icon}/>{label}<ToggleValue enabled={enabled} pending={pending===key}/>
        </button>;
      })}
    </div>
    {error&&<p className="settings-error" role="alert">{error}</p>}
  </section>;
}

export function SettingsPage({state,onSave}){
  const room=getRoomSession();
  const multiplayer=room?.mode==='multiplayer';
  return <div className="page settings-page">
    <header className="view-heading">
      <div className="detail-title">
        <button type="button" className="detail-back" data-act="settings-back" aria-label="뒤로가기"><Icon name="down"/></button>
        <h1>설정</h1>
      </div>
    </header>
    <div className="settings-content">
      <ProfileForm state={state} room={room} onSave={onSave}/>
      <DisplayPreferences/>
      <Preferences sound={Boolean(state.sound)} room={room} onSave={onSave}/>
      <section className="settings-section" aria-labelledby="settings-game-title">
        <h2 id="settings-game-title">게임 관리</h2>
        <div className="settings-group">
          {room&&<dl className="settings-session">
            <div><dt>플레이 방식</dt><dd>{multiplayer?'친구와 플레이':'혼자 봇과 플레이'}</dd></div>
            {multiplayer&&<div><dt>방 코드</dt><dd>{room.code}</dd></div>}
          </dl>}
          {multiplayer&&<button type="button" className="settings-command ui-control" data-act="chat-invite" aria-haspopup="dialog">
            <Icon name="users"/>친구 초대<i className="settings-forward" aria-hidden="true"/>
          </button>}
          <details className="settings-help">
            <summary className="settings-command ui-disclosure"><Icon name="info"/>플레이 방법</summary>
            <ol>
              <li>오늘 운세를 뽑고 새 기사를 읽어.</li><li>장이 열리면 주문의 체결가를 확인할 수 있어.</li>
              <li>게임 시계는 한국 표준시와 같아. 하루 정산은 매일 자정에 진행돼.</li>
            </ol>
          </details>
          <LanguageMenu className="settings-command"/>
          <button type="button" className="settings-command ui-control" data-act="tutorial-replay" aria-haspopup="dialog">
            <Icon name="tutorial-replay"/>튜토리얼 다시 보기<i className="settings-forward" aria-hidden="true"/>
          </button>
          <button type="button" className="settings-command ui-control" data-act="change-room">
            <Icon name="home"/>시작 화면으로<i className="settings-forward" aria-hidden="true"/>
          </button>
          <button type="button" className="settings-command settings-reset ui-control" data-act="reset-save" aria-haspopup="dialog">
            <Icon name="reload"/>게임 기록 초기화<i className="settings-forward" aria-hidden="true"/>
          </button>
        </div>
      </section>
    </div>
  </div>;
}
