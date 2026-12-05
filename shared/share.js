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
    catch (e) {
      // Older way, for browsers / frames that block the Clipboard API
      const t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
      t.remove(); return ok;
    }
  }

  // Visible result of Share, right next to the button: the button says "Link copied" for a moment and a small
  // popover shows the link (selected, so it can be copied by hand if the clipboard was blocked), what it does,
  // and a Copy button. Closes with Esc, Done, or a click outside.
  let pop = null, btnTimer = null;
  function close() { if (pop) { pop.remove(); pop = null; document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc, true); } }
  function outside(e) { if (pop && !pop.contains(e.target) && !e.target.closest('#btnShare')) close(); }
  function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  function flash(btn, text, ok = true) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = text; btn.classList.toggle('done', ok);
    clearTimeout(btnTimer);
    btnTimer = setTimeout(() => { btn.textContent = btn.dataset.label; btn.classList.remove('done'); }, 2000);
  }
  async function share(btn, url, name) {
    const ok = await copy(url);
    flash(btn, ok ? '✓ Copied' : 'Link ready', ok);
    close();
    pop = document.createElement('div');
    pop.className = 'share-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Share this sound');
    const esc2 = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    pop.innerHTML = `<p class="share-title${ok ? ' ok' : ''}">${ok ? 'Link copied to the clipboard' : 'Copy this link'}</p>`
      + `<p class="share-text">Anyone who opens it hears <b>${esc2(name)}</b> with your current settings. No account needed.</p>`
      + `<input class="share-url" type="text" readonly aria-label="Link to this sound" value="${esc2(url)}">`
      + `<div class="share-acts"><button class="btn" type="button" data-a="copy">${ok ? 'Copy again' : 'Copy'}</button><button class="btn primary" type="button" data-a="done">Done</button></div>`;
    document.body.appendChild(pop);
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    pop.style.top = (r.bottom + 8 + scrollY) + 'px';
    const input = pop.querySelector('input');
    input.addEventListener('focus', () => input.select());
    pop.querySelector('[data-a=copy]').addEventListener('click', async e => {
      const done = await copy(url);
      if (done) { e.target.textContent = 'Copied'; flash(btn, '✓ Copied'); }
      else { e.target.textContent = 'Press ⌘ C'; input.focus(); input.select(); }
    });
    pop.querySelector('[data-a=done]').addEventListener('click', close);
    if (ok) pop.querySelector('[data-a=done]').focus(); else { input.focus(); input.select(); }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', esc, true);
  }

  window.ShareLink = { encode, decode, link, take, copy, share };
})();
