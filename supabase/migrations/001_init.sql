-- ============================================================
-- Mini Synth v2: database schema (Supabase / Postgres)
-- Run in Supabase: SQL Editor → New query → paste everything → Run.
-- The script can be run again (nothing gets duplicated).
--
--   1. presets        presets: factory (shared, no owner) and users' own
--   2. user_settings  user settings (one row per person, jsonb field)
--   3. RLS            who can see and change what
--   4. GRANT          role privileges on tables (new Supabase projects don't grant them automatically)
--
-- Future extensions: further files 002_…, 003_… (e.g. favorites, is_public, recordings).
-- ============================================================

-- ---------- 1. presets ----------
create table if not exists public.presets (
  id          uuid primary key default gen_random_uuid(),
  -- owner; null = factory preset. Defaults to the signed-in user, so the client doesn't send it.
  user_id     uuid default auth.uid() references auth.users (id) on delete cascade,
  is_factory  boolean not null default false,
  slug        text unique,                 -- permanent identifier of factory presets
  name        text not null check (char_length(btrim(name)) between 1 and 32),
  category    text not null default 'Init'
              check (category in ('Init', 'Bass', 'Lead', 'Pad', 'Pluck', 'Keys', 'FX')),
  params      jsonb not null,              -- all sound sliders + waveform
  format      int not null default 1,      -- params format version (bumped when the engine changes)
  sort        int not null default 0,      -- order of factory presets in the list
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- a factory preset has no owner, a user preset must have one
  constraint presets_owner check ((is_factory and user_id is null) or (not is_factory and user_id is not null))
);

-- The same user can't have two presets with the same name (case-insensitive)
create unique index if not exists presets_user_name_key on public.presets (user_id, lower(name)) where user_id is not null;
create index if not exists presets_user_idx on public.presets (user_id);

-- updated_at is set automatically on every change
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists presets_touch on public.presets;
create trigger presets_touch before update on public.presets
  for each row execute function public.touch_updated_at();

-- ---------- 2. user_settings ----------
create table if not exists public.user_settings (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  settings    jsonb not null default '{}'::jsonb,   -- e.g. { lastPreset, octave, volume }
  updated_at  timestamptz not null default now()
);

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- ---------- 3. RLS (Row Level Security) ----------
alter table public.presets enable row level security;
alter table public.user_settings enable row level security;

-- Factory presets are visible to everyone (including signed-out visitors), own presets only to their owner
drop policy if exists "presets_select" on public.presets;
create policy "presets_select" on public.presets
  for select to anon, authenticated
  using (is_factory or user_id = auth.uid());

-- Insert, update and delete: own presets only; factory presets can't be changed from the app
drop policy if exists "presets_insert_own" on public.presets;
create policy "presets_insert_own" on public.presets
  for insert to authenticated
  with check (user_id = auth.uid() and not is_factory);

drop policy if exists "presets_update_own" on public.presets;
create policy "presets_update_own" on public.presets
  for update to authenticated
  using (user_id = auth.uid() and not is_factory)
  with check (user_id = auth.uid() and not is_factory);

drop policy if exists "presets_delete_own" on public.presets;
create policy "presets_delete_own" on public.presets
  for delete to authenticated
  using (user_id = auth.uid() and not is_factory);

-- Settings: everyone only their own
drop policy if exists "settings_select_own" on public.user_settings;
create policy "settings_select_own" on public.user_settings
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "settings_insert_own" on public.user_settings;
create policy "settings_insert_own" on public.user_settings
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "settings_update_own" on public.user_settings;
create policy "settings_update_own" on public.user_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 4. GRANT ----------
-- Without this Postgres rejects the query ("permission denied for table …") before it even checks RLS.
grant usage on schema public to anon, authenticated;
grant select on public.presets to anon, authenticated;
grant insert, update, delete on public.presets to authenticated;
grant select, insert, update on public.user_settings to authenticated;
