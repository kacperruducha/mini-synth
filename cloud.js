/* ============================================================
   Mini Synth data layer: the only place that talks to Supabase.
   The interface (index.html) only calls functions from window.Cloud, so new database features
   (favorites, sharing, recordings) are added here, without touching the rest of the code.

   Requires: vendor/supabase/supabase.js (window.supabase) and config.js (URL + public key).
   The public (publishable) key may live in the page code: data is protected by RLS policies in the database.
   ============================================================ */
(function () {
  const cfg = window.MINI_SYNTH_CONFIG || {};
  let client = null, reason = '';

  // Links from Supabase emails come back with details in the URL hash (implicit flow).
  // Read them before the library consumes the hash: type=recovery = a "set a new password" link.
  const hash = new URLSearchParams(location.hash.slice(1));
  const recovery = hash.get('type') === 'recovery';
  const linkError = (hash.get('error_description') || '').replace(/\+/g, ' ');

  if (location.protocol === 'file:') reason = 'Accounts need a local server (not file://)';
  else if (!cfg.supabaseUrl || !cfg.supabaseKey) reason = 'Accounts not configured (config.js)';
  else if (!window.supabase) reason = 'Accounts unavailable (library not loaded)';
  else client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  // Supabase returns { data, error }; here we turn the error into an exception so the caller can use try/catch
  const must = r => { if (r.error) throw r.error; return r.data; };

  // Medium Synth shares the Mini Synth database. Its user presets carry params.synth = 'medium'
  // (and only those are listed here); its settings live under settings.medium in the same row.
  const SYNTH = 'medium';
  const tag = params => ({ ...params, synth: SYNTH });
  const COLS = 'id, slug, name, category, params, format, is_factory';
  const toPreset = row => ({ id: row.id, slug: row.slug, name: row.name, category: row.category, params: row.params, format: row.format });

  window.Cloud = {
    available: !!client,
    reason,
    recovery,     // the page was opened from a password reset email (cleared by the UI once handled)
    linkError,    // an email link that failed (e.g. expired), as described by Supabase

    /* --- Account --- */
    // Calls cb(session) right away (initial state) and on every sign-in / sign-out
    onAuth(cb) { client.auth.onAuthStateChange((event, session) => cb(session, event)); },
    async signIn(email, password) { return must(await client.auth.signInWithPassword({ email, password })); },
    async signUp(email, password) {
      // The link in the confirmation email returns to the same synth page
      const emailRedirectTo = location.origin + location.pathname;
      return must(await client.auth.signUp({ email, password, options: { emailRedirectTo } }));
    },
    async signOut() { must(await client.auth.signOut()); },
    // Sends an email with a link back to this page; opening it signs the user in for a password change
    async sendPasswordReset(email) {
      const redirectTo = location.origin + location.pathname;
      must(await client.auth.resetPasswordForEmail(email, { redirectTo }));
    },
    async updatePassword(password) { return must(await client.auth.updateUser({ password })); },

    /* --- Presets --- */
    async factoryPresets() {
      const rows = must(await client.from('presets').select(COLS).eq('is_factory', true).order('sort'));
      return rows.map(toPreset);
    },
    async myPresets(userId) {
      const rows = must(await client.from('presets').select(COLS).eq('user_id', userId).eq('params->>synth', SYNTH).order('name'));
      return rows.map(toPreset);
    },
    // user_id is set by the database (default auth.uid()), so nobody can save a preset as someone else
    async createPreset({ name, category, params, format }) {
      return toPreset(must(await client.from('presets').insert({ name, category, params: tag(params), format }).select(COLS).single()));
    },
    async updatePreset(id, fields) {
      if (fields.params) fields = { ...fields, params: tag(fields.params) };
      return toPreset(must(await client.from('presets').update(fields).eq('id', id).select(COLS).single()));
    },
    async deletePreset(id) { must(await client.from('presets').delete().eq('id', id)); },

    /* --- User settings (one row per person, jsonb field; Medium Synth uses settings.medium) --- */
    async getSettings(userId) {
      const row = must(await client.from('user_settings').select('settings').eq('user_id', userId).maybeSingle());
      return row && row.settings ? row.settings[SYNTH] || null : null;
    },
    async saveSettings(userId, settings) {
      // Read the whole row first, so Mini Synth's settings in it stay untouched
      const row = must(await client.from('user_settings').select('settings').eq('user_id', userId).maybeSingle());
      const all = { ...(row && row.settings), [SYNTH]: settings };
      must(await client.from('user_settings').upsert({ user_id: userId, settings: all }));
    },
  };
})();
