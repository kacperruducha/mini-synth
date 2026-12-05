/* ============================================================
   Orange Squeezer sound engine, shared by the whole family (mini, medium, large).
   Every model plays through this one engine; a smaller model just has fewer controls, and every parameter
   it doesn't send keeps its neutral value from shared/params.js (load that file first), i.e. switched off.
   That's why a mini preset sounds the same on medium and large. Beyond the mini / medium voice it has:
     voice       osc 3 (also the FM modulator of osc 1 + 2), unison (1 / 2 / 4 detuned copies of osc 1 + 2),
                 hard sync of osc 2 to osc 1 (an AudioWorklet oscillator), a second filter (series or parallel)
     modulation  envelope 3, LFO 2, a mod matrix: 4 sources (LFO 2, Env 3, Mod wheel, Velocity) × 7 destinations
                 (Pitch, Osc 2 pitch, Cutoff, Filter 2 cutoff, Pulse width, FM amount, Amp), one amount per source
     effects     a chain: drive → chorus or phaser → delay → reverb, each with an on button
     playing     drum machine, 5-track step sequencer (32 steps, swing) and looper (see the sections below)
   Kept apart from the interface: the page sends every control value with Engine.set(params)
   and plays notes with Engine.noteOn / noteOff; the engine reports back through Engine.on callbacks.
   ============================================================ */
window.Engine = (() => {
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let P = {};                             // current control values from the page
const on = { keyState() {}, arpNote() {}, seqStep() {}, loopState() {} };   // callbacks: key lit / unlit, arp note (delay, length in s), sequencer step (index or -1, delay in s), looper state (state, layers)

/* ============================================================
   Audio graph
   One voice (osc 1 and osc 2 exist once per unison copy):
     osc 1 ┐  (saw / pulse / triangle / sine; pulse = saw minus a delayed saw → PWM)
     osc 2 ┤  (or a synced oscillator when Sync is on)        ← FM from osc 3 on their frequency
     osc 3 ┤  (its own level; also the FM modulator)
     sub   ┼→ mix → drive → filter 1 → filter 1b (24 dB, else all-pass) ─┬─────────────→ tremolo → amp (ADSR) → bus
     noise ┘                    └──────── (series or parallel) → filter 2 ┘
   Modulation reaches each voice through small summing buses: pitch, osc 2 pitch, cutoff, filter 2, PW, FM, amp.
   bus → drive (insert) → chorus / phaser (insert) → delay (send) + reverb (send) ┐
   drums ──────────────────────────────────────────────────────────────────────┴→ pre → master → limiter → analyser → out
   pre → looper capture;  looper layers → loopOut → master (so the loop is not recorded again)
   ============================================================ */
let ctx = null;
let bus, pre, master, analyser, noiseBuffer, bendSrc, drumBus, loopOut;
let lfo, lfoPitch, lfoFilt, lfoAmp, lfoPW;      // LFO 1 (one destination, as in medium)
let lfo2, modwSrc;                              // global sources of the mod matrix
const GMOD = {};                                // GMOD[source][destination] = gain node (global sources)
let drvPre, drvShaper, drvTone, drvPost, drvWet, drvDry;
let choLfo, choModL, choModR, choWet, choDry, phLfo, phMod, phWet, phAps = [];
let dly, dlyFbG, dlySend, revSend, revTone, conv;
let syncReady = false;
const voices = new Map();            // MIDI note → voice held on the keys (Poly)
const active = new Set();            // every sounding voice (keys, mono, arp, sequencer), oldest first
let monoVoice = null;
const monoStack = [];
let lastFreq = null;
let live = {};
const NOISE_LVL = 0.5, SUB_LVL = 0.6, PEAK = 0.24;   // sub level is for the square sub; a sine sub plays at full level
const subLevel = p => p.sub * (p.subSine ? 1 : SUB_LVL);
const DRIVE_CURVE = (() => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(2 * x) / Math.tanh(2); } return c; })();
const FX_CURVE = (() => { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(3 * x) / Math.tanh(3); } return c; })();
const driveIn = d => 0.35 * (1 + d * 10), driveOut = d => (1 / 0.35) / (1 + d * 1.5);
const maxVoices = () => ({ 1: 12, 2: 8, 4: 6 })[+P.unison || 1];

// Mod matrix: sources and destinations (ids used by the page: mx-<source>-<destination>, amount mxAmt<Source>)
const MX_SRC = ['lfo2', 'env3', 'modw', 'vel'];
const MX_DST = ['pitch', 'osc2', 'cutoff', 'filt2', 'pw', 'fm', 'amp'];
const MX_SCALE = { pitch: 1200, osc2: 2400, cutoff: 4800, filt2: 4800, pw: 0.4, fm: 1, amp: 0.5 };
const mxAmt = s => (P['mxAmt' + s[0].toUpperCase() + s.slice(1)] || 0);
const mxGain = (s, d) => P[`mx-${s}-${d}`] ? mxAmt(s) * MX_SCALE[d] : 0;

/* Hard sync: osc 2 restarts its cycle whenever osc 1 starts one (PolyBLEP saw / pulse, naive triangle / sine).
   frequency = osc 1 (master), detune = master detune in cents, slave = osc 2 above the master in cents. */
const SYNC_WORKLET = `const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
class OSSync extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [
    { name: 'frequency', defaultValue: 220, automationRate: 'a-rate' }, { name: 'detune', defaultValue: 0, automationRate: 'a-rate' },
    { name: 'slave', defaultValue: 0, automationRate: 'a-rate' }, { name: 'pw', defaultValue: 0.5, automationRate: 'k-rate' },
    { name: 'shape', defaultValue: 0, automationRate: 'k-rate' } ]; }
  constructor() { super(); this.pm = 0; this.ps = 0; this.stopAt = Infinity; this.port.onmessage = e => { this.stopAt = e.data; }; }
  process(inputs, outputs, p) {
    if (currentTime > this.stopAt) return false;
    const out = outputs[0][0], F = p.frequency, D = p.detune, S = p.slave, pw = p.pw[0], sh = Math.round(p.shape[0]);
    const kd = D.length === 1 ? Math.pow(2, D[0] / 1200) : 0, ks = S.length === 1 ? Math.pow(2, S[0] / 1200) : 0;
    for (let i = 0; i < out.length; i++) {
      const fm = (F.length > 1 ? F[i] : F[0]) * (kd || Math.pow(2, D[i] / 1200));
      const fs = fm * (ks || Math.pow(2, S[i] / 1200));
      const dm = Math.min(fm / sampleRate, 0.5), ds = Math.min(fs / sampleRate, 0.5);
      this.pm += dm; this.ps += ds;
      if (this.pm >= 1) { this.pm -= 1; this.ps = this.pm * ds / dm; }
      else if (this.ps >= 1) this.ps -= Math.floor(this.ps);
      const t = this.ps;
      let y;
      if (sh === 1) y = (t < pw ? 1 : -1) + blep(t, ds) - blep((t + 1 - pw) % 1, ds);
      else if (sh === 2) y = 4 * Math.abs(t - 0.5) - 1;
      else if (sh === 3) y = Math.sin(2 * Math.PI * t);
      else y = 2 * t - 1 - blep(t, ds);
      out[i] = y;
    }
    return true;
  }
}
registerProcessor('os-sync', OSSync);`;
const SHAPE_ID = { sawtooth: 0, pulse: 1, triangle: 2, sine: 3 };

