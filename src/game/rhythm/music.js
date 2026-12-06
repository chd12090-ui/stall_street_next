import {releaseBeat} from './motion.js';
import {CHAIN_CHART, griegPhrase, makeScore, PULSE_CHART, satiePhrase, SEAT_CHART, THRESHOLD_CHART, TUTORIAL_CHART} from './score.js';

export const pitchRate = (midi,root=69) => 2 ** ((midi-root)/12);

const signalHarmony = [
  {bass:45,dyad:[73,76],cue:81,hook:[[2,81],[3,85],[6,88],[10,83],[13,85],[14,81]]},
  {bass:42,dyad:[73,76],cue:78,hook:[[2,85],[5,81],[6,78],[10,81],[13,83],[15,85]]},
  {bass:50,dyad:[69,78],cue:86,hook:[[2,86],[3,85],[6,81],[10,78],[11,81],[14,83]]},
  {bass:52,dyad:[71,80],cue:83,hook:[[2,83],[6,88],[7,85],[10,83],[14,80],[15,81]]}
];
const signalGrooves = [
  {kick:[0,8],bass:[[0,0],[2,12],[6,7],[8,0],[11,12]]},
  {kick:[0,6,8,11],bass:[[0,0],[3,12],[6,7],[8,0],[11,0],[14,12]]},
  {kick:[0,6,8,14],bass:[[0,0],[2,12],[6,7],[8,0],[10,12],[13,7],[14,0]]}
];

// Minor-seventh riffs with dominant ninths on the turnaround.
const chainChords = {
  em7:{bass:40,stab:[55,62]},
  a9:{bass:45,stab:[55,61]},
  d9:{bass:38,stab:[54,60]},
  bm7:{bass:47,stab:[57,62]}
};
const chainPhrases = [
  {chord:'em7',melody:[76,79,83,81,79,76,74,76]},
  {chord:'em7',melody:[76,79,81,79,74,76,79,76]},
  {chord:'a9',melody:[81,79,76,73,76,79,81,76]},
  {chord:'d9',melody:[74,76,81,79,81,84,83,81]},
  {chord:'em7',melody:[76,79,83,81,79,83,81,79]},
  {chord:'em7',melody:[76,74,71,74,76,79,83,81]},
  {chord:'a9',melody:[81,83,85,83,79,76,73,76]},
  {chord:'bm7',melody:[83,81,78,74,76,79,78,74]},
  {chord:'em7',melody:[79,83,86,83,86,83,81,79]},
  {chord:'a9',melody:[81,85,83,81,79,83,81,76]},
  {chord:'em7',melody:[76,79,83,81,79,76,74,76]},
  {chord:'d9',melody:[74,76,81,79,84,81,79,76]},
  {chord:'em7',melody:[79,83,86,83,81,79,76,79]},
  {chord:'a9',melody:[81,83,85,83,85,81,79,76]},
  {chord:'d9',melody:[74,76,81,79,78,76,74,71]},
  {chord:'em7',melody:[76,79,83,81,79,76,74,76]}
];
const chainPhrase = bar => chainPhrases[bar % chainPhrases.length];
const chainRhythms = [[0,2,3,6,8,10,12,14],[0,2,4,6,8,10,11,14]];
// Sixteenth-note pickups and octave jumps keep the bass moving under the backbeat.
const chainBass = [
  [0,0,.51,.44],[3,12,.39,.28],[6,7,.44,.34],[8,0,.49,.42],[11,0,.36,.22],[14,12,.42,.32]
];

const pulseBass = [
  [[0,0,.59],[2,0,.43],[4,0,.52],[7,7,.32],[8,0,.59],[10,0,.37],[12,0,.52],[14,0,.43]],
  [[0,0,.59],[2,0,.43],[4,0,.52],[6,0,.37],[8,0,.59],[11,7,.32],[12,0,.52],[14,12,.34]]
];
// Four-second anchors for pulse, bass, melody, and its upper partials.
const thresholdMix = [
  [.35,.07,.37,.024],
  [.37,.10,.39,.037],
  [.42,.23,.41,.055],
  [.44,.25,.42,.069],
  [.46,.26,.44,.093],
  [.49,.31,.47,.215],
  [.52,.34,.47,.248],
  [.54,.37,.48,.269],
  [.53,.39,.46,.279],
  [.48,.34,.43,.218],
  [.39,.23,.36,.126]
];

