import assert from 'node:assert/strict';
import test from 'node:test';
import {RhythmEngine} from '../src/game/rhythm/engine.js';
import {REVERSE_SPIN_CHART} from '../src/game/rhythm/score.js';

test('manual pause survives pending audio and resumes the next track without paying the previous one twice', async () => {
  globalThis.document=new EventTarget();
  globalThis.window=new EventTarget();
  const receipts=[];
  const engine=new RhythmEngine({loop:true,onRoundEnd:row=>receipts.push(row)});
  try {
    let releaseAudio;
    engine.desk.unlock=()=>new Promise(resolve=>{releaseAudio=resolve;});
    const starting=engine.start();
    engine.pause({keepRound:true});
    releaseAudio(false);
    await starting;
    assert.equal(engine.mode,'paused');

    engine.desk.unlock=async()=>false;
    await engine.resume();
    assert.equal(engine.mode,'countdown');
    engine.finish(false);
    assert.equal(engine.mode,'transition');
    const nextChart=engine.chart;
    engine.pause({keepRound:true});
    assert.equal(engine.mode,'paused');
    await engine.resume();
    assert.equal(engine.mode,'countdown');
    assert.equal(engine.chart,nextChart);
    assert.equal(receipts.length,1);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('Fever spends its remaining time only while the player can work, including across songs', async t => {
  let now = 1_000;
  t.mock.method(performance,'now',()=>now);
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const receipts = [];
  const engine = new RhythmEngine({loop:true,onRoundEnd:receipt=>receipts.push(receipt)});
  engine.desk.unlock = async () => false;
  try {
    await engine.start();
    clearInterval(engine.timer);
    engine.mode = 'playing';
    for (let i=0;i<50;i++) engine.judge({},'perfect',0,'input');
    now += 3_000;
    engine.finish(false);
    clearInterval(engine.timer);
    assert.equal(engine.mode,'transition');
    assert.deepEqual(receipts[0].fever,{spent:true,recharge:0});
    now += 2_000;
    assert.equal(engine.getState().feverTime,7);

    engine.pause({keepRound:true});
    now += 12_000;
    assert.equal(engine.getState().feverTime,7);
    await engine.resume();
    clearInterval(engine.timer);
    assert.equal(engine.mode,'countdown');
    assert.equal(engine.getState().feverTime,7);
    engine.origin = now/1000-engine.readyBeat*engine.spb;
    engine.update();
    assert.equal(engine.mode,'playing');
    now += 1_000;
    assert.equal(engine.getState().feverTime,6);
    const good = engine.judge({},'good',0,'input');
    assert.equal(good.fever,true);
    assert.equal(engine.getState().perfect,51);
    assert.equal(engine.getState().feverCharge,0);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('a late audio output joins the current beat of the recording once, then stays available to the main game', async t => {
  t.mock.method(performance,'now',()=>10_000);
  globalThis.document=new EventTarget();
  globalThis.window=new EventTarget();
  const engine=new RhythmEngine();
  const context=Object.assign(new EventTarget(),{currentTime:0,state:'suspended'});
  const starts=[];
  const buffer={duration:REVERSE_SPIN_CHART.duration};
  engine.desk.context=context;
  engine.desk.master={disconnect:t.mock.fn()};
  engine.desk.unlock=async()=>context.state==='running';
  engine.desk.loadRecording=async()=>buffer;
  engine.desk.playRecording=(sample,at,offset)=>starts.push({sample,at,offset});
  try {
    await engine.start(REVERSE_SPIN_CHART);
    clearInterval(engine.timer);
    engine.origin=performance.now()/1000-3;
    engine.update();
    assert.equal(engine.activeAudio,false);
    const notes=engine.notes;
    const beat=engine.currentBeat();
    context.state='running';
    context.currentTime=7;
    engine.update();
    await new Promise(resolve=>setImmediate(resolve));
    engine.update();
    assert.equal(engine.activeAudio,true);
    assert.equal(engine.notes,notes);
    assert.equal(engine.currentBeat(),beat);
    assert.equal(starts.length,1);
    assert.equal(starts[0].sample,buffer);
    assert.equal(starts[0].offset,3);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
  assert.equal(engine.desk.master.disconnect.mock.callCount(),1);
  assert.equal(context.state,'running');
});
