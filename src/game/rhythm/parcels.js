import {CARTON} from './motion.js';

// Goods share a bottom-center anchor on both belts. Bake at the room's pixel scale.
const cream='#FFF2D9',white='#FFFAF1',rose='#DA8399',blush='#FFB7C1',berry='#995064';
const ink='#383243',plum='#68566D',lilac='#A99AC6',sky='#99C8D5',mint='#7BA896',gold='#EDAD55';
const goods=[
  function bunny(r) {
    for (const x of [4,15]) {
      r(x,1,5,11,rose); r(x+1,0,3,9,blush); r(x+2,3,2,5,'#BD6D84');
    }
    r(5,14,14,9,rose); r(3,18,5,6,blush); r(16,18,5,6,blush);
    r(7,16,9,6,cream); r(2,9,20,6,rose); r(4,7,16,10,blush);
    r(6,9,12,7,white); r(5,10,14,5,cream);
    r(8,11,2,2,ink); r(14,11,2,2,ink); r(11,13,2,1,'#AD7968');
    r(8,16,3,3,berry); r(13,16,3,3,berry); r(11,17,2,1,rose);
  },
  function headphones(r) {
    r(7,2,10,3,plum); r(4,4,5,3,plum); r(15,4,5,3,plum);
    r(2,6,4,10,plum); r(18,6,4,10,plum); r(7,2,10,1,blush);
    r(4,4,4,1,rose); r(16,4,4,1,rose);
    for (const x of [1,15]) {
      r(x+1,12,6,11,ink); r(x+2,22,4,2,ink);
      r(x,14,8,7,plum); r(x+1,13,6,8,lilac);
      r(x+1,14,5,5,'#D7CBE3'); r(x+2,15,3,3,rose);
    }
  },
  function camera(r) {
    r(4,6,4,2,berry); r(10,4,8,6,'#DEB994'); r(11,4,6,4,cream);
    r(12,5,4,2,plum); r(1,9,22,13,berry); r(2,21,20,3,berry);
    r(1,11,21,10,rose); r(1,8,21,5,blush); r(2,8,19,1,white);
    r(3,10,4,2,cream); r(17,10,3,2,plum);
    r(8,12,8,10,cream); r(7,13,10,8,cream); r(9,13,6,8,ink); r(8,14,8,6,ink);
    r(10,14,3,2,sky); r(13,18,2,1,lilac);
  },
  function soda(r) {
    r(6,2,12,20,berry); r(7,1,10,22,rose); r(8,3,6,18,'#E890A3');
    r(7,0,10,2,'#AC99A1'); r(7,0,7,1,white); r(7,22,10,2,'#99848D'); r(7,22,8,1,cream);
    r(8,3,1,6,blush); r(10,6,3,10,berry); r(13,10,3,4,berry); r(8,13,3,4,berry);
    r(12,7,2,4,white); r(10,11,5,2,white); r(11,13,2,3,white); r(10,16,2,2,white);
    r(8,19,6,1,blush);
  },
  function controller(r) {
    r(5,8,14,11,ink); r(3,10,18,9,ink); r(7,9,10,7,plum);
    for(const x of [1,16]) {
      r(x+1,12,5,11,ink); r(x,16,7,6,ink); r(x+1,22,4,2,ink);
      r(x+1,12,5,6,plum); r(x+2,9,4,1,lilac);
    }
    r(4,13,5,1,white); r(6,11,1,5,white); r(10,10,4,1,lilac);
    r(15,13,2,2,blush); r(18,11,2,2,sky); r(10,16,4,1,rose);
  },
  function plant(r) {
    r(11,5,2,12,'#527467'); r(10,2,5,7,mint); r(12,1,3,4,'#9BC596');
    r(3,5,5,5,mint); r(5,8,6,4,'#5D8A79'); r(3,5,3,2,'#AACD9D');
    r(15,7,6,4,mint); r(13,10,5,3,'#4D7E71'); r(18,6,3,3,'#B3D39E');
    r(6,16,12,6,'#B8744C'); r(7,17,9,7,'#DB9064'); r(16,21,1,3,'#B8744C');
    r(5,14,14,3,'#B8744C'); r(5,14,12,2,'#FBC584'); r(8,18,2,3,'#FBC584');
  },
  function duck(r) {
    r(6,5,9,10,gold); r(5,7,11,7,'#FFDA78'); r(7,4,6,2,'#FFE895');
    r(12,8,2,2,ink); r(15,10,5,3,'#E47F4D'); r(15,10,4,1,'#FFAB5C');
    r(2,14,19,7,gold); r(4,20,15,3,gold); r(6,23,11,1,'#C87D48');
    r(3,13,15,6,'#FFDA78'); r(2,12,4,4,'#FFE895'); r(7,16,6,3,'#FFE895');
  },
  function handheld(r) {
    r(5,3,14,20,plum); r(6,22,12,2,plum); r(5,2,13,20,lilac);
    r(6,2,11,1,'#E2D8FF'); r(7,5,9,9,ink); r(8,6,7,6,sky);
    r(9,7,3,2,white); r(7,17,5,1,ink); r(9,15,1,5,ink);
    r(13,17,2,2,berry); r(15,15,2,2,rose); r(12,21,3,1,plum);
  }
];

