import {memo,useLayoutEffect,useRef} from 'react';

const sceneWidth=216;
const streetHeight=121;
const wideStreetWidth=260;
const wideStreetHeight=233;
const skySpeed=.23;
const lightLevels=12;
const lightFrameMs=125;

function makeLayer(height){
  const canvas=document.createElement('canvas');
  canvas.width=sceneWidth;
  canvas.height=height;
  return canvas;
}

function lightLevel({period,phase},time){
  return Math.round((1-Math.cos(time/period*2*Math.PI+phase))*lightLevels/2);
}

function pixelDisc(x,y,radius){
  const shape=new Path2D();
  for(let row=-radius;row<=radius;row++){
    const halfWidth=Math.floor(Math.sqrt(radius*radius-row*row));
    shape.rect(x-halfWidth,y+row,2*halfWidth+1,1);
  }
  return shape;
}

function nightSky(viewHeight,travel){
  const sky=makeLayer(viewHeight+Math.ceil(travel*skySpeed));
  const ctx=sky.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,0,sky.height);
  gradient.addColorStop(0,'#111b2c');
  gradient.addColorStop(.45,'#263d53');
  gradient.addColorStop(.78,'#516b77');
  gradient.addColorStop(1,'#374e59');
  const starHeight=Math.max(1,Math.round(viewHeight*.64));
  const starColors=['#91aebd','#b8cbca','#7e9bb2'];
  const stars=Array.from({length:54},(_,i)=>({
    x:(i*83+11)%sceneWidth,y:(i*i*19+i*7+13)%starHeight,
    radius:i%9===0||i%17===0?2:0,color:starColors[i%3],
    period:3100+i*347%3300,phase:i*29%53/53*2*Math.PI,
  }));
  const moon={x:32,y:Math.min(55,Math.round(viewHeight*.17)),radius:14,period:7800,phase:.85};
  const outerGlow=pixelDisc(moon.x,moon.y,moon.radius),innerGlow=pixelDisc(moon.x,moon.y,10);
  const moonEdge=new Path2D(),moonFace=new Path2D();
  for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){
    const radius=x*x+y*y;
    if(radius<=49&&(x-3)*(x-3)+(y+3)*(y+3)>36){
      (radius>38?moonEdge:moonFace).rect(moon.x+x,moon.y+y,1,1);
    }
  }
  const lights=[...stars,moon];
  for(const light of lights)light.level=lightLevel(light,0);

  function paintSky(){
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,sceneWidth,sky.height);
    const strength=moon.level/lightLevels;
    ctx.fillStyle='#ebdfb3';
    ctx.globalAlpha=.025+.065*strength;
    ctx.fill(outerGlow);
    ctx.globalAlpha=.06+.12*strength;
    ctx.fill(innerGlow);
    for(const {x,y,radius,color,level} of stars){
      const brightness=level/lightLevels;
      ctx.fillStyle=color;
      if(radius){
        ctx.globalAlpha=.12+.22*brightness;
        ctx.fillRect(x-radius,y,2*radius+1,1);
        ctx.fillRect(x,y-radius,1,2*radius+1);
        ctx.globalAlpha=.13+.22*brightness;
        ctx.fillRect(x-1,y,3,1);
        ctx.fillRect(x,y-1,1,3);
      }
      ctx.globalAlpha=.43+.5*brightness;
      ctx.fillRect(x,y,1,1);
    }
    ctx.globalAlpha=.86+.14*strength;
    ctx.fillStyle='#c7c5a5';
    ctx.fill(moonEdge);
    ctx.fillStyle='#e8e0bb';
    ctx.fill(moonFace);
    ctx.globalAlpha=1;
  }

  function updateLights(time,top,output){
    let changed=false;
    const bottom=top+viewHeight;
    ctx.beginPath();
    for(const light of lights){
      const {x,y,radius}=light;
      if(y+radius<top||y-radius>=bottom)continue;
      const level=lightLevel(light,time);
      if(level===light.level)continue;
      light.level=level;
      const size=2*radius+1;
      ctx.rect(x-radius,y-radius,size,size);
      output.rect(x-radius,y-radius-top,size,size);
      changed=true;
    }
    if(!changed)return false;
    // Restore the sky under the affected pixels so overlapping glows never accumulate.
    ctx.save();
    ctx.clip();
    paintSky();
    ctx.restore();
    return true;
  }
  paintSky();
  return {speed:skySpeed,surface:sky,updateLights};
}

