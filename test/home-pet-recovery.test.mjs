import test from 'node:test';
import assert from 'node:assert/strict';
import {afterHomePat,homePatReaction,validHomePetRecovery} from '../src/game/home-pet-recovery.mjs';
import {initial,loadable,upgrade} from '../src/game/market.mjs';
import {startLive,syncLiveClock} from '../src/game/live-clock.mjs';

function pats(state,count,now=Date.now()){
  for(let i=0;i<count;i++)state=afterHomePat(state,now)??state;
  return state;
}

test('every hundredth home pat earns one point, up to five, including after a save and reload',()=>{
  let state=pats(initial(),99);
  assert.equal(state.mental,75);
  assert.equal(state.petRecovery.pats,99);
  assert.ok(loadable(state));
  state=upgrade(JSON.parse(JSON.stringify(state)));
  const restored=pats(state,1);
  assert.equal(restored.mental,76);
  assert.equal(state.mental,75);
  const capped=pats(restored,900);
  assert.equal(capped.mental,80);
  assert.deepEqual(capped.petRecovery,{day:state.day,pats:0,points:5});
  const nextPat=capped.homeReactionPatAt+20;
  const extra=afterHomePat(capped,nextPat);
  assert.equal(extra.mental,capped.mental);
  assert.deepEqual(extra.petRecovery,capped.petRecovery);
  assert.equal(extra.homeReactionPats,capped.homeReactionPats+1);
  assert.deepEqual(afterHomePat({...capped,playerAvatar:3},nextPat),{...extra,playerAvatar:3});
  assert.equal(pats(initial(),1).petRecovery.pats,1);
});

test('all coats share uninterrupted 15-pat and 50-pat streaks across saves and days',()=>{
  const beforeMidnight=Date.UTC(2026,10,18,14,59,59);
  let state=startLive(null,beforeMidnight);
  const seen=[];
  for(let i=1;i<=165;i++){
    if(i===8)state={...state,playerAvatar:3};
    if(i===50)state={...state,playerAvatar:0};
    if(i===49||i===87){
      assert.ok(loadable(state));
      state=upgrade(JSON.parse(JSON.stringify(state)));
      if(i===49)assert.ok(syncLiveClock(state,beforeMidnight+2000).rolled);
    }
    const now=i<49?beforeMidnight+(i-49)*40:beforeMidnight+2000+(i-49)*40;
    const next=afterHomePat(state,now),reaction=homePatReaction(state,next);
    if(reaction)seen.push([i,reaction]);
    state=next;
  }
  assert.deepEqual(seen,[
    [15,'tail'],[30,'tail'],[45,'tail'],[50,'visit'],[60,'tail'],[75,'tail'],[90,'tail'],
    [100,'visit'],[105,'tail'],[120,'tail'],[135,'tail'],[150,'visit'],[165,'tail'],
  ]);
  for(const avatar of [1,2,3]){
    const saved={...initial(),playerAvatar:avatar,cheesePats:14};
    const next=afterHomePat(saved);
    assert.ok(validHomePetRecovery(saved));
    assert.equal(homePatReaction(saved,next),null);
    assert.equal(next.homeReactionPats,1);
    assert.equal(next.cheesePats,undefined);
  }
  for(const value of [-1,150,1.5,null]){
    assert.equal(validHomePetRecovery({...state,homeReactionPats:value}),false);
    assert.equal(validHomePetRecovery({...initial(),cheesePats:value}),false);
  }
});