function sprite(width,height,paint) {
  const sheet=document.createElement('canvas');
  sheet.width=width;
  sheet.height=height;
  const ctx=sheet.getContext('2d');
  paint((x,y,w,h,color)=>{ctx.fillStyle=color; ctx.fillRect(x,y,w,h);});
  return sheet;
}

const stock=[];
const selection=new WeakMap();
export function productIndex(note) {
  // The idle belt regenerates its notes every frame. Real notes retain their
  // goods across the preview, pause, judgement and the end-of-song handoff.
  if (note.sampleIndex!==undefined) return ((note.sampleIndex-1)%goods.length+goods.length)%goods.length;
  if (!selection.has(note)) selection.set(note,Math.floor(Math.random()*goods.length));
  return selection.get(note);
}

const cartons=[];
let tapeStrip,label;
export function drawProduct(ctx,note,x,bottom) {
  const i=productIndex(note);
  stock[i]??=sprite(24,24,goods[i]);
  const size=24*CARTON.scale;
  ctx.drawImage(stock[i],x-size/2,bottom-size,size,size);
}

export function drawBeltMouse(ctx,x,bottom,seconds,direction,still) {
  const cycle=seconds-Math.floor(seconds/.32)*.32;
  const lift=still ? 0 : cycle<.048 ? 1 : cycle>=.068 && cycle<.122 ? 2 : 0;
  const stride=still || lift ? 0 : (Math.floor(seconds/.078)&1);
  const fur='#918491', shade='#675B69', light='#AC9DA5';
  const pink='#CA9AA2', tail='#A67C88';
  ctx.save();
  ctx.translate(Math.round(x),bottom);
  ctx.scale(direction,1);
  const r=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};

  // Thin curling tail and opposite paw strides keep the silhouette animal-like
  // even on the narrow preview belt.
  r(-6,-4,3,1,tail); r(-9,-3,3,1,tail); r(-12,-4+stride,3,1,tail);
  r(-6+stride,-1,3,1,shade); r(2-stride,-1,3,1,shade);
  r(-6,-6,11,5,shade); r(-6,-7,9,4,fur); r(-4,-8,6,1,fur);
  r(-4,-6,7,2,light); r(-3,-3,7,1,fur);
  r(1,-8-lift,5,6,fur); r(5,-7-lift,3,5,fur);
  r(7,-5-lift,2,2,light); r(9,-4-lift,1,1,pink);
  r(2,-10-lift,3,3,shade); r(3,-10-lift,2,2,pink);
  r(6,-6-lift,1,1,'#352B37');
  if (lift) {
    r(10,-6-lift,2,1,'#B88D98');
    r(12,-8-lift,1,1,'#D6B0B4');
  }
  ctx.restore();
}

