// Сцена «Лифт»: всё, что видно в кадре, считается из времени t.
// События привязаны к словам озвучки через word('...'), а не к секундам:
// перезаписал озвучку — пересчитал words.json — анимация сама встала на место.
import { start, word, ramp, lerp, noise, clamp, set, around, loadCharacter } from './engine.js';

const DUR = 18.4;          // длина ролика, с (озвучка + хвост на уход в чёрный)
let T = {};                // моменты слов

start({
  duration: DUR,
  async setup() {
    await loadCharacter('../characters/boy.svg', 'boy');
    T = {
      lift: word('лифт'), came: word('пришел'), man: word('мужчина'),
      hello: word('здравствуйте'), doors: word('двери'), closed: word('закрылись'),
      tablo: word('табло'), showed: word('показало'), nine: word('девять'),
    };
  },
  draw,
});

function draw(t) {
  const after9 = t >= T.nine;

  // ---- из чёрного и в чёрный
  set('fade', { opacity: clamp(1 - ramp(t, 0, 0.8) + ramp(t, DUR - 1.2, DUR - 0.2)) });

  // ---- лампа: ровный свет с редкими провалами; после «девять» — срывается
  let I = 0.88 + 0.12 * noise(t * 3, 2);
  if (noise(t * 9, 5) > 0.9) I *= 0.55;
  if (after9) { const k = ramp(t, T.nine, T.nine + 1.2); I = lerp(noise(t * 25, 9) > 0.5 ? 1 : 0.2, 0.45, k); }
  set('bulb', { opacity: 0.35 + 0.65 * I });
  set('cone', { opacity: I });
  set('dark', { opacity: clamp(0.55 + 0.45 * (1 - I)) });

  // ---- двери: открываются на «лифт пришёл», закрываются на «двери закрылись»
  const o = ramp(t, T.lift + 0.2, T.came + 0.9) * (1 - ramp(t, T.doors, T.closed + 0.4));
  set('doorL', { x: 690 - 165 * o });
  set('doorR', { x: 860 + 165 * o });
  set('note', { transform: `translate(${775 - 165 * o} 560) rotate(-3)` });
  set('seam', { opacity: 1 - o });
  set('cabinLight', { opacity: 0.18 * (0.7 + 0.3 * noise(t * 5, 3)) });

  // ---- табло: после «табло» бежит 1→9, на «девять» загорается красным
  const k9 = clamp((t - T.tablo - 0.3) / (T.nine - T.tablo - 0.3));
  const fl = t < T.tablo + 0.3 ? 1 : Math.min(9, 1 + Math.floor(k9 * 8.999));
  for (const id of ['floor', 'floorGlow']) document.getElementById(id).textContent = fl;
  set('floor', { fill: after9 ? '#ff5a40' : '#7a3a30' });
  set('floorGlow', { opacity: after9 ? 0.55 + 0.15 * Math.sin(t * 6) : 0 });

  // ---- камера: медленный наезд → кабина → табло → резкий кадр на «девять»
  let z = lerp(1, 1.05, t / DUR), cx = 960, cy = 560;
  const kMan = ramp(t, T.man - 0.3, T.man + 1.2) * (1 - ramp(t, T.hello - 0.6, T.hello + 0.4));
  z = lerp(z, 1.25, kMan); cx = lerp(cx, 860, kMan); cy = lerp(cy, 620, kMan);
  const kUp = ramp(t, T.tablo - 0.2, T.tablo + 1.0);
  z = lerp(z, 1.45, kUp); cx = lerp(cx, 900, kUp); cy = lerp(cy, 360, kUp);
  const kHit = after9 ? ramp(t, T.nine, T.nine + 0.25) : 0;
  z *= 1 + 0.12 * kHit; cy = lerp(cy, 320, kHit);
  const shake = after9 ? (1 - ramp(t, T.nine, T.nine + 0.6)) * 10 : 0;
  cx += (noise(t * 40, 7) - 0.5) * shake; cy += (noise(t * 40, 8) - 0.5) * shake;
  set('world', { transform: `translate(960 540) scale(${z}) translate(${-cx} ${-cy})` });

  // ---- мальчик: дыхание, моргание, взгляд, «здравствуйте», испуг
  set('boyPos', { transform: `translate(1180 ${330 - 3 * Math.sin(t * 1.7)})` });
  const ph = (t + 0.4 * noise(t * 0.3, 4)) % 3.3, blink = ph < 0.16 ? Math.sin((ph / 0.16) * Math.PI) : 0;
  const eyeS = after9 ? 1.18 : 1 - 0.9 * blink;
  set('eyes', { transform: around(136, 184, `scale(1 ${eyeS})`) });
  let lx = -3, ly = 0;
  const kLook = ramp(t, T.man - 0.2, T.man + 0.4);
  lx = lerp(lx, -6, kLook); ly = lerp(ly, 2, kLook);
  lx = lerp(lx, -4, kUp); ly = lerp(ly, -6, kUp);
  set('pupils', { transform: `translate(${lx} ${ly})` + (after9 ? ' ' + around(132, 185, 'scale(0.8)') : '') });
  set('head', { transform: around(150, 280, `rotate(${5 * kUp + Math.sin(t * 1.7) * 0.6})`) });
  set('brows', { transform: `translate(0 ${after9 ? -9 : -3 * kLook})` });
  const talk = t > T.hello && t < T.hello + 0.75 ? Math.abs(Math.sin((t - T.hello) * 16)) : 0;
  set('mouth', after9 ? { rx: 10, ry: 13 } : { rx: 11, ry: 4 + 7 * talk });
  const wave = ramp(t, T.hello - 0.4, T.hello + 0.1) * (1 - ramp(t, T.hello + 1.0, T.hello + 1.6));
  set('arm', { transform: around(113, 318, `rotate(${45 * wave + 4 * Math.sin(t * 12) * wave})`) });
}
