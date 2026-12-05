/* ============================================================
   Orange Squeezer large factory presets (128, in code).
   Banks A and B = the medium presets (the large voice is a superset of medium's, so they sound the same here).
   Banks C and D = large's own sounds, built on what medium doesn't have: osc 3, FM, unison, sync, filter 2,
   envelope 3, LFO 2, the mod matrix and the effects chain.
   Bank A / C: Keys, Lead, Bass, Pad. Bank B / D: Pluck, Arp, Strings, FX. 8 presets per category.
   Large-only values not listed in a preset come from the controls' defaults (= switched off).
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
  let p = P('A', 'Keys');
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

  p = P('A', 'Lead');
  p('pulse-lead', 'Pulse Lead', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, sub: 0, mono: 1, glide: 0.05, cutoff: 3000, reso: 4, fenv: 1800,
    fD: 0.4, fS: 0.3, aS: 0.9, lfoDest: 'pw', lfoRate: 0.8, lfoDepth: 0.5, dlyTime: 0.375, dlyMix: 0.25, revMix: 0.15 });
  p('fifth-lead', 'Fifth Lead', { osc2: 7, detune: 6, sub: 0, mono: 1, glide: 0.12, cutoff: 3500, reso: 5, fenv: 1200, fD: 0.4, fS: 0.4,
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

  p = P('A', 'Bass');
  p('sub-bass', 'Sub Bass', { wave1: 'sine', wave2: 'sine', detune: 0, sub: 0.6, cutoff: 600, reso: 1,
    aA: 0.003, aD: 0.4, aS: 0.8, aR: 0.12, mono: 1, glide: 0.03, dlyOn: 0, revOn: 0 });
  p('acid-line', 'Acid Line', { oscMix: -1, detune: 0, sub: 0, cutoff: 280, reso: 14, fenv: 4200, fA: 0.002, fD: 0.2,
    aA: 0.002, aD: 0.3, aS: 0.6, aR: 0.08, drive: 0.15, mono: 1, glide: 0.08, dlyTime: 0.32, dlyFb: 0.3, dlyMix: 0.12, revOn: 0 });
  p('ladder-bass', 'Ladder Bass', { osc2: -12, detune: 6, sub: 0.4, slope24: 1, cutoff: 500, reso: 5, fenv: 3000, fD: 0.35, fS: 0.15,
    aA: 0.002, aD: 0.5, aS: 0.6, aR: 0.1, drive: 0.2, mono: 1, dlyOn: 0, revOn: 0 });
  p('pulse-bass', 'Pulse Bass', { wave1: 'pulse', wave2: 'pulse', pw: 0.35, detune: 5, sub: 0.5, cutoff: 900, reso: 5, fenv: 2000,
    fD: 0.2, fS: 0.1, lfoDest: 'pw', lfoRate: 0.4, lfoDepth: 0.3, aA: 0.002, aD: 0.3, aS: 0.5, aR: 0.1, dlyOn: 0, revMix: 0.08 });
  p('reese', 'Reese', { detune: 28, sub: 0.3, slope24: 1, cutoff: 700, reso: 3, drive: 0.4, lfoRate: 0.2, lfoDepth: 0.2,
    aA: 0.01, aS: 1, aR: 0.2, mono: 1, choOn: 1, choMix: 0.25, dlyOn: 0, revOn: 0 });
  p('pluck-bass', 'Pluck Bass', { wave2: 'pulse', detune: 4, sub: 0.5, cutoff: 300, reso: 6, fenv: 3600, fA: 0.002, fD: 0.15,
    aA: 0.002, aD: 0.35, aS: 0, aR: 0.15, dlyOn: 0, revMix: 0.08 });
  p('wobble', 'Wobble', { detune: 14, sub: 0.7, slope24: 1, cutoff: 300, reso: 10, lfoRate: 3, lfoDepth: 0.55,
    aS: 1, aR: 0.15, mono: 1, drive: 0.3, dlyOn: 0, revOn: 0 });
  p('fuzz-bass', 'Fuzz Bass', { wave1: 'pulse', osc2: -12, drive: 1, cutoff: 1200, reso: 4, fenv: 1800, fD: 0.3, fS: 0.3,
    mono: 1, aA: 0.003, aS: 0.8, aR: 0.12, dlyOn: 0, revMix: 0.08 });

  p = P('A', 'Pad');
  p('warm-pad', 'Warm Pad', { detune: 20, sub: 0.2, cutoff: 1300, reso: 2, aA: 1.2, aD: 1, aS: 0.8, aR: 2.2, lfoRate: 0.3, lfoDepth: 0.1,
    choOn: 1, choMix: 0.4, dlyTime: 0.6, dlyFb: 0.45, dlyMix: 0.25, revSize: 3.5, revMix: 0.35 });
  p('juno-pad', 'Juno Pad', { wave1: 'pulse', wave2: 'pulse', pw: 0.35, detune: 10, sub: 0.4, cutoff: 1800, reso: 3,
    lfoDest: 'pw', lfoRate: 0.6, lfoDepth: 0.7, choOn: 1, choDepth: 0.6, choMix: 0.5, aA: 0.6, aD: 1, aS: 0.8, aR: 1.6, revMix: 0.3 });
  p('glass-pad', 'Glass Pad', { wave1: 'triangle', wave2: 'sine', osc2: 12, detune: 9, sub: 0, cutoff: 5000, reso: 6,
    aA: 0.9, aD: 1.5, aS: 0.7, aR: 2.5, choOn: 1, dlyTime: 0.75, dlyFb: 0.55, dlyMix: 0.35, revSize: 5, revMix: 0.4 });
  p('dark-drone', 'Dark Drone', { osc2: -12, detune: 25, sub: 0.8, noise: 0.08, slope24: 1, cutoff: 300, reso: 8,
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
  p = P('B', 'Pluck');
  p('classic-pluck', 'Classic Pluck', { ...PLUCK, dlyTime: 0.3, dlyFb: 0.4, dlyMix: 0.3 });
  p('harp-echo', 'Harp Echo', { wave1: 'triangle', wave2: 'triangle', osc2: 12, detune: 5, cutoff: 2200, reso: 3, fenv: 2400, fD: 0.3,
    aA: 0.002, aD: 0.7, aS: 0, aR: 0.8, dlyTime: 0.375, dlyFb: 0.55, dlyMix: 0.4, revMix: 0.25 });
  p('bell-pluck', 'Bell Pluck', { ...BELL, dlyTime: 0.45, dlyFb: 0.45, dlyMix: 0.3, revMix: 0.3 });
  p('pizzicato', 'Pizzicato', { detune: 10, sub: 0.1, slope24: 1, cutoff: 600, reso: 2, fenv: 3600, fA: 0.002, fD: 0.12,
    aA: 0.002, aD: 0.25, aS: 0, aR: 0.2, dlyOn: 0, revSize: 2.5, revMix: 0.35 });
  p('koto', 'Koto', { wave1: 'pulse', wave2: 'triangle', pw: 0.15, osc2: 12, sub: 0, cutoff: 1100, reso: 8,
    fenv: 3000, fA: 0.002, fD: 0.2, aA: 0.002, aD: 0.8, aS: 0, aR: 0.6, dlyTime: 0.25, dlyFb: 0.3, dlyMix: 0.15, revMix: 0.25 });
  p('wood-mallet', 'Wood Mallet', { wave1: 'triangle', wave2: 'sine', osc2: 24, detune: 0, sub: 0, cutoff: 3000, reso: 2,
    aA: 0.002, aD: 0.25, aS: 0, aR: 0.25, dlyOn: 0, revMix: 0.2 });
  p('muted-pulse', 'Muted Pulse', { wave1: 'pulse', wave2: 'pulse', pw: 0.3, detune: 6, sub: 0.3, slope24: 1, cutoff: 500, reso: 4,
    fenv: 2400, fA: 0.002, fD: 0.1, aA: 0.002, aD: 0.2, aS: 0, aR: 0.15, dlyTime: 0.25, dlyFb: 0.45, dlyMix: 0.3 });
  p('steel-drum', 'Steel Drum', { wave1: 'sine', wave2: 'triangle', osc2: 12, oscMix: -0.3, detune: 6, sub: 0, cutoff: 4000, reso: 2,
    fenv: 1200, fA: 0.002, fD: 0.1, aA: 0.002, aD: 0.6, aS: 0, aR: 0.5, revMix: 0.25 });

  p = P('B', 'Arp');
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

  p = P('B', 'Strings');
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

  p = P('B', 'FX');
  p('laser-glide', 'Laser Glide', { wave1: 'pulse', wave2: 'pulse', osc2: -12, detune: 20, cutoff: 6000, reso: 12,
    aA: 0.002, aD: 0.4, aS: 0.5, aR: 0.4, mono: 1, glide: 1, dlyTime: 0.2, dlyFb: 0.7, dlyMix: 0.5 });
  p('wind', 'Wind', { wave1: 'sine', wave2: 'sine', detune: 0, sub: 0, noise: 1, ftype: 'bandpass', cutoff: 900, reso: 10,
    lfoRate: 0.2, lfoDepth: 0.4, aA: 1.5, aS: 1, aR: 2.5, dlyOn: 0, revSize: 5, revMix: 0.5 });
  p('robot-wobble', 'Robot Wobble', { wave1: 'pulse', wave2: 'pulse', osc2: 6, detune: 30, sub: 0, cutoff: 600, reso: 8,
    lfoRate: 11, lfoDepth: 0.5, aA: 0.01, aS: 0.8, aR: 0.3, dlyTime: 0.12, dlyFb: 0.45, dlyMix: 0.3 });
  p('space-echo', 'Space Echo', { wave1: 'triangle', wave2: 'triangle', osc2: 7, detune: 10, cutoff: 2500, reso: 4, fenv: 2000, fD: 0.2,
    aA: 0.002, aD: 0.4, aS: 0, aR: 0.6, dlyTime: 0.66, dlyFb: 0.65, dlyMix: 0.45, revSize: 5, revMix: 0.4 });
  p('noise-hit', 'Noise Hit', { wave1: 'triangle', wave2: 'triangle', osc2: 12, detune: 0, sub: 0.3, noise: 1, drive: 0.3, cutoff: 5000, reso: 1,
    aA: 0.002, aD: 0.15, aS: 0, aR: 0.15, dlyMix: 0.15, revMix: 0.3 });
  p('siren', 'Siren', { wave1: 'sine', wave2: 'sine', osc2: 12, sub: 0, cutoff: 5000, reso: 1, lfoShape: 'triangle', lfoDest: 'pitch',
    lfoRate: 0.5, lfoDepth: 0.55, aS: 1, mono: 1, dlyMix: 0.3 });
  p('sci-fi-drip', 'Sci-Fi Drip', { wave1: 'sine', wave2: 'triangle', sub: 0, ftype: 'bandpass', cutoff: 400, reso: 10,
    lfoShape: 'square', lfoRate: 6, lfoDepth: 0.6, aS: 0.8, dlyTime: 0.25, dlyFb: 0.55, dlyMix: 0.4 });
  p('riser', 'Riser', { detune: 30, noise: 0.4, slope24: 1, cutoff: 150, reso: 8, fenv: 6000, fA: 4, fD: 1, fS: 1, fR: 1,
    aA: 3, aS: 1, aR: 1.5, lfoDest: 'pitch', lfoRate: 6, lfoDepth: 0.05, revSize: 5, revMix: 0.45 });

  /* ==================== Bank C (large's own sounds) ==================== */
  // Helpers: mod matrix routes (mx-<source>-<destination> = 1), unison, envelope 3
  const MX = (src, ...dst) => Object.fromEntries(dst.map(d => [`mx-${src}-${d}`, 1]));
  const UNI4 = { unison: '4', uniSpread: 24 }, UNI2 = { unison: '2', uniSpread: 14 };
  const E3 = (a, d, s, r) => ({ eA: a, eD: d, eS: s, eR: r });
  const FMKEY = { wave1: 'sine', wave2: 'sine', oscMix: -1, detune: 2, sub: 0, osc3Wave: 'sine', cutoff: 9000, reso: 0.5 };

  p = P('C', 'Keys');
  p('fm-ep', 'FM Electric Piano', { ...FMKEY, osc3: 12, fmAmt: 0.3, ...E3(0.002, 0.9, 0.05, 0.4), ...MX('env3', 'fm'), mxAmtEnv3: 0.55,
    ...MX('vel', 'fm'), mxAmtVel: 0.35, aA: 0.002, aD: 2.2, aS: 0.2, aR: 0.6, choOn: 1, choMix: 0.3, dlyMix: 0.1, revMix: 0.18 });
  p('fm-bell-keys', 'FM Bell Keys', { ...FMKEY, osc3: 19, fmAmt: 0.45, ...E3(0.002, 1.4, 0, 0.8), ...MX('env3', 'fm'), mxAmtEnv3: 0.5,
    aA: 0.002, aD: 2.6, aS: 0, aR: 1.2, revMix: 0.35, dlyMix: 0.15 });
  p('driven-wurly', 'Driven Wurly', { wave1: 'triangle', wave2: 'sine', osc2: 12, oscMix: -0.4, sub: 0, cutoff: 2200, reso: 1, fenv: 1800,
    fA: 0.002, fD: 0.4, aA: 0.002, aD: 1.8, aS: 0.25, aR: 0.4, lfoDest: 'amp', lfoRate: 5, lfoDepth: 0.3,
    fxDrvOn: 1, fxDrv: 0.5, fxDrvTone: 0.45, fxDrvMix: 0.8, dlyOn: 0, revMix: 0.15 });
  p('rotary-organ', 'Rotary Organ', { wave1: 'sine', wave2: 'sine', osc2: 12, detune: 2, sub: 0.35, osc3Wave: 'sine', osc3: 19, osc3Lvl: 0.45,
    cutoff: 5000, reso: 0.5, aA: 0.005, aD: 0.1, aS: 1, aR: 0.06, choOn: 1, modType: 'phaser', choRate: 5.5, choDepth: 0.4, choMix: 0.45,
    fxDrvOn: 1, fxDrv: 0.25, fxDrvMix: 0.5, dlyOn: 0, revMix: 0.15 });
  p('glass-keys', 'Glass Keys', { wave1: 'sine', wave2: 'triangle', osc2: 12, oscMix: -0.3, sub: 0, osc3Wave: 'sine', osc3: 24, osc3Lvl: 0.35,
    fmAmt: 0.08, cutoff: 7000, reso: 0.5, aA: 0.002, aD: 1.6, aS: 0.1, aR: 1, dlyTime: 0.42, dlyMix: 0.22, revMix: 0.35 });
  p('sync-clav', 'Sync Clav', { wave1: 'pulse', wave2: 'sawtooth', pw: 0.3, sync: 1, osc2: 12, oscMix: 0.4, sub: 0, cutoff: 3200, reso: 3,
    ...E3(0.002, 0.25, 0, 0.1), ...MX('env3', 'osc2'), mxAmtEnv3: 0.4, aA: 0.002, aD: 0.4, aS: 0.15, aR: 0.08, dlyOn: 0, revMix: 0.1 });
  p('hybrid-piano', 'Hybrid Piano', { wave2: 'triangle', osc2: 12, oscMix: -0.2, ...UNI2, sub: 0.1, slope24: 1, cutoff: 800, reso: 1,
    fenv: 4200, fA: 0.002, fD: 1, fS: 0.1, fRoute: 'parallel', f2type: 'highpass', cutoff2: 2500, reso2: 0.7, f2Env: 0,
    aA: 0.002, aD: 2.4, aS: 0.05, aR: 0.5, ...MX('vel', 'cutoff'), mxAmtVel: 0.3, revMix: 0.25 });
  p('lofi-keys', 'Lo-Fi Keys', { wave1: 'triangle', wave2: 'triangle', osc2: 12, oscMix: -0.4, sub: 0.1, cutoff: 1700, reso: 1,
    aA: 0.005, aD: 1.5, aS: 0.3, aR: 0.4, lfo2Rate: 0.4, ...MX('lfo2', 'pitch'), mxAmtLfo2: 0.012,
    fxDrvOn: 1, fxDrv: 0.35, fxDrvTone: 0.2, fxDrvMix: 0.7, dlyMix: 0.12, revMix: 0.2 });

  p = P('C', 'Lead');
  p('supersaw-lead', 'Supersaw Lead', { ...UNI4, uniSpread: 26, detune: 12, sub: 0.2, mono: 1, glide: 0.05, cutoff: 4200, reso: 3,
    fenv: 1200, fD: 0.4, fS: 0.5, aS: 0.9, dlyTime: 0.375, dlyMix: 0.25, revMix: 0.2 });
  p('sync-lead', 'Sync Lead', { sync: 1, osc2: 12, oscMix: 0.5, sub: 0, mono: 1, glide: 0.06, cutoff: 5000, reso: 2,
    ...E3(0.002, 0.5, 0.2, 0.3), ...MX('env3', 'osc2'), mxAmtEnv3: 0.5, ...MX('modw', 'osc2'), mxAmtModw: 0.6,
    aS: 0.9, dlyTime: 0.33, dlyMix: 0.22 });
  p('fm-lead', 'FM Lead', { wave1: 'sine', wave2: 'sawtooth', oscMix: -0.4, sub: 0, osc3Wave: 'sine', osc3: 12, fmAmt: 0.35,
    mono: 1, glide: 0.05, cutoff: 6000, reso: 1, aS: 0.9, lfoDest: 'pitch', lfoRate: 5.5, lfoDepth: 0.08, dlyMix: 0.2 });
  p('screamer', 'Screamer', { detune: 10, sub: 0.3, drive: 0.6, mono: 1, glide: 0.04, cutoff: 2600, reso: 8, fenv: 1500, fD: 0.3, fS: 0.5,
    aS: 0.9, fxDrvOn: 1, fxDrv: 0.75, fxDrvTone: 0.55, fxDrvMix: 0.9, dlyMix: 0.18, revMix: 0.15 });
  p('auto-wah-lead', 'Auto-Wah Lead', { wave1: 'pulse', pw: 0.35, sub: 0, mono: 1, cutoff: 900, reso: 12, aS: 0.9,
    lfo2Shape: 'triangle', lfo2Sync: 1, lfo2Rate: 0.6, ...MX('lfo2', 'cutoff'), mxAmtLfo2: 0.5, dlyMix: 0.2 });
  p('three-osc-lead', 'Three Osc Lead', { osc2: 7, detune: 5, osc3Wave: 'sawtooth', osc3: -12, osc3Lvl: 0.6, sub: 0, mono: 1, glide: 0.08,
    slope24: 1, cutoff: 1800, reso: 5, fenv: 2400, fD: 0.5, fS: 0.4, aS: 0.9, dlyMix: 0.2 });
  p('ribbon-whistle', 'Ribbon Whistle', { wave1: 'sine', wave2: 'sine', osc2: 12, oscMix: -0.6, sub: 0, noise: 0.04, osc3Wave: 'sine',
    osc3: 24, osc3Lvl: 0.15, mono: 1, glide: 0.1, cutoff: 6000, reso: 0.5, aA: 0.04, aS: 1, aR: 0.3,
    ...MX('modw', 'pitch'), mxAmtModw: 0.04, lfo2Rate: 5.5, revMix: 0.3, dlyMix: 0.2 });
  p('phase-lead', 'Phase Lead', { wave1: 'pulse', wave2: 'pulse', pw: 0.25, detune: 6, sub: 0.2, mono: 1, glide: 0.04, cutoff: 3500, reso: 3,
    lfoDest: 'pw', lfoRate: 0.7, lfoDepth: 0.5, aS: 0.9, choOn: 1, modType: 'phaser', choRate: 0.6, choDepth: 0.7, choMix: 0.5, dlyMix: 0.2 });

  p = P('C', 'Bass');
  p('three-osc-bass', 'Three Osc Bass', { detune: 6, osc3Wave: 'pulse', osc3: -12, osc3Lvl: 0.7, sub: 0, mono: 1, slope24: 1,
    cutoff: 300, reso: 3, fenv: 3000, fA: 0.002, fD: 0.3, fS: 0.2, aA: 0.002, aS: 0.9, aR: 0.12, dlyOn: 0, revOn: 0 });
  p('fm-bass', 'FM Bass', { wave1: 'sine', wave2: 'sine', oscMix: -1, sub: 0.3, osc3Wave: 'sine', fmAmt: 0.25, mono: 1,
    ...E3(0.002, 0.3, 0.1, 0.1), ...MX('env3', 'fm'), mxAmtEnv3: 0.6, cutoff: 4000, reso: 1, aA: 0.002, aS: 0.9, aR: 0.1, dlyOn: 0, revOn: 0 });
  p('unison-reese', 'Unison Reese', { ...UNI2, uniSpread: 22, detune: 16, sub: 0.4, mono: 1, cutoff: 650, reso: 2, slope24: 1,
    lfo2Rate: 0.25, ...MX('lfo2', 'cutoff'), mxAmtLfo2: 0.15, aA: 0.005, aS: 1, aR: 0.2, dlyOn: 0, revMix: 0.1 });
  p('sync-bass', 'Sync Bass', { sync: 1, osc2: 19, oscMix: 0.3, sub: 0.4, mono: 1, cutoff: 1400, reso: 2,
    ...E3(0.002, 0.25, 0, 0.1), ...MX('env3', 'osc2'), mxAmtEnv3: 0.45, aA: 0.002, aS: 0.85, aR: 0.1, dlyOn: 0, revOn: 0 });
  p('acid-drive', 'Acid Drive', { wave2: 'pulse', oscMix: -0.6, sub: 0, mono: 1, glide: 0.06, cutoff: 350, reso: 16, fenv: 4200,
    fA: 0.002, fD: 0.2, fS: 0, aS: 0.9, aR: 0.1, fxDrvOn: 1, fxDrv: 0.6, fxDrvTone: 0.5, fxDrvMix: 0.8, dlyMix: 0.15, revOn: 0 });
  p('sub-wobble', 'Sub Wobble', { detune: 8, sub: 0.6, mono: 1, slope24: 1, cutoff: 400, reso: 7, lfo2Shape: 'sine', lfo2Sync: 1,
    lfo2Rate: 1.8, ...MX('lfo2', 'cutoff'), mxAmtLfo2: 0.45, aA: 0.005, aS: 1, aR: 0.15, dlyOn: 0, revMix: 0.1 });
  p('growl-bass', 'Growl Bass', { detune: 10, sub: 0.4, mono: 1, cutoff: 320, reso: 4, fenv: 1800, fD: 0.4, fS: 0.3,
    fRoute: 'parallel', f2type: 'bandpass', cutoff2: 1600, reso2: 7, lfo2Rate: 3, lfo2Sync: 1, ...MX('lfo2', 'filt2'), mxAmtLfo2: 0.35,
    aA: 0.003, aS: 0.9, aR: 0.12, fxDrvOn: 1, fxDrv: 0.4, fxDrvMix: 0.6, dlyOn: 0, revOn: 0 });
  p('velocity-bass', 'Velocity Bass', { wave2: 'pulse', pw: 0.4, oscMix: -0.3, sub: 0.4, mono: 1, slope24: 1,
    cutoff: 250, reso: 4, fenv: 2400, fA: 0.002, fD: 0.25, fS: 0, ...MX('vel', 'cutoff'), mxAmtVel: 0.55, aA: 0.002, aS: 0.8, aR: 0.1, dlyOn: 0, revOn: 0 });

  p = P('C', 'Pad');
  p('super-pad', 'Super Pad', { ...UNI4, uniSpread: 30, detune: 10, sub: 0.2, cutoff: 1800, reso: 1, aA: 0.8, aS: 0.85, aR: 1.8,
    fenv: 800, fA: 1.2, fS: 0.5, choOn: 1, choMix: 0.4, revSize: 4, revMix: 0.4 });
  p('phaser-pad', 'Phaser Pad', { wave1: 'pulse', wave2: 'sawtooth', pw: 0.35, detune: 12, cutoff: 2600, reso: 1, aA: 0.6, aS: 0.9, aR: 1.5,
    choOn: 1, modType: 'phaser', choRate: 0.3, choDepth: 0.8, choMix: 0.55, revSize: 4, revMix: 0.35 });
  p('evolving-pad', 'Evolving Pad', { ...UNI2, detune: 9, cutoff: 900, reso: 4, aA: 1.5, aS: 0.9, aR: 2.5, lfo2Rate: 0.12,
    ...MX('lfo2', 'cutoff', 'pw'), mxAmtLfo2: 0.35, ...E3(3, 2, 0.6, 2), ...MX('env3', 'filt2'), mxAmtEnv3: 0.5,
    fRoute: 'parallel', f2type: 'bandpass', cutoff2: 1400, reso2: 5, choOn: 1, revSize: 5, revMix: 0.45 });
  p('fm-glass-pad', 'FM Glass Pad', { wave1: 'sine', wave2: 'triangle', osc2: 12, detune: 6, sub: 0, osc3Wave: 'sine', osc3: 19, fmAmt: 0.12,
    lfo2Rate: 0.2, ...MX('lfo2', 'fm'), mxAmtLfo2: 0.25, cutoff: 6000, reso: 0.5, aA: 1, aS: 0.9, aR: 2, choOn: 1, revSize: 5, revMix: 0.45 });
  p('dual-filter-pad', 'Dual Filter Pad', { detune: 12, sub: 0.2, cutoff: 700, reso: 3, fRoute: 'parallel', f2type: 'highpass', cutoff2: 2200,
    reso2: 4, lfo2Shape: 'triangle', lfo2Rate: 0.15, ...MX('lfo2', 'filt2'), mxAmtLfo2: -0.5, aA: 0.9, aS: 0.9, aR: 2, choOn: 1, revMix: 0.4 });
  p('abyss-drone', 'Abyss Drone', { detune: 14, osc3Wave: 'sawtooth', osc3: -12, osc3Lvl: 0.6, sub: 0.3, noise: 0.1, slope24: 1, cutoff: 380, reso: 6,
    lfo2Rate: 0.07, ...MX('lfo2', 'cutoff'), mxAmtLfo2: 0.2, aA: 2, aS: 1, aR: 3, dlyTime: 0.8, dlyFb: 0.55, dlyMix: 0.3, revSize: 7, revMix: 0.55 });
  p('sync-pad', 'Sync Pad', { sync: 1, osc2: 12, oscMix: 0.2, detune: 8, ...UNI2, cutoff: 3000, reso: 1, lfo2Rate: 0.18,
    ...MX('lfo2', 'osc2'), mxAmtLfo2: 0.25, aA: 0.7, aS: 0.85, aR: 1.8, choOn: 1, revSize: 4, revMix: 0.4 });
  p('vox-pad', 'Vox Pad', { detune: 10, sub: 0, ftype: 'bandpass', cutoff: 700, reso: 6, fRoute: 'parallel', f2type: 'bandpass',
    cutoff2: 1150, reso2: 7, lfo2Rate: 0.3, ...MX('lfo2', 'cutoff', 'filt2'), mxAmtLfo2: 0.08, aA: 0.6, aS: 0.9, aR: 1.6,
    choOn: 1, choMix: 0.5, revSize: 4, revMix: 0.4 });

  /* ==================== Bank D ==================== */
  const PL = { aA: 0.002, aD: 0.45, aS: 0, aR: 0.35 };
  p = P('D', 'Pluck');
  p('fm-pluck', 'FM Pluck', { ...FMKEY, osc3: 12, fmAmt: 0.15, ...E3(0.002, 0.18, 0, 0.1), ...MX('env3', 'fm'), mxAmtEnv3: 0.7, ...PL, dlyMix: 0.2, revMix: 0.2 });
  p('sync-pluck', 'Sync Pluck', { sync: 1, osc2: 7, oscMix: 0.4, sub: 0.1, cutoff: 4000, reso: 2, ...E3(0.002, 0.15, 0, 0.1),
    ...MX('env3', 'osc2'), mxAmtEnv3: 0.6, ...PL, dlyTime: 0.25, dlyMix: 0.25 });
  p('kalimba', 'Kalimba', { ...FMKEY, osc3: 24, fmAmt: 0.1, ...E3(0.002, 0.08, 0, 0.05), ...MX('env3', 'fm'), mxAmtEnv3: 0.8,
    aA: 0.002, aD: 0.9, aS: 0, aR: 0.6, revMix: 0.3, dlyMix: 0.12 });
  p('wide-harp', 'Wide Harp', { ...UNI2, detune: 6, sub: 0.1, cutoff: 500, reso: 3, fenv: 4000, fA: 0.002, fD: 0.3, fS: 0, ...PL, aD: 0.9, aR: 0.8,
    choOn: 1, revSize: 3, revMix: 0.35 });
  p('drive-pluck', 'Drive Pluck', { wave1: 'pulse', pw: 0.3, sub: 0.2, cutoff: 600, reso: 6, fenv: 3600, fA: 0.002, fD: 0.15, ...PL,
    fxDrvOn: 1, fxDrv: 0.55, fxDrvTone: 0.5, fxDrvMix: 0.8, dlyTime: 0.3, dlyMix: 0.22 });
  p('filtered-koto', 'Filtered Koto', { wave1: 'pulse', wave2: 'triangle', pw: 0.18, oscMix: -0.3, sub: 0, cutoff: 1800, reso: 3, fenv: 2000, fD: 0.2,
    fRoute: 'series', f2type: 'highpass', cutoff2: 300, reso2: 1, f2Env: 0, aA: 0.002, aD: 1.1, aS: 0, aR: 0.6, revMix: 0.3 });
  p('marimba', 'Marimba', { ...FMKEY, osc3: 31, fmAmt: 0.12, ...E3(0.002, 0.05, 0, 0.05), ...MX('env3', 'fm'), mxAmtEnv3: 0.9,
    aA: 0.002, aD: 0.6, aS: 0, aR: 0.4, revMix: 0.2 });
  p('fm-steel-drum', 'FM Steel Drum', { ...FMKEY, osc3: 7, fmAmt: 0.3, ...E3(0.002, 0.3, 0, 0.2), ...MX('env3', 'fm'), mxAmtEnv3: 0.4,
    aA: 0.002, aD: 1, aS: 0, aR: 0.6, revMix: 0.25, dlyMix: 0.15 });

  p = P('D', 'Arp');
  p('fm-arp', 'FM Arp', { ...FMKEY, osc3: 12, fmAmt: 0.15, ...E3(0.002, 0.15, 0, 0.1), ...MX('env3', 'fm'), mxAmtEnv3: 0.6, ...PL, ...ARP,
    arpRange: '2', dlyTime: 0.375, dlyMix: 0.3, revMix: 0.2 });
  p('supersaw-arp', 'Supersaw Arp', { ...UNI4, detune: 10, cutoff: 900, reso: 4, fenv: 3000, fA: 0.002, fD: 0.15, ...PL, ...ARP,
    arpMode: 'updown', arpRange: '2', dlyTime: 0.375, dlyMix: 0.3, revMix: 0.25 });
  p('sync-arp', 'Sync Arp', { sync: 1, osc2: 12, oscMix: 0.4, cutoff: 3500, reso: 2, ...E3(0.002, 0.12, 0, 0.1), ...MX('env3', 'osc2'),
    mxAmtEnv3: 0.5, ...PL, ...ARP, arpRate: '16', dlyMix: 0.25 });
  p('acid-arp', 'Acid Arp', { wave2: 'pulse', oscMix: -0.5, sub: 0, cutoff: 400, reso: 15, fenv: 3600, fA: 0.002, fD: 0.15, fS: 0,
    aA: 0.002, aD: 0.25, aS: 0.4, aR: 0.08, ...ARP, arpRange: '2', arpMode: 'random', fxDrvOn: 1, fxDrv: 0.5, fxDrvMix: 0.7, dlyMix: 0.2 });
  p('lfo-gate', 'LFO Gate', { ...UNI2, detune: 12, cutoff: 2500, reso: 2, aA: 0.01, aS: 1, aR: 0.4, lfo2Shape: 'square', lfo2Sync: 1,
    lfo2Rate: 3, ...MX('lfo2', 'amp'), mxAmtLfo2: 1, ...ARP, arpRate: '4', arpRange: '1', revMix: 0.3, dlyMix: 0.25 });
  p('phase-arp', 'Phase Arp', { wave1: 'pulse', pw: 0.3, sub: 0.1, cutoff: 1200, reso: 4, fenv: 2400, fA: 0.002, fD: 0.2, ...PL, ...ARP,
    choOn: 1, modType: 'phaser', choRate: 0.4, choDepth: 0.7, choMix: 0.5, dlyMix: 0.25 });
  p('random-bells', 'Random Bells', { ...FMKEY, osc3: 19, fmAmt: 0.35, ...E3(0.002, 0.8, 0, 0.5), ...MX('env3', 'fm'), mxAmtEnv3: 0.4,
    aA: 0.002, aD: 1.2, aS: 0, aR: 1, ...ARP, arpMode: 'random', arpRange: '3', arpRate: '8', dlyTime: 0.5, dlyFb: 0.5, dlyMix: 0.35, revMix: 0.4 });
  p('octave-bass-arp', 'Octave Bass Arp', { osc3Wave: 'pulse', osc3: -12, osc3Lvl: 0.5, sub: 0, mono: 0, slope24: 1, cutoff: 500, reso: 5,
    fenv: 2400, fA: 0.002, fD: 0.15, aA: 0.002, aD: 0.2, aS: 0.3, aR: 0.08, ...ARP, arpRange: '2', arpRate: '8', dlyOn: 0, revMix: 0.1 });

  p = P('D', 'Strings');
  p('super-strings', 'Super Strings', { ...UNI4, uniSpread: 18, detune: 8, cutoff: 2600, reso: 1, aA: 0.45, aS: 0.85, aR: 1.3,
    choOn: 1, choMix: 0.35, revSize: 3, revMix: 0.35 });
  p('phaser-ensemble', 'Phaser Ensemble', { wave1: 'pulse', wave2: 'sawtooth', pw: 0.3, detune: 12, cutoff: 3000, reso: 1, aA: 0.35, aS: 0.85, aR: 1.2,
    lfoDest: 'pw', lfoRate: 0.5, lfoDepth: 0.4, choOn: 1, modType: 'phaser', choRate: 0.25, choDepth: 0.6, choMix: 0.5, revMix: 0.3 });
  p('big-brass', 'Big Brass', { ...UNI2, detune: 10, sub: 0.3, slope24: 1, cutoff: 700, reso: 2, fenv: 3600, fA: 0.06, fD: 0.4, fS: 0.4,
    ...MX('vel', 'cutoff'), mxAmtVel: 0.25, aA: 0.04, aS: 0.85, aR: 0.25, revMix: 0.25 });
  p('sync-brass', 'Sync Brass', { sync: 1, osc2: 7, oscMix: 0.2, detune: 8, cutoff: 1500, reso: 2, fenv: 1500, fA: 0.05, fD: 0.4, fS: 0.5,
    ...E3(0.05, 0.4, 0.3, 0.3), ...MX('env3', 'osc2'), mxAmtEnv3: 0.3, aA: 0.03, aS: 0.85, aR: 0.25, revMix: 0.25 });
  p('fm-brass', 'FM Brass', { wave1: 'sine', wave2: 'sawtooth', oscMix: -0.5, sub: 0, osc3Wave: 'sine', fmAmt: 0.15, ...E3(0.08, 0.4, 0.4, 0.3),
    ...MX('env3', 'fm'), mxAmtEnv3: 0.4, cutoff: 5000, reso: 0.5, aA: 0.05, aS: 0.85, aR: 0.3, revMix: 0.25 });
  p('orchestra', 'Orchestra', { ...UNI4, detune: 10, osc3Wave: 'triangle', osc3: 12, osc3Lvl: 0.3, cutoff: 2200, reso: 1, aA: 0.6, aS: 0.9, aR: 1.8,
    ...MX('modw', 'cutoff'), mxAmtModw: 0.4, choOn: 1, revSize: 5, revMix: 0.45 });
  p('wide-pizzicato', 'Wide Pizzicato', { ...UNI2, detune: 6, cutoff: 700, reso: 2, fenv: 3000, fA: 0.002, fD: 0.15, aA: 0.002, aD: 0.3, aS: 0, aR: 0.25, revMix: 0.35 });
  p('viola-solo', 'Viola Solo', { detune: 4, sub: 0.2, mono: 1, glide: 0.08, slope24: 1, cutoff: 1800, reso: 2, fenv: 600, fA: 0.12, fS: 0.5,
    aA: 0.12, aS: 0.9, aR: 0.4, ...MX('modw', 'pitch'), mxAmtModw: 0.03, lfo2Rate: 5.5, fRoute: 'parallel', f2type: 'bandpass',
    cutoff2: 1100, reso2: 3, revMix: 0.3, dlyOn: 0 });

  p = P('D', 'FX');
  p('fm-metal', 'FM Metal', { ...FMKEY, osc3: 13, osc3Fine: 30, fmAmt: 0.8, aA: 0.002, aD: 1.5, aS: 0.2, aR: 1.2, revMix: 0.4, dlyMix: 0.3 });
  p('sync-sweep', 'Sync Sweep', { sync: 1, osc2: 0, oscMix: 0.6, cutoff: 6000, reso: 2, lfo2Shape: 'triangle', lfo2Rate: 0.3,
    ...MX('lfo2', 'osc2'), mxAmtLfo2: 0.6, aS: 1, aR: 0.6, dlyMix: 0.3, revMix: 0.3 });
  p('ring-tone', 'Ring Tone', { wave1: 'sine', wave2: 'sine', oscMix: -1, sub: 0, osc3Wave: 'pulse', osc3: 31, fmAmt: 0.6,
    cutoff: 8000, reso: 0.5, aA: 0.002, aD: 0.8, aS: 0.3, aR: 0.6, dlyTime: 0.2, dlyFb: 0.5, dlyMix: 0.3 });
  p('zap', 'Zap', { wave1: 'pulse', wave2: 'pulse', sub: 0, ...E3(0.002, 0.15, 0, 0.1), ...MX('env3', 'pitch'), mxAmtEnv3: 1,
    cutoff: 5000, reso: 4, aA: 0.002, aD: 0.25, aS: 0, aR: 0.2, dlyTime: 0.15, dlyFb: 0.5, dlyMix: 0.35 });
  p('alarm', 'Alarm', { wave1: 'pulse', wave2: 'pulse', osc2: 12, sub: 0, lfo2Shape: 'square', lfo2Rate: 2.5, ...MX('lfo2', 'pitch'),
    mxAmtLfo2: 0.25, cutoff: 4000, reso: 2, aS: 1, mono: 1, dlyMix: 0.2 });
  p('ocean', 'Ocean', { noise: 1, sub: 0, oscMix: -1, wave1: 'sine', cutoff: 800, reso: 3, lfo2Rate: 0.08, ...MX('lfo2', 'cutoff', 'amp'),
    mxAmtLfo2: 0.5, aA: 2, aS: 1, aR: 3, dlyOn: 0, revSize: 6, revMix: 0.5 });
  p('broken-radio', 'Broken Radio', { wave1: 'pulse', noise: 0.3, ftype: 'bandpass', cutoff: 1500, reso: 9, lfo2Shape: 'square', lfo2Rate: 7,
    ...MX('lfo2', 'cutoff'), mxAmtLfo2: 0.3, aS: 1, fxDrvOn: 1, fxDrv: 0.8, fxDrvTone: 0.3, fxDrvMix: 1, dlyMix: 0.2 });
  p('ufo', 'UFO', { wave1: 'sine', wave2: 'triangle', osc2: 7, sub: 0, osc3Wave: 'sine', osc3: 5, fmAmt: 0.4, lfo2Shape: 'triangle', lfo2Rate: 0.6,
    ...MX('lfo2', 'fm', 'pitch'), mxAmtLfo2: 0.3, cutoff: 5000, reso: 2, aA: 0.5, aS: 1, aR: 1.5, dlyTime: 0.45, dlyFb: 0.6, dlyMix: 0.4, revMix: 0.4 });

  window.FACTORY_PRESETS = list;
})();
