import {assemblyHeight, assemblyPose, CAT_AWAKE_COMBO, FIELD_WIDTH as WIDTH, PRESS, pressCatPose, pressGrade, pressPadY, pressStroke, railProgress, REAR_PREVIEW_SECONDS, releaseBeat, SEAT_FIT, STATION, THROW_LEAD_BEATS} from './motion.js';
import {ceramic, loadCeramics} from './ceramics.js';
import {feverRechargeHits, feverSeconds} from './fever.js';
import {workerFaceRects, workerFacesPath} from './worker-faces.js';

const HEIGHT = 116;
const FOOT = 19;
const FRONT_BELT_Y = STATION.beltTop;
const FIXTURE_TOP = FRONT_BELT_Y+4;
const FIXTURE_BOTTOM = FIXTURE_TOP+11;
const PRESS_BEAM_Y = 14;
const feverLampStep = .18;
const beamCat = {x:STATION.x-30,y:PRESS_BEAM_Y};
const workerCat = {x:123,y:60};
const workerFace = {x:workerCat.x-10,y:workerCat.y-16,width:21,height:18};
const workerCoats = [
  {body:'#DBB27E',throwArm:'#DBB27E',pressArm:'#CFA477',paw:'#F1D4A2'},
  {body:'#8A98A0',throwArm:'#8A98A0',pressArm:'#5B6D7D',paw:'#BABCAD'},
  {body:'#EBDAC2',throwArm:'#AD7855',pressArm:'#57515D',paw:'#EBDAC2'},
  {body:'#424A50',chest:'#EEE5D0',throwArm:'#424A50',pressArm:'#30383E',paw:'#EEE5D0'},
];
export const workshopCatAreas = {
  beam:{x:beamCat.x-1,y:beamCat.y-15,width:45,height:20,crown:[beamCat.x+8,beamCat.y-10]},
  worker:{x:workerCat.x-11,y:workerCat.y-17,width:25,height:32,crown:[workerCat.x-2,workerCat.y-15]},
};
const frontBelt = {edge:'#ACBDA0',rail:'#7B9783',face:'#648370',clip:'#9CAE96',slot:'#506E5F',lip:'#879C86'};
const rearBelt = {edge:'#849886',rail:'#708679',face:'#617769',clip:'#7B8F80',slot:'#586F62',lip:'#748A78'};
const timerDigits = [
  ['111','101','101','101','111'],
  ['010','110','010','010','111'],
  ['111','001','111','100','111'],
  ['111','001','111','001','111'],
  ['101','101','111','001','001'],
  ['111','100','111','001','111'],
  ['111','100','111','101','111'],
  ['111','001','010','010','010'],
  ['111','101','111','101','111'],
  ['111','101','111','001','111'],
];
const defaultCamera = {width:WIDTH,height:HEIGHT,x:0,y:0};
const pictures = {};
const workerFaces = [];
let backdrop,pressFrame,artReady,feverCatReady;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi,n));
const phase = (n,length) => ((n % length) + length) % length;
function loadPicture(name,url='/rhythm/'+name+'.webp') {
  return new Promise(resolve => {
    const image = new Image();
    pictures[name] = image;
    image.onload = image.onerror = resolve;
    image.src = url;
  });
}
export function loadFeverCatArt() {
  return feverCatReady ??= loadPicture('beam-fever','/rhythm/beam-fever.svg');
}
async function loadWorkerFaces() {
  await loadPicture('worker-faces',workerFacesPath);
  const atlas = pictures['worker-faces'];
  if (!atlas.naturalWidth) return;
  // Cache individual tiles so the pet animation scales each face independently.
  for (const {x,y,width,height} of workerFaceRects) {
    const face = document.createElement('canvas');
    face.width = width;
    face.height = height;
    face.getContext('2d').drawImage(atlas,x,y,width,height,0,0,width,height);
    workerFaces.push(face);
  }
}
export function loadStageArt() {
  return artReady ??= Promise.all([
    loadPicture('workshop'),loadPicture('safety-counter','/rhythm/safety-counter.svg'),
    loadWorkerFaces(),loadFeverCatArt(),loadCeramics(),
  ]);
}
function rect(ctx,x,y,w,h,color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x),Math.round(y),w,h);
}
function blit(ctx,name,x,y,defective=false,rear=false) {
  const image = pictures[name] ?? ceramic(name,defective,rear);
  if (image && (image.naturalWidth ?? image.width)) ctx.drawImage(image,Math.round(x),Math.round(y));
}

