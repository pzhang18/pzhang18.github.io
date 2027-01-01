/* Home page: one slice through one synthetic patient, seen in five ways. */
(function () {
  'use strict';
  const { clamp, rad, smooth } = SI.m, D = SI.d, S = SI.scope, B = SI.body;
  const once = {}, get = (k, f) => (once[k] = once[k] || f()), W = 288, H = 216, MM = 360 / W;
  const signal = (p) => B.TIS.map((_, k) => B.signal(k, p)), ct = () => get('ct', () => B.toCanvas(B.hu(W), W, H, -160, 240)), t1 = () => get('t1', () => B.raster(B.ab, W, H, MM, signal({ tr: 600, te: 10 }), 2)), mri = () => get('mr', () => B.toCanvas(t1(), W, H, 0, 0.82)), seg = () => get('seg', () => B.tint(B.hu(W), B.groups(B.ab, W, H, MM), W, H, -160, 240, 0.6));
  /* one image in one colour, for overlays */
  const inked = (a, lo, hi, c) => { const b = D.buffer(W, H); for (let i = 0; i < a.length; i++) { const v = clamp((a[i] - lo) / (hi - lo), 0, 1); b.img.data.set([c[0] * v, c[1] * v, c[2] * v, 255], i * 4); } b.flush(); return b; }, cool = () => get('cool', () => inked(B.hu(W), -160, 240, [40, 140, 255])), warm = () => get('warm', () => inked(t1(), 0, 0.82, [255, 125, 30]));
  const PROBE = { x: -71, y: -91, ang: rad(68) }, FAN = { fan: rad(66), Rc: 52, width: 60, depth: 158 }, sono = () => get('us', () => { const p = { ...PROBE, ...FAN, f: 3.5, mat: SI.us.abdomenMat(), gain: 9, floor: -100, frozen: true, fnum: 2.2, focus: 80 }, b = new SI.us.BMode(160, 300); b.run(p); return SI.us.sector(b, p, 360, 270, 0.62); });
  const MODE = {
    ct: ['CT', '<strong>Computed tomography</strong> measures how strongly X-rays are weakened. Bone is white, air is black.', (g, w, h) => g.drawImage(ct().c, 0, 0, w, h)],
    mri: ['MRI', '<strong>Magnetic resonance imaging</strong> listens to hydrogen. Here fat is bright, and the organs stand out without any radiation.', (g, w, h) => g.drawImage(mri().c, 0, 0, w, h)],
    us: ['Ultrasound', '<strong>Ultrasound</strong> draws echoes, live, from a probe on the skin. Ribs cast shadows.', (g, w, h) => { const k = w / 360; g.fillStyle = S.bg; g.fillRect(0, 0, w, h); g.globalAlpha = 0.16; g.drawImage(ct().c, 0, 0, w, h); g.globalAlpha = 1; g.save(); g.translate(w / 2 + PROBE.x * k, h / 2 + PROBE.y * k); g.rotate(PROBE.ang - Math.PI / 2); g.drawImage(sono().c, -180 * 0.62 * k, 0, 360 * 0.62 * k, 270 * 0.62 * k); g.restore(); }],
    seg: ['Segmentation', '<strong>Segmentation</strong> gives every pixel a name. Now the computer knows where the liver ends and how large the tumour is.', (g, w, h) => g.drawImage(seg().c, 0, 0, w, h)],
    reg: ['Registration', '<strong>Registration</strong> finds the movement that lays the MRI (orange) on top of the CT (blue).', (g, w, h, t) => { const e = 1 - smooth(1.1, 3.4, t); g.drawImage(cool().c, 0, 0, w, h); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(w / 2 + e * w * 0.07, h / 2 - e * h * 0.06); g.rotate(e * 0.2); g.drawImage(warm().c, -w / 2, -h / 2, w, h); g.restore(); }],
  }, KEYS = Object.keys(MODE);

  SI.demo('hero', (d) => {
    const v = d.view({ scope: true, ratio: 4 / 3, maxH: 560, label: 'The same slice through the abdomen as CT, MRI, ultrasound, segmentation and registration' }); let cur = 'ct', old = null, t = 9, auto = true; const ms = d.seg('The same slice, seen as', KEYS.map((k) => [k, MODE[k][0]]), 'ct', (k) => { auto = false; go(k); }, true), say = d.say(), go = (k) => { if (k === cur) return; old = cur; cur = k; t = SI.still() ? 9 : 0; say(MODE[k][1]); if (!SI.still()) d.play(); };
    d.loop((dt) => { t += dt; if (auto && t > (cur === 'reg' ? 7 : 5.2)) { const k = KEYS[(KEYS.indexOf(cur) + 1) % 5]; ms.set(k); auto = true; } }); say(MODE.ct[1]);
    v.draw = (g, w, h) => { g.imageSmoothingEnabled = true; const u = smooth(0, 1.15, t), x = u * w; if (u < 1 && old) { MODE[old][2](g, w, h, 9); g.save(); g.beginPath(); g.rect(0, 0, x, h); g.clip(); g.fillStyle = S.bg; g.fillRect(0, 0, w, h); MODE[cur][2](g, w, h, t); g.restore(); D.line(g, [[x, 0], [x, h]], '#fff', 2.5); } else MODE[cur][2](g, w, h, t); D.text(g, MODE[cur][0], 14, 20, { size: 16, weight: 650, color: '#fff', halo: 'rgb(0 0 0 / .8)' }); };
  });

  /* thumbnails in the chapter list, drawn when the browser has time */
  const hd = (p, hi) => { const n = 192, im = B.headImage(signal(p), n, 2); return B.toCanvas(im, n, n, 0, hi); }, TH = {
    ct: (g, w, h) => { const n = B.hu(W), b = get('ctl', () => B.toCanvas(n, W, H, -400, 900)); g.drawImage(b.c, 0, 0, w, h); },
    mri: (g, w, h) => g.drawImage(get('hd', () => hd({ tr: 4500, te: 95 }, 0.7)).c, 0, 20, 192, 144, 0, 0, w, h),
    us: (g, w, h) => { g.fillStyle = S.bg; g.fillRect(0, 0, w, h); g.drawImage(sono().c, 0, 0, w, h); },
    seg: (g, w, h) => MODE.seg[2](g, w, h),
    reg: (g, w, h) => MODE.reg[2](g, w, h, 1.9),
  };
  document.addEventListener('DOMContentLoaded', () => { const q = [...document.querySelectorAll('canvas[data-thumb]')], next = () => { const c = q.shift(); if (!c) return; c.width = 352; c.height = 264; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; TH[c.dataset.thumb](g, 352, 264); setTimeout(next, 0); }; setTimeout(next, 60); });

})();