function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };

  try {
    const url = URL.createObjectURL(new Blob([SYNC_WORKLET], { type: 'application/javascript' }));
    ctx.audioWorklet.addModule(url).then(() => { syncReady = true; }).catch(() => {});
  } catch (e) { /* no AudioWorklet: Sync does nothing */ }

  bus = G(1);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  bendSrc = ctx.createConstantSource(); bendSrc.start();
  lfo = ctx.createOscillator(); lfo.start();
  lfoPitch = G(0); lfoFilt = G(0); lfoAmp = G(0); lfoPW = G(0);
  [lfoPitch, lfoFilt, lfoAmp, lfoPW].forEach(g => lfo.connect(g));
  lfo2 = ctx.createOscillator(); lfo2.start();
  modwSrc = ctx.createConstantSource(); modwSrc.offset.value = 0; modwSrc.start();
  [['lfo2', lfo2], ['modw', modwSrc]].forEach(([s, node]) => {
    GMOD[s] = {};
    MX_DST.forEach(d => { const g = G(0); node.connect(g); GMOD[s][d] = g; });
  });

  // Drive (insert): bus → waveshaper → tone → wet, mixed with the dry signal
  const drvOut = G(1);
  drvDry = G(1); drvWet = G(0); drvPre = G(1); drvPost = G(1);
  drvShaper = ctx.createWaveShaper(); drvShaper.curve = FX_CURVE; drvShaper.oversample = '2x';
  drvTone = ctx.createBiquadFilter(); drvTone.type = 'lowpass';
  bus.connect(drvDry).connect(drvOut);
  bus.connect(drvPre).connect(drvShaper).connect(drvTone).connect(drvPost).connect(drvWet).connect(drvOut);

  // Chorus: two short delays swept in opposite directions, one per stereo side
  const fxA = G(1);
  choDry = G(1); choWet = G(0);
  const dL = ctx.createDelay(0.05), dR = ctx.createDelay(0.05);
  dL.delayTime.value = 0.012; dR.delayTime.value = 0.017;
  choLfo = ctx.createOscillator(); choLfo.start();
  choModL = G(0); choModR = G(0);
  choLfo.connect(choModL).connect(dL.delayTime); choLfo.connect(choModR).connect(dR.delayTime);
  const merger = ctx.createChannelMerger(2);
  drvOut.connect(dL).connect(merger, 0, 0); drvOut.connect(dR).connect(merger, 0, 1);
  merger.connect(choWet).connect(fxA);
  drvOut.connect(choDry).connect(fxA);
  // Phaser: six all-pass filters whose frequency an LFO sweeps; mixed with the dry signal it makes moving notches
  phLfo = ctx.createOscillator(); phLfo.type = 'triangle'; phLfo.start();
  phMod = G(0); phLfo.connect(phMod);
  phWet = G(0);
  let node = drvOut;
  phAps = [];
  for (let i = 0; i < 6; i++) {
    const ap = ctx.createBiquadFilter(); ap.type = 'allpass'; ap.frequency.value = 700; ap.Q.value = 0.6;
    phMod.connect(ap.frequency); node.connect(ap); node = ap; phAps.push(ap);
  }
  node.connect(phWet).connect(fxA);

  master = G(0.3);
  pre = G(1); pre.connect(master);
  drumBus = G(0.8); drumBus.connect(pre);
  loopOut = G(0.9); loopOut.connect(master);
  // Delay (send) with feedback
  dlySend = G(0); dly = ctx.createDelay(2); dlyFbG = G(0.35);
  fxA.connect(dlySend).connect(dly); dly.connect(dlyFbG).connect(dly); dly.connect(pre);
  // Reverb (send): convolution with a generated impulse response (decaying noise)
  revSend = G(0); revTone = ctx.createBiquadFilter(); revTone.type = 'lowpass'; conv = ctx.createConvolver();
  fxA.connect(revSend).connect(revTone).connect(conv).connect(pre);
  fxA.connect(pre);

  const limiter = ctx.createDynamicsCompressor();
  analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
  master.connect(limiter).connect(analyser).connect(ctx.destination);

  live = {}; irSize = null;
  applyParams();
}

// Reverb impulse response: stereo noise with an exponential decay (−60 dB at the end), rebuilt when Size changes
let irSize = null, irTimer = null;
function buildIR() {
  const sec = P.revSize, sr = ctx.sampleRate, n = Math.floor(sr * sec), ir = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-6.9 * i / n) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
  }
  conv.buffer = ir; irSize = sec;
}

/* LFO speed: free (Hz) or synced to the arp tempo (the Rate knob then picks a note value) */
const LFO_DIVS = [['1/1', 4], ['1/2', 2], ['1/4', 1], ['1/8', 0.5], ['1/16', 0.25]];
const divOf = rate => LFO_DIVS[Math.round(Math.min(1, Math.max(0, Math.log(rate / 0.05) / Math.log(20 / 0.05))) * (LFO_DIVS.length - 1))];
const lfoDiv = () => divOf(P.lfoRate);
const lfoHz = () => P.lfoSync ? P.arpTempo / 60 / lfoDiv()[1] : P.lfoRate;
const lfo2Hz = () => P.lfo2Sync ? P.arpTempo / 60 / divOf(P.lfo2Rate || 1)[1] : (P.lfo2Rate || 1);
const lfoAmount = () => clamp(P.lfoDepth + P.modw);   // the mod wheel adds LFO 1 depth (as in medium)
const ampDepth = () => P.lfoDest === 'amp' ? lfoAmount() * 0.5 : 0;