export function projectSceneArea(area,view,width,height) {
  const scaleX=width/view.width, scaleY=height/view.height;
  return {left:(view.x+area.x)*scaleX,top:(view.y+area.y)*scaleY,width:area.width*scaleX,height:area.height*scaleY};
}

export function workshopCamera(width,height,fieldBottom=height,hudBottom=0,shortcut) {
  // Frame the original 144-pixel-wide artwork independently of the overlay controls.
  const scale = Math.min(width/WIDTH,height/136,3.2);
  const w = Math.round(width/scale);
  const h = Math.round(height/scale);
  const minY = hudBottom ? Math.ceil(hudBottom*h/height) : -Infinity;
  const beltAnchor = Math.max(72,fieldBottom-84);
  const maxY = Math.round(beltAnchor*h/height)-FIXTURE_TOP;
  const baseY = Math.max(minY,Math.min(Math.round(h*.72)-FIXTURE_TOP,maxY));
  // Leave space between the belt fixture and the controls on very short screens.
  const floorLimit = Math.floor((fieldBottom-8)*h/height)-FIXTURE_BOTTOM;
  const y = baseY + clamp(floorLimit-baseY,0,5);
  const view = {width:w,height:h,x:Math.floor((w-WIDTH)/2),y};
  if (!shortcut) return view;

  // Only the worker moves away from the shortcut. Keep the press and lane centered.
  const face = projectSceneArea(workerFace,view,width,height);
  const clearance = Math.max(shortcut.top-face.top-face.height,face.top-shortcut.bottom);
  const beside = Math.floor((shortcut.left-4)*w/width)-workerFace.x-workerFace.width;
  const overlap = clamp(1-clearance/10,0,1);
  view.workerOffset = Math.round(Math.min(0,beside-view.x)*overlap);
  return view;
}

function stretchCat(ctx,x,y,pressure) {
  if (!pressure) return;
  ctx.translate(x,y);
  ctx.scale(1+.13*pressure,1-.18*pressure);
  ctx.translate(-x,-y);
}

function drawWorkshop(ctx,view) {
  const left = -view.x, top = -view.y;
  const right = left+view.width, bottom = top+view.height;
  rect(ctx,left,top,view.width,view.height,'#AEBCA8');
  if (top<0) {
    rect(ctx,left,top,view.width,Math.max(0,-37-top),'#A7B8A4');
    if (top<-85) {
      rect(ctx,left,top,view.width,-85-top,'#9DB09D');
      rect(ctx,left,-85,view.width,3,'#91A895');
      rect(ctx,left,-82,view.width,2,'#B2C0AC');
      rect(ctx,11,-80,2,43,'#A0B29F');
      rect(ctx,130,-80,3,43,'#A0B29F');
    }
    rect(ctx,left,-37,view.width,3,'#9EAF9C');
    rect(ctx,left,-34,view.width,2,'#B8C5B0');
    rect(ctx,65,-34,2,34,'#9EAE9B');
    rect(ctx,62,-32,8,3,'#A4B3A0');
    if (top<-57) {
      rect(ctx,108,-55,23,10,'#9CAC9B');
      rect(ctx,109,-55,21,2,'#B1C0AD');
      for (let x=111;x<129;x+=4) rect(ctx,x,-51,2,4,'#93A592');
    }
  }
  const room = pictures.workshop;
  if (room?.complete && room.naturalWidth) {
    ctx.drawImage(room,0,0);
    if (left<0) ctx.drawImage(room,2,0,1,HEIGHT,left,0,-left,HEIGHT);
    if (right>WIDTH) ctx.drawImage(room,WIDTH-1,0,1,HEIGHT,WIDTH,0,right-WIDTH,HEIGHT);
  }
  // Keep the wall sign above the press in the visible part of the wall.
  blit(ctx,'safety-counter',STATION.x-17,Math.max(-31,top+2));
  if (bottom>HEIGHT) {
    rect(ctx,left,HEIGHT,view.width,bottom-HEIGHT,'#BEC6AD');
    for (let y=HEIGHT;y<bottom;y+=3) {
      const depth = y-116;
      rect(ctx,4-Math.floor(depth*.28),y,6+Math.floor(depth*.07),3,'#94A48C');
      rect(ctx,122+Math.floor(depth*.52),y,11+Math.floor(depth*.11),3,'#94A48C');
    }
    for (const y of [133,163,204,256]) {
      if (y>=bottom) break;
      rect(ctx,left,y,view.width,2,'#B3BEA5');
    }
  }
}

