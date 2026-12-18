const stride=9.5;
const stance=.7;

// Far paws first so the belly and the nearer paws cover their upper edges.
const steps=[
  {x:16,y:38,phase:.5},
  {x:30,y:38,phase:.25},
  {x:13,y:40,phase:0},
  {x:28,y:40,phase:.75},
];

export function catGait(distance,along,down,scale,gain){
  const cycle=distance/stride;
  const bob=.5-.5*Math.cos(4*Math.PI*cycle);
  const body=-Math.round(bob*gain);
  const head=-Math.round((.5-.5*Math.cos(4*Math.PI*(cycle-.08)))*gain);
  const tail=-Math.round((.5-.5*Math.cos(2*Math.PI*(cycle-.22)))*gain);
  const paws=steps.map(({x,y,phase})=>{
    const at=(cycle+phase)%1;
    // During contact the paw travels back at the speed of the cat, so it stays on the floorboard.
    const swing=Math.max(0,(at-stance)/(1-stance));
    const reach=(stance/2-Math.min(at,stance)+stance*swing*swing*(3-2*swing))*stride*gain/scale;
    const lift=Math.sin(Math.PI*swing)*1.6*gain;
    return [Math.round(x+along*reach),Math.round(y+down*reach-lift)];
  });
  return {body,head,tail,paws};
}

export const standingCat=catGait(0,0,0,1,0);
