import {CAT_AWAKE_COMBO, conveyorTravel, INPUT_GRACE, PRESS, pressGrade, pressWindow, releaseBeat} from './motion.js';
import {makeKit} from './sound-kit.js';
import {SEAT_CHART, TUTORIAL_CHART, makeScore, nextChart} from './score.js';
import {cuePitch, endingGroove, endingPitches, makeBacking, makeIntro, pitchRate} from './music.js';
import {maxAssemblyPay,startingAssemblyPay} from '../salary-negotiation.mjs';
import {createFeverGain, gameAudioContext, feverSample} from '../game-audio.mjs';
import {feverCombo, feverRechargeHits, feverSeconds} from './fever.js';

const masterLevel = .9;
const mixRange = 2.1;
// Limit peaks without buffering the audio. The curve is linear through most of
// the mix and rounds off the occasional overlap of a kick, cue and live hit.
const peakCurve = Float32Array.from({length:2049},(_,i) => {
  const value = (i / 1024 - 1) * mixRange;
  const level = Math.abs(value);
  const knee = .22;
  const threshold = 1 - knee;
  return level <= threshold ? value : Math.sign(value) * (1 - knee * Math.exp((threshold - level) / knee));
});
const nowSeconds = () => performance.now() / 1000;
const audioStartLimit = 1200;
const lookahead = .14;
const startupSeconds = 3;
const transitionSeconds = 3;
const startupCountdown = remaining => Math.max(0,Math.min(startupSeconds,Math.ceil(remaining)));
const bridgeGroove = [
  [['piston',.54,1]],[],[['hat',.23,1]],[],
  [['softPulse',.46,1],['rim',.17,1]],[],[['hat',.22,1]],[]
];
const rewardComboLimit = 100;
const rewardMilestone = 20;
const milestoneProgress = (1_000-startingAssemblyPay.perfect)/(maxAssemblyPay.perfect-startingAssemblyPay.perfect);

function comboReward(base,cap,combo) {
  const milestonePay = base+(cap-base)*milestoneProgress;
  // Arrive at the milestone gradually, then taper the remaining increase to the cap.
  if (combo <= rewardMilestone) {
    const progress = (combo-1)/(rewardMilestone-1);
    return Math.round(base+(milestonePay-base)*progress*(1+.2*(1-progress)));
  }
  const progress = (Math.min(combo,rewardComboLimit)-rewardMilestone)/(rewardComboLimit-rewardMilestone);
  return Math.round(milestonePay+(cap-milestonePay)*progress*(1+.75*(1-progress)));
}

function hitAccuracy({perfect,good,miss,stray}) {
  const counted = perfect+good+miss+stray;
  return counted ? Math.round((perfect+good)/counted*100) : 0;
}

class SoundDesk {
  constructor() {
    this.sources = new Map();
    this.muted = false;
    this.context = null;
  }

  attach(ctx) {
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : masterLevel;
    this.master.connect(ctx.destination);
    const mix = this.mix = ctx.createGain();
    mix.gain.value = 1 / mixRange;
    const limiter = ctx.createWaveShaper();
    limiter.curve = peakCurve;
    limiter.oversample = 'none';
    mix.connect(limiter).connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = .73;
    this.music.connect(mix);
    this.effects = ctx.createGain();
    this.effects.gain.value = .88;
    this.effects.connect(mix);
    this.feverGain = createFeverGain(ctx,this.effects);
    this.throwBus = ctx.createGain();
    this.throwBus.gain.value = .76;
    if (ctx.createStereoPanner) {
      const fromRight = ctx.createStereoPanner();
      fromRight.pan.value = .36;
      this.throwBus.connect(fromRight).connect(mix);
    } else this.throwBus.connect(mix);
    this.kit = makeKit(ctx);
    this.context = ctx;
  }

  async unlock() {
    try {
      // Let phones expose the game's music to their normal media volume control.
      // Some embedded browsers expose a read-only or partial Audio Session API.
      try {
        const session=window.navigator?.audioSession;
        if (session) {
          this.previousSessionType ??= session.type;
          session.type='playback';
        }
      } catch {}
      // Reuse the device output unlocked by the game's first tap. Ask it to resume
      // inside this gesture, before building the workshop instruments.
      const ctx = gameAudioContext();
      if (!ctx) return false;
      const startTime = ctx.currentTime;
      let rejected = false;
      if (ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => { rejected = true; });
      if (this.context !== ctx) this.attach(ctx);
      // Start a source inside the actual gesture, also on older iOS WebKit.
      const prime = ctx.createBufferSource();
      prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      prime.connect(this.master);
      prime.onended = () => prime.disconnect();
      prime.start();
      // Safari can leave resume() unsettled when playback is interrupted or
      // withheld. Watch the render clock within a bounded startup window.
      const deadline = performance.now() + audioStartLimit;
      return await new Promise(resolve => {
        function checkClock() {
          const playing = ctx.state === 'running' && ctx.currentTime > startTime;
          if (playing || rejected || performance.now() >= deadline) resolve(playing);
          else setTimeout(checkClock, 16);
        }
        checkClock();
      });
    } catch {
      return false;
    }
  }