// Keep the front face anchored while the two long flaps swing over the opening.
function cartonFrame(fold) {
  return sprite(44,32,fill=>{
    const r=(x,y,w,h,c)=>fill(x+8,y+8,w,h,c);
    if (fold<3) {
      const rise=[5,8,5][fold], spread=[7,1,-7][fold];
      const rear=4-fold*2;
      r(4,-rear,24,rear,'#CC8E58');
      r(4,-rear,24,1,'#F2C18A');
      for(let z=0;z<4;z++) {
        r(4-z,z,24,1,'#84503C');
        r(4-z,z,3,1,'#AD7049');
        r(25-z,z,3,1,'#935C42');
      }
      // Each hinge follows the depth of the box. The nearer edge catches the light.
      for(let j=0;j<rise;j++) {
        const dx=Math.round(spread*j/(rise-1));
        const y=3-j;
        r(-dx,y-3,5,4,'#E9B279');
        r(23+dx,y-3,5,4,'#D79A65');
        r(-dx,y,2,1,'#FFDAA3');
        r(23+dx,y,2,1,'#F7C589');
        if (j===rise-1) {
          for(let z=0;z<4;z++) {
            r(3-dx-z,y-3+z,2,1,'#FFDBA6');
            r(26+dx-z,y-3+z,2,1,'#FFD498');
          }
        }
      }
    } else {
      for(let z=0;z<4;z++) {
        r(4-z,z,24,1,'#F4C993');
        r(15-z,z,1,1,'#9C6244');
        r(16-z,z,12,1,'#EDB980');
      }
    }
    r(0,4,28,20,'#B27B57'); r(0,4,24,19,'#E5AB72');
    r(0,4,24,1,'#FFD39A'); r(1,21,22,2,'#D19863');
    for(let z=0;z<4;z++) r(24+z,3-z,1,20,'#B27B57');
    r(3,14,1,4,'#9B6649'); r(6,14,1,4,'#9B6649');
    r(2,14,3,1,'#9B6649'); r(5,14,3,1,'#9B6649'); r(2,19,6,1,'#9B6649');
    // A small paw stamp stays clear of the barcode.
    r(17,9,4,2,'#BC7663'); r(18,8,2,1,'#BC7663');
    r(16,7,1,1,'#BC7663'); r(18,6,1,1,'#BC7663'); r(20,6,1,1,'#BC7663'); r(22,7,1,1,'#BC7663');
    r(25,6,2,4,'#CB926A'); r(25,20,2,1,'#916148');
  });
}

export function drawCarton(ctx,x,y,fold=0,tape=0) {
  // Scale around the pivot so the carton lands flush with the belt.
  const left=-14, top=-12;
  cartons[fold]??=cartonFrame(fold);
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.scale(CARTON.scale,CARTON.scale);
  ctx.drawImage(cartons[fold],left-8,top-8);
  const length=Math.round(11*tape);
  if (length) {
    tapeStrip??=sprite(9,11,r=>{
      for(let z=0;z<4;z++) r(4-z,z,5,1,'#FFF1C5');
      r(0,4,5,6,'#FFDE9F'); r(0,4,5,1,'#FFF5D4');
      r(0,10,1,1,'#FFDE9F'); r(2,10,2,1,'#FFDE9F');
      r(1,5,1,4,'#FFEDBD');
    });
    ctx.drawImage(tapeStrip,0,0,9,length,left+9,top,9,length);
  }
  ctx.restore();
}

export function drawBarcode(ctx,x,y) {
  label??=sprite(11,7,r=>{
    r(0,0,11,7,white);
    for (const [left,width] of [[1,1],[3,1],[5,2],[8,1],[9,1]]) r(left,1,width,4,ink);
    r(1,5,3,1,'#9E9091'); r(6,5,4,1,'#9E9091');
  });
  ctx.drawImage(label,Math.round(x)-5,Math.round(y)-3);
}
