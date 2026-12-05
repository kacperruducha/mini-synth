/* ============================================================
   Medium Synth (Orange Squeezer medium) sound engine. Sync (osc 2 synced to osc 1) uses an AudioWorklet oscillator.
   Kept apart from the interface: the page sends every control value with Engine.set(params)
   and plays notes with Engine.noteOn / noteOff; the engine reports back through Engine.on callbacks.
   This seam lets the engine be replaced later (e.g. by shared DSP code for a plugin) without touching the UI.
   Params = { [control id or radio name]: number | string | boolean }, see readParams() in index.html.
   ============================================================ */
window.Engine = (() => {
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let P = {};                             // current control values from the page
const on = { keyState() {}, arpNote() {}, seqStep() {} };   // callbacks: key lit / unlit, arp note (delay in s, length in s), sequencer step (index or -1, delay in s)

/* ============================================================
   Audio engine (Web Audio API)
   One voice:
     osc 1 ┐ (each: saw / pulse / triangle / sine; pulse = saw minus a delayed saw, delay = width × period → PWM)
     osc 2 ┼→ mix → drive (waveshaper) → filter 1 → filter 2 (24 dB, otherwise all-pass) → tremolo → amp (ADSR) → bus
     sub   ┤        filter cutoff: + filter envelope (ADSR) + LFO (cents on `detune`)
     noise ┘
   Global: LFO → one gain per destination (pitch / filter / amp / pulse width), pitch wheel → every oscillator's detune.
   bus → chorus (insert, stereo) → delay (send) + reverb (send) → master → limiter → analyser → output
   ============================================================ */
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
let syncReady = false;
let ctx = null;
let bus, master, analyser, noiseBuffer, bendSrc;
let lfo, lfoPitch, lfoFilt, lfoAmp, lfoPW;
let choLfo, choModL, choModR, choWet, choDry, dly, dlyFbG, dlySend, revSend, revTone, conv;
const voices = new Map();            // MIDI note → voice held on the keys (Poly)
const active = new Set();            // every sounding voice (keys, mono, arp), oldest first
let monoVoice = null;
const monoStack = [];
let lastFreq = null;
let live = {};
const MAX_VOICES = 12, NOISE_LVL = 0.5, SUB_LVL = 0.6, PEAK = 0.24;
const DRIVE_CURVE = (() => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(2 * x) / Math.tanh(2); } return c; })();
const driveIn = d => 0.35 * (1 + d * 10), driveOut = d => (1 / 0.35) / (1 + d * 1.5);

function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  try {   // hard sync oscillator (an AudioWorklet); until it loads, or without AudioWorklet, Sync does nothing
    const url = URL.createObjectURL(new Blob([SYNC_WORKLET], { type: 'application/javascript' }));
    ctx.audioWorklet.addModule(url).then(() => { syncReady = true; }).catch(() => {});
  } catch (e) {}

  bus = G(1);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  bendSrc = ctx.createConstantSource(); bendSrc.start();
  lfo = ctx.createOscillator(); lfo.start();
  lfoPitch = G(0); lfoFilt = G(0); lfoAmp = G(0); lfoPW = G(0);
  [lfoPitch, lfoFilt, lfoAmp, lfoPW].forEach(g => lfo.connect(g));

  // Chorus: two short delays swept in opposite directions, one per stereo side
  const fxA = G(1);
  choDry = G(1); choWet = G(0);
  const dL = ctx.createDelay(0.05), dR = ctx.createDelay(0.05);
  dL.delayTime.value = 0.012; dR.delayTime.value = 0.017;
  choLfo = ctx.createOscillator(); choLfo.start();
  choModL = G(0); choModR = G(0);
  choLfo.connect(choModL).connect(dL.delayTime); choLfo.connect(choModR).connect(dR.delayTime);
  const merger = ctx.createChannelMerger(2);
  bus.connect(dL).connect(merger, 0, 0); bus.connect(dR).connect(merger, 0, 1);
  merger.connect(choWet).connect(fxA);
  bus.connect(choDry).connect(fxA);

  master = G(0.3);
  // Delay (send) with feedback
  dlySend = G(0); dly = ctx.createDelay(2); dlyFbG = G(0.35);
  fxA.connect(dlySend).connect(dly); dly.connect(dlyFbG).connect(dly); dly.connect(master);
  // Reverb (send): convolution with a generated impulse response (decaying noise)
  revSend = G(0); revTone = ctx.createBiquadFilter(); revTone.type = 'lowpass'; conv = ctx.createConvolver();
  fxA.connect(revSend).connect(revTone).connect(conv).connect(master);
  fxA.connect(master);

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
const lfoDiv = () => LFO_DIVS[Math.round(Math.min(1, Math.max(0, Math.log(P.lfoRate / 0.05) / Math.log(20 / 0.05))) * (LFO_DIVS.length - 1))];
const lfoHz = () => P.lfoSync ? P.arpTempo / 60 / lfoDiv()[1] : P.lfoRate;
const lfoAmount = () => clamp(P.lfoDepth + P.modw);   // the mod wheel adds LFO depth
const ampDepth = () => P.lfoDest === 'amp' ? lfoAmount() * 0.5 : 0;

