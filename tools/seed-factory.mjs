/* HISTORY (not used since 05.12.2026: factory presets come from shared/presets/ in code; mini/presets-factory.js
   became shared/presets/mini.js). Generated supabase/migrations/002_factory_presets.sql from mini/presets-factory.js,
   so the factory presets in code and in the database come from a single source.
   Usage (from the repository folder):  node tools/seed-factory.mjs
   After changing mini/presets-factory.js, run it again and paste the new file into the SQL Editor. */
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
runInNewContext(readFileSync(join(ROOT, 'mini', 'presets-factory.js'), 'utf8'), sandbox);
const presets = sandbox.window.FACTORY_PRESETS;

const q = s => "'" + String(s).replace(/'/g, "''") + "'";   // text in SQL (apostrophes doubled)
const rows = presets.map((p, i) =>
  `  (true, null, ${q(p.slug)}, ${q(p.name)}, ${q(p.category)}, ${q(JSON.stringify(p.params))}::jsonb, 1, ${i + 1})`);

const sql = `-- ============================================================
-- Mini Synth: factory presets (${presets.length} in total).
-- GENERATED FILE: node tools/seed-factory.mjs (source: mini/presets-factory.js). Do not edit by hand.
-- Run after 001_init.sql. Running it again updates the presets (by slug) instead of duplicating them.
-- ============================================================
-- Factory: is_factory = true and no owner (user_id = null)
insert into public.presets (is_factory, user_id, slug, name, category, params, format, sort)
values
${rows.join(',\n')}
on conflict (slug) do update set
  name = excluded.name, category = excluded.category, params = excluded.params,
  format = excluded.format, sort = excluded.sort;
`;
writeFileSync(join(ROOT, 'supabase/migrations/002_factory_presets.sql'), sql);
console.log(`Wrote ${presets.length} presets to supabase/migrations/002_factory_presets.sql`);
