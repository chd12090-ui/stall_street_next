const patsPerPoint=100, pointsPerDay=5;
const patsPerTail=15, patsPerVisit=50;
const reactionCycle=150; // Both milestones coincide on the 150th pat.
const reactionIdleMs=10_000;
const reactionPats=state=>state.homeReactionPats===undefined?state.cheesePats:state.homeReactionPats;

export function validHomePetRecovery(state){
  const count=reactionPats(state),lastPat=state.homeReactionPatAt;
  if(count!==undefined&&(!Number.isInteger(count)||count<0||count>=reactionCycle))return false;
  if(lastPat!==undefined&&(!Number.isSafeInteger(lastPat)||lastPat<0))return false;
  const progress=state.petRecovery;
  return progress===undefined||!!progress&&Number.isSafeInteger(progress.day)&&progress.day<=state.day
    &&Number.isInteger(progress.pats)&&progress.pats>=0&&progress.pats<patsPerPoint
    &&Number.isInteger(progress.points)&&progress.points>=0&&progress.points<=pointsPerDay;
}

export function homePatReaction(previous,next){
  const count=reactionPats(next);
  if(count===undefined||count===reactionPats(previous))return null;
  if(count%patsPerVisit===0)return 'visit';
  return count%patsPerTail===0?'tail':null;
}

export function afterHomePat(state,now=Date.now()){
  if(state.phase!=='open')return null;
  const previous=state.petRecovery;
  const points=previous?.day===state.day?previous.points:0;
  const idle=now-state.homeReactionPatAt;
  // A save without a last-pat time starts a new reaction streak.
  const count=idle>=0&&idle<reactionIdleMs?(reactionPats(state)??0):0;
  const next={...state,homeReactionPats:(count+1)%reactionCycle,homeReactionPatAt:now};
  delete next.cheesePats;
  if(points>=pointsPerDay)return next;
  const pats=((previous?.pats??0)+1)%patsPerPoint;
  const gain=pats===0&&state.mental<100?1:0;
  next.mental=Math.min(100,state.mental+gain);
  next.petRecovery={day:state.day,pats,points:points+gain};
  return next;
}
