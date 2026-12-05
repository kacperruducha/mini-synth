# Connecting Supabase (accounts, user presets, settings)

Without this the synths work normally, just with the factory presets built into the code. All Orange Squeezer models share one project and one account.

## 1. Project
1. https://supabase.com/dashboard → **New project** (e.g. `mini-synth`, free plan).
2. **Project Settings → API**: copy the **Project URL** and the **publishable key** (`sb_publishable_…`).
   Never put the `secret` / `service_role` key in the page.
3. Paste both into [shared/config.js](shared/config.js).

## 2. Database
In **SQL Editor → New query**, run these in order (paste the whole file → **Run**):
1. [supabase/migrations/001_init.sql](supabase/migrations/001_init.sql): `presets` and `user_settings` tables, RLS policies, privileges (GRANT).
2. [supabase/migrations/002_factory_presets.sql](supabase/migrations/002_factory_presets.sql): 30 factory presets (mini).
3. [supabase/migrations/003_models.sql](supabase/migrations/003_models.sql): Orange Squeezer models: a `synth` column (`mini` / `medium` / `large`), preset names unique per user and model, Arp and Strings categories.

All scripts can be run again without duplicating data.
Since 05.12.2026 the pages take all factory presets from code (`shared/presets/`), so `002` and `tools/seed-factory.mjs` are history: the rows it created stay in the database but nothing reads them.

## 3. Sign-in
**Authentication → URL Configuration**:
- **Site URL**: the address of the site on Vercel (e.g. `https://orange-squeezer.vercel.app/`); locally `http://localhost:8001/mini-synth/` is enough
- **Redirect URLs**: add `http://localhost:8001/**`, `http://localhost:8002/**` and the Vercel address with `/**` at the end

This way the link in the confirmation email leads back to the synth. For testing you can also turn confirmation off
(**Authentication → Sign In / Providers → Email → Confirm email**); the account then works right away.

## How it works
- Signed out: factory presets (from code, `shared/presets/`).
- Signed in: **Save** overwrites your own preset (on a factory one it acts like "Save as"), **Save as…**, **Rename**, **Delete**.
  Your own presets live in bank B (`USER`).
- Forgot password: **Sign in → Forgot password?** sends a reset email (template: **Authentication → Emails → Reset Password**). The link opens the synth, which asks for a new password. The Redirect URLs above must include the page's address. The built-in email sender is limited to a few emails per hour; for more, set up custom SMTP (**Authentication → Emails → SMTP Settings**).
- User settings (last preset, octave, volume) are saved automatically in the `settings` field (jsonb).
- Accounts work only when the page is served (localhost or Vercel), not from a file opened from disk.
- Security: RLS. Everyone can read factory presets, only the owner can see their own, and factory presets can't be changed from the app.

## Extending
A new migration file (`003_…sql`) + new functions in [shared/cloud.js](shared/cloud.js). Ideas: favorites (`favorites`),
sharing (`is_public` + a policy), recorded phrases (`recordings`). New engine parameters don't require
a table change: `params` is jsonb, and missing fields in old presets get default values.