function workshopBackdrop(view) {
  const room = pictures.workshop;
  const ready = Boolean(room?.complete && room.naturalWidth);
  if (backdrop?.view === view && backdrop.ready === ready) return backdrop.canvas;
  const canvas = backdrop?.canvas ?? document.createElement('canvas');
  canvas.width = view.width;
  canvas.height = view.height;
  const ctx = canvas.getContext('2d',{alpha:false});
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1,0,0,1,view.x,view.y);
  drawWorkshop(ctx,view);
  backdrop = {canvas,view,ready};
  return canvas;
}

function drawBody(ctx,x,y,defective,rear=false) {
  blit(ctx,'cistern',x+14,y-16,defective,rear);
  blit(ctx,'lower',x,y,defective,rear);
}

function drawBelt(ctx,left,right,top,travel,scale,colors) {
  const width = right-left;
  const depth = Math.round(14*scale);
  const edge = Math.round(5*scale);
  const lip = Math.round(12*scale);
  const pitch = Math.round(29*scale);
  const offset = phase(travel-left,pitch);
  rect(ctx,left,top,width,depth,colors.lip);
  rect(ctx,left,top,width,1,colors.edge);
  rect(ctx,left,top+1,width,edge-1,colors.rail);
  rect(ctx,left,top+edge,width,lip-edge,colors.face);
  for (let x=left+offset-pitch;x<right;x+=pitch) {
    rect(ctx,x,top+Math.round(2*scale),Math.round(5*scale),1,colors.clip);
    const slotX = x+Math.round(9*scale);
    const slotY = top+Math.round(8*scale);
    rect(ctx,slotX,slotY,Math.round(5*scale),Math.round(3*scale),colors.slot);
    rect(ctx,slotX,slotY,Math.round(4*scale),1,colors.clip);
  }
}

function drawRearBelt(ctx,notes,beat,lineBeat,bpm,left,right,visibleFrom) {
  const top = 53;
  const scale = .5;
  const span = right-left+34*scale;
  const speed = span/(REAR_PREVIEW_SECONDS*bpm/60-THROW_LEAD_BEATS);
  for (let x=left+8;x<right;x+=26) rect(ctx,x,top+7,3,6,rearBelt.rail);
  drawBelt(ctx,left,right,top,-lineBeat*speed,scale,rearBelt);
  const first = Math.max(0,firstNoteAt(notes,beat+THROW_LEAD_BEATS)-1);
  for (let i=first;i<notes.length;i++) {
    const note = notes[i];
    if(note.beat-REAR_PREVIEW_SECONDS*bpm/60>beat)break;
    const progress = railProgress(note,beat,bpm,visibleFrom);
    if (progress===null) continue;
    const x = right-2-progress*span;
    ctx.save();
    ctx.translate(Math.round(x),top-Math.round(FOOT*scale));
    ctx.scale(scale,scale);
    drawBody(ctx,0,0,note.defective,true);
    ctx.restore();
  }
}

