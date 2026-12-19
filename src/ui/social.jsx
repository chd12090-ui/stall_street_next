import {Component, createRef, useSyncExternalStore} from 'react';
import {readChat, subscribeChat, chatUpdate, groupFallback, shareTarget, previewMessage, previewTime, chatTime, isChatMuted} from '../game/community.mjs';
import {getRoomSession, roomInviteUrl} from '../game/room-session.mjs';
import {friendAvatarSrc} from '../game/friend-avatar.mjs';
import {threadRows, isThreadOnline, reactions} from '../game/friend-threads.mjs';
import {testFriend, testFriends} from '../game/test-friends.mjs';
import {fmtMoney} from '../game/world.mjs';
import {CompanyOwnershipPage,useCompanyOwnership} from './company-ownership.jsx';
import {Icon} from './controls.jsx';
import {Select} from './dropdown.jsx';
export {ElectionPage} from './social-election.jsx';

const won=value=>fmtMoney(value,'KRW');
function ChatAvatar({avatar}) {
  if (avatar===undefined) return <span className="friend-chat-group-icon" aria-hidden="true"><Icon name="users" /></span>;
  return <img className="community-avatar" src={friendAvatarSrc(avatar)} alt="" />;
}
function Reactions({room}) {
  return <div className="chat-reactions" role="group" aria-label="감정표현">
    {Object.entries(reactions).map(([id,{name}])=><button key={id} type="button" className="ui-control"
      data-act="friend-reaction" data-room={room} data-value={id}>{name}</button>)}
  </div>;
}
function FriendAction({action,label,icon,popup=true}) {
  return <button type="button" className="view-toolbar-button" data-act={action}
    aria-label={label} title={label} aria-haspopup={popup?'dialog':undefined}><Icon name={icon}/></button>;
}
function PresenceLight({messages}) {
  const online=isThreadOnline(messages);
  const label=online?'접속 중':'오프라인';
  return <span className="friend-presence" data-online={online} role="img" aria-label={label} title={label}/>;
}
function ChatRow({person,messages,state}) {
  const room=person?.room??'chat', latest=messages.at(-1), time=previewTime(latest);
  return <li><button type="button" className="friend-chat-row" data-act="tab" data-tab={'league/'+room} aria-describedby={'chat-preview-'+room}>
    <ChatAvatar avatar={person?.avatar} />
    <span className="friend-chat-row-copy"><strong>{person?.name??'친구방'}</strong><span id={'chat-preview-'+room} data-chat-group-preview={person?undefined:''}>
      {previewMessage(latest,state,person?'':groupFallback())}</span></span>
    {person?<PresenceLight messages={messages}/>:time&&
      <time className="friend-chat-row-time" dateTime={new Date(latest.sentAt).toISOString()}>{time}</time>}
  </button></li>;
}
function ChatList({chat,state,chance,ownershipError}) {
  const reading=chance===null?(ownershipError?'확인 불가':'확인 중'):chance+'%';
  return <>
    <header className="view-heading"><h1 className="friend-victory-heading">
      <button type="button" className="friend-victory" data-act="friend-ownership" title="변투지주 지분 보기"
        aria-label={'승리확률 '+reading+', 변투지주 지분 보기'}>
        <Icon name="trophy"/><span>승리확률</span><strong>{chance===null?(ownershipError?'–':'…'):reading}</strong><Icon name="down"/>
      </button>
    </h1><div className="view-toolbar-actions">
      <FriendAction action="chat-invite" label="초대하기" icon="friend-invite"/>
      <FriendAction action="friend-settings" label="설정" icon="gear" popup={false}/>
      <FriendAction action="friend-home" label="화장실 홈" icon="home" popup={false}/>
    </div></header>
    <p className="friend-chat-notice" role="status">{chat.notice}</p>
    <section className="friend-chat-list" aria-label="친구 채팅방">
      <ul aria-label="채팅 목록">
      <ChatRow messages={chat.messages} state={state} />
      {chat.members.map(member=><li key={member.number} data-chat-member=""><div className="friend-chat-row">
        <ChatAvatar avatar={member.avatar??0}/><span className="friend-chat-row-copy"><strong>{member.nickname}</strong></span>
      </div></li>)}
      {testFriends.map(friend=><ChatRow key={friend.room} person={friend} messages={threadRows(friend.room)} state={state} />)}
      </ul>
    </section>
  </>;
}
function ShareAmounts({amount,assetsTotal,debtTotal,own=false}){
  if(!Number.isSafeInteger(amount))return null;
  if(!Number.isSafeInteger(assetsTotal)||!Number.isSafeInteger(debtTotal)){
    return <><small>공유한 시점의 순자산</small><b>{won(amount)}</b></>;
  }
  return <span className="friend-chat-asset-totals">
    <span><small>{own?'내 순자산':'순자산'}</small><b>{won(amount)}</b></span>
    <span><small>자산 합계</small><b>{won(assetsTotal)}</b></span>
    <span><small>갚을 돈 합계</small><b>{won(debtTotal)}</b></span>
  </span>;
}

