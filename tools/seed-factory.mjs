/* Generuje supabase/migrations/002_factory_presets.sql z presets-factory.js,
   żeby presety fabryczne w kodzie i w bazie pochodziły z jednego źródła.
   Użycie (z folderu mini-synth-v2):  node tools/seed-factory.mjs
   Po zmianie presets-factory.js uruchom ponownie i wklej nowy plik w SQL Editor. */
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
runInNewContext(readFileSync(join(ROOT, 'presets-factory.js'), 'utf8'), sandbox);
const presets = sandbox.window.FACTORY_PRESETS;

const q = s => "'" + String(s).replace(/'/g, "''") + "'";   // tekst w SQL (apostrofy podwojone)
const rows = presets.map((p, i) =>
  `  (true, null, ${q(p.slug)}, ${q(p.name)}, ${q(p.category)}, ${q(JSON.stringify(p.params))}::jsonb, 1, ${i + 1})`);

const sql = `-- ============================================================
-- Mini Synth v2: presety fabryczne (${presets.length} sztuk).
-- PLIK GENEROWANY: node tools/seed-factory.mjs (źródło: presets-factory.js). Nie edytuj ręcznie.
-- Uruchom po 001_init.sql. Ponowne uruchomienie aktualizuje presety (po slug), nie dubluje ich.
-- ============================================================
-- Fabryczne: is_factory = true i bez właściciela (user_id = null)
insert into public.presets (is_factory, user_id, slug, name, category, params, format, sort)
values
${rows.join(',\n')}
on conflict (slug) do update set
  name = excluded.name, category = excluded.category, params = excluded.params,
  format = excluded.format, sort = excluded.sort;
`;
writeFileSync(join(ROOT, 'supabase/migrations/002_factory_presets.sql'), sql);
console.log(`Zapisano ${presets.length} presetów do supabase/migrations/002_factory_presets.sql`);