const districts=[
  {speed:.29,horizon:.69,depth:.02,wall:'#486172',edge:'#536d77',light:'#81938e'},
  {speed:.53,horizon:.86,depth:.33,wall:'#324c5a',edge:'#3d5662',light:'#86998f'},
  {speed:.79,horizon:.94,depth:.64,wall:'#203845',edge:'#2e4954',light:'#b29d77'},
];

function windowColors(darker,lighter){
  const shadow=Number.parseInt(darker.slice(1),16);
  const light=Number.parseInt(lighter.slice(1),16);
  return Array.from({length:lightLevels+1},(_,step)=>{
    const mix=.40+.54*step/lightLevels;
    const rgb=[16,8,0].map(shift=>{
      const from=(shadow>>shift)&255,to=(light>>shift)&255;
      return Math.round(from+(to-from)*mix);
    });
    return 'rgb('+rgb.join(',')+')';
  });
}

function cityDistrict(viewHeight,travel,index){
  const {speed,horizon,depth,wall,edge,light}=districts[index];
  const layer=makeLayer(viewHeight+Math.ceil(travel));
  const ctx=layer.getContext('2d');
  const baseline=viewHeight*horizon+travel*depth;
  const colors=windowColors(edge,light);
  const animatedWindows=[];
  const windowWidth=index===2?3:2,windowHeight=index===2?2:1;
  let x=-8-index*6;
  for(let building=0;x<sceneWidth;building++){
    const width=12+(building*11+index*7)%20;
    const roof=Math.floor(baseline-viewHeight*(.07+(building*7+index*5)%13*.012));
    ctx.fillStyle=wall;
    ctx.fillRect(x,roof+3,width,layer.height-roof);
    ctx.fillRect(x+2,roof,width-4,4);
    if((building+index)%3===0)ctx.fillRect(x+width-7,roof-6,2,7);
    ctx.fillStyle=edge;
    ctx.fillRect(x,roof+3,2,layer.height-roof);
    ctx.fillRect(x+2,roof+3,width-2,1);
    const pitch=5+index;
    for(let y=roof+8,row=0;y<layer.height;y+=pitch,row++){
      for(let col=4;col<width-3;col+=pitch){
        const lightIndex=(row*13+col*17+building*11+index)%17;
        if(lightIndex>4)continue;
        ctx.fillStyle=lightIndex<2?light:edge;
        if(lightIndex<2&&(building+row+col)%4!==0){
          const seed=row*233+col*31+building*47+index*89;
          const pane={x:x+col,y,period:4600+seed%3500,phase:seed%47/47*2*Math.PI};
          pane.level=lightLevel(pane,0);
          animatedWindows.push(pane);
          ctx.fillStyle=colors[pane.level];
        }
        ctx.fillRect(x+col,y,windowWidth,windowHeight);
      }
    }
    x+=width+1+index;
  }
  function updateLights(time,top,output){
    let changed=false;
    const bottom=top+viewHeight;
    for(const pane of animatedWindows){
      if(pane.y+windowHeight<=top||pane.y>=bottom)continue;
      const level=lightLevel(pane,time);
      if(level===pane.level)continue;
      pane.level=level;
      ctx.fillStyle=colors[level];
      ctx.fillRect(pane.x,pane.y,windowWidth,windowHeight);
      output.rect(pane.x,pane.y-top,windowWidth,windowHeight);
      changed=true;
    }
    return changed;
  }
  return {speed,surface:layer,updateLights};
}

