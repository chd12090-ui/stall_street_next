import {assemblyHeight, assemblyPose, packingPose, CAT_AWAKE_COMBO, FIELD_WIDTH as WIDTH, PRESS, pressCatPose, pressGrade, pressStroke, railProgress, REAR_PREVIEW_SECONDS, releaseBeat, CARTON, STATION, THROW_LEAD_BEATS} from './motion.js';
import {drawProduct,drawCarton,drawBarcode,drawBeltMouse} from './parcels.js';
import {feverRechargeHits, feverSeconds} from './fever.js';
import {paintPackingRoom} from './packing-room.js';

const HEIGHT = 116;
const FRONT_BELT_Y = STATION.beltTop;
const FIXTURE_TOP = FRONT_BELT_Y+4;
const FIXTURE_BOTTOM = FIXTURE_TOP+11;
const PRESS_BEAM_Y = 14;
const LABEL_OUTPUT_Y = 31;
const flapHeights = [4,7,4,0];
const feverLampStep = .18;
const beamCat = {x:STATION.x-30,y:PRESS_BEAM_Y};
const workerCat = {x:123,y:60};
const workerFace = {x:workerCat.x-10,y:workerCat.y-16,width:21,height:18};
const workerCoats = [
  {body:'#1B1A27',shade:'#11111C',ear:'#DE829B',paw:'#DB91A2',lids:[0,0],pupilTrim:0},
  {body:'#808595',shade:'#575C71',ear:'#E6A0AA',paw:'#EFE2CE',lids:[1,1],pupilTrim:1,eye:'#EDE3D9'},
  {body:'#F0D6B4',shade:'#B8765D',ear:'#E09291',paw:'#FCE6CE',lids:[-1,0],pupilTrim:1},
  {body:'#39414D',shade:'#222534',ear:'#E2A3A5',paw:'#F5E5D5',lids:[0,-1],pupilTrim:3,eye:'#E4C99A'},
];
export const workshopCatAreas = {
  beam:{x:beamCat.x-1,y:beamCat.y-15,width:45,height:20,crown:[beamCat.x+8,beamCat.y-10]},
  worker:{x:workerCat.x-11,y:workerCat.y-17,width:25,height:32,crown:[workerCat.x-2,workerCat.y-15]},
};
const frontBelt = {edge:'#BCB1BD',rail:'#8B828F',face:'#5C5566',clip:'#A79EAA',slot:'#393542',lip:'#484353'};
const rearBelt = {edge:'#C4BBC0',rail:'#ABA2A9',face:'#99919C',clip:'#BBB1BA',slot:'#867F8B',lip:'#B4A6A8'};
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
export function loadStageArt() {
  return artReady ??= Promise.all([loadPicture('safety-counter','/rhythm/safety-counter.svg'),loadFeverCatArt()]);
}
function rect(ctx,x,y,w,h,color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x),Math.round(y),w,h);
}
function blit(ctx,name,x,y) {
  const image = pictures[name];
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

function workshopBackdrop(view) {
  const ready = Boolean(pictures['safety-counter']?.naturalWidth);
  if (backdrop?.view === view && backdrop.ready === ready) return backdrop.canvas;
  const canvas = backdrop?.canvas ?? document.createElement('canvas');
  canvas.width = view.width;
  canvas.height = view.height;
  const ctx = canvas.getContext('2d',{alpha:false});
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1,0,0,1,view.x,view.y);
  paintPackingRoom(ctx,view);
  blit(ctx,'safety-counter',STATION.x-17,-34);
  backdrop = {canvas,view,ready};
  return canvas;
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

function drawRearBelt(ctx,notes,beat,lineBeat,bpm,left,right,visibleFrom,still) {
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
    ctx.translate(Math.round(x)+8,top);
    ctx.scale(scale,scale);
    ctx.globalAlpha=note.defective ? .92 : .62;
    if (note.defective) drawBeltMouse(ctx,0,0,(beat-releaseBeat(note))*60/bpm,-1,still);
    else drawProduct(ctx,note,0,0);
    ctx.restore();
  }
}

