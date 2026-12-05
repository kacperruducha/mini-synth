# Orange Squeezer

A family of subtractive synthesizers in the browser (Web Audio API), written in plain HTML and JavaScript with no build step. Built during the Product Lab AI course. It started as **Mini Synth**.

**Play it live: https://orange-squeezer.vercel.app** (deployed on Vercel from the `main` branch; every push publishes a new version).

![Orange Squeezer large with the model switcher](screenshots/v3/i5-large-voice-matrix-fx-presets.png)

## Models

Pick a model from the bar above the instrument. The site opens the one you played last.

| Model | Folder | What it is |
|---|---|---|
| **mini** | [`mini/`](mini) | The original Mini Synth: two oscillators + sub, low-pass filter with envelope and LFO, ADSR, delay, 17 keys. |
| **medium** | [`medium/`](medium) | The bigger sibling: two oscillators with PWM and hard sync, LP / HP / BP filter (12 / 24 dB) with drive, two ADSRs, LFO with four destinations, arpeggiator, 16-step sequencer, chorus / delay / reverb, 25 keys, pitch and mod wheels, 64 factory presets. |
| **large** | [`large/`](large) | The biggest: everything in medium plus a third oscillator with FM, unison (2 or 4 voices per note), a second filter (series or parallel), a third envelope, a second LFO, a mod matrix, an effects chain (drive → chorus or phaser → delay → reverb), an XY pad and a pitch ribbon. 37 keys, a drum machine (kick, snare, hat, clap), a 5-track step sequencer (synth + 4 drums, up to 32 steps, swing) and a looper (1, 2 or 4 bars in time with the sequencer, overdub layers, undo). 128 factory presets (banks A–D), favorites and search. |

Each model keeps its sound engine in its own `engine.js`, apart from the interface (`index.html`). Code used by every model lives in [`shared/`](shared): the Supabase data layer, the model switcher, fonts and key graphics.

## Features in every model

- **Record** what you play (button or `R`) and download it as WAV or MP3.
- **Share** a sound: the link carries the whole preset (and the sequencer pattern), the person who opens it hears your sound and can save it.
- Accounts (Supabase): your own presets and settings, per model.

## Version history

Each version has its own git tag. On GitHub, see **Tags** / **Releases**.

| Version | Tag | What's new |
|---|---|---|
| **2** (homework 3) | [`v2`](../../tree/v2) | Accounts and presets in Supabase: sign up and sign in, 30 factory presets (bank A) and your own (bank B), save, rename, delete, settings remembered per account. Per-voice filter envelope, glide, mono mode, noise, octave control, preset list on the device display. |
| **1** (homework 2) | [`v1`](../../tree/v1) | Two oscillators + sub, filter with LFO, ADSR, delay. On-screen and computer keyboard, Web MIDI, oscilloscope, skeuomorphic interface designed in Figma, Daisy Bell demo video. |

Screenshots of each interface iteration: [`screenshots/v1/`](screenshots/v1), [`screenshots/v2/`](screenshots/v2), [`screenshots/medium/`](screenshots/medium), [`screenshots/v3/`](screenshots/v3).

## Playing

- Computer keyboard: `A W S E D F T G Y H U J K O L P ;`
- `←` `→` presets (with Shift: next category), `↑` `↓` octave
- Mouse or touch on the on-screen keys, MIDI controller (medium: pitch bend and mod wheel too)
- Sequencer (medium, large): `Space` play / stop; click pads to turn steps on, drag a note up / down; **Rec** fills steps from the keys, **Transp** lets the keys transpose a running pattern
- Large looper: **Rec** (or `Shift` + `L`) records 1, 2 or 4 bars, then loops; Rec again adds a layer, **Undo** removes it
- Large presets: banks A–D = factory, U = yours, ★ = favorites (`Shift` + `F` marks the current one); **Find…** (or `/`) searches every bank

## Running locally

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001/ (served from the repository folder). Accounts work only over `http://`; opened straight from disk (`file://`), the synths play with the factory presets built into the code.

## Supabase

All models share one Supabase project and one account. Project keys live in `shared/config.js` (only the public `publishable` key; data is protected by row-level security). Each preset row records the model it belongs to (`synth` column), so every model lists only its own presets. Database setup: [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md), migrations: `supabase/migrations/`.

## Dependency licenses

- lamejs (MP3 encoder): LGPL, `shared/vendor/lamejs/LICENSE.txt` (https://github.com/zhuker/lamejs, LAME: https://lame.sourceforge.io)

- Inter (font): SIL Open Font License, `shared/vendor/inter/LICENSE.txt`
- supabase-js: MIT, `shared/vendor/supabase/LICENSE.txt`
