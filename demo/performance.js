/* ============================================================
   Mini Synth demo: "Daisy Bell (Bicycle Built for Two)", Harry Dacre 1892 (public domain).
   Melody and chords from a MusicXML score (arranged by Tom Potter, public domain, daisyfield.com).
   record.mjs injects this script into mini/index.html. It plays through the same functions as the keyboard
   (noteOn/noteOff, keys light up) and moves sliders through the hidden inputs (the sliders move).
   Structure: 4-bar intro → verse (32) → chorus (32) → second half of the chorus an octave up (16) → final chord.
   ============================================================ */
(() => {
  const BPM = 138, BEAT = 60 / BPM, BAR = 3 * BEAT;   // waltz 3/4

  // [start (quarter notes from the start of score bar 1), MIDI note, length (quarter notes)], key of G major
  const MELODY = [
    [0,74,1], [1,73,1], [2,74,1], [3,71,1], [4,69,1], [5,67,1], [6,69,2], [8,66,1],
    [9,62,2], [12,69,3], [15,62,3], [18,74,3], [21,71,2], [24,74,1], [25,73,1], [26,74,1],
    [27,71,1], [28,69,1], [29,67,1], [30,69,2], [32,66,1], [33,62,2], [36,67,1], [37,74,1],
    [38,67,1], [39,66,1], [40,62,1], [41,69,1], [42,67,4], [48,71,1], [49,72,1], [50,71,1],
    [51,69,1], [52,67,1], [53,66,1], [54,71,2], [56,67,1], [57,64,2], [60,74,1], [61,72,1],
    [62,71,1], [63,69,2], [65,70,1], [66,71,4], [72,71,1], [73,72,1], [74,71,1], [75,69,1],
    [76,67,1], [77,66,1], [78,71,2], [80,67,1], [81,64,2], [83,71,1], [84,69,1], [85,76,1],
    [86,73,1], [87,71,2], [89,69,1], [90,74,4], [96,74,3], [99,71,3], [102,67,3], [105,62,2],
    [108,64,1], [109,66,1], [110,67,1], [111,64,2], [113,67,1], [114,62,5], [120,69,3], [123,74,3],
    [126,71,3], [129,67,2], [132,64,1], [133,66,1], [134,67,1], [135,69,2], [137,71,1], [138,69,4],
    [143,71,1], [144,72,1], [145,71,1], [146,69,1], [147,74,2], [149,71,1], [150,69,0.333], [150.333,71,0.333],
    [150.667,69,0.333], [151,67,4], [155,69,1], [156,71,2], [158,67,1], [159,64,2], [161,67,1], [162,64,1],
    [163,62,3], [167,62,1], [168,67,1], [169,69,1], [170,71,1], [171,69,2], [173,62,1], [174,67,2],
    [176,71,1], [177,69,1], [179,71,0.5], [179.5,72,0.5], [180,74,1], [181,71,1], [182,67,1], [183,69,2],
    [185,62,1], [186,67,4]
  ];

  // Chords for score bars 1–64
  const CHORDS = ('G G D7 D7 D7 D7 G G G G D7 D7 G D7 G G Em B7 Em Em D7 D7 G G Em B7 Em Em A7 A7 D D ' +
                  'G G G G C C G G D7 D7 G Em A7 A7 D D D7 D7 G G Em C G G G D G D G D7 G G').split(' ');
  /* Everything (bass, chords, melody) fits in the 17 visible keys: C..E of the next octave
     of the current octave (octave 4 = MIDI 60–76). The melody spans 62–76, so the accompaniment interleaves
     with it in the same register; the sub oscillator (−1 oct) gives the bass its depth.
     For octave 4: bass on "one" + a dyad on "two, three". Other octaves: shifted by ±12. */
  const COMP = {
    G:  { bass: 62, dyad: [67, 71] },   // D | G B
    D7: { bass: 62, dyad: [66, 72] },   // D | F# C
    D:  { bass: 62, dyad: [66, 69] },   // D | F# A
    Em: { bass: 64, dyad: [67, 71] },   // E | G B
    B7: { bass: 63, dyad: [66, 69] },   // D# | F# A
    A7: { bass: 64, dyad: [67, 73] },   // E | G C#
    C:  { bass: 60, dyad: [64, 67] },   // C | E G
  };

  /* ---------- Notes → events in global quarter notes ---------- */
  const notes = [];   // { t, n, d, v, o } — o: 'm' melody, 'a' accompaniment
  const INTRO = 4;
  const add = (t, n, d, v, o) => notes.push({ t, n, d, v, o });

  // Accompaniment: global bar g, chord c, octave shift sh (semitones)
  const comp = (g, c, sh) => {
    const b = g * 3, k = COMP[c];
    add(b, k.bass + sh, 0.9, 0.5, 'a');
    for (const beat of [1, 2]) k.dyad.forEach(n => add(b + beat, n + sh, 0.45, 0.32, 'a'));
  };
  ['G', 'G', 'D7', 'D7'].forEach((c, i) => comp(i, c, -12));                   // intro: octave 3
  CHORDS.forEach((c, i) => comp(INTRO + i, c, 0));                              // verse + chorus: octave 4
  CHORDS.slice(48).forEach((c, i) => comp(INTRO + 64 + i, c, 12));              // second half of the chorus: octave 5
  const END_BAR = INTRO + 64 + 16;                                              // final chord bar (octave 5)
  add(END_BAR * 3, 74, 3, 0.5, 'a'); [83, 86].forEach(n => add(END_BAR * 3, n, 3, 0.32, 'a'));   // D5 | G5 (melody) B5 D6

  // Melody (legato, slightly shortened so the notes don't blur)
  const mel = (t, n, d) => add(t, n, Math.max(0.2, d - Math.min(0.12, d * 0.08)), 1, 'm');
  MELODY.forEach(([s, n, d]) => mel(INTRO * 3 + s, n, d));                       // verse + chorus, octave 4
  const REPRISE = (INTRO + 64) * 3;                                             // start of the repeat (score bar 49)
  MELODY.filter(([s]) => s >= 143).forEach(([s, n, d]) => mel(REPRISE + (s - 144), n + 12, d));   // an octave up, with a pickup
  add(END_BAR * 3, 79, 3, 0.9, 'm');                                            // G5 at the end

  // The last "three" before the repeat falls after the switch to octave 5 → we skip that dyad
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].o === 'a' && notes[i].t >= REPRISE - 1.5 && notes[i].t < REPRISE) notes.splice(i, 1);

  // Check: every note must lie within the 17-key window of the octave set at that moment
  const OCT_AT = t => (t < INTRO * 3 - 0.5 ? 3 : t < REPRISE - 1.5 ? 4 : 5);
  const outside = notes.filter(o => { const base = (OCT_AT(o.t) + 1) * 12; return o.n < base || o.n > base + 16; });
  if (outside.length) console.error('Notes outside the visible keys:', JSON.stringify(outside.slice(0, 5)));

  /* ---------- Sound change script (global bar → actions) ----------
     Everything is declarative so the instrument state can be computed at any moment:
     the same script drives the audio render and every video frame. */
  const acts = [];    // { t (quarter notes), kind: 'ramp'|'wave'|'oct'|'preset', ... }
  const R = (id, to, bars) => ({ kind: 'ramp', id, to, bars });
  const W = w => ({ kind: 'wave', w });
  const PR = slug => ({ kind: 'preset', slug });     // load a factory preset (sound + display), like pressing ▶
  const cue = (bar, ...list) => list.forEach(a => acts.push({ t: bar * 3, ...a }));

  // Factory presets (presets-factory.js, the same list as in the database)
  const FACT = window.FACTORY_PRESETS || [];
  const presetBySlug = slug => FACT.find(p => p.slug === slug);
  const PRESET_IDS = ['detune', 'sub', 'osc2', 'noise', 'attack', 'decay', 'sustain', 'release', 'cutoff', 'reso',
                      'fenv', 'fdecay', 'lfoRate', 'lfoDepth', 'glide', 'mono', 'delayTime', 'feedback', 'mix'];

  // Starting sound: the "Soft Keys" preset, filter half-closed, quiet, octave 3
  const FIRST = 'soft-keys';
  const START = { ...Object.fromEntries(PRESET_IDS.map(id => [id, presetBySlug(FIRST).params[id]])), cutoff: 700, volume: 0 };
  const START_WAVE = presetBySlug(FIRST).params.wave, START_OCT = 3;

  cue(0,  R('volume', 0.65, 4), R('cutoff', 1600, 4));                                  // entrance: volume and filter
  cue(6,  R('cutoff', 3200, 6));                                                        // verse: the filter opens
  cue(12, R('detune', 14, 3));                                                          // fatter sound (detune)
  cue(20, PR('brassy'));                                                                // minor section: the "Brassy" preset
  cue(21, R('reso', 9, 3));
  cue(24, R('cutoff', 4000, 4));                                                        // filter sweep
  cue(28, R('lfoRate', 5, 1), R('lfoDepth', 1100, 2), R('feedback', 0.5, 2));           // LFO "wah"
  cue(34, R('lfoDepth', 0, 2), R('reso', 4, 2));
  cue(36, PR('strings'));                                                               // chorus: the "Strings" preset
  cue(37, R('mix', 0.3, 2));
  cue(44, R('attack', 0.18, 2), R('release', 1.4, 2), R('volume', 0.75, 2));            // soft "pad"
  cue(52, W('sawtooth'), R('attack', 0.02, 1), R('release', 0.6, 1), R('reso', 12, 2), R('cutoff', 900, 6));   // closing the filter
  cue(58, R('cutoff', 6000, 4));                                                        // and opening
  cue(60, R('lfoRate', 7, 1), R('lfoDepth', 700, 1));
  cue(63, R('lfoDepth', 0, 1));
  acts.push({ t: INTRO * 3 - 0.4, kind: 'oct', o: 4 });                                 // after the intro: octave 4
  acts.push({ t: REPRISE - 1.5, kind: 'oct', o: 5 });                                   // before the repeat: octave 5
  cue(68, PR('harp-echo'));                                                             // repeat: the "Harp Echo" preset
  cue(69, R('mix', 0.45, 2), R('feedback', 0.55, 2), R('delayTime', 0.65, 2));            // dreamy echo
  cue(76, R('release', 2, 2));
  cue(80, R('volume', 0.4, 4));
  cue(END_BAR + 1, R('volume', 0, 2.6));                                                // fade-out with a delay tail
  acts.sort((a, b) => a.t - b.t);

  /* ---------- Timeline in seconds ---------- */
  const LEAD = 0.6;                                    // a moment of stillness before the first note
  const sec = beats => LEAD + beats * BEAT;
  const TOTAL = sec((END_BAR + 1) * 3) + 2.6 * BAR + 1.5;
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

  // Movement segments for each slider: { t0, dur, from, to }; "from" = value at the start time
  const segs = Object.fromEntries(Object.keys(START).map(id => [id, []]));
  const valueAt = (id, t) => {
    let v = START[id];
    for (const s of segs[id]) if (t >= s.t0) v = s.from + (s.to - s.from) * ease(Math.min(1, (t - s.t0) / s.dur));
    return v;
  };
  const moving = (id, t) => segs[id].some(s => !s.jump && t >= s.t0 && t < s.t0 + s.dur);
  acts.filter(a => a.kind === 'ramp' || a.kind === 'preset').forEach(a => {
    const t0 = sec(a.t);
    if (a.kind === 'preset') {   // a preset jumps every sound parameter to its value at once
      const P = presetBySlug(a.slug).params;
      PRESET_IDS.forEach(id => segs[id].push({ t0, dur: 0.02, from: valueAt(id, t0), to: P[id], jump: true }));
      a.w = P.wave;
      return;
    }
    segs[a.id].push({ t0, dur: Math.max(0.05, a.bars * BAR), from: valueAt(a.id, t0), to: a.to });
  });
  const lastAct = (kind, t, def) => { let v = def; for (const a of acts) if (a.kind === kind && sec(a.t) <= t) v = a.w ?? a.o; return v; };
  const waveAt = t => { let v = START_WAVE; for (const a of acts) if ((a.kind === 'wave' || a.kind === 'preset') && sec(a.t) <= t) v = a.w; return v; };
  // Preset on the display at time t, and whether it has been tweaked since (asterisk)
  const presetActs = acts.filter(a => a.kind === 'preset').map(a => ({ t: sec(a.t), slug: a.slug }));
  const presetAt = t => { let p = { t: -1, slug: FIRST }; for (const a of presetActs) if (a.t <= t) p = a; return p; };
  const tweakedAt = t => { const p = presetAt(t); return Object.values(segs).some(list => list.some(s => !s.jump && s.t0 > p.t && s.t0 <= t)); };
  const octAt = t => lastAct('oct', t, START_OCT);
  const waveChanges = acts.filter(a => a.kind === 'wave').map(a => sec(a.t));

  /* ---------- Who "holds" a key ----------
     The melody has priority: a chord doesn't strike a note the melody is singing, and when the melody lands
     on a chord note, it takes it over (releasing the chord no longer stops it).
     Result: a list of actual presses/releases (for audio) and key-lighting segments (for video). */
  const raw = [];
  notes.forEach(o => { raw.push({ t: sec(o.t), on: o }); raw.push({ t: sec(o.t + o.d), off: o.n, o: o.o }); });
  raw.sort((a, b) => a.t - b.t || (a.off != null ? -1 : 1));   // on a tie, releases first
  const actions = [], lit = [], owner = new Map(), litFrom = new Map();
  for (const e of raw) {
    if (e.on) {
      const cur = owner.get(e.on.n);
      if (cur && cur !== e.on.o && e.on.o !== 'm') continue;
      owner.set(e.on.n, e.on.o); actions.push({ t: e.t, on: e.on.n, v: e.on.v });
      if (!litFrom.has(e.on.n)) litFrom.set(e.on.n, e.t);
    } else if (owner.get(e.off) === e.o) {
      owner.delete(e.off); actions.push({ t: e.t, off: e.off });
      lit.push([e.off, litFrom.get(e.off), e.t]); litFrom.delete(e.off);
    }
  }

  /* ---------- Audio: offline render with the same engine (mini/engine.js) ---------- */
  const SR = 44100;
  let rendered = null;
  const setInputs = t => {
    for (const id in START) document.getElementById(id).value = valueAt(id, t);
    document.querySelector(`input[name=wave][value=${waveAt(t)}]`).checked = true;
  };

  async function renderAudio() {
    const len = Math.ceil(TOTAL * SR);
    // initAudio() creates the context via window.AudioContext → we temporarily swap it for an offline one
    const RealAC = window.AudioContext;
    window.AudioContext = function () { return new OfflineAudioContext(2, len, SR); };
    Engine.resetContext(); Engine.init(); window.AudioContext = RealAC;
    const off = Engine.ctx, realResume = off.resume.bind(off);
    off.resume = () => Promise.resolve();            // noteOn() calls resume(); we resume ourselves after each step

    // Steps of 128 samples (render quantum): events + slider updates every ~10 ms
    const Q = 128, buckets = new Map();
    const put = (t, x) => { const q = Math.max(1, Math.round(t * SR / Q)); if (q * Q >= len) return; if (!buckets.has(q)) buckets.set(q, []); if (x) buckets.get(q).push(x); };
    for (let t = 0; t < TOTAL; t += 0.01) put(t, null);
    actions.forEach(a => put(a.t, a));
    setInputs(0); applyParams();
    for (const [q, list] of [...buckets].sort((a, b) => a[0] - b[0])) {
      const t = q * Q / SR;
      off.suspend(t).then(() => {
        setInputs(t); applyParams();
        for (const a of list) a.on != null ? noteOn(a.on, a.v) : noteOff(a.off);
        realResume();
      });
    }
    rendered = await off.startRendering();
    let peak = 0; const d = rendered.getChannelData(0);
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    return { sr: SR, seconds: rendered.duration, peak };
  }

  // Audio chunk (second i) as 16-bit interleaved stereo, base64
  function audioChunk(i) {
    const a = rendered.getChannelData(0), b = rendered.getChannelData(1);
    const s0 = i * SR, s1 = Math.min(a.length, s0 + SR), out = new Int16Array((s1 - s0) * 2);
    for (let k = s0, j = 0; k < s1; k++) {
      out[j++] = Math.max(-1, Math.min(1, a[k])) * 32767;
      out[j++] = Math.max(-1, Math.min(1, b[k])) * 32767;
    }
    const u = new Uint8Array(out.buffer); let bin = '';
    for (let k = 0; k < u.length; k += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000));
    return btoa(bin);
  }

  /* ---------- Video: interface state at time t ---------- */
  let scope = null;
  function frame(t) {
    if (!scope) {   // our own oscilloscope canvas (the index.html loop keeps drawing on the old, detached one)
      const old = document.getElementById('scope'); scope = old.cloneNode(); old.replaceWith(scope);
    }
    const o = octAt(t);
    if (octave !== o) { octave = o; renderOctave(); }
    // Display: current preset (bank A) and its list for 1.6 s after each switch, like after pressing ▶
    const pa = presetAt(t), i = presets.findIndex(p => p.slug === pa.slug);
    if (i >= 0 && cur !== i) { cur = i; render(); }
    loading = true;     // slider updates below must not mark the preset as modified by themselves
    const want = pa.t >= 0 && t >= pa.t && t < pa.t + 1.6 ? 'peek' : 'off';
    if (browse !== want) setBrowse(want);
    for (const id in START) {
      const el = document.getElementById(id), v = valueAt(id, t);
      if (+el.value !== v) { el.value = v; el.dispatchEvent(new Event('input')); }
      document.querySelector(`[data-for="${id}"]`)?.classList.toggle('grab', moving(id, t));   // ?. : not every input has a visible slider
    }
    const w = document.querySelector(`input[name=wave][value=${waveAt(t)}]`);
    if (!w.checked) { w.checked = true; w.dispatchEvent(new Event('change')); }
    loading = false;
    const tw = tweakedAt(t);
    if (dirty !== tw) { dirty = tw; render(); }
    // Version 2: waveform is buttons (no slider), CSS handles the highlight; the version 1 slider only if present
    const ws = document.getElementById('waveSlider');
    if (ws) ws.classList.toggle('grab', waveChanges.some(x => t >= x && t < x + 0.45));

    const on = new Set(lit.filter(([, a, b]) => t >= a && t < b).map(([n]) => n));
    for (const semi in keyEls) keyEls[semi].classList.toggle('on', on.has(baseNote() + +semi));

    // Oscilloscope: the last 2048 samples of the rendered audio (like the AnalyserNode in the instrument)
    const g = scope.getContext('2d'), W2 = scope.width, H = scope.height;
    g.clearRect(0, 0, W2, H);
    g.strokeStyle = '#00ff94'; g.lineWidth = 2; g.shadowColor = 'rgba(0,255,148,.6)'; g.shadowBlur = 6;
    g.beginPath();
    const d = rendered.getChannelData(0), end = Math.floor(t * SR), N = 2048;
    for (let i = 0; i < N; i += 2) {
      const s = end - N + i, v = s >= 0 && s < d.length ? d[s] : 0;
      const x = i / N * W2, y = (0.5 - v / 2) * H;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    return new Promise(r => requestAnimationFrame(() => r()));
  }

  window.__demo = { total: TOTAL, renderAudio, audioChunk, frame };
})();
