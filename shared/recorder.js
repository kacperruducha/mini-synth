/* ============================================================
   Orange Squeezer recorder (shared by every model).
   Records what you hear (the engine's final output) and saves it as WAV (no dependency)
   or MP3 (lamejs in shared/vendor/lamejs, LGPL, loaded before this file).

   Use: Recorder.attach({ container, before, model, ensureAudio, output })
     container    element the Rec button goes into (the account bar), before = optional child to insert in front of
     model        'mini' / 'medium' / 'large' (file name)
     ensureAudio  () => creates / resumes the AudioContext (a user gesture is happening)
     output       () => the AudioNode to record (it keeps playing as before)
   Capture: an AudioWorklet (from a Blob, so it also works from file://); if that fails, a ScriptProcessor.
   ============================================================ */
(function () {
  const WORKLET = `class OSRec extends AudioWorkletProcessor {
    constructor() { super(); this.on = false; this.port.onmessage = e => { this.on = e.data === 'start'; }; }
    process(inputs) {
      const inp = inputs[0];
      if (this.on && inp && inp.length) this.port.postMessage({ l: inp[0].slice(), r: (inp[1] || inp[0]).slice() });
      return true;
    }
  }
  registerProcessor('os-recorder', OSRec);`;

  const MAX_SECONDS = 600;   // 10 minutes (about 200 MB of samples in memory)

  function encodeWav(l, r, sr) {
    const n = l.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0, p = 44; i < n; i++, p += 4) {
      v.setInt16(p, Math.max(-1, Math.min(1, l[i])) * 0x7fff, true);
      v.setInt16(p + 2, Math.max(-1, Math.min(1, r[i])) * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  async function encodeMp3(l, r, sr, onProgress) {
    const enc = new window.lamejs.Mp3Encoder(2, sr, 192);
    const toI16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-1, Math.min(1, f[i])) * 0x7fff; return o; };
    const L = toI16(l), R = toI16(r), out = [], block = 1152;
    for (let i = 0; i < L.length; i += block) {
      const chunk = enc.encodeBuffer(L.subarray(i, i + block), R.subarray(i, i + block));
      if (chunk.length) out.push(new Uint8Array(chunk));
      if ((i / block) % 300 === 0) { onProgress(i / L.length); await new Promise(res => setTimeout(res)); }   // keep the page responsive
    }
    const end = enc.flush();
    if (end.length) out.push(new Uint8Array(end));
    return new Blob(out, { type: 'audio/mpeg' });
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const fmtTime = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function attach({ container, before, model, ensureAudio, output }) {
    let ctx = null, node = null, src = null, rec = false, t0 = 0, L = [], R = [], take = null, timer = null;

    const box = document.createElement('div');
    box.className = 'bar-group rec';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Recording');
    box.innerHTML = `<button class="btn rec-btn" type="button" title="Record what you play (R)"><span class="rec-dot"></span><span class="rec-txt">Rec</span></button>
      <span class="rec-take" hidden><button class="btn" type="button" data-f="wav" title="Download as WAV (lossless)">WAV</button><button class="btn" type="button" data-f="mp3" title="Download as MP3 (smaller)">MP3</button><button class="btn ghost" type="button" data-f="x" title="Discard this recording" aria-label="Discard recording">✕</button></span>`;
    container.insertBefore(box, before || null);
    const btn = box.querySelector('.rec-btn'), txt = box.querySelector('.rec-txt'), takeBox = box.querySelector('.rec-take');

    async function connect() {
      ensureAudio();
      const c = output().context;
      if (node && ctx === c) return;
      ctx = c;
      const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);   // keeps the capture node running, silent
      const onBlock = (l, r) => { if (!rec) return; L.push(l); R.push(r); if (ctx.currentTime - t0 > MAX_SECONDS) stop(); };
      try {
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
        await ctx.audioWorklet.addModule(url);
        node = new AudioWorkletNode(ctx, 'os-recorder', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
        node.port.onmessage = e => onBlock(e.data.l, e.data.r);
      } catch (e) {   // older browsers / file:// restrictions
        node = ctx.createScriptProcessor(4096, 2, 2);
        node.onaudioprocess = e => onBlock(e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice());
      }
      node.connect(sink);
      src = output(); src.connect(node);
    }

    async function start() {
      await connect();
      L = []; R = []; take = null; takeBox.hidden = true;
      rec = true; t0 = ctx.currentTime;
      if (node.port) node.port.postMessage('start');
      btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
      const tick = () => { txt.textContent = 'Stop ' + fmtTime(ctx.currentTime - t0); };
      tick(); timer = setInterval(tick, 250);
    }

    function stop() {
      rec = false;
      if (node && node.port) node.port.postMessage('stop');
      clearInterval(timer);
      btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false');
      const n = L.reduce((s, a) => s + a.length, 0);
      if (!n) { txt.textContent = 'Rec'; return; }
      const l = new Float32Array(n), r = new Float32Array(n);
      for (let i = 0, o = 0; i < L.length; o += L[i].length, i++) { l.set(L[i], o); r.set(R[i], o); }
      L = []; R = [];
      take = { l, r, sr: ctx.sampleRate };
      txt.textContent = 'Rec ' + fmtTime(n / ctx.sampleRate);
      takeBox.hidden = false;
    }

    btn.addEventListener('click', () => rec ? stop() : start());
    takeBox.addEventListener('click', async e => {
      const f = e.target.closest('button') && e.target.closest('button').dataset.f;
      if (!f || !take) return;
      if (f === 'x') { take = null; takeBox.hidden = true; txt.textContent = 'Rec'; return; }
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      const name = `orange-squeezer-${model}-${stamp}.${f}`;
      if (f === 'wav') return download(encodeWav(take.l, take.r, take.sr), name);
      if (!window.lamejs) return alert('MP3 encoder not loaded; use WAV.');
      const b = e.target.closest('button'), label = b.textContent;
      b.disabled = true;
      try { download(await encodeMp3(take.l, take.r, take.sr, p => { b.textContent = Math.round(p * 100) + '%'; }), name); }
      finally { b.disabled = false; b.textContent = label; }
    });
    // R toggles recording (not while typing in a dialog or a text field)
    addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'r' && e.key !== 'R')) return;
      if (e.target.closest && (e.target.closest('dialog') || e.target.matches('input[type=text], input[type=email], input[type=password], textarea'))) return;
      e.preventDefault(); btn.click();
    });
    return { start, stop, get recording() { return rec; } };
  }

  window.Recorder = { attach, encodeWav };
})();
