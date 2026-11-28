# Podłączenie Supabase (konta, moje presety, ustawienia)

Bez tego syntezator działa normalnie, tylko z 30 presetami fabrycznymi z kodu.

## 1. Projekt
1. https://supabase.com/dashboard → **New project** (np. `mini-synth`, darmowy plan).
2. **Project Settings → API**: skopiuj **Project URL** i **publishable key** (`sb_publishable_…`).
   Nigdy nie wklejaj klucza `secret` / `service_role` do strony.
3. Wpisz oba do [config.js](config.js).

## 2. Baza
W **SQL Editor → New query** uruchom po kolei (wklej całość pliku → **Run**):
1. [supabase/migrations/001_init.sql](supabase/migrations/001_init.sql): tabele `presets` i `user_settings`, polityki RLS, uprawnienia (GRANT).
2. [supabase/migrations/002_factory_presets.sql](supabase/migrations/002_factory_presets.sql): 30 presetów fabrycznych.

Oba skrypty można uruchomić ponownie bez dublowania danych.
Po zmianie `presets-factory.js` wygeneruj nowy `002`: `node tools/seed-factory.mjs` i uruchom go znowu.

## 3. Logowanie
**Authentication → URL Configuration**:
- **Site URL**: `http://localhost:8001/mini-synth-v2/`
- **Redirect URLs**: dodaj `http://localhost:8001/**` i `http://localhost:8002/**`

Wtedy link z maila potwierdzającego wraca do syntezatora. Do testów można też wyłączyć potwierdzanie
(**Authentication → Sign In / Providers → Email → Confirm email**), wtedy konto działa od razu.

## Jak to działa
- Bez logowania: presety fabryczne (z bazy, a gdy jej brak, z `presets-factory.js`).
- Po zalogowaniu: **Save** nadpisuje własny preset (na fabrycznym działa jak „Save as”), **Save as…**, **Rename**, **Delete**.
  Własne presety są na enkoderze po fabrycznych (bank `USER`).
- Ustawienia użytkownika (ostatni preset, oktawa, głośność) zapisują się same, pole `settings` (jsonb).
- Konto działa tylko ze strony z serwera (localhost), nie z pliku otwartego z dysku.
- Bezpieczeństwo: RLS. Fabryczne widzą wszyscy, własne tylko właściciel, fabrycznych nie da się zmienić z aplikacji.

## Rozbudowa
Nowy plik migracji (`003_…sql`) + nowe funkcje w [cloud.js](cloud.js). Pomysły: ulubione (`favorites`),
udostępnianie (`is_public` + polityka), nagrane frazy (`recordings`). Nowe parametry silnika nie wymagają
zmiany tabeli: `params` to jsonb, brakujące pola starych presetów dostają wartości domyślne.
