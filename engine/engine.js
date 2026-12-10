// Мини-движок: сцена — это функция от времени. draw(t) получает секунду ролика
// и выставляет всё, что видно в кадре. Ничего не «проигрывается» само —
// поэтому любой кадр можно отрисовать точно, а рендер совпадает с превью.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
// плавный переход 0→1 между секундами a и b
export const ramp = (t, a, b) => ease((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
// гладкий шум 0..1 (мигание лампы, дрожание) — одинаковый при каждом запуске
export function noise(t, seed = 1) {
  const h = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

// ---- тайминги слов озвучки (audio/words.json: [{w, s, e}, ...])
let WORDS = [];
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '');
// время начала слова: word('девять') или второе вхождение: word('дима', 2)
export function word(text, n = 1) {
  let k = 0;
  for (const w of WORDS) if (norm(w.w) === norm(text) && ++k === n) return w.s;
  console.warn('Слово не найдено в words.json:', text, n);
  return 0;
}

// ---- элементы SVG по id и установка трансформаций
export const $ = (id) => document.getElementById(id);
export const set = (id, attrs) => { const el = $(id); for (const k in attrs) el.setAttribute(k, attrs[k]); };
// поворот/масштаб группы вокруг точки (cx, cy)
export const around = (cx, cy, s) => `translate(${cx} ${cy}) ${s} translate(${-cx} ${-cy})`;

// вставляет части персонажа из SVG-файла в группу на сцене
export async function loadCharacter(url, targetId) {
  const txt = await (await fetch(url)).text();
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
  const g = $(targetId);
  for (const node of [...doc.documentElement.childNodes]) g.appendChild(document.importNode(node, true));
}

// ---- запуск: превью с плеером или режим рендера (?render)
export async function start({ duration, draw, audio = 'audio/voice.mp3', words = 'audio/words.json', setup }) {
  try { WORDS = await (await fetch(words)).json(); } catch { WORDS = []; }
  if (setup) await setup();
  const render = new URLSearchParams(location.search).has('render');
  window.DURATION = duration;
  window.seek = (t) => draw(t);
  if (render) { document.body.classList.add('render'); draw(0); window.READY = true; return; }

  const snd = new Audio(audio);
  const bar = $('seek'), lab = $('time'), btn = $('play');
  bar.max = duration;
  let playing = false, t0 = 0, clock = 0;
  const now = () => (playing ? (snd.readyState > 1 && !snd.paused ? snd.currentTime : (performance.now() - clock) / 1000) : t0);
  const show = (t) => { draw(t); bar.value = t; lab.textContent = t.toFixed(2) + ' / ' + duration.toFixed(2); };
  const loop = () => {
    let t = now();
    if (t >= duration) { playing = false; snd.pause(); t0 = 0; t = 0; btn.textContent = '▶'; }
    show(t); if (playing) requestAnimationFrame(loop);
  };
  btn.onclick = () => {
    playing = !playing; btn.textContent = playing ? '❚❚' : '▶';
    if (playing) { clock = performance.now() - t0 * 1000; snd.currentTime = t0; snd.play().catch(() => {}); requestAnimationFrame(loop); }
    else { t0 = now(); snd.pause(); }
  };
  bar.oninput = () => { t0 = +bar.value; if (playing) { clock = performance.now() - t0 * 1000; snd.currentTime = t0; } show(t0); };
  document.onkeydown = (e) => { if (e.code === 'Space') { e.preventDefault(); btn.onclick(); } };
  show(0);
}