// Work jacket shared by all coats. Its cuffs follow the two independent paw poses.
function drawUniform(r,palmX,palmY,pushX,pushY) {
  const navy='#313F59', seam='#222C42', fold='#46546A', piping='#F88457';
  r(-9,2,18,14,navy); r(-10,5,2,10,seam); r(7,4,3,11,seam);
  r(-7,3,14,1,fold); r(-6,6,12,1,piping);
  // Raised collar, placket, breast pocket and clipped staff badge.
  r(-4,2,7,2,seam); r(-3,4,5,1,seam); r(-2,5,3,2,seam);
  r(-1,5,1,10,seam); r(0,7,1,8,fold); r(-1,6,1,2,'#A9B6C1');
  r(2,8,4,4,seam); r(2,8,4,1,fold);
  r(-5,4,1,3,seam); r(-4,7,1,2,seam); r(-4,8,1,1,'#C8C5BB');
  r(-5,9,4,5,'#E8E4D7'); r(-5,10,4,1,'#B6CCD1'); r(-3,11,1,2,'#C57D65');
  // Extend the orange piping along the sleeve up to the cuff, stopping above the paw.
  r(-10,3,4,6,navy); r(-10,3,4,1,piping);
  const cuffX=Math.min(-11,palmX-1);
  let edge=-10;
  for(let y=4;y<=palmY+2;y++) {
    const t=Math.min(1,(y-3)/(palmY-3));
    const x=Math.round(-10+(cuffX+10)*t);
    r(x,y,-6-x,1,y>=palmY+2 ? seam : navy);
    if(y<palmY) r(x,y,Math.max(1,edge-x),1,piping);
    edge=x;
  }
  r(palmX-1,palmY-1,4,1,seam);
  r(6,3,pushX-4,6,navy); r(6,3,pushX-5,1,piping);
  r(pushX,4,2,4,piping); r(pushX-2,pushY+1,2,4,seam);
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
  const since = beat - lastBeat;
  const until = nextBeat - beat;
  const follow = clamp(1-since/.27,0,1);
  const windup = clamp(1-until/.44,0,1);
  const release = until < .14 ? 1-until/.14 : follow;
  const bob = phase(lineBeat,1)<.16 ? 1 : 0;
  const cx = workerCat.x + offsetX + Math.round(-follow*2+windup);
  const cy = workerCat.y + bob;
  const buttonX = 136+offsetX, capY = 70 + Math.round(pressReach*2);
  ctx.save();
  stretchCat(ctx,cx,75,pressure);
  ctx.translate(cx,cy);
  const r=(x,y,w,h,c=coat.body)=>rect(ctx,x,y,w,h,c);
  // A curled tail, two close pink ears and the same off-center gaze as the desk cat.
  const flick=phase(lineBeat,2)<.48 ? -1 : 0;
  r(7,7,9,4); r(13,-2+flick,4,11); r(11,-4+flick,5,4);
  r(13,3+flick,4,2,coat.paw); r(10,-3+flick,2,3,coat.paw);
  const palmX=Math.round(-8+(STATION.handX+offsetX+7-cx+8)*release);
  const palmY=Math.round(10+(STATION.handY+10-cy-10)*release);
  const pushX=Math.round(9+(buttonX-cx-9)*pressReach);
  const pushY=Math.round(4+(capY-cy-7)*pressReach);
  drawUniform(r,palmX,palmY,pushX,pushY);
  r(-11,-10,21,12); r(-9,-13,17,16); r(-12,-7,23,7);
  for(const [x,side] of [[-7,1],[1,-1]]) {
    r(x,-15,7,5); r(x+(side>0?1:3),-17,3,2);
    r(x+(side>0?0:5),-18,2,4);
    r(x+2,-14,3,3,coat.ear); r(x+(side>0?1:4),-15,2,3,coat.ear);
  }
  if(avatar===2){r(1,-13,7,6,'#716379');r(-9,-12,5,6,coat.shade);}
  // Each mask keeps its heavy lids while the pupils follow the next carton.
  const cycle=phase(lineBeat,8);
  const blink=!pressure && cycle>7.72 && cycle<7.91;
  const lid=pressure ? -8 : cycle>7.51 ? -5 : -7;
  const eyeColor=coat.eye??'#FDEFE1';
  for (const [index,[x,w]] of [[-12,8],[-3,10]].entries()) {
    if(blink){r(x+1,-4,w-2,1,'#FCEDDF'); continue;}
    const lidY=lid+coat.lids[index];
    r(x+1,lidY-1,w-2,1,avatar===0 ? '#403A4A' : coat.shade);
    r(x,lidY,w,-2-lidY,eyeColor); r(x+1,-2,w-2,1,eyeColor);
    r(x+2,-1,w-4,1,eyeColor);
    const pupilWidth=w-4-coat.pupilTrim;
    const pupil=x+(release>.4?2:1)+Math.floor(coat.pupilTrim/2);
    const bottom=windup>.25 ? -1 : -2;
    r(pupil,lidY,pupilWidth,bottom-lidY-1,'#1B1820');
    r(pupil+Math.min(1,pupilWidth-1),bottom-1,Math.max(1,pupilWidth-2),1,'#1B1820');
  }
  r(7,-3,2,2,coat.paw); r(-12,-2,1,1,coat.paw);
  // One paw follows the box through release. The other taps the tabletop switch.
  r(palmX-2,palmY,5,4); r(palmX-1,palmY+3,2,1,coat.paw);
  r(pushX-1,pushY+1,4,5);
  r(pushX-1,pushY+5,2,1,coat.paw);
  ctx.restore();
  if (until<.32) {
    // Pick up an open carton from behind the counter, then flick it onto the lane.
    const lift=1-until/.32;
    drawPart(ctx,{x:STATION.handX+offsetX+6*(1-lift),y:STATION.handY+17*(1-lift),
      tilt:CARTON.releaseTilt*lift,scale:CARTON.releaseScale*(.68+.32*lift)});
  }
  rect(ctx,107+offsetX,75,37-offsetX,3,'#E4C198');
  rect(ctx,110+offsetX,78,34-offsetX,9,'#957E84');
  rect(ctx,110+offsetX,78,34-offsetX,2,'#715E69');
  rect(ctx,114+offsetX,82,10,3,'#CDAEAC');
  rect(ctx,buttonX-6,73,12,2,'#534757');
  rect(ctx,buttonX-4,capY,8,73-capY,'#B64463');
  rect(ctx,buttonX-3,capY,6,1,'#F58CA4');
}

