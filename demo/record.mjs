/* Records a Mini Synth demo to MP4 (video + audio), perfectly in sync.
   Usage (a server for the parent folder must be running, e.g. python3 -m http.server 8002):
     cd mini-synth/demo && npm install && node record.mjs [url] [work-folder]
   Requires: Google Chrome, ffmpeg (brew install ffmpeg). No window or system permissions needed.

   How it works:
   1. Audio: performance.js renders the whole piece offline (OfflineAudioContext) with the engine from mini/engine.js.
   2. Video: for each frame k (30 fps) the page sets the interface state at time k/30 s
      (keys, sliders, waveform, octave, oscilloscope from the rendered audio) and we take a screenshot.
   3. ffmpeg joins frames and audio. Frame k = exactly k/30 s of audio, so nothing drifts. */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync, statSync, createWriteStream } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const URL = process.argv[2] || 'http://localhost:8002/mini-synth/mini/';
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
// Screen size and density are set directly via CDP (the library's viewport options don't work with new Chrome)
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setDeviceMetricsOverride', { ...VIEW, deviceScaleFactor: SCALE, mobile: false });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[page]', m.text()); });
page.on('pageerror', e => console.log('[page error]', e.message));

await page.goto(URL, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const m = document.getElementById('midi'); if (m) m.textContent = ''; });
// No CSS animations: each frame is the exact state at that moment
await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
await page.addScriptTag({ path: join(HERE, 'performance.js') });

// 1. Audio
console.time('audio render');
const a = await page.evaluate(() => window.__demo.renderAudio());
console.timeEnd('audio render');
console.log(`Audio: ${a.seconds.toFixed(1)} s, peak ${(a.peak * 100).toFixed(1)}% of full scale`);
const raw = createWriteStream(join(WORK, 'audio.raw'));
for (let i = 0; i < Math.ceil(a.seconds); i++) raw.write(Buffer.from(await page.evaluate(i => window.__demo.audioChunk(i), i), 'base64'));
await new Promise(r => raw.end(r));

// 2. Video
const n = Math.ceil(a.seconds * FPS);
console.time('frames');
for (let k = 0; k < n; k++) {
  await page.evaluate(t => window.__demo.frame(t), k / FPS);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true });
  writeFileSync(join(WORK, 'frames', `f${String(k).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  if (k % 300 === 0) console.log(`  frame ${k}/${n}`);
}
console.timeEnd('frames');
await browser.close();

// 3. Muxing
execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
  '-framerate', String(FPS), '-i', join(WORK, 'frames', 'f%05d.jpg'),
  '-f', 's16le', '-ar', String(a.sr), '-ac', '2', '-i', join(WORK, 'audio.raw'),
  '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
console.log(`Done: ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB)`);
