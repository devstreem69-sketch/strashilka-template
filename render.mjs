// Покадровый рендер в видео: node render.mjs  →  out/scene.mp4
// Браузер без окна открывает сцену, для каждого кадра вызывает seek(t), делает снимок,
// кадры уходят в ffmpeg, в конце подкладывается озвучка.
// Опции: --fps 30   --out out/scene.mp4   --at 3.5   (один кадр-картинка для проверки)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FPS = +arg('fps', 30), OUT = arg('out', 'out/scene.mp4'), AT = arg('at', null);
const AUDIO = 'engine/audio/voice.mp3';
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const server = await serve(8091);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => m.type() === 'warning' && console.log('  ' + m.text()));
await page.goto('http://localhost:8091/engine/index.html?render');
await page.waitForFunction(() => window.READY === true);
const DUR = await page.evaluate(() => window.DURATION);
const shot = async (t) => { await page.evaluate((t) => window.seek(t), t); return page.screenshot({ type: 'png' }); };

if (AT !== null) {
  const f = `out/frame_${(+AT).toFixed(2)}.png`;
  fs.writeFileSync(f, await shot(+AT)); console.log(f);
} else {
  const N = Math.round(DUR * FPS);
  const hasAudio = fs.existsSync(AUDIO);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    ...(hasAudio ? ['-i', AUDIO, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    const png = await shot(i / FPS);
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % FPS === 0) process.stdout.write(`\r  кадр ${i}/${N}`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`\nГотово: ${OUT}`);
}
await browser.close(); server.close();
