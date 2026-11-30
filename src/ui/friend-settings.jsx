import {useRef,useState} from 'react';
import {getRoomSession} from '../game/room-session.mjs';
import {avatarOffer,avatarUnlocked,equippedAvatar,friendAvatars,friendAvatarSrc} from '../game/friend-avatar.mjs';
import {limitNickname,nicknameLimit} from '../game/nickname.mjs';
import {Icon,Sheet} from './controls.jsx';

const alertOptions=[
  ['chatAlerts','친구방 메시지','users'],
  ['newsAlerts','소식 알림','news'],
  ['marketAlerts','거래소 알림','market'],
];

export function FriendSettings({state,onSave}){
  const [initial]=useState(()=>{
    const room=getRoomSession();
    const alerts=Object.fromEntries(alertOptions.map(([key])=>[key,room?.[key]!==false]));
    return {nickname:room?.nickname??'',...alerts};
  });
  const [draft,setDraft]=useState(initial);
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const composing=useRef(false);
  const nickname=draft.nickname.trim().normalize('NFC');
  const equipped=equippedAvatar(state);
  const avatar=avatarUnlocked(state,draft.avatar)?draft.avatar:equipped;
  const changed=nickname!==initial.nickname||avatar!==equipped||alertOptions.some(([key])=>draft[key]!==initial[key]);
  function change(key,value){
    setError('');
    setDraft(current=>({...current,[key]:value}));
  }
  async function submit(event){
    event.preventDefault();
    if(composing.current||saving||!nickname||!changed)return;
    setSaving(true);
    try{await onSave({...draft,avatar,nickname});}
    catch(failure){
      setError(failure instanceof TypeError||failure.name==='TimeoutError'
        ?'연결을 확인하고 다시 저장해 줘.':failure.message||'설정을 저장하지 못했어. 다시 시도해 줘.');
    }
    finally{setSaving(false);}
  }
  return <Sheet title="설정" theme="friend-settings-sheet">
    <form className="friend-settings-form" onSubmit={submit}>
      <section className="friend-avatar-picker" aria-label="아바타 변경">
        <div className="friend-avatar-stage" data-avatar={avatar} aria-hidden="true">
          <img src={friendAvatarSrc(avatar)} alt=""/>
        </div>
        <div className="friend-avatar-strip">
          <div><b>아바타</b><span aria-live="polite">{friendAvatars[avatar]}</span>
            {avatar>0&&<span>정신력 +{avatarOffer(avatar).mentalBonus}p / 시간</span>}</div>
          <div className="friend-avatar-choices" role="group" aria-label="아바타 선택">
            {friendAvatars.map((name,id)=>{
              const locked=!avatarUnlocked(state,id),hint=locked?name+' · 암시장에서 해금':name;
              return <button key={id} type="button" className="ui-control ui-icon friend-avatar-option"
                aria-label={hint} title={hint} aria-pressed={id===avatar} disabled={saving||locked}
                data-locked={locked||undefined} onClick={()=>change('avatar',id)}>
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
      <div className="friend-settings-alerts" role="group" aria-labelledby="friend-alerts-label">
        <b id="friend-alerts-label">게임 내 알림</b>
        <div className="settings-group">
          {alertOptions.map(([key,label,icon])=>
            <button key={key} type="button" className="ui-control settings-command" aria-label={label} aria-pressed={draft[key]}
              disabled={saving} onClick={()=>change(key,!draft[key])}>
              <Icon name={icon}/>{label}<span className="settings-audio-value">{draft[key]?'켜짐':'꺼짐'}<i aria-hidden="true"/></span>
            </button>)}
        </div>
      </div>
      {error&&<p className="friend-settings-error" role="alert">{error}</p>}
      <button type="submit" className="btn primary ui-control ui-primary full" disabled={saving||!nickname||!changed}>{saving?'저장 중…':'저장'}</button>
    </form>
  </Sheet>;
}