function drawWorker(ctx,beat,lineBeat,notes,pressReach,pressure,offsetX,avatar) {
  let nextBeat = Infinity, lastBeat = -Infinity;
  for (const note of notes) {
    if (note.defective) continue;
    const release = releaseBeat(note);
    if (release > beat) {
      nextBeat = release;
      break;
    }
    lastBeat = release;
  }
  const coat = workerCoats[avatar]??workerCoats[0];
  const face = workerFaces[avatar]??workerFaces[0];
  const since = beat - lastBeat;
  const until = nextBeat - beat;
  const follow = clamp(1-since/.27,0,1);
  const windup = until < .44 ? 1-until/.44 : 0;
  const bob = Math.round(phase(lineBeat,1)<.16 ? 1 : 0);
  const lean = Math.round(-follow*4 + windup*2);
  const cx = workerCat.x + offsetX + lean;
  const cy = workerCat.y + bob;
  ctx.save();
  stretchCat(ctx,cx,75,pressure);
  // Work shirt and bib share the three large value planes of the original cat sprites.
  rect(ctx,cx-6,cy,15,16,coat.body);
  rect(ctx,cx-8,cy+5,19,11,coat.body);
  if(coat.chest)rect(ctx,cx-1,cy,6,6,coat.chest);
  rect(ctx,cx-6,cy+2,3,9,'#688472');
  rect(ctx,cx+5,cy+2,3,9,'#688472');
  rect(ctx,cx-7,cy+7,16,12,'#65816F');
  rect(ctx,cx+3,cy+10,5,4,'#829680');
  if (face) ctx.drawImage(face,Math.round(cx-face.width/2),cy-16);
  // A folded work cap leaves the original ears and face visible.
  rect(ctx,cx-7,cy-14,12,2,'#859887');
  rect(ctx,cx-6,cy-16,9,3,'#9DAE98');
  rect(ctx,cx-10,cy-13,13,2,'#6D8574');

  // The last few frames of the windup drive the palm to the same anchor used by the flight.
  let pawX = 114+offsetX+windup*5, pawY = 66+windup*2;
  const release = until < .14 ? 1-until/.14 : follow;
  pawX=Math.round(pawX+(STATION.handX-pawX)*release);
  pawY=Math.round(pawY+(STATION.handY+2-pawY)*release);
  // Two broad steps make a bent arm with a clean release silhouette.
  rect(ctx,cx-10,cy+3,6,6,'#748E79');
  const shoulderX = cx-5;
  const elbowX = Math.round((pawX+cx-7)/2);
  const elbowY = Math.min(pawY+2,cy+5);
  rect(ctx,Math.min(shoulderX,elbowX),elbowY,Math.abs(shoulderX-elbowX),Math.max(5,cy+5-elbowY),coat.throwArm);
  rect(ctx,Math.min(elbowX,pawX),Math.min(pawY,cy+4),Math.abs(elbowX-pawX)+3,5,coat.paw);
  ctx.restore();
  // Front of the handoff counter hides the staff member's lower body.
  rect(ctx,107+offsetX,75,37-offsetX,3,'#CBC5A3');
  rect(ctx,110+offsetX,78,34-offsetX,8,'#698273');

  // The other paw controls the switch on the counter, even during a throw.
  const buttonX = 136+offsetX;
  const capY = 70 + Math.round(pressReach*2);
  rect(ctx,buttonX-6,73,12,2,'#4D6759');
  rect(ctx,buttonX-4,capY,8,73-capY,'#B94337');
  rect(ctx,buttonX-3,capY,6,1,'#EE8A6F');

  const elbow = cx+10;
  const pressX = Math.round(elbow+(buttonX-elbow)*pressReach);
  const pressY = Math.round(cy+1+(capY-4-cy-1)*pressReach);
  ctx.save();
  stretchCat(ctx,cx,75,pressure);
  rect(ctx,cx+6,cy+6,5,6,'#748E79');
  rect(ctx,elbow-1,pressY+2,3,cy+12-pressY,coat.pressArm);
  rect(ctx,Math.min(elbow,pressX)-1,pressY+1,Math.abs(pressX-elbow)+3,3,coat.body);
  rect(ctx,pressX-2,pressY,5,4,coat.paw);
  ctx.restore();
}

function drawPart(ctx,p) {
  const image = ceramic('rim');
  if (!image) return;
  ctx.save();
  ctx.translate(Math.round(p.x),Math.round(p.y));
  if (p.tilt) ctx.rotate(p.tilt);
  ctx.drawImage(image,-SEAT_FIT.pivotX,-SEAT_FIT.pivotY);
  ctx.restore();
}

function compressedY(pose,y,height) {
  const floor = pose.baseY + FOOT;
  return floor + (y-floor)*height;
}

