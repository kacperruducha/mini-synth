/* ============================================================
   Orange Squeezer: share a preset by link (shared by every model).
   The whole preset travels in the address: ?preset=<base64url of {v, m, n, c, p}>
     v = format version, m = model (mini / medium / large), n = name, c = category, p = params,
     s = sequencer pattern (optional, models with a sequencer).
   No database needed, so it works for guests too. Opening the link loads the sound as a modified
   preset ("*"), which the visitor can save to their own bank.
   ============================================================ */
(function () {
  const VERSION = 1;
  const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  function encode(model, preset) {
    const o = { v: VERSION, m: model, n: preset.name, c: preset.category, p: preset.params };
    if (preset.seq) o.s = preset.seq;
    const json = JSON.stringify(o);
    return b64url(new TextEncoder().encode(json));
  }
  function decode(code) {
    try {
      const o = JSON.parse(new TextDecoder().decode(unb64url(code)));
      if (!o || typeof o.p !== 'object' || typeof o.m !== 'string') return null;
      return { model: o.m, name: String(o.n || 'Shared preset').slice(0, 32), category: String(o.c || 'Init'), params: o.p, seq: o.s && typeof o.s === 'object' ? o.s : null };
    } catch (e) { return null; }
  }

  // Link to this page with the preset in it (file:// links can't be opened by others, so use the live site then)
  function link(model, preset) {
    const base = location.protocol === 'file:' ? 'https://orange-squeezer.vercel.app/' + model + '/' : location.origin + location.pathname;
    return base + '?preset=' + encode(model, preset);
  }

  // The preset in this page's address, if any (and removes it from the address, so a reload doesn't undo your edits)
  function take() {
    const q = new URLSearchParams(location.search), code = q.get('preset');
    if (!code) return null;
    q.delete('preset');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    return decode(code);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) { window.prompt('Copy this link:', text); return false; }
  }

  window.ShareLink = { encode, decode, link, take, copy };
})();
