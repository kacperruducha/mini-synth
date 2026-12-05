/* ============================================================
   Orange Squeezer factory presets, medium tier (64): banks B and C.
   They use the controls medium has (and mini's); medium and large list them, mini doesn't.
   Bank B: Keys, Lead, Bass, Pad. Bank C: Pluck, Arp, Strings, FX. 8 presets per category.
   slug = permanent preset identifier (don't change after publishing; "last preset" stores it).
   Each preset overrides some of the BASE values (= the synth's startup settings).
   Choice values: waves sawtooth / pulse / triangle / sine; ftype lowpass / highpass / bandpass;
   lfoShape sine / triangle / square / sawtooth; lfoDest pitch / filter / amp / pw;
   arpMode up / down / updown / random; arpRange 1–3; arpRate 4 / 8 / 16. On / off values: 0 or 1.
   ============================================================ */
(function () {
  const BASE = {
    wave1: 'sawtooth', wave2: 'sawtooth', pw: 0.5, osc2: 0, detune: 8, oscMix: 0, sub: 0.3, noise: 0,
    mono: 0, glide: 0,
    ftype: 'lowpass', slope24: 0, cutoff: 2400, reso: 3, fenv: 0, drive: 0,
    aA: 0.01, aD: 0.3, aS: 0.7, aR: 0.4,
    fA: 0.01, fD: 0.3, fS: 0, fR: 0.4,
    lfoShape: 'sine', lfoDest: 'filter', lfoSync: 0, lfoRate: 4, lfoDepth: 0,
    arpOn: 0, arpRate: '16', arpMode: 'up', arpRange: '1', arpTempo: 120, arpGate: 0.5,
    choOn: 0, choRate: 0.8, choDepth: 0.5, choMix: 0.4,
    dlyOn: 1, dlyTime: 0.3, dlyFb: 0.35, dlyMix: 0.2,
    revOn: 1, revSize: 2, revTone: 0.6, revMix: 0.2,
  };
  const list = [];
  const P = (bank, category) => (slug, name, params) => list.push({ slug, name, category, bank, params: { ...BASE, ...params } });

  // Shared sound bases (arp presets reuse the pluck / bass / pad sounds)
  const PLUCK = { sub: 0.2, cutoff: 400, reso: 5, fenv: 4200, fA: 0.002, fD: 0.18, fS: 0, aA: 0.002, aD: 0.35, aS: 0, aR: 0.3 };
  const BELL = { wave1: 'sine', wave2: 'sine', osc2: 19, detune: 4, sub: 0, cutoff: 8000, reso: 1, aA: 0.002, aD: 1.3, aS: 0, aR: 1.3 };
  const ARP = { arpOn: 1 };

  /* ==================== Bank A ==================== */
  let p = P('B', 'Keys');
  p('medium-keys', 'Squeeze Keys', { wave1: 'triangle', oscMix: -0.3, detune: 6, sub: 0.2, cutoff: 1600, reso: 1, fenv: 2400,
    fA: 0.003, fD: 0.7, fS: 0.15, fR: 0.5, aA: 0.003, aD: 1.6, aS: 0.3, aR: 0.6, choOn: 1, choMix: 0.35, dlyMix: 0.12, revMix: 0.18 });
  p('ep-tine', 'EP Tine', { wave1: 'sine', wave2: 'sine', osc2: 24, oscMix: -0.55, detune: 3, sub: 0, cutoff: 6000, reso: 0.5,
    aA: 0.002, aD: 2.2, aS: 0.15, aR: 0.8, choOn: 1, choRate: 0.5, choMix: 0.3, dlyMix: 0.08 });
  p('tremolo-ep', 'Tremolo EP', { wave1: 'sine', wave2: 'triangle', osc2: 12, oscMix: -0.5, detune: 3, sub: 0, cutoff: 3500, reso: 0.5,
    fenv: 1200, fA: 0.002, fD: 0.5, aA: 0.002, aD: 2, aS: 0.2, aR: 0.7, lfoDest: 'amp', lfoRate: 5, lfoDepth: 0.45, dlyMix: 0.1 });
  p('funk-clav', 'Funk Clav', { wave1: 'pulse', wave2: 'pulse', pw: 0.2, detune: 4, sub: 0, cutoff: 900, reso: 10, fenv: 3600,
    fA: 0.002, fD: 0.12, aA: 0.002, aD: 0.35, aS: 0.15, aR: 0.08, dlyOn: 0, revMix: 0.1 });
  p('drawbar-organ', 'Drawbar Organ', { wave1: 'sine', wave2: 'sine', osc2: 12, detune: 2, sub: 0.35, cutoff: 4000, reso: 0.5,
    aA: 0.005, aD: 0.1, aS: 1, aR: 0.06, lfoDest: 'pitch', lfoRate: 6.2, lfoDepth: 0.08, choOn: 1, choRate: 5.5, choDepth: 0.3, choMix: 0.4, dlyOn: 0, revMix: 0.15 });
  p('perc-organ', 'Perc Organ', { wave1: 'sine', wave2: 'triangle', osc2: 19, oscMix: -0.2, detune: 2, sub: 0.2, cutoff: 2500, reso: 1,
    fenv: 3000, fA: 0.002, fD: 0.15, aA: 0.005, aD: 0.2, aS: 0.9, aR: 0.08, choOn: 1, choRate: 0.6, dlyOn: 0, revMix: 0.15 });
  p('synth-piano', 'Synth Piano', { wave2: 'triangle', osc2: 12, oscMix: -0.2, detune: 5, slope24: 1, cutoff: 700, reso: 1, fenv: 4200,
    fA: 0.002, fD: 1.2, fS: 0.1, fR: 0.4, aA: 0.002, aD: 2.5, aS: 0.05, aR: 0.5, dlyMix: 0.1, revMix: 0.25 });
  p('music-box', 'Music Box', { wave1: 'sine', wave2: 'sine', osc2: 24, oscMix: 0.2, detune: 0, sub: 0, cutoff: 8000, reso: 0.5,
    aA: 0.002, aD: 1.4, aS: 0, aR: 1.4, dlyTime: 0.45, dlyFb: 0.45, dlyMix: 0.3, revMix: 0.3 });

  p = P('B', 'Lead');
  p('pulse-lead', 'Pulse Lead', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, sub: 0, mono: 1, glide: 0.05, cutoff: 3000, reso: 4, fenv: 1800,
    fD: 0.4, fS: 0.3, aS: 0.9, lfoDest: 'pw', lfoRate: 0.8, lfoDepth: 0.5, dlyTime: 0.375, dlyMix: 0.25, revMix: 0.15 });
  p('power-fifths', 'Power Fifths', { osc2: 7, detune: 6, sub: 0, mono: 1, glide: 0.12, cutoff: 3500, reso: 5, fenv: 1200, fD: 0.4, fS: 0.4,
    aS: 0.85, dlyTime: 0.38, dlyFb: 0.4, dlyMix: 0.3 });
  p('fat-24-lead', 'Fat 24 Lead', { detune: 18, sub: 0.4, slope24: 1, cutoff: 1400, reso: 9, drive: 0.3, fenv: 2400, fD: 0.5, fS: 0.4,
    mono: 1, glide: 0.08, aS: 0.9 });
  p('soft-flute', 'Soft Flute', { wave1: 'triangle', wave2: 'sine', osc2: 12, oscMix: -0.3, noise: 0.08, sub: 0, cutoff: 3000, reso: 0.5,
    aA: 0.08, aD: 0.2, aS: 0.9, aR: 0.3, lfoDest: 'pitch', lfoRate: 5, lfoDepth: 0.1, mono: 1, glide: 0.06, revMix: 0.3 });
  p('chip-hero', 'Chip Hero', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, osc2: 12, detune: 0, oscMix: -0.2, sub: 0.3, cutoff: 12000, reso: 0.5,
    aA: 0.002, aD: 0.1, aS: 0.9, aR: 0.06, mono: 1, glide: 0.03, lfoDest: 'pitch', lfoRate: 7, lfoDepth: 0.1,
    dlyTime: 0.15, dlyFb: 0.3, dlyMix: 0.2, revOn: 0 });
  p('drive-lead', 'Drive Lead', { wave2: 'pulse', pw: 0.4, osc2: 12, detune: 12, drive: 0.8, slope24: 1, cutoff: 2200, reso: 6,
    fenv: 1800, fD: 0.6, fS: 0.5, mono: 1, glide: 0.15, dlyTime: 0.42, dlyFb: 0.45, dlyMix: 0.3 });
  p('portamento', 'Portamento', { osc2: -12, detune: 10, mono: 1, glide: 0.35, cutoff: 2600, reso: 7, fenv: 1200, aS: 0.9,
    choOn: 1, choMix: 0.3, dlyMix: 0.25 });
  p('wah-lead', 'Wah Lead', { ftype: 'bandpass', cutoff: 900, reso: 6, fenv: 3600, fA: 0.08, fD: 0.5, fS: 0.2, detune: 8,
    mono: 1, glide: 0.06, drive: 0.3, aS: 0.9, dlyMix: 0.2 });

  p = P('B', 'Bass');
  p('sub-bass', 'Sub Bass', { wave1: 'sine', wave2: 'sine', detune: 0, sub: 0.6, cutoff: 600, reso: 1,
    aA: 0.003, aD: 0.4, aS: 0.8, aR: 0.12, mono: 1, glide: 0.03, dlyOn: 0, revOn: 0 });
  p('acid-squelch', 'Acid Squelch', { oscMix: -1, detune: 0, sub: 0, cutoff: 280, reso: 14, fenv: 4200, fA: 0.002, fD: 0.2,
    aA: 0.002, aD: 0.3, aS: 0.6, aR: 0.08, drive: 0.15, mono: 1, glide: 0.08, dlyTime: 0.32, dlyFb: 0.3, dlyMix: 0.12, revOn: 0 });
  p('ladder-bass', 'Ladder Bass', { osc2: -12, detune: 6, sub: 0.4, slope24: 1, cutoff: 500, reso: 5, fenv: 3000, fD: 0.35, fS: 0.15,
    aA: 0.002, aD: 0.5, aS: 0.6, aR: 0.1, drive: 0.2, mono: 1, dlyOn: 0, revOn: 0 });
  p('pulse-bass', 'Pulse Bass', { wave1: 'pulse', wave2: 'pulse', pw: 0.35, detune: 5, sub: 0.5, cutoff: 900, reso: 5, fenv: 2000,
    fD: 0.2, fS: 0.1, lfoDest: 'pw', lfoRate: 0.4, lfoDepth: 0.3, aA: 0.002, aD: 0.3, aS: 0.5, aR: 0.1, dlyOn: 0, revMix: 0.08 });
  p('reese', 'Reese', { detune: 28, sub: 0.3, slope24: 1, cutoff: 700, reso: 3, drive: 0.4, lfoRate: 0.2, lfoDepth: 0.2,
    aA: 0.01, aS: 1, aR: 0.2, mono: 1, choOn: 1, choMix: 0.25, dlyOn: 0, revOn: 0 });
  p('pluck-bass', 'Pluck Bass', { wave2: 'pulse', detune: 4, sub: 0.5, cutoff: 300, reso: 6, fenv: 3600, fA: 0.002, fD: 0.15,
    aA: 0.002, aD: 0.35, aS: 0, aR: 0.15, dlyOn: 0, revMix: 0.08 });
  p('wobble-bass', 'Wobble Bass', { detune: 14, sub: 0.7, slope24: 1, cutoff: 300, reso: 10, lfoRate: 3, lfoDepth: 0.55,
    aS: 1, aR: 0.15, mono: 1, drive: 0.3, dlyOn: 0, revOn: 0 });
  p('fuzz-bass', 'Fuzz Bass', { wave1: 'pulse', osc2: -12, drive: 1, cutoff: 1200, reso: 4, fenv: 1800, fD: 0.3, fS: 0.3,
    mono: 1, aA: 0.003, aS: 0.8, aR: 0.12, dlyOn: 0, revMix: 0.08 });

  p = P('B', 'Pad');
  p('velvet-pad', 'Velvet Pad', { detune: 20, sub: 0.2, cutoff: 1300, reso: 2, aA: 1.2, aD: 1, aS: 0.8, aR: 2.2, lfoRate: 0.3, lfoDepth: 0.1,
    choOn: 1, choMix: 0.4, dlyTime: 0.6, dlyFb: 0.45, dlyMix: 0.25, revSize: 3.5, revMix: 0.35 });
  p('juno-pad', 'Juno Pad', { wave1: 'pulse', wave2: 'pulse', pw: 0.35, detune: 10, sub: 0.4, cutoff: 1800, reso: 3,
    lfoDest: 'pw', lfoRate: 0.6, lfoDepth: 0.7, choOn: 1, choDepth: 0.6, choMix: 0.5, aA: 0.6, aD: 1, aS: 0.8, aR: 1.6, revMix: 0.3 });
  p('crystal-pad', 'Crystal Pad', { wave1: 'triangle', wave2: 'sine', osc2: 12, detune: 9, sub: 0, cutoff: 5000, reso: 6,
    aA: 0.9, aD: 1.5, aS: 0.7, aR: 2.5, choOn: 1, dlyTime: 0.75, dlyFb: 0.55, dlyMix: 0.35, revSize: 5, revMix: 0.4 });
  p('deep-drone', 'Deep Drone', { osc2: -12, detune: 25, sub: 0.8, noise: 0.08, slope24: 1, cutoff: 300, reso: 8,
    aA: 2, aD: 2, aS: 1, aR: 3, lfoRate: 0.12, lfoDepth: 0.3, dlyTime: 0.9, dlyFb: 0.6, dlyMix: 0.3, revSize: 6, revMix: 0.45 });
  p('air-pad', 'Air Pad', { wave1: 'triangle', wave2: 'triangle', osc2: 7, detune: 14, sub: 0.25, noise: 0.25, cutoff: 2600, reso: 3,
    aA: 1.5, aS: 0.8, aR: 2.5, choOn: 1, revSize: 4.5, revMix: 0.45 });
  p('sweep-pad', 'Sweep Pad', { wave2: 'pulse', pw: 0.4, detune: 15, sub: 0.3, slope24: 1, cutoff: 300, reso: 6,
    fenv: 4800, fA: 2.5, fD: 3, fS: 0.3, fR: 2, aA: 0.8, aS: 0.9, aR: 2, choOn: 1, dlyMix: 0.2, revSize: 4, revMix: 0.35 });
  p('vowel-pad', 'Vowel Pad', { ftype: 'bandpass', cutoff: 800, reso: 4, osc2: 12, detune: 12, noise: 0.1, sub: 0.2,
    aA: 0.9, aS: 0.9, aR: 2, lfoRate: 0.25, lfoDepth: 0.25, choOn: 1, choMix: 0.5, revSize: 4, revMix: 0.4 });
  p('shimmer', 'Shimmer', { wave1: 'sine', wave2: 'triangle', osc2: 19, detune: 7, sub: 0, cutoff: 7000, reso: 1,
    aA: 1.5, aS: 0.8, aR: 3, choOn: 1, dlyTime: 0.5, dlyFb: 0.6, dlyMix: 0.35, revSize: 7, revTone: 0.9, revMix: 0.55 });

  /* ==================== Bank B ==================== */
  p = P('C', 'Pluck');
  p('bright-pluck', 'Bright Pluck', { ...PLUCK, dlyTime: 0.3, dlyFb: 0.4, dlyMix: 0.3 });
  p('delay-harp', 'Delay Harp', { wave1: 'triangle', wave2: 'triangle', osc2: 12, detune: 5, cutoff: 2200, reso: 3, fenv: 2400, fD: 0.3,
    aA: 0.002, aD: 0.7, aS: 0, aR: 0.8, dlyTime: 0.375, dlyFb: 0.55, dlyMix: 0.4, revMix: 0.25 });
  p('chime-pluck', 'Chime Pluck', { ...BELL, dlyTime: 0.45, dlyFb: 0.45, dlyMix: 0.3, revMix: 0.3 });
  p('pizzicato', 'Pizzicato', { detune: 10, sub: 0.1, slope24: 1, cutoff: 600, reso: 2, fenv: 3600, fA: 0.002, fD: 0.12,
    aA: 0.002, aD: 0.25, aS: 0, aR: 0.2, dlyOn: 0, revSize: 2.5, revMix: 0.35 });
  p('koto', 'Koto', { wave1: 'pulse', wave2: 'triangle', pw: 0.15, osc2: 12, sub: 0, cutoff: 1100, reso: 8,
    fenv: 3000, fA: 0.002, fD: 0.2, aA: 0.002, aD: 0.8, aS: 0, aR: 0.6, dlyTime: 0.25, dlyFb: 0.3, dlyMix: 0.15, revMix: 0.25 });
  p('log-drum', 'Log Drum', { wave1: 'triangle', wave2: 'sine', osc2: 24, detune: 0, sub: 0, cutoff: 3000, reso: 2,
    aA: 0.002, aD: 0.25, aS: 0, aR: 0.25, dlyOn: 0, revMix: 0.2 });
  p('muted-pulse', 'Muted Pulse', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, detune: 6, sub: 0.3, slope24: 1, cutoff: 500, reso: 4,
    fenv: 2400, fA: 0.002, fD: 0.1, aA: 0.002, aD: 0.2, aS: 0, aR: 0.15, dlyTime: 0.25, dlyFb: 0.45, dlyMix: 0.3 });
  p('steel-drum', 'Steel Drum', { wave1: 'sine', wave2: 'triangle', osc2: 12, oscMix: -0.3, detune: 6, sub: 0, cutoff: 4000, reso: 2,
    fenv: 1200, fA: 0.002, fD: 0.1, aA: 0.002, aD: 0.6, aS: 0, aR: 0.5, revMix: 0.25 });

  p = P('C', 'Arp');
  p('up-pluck-arp', 'Up Pluck Arp', { ...PLUCK, ...ARP, arpMode: 'up', arpRange: '2', arpRate: '16', arpTempo: 120, arpGate: 0.4,
    dlyTime: 0.375, dlyFb: 0.35, dlyMix: 0.25 });
  p('falling-bells', 'Falling Bells', { ...BELL, ...ARP, arpMode: 'down', arpRange: '2', arpRate: '8', arpTempo: 100, arpGate: 0.5, revMix: 0.35 });
  p('random-glass', 'Random Glass', { wave1: 'triangle', wave2: 'sine', osc2: 12, detune: 6, sub: 0, cutoff: 5000, reso: 3,
    aA: 0.002, aD: 0.5, aS: 0, aR: 0.6, ...ARP, arpMode: 'random', arpRange: '3', arpRate: '16', arpTempo: 110, arpGate: 0.3,
    dlyTime: 0.45, dlyFb: 0.5, dlyMix: 0.35, revMix: 0.35 });
  p('octave-bass', 'Octave Bass', { detune: 6, sub: 0.5, slope24: 1, cutoff: 400, reso: 6, fenv: 3000, fA: 0.002, fD: 0.2,
    aA: 0.002, aD: 0.3, aS: 0.4, aR: 0.1, ...ARP, arpMode: 'up', arpRange: '2', arpRate: '8', arpTempo: 124, arpGate: 0.6, dlyOn: 0, revMix: 0.08 });
  p('up-down-saws', 'Up Down Saws', { detune: 14, cutoff: 1200, reso: 4, fenv: 2400, fA: 0.002, fD: 0.2, aA: 0.002, aD: 0.3, aS: 0.3, aR: 0.2,
    choOn: 1, ...ARP, arpMode: 'updown', arpRange: '2', arpRate: '16', arpTempo: 128, arpGate: 0.5, dlyMix: 0.15 });
  p('trance-gate', 'Trance Gate', { detune: 25, sub: 0.2, cutoff: 3000, reso: 2, aA: 0.002, aD: 0.1, aS: 1, aR: 0.05, choOn: 1,
    ...ARP, arpMode: 'up', arpRange: '1', arpRate: '16', arpTempo: 138, arpGate: 0.7, dlyTime: 0.32, dlyFb: 0.4, dlyMix: 0.25, revMix: 0.3 });
  p('slow-pad-arp', 'Slow Pad Arp', { detune: 18, cutoff: 1500, reso: 2, aA: 0.2, aD: 1, aS: 0.7, aR: 1.2, choOn: 1,
    ...ARP, arpMode: 'updown', arpRange: '3', arpRate: '4', arpTempo: 90, arpGate: 1, revSize: 4, revMix: 0.45 });
  p('chip-arp', 'Chip Arp', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, osc2: 12, oscMix: -0.2, detune: 0, sub: 0.25, cutoff: 12000, reso: 0.5,
    aA: 0.002, aD: 0.1, aS: 0.8, aR: 0.05, ...ARP, arpMode: 'up', arpRange: '2', arpRate: '16', arpTempo: 150, arpGate: 0.4, revOn: 0, dlyMix: 0.15 });

  p = P('C', 'Strings');
  p('string-ensemble', 'String Ensemble', { detune: 16, sub: 0.1, cutoff: 3000, reso: 1, aA: 0.35, aD: 0.5, aS: 0.85, aR: 0.9,
    choOn: 1, choDepth: 0.7, choMix: 0.55, dlyOn: 0, revMix: 0.3 });
  p('slow-strings', 'Slow Strings', { detune: 16, sub: 0.1, cutoff: 2000, reso: 1, aA: 1.2, aD: 1, aS: 0.85, aR: 2,
    lfoDest: 'pitch', lfoRate: 5, lfoDepth: 0.05, choOn: 1, choDepth: 0.7, choMix: 0.55, dlyOn: 0, revSize: 3.5, revMix: 0.35 });
  p('brass-section', 'Brass Section', { detune: 10, sub: 0.2, slope24: 1, cutoff: 700, reso: 2, fenv: 3000, fA: 0.06, fD: 0.6, fS: 0.5,
    aA: 0.05, aD: 0.4, aS: 0.8, aR: 0.3, revMix: 0.2, dlyMix: 0.1 });
  p('soft-brass', 'Soft Brass', { wave1: 'pulse', pw: 0.45, detune: 8, cutoff: 900, reso: 2, fenv: 1800, fA: 0.15, fD: 0.8, fS: 0.5,
    aA: 0.15, aS: 0.8, aR: 0.5, choOn: 1, revMix: 0.25 });
  p('synth-strings', 'Synth Strings', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, detune: 12, cutoff: 2500, reso: 1,
    lfoDest: 'pw', lfoRate: 0.5, lfoDepth: 0.5, aA: 0.4, aS: 0.8, aR: 1.2, choOn: 1, choMix: 0.45, revMix: 0.3 });
  p('solo-cello', 'Solo Cello', { detune: 4, sub: 0.3, mono: 1, glide: 0.08, slope24: 1, cutoff: 1400, reso: 2, fenv: 600, fA: 0.15, fS: 0.5,
    aA: 0.15, aS: 0.9, aR: 0.4, lfoDest: 'pitch', lfoRate: 5.5, lfoDepth: 0.1, dlyOn: 0, revMix: 0.3 });
  p('brass-stab', 'Brass Stab', { detune: 12, sub: 0.3, slope24: 1, cutoff: 600, reso: 3, fenv: 4200, fA: 0.01, fD: 0.25, fS: 0.2,
    aA: 0.01, aD: 0.3, aS: 0.3, aR: 0.15, revMix: 0.2, dlyMix: 0.1 });
  p('tape-strings', 'Tape Strings', { wave2: 'triangle', detune: 14, cutoff: 1800, reso: 1, lfoDest: 'pitch', lfoRate: 0.6, lfoDepth: 0.09,
    aA: 0.5, aS: 0.85, aR: 1.5, choOn: 1, choRate: 0.3, choDepth: 0.8, revMix: 0.35, dlyOn: 0 });

  p = P('C', 'FX');
  p('laser-sweep', 'Laser Sweep', { wave1: 'pulse', wave2: 'pulse', osc2: -12, detune: 20, cutoff: 6000, reso: 12,
    aA: 0.002, aD: 0.4, aS: 0.5, aR: 0.4, mono: 1, glide: 1, dlyTime: 0.2, dlyFb: 0.7, dlyMix: 0.5 });
  p('wind', 'Wind', { wave1: 'sine', wave2: 'sine', detune: 0, sub: 0, noise: 1, ftype: 'bandpass', cutoff: 900, reso: 10,
    lfoRate: 0.2, lfoDepth: 0.4, aA: 1.5, aS: 1, aR: 2.5, dlyOn: 0, revSize: 5, revMix: 0.5 });
  p('robot-talk', 'Robot Talk', { wave1: 'pulse', wave2: 'pulse', osc2: 6, detune: 30, sub: 0, cutoff: 600, reso: 8,
    lfoRate: 11, lfoDepth: 0.5, aA: 0.01, aS: 0.8, aR: 0.3, dlyTime: 0.12, dlyFb: 0.45, dlyMix: 0.3 });
  p('tape-space', 'Tape Space', { wave1: 'triangle', wave2: 'triangle', osc2: 7, detune: 10, cutoff: 2500, reso: 4, fenv: 2000, fD: 0.2,
    aA: 0.002, aD: 0.4, aS: 0, aR: 0.6, dlyTime: 0.66, dlyFb: 0.65, dlyMix: 0.45, revSize: 5, revMix: 0.4 });
  p('noise-burst', 'Noise Burst', { wave1: 'triangle', wave2: 'triangle', osc2: 12, detune: 0, sub: 0.3, noise: 1, drive: 0.3, cutoff: 5000, reso: 1,
    aA: 0.002, aD: 0.15, aS: 0, aR: 0.15, dlyMix: 0.15, revMix: 0.3 });
  p('siren', 'Siren', { wave1: 'sine', wave2: 'sine', osc2: 12, sub: 0, cutoff: 5000, reso: 1, lfoShape: 'triangle', lfoDest: 'pitch',
    lfoRate: 0.5, lfoDepth: 0.55, aS: 1, mono: 1, dlyMix: 0.3 });
  p('sci-fi-drip', 'Sci-Fi Drip', { wave1: 'sine', wave2: 'triangle', sub: 0, ftype: 'bandpass', cutoff: 400, reso: 10,
    lfoShape: 'square', lfoRate: 6, lfoDepth: 0.6, aS: 0.8, dlyTime: 0.25, dlyFb: 0.55, dlyMix: 0.4 });
  p('riser', 'Riser', { detune: 30, noise: 0.4, slope24: 1, cutoff: 150, reso: 8, fenv: 6000, fA: 4, fD: 1, fS: 1, fR: 1,
    aA: 3, aS: 1, aR: 1.5, lfoDest: 'pitch', lfoRate: 6, lfoDepth: 0.05, revSize: 5, revMix: 0.45 });

  window.FACTORY_PRESETS = (window.FACTORY_PRESETS || []).concat(list);
})();