function drawBase(ctx,pose,scale,left,right,defective=false) {
  const x = pose.baseX, y = pose.baseY;
  if (x+34<left || x>right) return;
  rect(ctx,x+4,FRONT_BELT_Y,25,2,'#556F60');
  if (scale !== 1) {
    ctx.save();
    ctx.translate(0,y+FOOT);
    ctx.scale(1,scale);
    ctx.translate(0,-y-FOOT);
  }
  drawBody(ctx,x,y,defective);
  if (pose.joined) drawPart(ctx,pose.part);
  if (scale !== 1) ctx.restore();
}
function drawJoin(ctx,note,pose,age,scale,still,activeFever) {
  const fever = note.fever;
  if (fever && !activeFever) return;
  const perfect = note.status === 'perfect';
  const hot = fever ? '#F26451' : perfect ? '#73CFFC' : '#FFD89F';
  const white = fever ? '#FFE3CC' : perfect ? '#EDFAFF' : '#FFFFEF';
  const lamps = perfect ? 9 : 4;
  const touchLeft = Math.max(STATION.x-PRESS.padHalf,pose.hitX-PRESS.seatHalf);
  const touchRight = Math.min(STATION.x+PRESS.padHalf,pose.hitX+PRESS.seatHalf);
  const center = perfect ? pose.hitX : (touchLeft+touchRight)/2;
  const width = perfect ? 25 : Math.max(3,Math.round(touchRight-touchLeft));
  const left = center-width/2;
  const y = compressedY(pose,pose.socket.y+1,scale);
  if (age < .060) {
    rect(ctx,left-1,y-1,width+2,perfect ? 4 : 3,hot);
    rect(ctx,left,y,width,perfect ? 2 : 1,white);
    for (let i=0;i<lamps;i++) {
      const x = left + width*(i+.5)/lamps;
      rect(ctx,x-1,y-2-i%2,2,4+i%2,white);
    }
  }
  if (still) return;

  // The perfect strike throws a pair of pixel shockwaves out from the seam.
  if (perfect && age < .21) {
    const radius = 13 + 92*age;
    for (const side of [-1,1]) {
      const x = center + side*radius;
      const yWave = y-3-age*22;
      rect(ctx,x-2,yWave,5,2,hot);
      rect(ctx,x-1,yWave-2,3,1,fever ? '#FFA78A' : '#B9EFFF');
      rect(ctx,x+side*3,yWave-3,2,1,white);
    }
  }
  const sparkCount = fever ? lamps+2 : lamps;
  for (let i=0;i<sparkCount;i++) {
    const lane = (i+.5)/sparkCount;
    const dx = (lane-.5)*(perfect ? 140 : 74);
    const dy = (perfect ? 76 : 53) + i%3*21;
    const x = left + lane*width + dx*age;
    const flyY = y - dy*age + 135*age*age;
    const size = perfect && age < .103 ? 3 : age < .18 ? 2 : 1;
    rect(ctx,x-1,flyY-2,size,size,i%2 ? hot : white);
    if (age<.12) rect(ctx,x-dx*.022,flyY+3,1,2,hot);
    if (perfect && i%4===0 && age<.14) {
      rect(ctx,x-3,flyY-1,7,1,white);
      rect(ctx,x,flyY-4,1,7,white);
    }
  }
}

function drawFixture(ctx,grade,fever) {
  const x = STATION.x;
  rect(ctx,x-11,FIXTURE_TOP,22,FIXTURE_BOTTOM-FIXTURE_TOP,'#496455');
  rect(ctx,x-9,FIXTURE_TOP,18,3,'#78917A');
  rect(ctx,x-13,89,26,4,'#3E584B');
  const contactEdge = fever ? '#D57664' : '#9CAD96';
  rect(ctx,x-13,88,7,3,contactEdge);
  rect(ctx,x+6,88,7,3,contactEdge);
  const lamp = fever ? '#EA765E' : grade==='perfect' ? '#83D6FF' : grade==='good' ? '#E0AD75' : '#9F9270';
  rect(ctx,x-5,97,10,3,lamp);
  rect(ctx,x-3,101,6,1,'#607964');
}

function bakePressFrame() {
  const left = STATION.x-46;
  const right = STATION.x+39;
  const canvas = document.createElement('canvas');
  canvas.width = right-left+13;
  canvas.height = FRONT_BELT_Y-PRESS_BEAM_Y;
  const ctx = canvas.getContext('2d');
  ctx.translate(3-left,-PRESS_BEAM_Y);
  for (const x of [left,right]) {
    rect(ctx,x,15,7,FRONT_BELT_Y-15,'#7A9280');
    rect(ctx,x,15,2,FRONT_BELT_Y-15,'#9EAF99');
    rect(ctx,x+5,17,2,FRONT_BELT_Y-17,'#5E7B6B');
  }
  rect(ctx,left-3,PRESS_BEAM_Y,right-left+13,9,'#587565');
  rect(ctx,left-3,PRESS_BEAM_Y,right-left+13,2,'#8EA48E');
  rect(ctx,left-3,21,right-left+13,2,'#496858');
  // Gussets beneath the beam transfer the load into the side columns.
  rect(ctx,left+4,23,10,4,'#6B8573');
  rect(ctx,left+4,27,7,4,'#6B8573');
  rect(ctx,right-7,23,10,4,'#6B8573');
  rect(ctx,right-4,27,7,4,'#6B8573');
  return canvas;
}

function drawPressFrame(ctx) {
  pressFrame ??= bakePressFrame();
  ctx.drawImage(pressFrame,STATION.x-49,PRESS_BEAM_Y);
}