function drawPart(ctx,p) {
  ctx.save();
  ctx.translate(Math.round(p.x),Math.round(p.y));
  if (p.tilt) ctx.rotate(p.tilt);
  if (p.scale) ctx.scale(p.scale,p.scale);
  drawCarton(ctx,0,0);
  ctx.restore();
}

function cartonTop(scale,fold=3) {
  return FRONT_BELT_Y-(CARTON.height+flapHeights[fold]*CARTON.scale)*scale;
}

function drawPackedCarton(ctx,x,scale,age,fever) {
  const {fold,tape,label,scan}=packingPose(age);
  ctx.save();
  ctx.translate(x,FRONT_BELT_Y);
  ctx.scale(1,scale);
  drawCarton(ctx,0,-CARTON.pivotY,fold,tape);
  ctx.restore();
  if (!label) return;

  // A moving parcel takes its own sticker and scan with it during rapid runs.
  const labelX=Math.round(STATION.x+(x+1-STATION.x)*label);
  const labelY=Math.round(LABEL_OUTPUT_Y+(FRONT_BELT_Y-6*scale-LABEL_OUTPUT_Y)*label);
  drawBarcode(ctx,labelX,labelY);
  if (label<1) {
    const guide=fever ? '#FF8B78' : '#FFEFDB';
    rect(ctx,labelX-7,labelY,2,1,guide); rect(ctx,labelX+6,labelY,2,1,guide);
    rect(ctx,labelX-8,labelY-2,1,5,guide); rect(ctx,labelX+8,labelY-2,1,5,guide);
  }
  if (scan>0 && scan<1) {
    const y=labelY-3+Math.round(6*scan);
    const beam=fever ? '#FF5747' : '#EE4265';
    rect(ctx,labelX-7,y,15,1,beam);
    rect(ctx,labelX-8,y-1,2,3,beam); rect(ctx,labelX+7,y-1,2,3,beam);
    rect(ctx,labelX-6,y-1,13,1,'#FFDFDE');
  }
}

