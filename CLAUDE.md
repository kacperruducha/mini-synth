# Mini Synth v2

**Wersja 2 Mini Synth (zadanie domowe nr 3 z kursu Product Lab AI).** Powstała 21.11.2026 jako kopia wersji 1 (`../mini-synth/`, zadanie domowe nr 2) i jest rozwijana niezależnie od niej.
- **Wersji 1 (`../mini-synth/`) nie zmieniaj**, chyba że użytkownik wprost o to poprosi. Możesz ją czytać jako punkt odniesienia.
- Wersje to zwykłe foldery obok siebie (bez gita, użytkownik pozna go później na kursie). Kolejna wersja = kolejna kopia folderu (`mini-synth-v3/` itd.).
- Materiały referencyjne użytkownika (`inspiracje/`, zrzut ekranu) zostały w `../mini-synth/`; tam ich szukaj.

Instrument webowy do rozwijania: prosty syntezator subtraktywny w jednym pliku `index.html` (czysty HTML + JS; grafiki SVG w `assets/`, font Inter w `vendor/inter/`, licencja OFL). Strona musi działać także otwarta prosto z dysku (file://): nie używaj masek CSS z plikami (`mask: url(...)`), ikony do przekolorowania wstawiaj jako SVG w kodzie z `currentColor`.
Ogólne konwencje projektu: `../CLAUDE.md`. Wiedza o kontrolkach (pokrętła, suwaki, klawisze, pady itd.): `../wspolne/ui-controls.md`.

Ten plik streszcza wiedzę z wcześniejszych sesji (powstanie Mini Synth i wersja 1). Nowa sesja nic z tamtych rozmów nie pamięta.

## Screenshot każdej iteracji interfejsu (prośba użytkownika)

Po każdej iteracji interfejsu zrób screenshot i zapisz go w `wersje/` (`i1-opis.png`, `i2-opis.png`…; „i” = iteracja, żeby nie mylić z wersjami syntezatora). Użytkownik chce mieć historię wizualną. Screenshoty iteracji wersji 1 są w `../mini-synth/wersje/`.
Jak: headless Chrome, `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=1100,980 --virtual-time-budget=2000 --screenshot=<ścieżka>/wersje/iN-opis.png http://localhost:8002/mini-synth-v2/`. Serwer na 8001 (uruchamiany przez użytkownika) zwraca 404 dla plików z Pulpitu, a serwer z podglądu aplikacji nie ma dostępu do Pulpitu, więc stawiaj w tle z Basha: `cd instrumenty && python3 -m http.server 8002`.

## Zmiany w wersji 2 (zadanie domowe nr 3: Supabase, 21.11.2026)

- **Silnik:** filtr osobny dla każdego głosu z obwiednią (`fenv` Env Amount w centach, `fdecay`; atak = Attack z ADSR), glide (portamento, także poly), tryb Mono (legato, stos klawiszy `monoStack`), szum (`noise`), interwał osc2 (`osc2`, półtony). Fala, detune, sub, szum, interwał, cutoff i rezonans działają na żywo także dla trzymanych nut (`applyParams` + cache `live`). Graf: głos → `bus` → dry + delay → master.
- **Presety (moduł od 22.11.2026, wariant A):** jeden moduł: szeroki ekran (`#display`, 174–504 px) + pod nim A / B „Bank” po lewej i „Preset” ◀ ▶ po prawej (przytrzymanie = przewijanie). Kółko myszy nad ekranem = 1 preset na ząbek (gładzik zbiera ruch do progu). Lista presetów na ekranie (od 28.11.2026, jak w sprzęcie): zamiast nazwy i oscyloskopu 5 presetów `#lcdList` (numer, nazwa, kategoria), bieżący w środku w odwróconych kolorach, pasek przewijania z prawej. Dwa tryby (`browse`): **peek** = ◀ ▶, ← →, Shift + ← →, kółko nad ekranem i A / B pokazują listę na chwilę, powrót do widoku głównego po `PEEK_MS` = 1,5 s bez ruchu (kursor nad ekranem wstrzymuje odliczanie) albo od razu po kliknięciu czegoś innego; **hold** = klik w ekran (Enter / spacja) przytrzymuje listę, tylko wtedy ↑ ↓ przewijają presety (w peek ↑ ↓ to dalej oktawa). Klik w inny wiersz = wczytaj; klik w bieżący wiersz / Esc / klik poza ekranem (oprócz A / B i ◀ ▶) = widok główny. Wcześniej lista była panelem pod ekranem (3 kolumny), ale nie przypominała fizycznego urządzenia (kopia: `kopie/2026-11-28-przed-lista-na-ekranie/`). Klawiatura: ← → = preset, Shift + ← → = skok do pierwszego presetu następnej / poprzedniej kategorii (`jumpCategory`). Funkcje: `stepPreset`, `jumpCategory`, `renderList`, `setBrowse('off'|'peek'|'hold')`, `peekList`. Wcześniej był enkoder infinite z radełkiem; usunięty, bo dublował strzałki i źle się go obsługiwało myszą (kopia sprzed zmiany: `kopie/2026-11-22-przed-modulem-presetow/`). Banki: podświetlane przyciski A (fabryczne, domyślny) i B (moje) pod ekranem, naprzemienne; przełączanie działa w obrębie banku, numeracja per bank (`FACTORY 07/30`, `USER 02/03`), pusty B pokazuje „No presets yet” / „Sign in for bank B” i nie zmienia brzmienia; Save as przenosi do B; bank i ostatni preset w ustawieniach. Przyciski `.kbtn` w `.tray` (styl automatu perkusyjnego, aktywny świeci na zielono). Na ekranie: bank, numer, kategoria, nazwa, `*` = zmieniony, krótkie komunikaty. 30 fabrycznych w `presets-factory.js` (źródło prawdy, `slug` stały) → `tools/seed-factory.mjs` generuje `supabase/migrations/002_factory_presets.sql`. Poziomy presetów wyrównane pomiarem RMS (±~8 dB).
- **Konto i baza:** `cloud.js` = jedyna warstwa rozmawiająca z Supabase (`window.Cloud`); `vendor/supabase/supabase.js` (2.119.0, UMD, MIT); klucze w `config.js` (puste = tryb bez kont). Tabele `presets` (fabryczne: `is_factory`, `user_id` null; własne: `user_id`) i `user_settings` (jsonb: lastPreset, octave, volume), RLS + GRANT w `001_init.sql`. Konto tylko z localhost (z file:// działają presety z kodu). Instrukcja: `SUPABASE_SETUP.md`.
- **Projekt Supabase:** `mini-synth` (org „Product Lab AI”, darmowy plan), adres i klucz w `config.js`; obie migracje uruchomione 21.11.2026, potwierdzanie maila włączone. Przetestowane na prawdziwej bazie (konto użytkownika, zalogowane w panelu przeglądarki): presety fabryczne z bazy, zapis nowego, nadpisanie, zmiana nazwy i kategorii, blokada zdublowanej nazwy, usuwanie, ustawienia wracają po przeładowaniu, RLS blokuje zmianę/usunięcie/podrobienie presetów fabrycznych. Nie testowano: wylogowania, linku z maila potwierdzającego, trybu file://.
- **Fala:** 4 podświetlane przyciski `.kbtn` z rysunkami fal (radia + `<label>`, podświetlenie przez `input:checked + .kbtn`), podpisy pod spodem; zamiast pionowego suwaka krokowego (4 stany = wartość cyfrowa wg `ui-controls.md`). `demo/performance.js` dostosowane (brak `#waveSlider`).
- **Oktawa i strzałki klawiatury (22.11.2026):** kontrolka Octave: pionowa kolumna `.oct-tray` (▲, cyfry 7–1 jak diody, ▼) między Volume a ekranem, z podpisem nad nią jak Volume i Preset; aktywna cyfra świeci na zielono, klik = skok (`renderOctave()`, zakres 1–7, domyślnie 4). Grupa presetów (ekran, banki, wtedy jeszcze enkoder, strzałki) przesunięta o 32 px w prawo, żeby zrobić miejsce. Zasada układu: strefa Volume / Octave / ekran / Bank / Preset = ustawienia globalne, niezapisywane w presecie; sekcje w czarnych ramkach = parametry brzmienia zapisywane w presecie. Pierwsza wersja (rząd poziomy przy logo, `wersje/i7-oktawa.png`) wypadała poza układ. Klawiatura: ← → = preset (przytrzymanie przewija), ↑ ↓ = oktawa, `Z`/`X` zostały jako alias (lewa ręka przy klawiszach gry); `[` `]` usunięte. Ostatni (17.) klawisz ekranowy gra klawiszem `;` (na prawo od L, jak w Abletonie; 28.11.2026); `:` traktowane jak `;` (`keyName`), żeby Shift w trakcie grania nie zostawiał wiszącej nuty. Strzałki działają globalnie także po kliknięciu suwaka myszą; tylko gdy do suwaka/fali doszło się klawiszem Tab (`kbNav`), strzałki zmieniają tę kontrolkę (dostępność). Screenshot: `wersje/i8-oktawa-pionowa.png`. Moduł presetów: `wersje/i10-modul-presetow.png`, `i10-modul-presetow-lista.png`; lista na ekranie: `i12-lista-na-ekranie.png`, chwilowa po strzałce: `i13-lista-chwilowa.png`. Potem wyrównanie górnej strefy (`wersje/i9-wyrownanie-gornej-strefy.png`): logo i Volume od lewej krawędzi sekcji i klawiatury (x = 20), Preset (strzałki ◀ ▶) do prawej krawędzi Oscillatora (504), między kolumnami równe odstępy ~33,7 px (po usunięciu enkodera: Volume / Octave / ekran do 504), doły (odczyt Volume, Octave, Bank, strzałki) na 214 = dół ADSR / LFO; ekran od góry sekcji (65).
- **Materiał obudowy (22.11.2026):** warstwa `.finish` nad `img.cover`: `.finish-light` (gradient światła z lewej góry, soft-light, neutralny środek `#808080`, żeby nie rozbielać pomarańczu), `.finish-grain` (ziarno z SVG `feTurbulence` w data URI, overlay, filtr koniecznie z `color-interpolation-filters='sRGB'`, bo domyślny linearRGB rozjaśnia kolor), `.finish-edge` (fazka u góry, cień u dołu). Sekcje lekko wpuszczone (inset shadow), `.cover-back` (wnętrze pod klawiaturą) ciemniejszy pomarańcz. Wybrany wariant: **powder coat** (`data-finish="powder"` na `#device`); pozostałe (`soft`, `brushed`, `none`) do podglądu przez `?finish=…`. Porównanie: `wersje/i5-material-warianty.png`. Pomarańcz zmierzony na screenshocie: `#f36f33` → `#f37439`.
- **UI niesyntezatorowe** (pasek Save / Save as / Rename / Delete / Sign in nad urządzeniem, okna `<dialog>`): płaskie, minimalistyczne, ręczny CSS w stylu shadcn (shadcn wymaga Reacta i budowania, więc odpada).

## Stan na starcie wersji 2 (= wersja 1 z 21.11.2026; sprawdź kod, jeśli minęło sporo czasu)

Graf audio: `[osc1 + osc2 (detune ±) + sub (−1 okt)] → amp (ADSR) → filtr low-pass → dry + delay → master → kompresor → analizator → wyjście`.
- Głosy: polifonia, mapa `voices` (nuta MIDI → osc1, osc2, sub, amp). `noteOn`/`noteOff`, sprzątanie węzłów po release.
- Parametry globalne w `applyParams()` (wygładzone `setTargetAtTime`): cutoff, rezonans, LFO → `filter.detune` (głębokość w centach), delay (czas, feedback, mix), głośność.
- Parametry per nuta (czytane przy `noteOn`): fala, detune, sub, ADSR.
- Sterowanie: klawiatura ekranowa (17 klawiszy, mysz/dotyk z glissando), klawiatura komputera (`A W S E D F T G Y H U J K O L P`, oktawa `Z`/`X`), Web MIDI (note on/off + velocity).
- Interfejs (od 13.11.2026): skeuomorficzny, wg projektu w Figmie https://www.figma.com/design/spnhcf5QYroGJSNyRaISnw/mini-synth?node-id=0-1 (nazwy warstw = nazwy kontrolek). Urządzenie 1020×878 px skalowane do okna; grafiki z Figmy w `assets/` (obudowa, białe klawisze, boki czarnych, ikony fal). Stan trzymają ukryte `<input type="range">` / radia (klawiatura, dostępność), widoczne suwaki `.hs`/`.vs` tylko je rysują. Wybór fali: pionowy suwak krokowy + klikalne ikony, aktywna świeci na zielono. Oscyloskop na ekranie (`AnalyserNode` → canvas).
- Teksty interfejsu po angielsku (zgodnie z `../CLAUDE.md`), komentarze w kodzie po polsku.
- Demo wideo wersji 1: `../mini-synth/demo/mini-synth-daisy-bell.mp4` (Daisy Bell, ok. 2 min; skrypty skopiowane tutaj, film nie). `demo/performance.js` = aranżacja (melodia z partytury, walcowy akompaniament; wszystkie nuty w 17 widocznych klawiszach bieżącej oktawy, melodia ma pierwszeństwo przy wspólnym dźwięku) + deklaratywny scenariusz ruchów suwaków po taktach. `demo/nagraj.mjs`: dźwięk renderowany offline (OfflineAudioContext, ten sam silnik), obraz składany klatka po klatce ze stanu interfejsu w chwili k/30 s, więc synchronizacja jest dokładna z założenia. Nie nagrywać w czasie rzeczywistym (dwie drogi = rozjazd), a przechwytywanie karty wymaga uprawnienia do nagrywania ekranu w macOS. Rozmiar okna ustawiać przez CDP `Emulation.setDeviceMetricsOverride` (opcja viewport w playwright-core 1.48 nie działa z Chrome 157). Render trwa ok. 35 min. Ponowne nagranie: serwer z `instrumenty` na 8002, potem `cd demo && npm install && node nagraj.mjs`.

Znane uproszczenia: brak pitch bend i modulacji z kontrolera, brak ADSR dla filtra, filtr wspólny dla wszystkich głosów (LFO działa na wspólny `filter.detune`), brak zapisu presetów, parametry ADSR/fala/detune/sub zmieniają się dopiero przy następnej nucie.

## Model mentalny (z rozmowy o instrumentach cyfrowych)

Każdy instrument to: **źródło → obróbka → wyjście**, a osobno **sterowanie**.
- Sygnał audio (ciągły strumień próbek) a sygnał sterujący (zdarzenia i wartości parametrów: MIDI, `AudioParam`).
- Instrument zmienia się, gdy zamienisz źródło (oscylator, sample, mikrofon/gitara, szum, model fizyczny), sterowanie (klawisze, sekwencer, arpeggiator, reguły generatywne, sensory) albo obróbkę (filtr, delay, pogłos, FM, kompresja, granulator).
- Typy instrumentów jako kombinacje tego: syntezator, sampler, procesor efektów (gitara/mikrofon przez efekty), sekwencer/automat perkusyjny, looper, instrument generatywny, sensoryczny, DAW/modularny.
- Czas: do planowania dźwięków używaj `audioContext.currentTime`, nie `setTimeout`.

Technologie, na których to stoi (do zapamiętania): Web Audio API (`OscillatorNode`, `GainNode`, `BiquadFilterNode`, `DelayNode`, `ConvolverNode`, `WaveShaperNode`, `DynamicsCompressorNode`, `AnalyserNode`, `OfflineAudioContext`), `AudioWorklet` (własne DSP, także WASM), Web MIDI, `getUserMedia` (mikrofon/gitara, wyłącz `echoCancellation`, `noiseSuppression`, `autoGainControl`), `MediaRecorder`, `decodeAudioData`, Pointer Events, IndexedDB (presety, sample), PWA. Biblioteka na start: Tone.js. Do DSP: Faust.

## Pomysły na rozwój (propozycje, nie ustalenia)

Najtańsze, bo silnik już to umożliwia:
1. **Koło pitch** (pionowy tor z powrotem do środka) sterujące `detune` oscylatorów, ±200 centów jako domyślny zakres ±2 półtony. Koło modulacji jako głębokość LFO (zostaje po puszczeniu). Web MIDI: pitch bend to `0xE0` (14 bitów, środek 8192), modulacja to CC1.
2. **Pad XY** na cutoff i rezonans (dwa parametry jednym ruchem), ewentualnie z martwą strefą i powrotem.
3. **Zmiany parametrów na żywo dla trwających nut** (fala, detune, sub), tak jak działa już cutoff.
4. **Pokrętła zamiast części suwaków** (łuk wartości, dwuklik = reset, Shift = precyzja), jeśli ma być bardziej „sprzętowo”.
5. **Presety** w IndexedDB (zapis i wczytanie wszystkich suwaków).

Większe kroki (każdy zmienia „rodzaj instrumentu”):
- Wejście z mikrofonu lub gitary przez filtr, delay i przester (nowe źródło, ten sam graf). Uwaga na latencję.
- Sekwencer 16 kroków (nowe sterowanie, ten sam syntezator).
- Sampler: pliki WAV/MP3 na klawiaturze (`decodeAudioData`, nowy `AudioBufferSourceNode` na uderzenie).
- Własne DSP w `AudioWorklet` (np. filtr, bitcrusher).

Przy dodawaniu kontrolek dobieraj je według pytań z `../wspolne/ui-controls.md` (płynna wartość: pokrętło/suwak, neutralny środek: wariant dwubiegunowy, zdarzenie: przycisk/pad, dwa parametry: joystick/XY).

## Uwagi praktyczne

- Serwer: `cd instrumenty && python3 -m http.server 8001`, potem http://localhost:8001/mini-synth-v2/ (wersja 1: `/mini-synth/`; port 8000 zwykle zajmuje Mantra Box, który nie jest projektem użytkownika i nie wolno go zmieniać).
- Dźwięk startuje dopiero po geście użytkownika (`AudioContext.resume()`), parametry zmieniaj przez `setTargetAtTime`.
- Materiały użytkownika (`inspiracje/`, zrzuty ekranu, tutaj i w `../mini-synth/`) to jego referencje: nie zmieniaj ich i nie usuwaj bez pytania.
- Tablica z taksonomią kontrolek (zdjęcia, licencje): https://www.figma.com/board/1j76vabXjOyXtjQvuEYDU7/Untitled?node-id=22-29
