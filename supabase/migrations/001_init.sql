-- ============================================================
-- Mini Synth v2: schemat bazy (Supabase / Postgres)
-- Uruchom w Supabase: SQL Editor → New query → wklej całość → Run.
-- Skrypt można uruchomić ponownie (nic nie zdubluje).
--
--   1. presets        presety: fabryczne (wspólne, bez właściciela) i użytkowników
--   2. user_settings  ustawienia użytkownika (jeden wiersz na osobę, pole jsonb)
--   3. RLS            kto co widzi i zmienia
--   4. GRANT          uprawnienia ról do tabel (nowe projekty Supabase nie nadają ich same)
--
-- Rozbudowa w przyszłości: kolejne pliki 002_…, 003_… (np. favorites, is_public, recordings).
-- ============================================================

-- ---------- 1. presets ----------
create table if not exists public.presets (
  id          uuid primary key default gen_random_uuid(),
  -- właściciel; null = preset fabryczny. Domyślnie zalogowany użytkownik, więc klient go nie podaje.
  user_id     uuid default auth.uid() references auth.users (id) on delete cascade,
  is_factory  boolean not null default false,
  slug        text unique,                 -- stały identyfikator presetów fabrycznych
  name        text not null check (char_length(btrim(name)) between 1 and 32),
  category    text not null default 'Init'
              check (category in ('Init', 'Bass', 'Lead', 'Pad', 'Pluck', 'Keys', 'FX')),
  params      jsonb not null,              -- wszystkie suwaki brzmienia + fala
  format      int not null default 1,      -- wersja formatu params (rośnie przy zmianach silnika)
  sort        int not null default 0,      -- kolejność presetów fabrycznych na enkoderze
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- preset fabryczny nie ma właściciela, preset użytkownika musi go mieć
  constraint presets_owner check ((is_factory and user_id is null) or (not is_factory and user_id is not null))
);

-- Ten sam użytkownik nie ma dwóch presetów o tej samej nazwie (bez względu na wielkość liter)
create unique index if not exists presets_user_name_key on public.presets (user_id, lower(name)) where user_id is not null;
create index if not exists presets_user_idx on public.presets (user_id);

-- updated_at ustawia się samo przy każdej zmianie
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
  settings    jsonb not null default '{}'::jsonb,   -- np. { lastPreset, octave, volume }
  updated_at  timestamptz not null default now()
);

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- ---------- 3. RLS (Row Level Security) ----------
alter table public.presets enable row level security;
alter table public.user_settings enable row level security;

-- Presety fabryczne widzą wszyscy (także niezalogowani), własne tylko właściciel
drop policy if exists "presets_select" on public.presets;
create policy "presets_select" on public.presets
  for select to anon, authenticated
  using (is_factory or user_id = auth.uid());

-- Zapis, zmiana i usuwanie: tylko własne presety; fabrycznych nie da się zmienić z aplikacji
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

-- Ustawienia: każdy tylko swoje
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
-- Bez tego Postgres odrzuca zapytanie („permission denied for table …”), zanim w ogóle sprawdzi RLS.
grant usage on schema public to anon, authenticated;
grant select on public.presets to anon, authenticated;
grant insert, update, delete on public.presets to authenticated;
grant select, insert, update on public.user_settings to authenticated;
