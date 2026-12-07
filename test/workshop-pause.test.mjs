import assert from 'node:assert/strict';
import test from 'node:test';
import {RhythmEngine} from '../src/game/rhythm/engine.js';
import {BEAT_CHARTS, nextChart, REVERSE_SPIN_CHART} from '../src/game/rhythm/score.js';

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

test('settling a paused session releases both recordings and disconnects its audio sources', async t => {
  globalThis.document=new EventTarget();
  globalThis.window=new EventTarget();
  const context=Object.assign(new EventTarget(),{currentTime:0,state:'running'});
  const current=BEAT_CHARTS[4],next=BEAT_CHARTS[5];
  const clips=new Map([current,next].map(chart=>[chart.recording,{duration:chart.duration}]));
  const engine=new RhythmEngine({loop:true});
  engine.desk.context=context;
  engine.desk.master={disconnect(){}};
  engine.desk.unlock=async()=>true;
  engine.desk.loadRecording=t.mock.fn(async url=>clips.get(url));
  try {
    await engine.start(current);
    clearInterval(engine.timer);
    assert.equal(engine.recording,clips.get(current.recording));
    assert.equal(engine.following.buffer,clips.get(next.recording));
    const source={stop:t.mock.fn(),disconnect:t.mock.fn()},gain={disconnect:t.mock.fn()};
    engine.desk.trackSource(source,gain);
    engine.pause({keepRound:true});
    assert.equal(source.stop.mock.callCount(),1);
    assert.equal(source.disconnect.mock.callCount(),1);
    assert.equal(gain.disconnect.mock.callCount(),1);
    assert.equal(source.onended,null);
    assert.equal(engine.recording,clips.get(current.recording));
    assert.equal(engine.following.buffer,clips.get(next.recording));
    await engine.resume();
    clearInterval(engine.timer);
    assert.equal(engine.recording,clips.get(current.recording));
    assert.equal(engine.desk.loadRecording.mock.calls.filter(call=>call.arguments[0]===current.recording).length,1);
    engine.pause({keepRound:true});
    engine.finish();
    assert.equal(engine.mode,'result');
    assert.equal(engine.recording,null);
    assert.equal(engine.following,null);
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});

test('all seven tracks have three stick counts and a continuous handoff into the next beat', async t => {
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  const context = Object.assign(new EventTarget(),{currentTime:0,state:'running'});
  t.mock.method(performance,'now',()=>context.currentTime*1000);
  const engine = new RhythmEngine({loop:true});
  const clips = new Map(BEAT_CHARTS.filter(chart=>chart.recording)
    .map(chart=>[chart.recording,{duration:chart.duration+.03}]));
  const counts=[],beats=[],recordings=[];
  engine.desk.context = context;
  engine.desk.master = {disconnect(){}};
  engine.openAudio = async chart=>({audible:true,buffer:clips.get(chart.recording)});
  engine.desk.loadRecording = async url=>clips.get(url);
  engine.desk.count = (at,value)=>counts.push({at,value});
  engine.desk.tick = (at,voices)=>{if(voices.length)beats.push(at);};
  engine.desk.cue = ()=>{};
  engine.desk.playRecording = (clip,at,offset,length)=>recordings.push({clip,at,offset,length});
  engine.runClock = ()=>engine.update();
  const advanceTo = time=>{
    while(context.currentTime<time){
      context.currentTime=Math.min(time,context.currentTime+.02);
      engine.update();
    }
  };
  try {
    for (const chart of BEAT_CHARTS) {
      counts.length = beats.length = recordings.length = 0;
      await engine.start(chart);
      const start = engine.origin+engine.countStartBeat*engine.spb;
      const end = engine.origin+chart.duration;
      advanceTo(start+.01);
      assert.deepEqual(counts.map(cue=>cue.value),[3,2,1],chart.id);
      for(const {at,value} of counts)assert.ok(Math.abs(at-(start-value))<.001,chart.id);
      advanceTo(end+.01);
      assert.equal(engine.mode,'transition',chart.id);
      const next = nextChart(chart),nextOrigin = engine.origin;
      advanceTo(nextOrigin+.01);
      assert.equal(engine.chart,next);
      assert.equal(engine.mode,'playing');
      const handoff = [end,...beats.filter(at=>at>=end&&at<nextOrigin).sort((a,b)=>a-b),nextOrigin];
      const longestGap = Math.max(...handoff.slice(1).map((at,i)=>at-handoff[i]));
      assert.ok(longestGap<=.52,`${chart.id} → ${next.id}: ${longestGap}s gap`);
      for (const current of [chart,next].filter(item=>item.recording)) {
        const clip = clips.get(current.recording);
        const [play] = recordings.filter(row=>row.clip===clip);
        assert.ok(play,current.id);
        assert.equal(play.offset,0,current.id);
        assert.equal(play.length,current.duration,current.id);
      }
    }
  } finally {
    engine.destroy();
    delete globalThis.document;
    delete globalThis.window;
  }
});