  audibleTime() {
    const ctx = this.context;
    // Map the audio actually reaching the speaker to the visual/input clock.
    // Some WebKit versions return zeroes from their first output timestamp.
    let stamp;
    try { stamp = ctx.getOutputTimestamp?.(); } catch {}
    if (stamp?.performanceTime > 0 && stamp.contextTime > 0) {
      const projected = stamp.contextTime + nowSeconds() - stamp.performanceTime / 1000;
      if (projected <= ctx.currentTime + 0.025 && projected >= ctx.currentTime - 0.45)
        return Math.min(ctx.currentTime, projected);
    }
    return ctx.currentTime - Math.min(0.3, (ctx.outputLatency || 0) + (ctx.baseLatency || 0));
  }

  setMuted(value) {
    this.muted = Boolean(value);
    if (this.context && this.context.state !== 'closed') {
      this.master.gain.setTargetAtTime(this.muted ? 0 : masterLevel, this.context.currentTime, 0.009);
    }
  }

  async loadRecording(url) {
    const context = this.context;
    let entry = this.recordingRequest;
    if (!entry || entry.url !== url || entry.context !== context) {
      let timer;
      const timeout = new Promise(resolve => {
        timer = setTimeout(() => resolve(null), 8000);
      });
      const bytes = this.prepareRecording(url);
      const {controller} = this.recordingBytes;
      // Decoding takes ownership of the encoded buffer. Only an unused prefetch stays cached.
      this.recordingBytes = null;
      const decoded = bytes.then(data => data && context.decodeAudioData(data));
      const request = Promise.race([decoded,timeout]).catch(() => null).finally(() => clearTimeout(timer));
      entry = this.recordingRequest = {url,context,request,controller};
    }
    const buffer = await entry.request;
    if (!buffer && entry === this.recordingRequest) this.recordingRequest = null;
    return buffer;
  }

  prepareRecording(url) {
    if (this.recordingBytes?.url === url) return this.recordingBytes.request;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const request = fetch(url,{signal:controller.signal}).then(response => {
      if (!response.ok) throw new Error('The recording could not be loaded');
      return response.arrayBuffer();
    }).catch(() => {
      if (this.recordingBytes?.request === request) this.recordingBytes = null;
      return null;
    }).finally(() => clearTimeout(timer));
    this.recordingBytes = {url,request,controller};
    return request;
  }

  trackSource(source,gain) {
    const release = () => {
      if (!this.sources.delete(source)) return;
      source.onended = null;
      source.disconnect();
      gain?.disconnect();
    };
    this.sources.set(source,release);
    source.onended = release;
  }

  cancelSource(source,release) {
    try { source.stop(); } catch {}
    release();
  }

  playRecording(buffer,at,offset,length=buffer.duration-offset) {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    const attack = Math.min(offset>0 ? .07 : .22,length/3);
    const release = Math.min(.12,length/3);
    const end = at+length;
    gain.gain.setValueAtTime(0,at);
    if (!offset) gain.gain.linearRampToValueAtTime(.58,at+Math.min(.026,attack/2));
    gain.gain.linearRampToValueAtTime(1,at+attack);
    gain.gain.setValueAtTime(1,end-release);
    gain.gain.linearRampToValueAtTime(0,end);
    source.connect(gain).connect(this.mix);
    this.trackSource(source,gain);
    source.start(at,offset,length);
  }

  sample(at,name,level,bus=this.music,rate=1,length) {
    const source = this.context.createBufferSource();
    source.buffer = this.kit[name];
    source.playbackRate.value = rate;
    let gain;
    if (level !== 1 || length) {
      gain = this.context.createGain();
      gain.gain.value = level;
      source.connect(gain).connect(bus);
    } else source.connect(bus);
    this.trackSource(source,gain);
    if (at === undefined) source.start();
    else source.start(at);
    if (length && length + .068 < source.buffer.duration / rate) {
      gain.gain.setTargetAtTime(0,at + length,.012);
      source.stop(at + length + .068);
    }
  }

  count(at,remaining) {
    const last = remaining === 1;
    this.sample(at,'stick',last ? .53 : .38,this.music,last ? 1.35 : .94);
  }

  cue(at,note,chart) {
    if (note.defective) this.sample(at,'mouseSniff',chart.guide ? .34 : .64);
    else if (!chart.guide) this.sample(at,'toss',.58,this.throwBus,pitchRate(cuePitch(note,chart),81));
  }

  tick(at,backing,spb,weight=1) {
    for (const [voice,level,rate,beats] of backing) {
      this.sample(at,voice,level*weight,this.music,rate,beats ? beats * spb : undefined);
    }
  }

