import assert from 'node:assert/strict';
import test from 'node:test';
import {atlasRouteSuffix,atlasView,openAtlasRoute,handleAtlas} from '../src/game/atlas.mjs';
import {countries} from '../src/game/atlas-data.mjs';
import {candidates,setElectedPolicy} from '../src/game/election-policy.mjs';
import {initial} from '../src/game/market.mjs';

import {loadJsx,renderView} from '../test-support/render-jsx.mjs';
const {AtlasPage}=await loadJsx(new URL('../src/ui/atlas.jsx',import.meta.url));
const atlasPage=state=>renderView(AtlasPage,{state});
const governmentCard=state=>atlasPage(state).match(/<article class="atlas-leadership".*?<\/article>/s)[0];

test('international map keeps disabled countries visible and rejects links to their details',()=>{
  const state=initial();
  for(const route of ['lumen','germar~mora','francen~germar','ruska','haeon']){
    openAtlasRoute(route);
    assert.equal(atlasRouteSuffix(),'',route);
    assert.doesNotMatch(atlasPage(state),/<atlas-popover/);
  }
  openAtlasRoute('arden~mora');
  assert.equal(atlasRouteSuffix(),'/arden~mora');
  openAtlasRoute('mora~lumen');
  assert.equal(atlasRouteSuffix(),'/mora');
  const map=atlasPage(state);
  for(const id of Object.keys(countries)){
    const shape=map.match(new RegExp('<path class="atlas-shape [^>]*data-value="'+id+'"[^>]*>'))?.[0];
    assert.ok(shape,id);
    if(['mora','arden'].includes(id))assert.match(shape,/data-act="atlas-country"/);
    else{
      assert.match(shape,/aria-disabled="true"/);
      assert.doesNotMatch(shape,/data-act=/);
    }
  }
  assert.equal(handleAtlas('atlas-country',{dataset:{value:'azania'}},state),false);
  assert.equal(handleAtlas('atlas-edge',{dataset:{value:'mora~lumen'}},state),false);
  handleAtlas('atlas-region',{dataset:{value:'africa'}},state);
  assert.equal(atlasView.country,'mora');
  openAtlasRoute('arden');
  assert.match(governmentCard(state),/엘리엇 콜 대통령/);
});

test('the elected government changes party name, color and portrait together',t=>{
  t.after(()=>setElectedPolicy([]));
  const state=initial();
  openAtlasRoute('mora');
  for(const winner of Object.values(candidates)){
    setElectedPolicy({candidate:winner.id,effectiveAt:1});
    const card=governmentCard(state);
    assert.ok(card.includes(winner.name+' 대통령'));
    assert.ok(card.includes(winner.party));
    assert.ok(card.includes('data-party-side="'+winner.id+'"'));
    assert.ok(card.includes('src="/art/pixel/election-'+winner.id+'.webp"'));
  }
  setElectedPolicy([]);
  assert.match(governmentCard(state),/data-party-side="vacant".*대통령 공석/);
  assert.doesNotMatch(governmentCard(state),/leader-mora\.webp|조현덕|윤준오|시민미래당|자유경제당/);
});


test('search aliases, legend, country tabs and bilateral sheets keep their navigable controls',()=>{
  const state=initial(),act=(name,value)=>handleAtlas('atlas-'+name,{dataset:{value}},state);
  openAtlasRoute('mora');
  act('search');
  const search=atlasPage(state);
  assert.match(search,/data-search="[^"]*동아시아연합 East Asian Union"/);
  assert.equal((search.match(/class="atlas-find-result"/g)||[]).length,Object.keys(countries).length);
  assert.equal((search.match(/class="atlas-find-result" disabled=""/g)||[]).length,Object.keys(countries).length-2);
  act('legend');
  assert.match(atlasPage(state),/data-act="atlas-layer" data-value="all" aria-pressed="true"/);
  act('country','mora');
  act('section','stocks');
  assert.match(atlasPage(state),/class="atlas-instruments"><button data-act="symbol"/);
  act('section','relations');
  assert.match(atlasPage(state),/class="atlas-pair " disabled="" data-value="haeon"/);
  assert.equal(act('relation','haeon'),false);
  assert.equal(act('relation','arden'),true);
  const pair=atlasPage(state);
  assert.match(pair,/data-key="pair:mora~arden"/);
  assert.match(pair,/class="atlas-pair-back" data-act="atlas-back"/);
  assert.match(pair,/class="atlas-exposure"/);
  act('back');
  assert.match(atlasPage(state),/data-key="country:mora:relations"/);
});
