-- ============================================================
-- Orange Squeezer: one database for every model (mini, medium, large)
-- Run in Supabase: SQL Editor → New query → paste everything → Run
-- (or: supabase db query --remote=<project ref> -f supabase/migrations/003_models.sql).
-- The script can be run again (nothing gets duplicated).
--
--   1. presets.synth   which model a preset belongs to (existing rows = 'mini')
--   2. names           unique per user AND model (the same name may exist in mini and medium)
--   3. categories      medium adds Arp and Strings
--
-- Settings need no change: user_settings.settings is jsonb, each model uses settings.<model>.
-- ============================================================

-- ---------- 1. presets.synth ----------
alter table public.presets add column if not exists synth text not null default 'mini';

alter table public.presets drop constraint if exists presets_synth_check;
alter table public.presets add constraint presets_synth_check check (synth in ('mini', 'medium', 'large'));

-- Medium presets saved before this column existed carry the model inside params
update public.presets set synth = params->>'synth'
  where params->>'synth' in ('medium', 'large') and synth <> params->>'synth';

create index if not exists presets_user_synth_idx on public.presets (user_id, synth);

-- ---------- 2. names unique per user and model (case-insensitive) ----------
drop index if exists public.presets_user_name_key;
create unique index if not exists presets_user_synth_name_key
  on public.presets (user_id, synth, lower(name)) where user_id is not null;

-- ---------- 3. categories ----------
alter table public.presets drop constraint if exists presets_category_check;
alter table public.presets add constraint presets_category_check
  check (category in ('Init', 'Bass', 'Lead', 'Pad', 'Pluck', 'Keys', 'FX', 'Arp', 'Strings'));
