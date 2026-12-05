/* ============================================================
   Orange Squeezer model switcher (shared by every model page).
   Each model lives in its own folder (mini/, medium/, large/) with its own address; this bar above the
   instrument shows all of them, marks the one you're playing and links to the others.
   The page sets window.SYNTH_MODEL before loading this file and has a #bar element (the account bar).
   The last model you opened is remembered, and the site root (index.html) opens it next time.
   ============================================================ */
(function () {
  const MODELS = [
    { id: 'mini',   name: 'mini',   note: 'Simple, 17 keys' },
    { id: 'medium', name: 'medium', note: 'Richer, 25 keys + arp' },
    { id: 'large',  name: 'large',  note: 'Coming soon', soon: true },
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

  const nav = document.createElement('nav');
  nav.className = 'models';
  nav.setAttribute('aria-label', 'Orange Squeezer models');
  nav.innerHTML = `<p class="models-brand">Orange Squeezer <span>${current}</span></p>`
    + `<ul class="models-list">${MODELS.map(card).join('')}</ul>`;

  const bar = document.getElementById('bar');
  bar.before(nav);
  // As wide as the account bar (which each page sizes to the scaled instrument)
  const sync = () => { nav.style.width = bar.style.width || ''; };
  new MutationObserver(sync).observe(bar, { attributes: true, attributeFilter: ['style'] });
  sync();
})();
