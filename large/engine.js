/* ============================================================
   Orange Squeezer large sound engine: the medium engine (same voice, arp, effects)
   plus a drum machine (4 synthesized drums), a multi-track step sequencer (synth + drums, up to 32 steps, swing)
   and a looper (records what you play in bars on the sequencer's clock, overdub layers, undo).
   Kept apart from the interface: the page sends every control value with Engine.set(params)
   and plays notes with Engine.noteOn / noteOff; the engine reports back through Engine.on callbacks.
   This seam lets the engine be replaced later (e.g. by shared DSP code for a plugin) without touching the UI.
   Params = { [control id or radio name]: number | string | boolean }, see readParams() in index.html.
   ============================================================ */
window.Engine = (() => {
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let P = {};                             // current control values from the page
const on = { keyState() {}, arpNote() {}, seqStep() {}, loopState() {} };   // callbacks: key lit / unlit, arp note (delay, length in s), sequencer step (index or -1, delay in s), looper state (state, layers)

/* ============================================================
   Audio engine (Web Audio API)
   One voice:
     osc 1 ┐ (each: saw / pulse / triangle / sine; pulse = saw minus a delayed saw, delay = width × period → PWM)
     osc 2 ┼→ mix → drive (waveshaper) → filter 1 → filter 2 (24 dB, otherwise all-pass) → tremolo → amp (ADSR) → bus
     sub   ┤        filter cutoff: + filter envelope (ADSR) + LFO (cents on `detune`)
     noise ┘
   Global: LFO → one gain per destination (pitch / filter / amp / pulse width), pitch wheel → every oscillator's detune.
   bus → chorus (insert, stereo) → delay (send) + reverb (send) ┐
   drums ─────────────────────────────────────────────────────┴→ pre → master → limiter → analyser → output
   pre → looper capture;  looper layers → loopOut → master (so the loop is not recorded again)
   ============================================================ */
let ctx = null;
let bus, pre, master, analyser, noiseBuffer, bendSrc, drumBus, loopOut;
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
  S(drumBus.gain, (P.drumLvl != null ? P.drumLvl : 0.8));
  S(loopOut.gain, (P.loopLvl != null ? P.loopLvl : 0.9));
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
  if (p.osc2 !== live.osc2) oscFreqNow(v.o2, v.f * Math.pow(2, p.osc2 / 12), t, k);
  if (p.pw !== live.pw) [v.o1, v.o2].forEach(o => S(o.dly.delayTime, p.pw / o.f));
  if (p.detune !== live.detune) { S(v.o1.osc.detune, -p.detune); S(v.o2.osc.detune, p.detune); }
  if (p.oscMix !== live.oscMix) { S(v.o1.out.gain, Math.min(1, 1 - p.oscMix)); S(v.o2.out.gain, Math.min(1, 1 + p.oscMix)); }
  if (p.sub !== live.sub) S(v.subGain.gain, p.sub * SUB_LVL);
  if (p.noise !== live.noise) S(v.noiseGain.gain, p.noise * NOISE_LVL);
  if (p.cutoff !== live.cutoff) { S(v.f1.frequency, p.cutoff); S(v.f2.frequency, p.cutoff); }
  if (p.ftype !== live.ftype || p.slope24 !== live.slope24 || p.reso !== live.reso) configFilters(v, p, t, k);
  if (p.drive !== live.drive) { S(v.dIn.gain, driveIn(p.drive)); S(v.dOut.gain, driveOut(p.drive)); }
  if (p.ampD !== live.ampD) S(v.trem.gain, 1 - p.ampD);
}

function setWave(o, type) {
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
  glideTo(o.dly.delayTime, pw / f, t, glide, from != null ? pw / from : null);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function oscFreqNow(o, f, t, k) {
  o.f = f;
  o.osc.frequency.setTargetAtTime(f, t, k);
  o.dly.delayTime.setTargetAtTime(P.pw / f, t, k);
  o.pwMod.gain.setValueAtTime(1 / f, t);
}
function setPitch(v, f, t, glide, from) {
  v.f = f;
  const r2 = Math.pow(2, P.osc2 / 12);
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

  const mkOsc = type => {
    const osc = ctx.createOscillator(), a = G(1), dl = ctx.createDelay(0.1), inv = G(0), out = G(1), pwMod = G(0);
    osc.connect(a).connect(out); osc.connect(dl).connect(inv).connect(out);
    hook(lfoPW, pwMod); pwMod.connect(dl.delayTime);
    hook(bendSrc, osc.detune); hook(lfoPitch, osc.detune);
    const o = { osc, a, dly: dl, inv, out, pwMod, f };
    setWave(o, type);
    return o;
  };
  const o1 = mkOsc(p.wave1), o2 = mkOsc(p.wave2);
  o1.osc.detune.value = -p.detune; o2.osc.detune.value = p.detune;      // detuned against each other = "fatter"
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

function set(params) { P = params; applyParams(); }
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
