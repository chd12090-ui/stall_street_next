import {tutorialAssemblyPay} from '../tutorial-practice.mjs';

const straight = [0,2,4,6];
const long = [0,3,6];

const signalSections = [
  {hits:straight,defects:[4],energy:0},
  {hits:straight,defects:[2,6],energy:1},
  {hits:long,defects:[3],energy:1},
  {hits:[0,4],energy:0,label:'브레이크'},
  {hits:long,defects:[3],energy:2},
  {hits:straight,defects:[0,6],energy:2},
  {hits:straight,defects:[2],energy:2,label:'마무리'}
];

const chainSections = [
  {pairs:[0,4],energy:0},
  {pairs:[0,4,6],energy:0},
  {pairs:[0,2,4],defects:[6],energy:1,label:'예열'},
  {pairs:[0,4,6],energy:1},
  {pairs:[0,2,4,6],energy:2,label:'점화'},
  {pairs:[0,4,6],defects:[2],energy:2},
  {pairs:[0,2,4,6],energy:2},
  {pairs:[0,4],energy:2,label:'마무리'}
].map(({pairs,defects=[],...section}) => ({
  ...section,defects,
  hits:[...pairs.flatMap(beat=>[beat,beat+.5]),...defects].sort((a,b)=>a-b)
}));

// Satie's Gnossienne No. 1 over the repeating three-hit groove.
const gnossienne = [
  {bass:29,theme:[[0,72],[5,75],[6,74],[8,72],[10,72],[12,71],[14,72],[15,71]]},
  {bass:29,theme:[[0,72],[5,75],[6,74],[8,72],[10,76],[12,77],[14,76],[15,77]]},
  {bass:29,theme:[[0,72],[5,75],[6,74],[8,72],[10,72],[12,71],[13,68],[14,67]]},
  {bass:34,theme:[[0,65],[6,65],[10,68],[12,67],[14,65]]},
  {bass:36,theme:[[0,68],[2,70],[6,68],[8,67],[12,68],[14,67]]},
  {bass:29,theme:[[0,67],[8,65]]}
];
export const satiePhrase = bar => gnossienne[bar % gnossienne.length];

// Grieg's In the Hall of the Mountain King, transposed to D minor.
const mountainKing = [
  {bass:38,theme:[[0,62],[2,64],[4,65],[6,67],[8,69],[10,65],[12,69]]},
  {bass:33,theme:[[0,68],[2,64],[4,68],[8,67],[10,63],[12,67]]},
  {bass:38,theme:[[0,62],[2,64],[4,65],[6,67],[8,69],[10,65],[12,69],[14,74]]},
  {bass:41,theme:[[0,72],[2,69],[4,65],[6,69],[8,72]]}
];
export const griegPhrase = bar => mountainKing[bar % mountainKing.length];

// Three quarter-note hits, then a rest, in each bar.
const pulsePhrase = [0,1,2,4,5,6];
const pulseSections = [0,0,1,1,2,2,2].map((energy,section) => {
  const defects = [1,3,5].includes(section) ? [7] : [];
  return {hits:[...pulsePhrase,...defects],defects,energy,label:section===6 ? '마무리' : undefined};
});

// Four eighth notes on the ascending phrase, then a single answer on the
// next downbeat. Grieg's answering melody plays through the following rest.
const thresholdPhrase = [.5,1,1.5,2,4];
const thresholdLabels = {4:'고조',5:'임계점',9:'마무리'};
const thresholdSections = [0,0,1,1,1,2,2,2,2,1].map((energy,section) => {
  const defects = [2,5,8].includes(section) ? [7] : [];
  return {hits:[...thresholdPhrase,...defects],defects,energy,label:thresholdLabels[section]};
});

// Sixteenth-note positions in the impact stem, counted from the first strike
// at 5/12 seconds in the 40-second mix. Keep the close pair at steps 233–234.
const factoryGridOffset = 5/6;
const factoryImpactSteps = [
  0,8,16,24,34,38,42,46,50,54,58,72,80,88,96,102,106,110,114,118,122,
  130,134,138,142,146,150,154,168,176,184,192,198,202,206,210,214,218,222,226,
  233,234,236,238,242,248,250,252,266,268,272,276,314
];

// On the drill recording's 275 ms grid, steps 27 and 29 catch the drum fill
// near the end of each two-bar phrase. The outro returns to quarter notes.
const drillPhrase = [1,5,9,13,17,21,27,29];
const drillEnding = [1,5,9,13,17,21,25];
const drillImpactSteps = [
  drillPhrase.slice(1),
  drillPhrase,drillPhrase,drillPhrase,drillPhrase,
  drillEnding
].flatMap((phrase,index)=>phrase.map(step=>index*32+step));

