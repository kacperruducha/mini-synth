# Orange Squeezer

A family of subtractive synthesizers in the browser (Web Audio API), written in plain HTML and JavaScript with no build step. Built during the Product Lab AI course. It started as **Mini Synth**.

**Play it live: https://orange-squeezer.vercel.app** (deployed on Vercel from the `main` branch; every push publishes a new version).

![Orange Squeezer mini with the model switcher](screenshots/v3/i6-mini-on-the-family-core.png)

## Models

Pick a model from the bar above the instrument. The site opens the one you played last.

| Model | Folder | What it is |
|---|---|---|
| **mini** | [`mini/`](mini) | The smallest: two oscillators (one wave) + sub and noise, low-pass filter with envelope, LFO to the cutoff, amp envelope, delay, glide and mono, 17 keys, pitch and mod wheels. 30 factory presets (bank A). |
| **medium** | [`medium/`](medium) | Everything in mini plus a wave per oscillator, PWM, hard sync, LP / HP / BP filter (12 / 24 dB) with drive, a filter envelope, an LFO with four destinations, arpeggiator, 16-step sequencer, chorus / delay / reverb, 25 keys. 94 factory presets (banks A–C). |
| **large** | [`large/`](large) | Everything in medium plus a third oscillator with FM, unison (2 or 4 voices per note), a second filter (series or parallel), a third envelope, a second LFO, a mod matrix, an effects chain (drive → chorus or phaser → delay → reverb), an XY pad and a pitch ribbon. 37 keys, a drum machine (kick, snare, hat, clap), a 5-track step sequencer (synth + 4 drums, up to 32 steps, swing) and a looper (1, 2 or 4 bars in time with the sequencer, overdub layers, undo). 158 factory presets (banks A–E). |

**One family:** all three models play through the same engine and use the same controls; a smaller model just has fewer of them. Presets come in tiers: bank A = mini's sounds, B and C = medium's, D and E = large's. Each model lists its own tier and every smaller one, so a sound from mini plays exactly the same on medium and large.

Each model folder holds only its interface (`index.html`). The rest lives in [`shared/`](shared): the sound engine (`engine.js`, apart from the interface), the parameter list (`params.js`), the factory presets by tier (`presets/`), the Supabase data layer, recording, share links, the model switcher, fonts and key graphics.

## Features in every model

- **Record** what you play (button or `R`) and download it as WAV or MP3.
- **Share** a sound: the link carries the whole preset (and the sequencer pattern), the person who opens it hears your sound and can save it.
- Accounts (Supabase): your own presets (bank U) and settings, per model.
- Favorites (bank ★, `Shift` + `F`) and **Find…** (`/`) to search every bank.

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
- Mouse or touch on the on-screen keys, MIDI controller (pitch bend and mod wheel too)
- Sequencer (medium, large): `Space` play / stop; click pads to turn steps on, drag a note up / down; **Rec** fills steps from the keys, **Transp** lets the keys transpose a running pattern
- Large looper: **Rec** (or `Shift` + `L`) records 1, 2 or 4 bars, then loops; Rec again adds a layer, **Undo** removes it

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
