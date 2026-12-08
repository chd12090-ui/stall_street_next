import {newspaperUpdates} from './exchange-events.mjs';
import {firstGameDay,marketClock,shortDayLabel,usesKst} from './clock-calendar.mjs';
import {visibleStories,printedTick} from './world.mjs';
import {calendar,tapeCivilDay} from './tape.mjs';
import {pressContext} from './press-context.mjs';
import {newsCategories,newsCategory} from './news-category.mjs';

const filters={lean:'전체',topic:'all'};
const koreanEdition=story=>story.ko??story;
export const headline=story=>koreanEdition(story).title;
export const summary=story=>koreanEdition(story).lead;
export const newsTime=(story,state)=>calendar(0,printedTick(story),state);
const newsDay=story=>tapeCivilDay(0,printedTick(story));
export {shortDayLabel as newsDayLabel};
export const newsDate=(story,state)=>shortDayLabel(newsDay(story),firstGameDay(state));
export function publicationLabel(story,minute,openingDay){
  const tick=printedTick(story),day=tapeCivilDay(0,tick);
  const elapsed=minute-Math.round(tick*5);
  if(tapeCivilDay(0,minute/5)!==day||elapsed<0)return shortDayLabel(day,openingDay);
  if(!elapsed)return '방금 전';
  return (elapsed<60?elapsed+'분':Math.floor(elapsed/60)+'시간')+' 전';
}
function shelfGroups(state){
  const days=new Map();
  for(const story of visibleStories(state)){
    if(filters.lean!=='전체'&&filters.lean!==story.outletInfo.lean)continue;
    if(filters.topic!=='all'&&filters.topic!==newsCategory(story))continue;
    const day=newsDay(story);
    if(!days.has(day))days.set(day,[]);
    days.get(day).push(story);
  }
  return days;
}
const emptyMessage=()=>filters.lean==='전체'&&filters.topic==='all'?'아직 진열된 신문이 없어.':'선택한 조건에 맞는 기사가 없어.';
const publicationTick=state=>{const {day,cursor}=marketClock(state);return day*288+cursor;};
export function publicationMinute(state,tick=publicationTick(state)){
  const minute=state.wallMinute;
  const withinSlot=usesKst(state)&&Math.floor(minute/5)===state.cursor?minute%5:0;
  return tick*5+withinSlot;
}
export function refreshKiosk(screen,state){
  if(!screen.querySelector('.nr-stacks'))return false;
  newspaperUpdates.publish(state);
  return true;
}
export function articleBody(article){
  const body=koreanEdition(article).body.slice(),visibleText=body.join(' ');
  const added=(pressContext[article.event.id]?.ko||[]).filter(([cue])=>!cue.test(visibleText)).map(([,sentence])=>sentence);
  if(added.length)body.splice(1,0,added.join(' '));
  return body;
}
export function newsAction(name,el){
  if(name==='news-lean'&&['전체','보수','진보','해외'].includes(el.dataset.value)){filters.lean=el.dataset.value;return true;}
  return false;
}
export function newsChange(el){
  if(el.id!=='edition-topic'||(el.value!=='all'&&!Object.hasOwn(newsCategories,el.value)))return false;
  filters.topic=el.value;
  return true;
}

export {filters as newspaperFilters, shelfGroups, emptyMessage, publicationTick};