const voiceParams = () => ({
  wave1: P.wave1, wave2: P.wave2, pw: P.pw, osc2: P.osc2, detune: P.detune,
  oscMix: P.oscMix, sub: P.sub, subSine: P.subSine, noise: P.noise, cutoff: P.cutoff, reso: P.reso,
  ftype: P.ftype, slope24: P.slope24, drive: P.drive, ampD: ampDepth(),
  osc3Wave: P.osc3Wave || 'sawtooth', osc3: P.osc3 || 0, osc3Fine: P.osc3Fine || 0, osc3Lvl: P.osc3Lvl || 0,
  fmAmt: P.fmAmt || 0, uniSpread: P.uniSpread || 0,
  fRoute: P.fRoute || 'off', f2type: P.f2type || 'lowpass', cutoff2: P.cutoff2 || 1200, reso2: P.reso2 != null ? P.reso2 : 1, f2Env: P.f2Env !== false,
  mx: MX_SRC.map(s => MX_DST.map(d => mxGain(s, d)).join(',')).join(';'),
});

function applyParams() {
  if (!ctx) return;
  const t = ctx.currentTime, k = 0.015, S = (p, v) => p.setTargetAtTime(v, t, k);
  const shape = P.lfoShape;
  if (lfo.type !== shape) lfo.type = shape;
  S(lfo.frequency, lfoHz());
  const d = lfoAmount(), dest = P.lfoDest;
  S(lfoPitch.gain, dest === 'pitch' ? d * d * 1200 : 0);
  S(lfoFilt.gain, dest === 'filter' ? d * 4800 : 0);
  S(lfoAmp.gain, dest === 'amp' ? d * 0.5 : 0);
  S(lfoPW.gain, dest === 'pw' ? d * (P.pw - 0.03) : 0);
  const s2 = P.lfo2Shape || 'sine';
  if (lfo2.type !== s2) lfo2.type = s2;
  S(lfo2.frequency, lfo2Hz());
  S(modwSrc.offset, P.modw || 0);
  ['lfo2', 'modw'].forEach(s => MX_DST.forEach(dd => S(GMOD[s][dd].gain, mxGain(s, dd))));

  const drv = P.fxDrvOn ? (P.fxDrvMix != null ? P.fxDrvMix : 1) : 0, amt = P.fxDrv != null ? P.fxDrv : 0.4;
  S(drvPre.gain, 1 + amt * 12); S(drvPost.gain, 0.9 / (1 + amt * 2.2));
  S(drvTone.frequency, 600 * Math.pow(2, (P.fxDrvTone != null ? P.fxDrvTone : 0.6) * 5));
  S(drvWet.gain, drv); S(drvDry.gain, 1 - drv);

  const cho = P.choOn, phaser = P.modType === 'phaser';
  S(choLfo.frequency, P.choRate);
  S(choModL.gain, P.choDepth * 0.004); S(choModR.gain, -P.choDepth * 0.004);
  S(choWet.gain, cho && !phaser ? P.choMix : 0); S(phWet.gain, cho && phaser ? P.choMix : 0);
  S(choDry.gain, cho ? 1 - P.choMix * (phaser ? 0.5 : 0.4) : 1);
  S(phLfo.frequency, P.choRate * 0.5); S(phMod.gain, 200 + P.choDepth * 900);
  phAps.forEach(ap => S(ap.frequency, 300 + P.choDepth * 1200));
  S(dly.delayTime, P.dlyTime); S(dlyFbG.gain, P.dlyFb);
  S(dlySend.gain, P.dlyOn ? P.dlyMix : 0);
  S(revSend.gain, P.revOn ? P.revMix * 1.4 : 0);
  S(revTone.frequency, 800 * Math.pow(2, P.revTone * 4));
  if (P.revSize !== irSize) { clearTimeout(irTimer); irTimer = setTimeout(buildIR, irSize == null ? 0 : 150); }
  S(master.gain, P.volume * 0.5);
  S(drumBus.gain, (P.drumLvl != null ? P.drumLvl : 0.8));
  S(loopOut.gain, (P.loopLvl != null ? P.loopLvl : 0.9));
  S(bendSrc.offset, P.bend * 200 + (P.ribbon || 0) * 1200);   // wheel ±2 semitones, ribbon ±12

  const p = voiceParams();
  active.forEach(v => updateVoice(v, p, t, k));
  live = p;
}

// Live changes on sounding voices (only what changed, so an ongoing glide isn't broken)
function updateVoice(v, p, t, k) {
  const S = (prm, x) => prm.setTargetAtTime(x, t, k);
  const o1s = v.oscs.filter(o => o.role === 1), o2s = v.oscs.filter(o => o.role === 2);
  if (p.wave1 !== live.wave1) o1s.forEach(o => setWave(o, p.wave1));
  if (p.wave2 !== live.wave2) o2s.forEach(o => setWave(o, p.wave2));
  if (p.osc3Wave !== live.osc3Wave) setWave(v.o3, p.osc3Wave);
  if (p.osc2 !== live.osc2) o2s.forEach(o => o.sync ? S(o.slave, p.osc2 * 100) : oscFreqNow(o, v.f * Math.pow(2, p.osc2 / 12), t, k));
  if (p.osc3 !== live.osc3) { oscFreqNow(v.o3, v.f * Math.pow(2, p.osc3 / 12), t, k); S(v.fmBus.gain, v.o3.f * 4); }
  if (p.pw !== live.pw) v.oscs.concat(v.o3).forEach(o => o.sync ? S(o.pwP, p.pw) : S(o.dly.delayTime, p.pw / o.f));
  if (p.detune !== live.detune || p.uniSpread !== live.uniSpread) v.oscs.forEach(o => S(o.det, oscDetune(o.sync ? 1 : o.role, o.uk, p)));
  if (p.osc3Fine !== live.osc3Fine) S(v.o3.det, p.osc3Fine);
  if (p.oscMix !== live.oscMix) { S(v.mix1.gain, Math.min(1, 1 - p.oscMix)); S(v.mix2.gain, Math.min(1, 1 + p.oscMix)); }
  if (p.osc3Lvl !== live.osc3Lvl) S(v.o3Lvl.gain, p.osc3Lvl);
  if (p.fmAmt !== live.fmAmt) S(v.fmGain.gain, p.fmAmt * 4 * v.o3.f);
  if (p.sub !== live.sub || p.subSine !== live.subSine) { S(v.subGain.gain, subLevel(p)); v.sub.type = p.subSine ? 'sine' : 'square'; }
  if (p.noise !== live.noise) S(v.noiseGain.gain, p.noise * NOISE_LVL);
  if (p.cutoff !== live.cutoff) { S(v.f1.frequency, p.cutoff); S(v.f2.frequency, p.cutoff); }
  if (p.ftype !== live.ftype || p.slope24 !== live.slope24 || p.reso !== live.reso) configFilters(v, p, t, k);
  if (p.fRoute !== live.fRoute || p.f2type !== live.f2type || p.cutoff2 !== live.cutoff2 || p.reso2 !== live.reso2 || p.f2Env !== live.f2Env) configFilter2(v, p, t, k);
  if (p.drive !== live.drive) { S(v.dIn.gain, driveIn(p.drive)); S(v.dOut.gain, driveOut(p.drive)); }
  if (p.ampD !== live.ampD) S(v.trem.gain, 1 - p.ampD);
  if (p.mx !== live.mx) setVoiceMatrix(v, t, k);
}

