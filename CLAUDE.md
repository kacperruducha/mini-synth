# Mini Synth (wersja 1)

**To wersja 1 (zadanie domowe nr 2).** Od 21.11.2026 obok leży wersja 2 (`../mini-synth-v2/`, zadanie domowe nr 3), rozwijana niezależnie. Pracując tutaj, nie zmieniaj wersji 2 i odwrotnie.

Instrument webowy do rozwijania: prosty syntezator subtraktywny w jednym pliku `index.html` (czysty HTML + JS; grafiki SVG w `assets/`, font Inter w `vendor/inter/`, licencja OFL). Strona musi działać także otwarta prosto z dysku (file://): nie używaj masek CSS z plikami (`mask: url(...)`), ikony do przekolorowania wstawiaj jako SVG w kodzie z `currentColor`.
Ogólne konwencje projektu: `../CLAUDE.md`. Wiedza o kontrolkach (pokrętła, suwaki, klawisze, pady itd.): `../wspolne/ui-controls.md`.

Ten plik streszcza wiedzę z wcześniejszej sesji, w której Mini Synth powstał. Nowa sesja nic z tamtej rozmowy nie pamięta.

## Stan obecny (wg kodu z 8.11.2026, sprawdź plik, jeśli minęło sporo czasu)

Graf audio: `[osc1 + osc2 (detune ±) + sub (−1 okt)] → amp (ADSR) → filtr low-pass → dry + delay → master → kompresor → analizator → wyjście`.
- Głosy: polifonia, mapa `voices` (nuta MIDI → osc1, osc2, sub, amp). `noteOn`/`noteOff`, sprzątanie węzłów po release.
- Parametry globalne w `applyParams()` (wygładzone `setTargetAtTime`): cutoff, rezonans, LFO → `filter.detune` (głębokość w centach), delay (czas, feedback, mix), głośność.
- Parametry per nuta (czytane przy `noteOn`): fala, detune, sub, ADSR.
- Sterowanie: klawiatura ekranowa (17 klawiszy, mysz/dotyk z glissando), klawiatura komputera (`A W S E D F T G Y H U J K O L P`, oktawa `Z`/`X`), Web MIDI (note on/off + velocity).
- Interfejs (od 13.11.2026): skeuomorficzny, wg projektu w Figmie https://www.figma.com/design/spnhcf5QYroGJSNyRaISnw/mini-synth?node-id=0-1 (nazwy warstw = nazwy kontrolek). Urządzenie 1020×878 px skalowane do okna; grafiki z Figmy w `assets/` (obudowa, białe klawisze, boki czarnych, ikony fal). Stan trzymają ukryte `<input type="range">` / radia (klawiatura, dostępność), widoczne suwaki `.hs`/`.vs` tylko je rysują. Wybór fali: pionowy suwak krokowy + klikalne ikony, aktywna świeci na zielono. Oscyloskop na ekranie (`AnalyserNode` → canvas).
- Teksty interfejsu po angielsku (zgodnie z `../CLAUDE.md`), komentarze w kodzie po polsku.
- Screenshoty kolejnych wersji interfejsu: `wersje/` (v1, v2…).
- Demo wideo: `demo/mini-synth-daisy-bell.mp4` (Daisy Bell, ok. 2 min). `demo/performance.js` = aranżacja (melodia z partytury, walcowy akompaniament; wszystkie nuty w 17 widocznych klawiszach bieżącej oktawy, melodia ma pierwszeństwo przy wspólnym dźwięku) + deklaratywny scenariusz ruchów suwaków po taktach. `demo/nagraj.mjs`: dźwięk renderowany offline (OfflineAudioContext, ten sam silnik), obraz składany klatka po klatce ze stanu interfejsu w chwili k/30 s, więc synchronizacja jest dokładna z założenia. Nie nagrywać w czasie rzeczywistym (dwie drogi = rozjazd), a przechwytywanie karty wymaga uprawnienia do nagrywania ekranu w macOS. Rozmiar okna ustawiać przez CDP `Emulation.setDeviceMetricsOverride` (opcja viewport w playwright-core 1.48 nie działa z Chrome 157). Render trwa ok. 35 min. Ponowne nagranie: serwer z `instrumenty` na 8002, potem `cd demo && npm install && node nagraj.mjs`.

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

- Serwer: `cd instrumenty && python3 -m http.server 8001`, potem http://localhost:8001/mini-synth/ (port 8000 zwykle zajmuje Mantra Box, który nie jest projektem użytkownika i nie wolno go zmieniać).
- Dźwięk startuje dopiero po geście użytkownika (`AudioContext.resume()`), parametry zmieniaj przez `setTargetAtTime`.
- W tym folderze leżą materiały użytkownika (`inspiracje/`, zrzuty ekranu): to jego referencje, nie zmieniaj ich i nie usuwaj bez pytania.
- Tablica z taksonomią kontrolek (zdjęcia, licencje): https://www.figma.com/board/1j76vabXjOyXtjQvuEYDU7/Untitled?node-id=22-29
