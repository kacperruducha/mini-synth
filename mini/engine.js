/* ============================================================
   Mini Synth (Orange Squeezer mini) sound engine.
   Kept apart from the interface: the page sends every control value with Engine.set(params)
   and plays notes with Engine.noteOn / noteOff; the engine reports back through Engine.on callbacks.
   This seam lets the engine be replaced later (e.g. by shared DSP code for a plugin) without touching the UI.
   Params = { [control id or radio name]: number | string }, see readParams() in index.html.
   ============================================================ */
window.Engine = (() => {
let P = {};                             // current control values from the page
const on = { keyState() {} };           // callback: key lit / unlit

/* ============================================================
   Audio engine (Web Audio API)
   Graph of a single voice:
     [osc1 + osc2 (interval, detune ±) + sub (−1 oct) + noise] → voice filter → amp (ADSR) → bus
   Each voice has its own filter, because it has its own envelope (Env Amt / Env Decay).
   The LFO modulates the `detune` of every voice's filter (a shared lfoGain connected to each).
   bus ┬→ dry ─────────────────────┬→ master → limiter → analyser → output
       └→ delay ⟲ feedback → wet ──┘
   ============================================================ */
let ctx = null;
let bus, master, delay, feedbackGain, wetGain, dryGain, analyser, lfo, lfoGain, noiseBuffer;
const voices = new Map();            // MIDI note → active voice (Poly mode)
let monoVoice = null;                // the single voice in Mono mode
const monoStack = [];                // held keys in Mono mode (the last one sounds)
let lastFreq = null;                 // frequency of the last note: glide starts from here
let live = {};                       // last applied voice parameters (live changes)
const NOISE_LVL = 0.5;               // noise has more energy than an oscillator, so we turn it down


function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  bus = ctx.createGain();

  lfo = ctx.createOscillator();
  lfoGain = ctx.createGain();
  lfo.connect(lfoGain);              // each voice connects it to its own filter
  lfo.start();

  // White noise: 2 s buffer, looped in each voice from a random offset
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuffer.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  dryGain = ctx.createGain();
  wetGain = ctx.createGain();
  delay = ctx.createDelay(1.5);
  feedbackGain = ctx.createGain();
  bus.connect(dryGain);
  bus.connect(delay);
  delay.connect(feedbackGain).connect(delay);   // feedback loop
  delay.connect(wetGain);

  master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor(); // protects against clipping on chords
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;

  dryGain.connect(master);
  wetGain.connect(master);
  master.connect(limiter).connect(analyser).connect(ctx.destination);

  live = {};
  applyParams();
}

const allVoices = () => monoVoice ? [...voices.values(), monoVoice] : [...voices.values()];
const osc2Ratio = () => Math.pow(2, P.osc2 / 12);

// Parameters changed live: global ones (LFO, delay, volume) and those of held notes (waveform, tuning, filter…)
function applyParams() {
  if (!ctx) return;
  const t = ctx.currentTime, k = 0.015;   // short smoothing time to avoid clicks
  lfo.frequency.setTargetAtTime(P.lfoRate, t, k);
  lfoGain.gain.setTargetAtTime(P.lfoDepth, t, k);
  delay.delayTime.setTargetAtTime(P.delayTime, t, k);
  feedbackGain.gain.setTargetAtTime(P.feedback, t, k);
  wetGain.gain.setTargetAtTime(P.mix, t, k);
  dryGain.gain.setTargetAtTime(1 - P.mix * 0.5, t, k);
  master.gain.setTargetAtTime(P.volume * 0.5, t, k);

  // Voices are updated only with what changed (e.g. so we don't break an ongoing glide)
  const p = { wave: P.wave, detune: P.detune, osc2: P.osc2, sub: P.sub,
              noise: P.noise, cutoff: P.cutoff, reso: P.reso };
  allVoices().forEach(v => {
    if (p.wave !== live.wave) { v.osc1.type = p.wave; v.osc2.type = p.wave; }
    if (p.detune !== live.detune) { v.osc1.detune.setTargetAtTime(-p.detune, t, k); v.osc2.detune.setTargetAtTime(p.detune, t, k); }
    if (p.osc2 !== live.osc2) v.osc2.frequency.setTargetAtTime(v.f * osc2Ratio(), t, k);
    if (p.sub !== live.sub) v.subGain.gain.setTargetAtTime(p.sub, t, k);
    if (p.noise !== live.noise) v.noiseGain.gain.setTargetAtTime(p.noise * NOISE_LVL, t, k);
    if (p.cutoff !== live.cutoff) v.vf.frequency.setTargetAtTime(p.cutoff, t, k);
    if (p.reso !== live.reso) v.vf.Q.setTargetAtTime(p.reso, t, k);
  });
  live = p;
}

const midiToFreq = n => 440 * Math.pow(2, (n - 69) / 12);

// Voice pitch: osc1 = f, osc2 = f × interval, sub = f / 2.
// glide > 0: smooth slide (portamento), from: starting frequency of a new voice.
function setPitch(v, f, t, glide, from) {
  v.f = f;
  [[v.osc1.frequency, 1], [v.osc2.frequency, osc2Ratio()], [v.sub.frequency, 0.5]].forEach(([p, r]) => {
    if (from != null) p.setValueAtTime(from * r, t);
    else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }   // start from the current pitch
    if (glide > 0) p.setTargetAtTime(f * r, t, glide / 4);
    else p.setValueAtTime(f * r, t);
  });
}