  strike(kind,reason,accent) {
    // One contact sound starts on input. The accompaniment carries the pulse
    // and the player's strike supplies the rhythmic answer to the throw cue.
    if (kind === 'miss') {
      if (reason !== 'late') this.sample(undefined,'loose',1,this.effects);
      return;
    }
    const level = kind === 'good' ? .85 : accent ? 1.08 : 1;
    this.sample(undefined,'factoryImpact',level,this.effects);
  }

  playFeverCue(remaining) {
    const context = this.context;
    const cue = this.feverCue = {};
    void feverSample(context).then(buffer => {
      if (this.feverCue !== cue || context.state !== 'running') return;
      const time = remaining();
      const offset = feverSeconds-time;
      if (time <= 0 || offset >= buffer.duration) return;
      const source = cue.source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.feverGain);
      this.trackSource(source);
      source.start(0,offset);
    }).catch(() => {});
  }

  stopFeverCue() {
    const source = this.feverCue?.source;
    this.feverCue = null;
    const release = this.sources.get(source);
    if (release) this.cancelSource(source,release);
  }

  cadence(chart) {
    const at = this.context.currentTime + .006;
    for (const pitch of endingPitches(chart)) this.sample(at,'stab',.25,this.music,pitchRate(pitch+12,69));
    this.sample(at,'kick',.31);
  }

  silence() {
    this.feverCue = null;
    for (const [source,release] of this.sources) this.cancelSource(source,release);
  }
}

export class RhythmEngine {
  constructor({loop = false, excludedCharts, getAssemblyPay = () => startingAssemblyPay,
    getFeverCharge, getPressEffects, onChange = () => {}, onJudge = () => {}, onRoundEnd = () => {}} = {}) {
    this.loop = loop;
    this.excludedCharts = excludedCharts;
    this.onChange = onChange;
    this.onJudge = onJudge;
    this.onRoundEnd = onRoundEnd;
    this.getAssemblyPay = getAssemblyPay;
    this.getFeverCharge = getFeverCharge;
    this.getPressEffects = getPressEffects;
    this.refreshPressEffects();
    this.assemblyPay = startingAssemblyPay;
    this.desk = new SoundDesk();
    this.mode = 'idle';
    this.chart = SEAT_CHART;
    this.notes = [];
    this.serial = 0;
    this.activeAudio = false;
    this.lineMotion = null;
    this.rearPreviewFrom = -Infinity;
    this.resetSession();
    this._hiddenOnExit = () => this.pause();
    this._hidden = () => { if (document.hidden) this._hiddenOnExit(); };
    this._interrupted = () => {
      const state = this.desk.context?.state;
      if (!this.activeAudio || !this.running || state === 'running') return;
      if (this.mode !== 'playing' && !document.hidden) {
        this.useScreenClock(this.currentBeat());
        this.waitingForAudioAt = this.desk.context.currentTime;
        this.onChange(this.getState());
      } else this.pause();
    };
    document.addEventListener('visibilitychange', this._hidden);
    window.addEventListener('pagehide', this._hiddenOnExit);
  }

  resetSession() {
    this.combo = this.maxCombo = this.pay = this.perfect = this.good = this.miss = this.stray = this.pass = 0;
    this.endFever();
    this.resetRound();
  }

  resetRound() {
    const {pay,perfect,good,miss,stray,pass} = this;
    this.roundOpening = {pay,perfect,good,miss,stray,pass};
    this.roundFever = {spent:false,recharge:0};
    this.roundMaxCombo = this.combo;
    this.lastPress = -Infinity;
    this.pressNote = null;
    this.catBounceBeat = -Infinity;
    this.frozenBeat = 0;
    this.readyBeat = 0;
    this.opening = false;
    this.expireIndex = 0;
    this.endedEarly = false;
  }

  get spb() { return 60 / this.chart.bpm; }
  get roundPay() { return this.pay - this.roundOpening.pay; }
  get running() {
    return this.mode === 'starting' || this.mode === 'countdown' || this.mode === 'playing' || this.mode === 'transition';
  }
  get clock() { return this.activeAudio ? this.desk.context.currentTime : nowSeconds(); }
  currentBeat() {
    if (!this.running) return this.frozenBeat;
    return ((this.activeAudio ? this.desk.audibleTime() : nowSeconds()) - this.origin) / this.spb;
  }