function drawBase(ctx,note,pose,scale,left,right,still) {
  const x=Math.round(pose.socket.x);
  if (x+12<left || x-12>right) return;
  if (note.defective) {
    if (pose.sinceRelease>=0) drawBeltMouse(ctx,x,FRONT_BELT_Y,pose.sinceRelease,1,still);
    return;
  }
  rect(ctx,x-9,FRONT_BELT_Y,18,2,'#655A68');
  if (!pose.joined) {
    drawProduct(ctx,note,x,FRONT_BELT_Y);
    return;
  }
  drawPackedCarton(ctx,x,scale,pose.contactAge,note.fever);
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
  const y = cartonTop(scale,packingPose(pose.contactAge).fold);
  // Leave the opening and the tape visible between the two impact flashes.
  if (age < .045) {
    for (const side of [-1,1]) {
      const edge=center+side*(perfect ? 13 : 11);
      rect(ctx,edge-3,y-1,6,3,hot);
      rect(ctx,edge-2,y,4,1,white);
      rect(ctx,edge,y-2,1,5,white);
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
    const x = left + lane*width + dx*age + (lane<.5 ? -8 : 8);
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
  rect(ctx,x-11,FIXTURE_TOP,22,FIXTURE_BOTTOM-FIXTURE_TOP,'#4E485C');
  rect(ctx,x-9,FIXTURE_TOP,18,3,'#968B9F');
  rect(ctx,x-13,89,26,4,'#423A4E');
  const contactEdge = fever ? '#D57664' : '#D7BDCB';
  rect(ctx,x-13,88,7,3,contactEdge);
  rect(ctx,x+6,88,7,3,contactEdge);
  const lamp = fever ? '#EA765E' : grade==='perfect' ? '#83D6FF' : grade==='good' ? '#E0AD75' : '#DDA1A8';
  rect(ctx,x-1,89,2,3,lamp);
  rect(ctx,x-5,97,10,3,lamp);
  rect(ctx,x-3,101,6,1,'#746A7D');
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
    rect(ctx,x,15,7,FRONT_BELT_Y-15,'#918697');
    rect(ctx,x,15,2,FRONT_BELT_Y-15,'#B7A9B3');
    rect(ctx,x+5,17,2,FRONT_BELT_Y-17,'#766D80');
  }
  rect(ctx,left-3,PRESS_BEAM_Y,right-left+13,9,'#695E75');
  rect(ctx,left-3,PRESS_BEAM_Y,right-left+13,2,'#AFA4B4');
  rect(ctx,left-3,21,right-left+13,2,'#4E445D');
  // Gussets beneath the beam transfer the load into the side columns.
  rect(ctx,left+4,23,10,4,'#86798F');
  rect(ctx,left+4,27,7,4,'#86798F');
  rect(ctx,right-7,23,10,4,'#86798F');
  rect(ctx,right-4,27,7,4,'#86798F');
  return canvas;
}

function drawPressFrame(ctx) {
  pressFrame ??= bakePressFrame();
  ctx.drawImage(pressFrame,STATION.x-49,PRESS_BEAM_Y);
}

function drawFeverBattery(ctx,time=0,charge=feverRechargeHits,rechargeHits=feverRechargeHits) {
  const x = STATION.x-44, y = PRESS_BEAM_Y+2;
  const active = time > 0;
  rect(ctx,x,y,25,6,active ? '#71352F' : '#484155');
  rect(ctx,x+25,y+2,2,2,active ? '#BF6754' : '#A59AA9');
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
    rect(ctx,left,y+2,3,2,'#372F43');
    const filled = clamp(capacity-i*3,0,3);
    if (filled) rect(ctx,left,y+2,filled,2,'#E4B4BF');
  }
}