function makeVoice(note, velocity) {
  const t = ctx.currentTime, f = midiToFreq(note), type = P.wave;
  const glide = P.glide;

  const osc1 = ctx.createOscillator();  osc1.type = type; osc1.detune.value = -P.detune;
  const osc2 = ctx.createOscillator();  osc2.type = type; osc2.detune.value = P.detune;  // detuned = "fatter"
  const sub = ctx.createOscillator();   sub.type = 'sine';
  const subGain = ctx.createGain();     subGain.gain.value = P.sub;
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer; noise.loop = true;
  const noiseGain = ctx.createGain();   noiseGain.gain.value = P.noise * NOISE_LVL;

  const vf = ctx.createBiquadFilter();  // this voice's filter
  vf.type = 'lowpass'; vf.frequency.value = P.cutoff; vf.Q.value = P.reso;
  lfoGain.connect(vf.detune);

  const amp = ctx.createGain();         // the ADSR envelope lives here
  osc1.connect(vf); osc2.connect(vf); sub.connect(subGain).connect(vf); noise.connect(noiseGain).connect(vf);
  vf.connect(amp).connect(bus);

  const v = { note, f, osc1, osc2, sub, subGain, noise, noiseGain, vf, amp };
  setPitch(v, f, t, glide, glide > 0 && lastFreq ? lastFreq : f);

  // Amplitude ADSR: 0 → peak (attack) → sustain level (decay)
  const A = P.attack, D = P.decay, S = P.sustain;
  const peak = 0.3 * velocity;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + A);
  amp.gain.setTargetAtTime(peak * S, t + A, D / 3);

  // Filter envelope: cutoff rises by Env Amt (in cents) during the attack, then returns over Env Decay.
  // It acts on the intrinsic `detune` value; the LFO adds to it because it's connected as a signal.
  const E = P.fenv;
  vf.detune.setValueAtTime(0, t);
  if (E > 0) {
    vf.detune.linearRampToValueAtTime(E, t + A);
    vf.detune.setTargetAtTime(0, t + A, P.fdecay / 3);
  }

  osc1.start(t); osc2.start(t); sub.start(t); noise.start(t, Math.random() * 1.5);
  lastFreq = f;
  return v;
}

function releaseVoice(v, immediate = false) {
  const t = ctx.currentTime;
  const R = immediate ? 0.02 : P.release;
  v.amp.gain.cancelScheduledValues(t);
  v.amp.gain.setValueAtTime(v.amp.gain.value, t);     // start from the current level
  v.amp.gain.setTargetAtTime(0, t, R / 4);            // release: fade out
  const end = t + R + 0.1;
  [v.osc1, v.osc2, v.sub, v.noise].forEach(o => o.stop(end));  // cleanup, no leaked nodes
  v.osc1.onended = () => { v.amp.disconnect(); try { lfoGain.disconnect(v.vf.detune); } catch (e) {} };
}

function noteOn(note, velocity = 1) {
  initAudio();
  if (ctx.state === 'suspended') ctx.resume();
  if (P.mono) return monoOn(note, velocity);
  if (voices.has(note)) { releaseVoice(voices.get(note), true); voices.delete(note); }
  voices.set(note, makeVoice(note, velocity));
  on.keyState(note, true);
}

function noteOff(note, immediate = false) {
  if (!ctx) return;
  const i = monoStack.indexOf(note);
  if (i >= 0) return monoOff(note, i);
  const v = voices.get(note);
  if (!v) return;
  voices.delete(note);
  on.keyState(note, false);
  releaseVoice(v, immediate);
}

// Mono mode: one voice, legato (envelopes don't restart while you hold the previous key),
// after releasing a key it returns to the last key still held
function monoOn(note, velocity) {
  const i = monoStack.indexOf(note);
  if (i >= 0) monoStack.splice(i, 1);
  monoStack.push(note);
  on.keyState(note, true);
  if (monoVoice) { setPitch(monoVoice, midiToFreq(note), ctx.currentTime, P.glide); lastFreq = monoVoice.f; }
  else monoVoice = makeVoice(note, velocity);
}

function monoOff(note, i) {
  monoStack.splice(i, 1);
  on.keyState(note, false);
  if (!monoVoice) return;
  if (!monoStack.length) { releaseVoice(monoVoice); monoVoice = null; return; }
  setPitch(monoVoice, midiToFreq(monoStack[monoStack.length - 1]), ctx.currentTime, P.glide);
  lastFreq = monoVoice.f;
}

function set(params) { P = params; applyParams(); }
function releaseAll() { [...voices.keys(), ...monoStack].forEach(n => noteOff(n)); }

// For the offline demo render (demo/performance.js): forget the current context so init() builds a new one
function resetContext() { ctx = null; voices.clear(); monoVoice = null; monoStack.length = 0; lastFreq = null; }

return {
  set, noteOn, noteOff, releaseAll, on, init: initAudio, resetContext,
  get analyser() { return analyser; },
  get ctx() { return ctx; },
  get voiceCount() { return voices.size + (monoVoice ? 1 : 0); },
};
})();
