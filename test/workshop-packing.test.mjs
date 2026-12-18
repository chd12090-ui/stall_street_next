import assert from 'node:assert/strict';
import test from 'node:test';
import {BEAT_CHARTS,makeScore,waitingFrame} from '../src/game/rhythm/score.js';
import {assemblyPose,packingPose,pressGrade,pressStroke,pressWindow,releaseBeat,STATION,CARTON,PRESS} from '../src/game/rhythm/motion.js';
import {productIndex} from '../src/game/rhythm/parcels.js';

test('goods stay the same from preview to packing and across idle frames',()=>{
  const chart=BEAT_CHARTS[0];
  for (const note of makeScore(chart)){
    const index=productIndex(note);
    assert.ok(Number.isInteger(index) && index>=0 && index<8);
    note.status='perfect';
    assert.equal(productIndex(note),index);
  }
  const productAt=(beat,target)=>productIndex(waitingFrame(beat).notes.find(n=>n.beat===target));
  assert.equal(productAt(.1,3),productAt(2,3));
});

test('each throw starts at the paw and catches the parcel at any song speed',()=>{
  for (const chart of BEAT_CHARTS){
    const note={beat:4,status:'pending'};
    const release=releaseBeat(note);
    const pose=beat=>assemblyPose(note,beat,chart,144,Infinity,-4);
    assert.equal(pose(release-.01).part,null);
    assert.equal(pose(release).part.x,STATION.handX-4);
    assert.equal(pose(release).part.y,STATION.handY);
    assert.equal(pose(4).part.x,STATION.x);
    assert.ok(Math.abs(pose(4).part.y-STATION.catchY)<.001);
    for(const offset of [-.85,0,.85]){
      const t=offset*pressWindow(chart);
      note.status=pressGrade(t,chart);
      assert.equal(note.status,offset===0?'perfect':'good');
      note.judgedBeat=4+t*chart.bpm/60;
      const result=pose(note.judgedBeat+(PRESS.drop+.001)*chart.bpm/60);
      assert.ok(result.joined);
      assert.equal(result.part.x,result.socket.x);
      assert.equal(result.part.y+CARTON.pivotY,STATION.beltTop);
    }
  }
});

test('mice and missed beats do not turn into labeled parcels',()=>{
  const chart=BEAT_CHARTS[0];
  for (const status of ['pending','skipped','miss','pass']){
    const reject=assemblyPose({beat:2,defective:true,status},2,chart);
    assert.equal(reject.part,null);
    assert.equal(reject.joined,false);
    const missed=assemblyPose({beat:2,status},2.2,chart);
    assert.equal(missed.joined,false);
  }
});

test('the flaps close before tape, barcode and scan, with no packing in flight',()=>{
  const open=packingPose(-Infinity);
  assert.deepEqual([open.fold,open.tape,open.label,open.scan],[0,0,0,0]);
  const folds=new Set();
  const inProgress={tape:false,label:false,scan:false};
  for (let ms=0;ms<=310;ms++) {
    const p=packingPose(ms/1000);
    folds.add(p.fold);
    if(p.tape>0)assert.equal(p.fold,3);
    if(p.tape>0 && p.tape<1)assert.equal(pressStroke(ms/1000),1);
    if(p.label>0)assert.equal(p.tape,1);
    if(p.scan>0)assert.equal(p.label,1);
    for(const key of Object.keys(inProgress))if(p[key]>0 && p[key]<1)inProgress[key]=true;
  }
  assert.deepEqual([...folds],[0,1,2,3]);
  assert.ok(Object.values(inProgress).every(Boolean));
  assert.deepEqual(packingPose(.31),{fold:3,tape:1,label:1,scan:1,feed:1});
  assert.equal(pressStroke(.31),0);
  assert.deepEqual(packingPose(Infinity),packingPose(.31));
});

test('back-to-back catches keep separate carton and scanner phases',()=>{
  const chart=BEAT_CHARTS.find(c=>c.id==='factory');
  const first={beat:3,status:'perfect'}, next={beat:3.25,status:'perfect'};
  const beat=first.beat+.23*chart.bpm/60;
  const a=assemblyPose(first,beat,chart,144,next.beat);
  const b=assemblyPose(next,beat,chart);
  assert.ok(a.socket.x>b.socket.x);
  assert.ok(packingPose(a.contactAge).scan>0);
  assert.equal(packingPose(b.contactAge).label,0);
});
