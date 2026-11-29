# Mini Synth

A subtractive synthesizer in the browser (Web Audio API), written in plain HTML and JavaScript with no build step. Built during the Product Lab AI course.

**Play it live: https://mini-synth-pi.vercel.app** (deployed on Vercel from the `main` branch; every push publishes a new version).

![Mini Synth, version 2](screenshots/v2/i13-peek-list.png)

## Version history

Each version has its own git tag. On GitHub, see **Tags** / **Releases**.

| Version | Tag | What's new |
|---|---|---|
| **2** (homework 3) | [`v2`](../../tree/v2) | Accounts and presets in Supabase: sign up and sign in, 30 factory presets (bank A) and your own (bank B), save, rename, delete, settings remembered per account. Per-voice filter envelope, glide, mono mode, noise, octave control, preset list on the device display. |
| **1** (homework 2) | [`v1`](../../tree/v1) | Two oscillators + sub, filter with LFO, ADSR, delay. On-screen and computer keyboard, Web MIDI, oscilloscope, skeuomorphic interface designed in Figma, Daisy Bell demo video. |

Screenshots of each interface iteration: [`screenshots/v1/`](screenshots/v1), [`screenshots/v2/`](screenshots/v2).

## Playing

- Computer keyboard: `A W S E D F T G Y H U J K O L P ;`
- `←` `→` presets (with Shift: next category), `↑` `↓` octave
- Mouse or touch on the on-screen keys, MIDI controller

## Running locally

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001/ (served from the repository folder). Accounts work only over `http://`; opened straight from disk (`file://`), the synth plays with the factory presets built into the code.

## Supabase

Project keys live in `config.js` (only the public `publishable` key; data is protected by row-level security). Database setup: [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md), migrations: `supabase/migrations/`.

## Dependency licenses

- Inter (font): SIL Open Font License, `vendor/inter/LICENSE.txt`
- supabase-js: MIT, `vendor/supabase/LICENSE.txt`