function drawFeverBattery(ctx,time=0,charge=feverRechargeHits,rechargeHits=feverRechargeHits) {
  const x = STATION.x-44, y = PRESS_BEAM_Y+2;
  const active = time > 0;
  rect(ctx,x,y,25,6,active ? '#71352F' : '#486455');
  rect(ctx,x+25,y+2,2,2,active ? '#BF6754' : '#78917E');
  if (active) {
    const barWidth = 12;
    const filled = Math.min(barWidth,Math.ceil(time/feverSeconds*barWidth));
    rect(ctx,x+2,y+1,barWidth,4,'#4A2D28');
    rect(ctx,x+2,y+1,filled,4,'#E86954');
    rect(ctx,x+2,y+1,filled,1,'#FF9E7F');
    const seconds = String(Math.min(feverSeconds,Math.ceil(time)));
    let left = x+(seconds.length===2 ? 16 : 18);
    for (const digit of seconds) {
      for (const [row,pixels] of timerDigits[Number(digit)].entries()) {
        for (let column=0;column<3;column++) {
          if (pixels[column]==='1') rect(ctx,left+column,y+row+1,1,1,'#FFE2C7');
        }
      }
      left += 4;
    }
    return;
  }
  const segments = 5;
  const capacity = Math.floor(charge/rechargeHits*segments*3);
  for (let i=0;i<segments;i++) {
    const left = x+3+i*4;
    rect(ctx,left,y+2,3,2,'#3E594B');
    const filled = clamp(capacity-i*3,0,3);
    if (filled) rect(ctx,left,y+2,filled,2,'#829A83');
  }
}

function drawPressCat(ctx,combo,impactAge,still,pressure,offsetX,fever) {
  const {awake,startled,lift} = pressCatPose(combo,impactAge,still);
  const fur = '#AEB3BC';
  const shade = '#848C96';
  const cream = '#EFE4D0';
  const ink = '#504D53';
  const pink = '#C08579';
  ctx.save();
  ctx.translate(beamCat.x+offsetX,beamCat.y-lift);
  stretchCat(ctx,22,0,pressure);
  if (fever && pictures['beam-fever']?.naturalWidth) {
    blit(ctx,'beam-fever',0,-24);
    ctx.restore();
    return;
  }

  // When alert, the cat pulls its paw up and braces against the beam.
  const tailY = startled ? -8 : awake ? -6 : -2;
  rect(ctx,29,-5,7,5,shade);
  rect(ctx,34,-4,5,4,shade);
  rect(ctx,37,tailY,5,Math.max(3,-tailY-1),shade);
  rect(ctx,40,tailY,3,2,fur);
  rect(ctx,15,awake ? -9 : -8,16,awake ? 8 : 7,fur);
  rect(ctx,11,-6,23,6,fur);
  rect(ctx,15,-2,18,2,cream);
  rect(ctx,22,-8,3,2,shade);
  rect(ctx,28,-7,3,2,shade);
  if (awake) {
    rect(ctx,12,-2,6,2,cream);
    rect(ctx,18,-2,4,2,shade);
  } else rect(ctx,13,-1,5,4,cream);

  rect(ctx,2,awake ? -13 : -11,3,awake ? 7 : 5,fur);
  rect(ctx,4,-9,3,3,fur);
  rect(ctx,12,awake ? -14 : -12,3,awake ? 8 : 6,fur);
  rect(ctx,10,-10,3,4,fur);
  rect(ctx,3,-9,2,2,pink);
  rect(ctx,12,-10,2,3,pink);
  rect(ctx,1,-7,15,5,fur);
  rect(ctx,2,-4,13,4,cream);
  rect(ctx,7,-4,2,1,pink);
  if (startled) {
    rect(ctx,2,-7,5,4,'#FFFAEF');
    rect(ctx,10,-7,5,4,'#FFFAEF');
    rect(ctx,5,-6,2,2,ink);
    rect(ctx,10,-5,2,2,ink);
    rect(ctx,7,-2,3,2,ink);
    rect(ctx,8,-1,1,1,pink);
  } else if (awake) {
    rect(ctx,3,-7,4,3,'#FFFAEF');
    rect(ctx,10,-7,4,3,'#FFFAEF');
    rect(ctx,5,-7,2,3,ink);
    rect(ctx,12,-7,2,3,ink);
    rect(ctx,3,-9,3,1,shade);
    rect(ctx,11,-9,3,1,shade);
    rect(ctx,7,-2,3,1,ink);
  } else {
    rect(ctx,3,-5,4,1,ink);
    rect(ctx,10,-5,4,1,ink);
    rect(ctx,7,-2,3,1,ink);
    rect(ctx,8,-1,2,1,pink);
  }
  ctx.restore();
}