  getState() {
    const beat = this.currentBeat();
    const starting = this.mode === 'starting';
    const transition = this.mode === 'transition';
    const untilStart = starting || transition ? Math.max(0,(this.countStartBeat-beat)*this.spb) : 0;
    const nextRemaining = transition ? untilStart : 0;
    const line = this.lineMotion;
    const bridgeTime = line ? (beat-line.startBeat)*this.spb : 0;
    const lineBeat = line ? line.beat+beat-line.startBeat : beat;
    const beltTravel = line ? line.travel+conveyorTravel(bridgeTime,line.speed,this.chart) : beat*this.chart.belt;
    const elapsedBeat = starting || this.mode === 'countdown' || transition ? this.readyBeat : Math.max(0,beat);
    const section = this.chart.sections[Math.floor(elapsedBeat/8)];
    const now = nowSeconds();
    return {
      mode:this.mode, beat, time:elapsedBeat*this.spb, chart:this.chart,
      progress:Math.max(0, Math.min(1, elapsedBeat / (this.chart.bars * 4))), duration:this.chart.duration,
      countdown:this.mode === 'countdown' ? Math.max(1, Math.min(this.countLength, Math.ceil(this.countStartBeat + this.countLength - beat))) : 0,
      startCountdown:starting ? startupCountdown(untilStart) : 0,
      nextRemaining, nextCountdown:transition ? Math.max(1,Math.min(transitionSeconds,Math.ceil(nextRemaining))) : 0,
      lineBeat, beltTravel, rearPreviewFrom:this.rearPreviewFrom,
      outgoing:transition ? this.previousRound : null, transitionElapsed:transition ? Math.max(0,bridgeTime) : 0,
      notes:this.notes, section, combo:this.combo, maxCombo:this.maxCombo, perfect:this.perfect,
      good:this.good, miss:this.miss, stray:this.stray, pass:this.pass, pay:this.pay, total:this.notes.length,
      feverTime:this.feverTime(now), feverCharge:this.feverCharge, rechargeHits:this.rechargeHits,
      accuracy:hitAccuracy(this),
      endedEarly:this.endedEarly,
      pressAge:this.running ? now-this.lastPress : Infinity, pressNote:this.pressNote,
      catImpactAge:(beat-this.catBounceBeat)*this.spb-PRESS.drop,
      muted:this.desk.muted, audioAvailable:this.activeAudio
    };
  }

  refreshPressEffects(reloadCharge=false) {
    const effects = this.getPressEffects?.();
    const rechargeHits = effects?.rechargeHits ?? feverRechargeHits;
    const passChance = effects?.passChance ?? 0;
    if (!reloadCharge && rechargeHits === this.rechargeHits && passChance === this.passChance) return false;
    this.rechargeHits = rechargeHits;
    this.passChance = passChance;
    const charge = this.getFeverCharge?.(rechargeHits) ?? this.feverCharge ?? rechargeHits;
    this.feverCharge = Math.min(rechargeHits,charge);
    return true;
  }

  async start(chart=SEAT_CHART) {
    this.stop(false);
    this.refreshPressEffects(true);
    this.loadChart(chart);
    await this.begin(0,0);
  }

  loadChart(chart) {
    this.chart = chart;
    this.assemblyPay = this.getAssemblyPay();
    this.notes = makeScore(chart);
    this.intro = makeIntro(chart);
    // Match the backing track's beat, even when the first playable hit is an offbeat.
    this.introPhase = chart.pickupPhase ?? 0;
    if (chart.recording) {
      this.backing = null;
      this.releaseSteps = null;
    } else {
      this.backing = makeBacking(chart,this.notes);
      this.releaseSteps = new Map(this.notes.map(note => [releaseBeat(note) * 4,note]));
    }
  }

  prepare(chart) {
    if (chart.recording) void this.desk.prepareRecording(chart.recording);
    if (chart.fixedAssemblyPay===undefined) void feverSample().catch(() => {});
  }

  async openAudio(chart) {
    const audible = await this.desk.unlock();
    if (!audible) return {audible:false,waitingAt:this.desk.context?.currentTime};
    if (chart.fixedAssemblyPay===undefined) void feverSample(this.desk.context).catch(() => {});
    if (!chart.recording) return {audible};
    const buffer = this.recording ?? await this.desk.loadRecording(chart.recording);
    return {audible:Boolean(buffer) && this.desk.context.state === 'running',buffer};
  }

  async begin(readyBeat,countLength) {
    const attempt = ++this.serial;
    const {audible,buffer,waitingAt} = await this.openAudio(this.chart);
    if (attempt !== this.serial) return;
    this.activeAudio = audible;
    this.waitingForAudioAt = waitingAt;
    this.recording = buffer;
    this.desk.context?.addEventListener('statechange',this._interrupted);
    const starting = countLength === 0;
    const pickupSeconds = starting ? Math.min(1,this.spb*2) : 0;
    this.armClock(readyBeat,countLength,this.clock+(starting ? startupSeconds+.025 : .055),pickupSeconds);
    this.mode = starting ? 'starting' : 'countdown';
    this.startupStep = 0;
    if (starting) this.rearPreviewFrom = this.countStartBeat;
    this.prepareFollowing();
    this.runClock();
  }