test('ten seconds without petting expire the animation streak while recovery keeps accumulating',()=>{
  const now=Date.UTC(2026,11,5);
  for(const [count,expected] of [[14,'tail'],[49,'visit']]){
    const saved=upgrade(JSON.parse(JSON.stringify(pats(initial(),count,now))));
    const active=afterHomePat(saved,now+9_999);
    assert.equal(active.homeReactionPats,count+1);
    assert.equal(homePatReaction(saved,active),expected);

    const expired=afterHomePat(saved,now+10_000);
    assert.equal(expired.homeReactionPats,1);
    assert.equal(homePatReaction(saved,expired),null);
    assert.equal(expired.petRecovery.pats,count+1);
    assert.equal(expired.mental,75);
  }

  const first=pats(initial(),13,now),second=afterHomePat(first,now+9_999);
  assert.equal(homePatReaction(second,afterHomePat(second,now+19_998)),'tail');
  const before=pats(initial(),99,now),after=afterHomePat(before,now+10_000);
  assert.equal(after.homeReactionPats,1);
  assert.equal(after.mental,before.mental+1);
  assert.deepEqual(after.petRecovery,{day:before.day,pats:0,points:1});
  assert.ok(loadable(after));

  const untimed={...before,homeReactionPats:14};
  delete untimed.homeReactionPatAt;
  assert.ok(loadable(untimed));
  assert.equal(afterHomePat(untimed,now).homeReactionPats,1);
});

test('game midnight resets the daily allowance and preserves an unfinished 100-pat streak',()=>{
  const before=Date.UTC(2026,10,18,14,59,59); // one second before game midnight in Korea
  const game=startLive(null,before);
  for(const [count,expectedPats] of [[99,0],[600,1]]){
    const saved=pats(structuredClone(game),count);
    const day=saved.day;
    const {rolled}=syncLiveClock(saved,before+2000);
    assert.ok(rolled);
    assert.equal(saved.day,day+1);
    // Allow a new point even when midnight filled the gauge.
    saved.mental=Math.min(saved.mental,99);
    const score=saved.mental;
    const next=afterHomePat(saved);
    const gain=count===99?1:0;
    assert.equal(next.mental,score+gain);
    assert.deepEqual(next.petRecovery,{day:day+1,pats:expectedPats,points:gain});
    assert.ok(loadable(next));
  }
});

test('a full score produces no credit or sound-triggering gain and keeps the remaining daily allowance',()=>{
  const atMax=pats({...initial(),mental:100},100);
  assert.deepEqual(atMax.petRecovery,{day:0,pats:0,points:0});
  assert.equal(atMax.mental,100);
  const lower=pats({...atMax,mental:99},100);
  assert.equal(lower.mental,100);
  assert.equal(lower.petRecovery.points,1);
  assert.equal(afterHomePat({...lower,phase:'closed'}),null);
  assert.equal(loadable({...lower,petRecovery:{day:1,pats:0,points:1}}),false);
});

test('the mental sheet and recovery cues use distinct notes and observe game mute',async t=>{
  const {playGameSound,muteGame}=await import('../src/game/game-audio.mjs');
  const notes=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}};
  class Audio {
    state='running';currentTime=0;destination={};
    createGain(){return {gain:{...param},connect(){}};}
    createOscillator(){
      const oscillator={start(at){notes.push([at,this.type,this.pitch,this.endPitch]);},connect(){},stop(){}};
      oscillator.frequency={
        setValueAtTime(note){oscillator.pitch=note;},
        exponentialRampToValueAtTime(note){oscillator.endPitch=note;},
      };
      return oscillator;
    }
  }
  const previous=globalThis.AudioContext;
  globalThis.AudioContext=Audio;
  t.after(()=>{if(previous)globalThis.AudioContext=previous;else delete globalThis.AudioContext;});
  muteGame(true);
  playGameSound('petRecovery');
  playGameSound('mentalBubbles');
  assert.deepEqual(notes,[]);
  muteGame(false);
  playGameSound('petRecovery');
  const main=notes.filter(([,type])=>type==='triangle');
  assert.deepEqual(main.map(([, ,pitch])=>pitch),[659,880,1175]);
  assert.ok(main[0][0]<main[1][0]&&main[1][0]<main[2][0]);
  notes.length=0;
  playGameSound('mentalBubbles');
  assert.equal(notes.length,12);
  assert.ok(notes.every(([,type,pitch,endPitch])=>type==='sine'&&endPitch>pitch));
  assert.ok(notes[0][0]<notes.at(-1)[0]);
});