function messageAuthor(message,person) {
  if (message.own) return null;
  return person?.room ?? message.sender ?? message.senderName ?? message;
}

function Message({message, person, state, first, last}) {
  const sender=person?.name||message.senderName||(Number.isSafeInteger(message.sender)?'친구 '+message.sender:'친구');
  const reaction=message.kind==='reaction'&&Object.hasOwn(reactions,message.content)?reactions[message.content]:null;
  const card=shareTarget(message.kind,message.content,state);
  return <article className={'friend-chat-message'+(message.own?' own':'')} data-group-start={first||undefined}>
    {first&&!message.own&&<strong className="friend-chat-byline">{sender}</strong>}
    <div className="friend-chat-message-line">
      {reaction?<p className="friend-chat-bubble friend-chat-reaction"><Icon name={reaction.icon} /><b>{reaction.name}</b></p>
        :card?<button type="button" className="friend-chat-card" data-act="tab" data-tab={card.path}><Icon name={card.icon} />
          <span className="friend-chat-card-copy"><strong>{card.title}</strong>
            {message.kind==='assets'&&<ShareAmounts {...message}/>}</span></button>
        :<p className="friend-chat-bubble">{message.kind==='text'?message.content:'공유한 항목을 확인할 수 없어.'}</p>}
      {last&&Number.isSafeInteger(message.sentAt)&&<time className="friend-chat-time" dateTime={new Date(message.sentAt).toISOString()}>{chatTime.format(message.sentAt)}</time>}
    </div>
  </article>;
}

