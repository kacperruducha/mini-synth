/* Nagrywa demo Mini Synth do MP4 (obraz + dźwięk), idealnie zsynchronizowane.
   Użycie (serwer z folderu instrumenty musi działać, np. python3 -m http.server 8002):
     cd mini-synth/demo && npm install && node nagraj.mjs [url] [folder-roboczy]
   Wymaga: Google Chrome, ffmpeg (brew install ffmpeg). Nie wymaga okna ani uprawnień systemowych.

   Jak to działa:
   1. Dźwięk: performance.js renderuje cały utwór offline (OfflineAudioContext) silnikiem z index.html.
   2. Obraz: dla każdej klatki k (30 kl./s) strona ustawia stan interfejsu z chwili k/30 s
      (klawisze, suwaki, fala, oktawa, oscyloskop z wyrenderowanego dźwięku) i robimy zrzut.
   3. ffmpeg skleja klatki i dźwięk. Klatka k = dokładnie k/30 s dźwięku, więc nic się nie rozjeżdża. */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync, statSync, createWriteStream } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const URL = process.argv[2] || 'http://localhost:8002/mini-synth-v2/';
const WORK = process.argv[3] || join(tmpdir(), 'mini-synth-demo');
const OUT = join(HERE, 'mini-synth-daisy-bell.mp4');
const VIEW = { width: 1100, height: 970 }, SCALE = 1.5, FPS = 30;

rmSync(WORK, { recursive: true, force: true });
mkdirSync(join(WORK, 'frames'), { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: SCALE });
// Rozmiar i gęstość ekranu ustawiamy wprost przez CDP (opcje viewport biblioteki nie działają z nowym Chrome)
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setDeviceMetricsOverride', { ...VIEW, deviceScaleFactor: SCALE, mobile: false });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[strona]', m.text()); });
page.on('pageerror', e => console.log('[błąd strony]', e.message));

await page.goto(URL, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const m = document.getElementById('midi'); if (m) m.textContent = ''; });
// Bez animacji CSS: każda klatka to dokładny stan z danej chwili
await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
await page.addScriptTag({ path: join(HERE, 'performance.js') });

// 1. Dźwięk
console.time('render dźwięku');
const a = await page.evaluate(() => window.__demo.renderAudio());
console.timeEnd('render dźwięku');
console.log(`Dźwięk: ${a.seconds.toFixed(1)} s, szczyt ${(a.peak * 100).toFixed(1)}% skali`);
const raw = createWriteStream(join(WORK, 'audio.raw'));
for (let i = 0; i < Math.ceil(a.seconds); i++) raw.write(Buffer.from(await page.evaluate(i => window.__demo.audioChunk(i), i), 'base64'));
await new Promise(r => raw.end(r));

// 2. Obraz
const n = Math.ceil(a.seconds * FPS);
console.time('klatki');
for (let k = 0; k < n; k++) {
  await page.evaluate(t => window.__demo.frame(t), k / FPS);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true });
  writeFileSync(join(WORK, 'frames', `f${String(k).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  if (k % 300 === 0) console.log(`  klatka ${k}/${n}`);
}
console.timeEnd('klatki');
await browser.close();

// 3. Sklejenie
execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
  '-framerate', String(FPS), '-i', join(WORK, 'frames', 'f%05d.jpg'),
  '-f', 's16le', '-ar', String(a.sr), '-ac', '2', '-i', join(WORK, 'audio.raw'),
  '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
console.log(`Gotowe: ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB)`);