  armClock(readyBeat,countLength,at,pickupSeconds,extendPickup=false) {
    this.readyBeat = readyBeat;
    this.recordingScheduled = false;
    this.opening = countLength === 0;
    this.countLength = countLength;
    // Leave room for any toss before beat zero so the first seat arrives on beat.
    const firstToss = this.notes.length && !this.chart.recording ? releaseBeat(this.notes[0]) : 0;
    this.countStartBeat = this.opening ? Math.min(0,firstToss) : Math.ceil(readyBeat) - countLength;
    this.origin = at - this.countStartBeat * this.spb;
    const pickupFrom = this.countStartBeat-pickupSeconds/this.spb;
    this.introStart = extendPickup ? pickupFrom : Math.max(this.introPhase-this.intro.length/4,pickupFrom);
    this.step = this.audioStepAt();
    this.uiBeat = -Infinity;
  }

  audioStepAt(beat) {
    const start = this.opening ? this.introStart : this.countStartBeat;
    const from = Math.max(beat ?? start,start);
    const phase = this.opening && from<0 ? this.introPhase : 0;
    return Math.ceil((from-phase)*4-1e-8);
  }

  runClock() {
    this.timer = setInterval(() => this.update(), 20);
    this.update();
    if (document.hidden) this.pause();
  }

  prepareFollowing() {
    if (!this.loop) return;
    const chart = nextChart(this.chart,this.excludedCharts);
    if (!chart) {
      this.following = null;
      return;
    }
    const following = this.following = {chart,buffer:null};
    if (chart.recording && this.activeAudio) {
      void this.desk.loadRecording(chart.recording).then(buffer=>{following.buffer = buffer;},()=>{});
    }
  }

  makeSegue(at=this.origin+this.chart.duration) {
    const following = this.following;
    const next = following.chart;
    const blend = this.backing && !this.chart.guide && !next.recording && !next.guide && next.bpm === this.chart.bpm;
    // The two full arrangements can overlap. Guide beats and recordings use
    // the incoming grid throughout the segue to give the new beat a clear lead-in.
    return {at,spb:this.spb,step:0,following,outgoing:blend ? endingGroove(this.backing) : null};
  }

  scheduleSegue() {
    const {segue} = this;
    if (!segue.outgoing) return;
    const time = this.clock;
    const {at,spb} = segue;
    const interval = spb/4;
    const fade = transitionSeconds/2;
    const steps = Math.min(segue.outgoing.length,Math.ceil(fade/interval));
    while (segue.step<steps) {
      const index = segue.step;
      const offset = index*interval;
      if (at+offset>time+lookahead) break;
      segue.step++;
      if (at+offset<time-.025) continue;
      const scheduled = Math.max(time,at+offset);
      this.desk.tick(scheduled,segue.outgoing[index],spb,.78*Math.cos(offset/fade*Math.PI/2));
    }
  }

  scheduleStartup() {
    const start = this.origin+this.countStartBeat*this.spb-startupSeconds;
    const now = this.clock;
    while (this.startupStep<startupSeconds) {
      const step = this.startupStep;
      const at = start+step;
      if (at>now+lookahead) break;
      this.startupStep++;
      if (at>=now-.025) this.desk.count(Math.max(at,now),startupSeconds-step);
    }
  }

  continueRound(segue,completed) {
    this.segue = segue;
    this.previousRound = completed;
    this.loadChart(segue.following.chart);
    this.resetRound();
    this.recording = segue.following.buffer;
    this.armClock(0,0,segue.at+transitionSeconds,transitionSeconds,!segue.outgoing);
    this.rearPreviewFrom = this.countStartBeat;
    const speed = completed.chart.belt*completed.chart.bpm/60;
    const startBeat = this.countStartBeat-transitionSeconds/this.spb;
    this.lineMotion = {startBeat,speed,beat:completed.lineBeat,travel:completed.beltTravel};
    this.mode = 'transition';
    this.runClock();
  }

  cancelNext() {
    if (this.mode !== 'transition') return null;
    const completed = this.previousRound;
    this.stop();
    return completed;
  }

  useScreenClock(beat) {
    this.activeAudio = false;
    this.origin = nowSeconds() - beat * this.spb;
    if (this.mode !== 'transition') this.segue = null;
    this.desk.silence();
  }