const voiceParams = () => ({
  wave1: P.wave1, wave2: P.wave2, pw: P.pw, osc2: P.osc2, detune: P.detune,
  oscMix: P.oscMix, sub: P.sub, noise: P.noise, cutoff: P.cutoff, reso: P.reso,
  ftype: P.ftype, slope24: P.slope24, drive: P.drive, ampD: ampDepth(),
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

  const cho = P.choOn;
  S(choLfo.frequency, P.choRate);
  S(choModL.gain, P.choDepth * 0.004); S(choModR.gain, -P.choDepth * 0.004);
  S(choWet.gain, cho ? P.choMix : 0); S(choDry.gain, cho ? 1 - P.choMix * 0.4 : 1);
  S(dly.delayTime, P.dlyTime); S(dlyFbG.gain, P.dlyFb);
  S(dlySend.gain, P.dlyOn ? P.dlyMix : 0);
  S(revSend.gain, P.revOn ? P.revMix * 1.4 : 0);
  S(revTone.frequency, 800 * Math.pow(2, P.revTone * 4));
  if (P.revSize !== irSize) { clearTimeout(irTimer); irTimer = setTimeout(buildIR, irSize == null ? 0 : 150); }
  S(master.gain, P.volume * 0.5);
  S(bendSrc.offset, P.bend * 200);   // ±2 semitones

  const p = voiceParams();
  active.forEach(v => updateVoice(v, p, t, k));
  live = p;
}

// Live changes on sounding voices (only what changed, so an ongoing glide isn't broken)
function updateVoice(v, p, t, k) {
  const S = (prm, x) => prm.setTargetAtTime(x, t, k);
  if (p.wave1 !== live.wave1) setWave(v.o1, p.wave1);
  if (p.wave2 !== live.wave2) setWave(v.o2, p.wave2);
  if (p.osc2 !== live.osc2) { if (v.o2.sync) S(v.o2.slave, p.osc2 * 100); else oscFreqNow(v.o2, v.f * Math.pow(2, p.osc2 / 12), t, k); }
  if (p.pw !== live.pw) [v.o1, v.o2].forEach(o => o.sync ? S(o.pwP, p.pw) : S(o.dly.delayTime, p.pw / o.f));
  if (p.detune !== live.detune) { S(v.o1.osc.detune, -p.detune); S(v.o2.osc.detune, v.o2.sync ? -p.detune : p.detune); }
  if (p.oscMix !== live.oscMix) { S(v.o1.out.gain, Math.min(1, 1 - p.oscMix)); S(v.o2.out.gain, Math.min(1, 1 + p.oscMix)); }
  if (p.sub !== live.sub) S(v.subGain.gain, p.sub * SUB_LVL);
  if (p.noise !== live.noise) S(v.noiseGain.gain, p.noise * NOISE_LVL);
  if (p.cutoff !== live.cutoff) { S(v.f1.frequency, p.cutoff); S(v.f2.frequency, p.cutoff); }
  if (p.ftype !== live.ftype || p.slope24 !== live.slope24 || p.reso !== live.reso) configFilters(v, p, t, k);
  if (p.drive !== live.drive) { S(v.dIn.gain, driveIn(p.drive)); S(v.dOut.gain, driveOut(p.drive)); }
  if (p.ampD !== live.ampD) S(v.trem.gain, 1 - p.ampD);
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

const midiToFreq = n => 440 * Math.pow(2, (n - 69) / 12);

function glideTo(prm, target, t, glide, from) {
  if (from != null) prm.setValueAtTime(from, t);
  else { prm.cancelScheduledValues(t); prm.setValueAtTime(prm.value, t); }
  if (glide > 0) prm.setTargetAtTime(target, t, glide / 4);
  else prm.setValueAtTime(target, t);
}
// One oscillator's pitch; its pulse delay follows the period (width × 1 / f)
function oscGlide(o, f, t, glide, from) {
  const pw = P.pw;
  o.f = f;
  glideTo(o.osc.frequency, f, t, glide, from);
  if (o.sync) return;
  glideTo(o.dly.delayTime, pw / f, t, glide, from != null ? pw / from : null);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function oscFreqNow(o, f, t, k) {
  o.f = f;
  o.osc.frequency.setTargetAtTime(f, t, k);
  if (o.sync) return;
  o.dly.delayTime.setTargetAtTime(P.pw / f, t, k);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function setPitch(v, f, t, glide, from) {
  v.f = f;
  const r2 = v.o2.sync ? 1 : Math.pow(2, P.osc2 / 12);   // a synced osc 2 runs at osc 1's frequency; its interval is the "slave" offset
  oscGlide(v.o1, f, t, glide, from);
  oscGlide(v.o2, f * r2, t, glide, from != null ? from * r2 : null);
  glideTo(v.sub.frequency, f / 2, t, glide, from != null ? from / 2 : null);
}

// Envelope on an AudioParam: 0 → peak (attack) → peak × sustain (decay); offAt = release time if already known (arp)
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

function makeVoice(note, vel = 1, when, offAt) {
  const t = when != null ? when : ctx.currentTime, f = midiToFreq(note), p = voiceParams(), glide = P.glide;
  if (active.size >= MAX_VOICES) kill(active.values().next().value);
  const hooks = [], hook = (src, dst) => { src.connect(dst); hooks.push([src, dst]); };
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };

  const mkOsc = (type, sync) => {
    if (sync) {   // osc 2 synced to osc 1: one AudioWorklet node (frequency + detune = osc 1, slave = interval in cents)
      const node = new AudioWorkletNode(ctx, 'os-sync', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      const out = G(1), prm = n => node.parameters.get(n);
      node.connect(out);
      const osc = { frequency: prm('frequency'), detune: prm('detune'), start() {}, stop(at) { node.port.postMessage(at); } };
      const o = { sync: true, osc, out, f, slave: prm('slave'), pwP: prm('pw'), shapeP: prm('shape') };
      o.slave.value = P.osc2 * 100; o.pwP.value = P.pw;
      hook(bendSrc, osc.detune); hook(lfoPitch, osc.detune);
      setWave(o, type);
      return o;
    }
    const osc = ctx.createOscillator(), a = G(1), dl = ctx.createDelay(0.1), inv = G(0), out = G(1), pwMod = G(0);
    osc.connect(a).connect(out); osc.connect(dl).connect(inv).connect(out);
    hook(lfoPW, pwMod); pwMod.connect(dl.delayTime);
    hook(bendSrc, osc.detune); hook(lfoPitch, osc.detune);
    const o = { osc, a, dly: dl, inv, out, pwMod, f };
    setWave(o, type);
    return o;
  };
  const o1 = mkOsc(p.wave1), o2 = mkOsc(p.wave2, P.sync && syncReady);
  o1.osc.detune.value = -p.detune; o2.osc.detune.value = o2.sync ? -p.detune : p.detune;      // detuned against each other = "fatter"
  o1.out.gain.value = Math.min(1, 1 - p.oscMix); o2.out.gain.value = Math.min(1, 1 + p.oscMix);
  const sub = ctx.createOscillator(); sub.type = 'square';
  hook(bendSrc, sub.detune); hook(lfoPitch, sub.detune);
  const subGain = G(p.sub * SUB_LVL);
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
  const noiseGain = G(p.noise * NOISE_LVL);

  const mix = G(1), dIn = G(driveIn(p.drive)), shaper = ctx.createWaveShaper(), dOut = G(driveOut(p.drive));
  shaper.curve = DRIVE_CURVE; shaper.oversample = '2x';
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
  f1.frequency.value = f2.frequency.value = p.cutoff;
  const fenv = ctx.createConstantSource(); fenv.offset.value = 0;
  fenv.connect(f1.detune); fenv.connect(f2.detune);
  hook(lfoFilt, f1.detune); hook(lfoFilt, f2.detune);
  const fg = G(1);                       // filter level make-up (band-pass)
  const trem = G(1 - p.ampD); hook(lfoAmp, trem.gain);
  const amp = G(0);

  o1.out.connect(mix); o2.out.connect(mix); sub.connect(subGain).connect(mix); noise.connect(noiseGain).connect(mix);
  mix.connect(dIn).connect(shaper).connect(dOut).connect(f1).connect(f2).connect(fg).connect(trem).connect(amp).connect(bus);

  const v = { note, f, o1, o2, sub, subGain, noiseGain, dIn, dOut, f1, f2, fg, fenv, trem, amp, hooks,
              srcs: [o1.osc, o2.osc, sub, noise, fenv], done: false };
  configFilters(v, p);
  setPitch(v, f, t, glide, glide > 0 && lastFreq ? lastFreq : f);

  // Velocity: louder and a little brighter
  const R = P.aR;
  envelope(amp.gain, t, PEAK * (0.3 + 0.7 * vel), P.aA, P.aD, P.aS, R, offAt);
  envelope(fenv.offset, t, P.fenv * (0.6 + 0.4 * vel), P.fA, P.fD, P.fS, P.fR, offAt);

  o1.osc.start(t); o2.osc.start(t); sub.start(t); noise.start(t, Math.random() * 1.5); fenv.start(t);
  if (offAt != null) { v.done = true; v.srcs.forEach(s => s.stop(offAt + R + 0.1)); }
  o1.osc.onended = () => {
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
  v.srcs.forEach(s => { try { s.stop(t + R + 0.1); } catch (e) {} });
}
// Voice stealing: past MAX_VOICES the oldest voice fades out in a few milliseconds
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
   Step sequencer: up to 16 steps (note + on / off), tempo from the arp's Tempo knob (one clock for all).
   Scheduled ahead on the audio clock like the arpeggiator. Steps come from the page (Engine.seqSteps);
   length, rate and gate are controls (P.seqLen, P.seqRate, P.seqGate). Keys can transpose it (seqTranspose).
   ============================================================ */
const seq = { steps: [], step: 0, next: 0, timer: null, transpose: 0 };
const SEQ_RATE = { 8: 0.5, 16: 0.25 };
function seqTick() {
  const len = +P.seqLen || 16;
  while (seq.next < ctx.currentTime + 0.12) {
    const i = seq.step % len, s = seq.steps[i], dur = 60 / P.arpTempo * SEQ_RATE[P.seqRate || 16];
    if (s && s.on) makeVoice(s.n + seq.transpose, 0.85, seq.next, seq.next + dur * P.seqGate);
    on.seqStep(i, seq.next - ctx.currentTime);
    seq.step++; seq.next += dur;
  }
}
function seqPlay(run) {
  if (!run) { clearInterval(seq.timer); seq.timer = null; on.seqStep(-1, 0); return; }
  initAudio();
  if (ctx.state === 'suspended') ctx.resume();
  if (seq.timer) return;
  seq.step = 0; seq.next = ctx.currentTime + 0.03;
  seq.timer = setInterval(seqTick, 25);
  seqTick();
}

function set(params) { P = params; applyParams(); }
// Release every note the engine holds (keys, mono stack, arp keys); arp keys latched by Hold stay
function releaseAll() { [...voices.keys(), ...monoStack, ...arp.held].forEach(n => noteOff(n)); }
// Hold switched off: forget latched keys, stop if nothing is pressed
function unlatch() { arp.latched = []; if (!arp.held.length) arpStop(); }

return {
  set, noteOn, noteOff, releaseAll, arpReset, unlatch, on, init: initAudio,
  seqPlay, seqSteps(steps) { seq.steps = steps; }, seqTranspose(st) { seq.transpose = st; },
  get seqPlaying() { return !!seq.timer; },
  get analyser() { return analyser; },
  get ctx() { return ctx; },
  get activeCount() { return active.size; },
};
})();