// Two-bar phrases in beats. The kick sets the pulse; the offbeat pairs leave a rest.
const spinHook = [0,1,2,3, 4,5,5.5,7];
const spinAnswer = [0,1,1.5,3, 4,5,6,6.5];
const spinFill = [0,1,1.5,2,3, 4,5,6,6.5];
const spinBreak = [0,1,1.5,3, 4,5,6];
const reverseSpinSections = [
  [2,3,4,5,6,7],spinHook,spinHook,spinAnswer,spinAnswer,spinBreak,
  // The riff returns at 20 s. Extend the familiar pair to three taps, then land on the last kick.
  spinHook,spinAnswer,spinFill,spinFill,spinFill,spinBreak
].map(hits=>({hits}));

function recordedSections(steps,firstBeat,count) {
  const sections = Array.from({length:count},()=>({hits:[]}));
  for (const step of steps) {
    const beat = firstBeat + step/4;
    const section = Math.floor(beat/8);
    sections[section].hits.push(beat-section*8);
  }
  return sections;
}

function seatChart(id,beatName,sections,melodyName,bpm=120) {
  const bars = sections.length * 2;
  return {
    id,beatName,melodyName,title:'상품 포장',bpm,bars,belt:101,sections,
    duration:bars * 240 / bpm,
    total:sections.reduce((sum,section)=>sum+section.hits.length,0)
  };
}

export const SEAT_CHART = seatChart('signal','교차 신호',signalSections);
export const TUTORIAL_CHART = {
  ...seatChart('signal-tutorial',SEAT_CHART.beatName,[
    {hits:straight,energy:0},
    {hits:straight,energy:1},
    {hits:long,energy:1},
    {hits:straight,energy:2,label:'마무리'}
  ],undefined,128),
  fixedAssemblyPay:tutorialAssemblyPay
};
export const CHAIN_CHART = seatChart('chain','연쇄 점화',chainSections);
export const PULSE_CHART = {
  ...seatChart('pulse','주파수',pulseSections,'사티 · 그노시엔느 1번'),
  guide:{voice:'snap'}
};
export const THRESHOLD_CHART = {
  ...seatChart('threshold','임계점',thresholdSections,'그리그 · 산왕의 궁전에서'),
  guide:{voice:'iron'}
};
export const FACTORY_CHART = {
  ...seatChart('factory','공장 박동',recordedSections(factoryImpactSteps,factoryGridOffset,10)),
  recording:'/rhythm/factory-melody-edited.mp3',belt:144,pickupBass:31,pickupPhase:factoryGridOffset
};
export const DRILL_CHART = {
  ...seatChart('drill','드릴 비트',recordedSections(drillImpactSteps,.55,6)),
  recording:'/rhythm/drill-music-edit.mp3',belt:120,pickupBass:36
};
export const REVERSE_SPIN_CHART = {
  ...seatChart('reverse-spin','리버스 스핀',reverseSpinSections,'Reverse Spin',144),
  recording:'/rhythm/reverse-spin.mp3',belt:112,pickupBass:35
};
export const BEAT_CHARTS = [SEAT_CHART,CHAIN_CHART,PULSE_CHART,THRESHOLD_CHART,FACTORY_CHART,DRILL_CHART,REVERSE_SPIN_CHART];

export function nextChart(chart,excludedCharts) {
  const current = BEAT_CHARTS.findIndex(beat=>beat.id===chart.id);
  for (let offset=1;offset<=BEAT_CHARTS.length;offset++) {
    const candidate = BEAT_CHARTS[(current+offset) % BEAT_CHARTS.length];
    if (!excludedCharts?.has(candidate.id)) return candidate;
  }
  return null;
}

export function waitingFrame(beat) {
  const spacing = 1.5;
  const first = Math.floor(beat / spacing) - 2;
  const notes = Array.from({length:7}, (_,i) => {
    const sampleIndex=first+i;
    const defective=sampleIndex%6===2;
    return {beat:sampleIndex*spacing,sampleIndex,defective,
      status:i>2 ? 'pending' : defective ? 'skipped' : 'perfect'};
  });
  return {mode:'idle',chart:SEAT_CHART,beat,notes};
}

export function makeScore(chart=SEAT_CHART) {
  const notes = [];
  chart.sections.forEach((section,index) => {
    section.hits.forEach((offset,i) => {
      notes.push({
        id:notes.length,beat:index*8+offset,
        defective:section.defects?.includes(offset) ?? false,
        accent:section.energy===2 && (i===0 || i===section.hits.length-1),
        status:'pending'
      });
    });
  });
  return notes;
}