  async restoreAudio() {
    if (!this.running || this.activeAudio) return false;
    const attempt = this.serial;
    this.waitingForAudioAt = undefined;
    const {audible,buffer,waitingAt} = await this.openAudio(this.chart);
    if (attempt !== this.serial || !this.running) return false;
    if (this.activeAudio) return true;
    this.waitingForAudioAt = waitingAt;
    if (!audible) return false;
    const beat = this.currentBeat();
    this.origin = this.desk.audibleTime() - beat * this.spb;
    this.activeAudio = true;
    this.recording = buffer;
    this.recordingScheduled = false;
    this.step = this.audioStepAt((this.clock-this.origin)/this.spb);
    this.desk.context.addEventListener('statechange',this._interrupted);
    if (this.feverEndsAt !== null && this.feverTime() > 0)
      this.desk.playFeverCue(() => this.feverTime());
    if (this.mode === 'transition') {
      this.segue.at = this.origin+this.countStartBeat*this.spb-transitionSeconds;
      this.segue.step = Math.max(0,Math.ceil((this.clock-this.segue.at)*4/this.segue.spb));
      if (this.chart.recording) this.segue.following.buffer = buffer;
    } else this.prepareFollowing();
    this.update();
    this.onChange(this.getState());
    return this.activeAudio;
  }

  update() {
    if (!this.running) return;
    const feverExpired = this.feverEndsAt !== null && this.feverTime() <= 0;
    if (feverExpired) this.endFever();
    const previousMode = this.mode;
    // A slow device can begin rendering after the startup deadline. Rejoin at
    // the current beat once its clock moves, including in the middle of a recording.
    if (this.waitingForAudioAt != null && !this.desk.muted && this.desk.context?.state === 'running' &&
        this.desk.context.currentTime > this.waitingForAudioAt) void this.restoreAudio();
    const beat = this.currentBeat();
    if (this.mode === 'transition') {
      this.recording ??= this.segue.following.buffer;
      if (beat>=this.countStartBeat) {
        this.mode = 'playing';
        this.segue = this.previousRound = null;
        if (this.activeAudio && this.chart.recording && !this.recording) this.useScreenClock(beat);
        this.prepareFollowing();
        if (!this.activeAudio && !this.desk.muted && this.desk.context?.state === 'running') void this.restoreAudio();
      }
    }
    if (this.mode === 'countdown' && beat >= this.readyBeat) this.mode = 'playing';
    if (this.mode === 'starting' && beat >= this.countStartBeat) this.mode = 'playing';
    if (this.mode === 'playing' && previousMode !== 'playing') this.resumeFever();
    if (this.activeAudio) {
      try {
        if (this.mode === 'starting') this.scheduleStartup();
        this.scheduleAudio();
        if (this.following && this.mode === 'playing' && this.clock+lookahead>=this.origin+this.chart.duration) {
          this.segue ??= this.makeSegue();
        }
        if (this.segue) this.scheduleSegue();
      }
      catch { this.useScreenClock(beat); }
    }
    if (this.mode === 'playing') this.expire(beat - INPUT_GRACE / this.spb);
    if (beat >= this.chart.bars * 4) {
      this.finish(false);
    } else {
      const uiBeat = this.mode === 'starting' ? startupCountdown((this.countStartBeat-beat)*this.spb) : Math.floor(beat);
      if (!feverExpired && uiBeat === this.uiBeat && this.lastMode === this.mode) return;
      this.uiBeat = uiBeat;
      this.lastMode = this.mode;
      this.onChange(this.getState());
    }
  }

  scheduleAudio() {
    const time = this.clock;
    const horizon = time + lookahead;
    if (this.recording && !this.recordingScheduled) {
      const at = Math.max(time,this.origin+this.readyBeat*this.spb);
      const offset = Math.max(0,at-this.origin);
      const length = Math.min(this.recording.duration,this.chart.duration)-offset;
      if (length > 0) this.desk.playRecording(this.recording,at,offset,length);
      this.recordingScheduled = true;
    }
    // Intro, song, throw sounds and the on-screen part share the same clock.
    const end = this.chart.recording ? this.readyBeat*4 : this.chart.bars*16;
    while (this.step < end) {
      const pickup = this.opening && this.step<0;
      const stepBeat = this.step/4+(pickup ? this.introPhase : 0);
      const at = this.origin + stepBeat * this.spb;
      if (at > horizon) break;
      if (at >= time - .025) {
        const scheduled = Math.max(time,at);
        if (pickup) {
          if (stepBeat<0) {
            const voices = this.intro[this.step+this.intro.length] ??
              bridgeGroove[(this.step%bridgeGroove.length+bridgeGroove.length)%bridgeGroove.length];
            const level = 1-.40*stepBeat/this.introStart;
            if (voices.length) this.desk.tick(scheduled,voices,this.spb,level);
          }
        } else if (stepBeat >= this.readyBeat) this.desk.tick(scheduled,this.backing[this.step],this.spb);
        else if (this.step%4===0) this.desk.count(scheduled,Math.ceil(this.readyBeat-stepBeat));
        const next = this.releaseSteps?.get(this.step);
        if (next?.status==='pending' && next.beat>=this.readyBeat)
          this.desk.cue(scheduled,next,this.chart);
      }
      this.step++;
    }
  }

