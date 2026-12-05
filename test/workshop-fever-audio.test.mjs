import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {feverSample,gameAudioContext,muteGame,playWorkshopUpgradeAudio,stopWorkshopUpgradeAudio,workshopMuteKey} from '../src/game/game-audio.mjs';

test('equipment upgrade cues preserve the Fever attack, blend the tail, and respect room exit and mute',async t=>{
  const bytes=await readFile(new URL('../public/rhythm/fever.mp3',import.meta.url));
  const fetch=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url.pathname,'/rhythm/fever.mp3');
    return new Response(bytes);
  });
  const decoded=Promise.withResolvers();
  const voices=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}};
  function node(kind){
    return {kind,frequency:param,connect(target){this.output=target;},disconnect(){},
      start(at){this.startAt=at;voices.push(this);},stop(at){this.stopsAt=at??0;}};
  }
  class Audio {
    state='running';currentTime=0;sampleRate=24000;
    createGain(){return {gain:{...param},connect(target){this.output=target;}};}
    createOscillator(){return node('tone');}
    createBuffer(channels,frames){return {getChannelData:()=>new Float32Array(frames)};}
    createBiquadFilter(){return {frequency:param,Q:{},connect(){}};}
    decodeAudioData(buffer){
      assert.deepEqual(new Uint8Array(buffer),new Uint8Array(bytes));
      return decoded.promise;
    }
    createBufferSource(){
      return node('sample');
    }
  }
  const storage=new Map();
  for(const [key,value] of Object.entries({AudioContext:Audio,localStorage:{getItem:name=>storage.get(name)}})){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }

  const pending=playWorkshopUpgradeAudio('recharge');
  stopWorkshopUpgradeAudio();
  const sampleRate=8000;
  const signal=new Float32Array(sampleRate*5).fill(.16);
  const initialLevel=signal[0];
  const sample={duration:5,sampleRate,length:signal.length,numberOfChannels:1,getChannelData:()=>signal};
  decoded.resolve(sample);
  await pending;
  assert.equal(voices.length,0);

  storage.set(workshopMuteKey,'1');
  await playWorkshopUpgradeAudio('recharge');
  assert.equal(voices.length,0);
  storage.delete(workshopMuteKey);
  await playWorkshopUpgradeAudio('recharge');
  assert.equal(voices.length,1);
  assert.equal(voices[0].buffer,await feverSample(gameAudioContext()));
  assert.equal(voices[0].output.gain.value,.85);
  assert.equal(voices[0].output.output.gain.value,.58);
  assert.equal(signal[Math.round(.12*sampleRate)],initialLevel);
  assert.notEqual(signal[Math.round(.44*sampleRate)],initialLevel);
  assert.equal(signal[Math.round(1.7*sampleRate)],0);
  assert.equal(fetch.mock.callCount(),1);

  await playWorkshopUpgradeAudio('guard');
  assert.equal(voices[0].stopsAt,0);
  const press=voices.slice(1);
  const clicks=press.filter(v=>v.kind==='sample');
  assert.equal(clicks.length,3);
  assert.ok(clicks[0].startAt<clicks[1].startAt&&clicks[1].startAt<clicks[2].startAt);
  assert.ok(press.some(v=>v.kind==='tone'&&v.stopsAt>clicks[2].startAt+.2),'the final strike rings');
  assert.equal(fetch.mock.callCount(),1);

  stopWorkshopUpgradeAudio();
  assert.ok(press.every(v=>v.stopsAt===0));
  const count=voices.length;
  storage.set(workshopMuteKey,'1');
  await playWorkshopUpgradeAudio('guard');
  storage.delete(workshopMuteKey);
  muteGame(true);
  await playWorkshopUpgradeAudio('recharge');
  await playWorkshopUpgradeAudio('guard');
  assert.equal(voices.length,count);
});
