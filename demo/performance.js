/* ============================================================
   Demo Mini Synth: „Daisy Bell (Bicycle Built for Two)”, Harry Dacre 1892 (domena publiczna).
   Melodia i akordy z partytury MusicXML (aranżacja Toma Pottera, domena publiczna, daisyfield.com).
   Skrypt wstrzykuje nagraj.mjs do index.html. Gra przez te same funkcje co klawiatura
   (noteOn/noteOff, klawisze świecą) i rusza suwakami przez ukryte inputy (suwaki się przesuwają).
   Przebieg: intro 4 takty → zwrotka (32) → refren (32) → druga połowa refrenu oktawę wyżej (16) → akord końcowy.
   ============================================================ */
(() => {
  const BPM = 138, BEAT = 60 / BPM, BAR = 3 * BEAT;   // walc 3/4

  // [start (ćwierćnuty od początku taktu 1 partytury), nuta MIDI, długość (ćwierćnuty)], tonacja G-dur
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

  // Akordy taktów 1–64 partytury
  const CHORDS = ('G G D7 D7 D7 D7 G G G G D7 D7 G D7 G G Em B7 Em Em D7 D7 G G Em B7 Em Em A7 A7 D D ' +
                  'G G G G C C G G D7 D7 G Em A7 A7 D D D7 D7 G G Em C G G G D G D G D7 G G').split(' ');
  /* Wszystko (bas, akordy, melodia) mieści się w 17 widocznych klawiszach: C..E następnej oktawy
     bieżącej oktawy (oktawa 4 = MIDI 60–76). Melodia zajmuje 62–76, więc akompaniament przeplata się
     z nią w tym samym rejestrze; głębię basu daje sub-oscylator (−1 okt.).
     Dla oktawy 4: bas na „raz” + dwudźwięk na „dwa, trzy”. Inne oktawy: przesunięcie o ±12. */
  const COMP = {
    G:  { bass: 62, dyad: [67, 71] },   // D | G H
    D7: { bass: 62, dyad: [66, 72] },   // D | F# C
    D:  { bass: 62, dyad: [66, 69] },   // D | F# A
    Em: { bass: 64, dyad: [67, 71] },   // E | G H
    B7: { bass: 63, dyad: [66, 69] },   // D# | F# A
    A7: { bass: 64, dyad: [67, 73] },   // E | G C#
    C:  { bass: 60, dyad: [64, 67] },   // C | E G
  };

  /* ---------- Nuty → zdarzenia w ćwierćnutach globalnych ---------- */
  const notes = [];   // { t, n, d, v, o } — o: 'm' melodia, 'a' akompaniament
  const INTRO = 4;
  const add = (t, n, d, v, o) => notes.push({ t, n, d, v, o });

  // Akompaniament: takt globalny g, akord c, przesunięcie oktawy sh (półtony)
  const comp = (g, c, sh) => {
    const b = g * 3, k = COMP[c];
    add(b, k.bass + sh, 0.9, 0.5, 'a');
    for (const beat of [1, 2]) k.dyad.forEach(n => add(b + beat, n + sh, 0.45, 0.32, 'a'));
  };
  ['G', 'G', 'D7', 'D7'].forEach((c, i) => comp(i, c, -12));                   // intro: oktawa 3
  CHORDS.forEach((c, i) => comp(INTRO + i, c, 0));                              // zwrotka + refren: oktawa 4
  CHORDS.slice(48).forEach((c, i) => comp(INTRO + 64 + i, c, 12));              // druga połowa refrenu: oktawa 5
  const END_BAR = INTRO + 64 + 16;                                              // takt akordu końcowego (oktawa 5)
  add(END_BAR * 3, 74, 3, 0.5, 'a'); [83, 86].forEach(n => add(END_BAR * 3, n, 3, 0.32, 'a'));   // D5 | G5 (melodia) H5 D6

  // Melodia (legato, lekko skrócona, żeby nuty się nie zlewały)
  const mel = (t, n, d) => add(t, n, Math.max(0.2, d - Math.min(0.12, d * 0.08)), 1, 'm');
  MELODY.forEach(([s, n, d]) => mel(INTRO * 3 + s, n, d));                       // zwrotka + refren, oktawa 4
  const REPRISE = (INTRO + 64) * 3;                                             // początek powtórki (takt 49 partytury)
  MELODY.filter(([s]) => s >= 143).forEach(([s, n, d]) => mel(REPRISE + (s - 144), n + 12, d));   // oktawę wyżej, z przedtaktem
  add(END_BAR * 3, 79, 3, 0.9, 'm');                                            // G5 na koniec

  // Ostatnie „trzy” przed powtórką wypada już po zmianie oktawy na 5 → ten dwudźwięk pomijamy
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].o === 'a' && notes[i].t >= REPRISE - 1.5 && notes[i].t < REPRISE) notes.splice(i, 1);

  // Kontrola: każda nuta musi leżeć w oknie 17 klawiszy oktawy, która jest wtedy ustawiona
  const OCT_AT = t => (t < INTRO * 3 - 0.5 ? 3 : t < REPRISE - 1.5 ? 4 : 5);
  const outside = notes.filter(o => { const base = (OCT_AT(o.t) + 1) * 12; return o.n < base || o.n > base + 16; });
  if (outside.length) console.error('Nuty poza widocznymi klawiszami:', JSON.stringify(outside.slice(0, 5)));

  /* ---------- Scenariusz zmian brzmienia (takt globalny → akcje) ----------
     Wszystko jest deklaratywne, żeby dało się policzyć stan instrumentu w dowolnej chwili:
     ten sam scenariusz steruje renderem dźwięku i każdą klatką obrazu. */
  const acts = [];    // { t (ćwierćnuty), kind: 'ramp'|'wave'|'oct', ... }
  const R = (id, to, bars) => ({ kind: 'ramp', id, to, bars });
  const W = w => ({ kind: 'wave', w });
  const cue = (bar, ...list) => list.forEach(a => acts.push({ t: bar * 3, ...a }));

  // Brzmienie startowe: miękki trójkąt, przymknięty filtr, cicho, oktawa 3
  const START = { cutoff: 700, reso: 2, attack: 0.02, decay: 0.3, sustain: 0.7, release: 0.5, detune: 5, sub: 0.25,
                  lfoRate: 4, lfoDepth: 0, delayTime: 0.43, feedback: 0.3, mix: 0.18, volume: 0 };
  const START_WAVE = 'triangle', START_OCT = 3;

  cue(0,  R('volume', 0.65, 4), R('cutoff', 1600, 4));                                  // wejście: głośność i filtr
  cue(6,  R('cutoff', 3200, 6));                                                        // zwrotka: filtr się otwiera
  cue(12, R('detune', 14, 3));                                                          // grubszy dźwięk (rozstrojenie)
  cue(20, W('sawtooth'), R('cutoff', 1100, 1), R('reso', 9, 4));                        // część molowa: piła, rezonans
  cue(24, R('cutoff', 4000, 4));                                                        // przemiatanie filtrem
  cue(28, R('lfoRate', 5, 1), R('lfoDepth', 1100, 2), R('feedback', 0.5, 2));           // LFO „wah”
  cue(34, R('lfoDepth', 0, 2), R('reso', 4, 2));
  cue(36, W('square'), R('cutoff', 5500, 2), R('sub', 0.5, 2), R('mix', 0.3, 2));       // refren: kwadrat
  cue(44, R('attack', 0.18, 2), R('release', 1.4, 2), R('volume', 0.75, 2));            // miękki „pad”
  cue(52, W('sawtooth'), R('attack', 0.02, 1), R('release', 0.6, 1), R('reso', 12, 2), R('cutoff', 900, 6));   // zamykanie filtra
  cue(58, R('cutoff', 6000, 4));                                                        // i otwarcie
  cue(60, R('lfoRate', 7, 1), R('lfoDepth', 700, 1));
  cue(63, R('lfoDepth', 0, 1));
  acts.push({ t: INTRO * 3 - 0.4, kind: 'oct', o: 4 });                                 // po intro: oktawa 4
  acts.push({ t: REPRISE - 1.5, kind: 'oct', o: 5 });                                   // przed powtórką: oktawa 5
  cue(68, W('triangle'), R('reso', 3, 2), R('cutoff', 8000, 2), R('sustain', 0.5, 2),
          R('sub', 0.15, 2), R('mix', 0.45, 2), R('feedback', 0.55, 2), R('delayTime', 0.65, 2));   // rozmarzone echo
  cue(76, W('sine'), R('release', 2, 2));
  cue(80, R('volume', 0.4, 4));
  cue(END_BAR + 1, R('volume', 0, 2.6));                                                // wyciszenie z ogonem delaya
  acts.sort((a, b) => a.t - b.t);

  /* ---------- Oś czasu w sekundach ---------- */
  const LEAD = 0.6;                                    // chwila bezruchu przed pierwszą nutą
  const sec = beats => LEAD + beats * BEAT;
  const TOTAL = sec((END_BAR + 1) * 3) + 2.6 * BAR + 1.5;
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

  // Odcinki ruchu każdego suwaka: { t0, dur, from, to }; „from” = wartość w chwili startu
  const segs = Object.fromEntries(Object.keys(START).map(id => [id, []]));
  const valueAt = (id, t) => {
    let v = START[id];
    for (const s of segs[id]) if (t >= s.t0) v = s.from + (s.to - s.from) * ease(Math.min(1, (t - s.t0) / s.dur));
    return v;
  };
  const moving = (id, t) => segs[id].some(s => t >= s.t0 && t < s.t0 + s.dur);
  acts.filter(a => a.kind === 'ramp').forEach(a => {
    const t0 = sec(a.t);
    segs[a.id].push({ t0, dur: Math.max(0.05, a.bars * BAR), from: valueAt(a.id, t0), to: a.to });
  });
  const lastAct = (kind, t, def) => { let v = def; for (const a of acts) if (a.kind === kind && sec(a.t) <= t) v = a.w ?? a.o; return v; };
  const waveAt = t => lastAct('wave', t, START_WAVE);
  const octAt = t => lastAct('oct', t, START_OCT);
  const waveChanges = acts.filter(a => a.kind === 'wave').map(a => sec(a.t));

  /* ---------- Kto „trzyma” klawisz ----------
     Melodia ma pierwszeństwo: akord nie uderza dźwięku, który śpiewa melodia, a gdy melodia wchodzi
     na dźwięk akordu, przejmuje go (puszczenie akordu już go nie wyłączy).
     Wynik: lista faktycznych naciśnięć/puszczeń (dla dźwięku) i odcinki świecenia klawiszy (dla obrazu). */
  const raw = [];
  notes.forEach(o => { raw.push({ t: sec(o.t), on: o }); raw.push({ t: sec(o.t + o.d), off: o.n, o: o.o }); });
  raw.sort((a, b) => a.t - b.t || (a.off != null ? -1 : 1));   // przy remisie najpierw puszczenia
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

  /* ---------- Dźwięk: render offline tym samym silnikiem (index.html) ---------- */
  const SR = 44100;
  let rendered = null;
  const setInputs = t => {
    for (const id in START) document.getElementById(id).value = valueAt(id, t);
    document.querySelector(`input[name=wave][value=${waveAt(t)}]`).checked = true;
  };

  async function renderAudio() {
    const len = Math.ceil(TOTAL * SR);
    // initAudio() tworzy kontekst przez window.AudioContext → na chwilę podmieniamy go na offline
    const RealAC = window.AudioContext;
    window.AudioContext = function () { return new OfflineAudioContext(2, len, SR); };
    ctx = null; initAudio(); window.AudioContext = RealAC;
    const off = ctx, realResume = off.resume.bind(off);
    off.resume = () => Promise.resolve();            // noteOn() woła resume(); wznawiamy sami po każdym kroku

    // Kroki co 128 próbek (kwant renderu): zdarzenia + co ~10 ms aktualizacja suwaków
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

  // Porcja dźwięku (sekunda i) jako 16 bit stereo przeplatane, base64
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

  /* ---------- Obraz: stan interfejsu w chwili t ---------- */
  let scope = null;
  function frame(t) {
    if (!scope) {   // własne płótno oscyloskopu (pętla z index.html rysuje dalej na starym, odłączonym)
      const old = document.getElementById('scope'); scope = old.cloneNode(); old.replaceWith(scope);
    }
    const o = octAt(t);
    if (octave !== o) { octave = o; renderOctave(); }
    for (const id in START) {
      const el = document.getElementById(id), v = valueAt(id, t);
      if (+el.value !== v) { el.value = v; el.dispatchEvent(new Event('input')); }
      document.querySelector(`[data-for="${id}"]`).classList.toggle('grab', moving(id, t));
    }
    const w = document.querySelector(`input[name=wave][value=${waveAt(t)}]`);
    if (!w.checked) { w.checked = true; w.dispatchEvent(new Event('change')); }
    // Wersja 2: fala to przyciski (bez suwaka), podświetlenie robi CSS; suwak z wersji 1 tylko, jeśli jest
    const ws = document.getElementById('waveSlider');
    if (ws) ws.classList.toggle('grab', waveChanges.some(x => t >= x && t < x + 0.45));

    const on = new Set(lit.filter(([, a, b]) => t >= a && t < b).map(([n]) => n));
    for (const semi in keyEls) keyEls[semi].classList.toggle('on', on.has(baseNote() + +semi));

    // Oscyloskop: ostatnie 2048 próbek wyrenderowanego dźwięku (jak AnalyserNode w instrumencie)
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