  expire(beat) {
    const goodWindow = pressWindow(this.chart);
    while (this.expireIndex < this.notes.length) {
      const note = this.notes[this.expireIndex];
      if (note.status === 'pending') {
        // When two recorded impacts are close, the input after their midpoint
        // belongs to the next beat, even if the earlier one was missed.
        const next = this.notes[this.expireIndex+1];
        const beforeNext = !this.chart.recording || !next || beat <= (note.beat+next.beat)/2;
        if (beforeNext && (beat - note.beat) * this.spb <= goodWindow) break;
        if (note.defective) note.status = 'skipped';
        else this.judge(note, 'miss', null, 'late');
      }
      this.expireIndex++;
    }
  }

  hit(eventTime) {
    if (!this.running || this.mode === 'starting' || this.mode === 'transition') return null;
    const now = nowSeconds();
    // DOM event timestamps describe contact even when a busy frame delayed dispatch.
    // Some WebKit versions use epoch time instead of the performance timeline.
    const eventMs = eventTime > 1e12 ? eventTime - performance.timeOrigin : eventTime;
    const lag = now - eventMs / 1000;
    const delay = eventMs > 0 && lag >= 0 && lag < .25 ? Math.min(INPUT_GRACE, lag) : 0;
    const beat = this.currentBeat() - delay / this.spb;
    const goodWindow = pressWindow(this.chart);
    const recorded = Boolean(this.chart.recording);
    if (!recorded && now - this.lastPress < 0.085) return null;
    this.lastPress = now;
    this.pressNote = null;
    if (beat < this.readyBeat - goodWindow / this.spb) return null;
    this.expire(beat);
    let nearest;
    let error = Infinity;
    const first = recorded ? Math.max(0,this.expireIndex-1) : this.expireIndex;
    for (let i = first; i < this.notes.length; i++) {
      const note = this.notes[i];
      const distance = (beat - note.beat) * this.spb;
      if (distance < -goodWindow) break;
      if ((recorded || note.status === 'pending') && Math.abs(distance) < Math.abs(error)) {
        nearest = note;
        error = distance;
      }
    }
    const grade = pressGrade(error,this.chart);
    if (!nearest || nearest.status !== 'pending' || grade === 'miss') {
      return this.judge(null, 'miss', null, 'stray');
    }
    if (nearest.defective) return this.judge(nearest,'miss',error,'defective');
    return this.judge(nearest,grade,error,'input');
  }

  feverTime(now=nowSeconds()) {
    return this.feverEndsAt === null ? this.feverRemaining : Math.max(0,this.feverEndsAt-now);
  }

  resumeFever(now=nowSeconds()) {
    if (!this.feverRemaining || this.feverEndsAt !== null) return;
    this.feverEndsAt = now+this.feverRemaining;
    if (this.activeAudio) this.desk.playFeverCue(() => this.feverTime());
  }

  freezeFever() {
    this.feverRemaining = this.feverTime();
    this.feverEndsAt = null;
    this.desk.stopFeverCue();
  }

  endFever() {
    this.feverRemaining = 0;
    this.feverEndsAt = null;
    this.desk.stopFeverCue();
  }

  rewardFever() {
    if (this.feverTime() > 0) return true;
    if (this.feverCharge < this.rechargeHits) {
      this.feverCharge++;
      this.roundFever.recharge++;
    }
    if (this.feverCharge < this.rechargeHits || this.combo < feverCombo) return false;
    this.feverCharge = 0;
    this.roundFever = {spent:true,recharge:0};
    this.feverRemaining = feverSeconds;
    this.resumeFever();
    return true;
  }

  judge(note, kind, offset, reason) {
    let earned = 0, fever = false;
    const fixedPay = this.chart.fixedAssemblyPay;
    if (kind === 'miss' && fixedPay===undefined && this.passChance > 0 && Math.random() < this.passChance) kind = 'pass';
    if (kind === 'pass') {
      this.pass++;
    } else if (kind === 'miss') {
      if (note) this.miss++;
      else this.stray++;
      this.combo = 0;
      this.endFever();
    } else {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.roundMaxCombo = Math.max(this.roundMaxCombo,this.combo);
      if (fixedPay!==undefined) earned = fixedPay;
      else {
        fever = this.rewardFever();
        if (fever) kind = 'perfect';
        const unitPay = comboReward(this.assemblyPay[kind],maxAssemblyPay[kind],this.combo);
        earned = Math.round(unitPay * (1 + (this.assemblyPay.mentalBonus ?? 0))) * (fever ? 2 : 1);
      }
      this.pay += earned;
      this[kind]++;
      this.pressNote = note;
      note.pressOffset = offset;
      note.fever = fever;
    }
    if (note) {
      note.status = kind;
      note.judgedBeat = this.currentBeat();
    }
    if (kind === 'perfect' && this.combo >= CAT_AWAKE_COMBO) this.catBounceBeat = note.judgedBeat;
    const accent = kind === 'perfect' && (note.accent || this.combo % 6 === 0);
    if (kind !== 'pass' && this.activeAudio && (kind !== 'miss' || !this.chart.recording)) {
      try { this.desk.strike(kind,reason,accent); }
      catch { this.useScreenClock(this.currentBeat()); }
    }
    const result = {kind, offset, early:offset === null ? null : offset < 0,
      reason, pay:this.pay, earned, combo:this.combo, accent, fever};
    const state = this.getState();
    this.onJudge(result, state);
    this.onChange(state);
    return result;
  }