function pressIndicatorGrade(visible,chart,press) {
  if (press.reach>0) return press.contact?.note.status ?? 'miss';
  let nearest = Infinity;
  for (const {note,pose} of visible) {
    if (!note.defective && note.status==='pending') {
      nearest=Math.min(nearest,Math.abs(pose.age*60/chart.bpm));
    }
  }
  return pressGrade(nearest,chart);
}

function drawPress(ctx,{reach,age,contact},grade,still,feverTime=0) {
  const fever = feverTime>0;
  drawFixture(ctx,grade,fever);
  const x = STATION.x;
  const half = PRESS.padHalf;
  const rimTop = STATION.lowerTop+SEAT_FIT.mountY-SEAT_FIT.padInset;
  const surface = contact ? compressedY(contact.pose,rimTop,contact.scale) : rimTop;
  const bottom = Math.round(pressPadY(reach,surface));

  const lit = contact && reach>.75;
  const lightColor = fever ? '#FF9A7D' : grade==='perfect' ? '#AAE8FF' : '#FFE4A4';
  let leftLamp = '#BBCBB0', rightLamp = lit ? lightColor : '#A9956F';
  if (fever) {
    const alternate = Math.floor((feverSeconds-feverTime)/feverLampStep)%2===1;
    leftLamp = still || !alternate ? '#FF7968' : '#893E3A';
    rightLamp = still || alternate ? '#FF7968' : '#893E3A';
  }
  rect(ctx,x-4,28,8,bottom-34,'#496758');
  rect(ctx,x-2,29,4,bottom-35,'#92A68E');
  rect(ctx,x-12,16,24,4,'#8A9F89');
  rect(ctx,x-11,20,22,11,'#3F5D4E');
  rect(ctx,x-8,22,3,2,leftLamp);
  rect(ctx,x+5,22,3,2,rightLamp);
  rect(ctx,x-7,27,14,5,'#6F8B78');
  rect(ctx,x-half+2,bottom-9,2*half-4,3,fever ? '#B05E55' : '#748F7B');
  rect(ctx,x-half,bottom-6,2*half,6,fever ? '#934940' : '#476656');
  rect(ctx,x-half+1,bottom-6,2*half-2,2,fever ? '#D77460' : '#8EA489');
  const restEdge = fever ? '#EC8770' : '#BAC5A5';
  rect(ctx,x-half,bottom-2,2*half,2,lit ? lightColor : restEdge);

  if (!still && lit && age>=PRESS.drop && age<PRESS.drop+.038) {
    rect(ctx,x-half-2,bottom-20,2,9,lightColor);
    rect(ctx,x+half+2,bottom-24,1,11,lightColor);
    if (grade==='perfect') rect(ctx,x-half-5,bottom-16,1,6,fever ? '#F26451' : '#73CFFC');
  }
}

// The repair bay shows the same machinery as the rhythm stage, in its native pixel grid.
export function drawWorkshopPressPreview(canvas,part,elapsed,feverTime=0,still=false) {
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(0,19);
  drawPressFrame(ctx);
  drawFeverBattery(ctx,feverTime);
  const inspectingCat=part==='recharge' && !feverTime;
  drawPressCat(ctx,inspectingCat ? CAT_AWAKE_COMBO : 0,elapsed,still,0,0,feverTime>0);

  const beltLeft=STATION.x-55, beltRight=STATION.x+55;
  ctx.save();
  ctx.beginPath();
  ctx.rect(beltLeft,FRONT_BELT_Y,beltRight-beltLeft,14);
  ctx.clip();
  drawBelt(ctx,beltLeft,beltRight,FRONT_BELT_Y,0,1,frontBelt);
  ctx.restore();

  // Slow the workshop stroke down so the selected mechanical part is easy to inspect.
  const age=part==='guard' ? elapsed/3 : Infinity;
  drawPress(ctx,{reach:pressStroke(age),age},'miss',still,feverTime);
  ctx.restore();
}

function drawTrail(ctx,pose) {
  const {part,trail} = pose;
  if (!trail || Math.abs(trail.x - part.x) < 1) return;
  rect(ctx,trail.x+9,trail.y-4,6,2,'#CEDCC0');
}

// Both the song chart and the idle conveyor provide notes in beat order.
function firstNoteAt(notes,beat){
  let low=0,high=notes.length;
  while(low<high){
    const middle=(low+high)>>>1;
    if(notes[middle].beat<beat)low=middle+1;
    else high=middle;
  }
  return low;
}