function blankBars(bars) {
  return Array.from({length:bars*16},()=>[]);
}

function playPhrase(theme,play) {
  for (const [index,[step,pitch]] of theme.entries()) {
    const nextStep = theme[index+1]?.[0] ?? 16;
    play(step,pitch,(nextStep-step)/4-.035);
  }
}

function thresholdLevels(bar,step) {
  const position = Math.max(0,(bar*16+step)/32);
  const index = Math.floor(position);
  const next = thresholdMix[index+1];
  return thresholdMix[index].map((level,voice)=>level+(next[voice]-level)*(position-index));
}

function signalIntro(steps) {
  steps[0].push(['kick',.62,1],['lead',.41,1]);
  steps[3].push(['lead',.34,pitchRate(85,81)]);
  steps[4].push(['snap',.48,1]);
  steps[6].push(['lead',.46,pitchRate(88,81)],['hat',.17,1]);
  steps[8].push(['kick',.65,1],['bass',.43,1]);
  steps[10].push(['lead',.36,pitchRate(83,81)]);
  steps[12].push(['snap',.36,1],['bass',.34,pitchRate(52,45),.72]);
  steps[14].push(['lead',.33,pitchRate(83,81)],['hat',.16,1]);
}

function chainIntro(steps) {
  for (const step of [0,4,8,12]) {
    steps[step].push(['kick',.39,1]);
    if (step%8===4) steps[step].push(['snap',.30,1]);
  }
  for (const [step,interval,level,length] of chainBass) {
    steps[step].push(['bass',level*.83,pitchRate(chainChords.em7.bass+interval,45),length]);
  }
  for (const [step,pitch] of [[0,71],[4,74],[6,76],[10,79],[14,74]]) {
    steps[step].push(['chainBrass',.34,pitchRate(pitch,69),.37]);
  }
}

const guidePickup = new Set(['piston','softPulse','hat','subBass','thresholdBass']);

export function makeIntro(chart=SEAT_CHART) {
  if (chart.recording) {
    const steps = blankBars(1);
    const bass = chart.pickupBass ?? 33;
    for (const step of [0,4,8,12]) {
      const strong = step%8===0;
      steps[step].push(
        ['piston',strong ? .60 : .48,1],
        ['subBass',strong ? .57 : .47,pitchRate(bass,33),step===12 ? .46 : .86],
        ['stab',.19,pitchRate(bass+24),.38]
      );
    }
    for (const step of [3,7,11]) steps[step].push(['hat',.18,1]);
    return steps;
  }
  if (chart.guide) {
    const steps = makeBacking(chart,makeScore(chart),1).map(step=>step.filter(([voice])=>guidePickup.has(voice)));
    if (chart.id===THRESHOLD_CHART.id) {
      for (const step of [0,4,8,12]) steps[step].find(([voice])=>voice==='thresholdBass')[1]=.32;
      steps[8].push(['thresholdTone',.32,pitchRate(57,62),1.91]);
    }
    return steps;
  }
  const steps = blankBars(1);
  arrangement(chart).intro(steps);
  return steps;
}

const percussion = new Set(['kick','piston','softPulse','snap','clank','rim','hat','openHat']);
export function endingGroove(backing) {
  return backing?.slice(-16).map(step=>step.filter(([voice])=>percussion.has(voice)));
}

function signalChord(bar,chart) {
  if (bar===chart.bars-1) return signalHarmony[0];
  if (chart.id===TUTORIAL_CHART.id && bar===chart.bars-2) return signalHarmony[3];
  return signalHarmony[bar%signalHarmony.length];
}

