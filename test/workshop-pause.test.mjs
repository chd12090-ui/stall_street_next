import assert from 'node:assert/strict';
import test from 'node:test';
import {RhythmEngine} from '../src/game/rhythm/engine.js';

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
