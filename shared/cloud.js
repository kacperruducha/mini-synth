/* ============================================================
   Orange Squeezer data layer: the only place that talks to Supabase (shared by every model).
   The interface (each model's index.html) only calls functions from window.Cloud, so new database features
   (favorites, sharing, recordings) are added here, without touching the rest of the code.

   Requires: vendor/supabase/supabase.js (window.supabase), config.js (URL + public key)
   and window.SYNTH_MODEL ('mini' / 'medium' / 'large'), set by the page before this file loads.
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
  const COLS = 'id, slug, name, category, params, format, is_factory';
  // All models share one database and one account. User presets carry params.synth = model and each model
  // lists only its own (Mini's presets saved before this tag existed have none and count as Mini's).
  // Settings live under settings[model] in the same row (Mini's older settings sit at the top level).
  const MODEL = window.SYNTH_MODEL || 'mini';
  const tag = params => ({ ...params, synth: MODEL });
  const mineFilter = q => MODEL === 'mini' ? q.or('params->>synth.is.null,params->>synth.eq.mini') : q.eq('params->>synth', MODEL);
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
      const rows = must(await mineFilter(client.from('presets').select(COLS).eq('user_id', userId)).order('name'));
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

    /* --- User settings (one row per person, jsonb field; each model under settings[model]) --- */
    async getSettings(userId) {
      const row = must(await client.from('user_settings').select('settings').eq('user_id', userId).maybeSingle());
      const all = row && row.settings;
      if (!all) return null;
      if (all[MODEL]) return all[MODEL];
      return MODEL === 'mini' && 'lastPreset' in all ? all : null;   // Mini's settings from before the split
    },
    async saveSettings(userId, settings) {
      // Read the whole row first, so the other models' settings in it stay untouched
      const row = must(await client.from('user_settings').select('settings').eq('user_id', userId).maybeSingle());
      const all = { ...(row && row.settings), [MODEL]: settings };
      must(await client.from('user_settings').upsert({ user_id: userId, settings: all }));
    },
  };
})();