function visibleAssemblies(notes,beat,chart,left,right,waiting,still) {
  const visible=[];
  const cullHold = PRESS.hold*chart.bpm*chart.belt/60;
  const oldest = beat-Math.max(0,(right+34+cullHold-STATION.x)/chart.belt);
  const first = Math.max(0,firstNoteAt(notes,oldest)-1);
  for (let i=first;i<notes.length;i++) {
    const note = notes[i];
    const age = beat-note.beat;
    const x = STATION.x+age*chart.belt;
    if (age<-1 && x+34<left) break;
    if (age>=0 && x-34>right+cullHold) continue;
    if (waiting) {
      visible.push({note,pose:{baseX:x-SEAT_FIT.mountX,baseY:STATION.lowerTop},scale:1});
      continue;
    }
    const pose = assemblyPose(note,beat,chart,right,notes[i+1]?.beat);
    const impactAge = pose.contactAge-PRESS.drop;
    const scale = pose.joined && !still ? assemblyHeight(impactAge,note.status==='perfect') : 1;
    visible.push({note,pose,scale,impactAge});
  }
  return visible;
}

export function drawStage(canvas,frame,still=false,view=defaultCamera,pets={},avatar=0) {
  if (canvas.width!==view.width || canvas.height!==view.height) {
    canvas.width=view.width;
    canvas.height=view.height;
  }
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.imageSmoothingEnabled=false;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(workshopBackdrop(view),0,0);
  ctx.setTransform(1,0,0,1,view.x,view.y);
  const left = -view.x, right = left+view.width;
  const {beat,chart,lineBeat=beat,beltTravel=beat*chart.belt,outgoing}=frame;
  const fever = frame.feverTime > 0;
  const waiting = frame.mode==='idle';
  const notes = frame.mode==='countdown' ? frame.notes.filter(n=>n.status==='pending') : frame.notes;
  const visibleNotes = frame.mode==='starting' || frame.mode==='transition' ? [] : notes;
  const visible = visibleAssemblies(visibleNotes,beat,chart,left,right,waiting,still);
  const contact = frame.pressNote && visible.find(entry=>entry.note===frame.pressNote && entry.pose.pressing);
  const pressAge = contact?.pose.contactAge ?? frame.pressAge ?? Infinity;
  const reach = pressStroke(pressAge);
  const press = {age:pressAge,contact,reach:still && !contact ? Number(reach>=.75) : reach};
  let assemblies=visible;
  if (outgoing) {
    // Clear the last bodies using their original chart's motion.
    const endBeat = outgoing.beat+frame.transitionElapsed*outgoing.chart.bpm/60;
    assemblies = visibleAssemblies(outgoing.notes,endBeat,outgoing.chart,left,right,false,still).concat(visible);
  }
  drawRearBelt(ctx,visibleNotes,beat,lineBeat,chart.bpm,left,right,frame.rearPreviewFrom);
  drawPressFrame(ctx);
  drawFeverBattery(ctx,frame.feverTime,frame.feverCharge,frame.rechargeHits);
  drawPressCat(ctx,frame.combo ?? 0,frame.catImpactAge ?? Infinity,still,pets.beam,view.beamOffset ?? 0,fever);
  drawWorker(ctx,beat,lineBeat,waiting ? [] : notes,press.reach,pets.worker,view.workerOffset ?? 0,avatar);
  drawBelt(ctx,left,right,FRONT_BELT_Y,beltTravel,1,frontBelt);
  if (frame.mode==='playing' && lineBeat<.6) {
    rect(ctx,75,13,12,2,phase(beat,1)<.16 ? '#FFF0A9' : '#D7CD97');
  }
  for (const {pose} of assemblies) {
    if (pose.discarded) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left,0,view.width,FRONT_BELT_Y);
      ctx.clip();
      drawPart(ctx,pose.part);
      ctx.restore();
    }
  }
  for (const {note,pose,scale} of assemblies) drawBase(ctx,pose,scale,left,right,note.defective);
  for (const {pose} of assemblies) {
    if (!pose.part || pose.joined || pose.discarded) continue;
    if (!still) drawTrail(ctx,pose);
    drawPart(ctx,pose.part);
  }

  const grade=pressIndicatorGrade(waiting ? [] : visible,chart,press);
  drawPress(ctx,press,grade,still,frame.feverTime);
  for (const {note,pose,scale,impactAge} of assemblies) {
    const duration = note.status==='perfect' ? .25 : .18;
    if (pose.joined && impactAge>=0 && impactAge<duration) drawJoin(ctx,note,pose,impactAge,scale,still,fever);
  }
}
