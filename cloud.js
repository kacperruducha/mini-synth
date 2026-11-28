/* ============================================================
   Warstwa danych Mini Synth: jedyne miejsce, które rozmawia z Supabase.
   Interfejs (index.html) woła tylko funkcje z window.Cloud, więc nowe funkcje bazy
   (ulubione, udostępnianie, nagrania) dopisuje się tutaj, bez zmian w reszcie kodu.

   Wymaga: vendor/supabase/supabase.js (window.supabase) i config.js (adres + klucz publiczny).
   Klucz publiczny (publishable) może być w kodzie strony: dane chronią polityki RLS w bazie.
   ============================================================ */
(function () {
  const cfg = window.MINI_SYNTH_CONFIG || {};
  let client = null, reason = '';

  if (location.protocol === 'file:') reason = 'Accounts need a local server (not file://)';
  else if (!cfg.supabaseUrl || !cfg.supabaseKey) reason = 'Accounts not configured (config.js)';
  else if (!window.supabase) reason = 'Accounts unavailable (library not loaded)';
  else client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  // Supabase zwraca { data, error }; tu zamieniamy błąd na wyjątek, żeby wołający mógł użyć try/catch
  const must = r => { if (r.error) throw r.error; return r.data; };
  const COLS = 'id, slug, name, category, params, format, is_factory';
  const toPreset = row => ({ id: row.id, slug: row.slug, name: row.name, category: row.category, params: row.params, format: row.format });

  window.Cloud = {
    available: !!client,
    reason,

    /* --- Konto --- */
    // Wywołuje cb(session) od razu (stan początkowy) i przy każdym zalogowaniu / wylogowaniu
    onAuth(cb) { client.auth.onAuthStateChange((event, session) => cb(session, event)); },
    async signIn(email, password) { return must(await client.auth.signInWithPassword({ email, password })); },
    async signUp(email, password) {
      // Link z maila potwierdzającego wraca na tę samą stronę syntezatora
      const emailRedirectTo = location.origin + location.pathname;
      return must(await client.auth.signUp({ email, password, options: { emailRedirectTo } }));
    },
    async signOut() { must(await client.auth.signOut()); },

    /* --- Presety --- */
    async factoryPresets() {
      const rows = must(await client.from('presets').select(COLS).eq('is_factory', true).order('sort'));
      return rows.map(toPreset);
    },
    async myPresets(userId) {
      const rows = must(await client.from('presets').select(COLS).eq('user_id', userId).order('name'));
      return rows.map(toPreset);
    },
    // user_id ustawia baza (domyślnie auth.uid()), więc nie da się zapisać presetu za kogoś innego
    async createPreset({ name, category, params, format }) {
      return toPreset(must(await client.from('presets').insert({ name, category, params, format }).select(COLS).single()));
    },
    async updatePreset(id, fields) {
      return toPreset(must(await client.from('presets').update(fields).eq('id', id).select(COLS).single()));
    },
    async deletePreset(id) { must(await client.from('presets').delete().eq('id', id)); },

    /* --- Ustawienia użytkownika (jeden wiersz na osobę, pole jsonb) --- */
    async getSettings(userId) {
      const row = must(await client.from('user_settings').select('settings').eq('user_id', userId).maybeSingle());
      return row ? row.settings : null;
    },
    async saveSettings(userId, settings) {
      must(await client.from('user_settings').upsert({ user_id: userId, settings }));
    },
  };
})();