// Read scroll geometry before React commits the older messages above the viewport.
class Transcript extends Component {
  log=createRef();
  componentDidMount() { this.log.current.scrollTop=this.log.current.scrollHeight; }
  getSnapshotBeforeUpdate() {
    const log=this.log.current;
    return {height:log.scrollHeight,top:log.scrollTop,atEnd:log.scrollHeight-log.scrollTop-log.clientHeight<80};
  }
  componentDidUpdate(previous,unused,before) {
    const log=this.log.current, {update}=this.props;
    if (update!==previous.update&&update.older) log.scrollTop=before.top+log.scrollHeight-before.height;
    else if (before.atEnd||(update!==previous.update&&(update.sent||update.reset))) log.scrollTop=log.scrollHeight;
  }
  render() {
    const {rows,person,state,hasEarlier}=this.props;
    const authors=rows.map(message=>messageAuthor(message,person));
    return <div className="friend-chat-log" role="log" aria-label={(person?.name??'친구')+' 채팅 메시지'} aria-live="polite" tabIndex={0} ref={this.log}>
      {hasEarlier&&<button className="friend-chat-older ui-control ui-compact" data-act="chat-earlier">이전 메시지</button>}
      {rows.length?rows.map((message,index)=><Message key={message.id??index} message={message} state={state} person={person}
        first={authors[index]!==authors[index-1]} last={authors[index]!==authors[index+1]}/>)
        :!person&&<p className="friend-chat-empty">{groupFallback()}</p>}
    </div>;
  }
}
function ChatThread({person, chat, invite, state, update}) {
  const rows=person?threadRows(person.room):chat.messages;
  const muted=isChatMuted(person?.room??'chat');
  return <>
    <header className="view-heading friend-chat-thread-heading"><div className="detail-title friend-chat-thread-title">
      <button type="button" className="detail-back" aria-label="채팅 목록으로" data-act="tab" data-tab="league"><Icon name="down" /></button>
      {!chat.joining&&<ChatAvatar avatar={person?.avatar} />}
      <div className="friend-chat-thread-name"><h1>{chat.joining?'채팅방 초대':person?.name||'친구방'}</h1>
        {!chat.joining&&(person?<PresenceLight messages={rows}/>
          :<small data-chat-members="">{Number.isInteger(chat.participants)?chat.participants+'명':''}</small>)}</div>
    </div>{!chat.joining&&<div className="view-toolbar-actions">
      {!person&&<FriendAction action="chat-invite" label="초대하기" icon="friend-invite"/>}
      <button type="button" className="view-toolbar-button" data-act="chat-toggle-alerts" aria-label="이 채팅방 알림"
        aria-pressed={!muted} title={muted?'이 채팅방 알림 켜기':'이 채팅방 알림 끄기'}>
        <Icon name={muted?'chat-bell-muted':'chat-bell'}/>
      </button>
    </div>}</header>
    <p className="friend-chat-notice" role="status">{person?'':chat.notice}</p>
    {chat.joining?<section className="friend-chat-entry"><p>참여하면 같은 방의 친구들과 메시지를 나눌 수 있어.</p>
      <button className="btn primary ui-control ui-primary full" data-act="chat-join" data-value={invite}>채팅방 참여</button></section>:<>
      <Transcript rows={rows} person={person} state={state} update={update} hasEarlier={!person&&chat.hasEarlier} />
      {person&&<Reactions room={person.room} />}
      <form id="friend-chat-compose" className="friend-chat-form"><label className="friend-chat-access" htmlFor="friend-chat-input">메시지</label>
        <textarea id="friend-chat-input" name="message" rows={1} maxLength={600} required placeholder="메시지 입력" enterKeyHint="send" defaultValue={chat.draft} />
        <button className="btn primary ui-control ui-primary" type="submit">전송</button>
      </form></>}
  </>;
}
function FriendChat({state,view,invite,chance,ownershipError}) {
  const update=useSyncExternalStore(subscribeChat,chatUpdate,chatUpdate);
  const person=testFriend(view), chat=readChat(view,invite);
  const lobby=!person&&view!=='chat'&&!chat.joining;
  return <div className={'community-page friend-chat friends-club'+(lobby?' friend-lobby':'')} data-joining={String(chat.joining)} data-thread={person?.room||''}>
    {lobby?<ChatList state={state} chat={chat} chance={chance} ownershipError={ownershipError}/>:<ChatThread key={view} state={state} chat={chat} person={person} invite={invite} update={update} />}
  </div>;
}

export function FriendsPage({state,view='',invite='',openOwnershipDialog}) {
  const ownership=useCompanyOwnership(state,!view||view==='ownership');
  return view==='ownership'
    ? <CompanyOwnershipPage state={state} ownership={ownership} openDialog={openOwnershipDialog}/>
    : <FriendChat state={state} view={view} invite={invite} chance={ownership.chance} ownershipError={ownership.error}/>;
}

export function InviteBody() {
  const room=getRoomSession();
  if(room?.mode!=='multiplayer')return <>
    <p className="sheet-intro">친구와 함께할 방을 만들면 초대 링크를 보낼 수 있어.</p>
    <button type="button" className="btn primary ui-control ui-primary full" data-act="change-room">친구 방 만들러 가기</button>
  </>;
  return <><p className="sheet-intro">친구에게 링크를 보내면 같은 게임 방에 참가할 수 있어.</p>
    <label className="friend-chat-invite-url">초대 링크<input type="url" id="chat-invite-url" value={roomInviteUrl(room.code)} readOnly /></label>
    <button className="btn primary ui-control ui-primary full" data-act="chat-copy">초대 링크 복사</button></>;
}
export function ShareBody({modal}) {
  const {target, pending, assetTotals, recipient, error}=modal;
  return <><div className="friend-chat-card"><Icon name={target.icon} />
    <span className="friend-chat-card-copy"><strong>{target.title}</strong>{assetTotals&&<ShareAmounts {...assetTotals} own/>}</span></div>
    <label className="friend-chat-recipient">받는 곳 <Select aria-label="받는 곳" id="chat-share-recipient" disabled={pending} defaultValue={recipient||''}>
      <option value="">친구 채팅방</option>{testFriends.map(p=><option key={p.room} value={p.room}>{p.name}</option>)}</Select></label>
    {error&&<p className="friend-chat-notice" role="status">{error}</p>}
    <button className="btn primary ui-control ui-primary full" data-act="chat-send-share" disabled={pending}>{pending?'전송 중':'채팅으로 보내기'}</button></>;
}