function setWave(o, type) {
  if (o.sync) { o.shapeP.value = SHAPE_ID[type]; return; }
  const pulse = type === 'pulse';
  o.osc.type = pulse ? 'sawtooth' : type;
  o.a.gain.value = pulse ? 0.5 : 1;
  o.inv.gain.value = pulse ? -0.5 : 0;
}
// 24 dB = two filters in series (the first without resonance); 12 dB = the second one is an all-pass (changes nothing you hear)
function configFilters(v, p, t, k) {
  const set = (prm, x) => t == null ? (prm.value = x) : prm.setTargetAtTime(x, t, k);
  v.f1.type = p.ftype;
  v.f2.type = p.slope24 ? p.ftype : 'allpass';
  if (p.slope24) { set(v.f1.Q, p.ftype === 'bandpass' ? 1 : 0); set(v.f2.Q, p.reso); }
  else { set(v.f1.Q, p.reso); set(v.f2.Q, 0.7); }
  set(v.fg.gain, p.ftype === 'bandpass' ? 1 + p.reso * 0.25 : 1);   // band-pass lets through only a narrow band: make up the level
}
// Filter 2: off (filter 1 only), series (filter 1 → filter 2) or parallel (both side by side, mixed)
function configFilter2(v, p, t, k) {
  const set = (prm, x) => t == null ? (prm.value = x) : prm.setTargetAtTime(x, t, k);
  const r = p.fRoute;
  set(v.gA.gain, r === 'off' ? 1 : r === 'parallel' ? 0.7 : 0);
  set(v.gB.gain, r === 'off' ? 0 : (r === 'parallel' ? 0.7 : 1) * (p.f2type === 'bandpass' ? 1 + p.reso2 * 0.25 : 1));
  set(v.selS.gain, r === 'series' ? 1 : 0);
  set(v.selP.gain, r === 'parallel' ? 1 : 0);
  v.fB.type = p.f2type;
  set(v.fB.frequency, p.cutoff2);
  set(v.fB.Q, p.reso2);
  set(v.cutToB.gain, p.f2Env ? 1 : 0);
}
function setVoiceMatrix(v, t, k) {
  const set = (prm, x) => t == null ? (prm.value = x) : prm.setTargetAtTime(x, t, k);
  ['env3', 'vel'].forEach(s => MX_DST.forEach(d => set(v.vm[s][d].gain, mxGain(s, d))));
}

const midiToFreq = n => 440 * Math.pow(2, (n - 69) / 12);
// Detune of one oscillator copy: osc 1 and osc 2 detuned against each other, unison copies spread around them
const oscDetune = (role, uk, p) => role === 3 ? p.osc3Fine : (role === 1 ? -p.detune : p.detune) + uk * p.uniSpread;

