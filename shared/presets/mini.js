/* ============================================================
   Orange Squeezer factory presets, mini tier (30): bank A. Every model lists them.
   Written in the old Mini Synth terms (the same values the database copy had, see
   supabase/migrations/002_factory_presets.sql), translated on load by OS_PARAMS.fromOldMini (shared/params.js,
   load it first) into the shared parameters. They use only the controls mini has.
   slug = permanent preset identifier (don't change after publishing; "last preset" and favorites store it).
   ============================================================ */
(function () {
  // Base values (= the synth's startup settings); each preset overrides some of them
  const BASE = {
    wave: 'sawtooth', detune: 8, sub: 0.3, osc2: 0, noise: 0,
    attack: 0.02, decay: 0.25, sustain: 0.6, release: 0.4,
    cutoff: 2400, reso: 3, fenv: 0, fdecay: 0.3,
    lfoRate: 4, lfoDepth: 0, glide: 0, mono: 0,
    delayTime: 0.3, feedback: 0.35, mix: 0.25,
  };
  const P = (slug, name, category, params) => ({ slug, name, category, bank: 'A', params: window.OS_PARAMS.fromOldMini({ ...BASE, ...params }) });

  window.FACTORY_PRESETS = (window.FACTORY_PRESETS || []).concat([
    // ---------- Init ----------
    P('init-saw', 'Init Saw', 'Init', {}),

    // ---------- Bass ----------
    P('rubber-sub', 'Rubber Sub', 'Bass', { wave: 'sine', detune: 0, sub: 0.8, cutoff: 900, reso: 1,
      attack: 0.005, decay: 0.4, sustain: 0.7, release: 0.15, mono: 1, glide: 0.04, mix: 0, feedback: 0 }),
    P('acid-line', 'Acid Line', 'Bass', { detune: 0, sub: 0, cutoff: 300, reso: 16, fenv: 3600, fdecay: 0.22,
      attack: 0.005, decay: 0.3, sustain: 0.5, release: 0.08, mono: 1, glide: 0.08, delayTime: 0.32, feedback: 0.3, mix: 0.12 }),
    P('fat-saw-bass', 'Fat Saw Bass', 'Bass', { detune: 18, sub: 0.6, osc2: -12, cutoff: 700, reso: 4, fenv: 2400, fdecay: 0.3,
      attack: 0.005, decay: 0.5, sustain: 0.4, release: 0.12, mono: 1, mix: 0 }),
    P('hollow-square-bass', 'Hollow Square Bass', 'Bass', { wave: 'square', detune: 4, sub: 0.5, cutoff: 1200, reso: 6,
      fenv: 1800, fdecay: 0.18, attack: 0.005, decay: 0.25, sustain: 0.3, release: 0.1, mix: 0 }),
    P('wobble', 'Wobble', 'Bass', { detune: 12, sub: 0.7, cutoff: 400, reso: 10, lfoRate: 3, lfoDepth: 2000,
      attack: 0.01, sustain: 0.9, release: 0.15, mono: 1, mix: 0 }),

    // ---------- Lead ----------
    P('fifth-lead', 'Fifth Lead', 'Lead', { detune: 6, sub: 0, osc2: 7, cutoff: 3500, reso: 5, fenv: 1200, fdecay: 0.4,
      attack: 0.01, decay: 0.3, sustain: 0.8, release: 0.3, mono: 1, glide: 0.12, delayTime: 0.38, feedback: 0.4, mix: 0.3 }),
    P('chip-lead', 'Chip Lead', 'Lead', { wave: 'square', detune: 0, sub: 0, osc2: 12, cutoff: 8000, reso: 1,
      attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.08, mono: 1, glide: 0.03, delayTime: 0.15, feedback: 0.3, mix: 0.2 }),
    P('screamer', 'Screamer', 'Lead', { detune: 22, osc2: 12, cutoff: 1500, reso: 14, fenv: 3000, fdecay: 0.6,
      sustain: 0.9, release: 0.4, mono: 1, glide: 0.2, lfoRate: 6, lfoDepth: 300, delayTime: 0.45, feedback: 0.45, mix: 0.35 }),
    P('whistle', 'Whistle', 'Lead', { wave: 'sine', detune: 3, sub: 0, osc2: 12, noise: 0.05, cutoff: 6000, reso: 0.5,
      attack: 0.08, decay: 0.2, sustain: 0.9, release: 0.5, mono: 1, glide: 0.25, delayTime: 0.42, feedback: 0.4, mix: 0.35 }),
    P('brassy', 'Brassy', 'Lead', { detune: 10, sub: 0.2, cutoff: 900, reso: 2, fenv: 2400, fdecay: 0.5,
      attack: 0.08, decay: 0.4, sustain: 0.7, release: 0.3, mix: 0.15 }),

    // ---------- Pad ----------
    P('warm-pad', 'Warm Pad', 'Pad', { detune: 20, cutoff: 1400, reso: 2, attack: 1.2, decay: 1, sustain: 0.8, release: 2.2,
      lfoRate: 0.3, lfoDepth: 500, delayTime: 0.6, feedback: 0.55, mix: 0.4 }),
    P('glass-pad', 'Glass Pad', 'Pad', { wave: 'triangle', detune: 9, sub: 0, osc2: 12, cutoff: 5000, reso: 6,
      attack: 0.9, decay: 1.5, sustain: 0.7, release: 2.5, lfoRate: 0.6, lfoDepth: 300, delayTime: 0.75, feedback: 0.6, mix: 0.5 }),
    P('dark-drone', 'Dark Drone', 'Pad', { detune: 25, sub: 0.9, osc2: -12, noise: 0.08, cutoff: 350, reso: 8,
      attack: 2, decay: 2, sustain: 1, release: 3, lfoRate: 0.15, lfoDepth: 1200, delayTime: 0.9, feedback: 0.7, mix: 0.45 }),
    P('airy-pad', 'Airy Pad', 'Pad', { wave: 'triangle', detune: 14, sub: 0, osc2: 7, noise: 0.25, cutoff: 2600, reso: 3,
      attack: 1.5, sustain: 0.8, release: 2.5, lfoRate: 0.25, lfoDepth: 400, delayTime: 0.55, feedback: 0.5, mix: 0.45 }),
    P('fifths', 'Fifths', 'Pad', { wave: 'square', detune: 12, sub: 0.2, osc2: 7, cutoff: 1800, reso: 2,
      attack: 0.6, decay: 1, sustain: 0.75, release: 1.8, lfoRate: 1.2, lfoDepth: 250, delayTime: 0.5, feedback: 0.45, mix: 0.35 }),

    // ---------- Pluck ----------
    P('classic-pluck', 'Classic Pluck', 'Pluck', { sub: 0.2, cutoff: 400, reso: 5, fenv: 4200, fdecay: 0.18,
      attack: 0.005, decay: 0.3, sustain: 0, release: 0.3, delayTime: 0.3, feedback: 0.4, mix: 0.3 }),
    P('wood-mallet', 'Wood Mallet', 'Pluck', { wave: 'triangle', detune: 0, sub: 0, osc2: 24, cutoff: 3000, reso: 2,
      attack: 0.005, decay: 0.25, sustain: 0, release: 0.25, delayTime: 0.2, feedback: 0.2, mix: 0.15 }),
    P('bell-pluck', 'Bell Pluck', 'Pluck', { wave: 'sine', detune: 4, sub: 0, osc2: 19, cutoff: 8000, reso: 1,
      attack: 0.005, decay: 1.2, sustain: 0, release: 1.2, delayTime: 0.45, feedback: 0.45, mix: 0.35 }),
    P('harp-echo', 'Harp Echo', 'Pluck', { wave: 'triangle', detune: 5, osc2: 12, cutoff: 2200, reso: 3, fenv: 2400, fdecay: 0.3,
      attack: 0.005, decay: 0.6, sustain: 0, release: 0.8, delayTime: 0.375, feedback: 0.55, mix: 0.45 }),
    P('square-stab', 'Square Stab', 'Pluck', { wave: 'square', detune: 14, osc2: 12, cutoff: 800, reso: 8, fenv: 3600, fdecay: 0.12,
      attack: 0.005, decay: 0.15, sustain: 0.1, release: 0.12, delayTime: 0.25, feedback: 0.3, mix: 0.25 }),

    // ---------- Keys ----------
    P('soft-keys', 'Soft Keys', 'Keys', { wave: 'triangle', detune: 6, cutoff: 2000, reso: 1, fenv: 1200, fdecay: 0.4,
      attack: 0.005, decay: 1.2, sustain: 0.3, release: 0.5, lfoRate: 4.5, lfoDepth: 100, delayTime: 0.3, feedback: 0.25, mix: 0.15 }),
    P('organ', 'Organ', 'Keys', { wave: 'sine', detune: 2, sub: 0.25, osc2: 12, cutoff: 6000, reso: 0.5,
      attack: 0.01, decay: 0.1, sustain: 1, release: 0.08, mix: 0.1 }),
    P('clavi', 'Clavi', 'Keys', { wave: 'square', detune: 3, sub: 0, cutoff: 1500, reso: 10, fenv: 3000, fdecay: 0.08,
      attack: 0.005, decay: 0.3, sustain: 0.2, release: 0.1, delayTime: 0.15, feedback: 0.2, mix: 0.1 }),
    P('strings', 'Strings', 'Keys', { detune: 16, sub: 0.1, cutoff: 3000, reso: 1, attack: 0.35, decay: 0.5, sustain: 0.85, release: 0.9,
      lfoRate: 5, lfoDepth: 60, delayTime: 0.4, feedback: 0.35, mix: 0.25 }),

    // ---------- FX ----------
    P('laser-glide', 'Laser Glide', 'FX', { wave: 'square', detune: 20, osc2: -12, cutoff: 6000, reso: 12,
      attack: 0.005, decay: 0.4, sustain: 0.5, release: 0.4, mono: 1, glide: 1, delayTime: 0.2, feedback: 0.7, mix: 0.5 }),
    P('wind-tone', 'Wind Tone', 'FX', { wave: 'sine', detune: 0, sub: 0, noise: 0.9, cutoff: 900, reso: 14,
      attack: 1.5, sustain: 1, release: 2.5, lfoRate: 0.2, lfoDepth: 1500, delayTime: 0.8, feedback: 0.6, mix: 0.4 }),
    P('robot-wobble', 'Robot Wobble', 'FX', { wave: 'square', detune: 30, sub: 0, osc2: 6, cutoff: 600, reso: 8,
      attack: 0.01, sustain: 0.8, release: 0.3, lfoRate: 11, lfoDepth: 2400, delayTime: 0.12, feedback: 0.45, mix: 0.3 }),
    P('space-echo', 'Space Echo', 'FX', { wave: 'triangle', detune: 10, osc2: 7, cutoff: 2500, reso: 4, fenv: 2000, fdecay: 0.2,
      attack: 0.005, decay: 0.4, sustain: 0, release: 0.6, delayTime: 0.66, feedback: 0.6, mix: 0.45 }),
    P('noise-hit', 'Noise Hit', 'FX', { wave: 'triangle', detune: 0, sub: 0, osc2: 12, noise: 1, cutoff: 5000, reso: 1,
      attack: 0.005, decay: 0.15, sustain: 0, release: 0.15, delayTime: 0.2, feedback: 0.2, mix: 0.15 }),
  ]);
})();