export const OwnershipCity=memo(function OwnershipCity({scrollRef}){
  const backdrop=useRef(null);
  useLayoutEffect(()=>{
    const canvas=backdrop.current,scroller=scrollRef.current;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx||!scroller)return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const started=performance.now();
    let scale=0,travel=0,layers=[],frame=0;
    let lightTimer;

    function draw(){
      frame=0;
      const position=Math.min(travel,Math.max(0,scroller.scrollTop*scale));
      const fading=!document.hidden&&!motion.matches;
      const time=performance.now()-started;
      let moved=false,lightsChanged=false;
      ctx.beginPath();
      for(const layer of layers){
        const offset=Math.round(position*layer.speed);
        if(layer.offset!==offset){layer.offset=offset;moved=true;}
        if(fading&&layer.updateLights?.(time,offset,ctx))lightsChanged=true;
      }
      if(!moved&&!lightsChanged)return;
      // With the camera still, repaint only the rectangles around changing lights.
      if(!moved){
        ctx.save();
        ctx.clip();
      }
      const height=canvas.height;
      for(const {surface,offset} of layers)ctx.drawImage(surface,0,offset,sceneWidth,height,0,0,sceneWidth,height);
      if(!moved)ctx.restore();
    }
    function queueDraw(){
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function syncLightAnimation(){
      clearInterval(lightTimer);
      if(!document.hidden&&!motion.matches){
        queueDraw();
        lightTimer=setInterval(queueDraw,lightFrameMs);
      }
    }
    function releaseLayers(){
      for(const {surface} of layers)surface.width=0;
      layers=[];
    }
    function resize(){
      if(!canvas.clientWidth||!canvas.clientHeight)return;
      const nextScale=sceneWidth/canvas.clientWidth;
      const height=Math.max(1,Math.round(canvas.clientHeight*nextScale));
      const nextTravel=(scroller.scrollHeight-scroller.clientHeight)*nextScale;
      if(canvas.height===height&&scale===nextScale&&travel===nextTravel)return;
      scale=nextScale;
      travel=nextTravel;
      releaseLayers();
      canvas.width=sceneWidth;
      canvas.height=height;
      layers=[
        nightSky(height,travel),
        ...districts.map(({speed},index)=>cityDistrict(height,travel*speed,index)),
      ];
      cancelAnimationFrame(frame);
      draw();
    }
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(scroller);
    scroller.addEventListener('scroll',queueDraw,{passive:true});
    document.addEventListener('visibilitychange',syncLightAnimation);
    motion.addEventListener('change',syncLightAnimation);
    resize();
    syncLightAnimation();
    return ()=>{
      observer.disconnect();
      scroller.removeEventListener('scroll',queueDraw);
      document.removeEventListener('visibilitychange',syncLightAnimation);
      motion.removeEventListener('change',syncLightAnimation);
      clearInterval(lightTimer);
      cancelAnimationFrame(frame);
      releaseLayers();
    };
  },[scrollRef]);
  return <canvas ref={backdrop} className="ownership-backdrop" aria-hidden="true"/>;
});

