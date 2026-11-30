import assert from 'node:assert/strict';
import test from 'node:test';
import {trackGameAlerts} from '../src/game/game-alerts.mjs';
import {headline,publicationTick} from '../src/game/newsroom.mjs';
import {printedTick,visibleStories} from '../src/game/world.mjs';

const before={resetId:'first',clockMode:'kst',day:14,cursor:145,fills:[],expired:[],history:[]};
const printed={...before,cursor:146};
const fill={name:'달밤물류',qty:2};
const expiry={name:'장터마트',qty:-1};

test('news alerts use the printed edition and do not repeat on ordinary clock updates',()=>{
  const latest=visibleStories(printed)[0];
  assert.equal(printedTick(latest),publicationTick(printed));
  const update=trackGameAlerts(before);
  assert.equal(update(before),null);
  assert.equal(update({...printed,fills:[fill]},{marketAlerts:false}).message,'새 소식 · '+headline(latest));
  assert.equal(update({...printed,cursor:147,fills:[fill]}),null);
  assert.equal(update(before),null);
  assert.equal(update({...printed,fills:[fill]}),null);
});

test('order alerts are independent and muted or hidden updates are consumed',()=>{
  const update=trackGameAlerts(before);
  assert.deepEqual(update({...printed,fills:[fill]},{newsAlerts:false}),{message:'달밤물류 매수 체결',filled:true});
  const expired={...printed,fills:[fill],expired:[expiry]};
  assert.deepEqual(update(expired),{message:'장터마트 매도 만료',filled:false});
  const background={...expired,fills:[fill,fill]};
  assert.equal(update(background,{},false),null);
  assert.equal(update(background),null);
  assert.equal(update({...background,resetId:'new'}),null);
});

test('an order settled since the last visible update is counted once across midnight',()=>{
  const update=trackGameAlerts({...before,cursor:287,fills:[fill]});
  const closed={day:before.day,trades:[fill,{name:'한성전력',qty:-2}],expired:[expiry]};
  const next={...before,day:before.day+1,cursor:0,history:[closed]};
  assert.deepEqual(update(next,{newsAlerts:false}),{message:'한성전력 매도 체결 / 장터마트 매도 만료',filled:true});
  assert.equal(update(next,{newsAlerts:false}),null);
});
