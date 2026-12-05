/* ============================================================
   Orange Squeezer: one list of sound parameters for the whole family (mini, medium, large).
   All three models play through the same engine (shared/engine.js). A smaller model simply has fewer
   controls; every parameter it has no control for keeps its NEUTRAL value (= that feature is off).
   So a preset made on mini sounds the same on medium and large, and medium's presets the same on large.

   OS_PARAMS.NEUTRAL       value of every parameter when nothing sets it (also the engine's fallback)
   OS_PARAMS.complete(p)   NEUTRAL + p: a full parameter set from a preset
   OS_PARAMS.rules[model]  values a model derives from others, because it has no control for them
                           (mini: both oscillators share one wave, the filter envelope follows the amp envelope)
   OS_PARAMS.fromOldMini(p) translates a preset saved by the old Mini Synth engine (before 12.2026)
   ============================================================ */
(function () {
  const NEUTRAL = {
    // Oscillators · voice
    wave1: 'sawtooth', wave2: 'sawtooth', pw: 0.5, osc2: 0, detune: 8, oscMix: 0, sub: 0.3, subSine: 0, noise: 0,
    sync: 0, mono: 0, glide: 0,
    // Osc 3 · FM · unison (large)
    osc3Wave: 'sawtooth', osc3: 0, osc3Fine: 0, osc3Lvl: 0, fmAmt: 0, unison: '1', uniSpread: 15,
    // Filter, filter 2 (large)
    ftype: 'lowpass', slope24: 0, cutoff: 2400, reso: 3, fenv: 0, drive: 0,
    fRoute: 'off', f2type: 'lowpass', cutoff2: 1200, reso2: 1, f2Env: 1,
    // Envelopes: amp, filter, envelope 3 (large)
    aA: 0.01, aD: 0.3, aS: 0.7, aR: 0.4,
    fA: 0.01, fD: 0.3, fS: 0, fR: 0.4,
    eA: 0.01, eD: 0.5, eS: 0, eR: 0.5,
    // LFO, LFO 2 (large), mod matrix (large)
    lfoShape: 'sine', lfoDest: 'filter', lfoSync: 0, lfoRate: 4, lfoDepth: 0,
    lfo2Shape: 'sine', lfo2Sync: 0, lfo2Rate: 2,
    mxAmtLfo2: 0.5, mxAmtEnv3: 0.5, mxAmtModw: 0.5, mxAmtVel: 0.5,
    // Arpeggiator (medium, large)
    arpOn: 0, arpRate: '16', arpMode: 'up', arpRange: '1', arpTempo: 120, arpGate: 0.5,
    // Effects: drive (large), chorus / phaser, delay, reverb
    fxDrvOn: 0, fxDrv: 0.4, fxDrvTone: 0.6, fxDrvMix: 1, modType: 'chorus',
    choOn: 0, choRate: 0.8, choDepth: 0.5, choMix: 0.4,
    dlyOn: 0, dlyTime: 0.3, dlyFb: 0.35, dlyMix: 0.2,
    revOn: 0, revSize: 2, revTone: 0.6, revMix: 0.2,
  };
  ['lfo2', 'env3', 'modw', 'vel'].forEach(s => ['pitch', 'osc2', 'cutoff', 'filt2', 'pw', 'fm', 'amp'].forEach(d => { NEUTRAL[`mx-${s}-${d}`] = 0; }));

  // Not sound (not in presets), but the engine needs a value when a model has no control for it
  const PLAYING = {
    volume: 0.6, bend: 0, modw: 0, ribbon: 0, arpHold: 0,
    seqGate: 0.5, seqSwing: 0, seqLen: 16, seqRate: 16, drumLvl: 0.8, loopBars: 2, loopLvl: 0.9,
    tSynth: 1, tKick: 1, tSnare: 1, tHat: 1, tClap: 1,
  };

  const complete = p => ({ ...NEUTRAL, ...p });

  const rules = {
    mini: p => ({ ...p, wave2: p.wave1, fA: p.aA, fR: p.aR }),
  };

  // Old Mini Synth parameters → the shared ones (only keys the old engine had)
  function fromOldMini(o) {
    if (!o || !('attack' in o || 'wave' in o || 'delayTime' in o)) return o;   // already new
    const n = (v, d) => (v == null || isNaN(+v) ? d : +v);
    const wave = o.wave === 'square' ? 'pulse' : (o.wave || 'sawtooth');
    const p = {
      wave1: wave, wave2: wave, pw: 0.5, detune: n(o.detune, 8), osc2: n(o.osc2, 0),
      sub: n(o.sub, 0.3), subSine: 1, noise: n(o.noise, 0),
      cutoff: n(o.cutoff, 2400), reso: n(o.reso, 3), fenv: n(o.fenv, 0), fD: n(o.fdecay, 0.3), fS: 0,
      aA: n(o.attack, 0.02), aD: n(o.decay, 0.25), aS: n(o.sustain, 0.6), aR: n(o.release, 0.4),
      lfoRate: n(o.lfoRate, 4), lfoDepth: Math.min(1, n(o.lfoDepth, 0) / 4800),   // old depth was cents on the cutoff
      glide: n(o.glide, 0), mono: n(o.mono, 0) ? 1 : 0,
      dlyOn: n(o.mix, 0.25) > 0 ? 1 : 0, dlyTime: n(o.delayTime, 0.3), dlyFb: n(o.feedback, 0.35), dlyMix: n(o.mix, 0.25),
    };
    return rules.mini(p);
  }

  window.OS_PARAMS = { NEUTRAL, PLAYING, complete, rules, fromOldMini };
})();
