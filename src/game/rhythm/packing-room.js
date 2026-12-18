// The static warehouse is painted once per camera size on the sorter's pixel grid.
export function paintPackingRoom(ctx,view) {
  const left=-view.x, top=-view.y, width=view.width, bottom=top+view.height;
  const r=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const band=(y,h,color)=>r(left,y,width,h,color);
  // Stair-step sloping girders, bracing and lane markings; never antialias the edges.
  function slope(x,y,endX,endY,w,color) {
    for(let row=y;row<endY;row++) {
      r(Math.round(x+(endX-x)*(row-y)/(endY-y)),row,w,1,color);
    }
  }

  // High corrugated roof, steel trusses and daylight through the clerestory.
  band(top,view.height,'#C5C9CA');
  const roofTop=Math.min(top,-165);
  for(let i=-5;i<=5;i++) {
    slope(71+Math.round(i*(13+(-72-roofTop)*.24)),roofTop,71+i*13,-72,2,'#B9BFC2');
  }
  for(const x of [17,119]) {
    slope(x,-145,x<72?49:87,-72,8,'#DCE1DE');
    slope(x+2,-145,x<72?51:89,-72,4,'#E9EAE1');
  }
  for(const y of [-205,-151,-110,-82]) {
    band(y,3,'#959EA9'); band(y,1,'#AFB7BD');
    for(let x=-18-30*Math.ceil(view.x/30);x<144+view.x+16;x+=30) {
      slope(x,y+3,x+13,y+12,3,'#ACB3BA');
      slope(x+27,y+3,x+14,y+12,3,'#ACB3BA');
    }
    band(y+12,3,'#9CA6AF');
  }
  for(const x of [51,91]) r(x,-96,1,8,'#949DA6');
  r(44,-89,56,2,'#8C96A3'); r(42,-87,60,2,'#A5AAB0');
  r(44,-85,56,3,'#FFF7DF'); r(45,-82,54,1,'#E5DBBF');
  band(-67,88,'#D1D3CD'); band(-67,20,'#BCCBD0'); band(-58,11,'#D7E3E0');
  for(let x=9-21*Math.ceil((9-left)/21);x<144+view.x;x+=21) {
    r(x,-67,2,20,'#A1B0B5'); r(x+2,-67,1,20,'#E4E6D9');
  }
  band(-47,2,'#E9E6D7'); band(-45,4,'#ADB6B7');
  for(const x of [46,94]) {r(x,-67,4,99,'#A9B3B6'); r(x,-67,1,99,'#D4D8CF');}

  // Hanging loading-bay marker with a truck pictogram and a stencil bay number.
  for(const x of [56,87]) r(x,-70,1,10,'#8794A0');
  r(51,-60,42,16,'#748291'); r(51,-60,42,2,'#94A0AC');
  r(51,-46,42,2,'#BEA48D');
  const truck='#F6EEDD';
  r(54,-57,10,6,truck); r(65,-55,3,4,truck); r(68,-54,1,3,truck);
  r(69,-53,1,2,truck); r(66,-54,2,2,'#748291'); r(54,-51,16,2,truck);
  for(const x of [56,65]) {
    r(x-1,-50,5,2,'#748291'); r(x,-49,3,2,truck);
  }
  r(72,-57,1,9,'#AEB7B9');
  for(const x of [76,84]) {
    for(const y of [-57,-50]) r(x+1,y,4,2,'#FFF2CE');
    r(x+4,-56,2,7,'#FFF2CE');
  }
  r(76,-56,2,7,'#FFF2CE'); r(85,-53,4,2,'#FFF2CE');

  // Recessed dock between the two rack aisles. The safety counter sits on the lintel.
  band(-40,81,'#D5D6CF');
  for(let x=0;x<144;x+=9) r(x,-40,1,70,'#C8CEC9');
  band(-14,4,'#ADB4B4');
  r(46,-11,52,53,'#929FA8'); r(49,-9,46,48,'#AEBCC0');
  r(51,-7,42,45,'#C7D0CF');
  for(let y=-6;y<38;y+=6) r(51,y,42,1,'#B7C2C4');
  for(const x of [54,68,82]) {
    r(x,2,9,6,'#A5B2B9'); r(x+1,3,7,4,'#E6EEE5'); r(x+1,5,7,2,'#CEE1DF');
  }
  r(50,37,44,3,'#9CA8AC');
  for(const x of [45,95]) {
    r(x,25,4,17,'#88949B'); r(x,25,4,3,'#DEC8A5'); r(x,32,4,3,'#DEC8A5');
  }
  // Concrete apron and painted aisle lines share the same vanishing point as the racks.
  band(41,Math.max(0,bottom-41),'#C9C9C4');
  band(41,4,'#B0B8B8');
  for(let y=45;y<bottom;y++) {
    const spread=Math.round((y-19)*.44);
    const stripe=y<68 ? 2 : y<109 ? 3 : 4;
    const shadow=Math.max(0,59-Math.round((y-41)*1.35));
    if(shadow) {
      r(left,y,shadow-left,1,'#AEB6B9'); r(144-shadow,y,shadow-left,1,'#AEB6B9');
    }
    r(72-spread-stripe,y,stripe,1,'#E6D8B4');
    r(72+spread,y,stripe,1,'#E6D8B4');
    r(72-2*spread,y,1,1,'#B5BBBB'); r(72+2*spread,y,1,1,'#B5BBBB');
  }
  for(const y of [68,112,172]) band(y,1,'#B3BABD');
  band(103,7,'#A1A8B1'); band(103,3,'#8D96A1');
  // Small value changes keep adjacent boxes distinct within the same kraft hue.
  const kraft=[
    ['#CEB9A6','#B5A092','#DCCBB7'],['#C1AD9D','#A9988C','#D2BFAF'],
    ['#D8C5AF','#BBA698','#E4D4BF'],
  ];
  function box(x,base,w,h,tone) {
    const [face,side,lip]=kraft[tone], y=base-h, edge=Math.ceil(w*.19);
    const tape=Math.floor(w*.34), label=w>15 ? 7 : 4;
    r(x,y,w,h,face); r(x+w-edge,y,edge,h,side); r(x,y,w,1,lip);
    r(x+tape,y,Math.max(2,Math.floor(w*.18)),Math.round(h*.36),'#E5D2B7');
    if(h>=10) {
      r(x+2,base-6,label,4,'#E8DFD2'); r(x+3,base-5,label-2,1,'#B8AB9F');
    }
  }
  function tote(x,base,w,h) {
    const face='#A7B3BC', side='#8899A5';
    r(x+1,base-h,w-2,h,face); r(x+w-5,base-h,4,h,side);
    r(x,base-h,w,3,side); r(x,base-h,w,1,'#B9C4C9');
    r(x+4,base-h+4,7,2,side); r(x+5,base-h+4,5,1,'#DADBD5');
  }

  // Rack ends retreat toward the dock. The two sides have different loads and heights.
  function rack(right) {
    const x=right?109:-4;
    const front=right?109:34, step=right?-1:1;
    const back=front+step*9;
    r(x,-51,39,101,'#9BA3A8');
    // Project each shelf's depth along the aisle, including its shaded ends.
    for(let i=0;i<10;i++) {
      const near=front+step*i;
      const project=y=>y+Math.round((19-y)*.022*i);
      r(near,project(-51),1,project(53)-project(-51),'#A4A9AB');
      for(const y of [-51,-26,-1,24,49]) {
        r(near,project(y),1,3,'#A8988F');
        r(near,project(y)+3,1,2,'#919CA2');
      }
    }
    for(const y of [-51,-26,-1,24,49]) {
      r(x,y,39,4,'#BDA998'); r(x,y,39,1,'#D6C1AB'); r(x,y+3,39,1,'#A39286');
      r(x+12,y+1,7,2,'#DDCCB5');
    }
    r(back-1,-40,3,87,'#919EA7'); r(back,-40,1,87,'#B7BEC1');
    for(const y of [-34,6]) {
      slope(back,y,front,y+19,2,'#B5BABC');
      slope(front,y+19,back,y+39,2,'#B5BABC');
    }
    r(front-1,-55,4,108,'#8192A1'); r(front-1,-55,1,108,'#B4BEC5');
    for(let y=-50;y<52;y+=25) r(front,y,2,2,'#BCC6CB');
    r(front-2,42,6,11,'#C7B38F'); r(front-2,46,6,3,'#929696');
  }
  rack(false); rack(true);
  box(-3,-26,20,20,0); box(18,-26,12,14,1);
  box(0,-1,13,14,1); box(14,-1,16,11,2); box(14,-12,15,8,0);
  tote(-2,24,19,15); box(17,24,13,17,0);
  box(-4,49,23,20,2); box(20,49,11,13,1);
  box(114,-26,15,14,2); box(130,-26,15,18,0);
  tote(114,-1,19,13); box(133,-1,14,19,1);
  box(114,24,22,18,0); box(137,24,13,13,2);
  box(114,49,12,14,1); box(127,49,21,18,2);

  // Bulk containers in the foreground frame the controls without crossing the live lane.
  r(-5,125,26,3,'#A6ACAE'); tote(-7,125,27,15);
  r(121,131,30,3,'#A6ACAE'); box(125,129,26,17,0);
  r(122,129,27,2,'#AC9587'); r(124,131,4,2,'#93857E'); r(139,131,4,2,'#93857E');
}