function drawPressCat(ctx,combo,impactAge,still,pressure,offsetX,fever) {
  const {awake,startled,lift} = pressCatPose(combo,impactAge,still);
  const fur = '#AEB3BC';
  const shade = '#848C96';
  const cream = '#EFE4D0';
  const ink = '#24232E';
  const pink = '#DC879A';
  ctx.save();
  ctx.translate(beamCat.x+offsetX,beamCat.y-lift);
  stretchCat(ctx,22,0,pressure);
  if (fever && pictures['beam-fever']?.naturalWidth) {
    blit(ctx,'beam-fever',0,-24);
    ctx.restore();
    return;
  }

  const r=(x,y,w,h,c=fur)=>rect(ctx,x,y,w,h,c);
  // Tuck the dangling paw back on the beam when the cat wakes up.
  const tailY = startled ? -10 : awake ? -8 : -6;
  r(29,-4,11,4,shade);
  r(39,tailY+1,3,-tailY-2,shade);
  r(36,tailY,5,2);
  r(35,tailY+1,3,2);
  r(36,tailY+2,2,1,pink);
  r(12,-6,22,6);
  r(16,awake ? -9 : -8,14,4);
  r(30,-7,2,3);
  r(21,awake ? -9 : -8,3,2,shade);
  r(27,awake ? -9 : -8,2,3,shade);
  r(15,-2,18,2,cream);
  if (awake) r(17,-2,3,2,shade);
  else {
    r(13,-2,5,4,cream);
    r(14,2,3,1,cream);
  }

  r(4,-10,10,10);
  r(2,-9,14,8);
  r(1,-8,16,6);
  r(0,-6,18,3);
  for (const x of [4,10]) {
    const tip = -14 + (x===4 ? 1 : 0);
    r(x+1,tip,2,5,shade);
    r(x,tip+2,4,4,shade);
    r(x,tip+3,4,3);
    r(x+1,tip+2,2,3,pink);
  }
  r(3,-3,12,2,cream);
  r(5,-4,7,4,cream);
  if (startled) {
    for (const x of [1,9]) {
      r(x+1,-7,5,4,cream);
      r(x,-6,7,2,cream);
      r(x+2,-6,3,3,ink);
    }
  } else if (awake) {
    r(2,-7,5,1,shade);
    r(1,-6,7,2,cream);
    r(2,-4,5,1,cream);
    r(2,-6,2,2,ink);
    r(10,-6,6,1,shade);
    r(9,-5,8,2,cream);
    r(11,-5,2,2,ink);
  } else {
    r(2,-5,5,1,ink);
    r(10,-5,5,1,ink);
  }
  r(7,-3,2,1,pink);
  r(7,-2,3,startled ? 2 : 1,ink);
  if (!awake || startled) r(8,-1,2,1,pink);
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

function drawTapeHead(ctx,contact,reach,packing,fever) {
  const center=STATION.x;
  const targetX=contact?.pose.socket.x??center;
  const rest=36;
  const tapeY=contact ? cartonTop(contact.scale,packing.fold) : rest+8;
  const bottom=Math.round(rest+(tapeY-rest)*reach);
  const x=Math.round(center+(targetX-center)*reach);
  const shaftHeight=bottom-34;
  const sleeveHeight=Math.min(9,shaftHeight);

  // The roller rides a horizontal rail. Its shoe comes down to the seam and
  // follows a good (off-center) catch until the strip is cut.
  rect(ctx,center-29,25,58,4,fever ? '#61313F' : '#483E54');
  rect(ctx,center-28,25,56,1,fever ? '#B76A66' : '#A89AAC');
  rect(ctx,x-3,27,6,shaftHeight,fever ? '#B35556' : '#84758A');
  rect(ctx,x-1,27,2,shaftHeight,fever ? '#EA9A88' : '#B7ACBD');
  rect(ctx,x-5,27,10,sleeveHeight,fever ? '#994D53' : '#71647D');
  rect(ctx,x-4,27,2,sleeveHeight,fever ? '#E28375' : '#A395AA');
  rect(ctx,x-9,bottom-7,18,6,fever ? '#A6474A' : '#514657');
  rect(ctx,x-8,bottom-7,16,2,fever ? '#E58171' : '#BD9CAC');
  rect(ctx,x-10,bottom-2,20,2,fever ? '#D06859' : '#907987');
  rect(ctx,x-7,bottom-5,5,3,'#E8C48D');
  rect(ctx,x-6,bottom-4,2,1,'#9B735E');
  rect(ctx,x-1,bottom-2,3,2,'#DEC299');
  if (contact && packing.tape>0 && packing.tape<1) {
    rect(ctx,x-1,bottom-1,3,2,'#FFF1C5');
  }
}

function drawPress(ctx,{reach,age,contact},grade,still,feverTime=0) {
  const fever = feverTime>0;
  drawFixture(ctx,grade,fever);
  const x = STATION.x;
  const bright = fever ? '#FF8B78' : grade==='perfect' ? '#B9EDFE' : '#FFD6A8';
  const alternate = !still && Math.floor((feverSeconds-feverTime)/feverLampStep)%2===1;
  const leftLamp = fever ? alternate ? '#A3464F' : '#FF7968' : '#ACDECE';
  const rightLamp = fever ? alternate ? '#FF7968' : '#A3464F' : reach>.5 ? bright : '#EA96A9';
  const packing=packingPose(age);
  drawTapeHead(ctx,contact,reach,packing,fever);
  // The upper housing feeds labels as the tape roller retracts.
  rect(ctx,x-15,14,30,15,fever ? '#A1434A' : '#464152');
  rect(ctx,x-13,14,26,2,fever ? '#EA7666' : '#E0C2CA');
  rect(ctx,x-14,16,28,6,fever ? '#C35D54' : '#B48D9E');
  rect(ctx,x-13,17,26,4,fever ? '#D76556' : '#D6A6B2');
  rect(ctx,x-11,18,7,2,'#7D626F');
  rect(ctx,x+4,18,3,2,leftLamp); rect(ctx,x+9,18,2,2,rightLamp);
  rect(ctx,x-11,24,22,4,'#282431');
  rect(ctx,x-10,24,20,1,'#84778C');
  const {label,feed}=packing;
  if (!label || feed>0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x-6,24,13,6); ctx.clip();
    drawBarcode(ctx,x,!label ? 27 : 21+6*feed);
    ctx.restore();
  }
}

