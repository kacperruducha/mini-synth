/* ============================================================
   Orange Squeezer side panel (shared by every model page).
   Everything that belongs to the page and not to the instrument sits in one panel on the left:
   the model switcher (each model lives in its own folder with its own address), the preset actions
   (Save, Save as, Rename, Delete, Share, Favorite, Find), the recorder and the account.
   The page sets window.SYNTH_MODEL before loading this file and has a #bar element (preset buttons
   + account group); this file moves that bar into the panel and labels its parts.
   The last model you opened is remembered, and the site root (index.html) opens it next time.
   ============================================================ */
(function () {
  const MODELS = [
    { id: 'mini',   name: 'mini',   note: 'Simple, 17 keys' },
    { id: 'medium', name: 'medium', note: 'Richer, 25 keys + arp' },
    { id: 'large',  name: 'large',  note: '37 keys, drums, looper' },
  ];
  const current = window.SYNTH_MODEL;
  try { localStorage.setItem('orangeSqueezer.model', current); } catch (e) {}

  // Opened straight from disk (file://) a folder address shows a file list, so link to index.html there
  const href = id => '../' + id + '/' + (location.protocol === 'file:' ? 'index.html' : '');

  const card = m => {
    const inner = `<span class="model-thumb"${m.soon ? '' : ` style="background-image:url(../shared/thumbs/${m.id}.jpg)"`}></span>`
      + `<span class="model-name">${m.name}</span>`
      + `<span class="model-note">${m.id === current ? 'Playing now' : m.note}</span>`;
    if (m.id === current) return `<li><span class="model" aria-current="page">${inner}</span></li>`;
    if (m.soon) return `<li><span class="model soon" aria-disabled="true">${inner}</span></li>`;
    return `<li><a class="model" href="${href(m.id)}" aria-label="Switch to Orange Squeezer ${m.name}">${inner}</a></li>`;
  };

  // ?shot = only the instrument (no bars): used to make the thumbnails and iteration screenshots
  if (new URLSearchParams(location.search).has('shot')) { document.body.classList.add('shot'); return; }

  const bar = document.getElementById('bar');
  const side = document.createElement('aside');
  side.className = 'side';
  side.setAttribute('aria-label', 'Model, preset and account');

  const nav = document.createElement('nav');
  nav.className = 'models';
  nav.setAttribute('aria-label', 'Orange Squeezer models');
  nav.innerHTML = `<p class="side-h">Model</p><ul class="models-list">${MODELS.map(card).join('')}</ul>`;
  side.appendChild(nav);

  // The preset buttons get a heading, so it's clear what they act on
  const presetGroup = bar.querySelector('[aria-label="Preset"]');
  if (presetGroup) {
    presetGroup.classList.add('side-preset');
    presetGroup.insertAdjacentHTML('beforebegin', '<p class="side-h">Preset</p>');
  }
  const acct = document.getElementById('acctGroup');
  if (acct) acct.insertAdjacentHTML('afterbegin', '<p class="side-h">Account</p>');
  bar.parentNode.insertBefore(side, bar);
  side.appendChild(bar);
  document.body.classList.add('has-side');
  // Pages size the instrument in their resize handler; run it again now that the panel takes room
  dispatchEvent(new Event('resize'));
})();
