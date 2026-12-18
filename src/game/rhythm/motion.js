export const INPUT_GRACE = .035;
export const REAR_PREVIEW_SECONDS = 2;
export const THROW_LEAD_BEATS = .75;
export const FIELD_WIDTH = 144;
const GRAVITY = 480; // Stage pixels per second squared.

export const STATION = {x:FIELD_WIDTH/2,lowerTop:72,beltTop:90,handX:99,handY:56,catchY:53};
const parcelScale = .75;
export const CARTON = {
  scale:parcelScale,
  width:28*parcelScale,
  height:24*parcelScale,
  pivotY:12*parcelScale,
  flapRise:8*parcelScale,
  releaseTilt:-.27,
  releaseScale:.78
};
export const PRESS = {padHalf:10,seatHalf:7,centerTolerance:7,hold:.25,drop:.036};
export const CAT_AWAKE_COMBO = 21;

const foldedAt = PRESS.drop+.024;
const sealedAt = foldedAt+.028;
const printingAt = sealedAt+.068;
const labeledAt = printingAt+.055;
const progress = (age,from,to) => Math.min(1,Math.max(0,(age-from)/(to-from)));

// The head stays down while folding and taping. The label and scanner finish
// on the carton's clock as it rolls away and the head returns.
export function packingPose(age) {
  return {
    fold:Math.floor(3*progress(age,PRESS.drop,foldedAt)),
    tape:progress(age,foldedAt,sealedAt),
    label:progress(age,printingAt,labeledAt),
    scan:progress(age,labeledAt,labeledAt+.08),
    feed:progress(age,printingAt+.025,printingAt+.115)
  };
}

export function pressCatPose(combo, impactAge, still=false) {
  const awake = combo >= CAT_AWAKE_COMBO;
  const startled = awake && impactAge >= 0 && impactAge < .155;
  const lift = startled && !still ? Math.round(3 * Math.sin(Math.PI * impactAge / .155)) : 0;
  return {awake,startled,lift};
}

const beltSpeed = chart => chart.belt * chart.bpm / 60;

export function conveyorTravel(seconds,previousSpeed,chart) {
  const speed = beltSpeed(chart);
  const ramp = .65;
  const blend = Math.max(0,Math.min(ramp,seconds));
  return seconds*speed+(previousSpeed-speed)*blend*(1-blend/(2*ramp));
}

export function pressWindow(chart) {
  return (PRESS.padHalf+PRESS.seatHalf)/beltSpeed(chart);
}

export function pressGrade(seconds,chart) {
  const distance = Math.abs(seconds) * beltSpeed(chart);
  if (distance <= PRESS.centerTolerance) return 'perfect';
  return distance <= PRESS.padHalf+PRESS.seatHalf ? 'good' : 'miss';
}

export function pressStroke(seconds) {
  if (seconds<0) return 0;
  // Start fast from the input and brake just before contact.
  if (seconds<PRESS.drop) return 1-(1-seconds/PRESS.drop)**3;
  const retract = progress(seconds,sealedAt,sealedAt+.058);
  return (1-retract)**2;
}

export function assemblyHeight(seconds,perfect) {
  if (seconds<0) return 1;
  const squeeze = Math.max(0,Math.min(1,.68+seconds/.060,(.081-seconds)/.046));
  const rebound = Math.max(0,Math.min((seconds-.068)/.035,(.158-seconds)/.055));
  return 1-squeeze*(perfect ? .14 : .10)+rebound*(perfect ? .048 : .032);
}

export function releaseBeat(note) {
  return note.beat - THROW_LEAD_BEATS;
}

export function railProgress(note,beat,bpm,visibleFrom=-Infinity) {
  const start = note.beat - REAR_PREVIEW_SECONDS * bpm / 60;
  const end = releaseBeat(note);
  if (note.status!=='pending' || start<visibleFrom || beat<start || beat>=end) return null;
  return (beat-start)/(end-start);
}

function airborne(t,duration,offsetX) {
  const vx = (STATION.x - STATION.handX - offsetX) / duration;
  const vy = (STATION.catchY - STATION.handY) / duration - GRAVITY * duration / 2;
  return {
    x:STATION.handX + offsetX + vx * t,
    y:STATION.handY + vy * t + GRAVITY * t * t / 2,
    scale:CARTON.releaseScale + (1-CARTON.releaseScale)*Math.min(1,t/duration),
    tilt:CARTON.releaseTilt * Math.max(0,1 - t / duration)
  };
}

export function assemblyPose(note,beat,chart,right=FIELD_WIDTH,nextBeat=Infinity,offsetX=0) {
  const age = beat - note.beat;
  const spb = 60 / chart.bpm;
  const t = age * spb;
  const success = note.status === 'perfect' || note.status === 'good';
  const press = note.judgedBeat ?? note.beat;
  const contactAge = success ? (beat - press) * spb : -Infinity;
  const pressing = contactAge >= 0 && !note.defective;
  const joined = pressing && contactAge >= PRESS.drop;
  const speed = beltSpeed(chart);
  const offset = note.pressOffset ?? (press-note.beat)*spb;
  const hitX = note.status==='perfect' ? STATION.x : STATION.x + offset*speed;
  let centerX = STATION.x + age*chart.belt;
  if (pressing) {
    // Let the next item reach the printer during closely spaced attacks.
    const gap = (nextBeat-note.beat)*spb;
    const hold = Math.min(PRESS.hold,Math.max(.048,gap-(CARTON.width+3)/speed));
    centerX = hitX + Math.max(0,contactAge-hold)*speed;
  }
  const socket = {x:centerX,y:STATION.beltTop-CARTON.pivotY};
  const release = releaseBeat(note);
  const sinceRelease = (beat-release)*spb;
  const flight = THROW_LEAD_BEATS * spb;
  let part = null;
  let trail = null;
  let discarded = false;

  if (joined) {
    part = {...socket,tilt:0};
  } else if (pressing) {
    // Close the box at the actual hit, including early and late catches.
    const caught = airborne(flight+offset,flight,offsetX);
    const travel = pressStroke(contactAge);
    part = {x:caught.x+(socket.x-caught.x)*travel,
      y:caught.y+(socket.y-caught.y)*travel,tilt:caught.tilt*(1-travel)};
  } else if (!note.defective && beat >= release) {
    const loose = airborne(sinceRelease,flight,offsetX);
    if (loose.y-CARTON.pivotY-CARTON.flapRise < STATION.beltTop &&
        (t<0 || socket.x<right+CARTON.width/2)) {
      part = loose;
      discarded = t > pressWindow(chart)+INPUT_GRACE;
      if (sinceRelease < .14) trail = airborne(Math.max(0,sinceRelease - .027),flight,offsetX);
    }
  }
  return {age,socket,part,trail,pressing,joined,discarded,contactAge,hitX,sinceRelease};
}