  pause({keepRound=false} = {}) {
    if (!keepRound) {
      if (!this.running) return;
      if (this.mode === 'starting') { this.stop(); return; }
      if (this.mode === 'transition') { this.cancelNext(); return; }
    }
    this.freezeFever();
    // Explicit pauses can also interrupt audio loading, the lead-in or the next
    // track's countdown. Resume those phases at the first pending beat.
    this.serial++;
    this.frozenBeat = this.mode === 'playing' ? Math.max(this.readyBeat,this.currentBeat())
      : this.mode === 'paused' ? this.frozenBeat : this.readyBeat;
    this.mode = 'paused';
    this.lastPress = -Infinity;
    this.pressNote = null;
    this.segue = null;
    clearInterval(this.timer);
    this.desk.silence();
    this.onChange(this.getState());
  }

  async resume() {
    if (this.mode !== 'paused') return;
    const firstPending = this.notes.find(note => note.status === 'pending');
    const reentry = Math.min(this.frozenBeat, firstPending?.beat ?? Infinity);
    await this.begin(reentry, this.frozenBeat > 0 ? 2 : 4);
  }

  finish(early = true) {
    if (this.mode === 'starting' || this.mode === 'transition' || (!this.running && this.mode !== 'paused')) return;
    const endBeat = early
      ? Math.max(0,this.mode === 'countdown' ? this.readyBeat : this.currentBeat())
      : this.chart.bars * 4;

    // Keep the current round and earnings intact for the result callback. Notes
    // beyond the end of the shift never turn into misses.
    if (early) this.expire(endBeat - INPUT_GRACE / this.spb);
    let segue;
    if (this.following && !early) {
      if ((this.currentBeat()-endBeat)*this.spb>.25) {
        this.desk.silence();
        segue = this.makeSegue(this.clock+.025);
      } else segue = this.segue ?? this.makeSegue();
    }
    if (segue) this.freezeFever();
    else this.endFever();
    this.serial++;
    clearInterval(this.timer);
    this.frozenBeat = endBeat;
    this.endedEarly = early;
    this.mode = 'result';
    const completed = this.getState();
    // Keep receipts per song so the cumulative result can never pay an earlier song again.
    const opening = this.roundOpening;
    const round = {pay:this.roundPay,perfect:this.perfect-opening.perfect,good:this.good-opening.good,
      miss:this.miss-opening.miss,stray:this.stray-opening.stray,pass:this.pass-opening.pass,maxCombo:this.roundMaxCombo};
    if (this.roundFever.spent || this.roundFever.recharge) round.fever = this.roundFever;
    this.onRoundEnd({...completed,...round,accuracy:hitAccuracy(round)});
    if (segue) { this.continueRound(segue,completed); return; }
    this.segue = null;
    this.desk.silence();
    this.releaseRoundAudio();
    if (this.activeAudio && !early && round.pay > 0 && !this.chart.recording && this.chart.id!==TUTORIAL_CHART.id) this.desk.cadence(this.chart);
    this.onChange(completed);
  }

  stop(notify = true) {
    this.serial++;
    clearInterval(this.timer);
    this.desk.silence();
    this.releaseRoundAudio();
    this.mode = 'idle';
    this.segue = this.previousRound = null;
    this.lineMotion = null;
    this.rearPreviewFrom = -Infinity;
    this.activeAudio = false;
    this.waitingForAudioAt = undefined;
    this.intro = this.backing = this.releaseSteps = null;
    this.notes = [];
    this.resetSession();
    if (notify) this.onChange(this.getState());
  }

  setMuted(value) {
    this.desk.setMuted(value);
    this.onChange(this.getState());
  }

  releaseRoundAudio() {
    this.desk.recordingRequest?.controller.abort();
    this.recording = this.following = this.desk.recordingRequest = null;
    this.desk.context?.removeEventListener('statechange',this._interrupted);
  }

  destroy() {
    this.stop(false);
    this.desk.recordingBytes?.controller.abort();
    this.desk.recordingBytes = null;
    try {
      const session=window.navigator?.audioSession;
      if (session?.type==='playback' && this.desk.previousSessionType!=null)
        session.type=this.desk.previousSessionType;
    } catch {}
    document.removeEventListener('visibilitychange', this._hidden);
    window.removeEventListener('pagehide', this._hiddenOnExit);
    if (this.desk.context) this.desk.master.disconnect();
  }
}
