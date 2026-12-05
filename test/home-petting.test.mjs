import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {initial} from '../src/game/market.mjs';
import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
const {BankPage,DeskPage}=await loadJsx(new URL('../src/ui/finance.jsx',import.meta.url));
const {HomeCharacter}=await loadJsx(new URL('../src/ui/home.jsx',import.meta.url));
const {HomePetScene,HomePetTail}=await loadJsx(new URL('../src/ui/home-pet.jsx',import.meta.url));
const {HomePoseArt,StallIllustration}=await loadJsx(new URL('../src/ui/home-art.jsx',import.meta.url));
const {CharacterPreviewDialog}=await loadJsx(new URL('../src/ui/extras.jsx',import.meta.url));
const {ShopSheet}=await loadJsx(new URL('../src/ui/shop.jsx',import.meta.url));
import {characterPose,characterPoses,homeHandOrigin,petCharacter,petDuration} from '../src/game/player-character.mjs';

const frames=html=>html.match(/<g class="home-cat-frames">(.+?)<\/g>/)?.[1];

test('every coat and pose keep their expression for the tail and use the shared visit sprites',()=>{
  const art=path=>readFileSync(new URL('../public'+path,import.meta.url),'utf8');
  const sprite=art('/art/player/home-pet.svg');
  for(const [,id] of sprite.matchAll(/href="#([^"]+)"/g))assert.ok(sprite.includes('id="'+id+'"'));
  for(const pose of characterPoses){
    const tail=createElement(HomePetTail,{pose,duration:2300});
    const tailArt=renderView(HomePetTail,{pose,duration:2300});
    for(const [,id] of tailArt.matchAll(/home-pet\.svg#([^"]+)"/g))assert.ok(sprite.includes('id="'+id+'"'),id);
    assert.match(tailArt,/#tail-rest.*#tail-in.*#tail-out.*#tail-tuck.*#tail-pistol.*#tail-tip.*#tail-hold/);
    for(const [avatar,coat] of ['','smoke/','calico/','tuxedo/'].entries()){
      const poseArt='/art/player/'+coat+'pose-'+pose.id+'.svg';
      const idle=frames(renderView(HomePoseArt,{pose,avatar}));
      const sceneWithTail=renderView(HomePoseArt,{pose,avatar,tail});
      assert.equal(frames(sceneWithTail),idle);
      assert.equal(sceneWithTail.indexOf('class="home-pet-tail"')>sceneWithTail.indexOf('class="home-cat-frames"'),pose.id==='6');
      assert.ok(art(poseArt).includes('var(--home-idle-tail,1)'));
      for(const phase of ['notice','gather','leave','peek','return','settle','recover']){
        const scene=renderView(HomePetScene,{pose,avatar,phase});
        for(const [,url,id] of scene.matchAll(/href="([^"#]+)#([^"]+)"/g))assert.ok(art(url).includes('id="'+id+'"'),url+'#'+id);
        assert.ok(!scene.includes('#tail-pistol'));
        if(phase==='notice'||phase==='recover')assert.equal(frames(scene),idle);
        if(phase==='leave'||phase==='return'){
          assert.equal((scene.match(/#feet-[a-d]/g)??[]).length,4);
          assert.equal((scene.match(phase==='leave'?/#front-cat/g:/#back-cat/g)??[]).length,1);
        }
        if(phase==='peek'){
          assert.match(scene,/#porcelain/);
          assert.ok(scene.includes(poseArt+(pose.seated?'#phone"':'#dropped-phone"')));
          assert.doesNotMatch(scene,/#cat|#feet-|#fixture/);
        }
      }
    }
  }
});

test('anger sits between weeping and exhaustion in automatic and manual previews',()=>{
  const samples=[[100,'1'],[80,'1'],[79,'2'],[60,'2'],[59,'3'],[40,'3'],[39,'4'],[20,'4'],
    [19,'6'],[10,'6'],[9,'5'],[0,'5']];
  for(const [score,id] of samples)assert.equal(characterPose(score).id,id);
  assert.equal(characterPose(75,'5').label,'방전');
  assert.equal(characterPose(75,'6').label,'분노');
  const choices=renderView(CharacterPreviewDialog,{state:initial(),characterPreview:'6'});
  assert.match(choices,/<h2 id="dialog-title">캐릭터 표정 미리보기<\/h2>/);
  assert.match(choices,/<strong aria-live="polite" aria-atomic="true">분노<\/strong>/);
  assert.match(choices,/role="img" aria-label="떨어진 휴대폰을 향해 등을 세우고 털을 곤두세운 고양이"/);
  assert.match(choices,/data-value="4"[^>]*><span>4번<\/span><b>울컥<\/b>.*?data-value="6"[^>]*><span>5번<\/span><b>분노<\/b>.*?data-value="5"[^>]*><span>6번<\/span><b>방전<\/b>/);
});

test('every home pose has an accessible pet target and places the larger hand in the moving cat layer',()=>{
  for(const pose of characterPoses){
    const home=renderView(HomeCharacter,{pose});
    assert.ok(home.includes('aria-label="고양이 쓰다듬기"'));
    const files=new Map();
    for(const [,url,id] of home.matchAll(/href="\/([^"#]+)#([^"]+)"/g)){
      if(!files.has(url))files.set(url,readFileSync(new URL('../public/'+url,import.meta.url),'utf8'));
      assert.ok(files.get(url).includes('id="'+id+'"'),url+'#'+id);
    }
    assert.ok(home.includes('pose-'+pose.id+'.svg#'+(pose.fixture??'fixture')));
    if(pose.id==='1'||pose.id==='2')assert.doesNotMatch(home,/\.svg#phone"/);
    const path='art/player/pose-'+pose.id+'.svg',art=files.get(path);
    for(const [,id] of art.matchAll(/href="#([^"]+)"/g))assert.ok(art.includes('id="'+id+'"'),path+'#'+id);
    const preview=renderView(CharacterPreviewDialog,{state:initial(),characterPreview:pose.id});
    assert.ok(frames(home));
    assert.equal(frames(preview),frames(home));
    assert.equal((frames(home).match(/<use /g)??[]).length>=3,true);
    assert.equal(frames(home).includes('#home-proud'),pose.id==='1');
    if(pose.id==='2')assert.match(frames(home),/#home-hold.*#home-blink.*#home-watch.*#home-reach.*#home-tap/);
    if(pose.id==='4'){
      assert.match(art,/<g id="home-sob">\s*<use href="#cat"\/>\s*<g[^>]*><use href="#cheek-wipe"\/>/);
      assert.match(art,/<g id="home-dab">[\s\S]*<use href="#cheek-wipe" y="-2"\/>/);
    }
    if(pose.id==='5')assert.match(frames(home),/#home-tense.*#home-tremble-left.*#home-tremble-right/);
    assert.ok(home.includes(`translate(${homeHandOrigin(pose).join(' ')})`));
    assert.match(home,/class="pov-pet-body"[^>]*>.*?class="pov-pet-hand"><use[^>]+petting-hand\.svg#open" width="72" height="47"/);
    assert.match(home,/petting-hand\.svg#contact" width="72" height="47"/);
    assert.doesNotMatch(preview,/pet-cat|petting-hand/);
  }
});

test('all alternate coats use their own complete animation in the home and mental preview',()=>{
  for(const [avatar,coat] of [[1,'smoke'],[2,'calico'],[3,'tuxedo']]){
    const dir='/art/player/'+coat+'/';
    const lobby=renderView(StallIllustration,{interactive:true,avatar});
    assert.ok(lobby.includes(dir+'pose-4.svg#wipe')&&lobby.includes(dir+'pose-1.svg#cat'));
    for(const pose of characterPoses){
      const home=renderView(HomeCharacter,{pose,avatar}),path=dir+'pose-'+pose.id+'.svg';
      const file=readFileSync(new URL('../public'+path,import.meta.url),'utf8');
      const preview=renderView(CharacterPreviewDialog,{state:initial(),characterPreview:pose.id,avatar});
      assert.ok(frames(home) && frames(preview));
      assert.equal(frames(home),frames(preview));
      const tabby=renderView(HomeCharacter,{pose});
      assert.equal(frames(home).replaceAll(dir,'/art/player/'),frames(tabby));
      for(const [,url,part] of home.matchAll(/href="([^"]*pose-\d\.svg)#([^"]+)"/g)){
        assert.equal(url,path);
        assert.ok(file.includes('id="'+part+'"'),path+'#'+part);
      }
      for(const [,part] of file.matchAll(/href="#([^"]+)"/g)){
        assert.ok(file.includes('id="'+part+'"'),path+'#'+part);
      }
      assert.ok(home.includes(path+'#'+(pose.fixture??'fixture')));
      assert.equal(home.includes(path+'#phone'),Boolean(pose.phoneOnSeat));
    }
  }
});

test('each office renders an accessible desk-only pet target and independent employee artwork',()=>{
  for(const [page,id,label] of [[BankPage,'bank','은행 직원'],[DeskPage,'loan-office','대부 창구 실장']]){
    const office=renderView(page,{state:initial()});
    assert.ok(office.includes('aria-label="'+label+' 쓰다듬기"'));
    assert.equal((office.match(/data-act="pet-desk-cat"/g)||[]).length,1);
    assert.doesNotMatch(office,/data-act="pet-cat"/);
    for(const layer of ['room','staff','staff-still','counter']){
      const path='art/pixel/'+id+'-'+layer+'.webp';
      assert.ok(office.includes(path),path);
      assert.equal(readFileSync(new URL('../public/'+path,import.meta.url)).toString('ascii',8,12),'WEBP');
    }
  }
});

test('the black-market vendor has one pet target on the illustrated alley with both motion settings',()=>{
  const shop=renderView(ShopSheet,{sound:false});
  const scene=shop.match(/<header class="shop-scene">.*?<\/header>/)?.[0];
  assert.ok(scene?.includes('class="shop-alley" data-pet-stage=""'));
  assert.equal((scene.match(/data-pet-target=/g)??[]).length,1);
  assert.match(scene,/aria-label="암시장 마눌고양이 쓰다듬기"/);
  assert.match(scene,/prefers-reduced-motion: reduce[^>]+black-market-still.webp/);
  assert.ok(scene.includes('petting-hand.svg#contact')&&scene.includes('black-market-pet.webp'));
  const face=readFileSync(new URL('../public/art/pixel/black-market-pet.webp',import.meta.url));
  assert.equal(face.toString('ascii',8,12),'WEBP');
  assert.doesNotMatch(scene,/구매하기|data-act="pet-cat"/);
  assert.deepEqual([...shop.matchAll(/class="shop-product-name">([^<]+)</g)].map(match=>match[1]),['AI 안경']);
});

test('a tap can restart a single stroke before the prior animation finishes',async()=>{
  const active=new Set(), newScene=new Set();
  let starts=0;
  const sprite={
    classList:{add:c=>{active.add(c);starts++;},remove:c=>active.delete(c)},
  };
  const button={closest:()=>sprite};
  const newButton={closest:()=>({classList:{add:c=>newScene.add(c),remove:c=>newScene.delete(c)}})};
  assert.equal(petCharacter(button,0),true);
  assert.equal(petCharacter(newButton,6),true);
  assert.equal(petCharacter(button,17),false);
  assert.equal(petCharacter(button,18),true);
  assert.equal(petCharacter(button,36),true);
  assert.equal(starts,3);
  assert.equal(active.has('petting'),true);
  assert.equal(newScene.has('petting'),true);
  await new Promise(resolve=>setTimeout(resolve,310));
  assert.equal(active.size,0);
  assert.equal(newScene.size,0);
});

test('rapid taps reuse visible animation tracks and refresh them when reduced motion changes',()=>{
  const classes=new Set(),hand={animationName:'pet-hand-pass',currentTime:0},fingers={animationName:'pet-fingers',currentTime:0};
  const body={animationName:'pet-body-squeeze',currentTime:0},idle={animationName:'character-rest',currentTime:91};
  let tracks=[hand,fingers,body,idle],scans=0,reflows=0;
  const sprite={
    classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},
    getAnimations(options){assert.deepEqual(options,{subtree:true});scans++;return tracks;},
    get offsetWidth(){reflows++;return 0;},
  };
  const button={closest:()=>sprite};
  assert.equal(petCharacter(button,0),true);
  assert.equal(petCharacter(button,18),true);
  for(const track of [hand,fingers,body]){
    assert.ok(track.currentTime>0);
    track.currentTime=100;
  }
  assert.equal(petCharacter(button,36),true);
  assert.equal(hand.currentTime,fingers.currentTime);
  assert.equal(hand.currentTime,body.currentTime);
  assert.equal(idle.currentTime,91);
  assert.equal(scans,1);
  let replayed=false;
  hand.playState='finished';hand.play=()=>{replayed=true;};
  assert.equal(petCharacter(button,54),true);
  assert.equal(replayed,true);
  assert.equal(scans,1);
  assert.equal(reflows,0,'replays should reuse the running tracks');
  hand.playState='idle';tracks=[];
  assert.equal(petCharacter(button,72),true);
  assert.equal(reflows,1);
  assert.equal(scans,2);
  assert.equal(classes.has('petting'),true);
});

test('retapping a seated cat keeps the shared stroke alive through the new release',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const classes=new Set(),track={animationName:'pet-body-squeeze',currentTime:0};
  const sprite={classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},
    getAnimations:()=>[track]};
  const button={closest:()=>sprite};
  assert.ok(petCharacter(button,0));
  t.mock.timers.tick(100);
  assert.ok(classes.has('petting'));
  assert.ok(petCharacter(button,100));
  assert.equal(track.currentTime,petDuration*.29);
  t.mock.timers.tick(petDuration+15);
  assert.ok(classes.has('petting'));
  t.mock.timers.tick(1);
  assert.ok(!classes.has('petting'));
});

test('each accepted tap plays one copy of the clipped recording; mute and overlapping taps work',async t=>{
  const sample=readFileSync(new URL('../public/audio/pat.flac',import.meta.url));
  assert.equal(sample.toString('ascii',0,4),'fLaC');
  const streamInfo=sample.readBigUInt64BE(18);
  const rate=Number(streamInfo>>44n),channels=Number((streamInfo>>41n)&7n)+1;
  const frames=Number(streamInfo&((1n<<36n)-1n));
  assert.equal(channels,1);
  assert.ok(Math.abs(frames/rate-.22)<.001);
  let requests=0,decodes=0;
  const starts=[],activeVoices=new Set();
  t.mock.method(globalThis,'fetch',async url=>{
    assert.ok(url.href.endsWith('/audio/pat.flac'));
    requests++;
    return new Response(sample);
  });
  const {playGameSound,muteGame}=await import('../src/game/game-audio.mjs');
  class Audio {
    state='suspended'; currentTime=0; destination={};
    createGain(){return {gain:{setTargetAtTime(){}},connect(){}};}
    async resume(){this.state='running';}
    async decodeAudioData(data){decodes++;assert.equal(data.byteLength,sample.byteLength);return {};}
    createBufferSource(){
      return {
        connect(){},
        start(time){starts.push(time);activeVoices.add(this);},
        stop(){assert.ok(activeVoices.has(this));},
        disconnect(){activeVoices.delete(this);},
      };
    }
  }
  const prior=globalThis.AudioContext;
  globalThis.AudioContext=Audio;
  t.after(()=>{if(prior)globalThis.AudioContext=prior;else delete globalThis.AudioContext;});
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  muteGame(true);
  playGameSound('pet');await settle();assert.equal(requests,0);
  muteGame(false);
  playGameSound('pet');await settle();assert.equal(starts.length,1);
  playGameSound('pet');await settle();assert.equal(starts.length,2);
  assert.equal(requests,1);assert.equal(decodes,1);
  for(let i=0;i<14;i++)playGameSound('pet');
  assert.equal(starts.length,16);
  assert.equal(activeVoices.size,8);
  activeVoices.values().next().value.onended();
  assert.equal(activeVoices.size,7);
  muteGame(true);
  assert.equal(activeVoices.size,0);
  playGameSound('pet');await settle();
  assert.equal(starts.length,16);
});