// The repair bay shows the same machinery as the rhythm stage, in its native pixel grid.
export function drawWorkshopPressPreview(canvas,part,elapsed,feverTime=0,still=false) {
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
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

  const age=part==='guard' && !still ? elapsed*.75 : Infinity;
  drawPackedCarton(ctx,STATION.x,1,age,feverTime>0);
  const contact={pose:{socket:{x:STATION.x}},scale:1};
  drawPress(ctx,{reach:pressStroke(age),age,contact},'miss',still,feverTime);
  ctx.restore();
}

function drawTrail(ctx,pose) {
  const {part,trail} = pose;
  if (!trail || Math.abs(trail.x - part.x) < 1) return;
  rect(ctx,trail.x+7,trail.y-3,5,2,'#FFF2D9');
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

function visibleAssemblies(notes,beat,chart,left,right,still,offsetX) {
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
    const pose = assemblyPose(note,beat,chart,right,notes[i+1]?.beat,offsetX);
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
  const visible = visibleAssemblies(visibleNotes,beat,chart,left,right,still,view.workerOffset);
  const finishing = visible.find(({pose})=>pose.pressing && pressStroke(pose.contactAge)>0);
  const current = frame.pressNote && visible.find(entry=>entry.note===frame.pressNote && entry.pose.pressing);
  // A stray tap may clear pressNote while the head is still on the last hit.
  const contact = current ?? finishing;
  const pressAge = contact?.pose.contactAge ?? frame.pressAge ?? Infinity;
  const reach = pressStroke(pressAge);
  const press = {age:contact ? pressAge : Infinity,contact,reach:still && !contact ? Number(reach>=.75) : reach};
  let assemblies=visible;
  if (outgoing) {
    // Clear the last bodies using their original chart's motion.
    const endBeat = outgoing.beat+frame.transitionElapsed*outgoing.chart.bpm/60;
    assemblies = visibleAssemblies(outgoing.notes,endBeat,outgoing.chart,left,right,still,view.workerOffset).concat(visible);
  }
  drawRearBelt(ctx,visibleNotes,beat,lineBeat,chart.bpm,left,right,frame.rearPreviewFrom,still);
  drawPressFrame(ctx);
  drawFeverBattery(ctx,frame.feverTime,frame.feverCharge,frame.rechargeHits);
  drawPressCat(ctx,frame.combo ?? 0,frame.catImpactAge ?? Infinity,still,pets.beam,view.beamOffset ?? 0,fever);
  drawWorker(ctx,beat,lineBeat,visibleNotes,press.reach,pets.worker,view.workerOffset ?? 0,avatar);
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
  for (const {note,pose,scale} of assemblies) drawBase(ctx,note,pose,scale,left,right,still);
  for (const {pose} of assemblies) {
    if (!pose.part || pose.joined || pose.discarded) continue;
    if (!still) drawTrail(ctx,pose);
    drawPart(ctx,pose.part);
  }

  const grade=pressIndicatorGrade(waiting ? [] : visible,chart,press);
  drawPress(ctx,press,grade,still,frame.feverTime);
  for (const {note,pose,scale,impactAge} of assemblies) {
    const duration = note.status==='perfect' ? .25 : .18;
    if (!waiting && pose.joined && impactAge>=0 && impactAge<duration) drawJoin(ctx,note,pose,impactAge,scale,still,fever);
  }
}
