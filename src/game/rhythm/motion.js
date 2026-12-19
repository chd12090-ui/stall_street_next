export const INPUT_GRACE = .035;
export const REAR_PREVIEW_SECONDS = 2;
export const THROW_LEAD_BEATS = .75;
export const FIELD_WIDTH = 144;
const GRAVITY = 480; // Stage pixels per second squared.

export const STATION = {x:FIELD_WIDTH/2,lowerTop:72,beltTop:90,handX:108,handY:49,catchY:53};
export const SEAT_FIT = {mountX:17,mountY:3,pivotX:17,pivotY:5,padInset:4,releaseTilt:-.24};
export const PRESS = {padHalf:10,seatHalf:7,centerTolerance:7,hold:.25,drop:.036,raisedY:40};
export const CAT_AWAKE_COMBO = 21;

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
  const retract = Math.max(0,Math.min(1,(seconds-.054)/.054));
  return (1-retract)**2;
}

export function pressPadY(reach,surface) {
  return PRESS.raisedY + (surface-PRESS.raisedY)*reach;
}

export function assemblyHeight(seconds,perfect) {
  if (seconds<0) return 1;
  const squeeze = Math.max(0,Math.min(1,.68+seconds/.060,(.081-seconds)/.046));
  const rebound = Math.max(0,Math.min((seconds-.068)/.035,(.158-seconds)/.055));
  return 1-squeeze*(perfect ? .25 : .18)+rebound*(perfect ? .048 : .032);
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

function airborne(t,duration) {
  const vx = (STATION.x - STATION.handX) / duration;
  const vy = (STATION.catchY - STATION.handY) / duration - GRAVITY * duration / 2;
  return {
    x:STATION.handX + vx * t,
    y:STATION.handY + vy * t + GRAVITY * t * t / 2,
    tilt:SEAT_FIT.releaseTilt * Math.max(0,1 - t / duration)
  };
}

export function assemblyPose(note,beat,chart,right=FIELD_WIDTH,nextBeat=Infinity) {
  const age = beat - note.beat;
  const spb = 60 / chart.bpm;
  const t = age * spb;
  const fit = SEAT_FIT;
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
    // Let the next body reach the fixed press during closely spaced attacks.
    const gap = (nextBeat-note.beat)*spb;
    const hold = Math.min(PRESS.hold,Math.max(.048,gap-24/speed));
    centerX = hitX + Math.max(0,contactAge-hold)*speed;
  }
  const baseX = centerX-fit.mountX;
  const baseY = STATION.lowerTop;
  const socket = {x:baseX + fit.mountX,y:baseY + fit.mountY};
  const release = releaseBeat(note);
  const flight = THROW_LEAD_BEATS * spb;
  let part = null;
  let trail = null;
  let discarded = false;

  if (joined) {
    part = {...socket,tilt:0};
  } else if (pressing) {
    // The pad takes over only after it reaches the cover's top surface.
    const caught = airborne(flight+offset,flight);
    const pad = pressPadY(pressStroke(contactAge),socket.y-fit.padInset);
    const y = Math.max(caught.y,pad+fit.padInset);
    const travel = (y-caught.y)/(socket.y-caught.y);
    part = {x:caught.x+(socket.x-caught.x)*travel,y,tilt:caught.tilt*(1-travel)};
  } else if (!note.defective && beat >= release) {
    const flightTime = (beat - release) * spb;
    const loose = airborne(flightTime,flight);
    if (loose.y-fit.pivotY < STATION.beltTop && (t<0 || socket.x<right+fit.pivotX)) {
      part = loose;
      discarded = t > pressWindow(chart)+INPUT_GRACE;
      if (flightTime < .14) trail = airborne(Math.max(0,flightTime - .027),flight);
    }
  }
  return {age,baseX,baseY,socket,part,trail,pressing,joined,discarded,contactAge,hitX};
}