function glideTo(prm, target, t, glide, from) {
  if (from != null) prm.setValueAtTime(from, t);
  else { prm.cancelScheduledValues(t); prm.setValueAtTime(prm.value, t); }
  if (glide > 0) prm.setTargetAtTime(target, t, glide / 4);
  else prm.setValueAtTime(target, t);
}
// One oscillator's pitch; its pulse delay follows the period (width × 1 / f)
function oscGlide(o, f, t, glide, from) {
  o.f = f;
  glideTo(o.freq, f, t, glide, from);
  if (o.sync) return;
  const pw = P.pw;
  glideTo(o.dly.delayTime, pw / f, t, glide, from != null ? pw / from : null);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function oscFreqNow(o, f, t, k) {
  o.f = f;
  o.freq.setTargetAtTime(f, t, k);
  if (o.sync) return;
  o.dly.delayTime.setTargetAtTime(P.pw / f, t, k);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function setPitch(v, f, t, glide, from) {
  v.f = f;
  const r2 = Math.pow(2, P.osc2 / 12), r3 = Math.pow(2, (P.osc3 || 0) / 12);
  v.oscs.forEach(o => {
    const r = o.role === 2 && !o.sync ? r2 : 1;   // a synced osc 2 follows osc 1's frequency (its interval is the "slave" offset)
    oscGlide(o, f * r, t, glide, from != null ? from * r : null);
  });
  oscGlide(v.o3, f * r3, t, glide, from != null ? from * r3 : null);
  v.fmBus.gain.setValueAtTime(f * r3 * 4, t);
  v.fmGain.gain.setValueAtTime((P.fmAmt || 0) * 4 * f * r3, t);
  glideTo(v.sub.frequency, f / 2, t, glide, from != null ? from / 2 : null);
}

// Envelope on an AudioParam: 0 → peak (attack) → peak × sustain (decay); offAt = release time if already known (arp, sequencer)
function envelope(prm, t, peak, A, D, S, R, offAt) {
  prm.setValueAtTime(0, t);
  if (offAt != null && offAt < t + A) prm.linearRampToValueAtTime(peak * (offAt - t) / A, offAt);
  else { prm.linearRampToValueAtTime(peak, t + A); prm.setTargetAtTime(peak * S, t + A, Math.max(D, 0.005) / 3); }
  if (offAt != null) prm.setTargetAtTime(0, offAt, R / 4);
}
function releaseEnv(prm, t, R) {
  prm.cancelScheduledValues(t);
  prm.setValueAtTime(prm.value, t);
  prm.setTargetAtTime(0, t, R / 4);
}

const UNI = { 1: [0], 2: [-0.5, 0.5], 4: [-1, -1 / 3, 1 / 3, 1] };
function makeVoice(note, vel = 1, when, offAt) {
  const t = when != null ? when : ctx.currentTime, f = midiToFreq(note), p = voiceParams(), glide = P.glide;
  while (active.size >= maxVoices()) kill(active.values().next().value);
  const hooks = [], hook = (src, dst) => { src.connect(dst); hooks.push([src, dst]); };
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const srcs = [];

  // Modulation buses of this voice (sum every source for one destination)
  const pitchBus = G(1), o2Bus = G(1), cutBus = G(1), cut2Bus = G(1), pwBus = G(1), ampMod = G(1);
  const fmBus = G(0), fmGain = G(0), cutToB = G(1);
  hook(bendSrc, pitchBus); hook(lfoPitch, pitchBus); hook(lfoFilt, cutBus); hook(lfoPW, pwBus); hook(lfoAmp, ampMod);
  const BUS = { pitch: pitchBus, osc2: o2Bus, cutoff: cutBus, filt2: cut2Bus, pw: pwBus, fm: fmBus, amp: ampMod };
  ['lfo2', 'modw'].forEach(s => MX_DST.forEach(d => hook(GMOD[s][d], BUS[d])));
  fmBus.connect(fmGain.gain);

  const mkOsc = (type, role, uk) => {
    if (role === 2 && P.sync && syncReady) {   // synced osc 2: one AudioWorklet node
      const node = new AudioWorkletNode(ctx, 'os-sync', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      const out = G(1);
      node.connect(out);
      const prm = n => node.parameters.get(n);
      const o = { sync: true, node, out, role, uk, f, freq: prm('frequency'), det: prm('detune'), slave: prm('slave'), pwP: prm('pw'), shapeP: prm('shape') };
      o.slave.value = P.osc2 * 100; o.pwP.value = P.pw; o.shapeP.value = SHAPE_ID[type];
      o.det.value = oscDetune(1, uk, p);   // follows osc 1 (the master)
      pitchBus.connect(o.det); o2Bus.connect(o.slave); fmGain.connect(o.freq);
      srcs.push({ start() {}, stop(at) { node.port.postMessage(at); } });
      return o;
    }
    const osc = ctx.createOscillator(), a = G(1), dl = ctx.createDelay(0.1), inv = G(0), out = G(1), pwMod = G(0);
    osc.connect(a).connect(out); osc.connect(dl).connect(inv).connect(out);
    pwBus.connect(pwMod); pwMod.connect(dl.delayTime);
    pitchBus.connect(osc.detune);
    if (role === 2) o2Bus.connect(osc.detune);
    if (role !== 3) fmGain.connect(osc.frequency);
    const o = { osc, a, dly: dl, inv, out, pwMod, f, role, uk, freq: osc.frequency, det: osc.detune };
    setWave(o, type);
    osc.detune.value = oscDetune(role, uk, p);
    srcs.push(osc);
    return o;
  };
  const uni = UNI[+P.unison || 1], ug = 1 / Math.sqrt(uni.length);
  const mix1 = G(Math.min(1, 1 - p.oscMix)), mix2 = G(Math.min(1, 1 + p.oscMix)), uniG = G(ug);
  const oscs = [];
  uni.forEach(uk => {
    const o1 = mkOsc(p.wave1, 1, uk), o2 = mkOsc(p.wave2, 2, uk);
    o1.out.connect(mix1); o2.out.connect(mix2);
    oscs.push(o1, o2);
  });
  const o3 = mkOsc(p.osc3Wave, 3, 0);
  const o3Lvl = G(p.osc3Lvl);
  o3.out.connect(o3Lvl);
  o3.out.connect(fmGain);   // osc 3 is the FM modulator
  const sub = ctx.createOscillator(); sub.type = p.subSine ? 'sine' : 'square';
  pitchBus.connect(sub.detune);
  const subGain = G(subLevel(p));
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
  const noiseGain = G(p.noise * NOISE_LVL);

  const mix = G(1), dIn = G(driveIn(p.drive)), shaper = ctx.createWaveShaper(), dOut = G(driveOut(p.drive));
  shaper.curve = DRIVE_CURVE; shaper.oversample = '2x';
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), fB = ctx.createBiquadFilter();
  f1.frequency.value = f2.frequency.value = p.cutoff;
  const fenv = ctx.createConstantSource(); fenv.offset.value = 0;
  fenv.connect(cutBus);
  cutBus.connect(f1.detune); cutBus.connect(f2.detune); cutBus.connect(cutToB).connect(fB.detune); cut2Bus.connect(fB.detune);
  const fg = G(1), gA = G(1), gB = G(0), selS = G(0), selP = G(0);
  const trem = G(1 - p.ampD); ampMod.connect(trem.gain);
  ampMod.gain.value = 1;
  const amp = G(0);

  mix1.connect(uniG); mix2.connect(uniG); uniG.connect(mix);
  o3Lvl.connect(mix); sub.connect(subGain).connect(mix); noise.connect(noiseGain).connect(mix);
  mix.connect(dIn).connect(shaper).connect(dOut).connect(f1).connect(f2).connect(fg);
  fg.connect(gA).connect(trem);
  fg.connect(selS).connect(fB); dOut.connect(selP).connect(fB);
  fB.connect(gB).connect(trem);
  trem.connect(amp).connect(bus);

  // Per-voice matrix sources: envelope 3 and velocity
  const env3 = ctx.createConstantSource(); env3.offset.value = 0;
  const velSrc = ctx.createConstantSource(); velSrc.offset.value = vel;
  const vm = { env3: {}, vel: {} };
  [['env3', env3], ['vel', velSrc]].forEach(([s, node]) => MX_DST.forEach(d => { const g = G(0); node.connect(g).connect(BUS[d]); vm[s][d] = g; }));

  const v = { note, f, oscs, o3, o3Lvl, mix1, mix2, sub, subGain, noiseGain, dIn, dOut, f1, f2, fg, fB, gA, gB, selS, selP, cutToB,
              fenv, env3, trem, amp, fmBus, fmGain, vm, hooks, srcs: [...srcs, sub, noise, fenv, env3, velSrc], done: false };
  configFilters(v, p);
  configFilter2(v, p);
  setVoiceMatrix(v);
  setPitch(v, f, t, glide, glide > 0 && lastFreq ? lastFreq : f);

  // Velocity: louder and a little brighter
  const R = P.aR;
  envelope(amp.gain, t, PEAK * (0.3 + 0.7 * vel) * (uni.length > 1 ? 0.85 : 1), P.aA, P.aD, P.aS, R, offAt);
  envelope(fenv.offset, t, P.fenv * (0.6 + 0.4 * vel), P.fA, P.fD, P.fS, P.fR, offAt);
  envelope(env3.offset, t, 1, P.eA || 0.01, P.eD || 0.5, P.eS || 0, P.eR || 0.5, offAt);

  srcs.forEach(s => s.start(t)); sub.start(t); noise.start(t, Math.random() * 1.5); fenv.start(t); env3.start(t); velSrc.start(t);
  if (offAt != null) { v.done = true; v.srcs.forEach(s => s.stop(offAt + Math.max(R, P.eR || 0) + 0.1)); }
  sub.onended = () => {
    active.delete(v);
    v.amp.disconnect();
    v.hooks.forEach(([s, d]) => { try { s.disconnect(d); } catch (e) {} });
  };
  active.add(v);
  lastFreq = f;
  return v;
}

function releaseVoice(v, immediate = false) {
  if (v.done) return;
  v.done = true;
  const t = ctx.currentTime, R = immediate ? 0.02 : P.aR;
  releaseEnv(v.amp.gain, t, R);
  releaseEnv(v.fenv.offset, t, immediate ? 0.02 : P.fR);
  releaseEnv(v.env3.offset, t, immediate ? 0.02 : (P.eR || 0.5));
  v.srcs.forEach(s => { try { s.stop(t + R + 0.1); } catch (e) {} });
}
// Voice stealing: past the voice limit the oldest voice fades out in a few milliseconds
function kill(v) {
  const t = ctx.currentTime;
  v.done = true;
  v.amp.gain.cancelScheduledValues(t); v.amp.gain.setValueAtTime(v.amp.gain.value, t); v.amp.gain.setTargetAtTime(0, t, 0.005);
  v.srcs.forEach(s => { try { s.stop(t + 0.05); } catch (e) {} });
  active.delete(v);
}

function noteOn(note, vel = 1) {
  initAudio();
  if (ctx.state === 'suspended') ctx.resume();
  if (P.arpOn) return arpDown(note, vel);
  if (P.mono) return monoOn(note, vel);
  if (voices.has(note)) { releaseVoice(voices.get(note), true); voices.delete(note); }
  voices.set(note, makeVoice(note, vel));
  on.keyState(note, true);
}
function noteOff(note) {
  if (!ctx) return;
  if (arp.held.includes(note)) return arpUp(note);
  const i = monoStack.indexOf(note);
  if (i >= 0) return monoOff(note, i);
  const v = voices.get(note);
  if (!v) return;
  voices.delete(note);
  on.keyState(note, false);
  releaseVoice(v);
}
// Mono: one voice, legato (envelopes don't restart while another key is held), returns to the last held key
function monoOn(note, vel) {
  const i = monoStack.indexOf(note);
  if (i >= 0) monoStack.splice(i, 1);
  monoStack.push(note);
  on.keyState(note, true);
  if (monoVoice && !monoVoice.done) { setPitch(monoVoice, midiToFreq(note), ctx.currentTime, P.glide); lastFreq = monoVoice.f; }
  else monoVoice = makeVoice(note, vel);
}
function monoOff(note, i) {
  monoStack.splice(i, 1);
  on.keyState(note, false);
  if (!monoVoice) return;
  if (!monoStack.length) { releaseVoice(monoVoice); monoVoice = null; return; }
  setPitch(monoVoice, midiToFreq(monoStack[monoStack.length - 1]), ctx.currentTime, P.glide);
  lastFreq = monoVoice.f;
}

/* ============================================================
   Arpeggiator: plays the held keys one after another in tempo.
   Notes are scheduled slightly ahead on the audio clock (ctx.currentTime), not with setTimeout,
   so the rhythm stays steady even when the page is busy.
   Hold: keys stay latched after release; a new chord (after releasing everything) replaces them.
   ============================================================ */
const arp = { held: [], latched: [], step: 0, next: 0, timer: null, vel: 1, last: null };
const ARP_RATE = { 4: 1, 8: 0.5, 16: 0.25 };
const stepDur = () => 60 / P.arpTempo * ARP_RATE[P.arpRate];
const arpPool = () => P.arpHold ? arp.latched : arp.held;
function arpSeq() {
  const base = [...new Set(arpPool())].sort((a, b) => a - b), seq = [];
  for (let o = 0; o < +P.arpRange; o++) base.forEach(n => seq.push(n + 12 * o));
  const m = P.arpMode;
  if (m === 'down') seq.reverse();
  if (m === 'updown' && seq.length > 2) return seq.concat(seq.slice(1, -1).reverse());
  return seq;
}
function arpTick() {
  const seq = arpSeq();
  if (!seq.length) return arpStop();
  while (arp.next < ctx.currentTime + 0.12) {
    let n;
    if (P.arpMode === 'random') { do n = seq[Math.floor(Math.random() * seq.length)]; while (seq.length > 1 && n === arp.last); }
    else n = seq[arp.step % seq.length];
    const dur = stepDur(), len = dur * P.arpGate;
    makeVoice(n, arp.vel, arp.next, arp.next + len);
    on.arpNote(n, arp.next - ctx.currentTime, len);
    arp.last = n; arp.step++; arp.next += dur;
  }
}
function arpStart() {
  if (arp.timer) return;
  arp.step = 0; arp.next = ctx.currentTime + 0.01;
  arp.timer = setInterval(arpTick, 25);
  arpTick();
}
function arpStop() { clearInterval(arp.timer); arp.timer = null; }
function arpDown(note, vel) {
  const hold = P.arpHold;
  if (hold && !arp.held.length) arp.latched = [];
  if (!arp.held.includes(note)) arp.held.push(note);
  if (hold && !arp.latched.includes(note)) arp.latched.push(note);
  arp.vel = vel;
  on.keyState(note, true);
  arpStart();
}
function arpUp(note) {
  arp.held = arp.held.filter(n => n !== note);
  on.keyState(note, false);
  if (!arpPool().length) arpStop();
}
function arpReset() {
  arpStop();
  arp.held.forEach(n => on.keyState(n, false));
  arp.held = []; arp.latched = [];
}

/* ============================================================
   Drum machine: four drums made from oscillators and noise (no samples), each hit scheduled at time t.
   ============================================================ */
const DRUMS = ['kick', 'snare', 'hat', 'clap'];
function hit(name, t, vel = 1) {
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const noise = () => { const n = ctx.createBufferSource(); n.buffer = noiseBuffer; return n; };
  const env = (g, peak, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); };
  const end = t + 0.6;
  if (name === 'kick') {
    const o = ctx.createOscillator(), g = G(0);
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    env(g, 1.1 * vel, 0.002, 0.42);
    o.connect(g).connect(drumBus); o.start(t); o.stop(end);
    const c = noise(), cf = ctx.createBiquadFilter(), cg = G(0);    // click of the beater
    cf.type = 'highpass'; cf.frequency.value = 3000; env(cg, 0.25 * vel, 0.001, 0.01);
    c.connect(cf).connect(cg).connect(drumBus); c.start(t); c.stop(t + 0.05);
  } else if (name === 'snare') {
    const n = noise(), f = ctx.createBiquadFilter(), g = G(0);
    f.type = 'highpass'; f.frequency.value = 1400; env(g, 0.55 * vel, 0.001, 0.2);
    n.connect(f).connect(g).connect(drumBus); n.start(t, Math.random()); n.stop(end);
    const o = ctx.createOscillator(), og = G(0);
    o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    env(og, 0.5 * vel, 0.001, 0.1);
    o.connect(og).connect(drumBus); o.start(t); o.stop(t + 0.3);
  } else if (name === 'hat') {
    const n = noise(), f = ctx.createBiquadFilter(), g = G(0);
    f.type = 'highpass'; f.frequency.value = 7500; env(g, 0.32 * vel, 0.001, 0.05);
    n.connect(f).connect(g).connect(drumBus); n.start(t, Math.random()); n.stop(t + 0.2);
  } else if (name === 'clap') {
    const n = noise(), f = ctx.createBiquadFilter(), g = G(0);
    f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.9;
    g.gain.setValueAtTime(0, t);
    [0, 0.011, 0.022].forEach(d => { g.gain.setValueAtTime(0.8 * vel, t + d); g.gain.setTargetAtTime(0, t + d + 0.001, 0.003); });
    g.gain.setValueAtTime(0.6 * vel, t + 0.033); g.gain.setTargetAtTime(0, t + 0.034, 0.05);
    n.connect(f).connect(g).connect(drumBus); n.start(t, Math.random()); n.stop(end);
  }
}

/* ============================================================
   Step sequencer: a synth track (note + on / off per step) and four drum tracks (on / off per step),
   up to 32 steps, swing on the off-beats, tempo from the arp's Tempo knob (one clock for all).
   Scheduled ahead on the audio clock like the arpeggiator. Steps come from the page (Engine.seqSteps / seqDrums);
   length, rate, gate, swing and track on / off are controls (P.seqLen, seqRate, seqGate, seqSwing, tSynth, tKick…).
   ============================================================ */
const seq = { steps: [], drums: {}, step: 0, next: 0, timer: null, transpose: 0 };
const SEQ_RATE = { 8: 0.5, 16: 0.25 };
const seqDur = () => 60 / P.arpTempo * SEQ_RATE[P.seqRate || 16];
function seqTick() {
  const len = +P.seqLen || 16;
  while (seq.next < ctx.currentTime + 0.12) {
    const i = seq.step % len, dur = seqDur();
    const t = seq.next + (seq.step % 2 ? (P.seqSwing || 0) * dur * 0.5 : 0);   // swing delays every second step
    const s = seq.steps[i];
    if (s && s.on && P.tSynth !== false) makeVoice(s.n + seq.transpose, 0.85, t, t + dur * P.seqGate);
    DRUMS.forEach(d => { const tr = seq.drums[d]; if (tr && tr[i] && P['t' + d[0].toUpperCase() + d.slice(1)] !== false) hit(d, t, tr[i] === 2 ? 1 : 0.75); });
    on.seqStep(i, t - ctx.currentTime);
    seq.step++; seq.next += dur;
  }
}
function seqPlay(run) {
  if (!run) { clearInterval(seq.timer); seq.timer = null; on.seqStep(-1, 0); return; }
  initAudio();
  if (ctx.state === 'suspended') ctx.resume();
  if (seq.timer) return;
  seq.step = 0; seq.next = ctx.currentTime + 0.05;
  seq.timer = setInterval(seqTick, 25);
  seqTick();
}
// Time of the next bar line on the sequencer clock (or "now" when it isn't running)
function nextBar() {
  const now = ctx.currentTime + 0.03;
  if (!seq.timer) return now;
  const spb = (+P.seqRate || 16) === 16 ? 16 : 8, dur = seqDur();
  let k = Math.ceil(seq.step / spb) * spb, t = seq.next + (k - seq.step) * dur;
  while (t < now) t += spb * dur;
  return t;
}

/* ============================================================
   Looper: records what you play (synth + drums, before the master volume) for 1, 2 or 4 bars,
   then plays it in a loop. Rec again = overdub one more layer on the next pass; Undo removes the last layer.
   It starts on the next bar line when the sequencer runs, so loop and pattern stay in step.
   Capture: an AudioWorklet from a Blob (works from file:// too), ScriptProcessor as a fallback.
   States: empty → rec (waiting / recording the first take) → play ⇄ dub (overdub) ; stop (layers kept).
   ============================================================ */
const LOOP_WORKLET = `class OSLoop extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.port.onmessage = e => { this.on = e.data; }; }
  process(inputs) { const i = inputs[0]; if (this.on && i && i.length) this.port.postMessage({ t: currentTime, l: i[0].slice(), r: (i[1] || i[0]).slice() }); return true; }
}
registerProcessor('os-loop', OSLoop);`;
const loop = { state: 'empty', len: 0, origin: 0, layers: [], srcs: [], blocks: [], recStart: 0, recEnd: 0, timer: null, node: null, ready: null, capture: null };

function loopCapture() {   // build the capture node once (a promise)
  if (loop.ready) return loop.ready;
  const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
  const onBlock = (t, l, r) => { if (loop.state === 'rec' || loop.state === 'dub') loop.blocks.push({ t, l, r }); };
  loop.ready = (async () => {
    try {
      const url = URL.createObjectURL(new Blob([LOOP_WORKLET], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, 'os-loop', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      node.port.onmessage = e => onBlock(e.data.t, e.data.l, e.data.r);
      loop.capture = on => node.port.postMessage(on);
      loop.node = node;
    } catch (e) {
      const node = ctx.createScriptProcessor(2048, 2, 2);
      node.onaudioprocess = e => onBlock(e.playbackTime, e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice());
      loop.capture = () => {};
      loop.node = node;
    }
    pre.connect(loop.node); loop.node.connect(sink);
  })();
  return loop.ready;
}
const loopEmit = () => on.loopState(loop.state, loop.layers.length);
function loopPlayLayer(buf, i) {   // start one layer in phase with the loop's origin
  const t = ctx.currentTime + 0.02, s = ctx.createBufferSource();
  s.buffer = buf; s.loop = true; s.connect(loopOut);
  s.start(t, ((t - loop.origin) % loop.len + loop.len) % loop.len);
  loop.srcs[i] = s;
}
function loopFinish() {   // the take is complete: turn the captured blocks into one buffer of exactly len seconds
  const sr = ctx.sampleRate, n = Math.round(loop.len * sr), buf = ctx.createBuffer(2, n, sr);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  loop.blocks.forEach(b => {
    const off = Math.round((b.t - loop.recStart) * sr);
    for (let k = 0; k < b.l.length; k++) { const j = off + k; if (j >= 0 && j < n) { L[j] = b.l[k]; R[j] = b.r[k]; } }
  });
  loop.blocks = [];
  if (loop.capture) loop.capture(false);
  if (loop.state === 'rec') loop.origin = loop.recStart;
  loop.layers.push(buf);
  loopPlayLayer(buf, loop.layers.length - 1);
  loop.state = 'play';
  loopEmit();
}
function loopWatch() {
  clearInterval(loop.timer);
  loop.timer = setInterval(() => {
    const last = loop.blocks[loop.blocks.length - 1];
    if ((last && last.t + last.l.length / ctx.sampleRate >= loop.recEnd) || ctx.currentTime > loop.recEnd + 0.4) { clearInterval(loop.timer); loopFinish(); }
  }, 20);
}
async function loopRec() {
  initAudio();
  if (ctx.state === 'suspended') ctx.resume();
  await loopCapture();
  if (loop.state === 'rec' || loop.state === 'dub') return;
  if (loop.state === 'stop') loopPlay();
  if (loop.state === 'empty') {
    loop.len = (+P.loopBars || 2) * 4 * 60 / P.arpTempo;
    loop.recStart = nextBar();
    loop.state = 'rec';
  } else {                      // overdub: the whole next pass of the loop
    const now = ctx.currentTime + 0.03;
    loop.recStart = loop.origin + Math.ceil((now - loop.origin) / loop.len) * loop.len;
    loop.state = 'dub';
  }
  loop.recEnd = loop.recStart + loop.len;
  loop.blocks = [];
  if (loop.capture) loop.capture(true);
  loopWatch();
  loopEmit();
}
function loopStopSrcs() { loop.srcs.forEach(s => { try { s.stop(); } catch (e) {} }); loop.srcs = []; }
function loopStop() {
  if (loop.state === 'empty') return;
  clearInterval(loop.timer);
  if (loop.capture) loop.capture(false);
  loop.blocks = [];
  loopStopSrcs();
  loop.state = loop.layers.length ? 'stop' : 'empty';
  loopEmit();
}
function loopPlay() {
  if (!loop.layers.length || loop.state === 'play' || loop.state === 'dub') return;
  initAudio();
  loop.origin = nextBar();
  loop.layers.forEach((b, i) => {
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(loopOut); s.start(loop.origin); loop.srcs[i] = s;
  });
  loop.state = 'play';
  loopEmit();
}
function loopUndo() {
  if (loop.state === 'rec' || loop.state === 'dub') return loopStop();
  if (!loop.layers.length) return;
  loop.layers.pop();
  const s = loop.srcs.pop(); if (s) try { s.stop(); } catch (e) {}
  if (!loop.layers.length) loop.state = 'empty';
  loopEmit();
}
function loopClear() { loopStop(); loop.layers = []; loop.state = 'empty'; loopEmit(); }
function loopPos() {   // 0..1 position in the loop (for the page's progress bar); < 0 = waiting for the bar line
  if (!ctx || !loop.len) return 0;
  const now = ctx.currentTime;
  if (loop.state === 'rec') return (now - loop.recStart) / loop.len;
  if (loop.state === 'play' || loop.state === 'dub') return (((now - loop.origin) % loop.len) + loop.len) % loop.len / loop.len;
  return 0;
}

const FALLBACK = window.OS_PARAMS ? { ...OS_PARAMS.NEUTRAL, ...OS_PARAMS.PLAYING } : {};
function set(params) { P = { ...FALLBACK, ...params }; applyParams(); }
// Release every note the engine holds (keys, mono stack, arp keys); arp keys latched by Hold stay
function releaseAll() { [...voices.keys(), ...monoStack, ...arp.held].forEach(n => noteOff(n)); }
// Hold switched off: forget latched keys, stop if nothing is pressed
function unlatch() { arp.latched = []; if (!arp.held.length) arpStop(); }

return {
  set, noteOn, noteOff, releaseAll, arpReset, unlatch, on, init: initAudio,
  seqPlay, seqSteps(steps) { seq.steps = steps; }, seqDrums(d) { seq.drums = d; }, seqTranspose(st) { seq.transpose = st; },
  hit(name, vel) { initAudio(); if (ctx.state === 'suspended') ctx.resume(); hit(name, ctx.currentTime + 0.005, vel); },
  loopRec, loopStop, loopPlay, loopUndo, loopClear,
  get loopState() { return loop.state; }, get loopLayers() { return loop.layers.length; }, get loopPos() { return loopPos(); }, get loopLen() { return loop.len; },
  get seqPlaying() { return !!seq.timer; },
  get analyser() { return analyser; },
  get ctx() { return ctx; },
  get activeCount() { return active.size; },
};
})();