function paintStreet(ctx){
  const {width,height}=ctx.canvas,edge=(sceneWidth-width)/2;
  const paint=(color,...shapes)=>{
    ctx.fillStyle=color;
    for(const [x,y,w,h] of shapes)ctx.fillRect(x,y,w,h);
  };
  function lightPool(x,y,radiusX,radiusY,strength){
    ctx.fillStyle='#8fa4a5';
    const bands=[1,.86,.72,.58,.44,.3];
    ctx.globalAlpha=strength/bands.length;
    for(const scale of bands){
      const height=Math.floor(radiusY*scale);
      for(let row=-height;row<=height;row++){
        const halfWidth=Math.round(radiusX*scale*Math.sqrt(1-(row/height)**2));
        ctx.fillRect(x-halfWidth,y+row,halfWidth*2,1);
      }
    }
    ctx.globalAlpha=1;
  }
  function castShadow(x,y,direction,width,length){
    ctx.fillStyle='#142934';
    for(let row=0;row<length;row++){
      const depth=1-row/length;
      const halfWidth=Math.ceil(width*depth);
      const offset=Math.round(row*.85)*direction;
      ctx.globalAlpha=.38*depth;
      ctx.fillRect(x+offset-halfWidth,y+row,halfWidth*2,1);
    }
    ctx.globalAlpha=1;
  }

  ctx.save();
  ctx.translate(-edge,0);
  // The pavement catches the same blue-grey light as the tower glazing.
  paint('#354a55',[edge,59,width,40]);
  paint('#2d434f',[edge,59,width,6],[edge,72,width,1],[edge,84,width,1]);
  paint('#3d515a',[edge,73,width,1],[edge,85,width,1]);
  for(let y=63;y<96;y+=2){
    const spread=(y-63)/2;
    for(const x of [44-spread,82-spread/2,134+spread/2,173+spread]){
      paint('#2b424e',[Math.floor(x),y,1,2]);
    }
  }
  for(const x of [13,203])lightPool(x,78,19,12,.14);
  paint('#233641',[edge,99,width,height-99]);
  paint('#647473',[edge,95,width,1]);
  paint('#506467',[edge,96,width,3]);
  paint('#192e3b',[edge,99,width,3]);
  paint('#485c62',[0,114,21,1],[47,114,25,1],[97,114,25,1],[147,114,25,1],[197,114,19,1]);

  if(height>streetHeight){
    // Keep the original curb and continue the asphalt up to the near sidewalk.
    paint('#273943',[edge,124,width,38]);
    paint('#253640',[edge,162,width,40]);
    paint('#20323c',[edge,200,width,4]);
    for(const x of [-11,34,79,166,211])paint('#48595d',[x,156,25,2]);
    for(const x of [12,204])lightPool(x,111,24,11,.10);
    const crossing=[119,126,135,146,159,174,191];
    crossing.forEach((y,i)=>{
      const x=123-i,stripeWidth=26+i*3,stripeHeight=2+Math.floor(i/2);
      paint('#526466',[x,y,stripeWidth,stripeHeight]);
      paint('#45575b',[x,y+stripeHeight,stripeWidth,1]);
    });
    paint('#556768',[edge,204,width,1]);
    paint('#3f535b',[edge,205,width,4]);
    paint('#334852',[edge,209,width,height-209]);
    paint('#3c5059',[edge,218,width,1],[edge,230,width,1]);
    for(const x of [-6,31,68,105,142,179,216])paint('#2c414b',[x,209,1,24]);
  }

  // The lobby sits behind the pillars. The edge and canopy cast onto that recess.
  paint('#233843',[22,3,176,58],[194,6,6,53]);
  paint('#344c56',[24,2,168,60]);
  paint('#4b646b',[19,0,181,2]);
  paint('#263d48',[21,2,177,4],[26,9,166,6]);
  paint('#344b54',[25,6,7,56],[184,6,7,56]);
  paint('#4c6266',[27,8,3,52],[186,8,3,52]);
  paint('#283f4b',[25,8,2,52],[189,8,2,52]);
  paint('#223642',[32,13,152,48]);
  for(const x of [35,154]){
    paint('#445a62',[x,15,27,41]);
    paint('#2b424e',[x+2,17,23,37]);
    paint('#233743',[x+2,17,23,5]);
    paint('#354f5a',[x+2,40,23,13]);
    paint('#415963',[x+4,42,5,1],[x+6,44,7,1],[x+8,46,8,1],[x+11,48,7,1]);
    paint('#293f4b',[x+12,18,2,36]);
    paint('#526468',[x+14,23,1,27],[x+2,54,23,1]);
  }
  paint('#192e39',[61,9,94,52]);
  paint('#3b5059',[66,19,84,42]);
  paint('#586d72',[67,20,82,4]);
  paint('#344b55',[68,25,14,28],[134,25,14,28]);
  paint('#435d67',[70,26,10,17],[136,26,10,17]);
  paint('#536d76',[70,28,3,10],[143,28,3,10]);
  paint('#2d444e',[69,44,13,8],[134,44,13,8]);
  paint('#53696f',[69,52,13,2],[134,52,13,2],[70,56,76,1]);
  paint('#667d81',[67,23,1,32],[148,23,1,32],[70,58,76,1]);

  paint('#182e37',[83,21,50,40]);
  paint('#536a71',[85,23,46,36]);
  paint('#70878b',[85,23,46,1],[86,24,1,34],[109,25,1,33]);
  for(const [x,reflection] of [[88,0],[110,2]]){
    paint('#344e59',[x,25,18,32]);
    paint('#3d5660',[x+1,27,16,20]);
    paint('#4b6570',[x+1,28,16,5],[x+2,47,14,4]);
    paint('#5b7680',[x+2,29+reflection,7,1],[x+4,31+reflection,9,1],[x+7,33+reflection,9,1]);
    paint('#6b8589',[x+3,48,12,1]);
    paint('#273f48',[x,54,18,2]);
  }
  paint('#91a39a',[104,41,1,5],[111,41,1,5]);

  paint('#394f57',[64,5,88,3],[61,7,94,3],[58,9,100,3]);
  paint('#52656a',[64,5,88,1],[61,7,9,1],[146,7,9,1],[58,9,7,1],[151,9,7,1]);
  paint('#314953',[56,11,104,4]);
  paint('#192f3a',[56,14,104,5]);
  paint('#455b62',[59,18,98,2]);
  paint('#a0b1a8',[68,19,7,1],[104,19,8,1],[140,19,8,1]);

  paint('#172b35',[72,5,74,14]);
  paint('#536b72',[73,4,70,13]);
  paint('#788e90',[74,4,68,1]);
  paint('#203641',[74,5,68,11]);
  paint('#384e53',[75,5,66,1],[75,15,66,1]);
  paint('#677e80',[77,10,2,1],[137,10,2,1]);

  // The light catches the treads and falls off across the risers.
  paint('#283e49',[20,60,177,4]);
  paint('#2e444e',[24,64,168,2]);
  paint('#263d47',[62,70,92,2]);
  const stairHighlights=['#6c8385','#59727a','#516a73'];
  for(let step=0;step<stairHighlights.length;step++){
    const x=70-step*4,y=62+step*3,width=76+step*8;
    paint('#495c60',[x,y,width,2]);
    paint('#2a414a',[x,y+2,width,1]);
    paint(stairHighlights[step],[87-step,y,42+step*2,1]);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,60,sceneWidth,35);
  ctx.clip();
  lightPool(108,59,39,34,.25);
  ctx.restore();

  // Each stone plinth casts a shadow away from the light at the entrance.
  for(const [x,direction] of [[49,-1],[167,1]]){
    castShadow(x,80,direction,11,14);
    paint('#263c46',[x-12,83,24,2]);
    ctx.save();
    ctx.translate(x,55);
    ctx.scale(direction,1);
    paint('#3d5057',[-10,23,21,5],[-12,27,24,2]);
    paint('#667b80',[-10,23,21,1],[-10,24,2,3],[-12,27,22,1]);
    paint('#2e464f',[8,24,3,3],[9,28,3,1]);
    paint('#60777d',[1,1,11,10]);
    paint('#738a8d',[1,2,5,8]);
    paint('#4c626b',[9,2,3,9],[7,4,3,1]);
    paint('#849b9c',[0,0,13,2]);
    paint('#9bafab',[1,0,8,1]);
    paint('#667d82',[-8,12,20,3],[-6,15,15,2],[-4,17,11,2],[-2,19,8,3],[-4,22,12,2]);
    paint('#4e656d',[9,13,3,2],[7,15,2,2],[5,17,2,4],[6,22,2,2]);
    paint('#7f989a',[-9,10,21,3],[-7,13,15,1],[-6,14,4,1],[-3,22,8,1]);
    paint('#3e5861',[-6,11,12,1],[-4,12,8,1]);
    paint('#9bafab',[-8,10,16,1],[-8,13,6,1],[-5,15,3,1],[-2,20,1,2]);
    ctx.restore();
  }
  for(const [x,direction] of [[12,-1],[202,1]]){
    castShadow(x+1,78,direction,4,11);
    paint('#263c46',[x-3,78,7,2],[x,45,2,33]);
    paint('#5c7273',[x,49,1,27],[x-4,42,10,1]);
    paint('#2b434e',[x-4,41,10,2],[x-6,43,14,2]);
    paint('#647777',[x-5,45,12,1]);
    paint('#96a99f',[x-4,46,10,1]);
    paint('#b1bdb0',[x-2,46,6,1]);
  }
  ctx.restore();
}

export function OwnershipEntrance({wide=false}){
  const street=useRef(null);
  const width=wide?wideStreetWidth:sceneWidth,height=wide?wideStreetHeight:streetHeight;
  useLayoutEffect(()=>{
    const ctx=street.current.getContext('2d');
    if(ctx)paintStreet(ctx);
  },[width,height]);
  return <div className="tower-entrance" aria-hidden="true">
    <canvas ref={street} width={width} height={height}/>
    <span className="tower-nameplate" style={wide?{insetBlockStart:8.7*streetHeight/height+'%'}:undefined}>변투지주</span>
  </div>;
}