function signalBar({bar,chart,section,lift,add,clear,cut,isTarget}) {
  const groove = signalGrooves[section.energy];
  const chord = signalChord(bar,chart);
  const breakBar = section.label==='브레이크';

  for (const i of groove.kick) {
    if (!cut(i)) add(i,'kick',i%8===0 ? .68 : .36);
  }
  for (const i of [4,12]) add(i,'snap',isTarget(i) ? .23 : .50);
  for (const i of [2,6,10,14]) {
    if (clear(i)) add(i,i===14 && section.energy===2 ? 'openHat' : 'hat',i===6 ? .12 : .19);
  }
  for (const [i,interval] of groove.bass) {
    if (cut(i) || (breakBar && i%8!==0)) continue;
    add(i,'bass',isTarget(i) ? .36 : .47,pitchRate(chord.bass+interval,45),i%8===0 ? .60 : .28);
  }

  for (const [i,pitch] of chord.hook) {
    if (clear(i) && (!breakBar || i===2 || i===10)) {
      add(i,'lead',i===2 || i===6 ? .49 : .34,pitchRate(pitch,81));
    }
  }
  if (!breakBar) {
    for (const i of bar%2===0 ? [6,14] : [2,10]) {
      if (clear(i)) for (const pitch of chord.dyad) add(i,'stab',.10,pitchRate(pitch));
    }
  }
  if (lift && clear(13)) add(13,'rim',.28,1.18);
}

function tutorialSignalBar(part) {
  const {bar,chart,add} = part;
  if (bar!==chart.bars-1) {
    signalBar(part);
    return;
  }

  // Answer the dominant bar with the hook's descent and a final tonic hit.
  add(0,'kick',.53);
  add(0,'bass',.43,pitchRate(52,45));
  add(4,'snap',.28);
  for (const [step,pitch] of [[0,88],[3,85],[6,80],[8,81]]) {
    add(step,'lead',step===8 ? .48 : .38,pitchRate(pitch,81));
  }
  add(8,'kick',.58);
  add(8,'bass',.55,1);
  for (const pitch of [57,61,64,69]) add(8,'stab',.21,pitchRate(pitch));
}

function chainBar({bar,section,add,clear,cut,isHit}) {
  const {chord,melody} = chainPhrase(bar);
  const {bass,stab} = chainChords[chord];
  const {energy} = section;
  for (const [index,step] of chainRhythms[bar%2].entries()) {
    const rate = pitchRate(melody[index],69);
    if (isHit(step)) {
      const second = step%8===2;
      add(step,'chainBrass',(second ? .67 : .61)+energy*.018,rate,second ? .47 : .34);
      if (second) add(step,'rim',.14+energy*.016,1.16);
    } else if (clear(step)) {
      const pickup = step%2===1;
      add(step,'chainBrass',(pickup ? .25 : .32)+energy*.017,rate,pickup ? .24 : .38);
    }
  }
  for (const step of [0,4,8,12]) {
    const strong = step%8===0;
    add(step,'kick',(strong ? .55 : .37)+energy*.018);
    if (!strong) add(step,'snap',.41+energy*.024,1.07);
  }
  for (const [step,interval,level,length] of chainBass) {
    if (!cut(step)) add(step,'bass',level+energy*.017,pitchRate(bass+interval,45),length);
  }
  for (const step of [6,14]) {
    if (!clear(step)) continue;
    add(step,step===14 ? 'openHat' : 'hat',.21+energy*.018,1.08);
    for (const pitch of stab) add(step,'stab',.19+energy*.013,pitchRate(pitch),.28);
  }
  for (const step of [3,11]) {
    if (clear(step)) add(step,'hat',.095,1.22);
  }
}

function pulseBar({bar,section,add,clear,isTarget,isHit}) {
  const {bass,theme} = satiePhrase(bar);
  for (const i of [0,4,8]) {
    add(i,'piston',i===0 ? .58 : .27);
    if (isHit(i)) add(i,PULSE_CHART.guide.voice,i===0 ? .64 : .59);
  }
  for (const i of [2,6,10,14]) {
    if (clear(i)) add(i,'hat',i%8===2 ? .13 : .09,1.08);
  }
  for (const [i,interval,level] of pulseBass[bar%2]) {
    add(i,'subBass',level*(isTarget(i) ? .77 : .48),pitchRate(bass+interval,33),i%4===0 ? .49 : .39);
  }

  const level = section.energy===2 ? .45 : .40;
  playPhrase(theme,(i,pitch,hold)=>{
    add(i,'satieKeys',level*(isHit(i) ? 1.15 : 1),pitchRate(pitch,72),hold);
  });
}

