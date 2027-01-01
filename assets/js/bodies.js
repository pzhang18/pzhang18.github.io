/* The two synthetic patients used in every chapter: an abdomen and a head, defined by tissue, in millimetres.
   Shown as radiologists see them: from below, so the patient's right is on the left of the picture. y points to the back. */
(function () {
  'use strict';
  const { TAU, clamp, rng, smooth, noise2 } = SI.m, D = SI.d;

  /* hu: CT number · t1, t2 in ms at 1.5 tesla · pd: proton density · lab: colour group in label maps */
  const N = { AIR: 0, SKIN: 1, FAT: 2, MUSCLE: 3, LIVER: 4, LESION: 5, SPLEEN: 6, CORTEX: 7, MEDULLA: 8, BONE: 9, MARROW: 10, FLUID: 11, BLOOD: 12, CHYME: 13, GAS: 14, PANC: 15, WALL: 16, GM: 17, WM: 18, PLAQUE: 19 };
  const TIS = [
    { name: 'air', hu: -1000, t1: 1000, t2: 1, pd: 0 }, { name: 'skin', hu: 35, t1: 700, t2: 35, pd: 0.7 }, { name: 'fat', hu: -100, t1: 290, t2: 75, pd: 0.95 }, { name: 'muscle', hu: 55, t1: 1000, t2: 42, pd: 0.8 },
    { name: 'liver', hu: 60, t1: 590, t2: 46, pd: 0.8 }, { name: 'tumour', hu: 32, t1: 1050, t2: 95, pd: 0.85 }, { name: 'spleen', hu: 50, t1: 1050, t2: 82, pd: 0.85 }, { name: 'kidney, outer part', hu: 38, t1: 970, t2: 87, pd: 0.85 }, { name: 'kidney, inner part', hu: 30, t1: 1400, t2: 105, pd: 0.9 },
    { name: 'dense bone', hu: 850, t1: 1000, t2: 1, pd: 0.08 }, { name: 'bone marrow', hu: 190, t1: 550, t2: 50, pd: 0.7 }, { name: 'fluid', hu: 8, t1: 4300, t2: 2000, pd: 1 }, { name: 'blood', hu: 42, t1: 1440, t2: 190, pd: 0.85 }, { name: 'stomach contents', hu: 24, t1: 2200, t2: 240, pd: 0.9 }, { name: 'gas', hu: -930, t1: 1000, t2: 1, pd: 0 },
    { name: 'pancreas', hu: 42, t1: 620, t2: 50, pd: 0.8 }, { name: 'stomach or gut wall', hu: 45, t1: 900, t2: 48, pd: 0.8 }, { name: 'gray matter', hu: 38, t1: 950, t2: 100, pd: 0.82 }, { name: 'white matter', hu: 29, t1: 600, t2: 80, pd: 0.7 }, { name: 'lesion', hu: 24, t1: 1150, t2: 165, pd: 0.86 },
  ];

  /* an organic closed shape: ellipse with a few harmonics; value < 1 inside */
  const shape = (cx, cy, a, b, rot = 0, H = []) => {
    const c = Math.cos(rot), s = Math.sin(rot), m = Math.max(a, b) * 1.35, f = (x, y) => { const u = x - cx, v = y - cy; if (u > m || u < -m || v > m || v < -m) return 9; const p = (u * c + v * s) / a, q = (-u * s + v * c) / b; let r = 1; if (H.length) { const t = Math.atan2(q, p); for (const h of H) r += h[1] * Math.cos(h[0] * t + h[2]); } return Math.hypot(p, q) / r; };
    f.c = [cx, cy]; f.local = (x, y) => { const u = x - cx, v = y - cy; return [(u * c + v * s) / a, (-u * s + v * c) / b]; }; return f;
  };
  const seg = (x, y, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1); return [Math.hypot(x - x1 - t * dx, y - y1 - t * dy), t]; };

  /* ---------- abdomen ----------
     o.seed: a different patient for every number · o.noLesion · o.breath 0..1 · returns (x, y) → tissue */
  function abdomen(o = {}) {
    const r = rng((o.seed || 0) * 7919 + 3), v = o.seed ? 1 : 0, j = (s) => v * s * clamp(r.gauss(), -2, 2), A = 168 * (1 + j(0.05)), B = 114 * (1 + j(0.06)), fatS = 1 + j(0.3), tilt = j(0.05), ox = j(5), oy = j(4), ct = Math.cos(tilt), st = Math.sin(tilt);
    const J = (x, y, a, b, rot, H) => shape(x + j(4), y + j(3.5), a * (1 + j(0.07)), b * (1 + j(0.07)), rot + j(0.08), H.map((h) => [h[0], h[1] * (1 + j(0.4)), h[2] + j(0.4)]));
    const liver = J(-68, -14, 80, 67, -0.22, [[2, 0.05, 0.4], [3, 0.075, 2.4], [5, 0.022, 0.3]]), left = J(4, -56, 56, 25, 0.1, [[3, 0.08, 0.5]]), spleen = J(117, 16, 20, 43, 0.2, [[2, 0.07, 1.2], [3, 0.06, 0]]), stom = J(62, -40, 45, 27, -0.32, [[2, 0.07, 0.3], [3, 0.1, 1]]), gb = J(-38, 10, 12, 9, 0.7, [[2, 0.08, 0]]), panc = J(28, 6, 36, 8, -0.3, [[3, 0.1, 0.4], [7, 0.07, 0]]);
    const kid = [J(-76, 50, 30, 21, 0.55, [[2, 0.03, 0]]), J(78, 46, 30, 21, -0.55, [[2, 0.03, 0]])], psoas = [J(-38, 64, 13, 16, 0.2, []), J(38, 64, 13, 16, -0.2, [])], para = [J(-35, 92, 27, 17, 0.12, [[3, 0.05, 1]]), J(35, 92, 27, 17, -0.12, [[3, 0.05, 2]])], quad = [J(-60, 84, 24, 11, -0.3, []), J(60, 84, 24, 11, 0.3, [])], vert = J(0, 58, 23, 17.5, 0, [[3, 0.04, 1.6]]), aorta = J(10, 33, 10, 10, 0, []), ivc = J(-19, 36, 13, 9.5, 0.1, []);
    const gut = [[20, -18, 14], [44, 10, 13], [84, 4, 15], [-8, -16, 10]].map(([x, y, q]) => J(x, y, q, q * 0.85, 0.4, [[3, 0.07, x]])), big = o.seed ? 0.55 + r() * 0.8 : 1, lp = o.seed ? [-100 + r() * 66, -50 + r() * 62] : [-98, -16], les = o.noLesion || (o.seed && r() < 0.15 && !o.force) ? null : shape(lp[0], lp[1], 14 * big, 13 * big, 0, [[3, 0.1, r() * 6], [4, 0.05, 1]]);
    const ves = [[-40, 6, -72, -10, 3.4, 2.2], [-72, -10, -112, -6, 2.2, 1.2], [-72, -10, -88, -46, 2, 1.1], [-40, 6, -46, -36, 2.4, 1.3], [-19, 30, -60, 22, 3.2, 1.6], [-60, 22, -104, 26, 1.6, 1], [-46, -36, -14, -58, 1.5, 1]], ribs = [-2.72, -2.32, 2.62, 2.2, -0.42, -0.82, 0.52, 0.94];
    const nP = 2.35, bx = o.breath || 0;
    const f = (x0, y0) => {
      let x = (x0 - ox) * ct + (y0 - oy) * st, y = -(x0 - ox) * st + (y0 - oy) * ct;
      if (bx) { const front = smooth(70, -110, y); y = y + bx * 11 * front; x = x / (1 + bx * 0.02); y -= bx * 9 * smooth(46, 0, Math.hypot((x + 62) / 1.6, (y + 2) / 1.2)) * smooth(70, 30, y); } // belly rises, liver slides
      const e = (Math.abs(x / A) ** nP + Math.abs(y / B) ** nP) ** (1 / nP); if (e >= 1) return N.AIR;
      const R = Math.hypot(x, y), th = Math.atan2(y, x), dr = e > 0.02 ? R * (1 / e - 1) : 99; if (dr < 2.3) return N.SKIN;
      const side = Math.abs(Math.cos(th)), ft = 2.3 + fatS * (9 + 6 * side * side + (y > 0 ? 5 * (1 - side) : 0) + 1.5 * Math.sin(3 * th)), mt = 7 + 3.5 * side + 1.2 * Math.sin(5 * th);
      if (dr < ft) return N.FAT;
      if (y > 34 && Math.abs(x) < 46) {
        const q = Math.hypot(x / 9.5, (y - 84) / 8.5); if (q < 1) return q < 0.5 ? N.WM : N.FLUID;
        const w = vert(x, y); if (w < 1) return w > 0.86 ? N.BONE : N.MARROW; const X = Math.abs(x); if (Math.abs(X - 13) < 4.4 && y > 68 && y < 90) return Math.abs(X - 13) < 1.8 ? N.MARROW : N.BONE;
        if (X < 3.6 && y > 94 && y < 113) return X < 1.3 && y > 97 && y < 110 ? N.MARROW : N.BONE; if (seg(X, y, 13, 89, 0, 97)[0] < 3.3) return N.BONE; const t = seg(X, y, 15, 80, 37, 85)[0]; if (t < 3.4) return t < 1.3 ? N.MARROW : N.BONE;
      }
      if (aorta(x, y) < 1 || ivc(x, y) < 1) return N.BLOOD;
      if (dr < ft + mt) { for (const a of ribs) { let q = th - a; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; const u = (q * R) / 10, w = (dr - ft - mt * 0.5) / 4.3, p = Math.hypot(u, w); if (p < 1) return p > 0.66 ? N.BONE : N.MARROW; } return N.MUSCLE; }
      if (para[0](x, y) < 1 || para[1](x, y) < 1 || psoas[0](x, y) < 1 || psoas[1](x, y) < 1) return N.MUSCLE; if (quad[0](x, y) < 1 || quad[1](x, y) < 1) return N.MUSCLE;
      if (gb(x, y) < 1) return gb(x, y) > 0.84 ? N.WALL : N.FLUID;
      for (let k = 0; k < 2; k++) { const q = kid[k](x, y); if (q < 1) { const [u, w] = kid[k].local(x, y), m = Math.hypot((u - (k ? -0.42 : 0.42)) / 0.52, (w + 0.05) / 0.4); if (m < 1) return m < 0.5 && Math.abs(w) < 0.14 ? N.FLUID : N.FAT; const t = Math.atan2(w, u); return q > 0.34 && q < 0.74 && Math.cos(7 * t) > -0.1 ? N.MEDULLA : N.CORTEX; } }
      const l1 = liver(x, y), l2 = left(x, y); if (l1 < 1 || l2 < 1) { if (les && les(x, y) < 1) return N.LESION; for (const q of ves) { const [d, t] = seg(x, y, q[0], q[1], q[2], q[3]); if (d < q[4] + (q[5] - q[4]) * t) return N.BLOOD; } return N.LIVER; }
      const s = stom(x, y); if (s < 1) return s > 0.9 ? N.WALL : y < -50 + bx * 4 ? N.GAS : N.CHYME; if (spleen(x, y) < 1) return N.SPLEEN; if (panc(x, y) < 1) return N.PANC;
      for (const q of gut) { const g = q(x, y); if (g < 1) return g > 0.8 ? N.WALL : y < q.c[1] - 3 ? N.GAS : N.CHYME; }
      return N.FAT;
    };
    f.lesion = les ? { x: lp[0], y: lp[1], r: 13 * big } : null; f.big = (x0, y0) => { const x = (x0 - ox) * ct + (y0 - oy) * st, y = -(x0 - ox) * st + (y0 - oy) * ct; return aorta(x, y) < 1 || ivc(x, y) < 1; }; return f; // the two large vessels, without the branches in the liver
  }

  /* ---------- head, a slice at the level of the ventricles ---------- */
  function head(o = {}) {
    const plaques = o.noLesion ? [] : [[-23, -31, 4.6, 3.1, 0.6], [25, -26, 3.4, 2.4, -0.5], [30, 19, 4.4, 2.8, 0.7], [-29, 24, 2.6, 2.2, 0]].map((q) => shape(q[0], q[1], q[2], q[3], q[4], [[3, 0.12, q[0]]])), mir = (f) => (x, y) => f(Math.abs(x), y);
    const horn = mir(shape(8.5, -21, 4.6, 13, 0.32, [[2, 0.1, 0]])), occ = mir(shape(23, 32, 3.8, 12, -0.3, [[3, 0.12, 0]])), atr = mir(shape(19, 20, 4.6, 7, -0.5, [])), third = shape(0, 5, 1.9, 9, 0, []), cau = mir(shape(14.5, -18, 4.6, 9, 0.35, [])), thal = mir(shape(11.5, 7, 8.6, 11.5, -0.3, [])), lent = mir(shape(26.5, -4, 6, 14.5, 0.22, [[3, 0.1, 0.5]]));
    return (x, y) => {
      const w = 72.5 + 2.5 * Math.tanh(y / 25), e = Math.hypot(x / (w + 0.05 * y), (y - 1) / 92) / (1 + 0.012 * Math.cos(4 * Math.atan2(y, x))); if (e >= 1) return N.AIR; const R = Math.hypot(x, y - 1), dr = e > 0.02 ? R * (1 / e - 1) : 99, th = Math.atan2(y - 1, x);
      if (dr < 2) return N.SKIN; if (dr < 5.5 + 0.9 * Math.sin(2 * th)) return N.FAT; if (dr < 7.6) return N.BONE; if (dr < 10.4 + 0.7 * Math.sin(5 * th)) return N.MARROW; if (dr < 12.4) return N.BONE;
      const d = dr - 14.2 - 0.8 * noise2(th * 9, 3.1); if (d < 0) return N.FLUID;
      /* folds: thin valleys of fluid running inwards, each lined by 3 mm of gray matter */
      const mid = Math.abs(x), gap = 0.9 + 1.5 * smooth(40, 80, Math.abs(y)); const fis = smooth(33, 40, y < 0 ? -y : y - 5); if (mid < gap * fis) return N.FLUID; if (third(x, y) < 1) return N.FLUID;
      for (const q of [horn, occ, atr]) { const p = q(x, y); if (p < 1 && mid > 1) return N.FLUID; } for (const q of plaques) if (q(x, y) < 1) return N.PLAQUE;
      if (thal(x, y) < 1 || cau(x, y) < 1 || lent(x, y) < 1) return N.GM;
      const wob = 0.5 * noise2(x / 13 + 7, y / 13), f = noise2(th * 7.5 + wob, 11.3 + d * 0.012), far = 15 + 8 * noise2(th * 4 + 3, 5.7), vw = (1 - d / far) * 0.085 * (1 + 0.35 * noise2(x / 6, y / 6 + 9)), af = Math.abs(f), k = 62 / Math.max(28, R);
      const [sd, ts] = seg(mid, y, 60, -14, 37, 4), sy = 1.3 * (1.1 - ts * 0.7); if (sd < sy) return N.FLUID;
      if (d < far && af < vw * k) return N.FLUID; const rib = 0.3 * k * clamp(1.25 - d / (far + 9), 0, 1); if (d < 2.8 + 0.9 * wob || (d < far + 5 && af < vw * k + rib) || sd < sy + 3.2 || (mid < (gap + 3) * smooth(30, 37, y < 0 ? -y : y - 5))) return N.GM;
      return N.WM;
    };
  }

  /* rasterise: val(tissue, x, y) → number; ss² samples per pixel; the field of view is w·mm wide, centred on (cx, cy) */
  function raster(f, w, h, mm, val, ss = 2, cx = 0, cy = 0) {
    const o = new Float32Array(w * h), T = typeof val === 'function' ? val : (t) => val[t], k = 1 / (ss * ss);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) { const X = (x + (a + 0.5) / ss - w / 2) * mm + cx, Y = (y + (b + 0.5) / ss - h / 2) * mm + cy; s += T(f(X, Y), X, Y); } o[y * w + x] = s * k; } return o;
  }
  const labels = (f, w, h, mm, cx = 0, cy = 0) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = f((x + 0.5 - w / 2) * mm + cx, (y + 0.5 - h / 2) * mm + cy); return o; };
  /* gentle tissue texture, the same on every visit */
  const grain = (t, x, y) => (t === N.AIR || t === N.GAS ? 0 : noise2(x / 5, y / 5) * 5 + noise2(x / 17 + 40, y / 17) * 5);

  const cache = {}, once = (k, fn) => (cache[k] = cache[k] || fn());
  /* spin-echo signal; ti > 0 adds an inversion pulse first */
  const signal = (t, { tr, te, ti = 0 }) => { const q = TIS[t]; if (!q.pd) return 0; const z = ti ? 1 - 2 * Math.exp(-ti / q.t1) + Math.exp(-tr / q.t1) : 1 - Math.exp(-tr / q.t1); return q.pd * Math.abs(z) * Math.exp(-te / q.t2); };

  /* colour groups for label maps, shared by every chapter: [name, rgb] */
  const GROUP = [null, ['Liver', [47, 130, 214]], ['Tumour', [240, 88, 74]], ['Kidneys', [0, 168, 136]], ['Spleen', [150, 112, 214]], ['Spine and ribs', [226, 200, 120]], ['Aorta and vena cava', [231, 118, 40]], ['Stomach', [118, 158, 70]]];
  const G = new Uint8Array(20); G[N.LIVER] = 1; G[N.LESION] = 2; G[N.CORTEX] = G[N.MEDULLA] = 3; G[N.SPLEEN] = 4; G[N.BONE] = G[N.MARROW] = 5; G[N.BLOOD] = 6; G[N.CHYME] = G[N.GAS] = 7;
  /* liver vessels count as liver; spinal canal and bowel stay background */
  const groups = (f, w, h, mm) => { const o = labels(f, w, h, mm); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const X = (x + 0.5 - w / 2) * mm, Y = (y + 0.5 - h / 2) * mm; let g = G[o[i]]; if (g === 6 && !f.big(X, Y)) g = 1; if (g === 7 && !(X > 14 && Y < -12)) g = 0; if (g === 7 && Math.hypot(X - 20, Y + 18) < 16) g = 0; o[i] = g; } return o; };

  /* draw a w×h array of 0..1 (or a colour function) into an offscreen canvas */
  function toCanvas(a, w, h, lo = 0, hi = 1, buf) { const b = buf || D.buffer(w, h), px = b.img.data, k = 255 / (hi - lo); for (let i = 0, q = 0; i < w * h; i++, q += 4) { const v = (a[i] - lo) * k; px[q] = px[q + 1] = px[q + 2] = v; px[q + 3] = 255; } b.flush(); return b; }
  function tint(a, lab, w, h, lo, hi, alpha = 0.5, buf, pal) { const b = toCanvas(a, w, h, lo, hi, buf), px = b.img.data; for (let i = 0, q = 0; i < w * h; i++, q += 4) { const g = lab[i]; if (!g) continue; const c = pal ? pal[g] : GROUP[g][1]; for (let e = 0; e < 3; e++) px[q + e] = clamp(px[q + e], 0, 255) * (1 - alpha) + c[e] * alpha; } b.flush(); return b; }

  SI.body = {
    N, TIS, abdomen, head, raster, labels, groups, GROUP, grain, signal, toCanvas, tint, shape,
    /* ready-made pictures, computed once per page. Abdomen: 360 × 270 mm. Head: 192 × 192 mm */
    get ab() { return once('ab', () => abdomen()); },
    get hd() { return once('hd', () => head()); },
    hu: (w = 288) => once('hu' + w, () => { const h = (w * 3) / 4, mm = 360 / w, a = raster(SI.body.ab, w, h, mm, TIS.map((t) => t.hu)); return a.map((v, i) => (v < -900 ? v : v + grain(1, ((i % w) - w / 2) * mm, (((i / w) | 0) - h / 2) * mm))); }),
    headLabels: (w = 192, ss = 2) => once('hl' + w + ss, () => labels(SI.body.hd, w * ss, w * ss, 192 / w / ss)),
    /* head image for any contrast: fast, because tissues are looked up once and only the 20 grays change */
    headImage(val, w = 192, ss = 2, out) { const L = SI.body.headLabels(w, ss), o = out || new Float32Array(w * w), W = w * ss, k = 1 / (ss * ss); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) s += val[L[(y * ss + b) * W + x * ss + a]]; o[y * w + x] = s * k; } return o; },
  };
})();