function thresholdBar({bar,add,isHit}) {
  const {bass,theme} = griegPhrase(Math.max(0,bar));
  // One pulse on each quarter, with bass entering on the same attacks.
  for (const step of [0,4,8,12]) {
    const [pulse,weight] = thresholdLevels(bar,step);
    const strong = step%8===0;
    add(step,'softPulse',strong ? pulse : pulse*.83);
    add(step,'thresholdBass',strong ? weight : weight*.84,pitchRate(bass+(strong ? 0 : 7),38),.95);
  }
  playPhrase(theme,(step,pitch,length)=>{
    const [,,tone,air] = thresholdLevels(bar,step);
    const rate = pitchRate(pitch,62);
    add(step,'thresholdTone',tone,rate,length);
    add(step,'thresholdAir',air,rate,length);
    if (isHit(step)) add(step,THRESHOLD_CHART.guide.voice,.42+tone*.18,pitchRate(pitch,74),.36);
  });
}

function melodyCue({theme},step) {
  let pitch = theme[0][1];
  for (const [at,midi] of theme) {
    if (at>step) break;
    pitch = midi;
  }
  return pitch+12;
}

const arrangements = {
  [SEAT_CHART.id]:{
    intro:signalIntro,bar:signalBar,ending:[57,61,64,71],
    cue:(bar,chart)=>signalChord(bar,chart).cue
  },
  [TUTORIAL_CHART.id]:{
    intro:signalIntro,bar:tutorialSignalBar,ending:[57,61,64,69],cue:(bar,chart)=>signalChord(bar,chart).cue
  },
  [CHAIN_CHART.id]:{
    intro:chainIntro,bar:chainBar,ending:[52,55,59,62],cue:bar=>chainPhrase(bar).melody[0]
  },
  [PULSE_CHART.id]:{bar:pulseBar,ending:[53,56,60,67],cue:(bar,chart,step)=>melodyCue(satiePhrase(bar),step)},
  [THRESHOLD_CHART.id]:{bar:thresholdBar,ending:[62,65,69,76],cue:(bar,chart,step)=>melodyCue(griegPhrase(bar),step)}
};
const arrangement = chart => arrangements[chart.id] ?? arrangements[SEAT_CHART.id];

export function makeBacking(chart,notes,bars=chart.bars) {
  const launches = new Set(notes.map(note=>releaseBeat(note)*4));
  const targets = new Set(notes.map(note=>note.beat*4));
  const playable = new Set(notes.filter(note=>!note.defective).map(note=>note.beat*4));
  const steps = blankBars(bars);
  const composeBar = arrangement(chart).bar;
  for (let bar=0;bar<bars;bar++) {
    const base = bar * 16;
    const sectionIndex = Math.floor(bar / 2);
    const section = chart.sections[sectionIndex];
    const lift = bar%2===1 && chart.sections[sectionIndex+1]?.energy===2 && section.energy<2;
    const cut = i => lift && i>=14;
    const isTarget = i => targets.has(base+i);
    const isHit = i => playable.has(base+i);
    const clear = i => !cut(i) && !isTarget(i) && !launches.has(base+i);
    function add(i,voice,level,rate=1,length) {
      steps[base+i].push([voice,level,rate,length]);
    }
    composeBar({bar,chart,section,lift,add,clear,cut,isTarget,isHit});
  }
  return steps;
}

export function cuePitch(note,chart=SEAT_CHART) {
  const beat = Math.max(0,releaseBeat(note));
  return arrangement(chart).cue(Math.floor(beat/4),chart,beat%4*4);
}

export function endingPitches(chart=SEAT_CHART) {
  return arrangement(chart).ending;
}
