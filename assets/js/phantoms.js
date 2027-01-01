/* The B-mode ultrasound simulator and a virtual upper arm to scan with it. */
(function () {
  'use strict';
  const { clamp, rng, TAU, lerp } = SI.m, D = SI.d;

  /* z: acoustic impedance (MRayl) · echo: backscatter level (dB) · att: dB/cm/MHz, one way */
  const T = {
    AIR: 0, GEL: 1, SKIN: 2, FAT: 3, MUSCLE: 4, FASCIA: 5, BLOOD: 6, BONE: 7, NERVE: 8, CYST: 9, TISSUE: 10, WIRE: 11, MASS: 12, SEPT: 13, LIVER: 14, KIDNEY: 15, MEDULLA: 16, SPLEEN: 17, TUMOUR: 18, MESENT: 19,
  };
  const MATS = [
    { name: 'air', z: 0.0004, echo: -90, att: 60 },
    { name: 'gel', z: 1.5, echo: -90, att: 0.02 },
    { name: 'skin', z: 1.62, echo: -10, att: 0.8 },
    { name: 'fat', z: 1.38, echo: -25, att: 0.5 },
    { name: 'muscle', z: 1.7, echo: -30, att: 0.6 },
    { name: 'fascia', z: 1.85, echo: -13, att: 0.8 },
    { name: 'blood', z: 1.61, echo: -62, att: 0.15 },
    { name: 'bone', z: 7.8, echo: -14, att: 16 },
    { name: 'nerve', z: 1.7, echo: -14, att: 0.6 },
    { name: 'cyst', z: 1.52, echo: -90, att: 0.02 },
    { name: 'tissue', z: 1.63, echo: -24, att: 0.5 },
    { name: 'wire', z: 1.63, echo: 14, att: 0.5 },
    { name: 'mass', z: 1.66, echo: -34, att: 0.7 },
    { name: 'septum', z: 1.72, echo: -17, att: 0.6 },
    { name: 'liver', z: 1.65, echo: -25, att: 0.5 },
    { name: 'kidney', z: 1.63, echo: -31, att: 0.5 },
    { name: 'kidney, inner part', z: 1.62, echo: -39, att: 0.4 },
    { name: 'spleen', z: 1.655, echo: -23, att: 0.5 },
    { name: 'tumour', z: 1.67, echo: -35, att: 0.6 },
    { name: 'belly fat', z: 1.5, echo: -18, att: 0.5 },
  ];

  /* ---------- B-mode simulator ----------
     scatterers (fixed to the tissue) → attenuation → blur by the pulse and beam → |·| → TGC → log → gray */
  const N = 512, noise = new Float32Array(N * N * 2); { const r = rng(7); for (let i = 0; i < noise.length; i++) noise[i] = r.gauss() * 0.7071; }
  const dirs = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU), Math.sin((i / 12) * TAU)]);
  class BMode {
    constructor(nl = 128, ns = 220) { this.nl = nl; this.ns = ns; const n = nl * ns; this.re = new Float32Array(n); this.im = new Float32Array(n); this.t1 = new Float32Array(n); this.t2 = new Float32Array(n); this.db = new Float32Array(n); this.buf = D.buffer(nl, ns); this.cnt = 0; }
    /* p: {x,y} centre of the probe face · ang: direction the beam travels · width, depth in mm · f in MHz */
    run(p) {
      const { nl, ns, re, im } = this, { mat, width, depth, f, fan } = p, ux = Math.cos(p.ang), uy = Math.sin(p.ang), lx = uy, ly = -ux, Rc = p.Rc || 0, ds = depth / ns, dl = width / (nl - 1), dcm = ds / 10;
      const lam = 1.54 / f, sl = p.scat || 8;
      for (let l = 0; l < nl; l++) {
        const q0 = l / (nl - 1) - 0.5, o = q0 * width, cf = fan ? Math.cos(q0 * fan) : 1, sf = fan ? Math.sin(q0 * fan) : 0, ax = ux * cf + lx * sf, ay = uy * cf + ly * sf; // fan: lines spread out from a point Rc behind the probe face
        let x = fan ? p.x + (ax - ux) * Rc : p.x + lx * o, y = fan ? p.y + (ay - uy) * Rc : p.y + ly * o, att = 0, m0 = p.first == null ? T.GEL : p.first;
        for (let s = 0; s < ns; s++) {
          x += ax * ds; y += ay * ds; const m = mat(x, y), M = MATS[m], k = s * nl + l;
          att += 2 * f * M.att * dcm; let a = Math.exp((M.echo - att) * 0.115129);
          const ni = ((((y * sl) | 0) & 511) * N + (((x * sl) | 0) & 511)) * 2; let r = a * noise[ni], q = a * noise[ni + 1];
          if (m !== m0) { // specular echo: strongest when the beam meets the surface head-on
            const z0 = MATS[m0].z, R = Math.abs((M.z - z0) / (M.z + z0)); m0 = m; if (R < 0.012) { re[k] = r; im[k] = q; continue; } // too faint to matter: skip the costly normal
            let nx = 0, ny = 0; for (const d of dirs) if (mat(x + d[0] * 0.9, y + d[1] * 0.9) === m) { nx += d[0]; ny += d[1]; }
            const L = Math.hypot(nx, ny) || 1, c = Math.abs((nx * ax + ny * ay) / L), g = R * (0.12 + 0.88 * c ** 10) * 2.4 * Math.exp((-att) * 0.115129);
            r += g; if (R > 0.02) att += -20 * Math.log10(1 - R * R + 1e-9);
          }
          re[k] = r; im[k] = q;
        }
      }
      /* lateral blur widens away from the focus; axial blur is half a pulse */
      const F = p.fnum || 2.2, sa = Math.max(0.45, (1.6 * lam) / 2 / 2.355 / ds), foc = p.focus || depth * 0.5, spread = (z) => (lam * F * (1 + 0.9 * Math.abs(z - foc) / foc)) / 2.355 / (fan ? (fan / (nl - 1)) * (Rc + z) : dl);
      this.lat(re, this.t1, spread, ds); this.lat(im, this.t2, spread, ds);
      this.axl(this.t1, re, sa); this.axl(this.t2, im, sa);
      const nf = Math.exp((p.floor == null ? -86 : p.floor) * 0.115129), tg = p.tgc == null ? 1 : p.tgc, gain = p.gain || 0, dr = p.dr || 58, px = this.buf.img.data; let no = p.frozen ? 0 : (Math.random() * N * N) | 0;
      for (let s = 0; s < ns; s++) {
        const lift = tg * 2 * f * 0.55 * (s + 1) * dcm + gain;
        for (let l = 0; l < nl; l++) {
          const k = s * nl + l; no = (no + 1) % (N * N); const a = re[k] + nf * noise[no * 2], b = im[k] + nf * noise[no * 2 + 1];
          const v = 4.3429 * Math.log(a * a + b * b + 1e-14) + lift; this.db[k] = v; const q = clamp(((v + dr) / dr) * 255, 0, 255), j = k * 4; px[j] = q; px[j + 1] = q; px[j + 2] = q; px[j + 3] = 255;
        }
      }
      this.buf.flush(); return this;
    }
    lat(src, dst, sig, ds) { const { nl, ns } = this; for (let s = 0; s < ns; s++) { const g = clamp(sig(s * ds), 0.35, 5), r = Math.ceil(g * 2.4), k = []; let n = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-(i * i) / (2 * g * g))); n += k[i + r]; } n = Math.sqrt(n); const o = s * nl; for (let l = 0; l < nl; l++) { let v = 0; for (let i = -r; i <= r; i++) { const q = l + i; if (q >= 0 && q < nl) v += k[i + r] * src[o + q]; } dst[o + l] = v / n; } } }
    axl(src, dst, g) { const { nl, ns } = this, r = Math.ceil(g * 2.4), k = []; let n = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-(i * i) / (2 * g * g))); n += k[i + r]; } n = Math.sqrt(n); for (let s = 0; s < ns; s++) for (let l = 0; l < nl; l++) { let v = 0; for (let i = -r; i <= r; i++) { const q = s + i; if (q >= 0 && q < ns) v += k[i + r] * src[q * nl + l]; } dst[s * nl + l] = v / n; } }
  }

  /* ---------- virtual upper arm, cross-section, millimetres, y down ---------- */
  const fatT = (a) => 5 + 1.6 * Math.sin(a * 2 + 0.6);
  const Arm = {
    R: (a) => 44 + 2.2 * Math.cos(2 * a) + 1.1 * Math.sin(3 * a),
    artery: { x: -14.8, y: -18.9, r: 2.9 }, vein: { x: -21.6, y: -13.6, r: 3.5 }, nerve: { x: -9.6, y: -24.6, r: 2 }, bone: { x: 2, y: 7, r: 11 }, biceps: { x: 9, y: -21, a: 20, b: 13.5 }, triceps: { x: 1, y: 27, a: 28, b: 11 },
    /* pulse: 0..1 heartbeat · squash: 0..1 how far the vein is flattened · n: direction of the push */
    state: { pulse: 0, squash: 0, ang: Math.PI / 2 },
    mat(x, y) {
      const r2 = x * x + y * y; if (r2 > 2304) return T.GEL;
      if (r2 > 961) { const r = Math.sqrt(r2), a = Math.atan2(y, x), R = Arm.R(a); if (r > R) return T.GEL; if (r > R - 1.7) return T.SKIN; const ft = fatT(a); if (r > R - 1.7 - ft) return T.FAT; if (r > R - 2.3 - ft) return T.FASCIA; } // deeper than 31 mm from the surface circle there is only muscle and what is in it
      const S = Arm.state; let u = x - Arm.artery.x, v = y - Arm.artery.y; const ra = Arm.artery.r * (1 + 0.09 * S.pulse), da = u * u + v * v; if (da < ra * ra) return T.BLOOD; if (da < (ra + 0.6) ** 2) return T.FASCIA;
      u = x - Arm.vein.x; v = y - Arm.vein.y; if (u * u + v * v < 25) { const ca = Math.cos(S.ang), sa = Math.sin(S.ang), along = u * ca + v * sa, across = -u * sa + v * ca, k = 1 - 0.93 * S.squash, rr = Arm.vein.r; if ((along / (rr * k)) ** 2 + (across / (rr * (1 + 0.35 * S.squash))) ** 2 < 1) return T.BLOOD; }
      u = x - Arm.nerve.x; v = y - Arm.nerve.y; if (u * u + v * v < 4) return T.NERVE;
      u = x - Arm.bone.x; v = y - Arm.bone.y; if (u * u + v * v < 121) return T.BONE;
      u = (x - 9) / 20; v = (y + 21) / 13.5; let e = u * u + v * v; if (Math.abs(e - 1) < 0.045) return T.FASCIA; u = (x - 1) / 28; v = (y - 27) / 11; e = u * u + v * v; if (Math.abs(e - 1) < 0.05) return T.FASCIA;
      const cx = Math.floor((x + 60) / 3.6), cy = Math.floor((y + 60) / 2.6), h = noise[((cy * 37 + cx * 101) & 0x3fff) * 2], h2 = noise[((cy * 37 + cx * 101) & 0x3fff) * 2 + 1]; // "starry night": short bright septa scattered through muscle
      if (h > 0.1) { const du = (x + 60) / 3.6 - cx - 0.5 - h2 * 0.15, dv = (y + 60) / 2.6 - cy - 0.5 + h2 * 0.2; if (Math.abs(dv + du * h2 * 0.5) < 0.085 && Math.abs(du) < 0.14 + 0.24 * Math.min(1, h)) return T.SEPT; }
      return T.MUSCLE;
    },
    /* outward surface normal angle at polar angle a */
    surf(a) { const R = Arm.R(a), h = 1e-3, dR = (Arm.R(a + h) - Arm.R(a - h)) / (2 * h); const tx = dR * Math.cos(a) - R * Math.sin(a), ty = dR * Math.sin(a) + R * Math.cos(a); return { x: R * Math.cos(a), y: R * Math.sin(a), n: Math.atan2(-tx, ty) }; },
    outline(g, k, cx, cy, off = 0) { g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU, r = Arm.R(a) - (off === 'fat' ? 1.7 + fatT(a) : off); g.lineTo(cx + r * Math.cos(a) * k, cy + r * Math.sin(a) * k); } g.closePath(); },
    /* illustrated anatomy (what the probe cannot see directly) */
    paint(g, k, cx, cy, o = {}) {
      const E = (x, y, a, b, col, st) => { g.beginPath(); g.ellipse(cx + x * k, cy + y * k, a * k, b * k, 0, 0, TAU); if (col) { g.fillStyle = col; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = Math.max(1, 0.6 * k); g.stroke(); } };
      Arm.outline(g, k, cx, cy); g.fillStyle = '#c98d6b'; g.fill(); if (o.closed) return;
      Arm.outline(g, k, cx, cy, 1.7); g.fillStyle = '#e8c98a'; g.fill(); Arm.outline(g, k, cx, cy, 'fat'); g.fillStyle = '#8f3f3d'; g.fill();
      E(9, -21, 20, 13.5, '#a04a46', '#d9a59a'); E(1, 27, 28, 11, '#a04a46', '#d9a59a'); E(2, 7, 11, 11, '#efe6d2', '#fff8e8'); E(2, 7, 6, 6, '#d6b47c');
      const S = Arm.state, V = Arm.vein, A = Arm.artery; E(-9.6, -24.6, 2, 2, '#e9d27a'); g.beginPath(); g.ellipse(cx + V.x * k, cy + V.y * k, V.r * k * (1 - 0.93 * S.squash), V.r * k * (1 + 0.35 * S.squash), S.ang, 0, TAU); g.fillStyle = '#3f6fc0'; g.fill();
      E(A.x, A.y, A.r * (1 + 0.09 * S.pulse), A.r * (1 + 0.09 * S.pulse), '#e0383a', '#ffb3a8');
      if (o.labels) { const L = (s, x, y, tx, ty, al) => { D.line(g, [[cx + x * k, cy + y * k], [cx + tx * k, cy + ty * k]], '#fff', 1); D.text(g, s, cx + tx * k + (al === 'right' ? -4 : 4), cy + ty * k, { size: 13, color: '#fff', align: al || 'left', halo: 'rgb(10 18 26 / .75)' }); };
        D.text(g, 'biceps', cx + 13 * k, cy - 20 * k, { size: 13, color: '#fff', align: 'center' }); D.text(g, 'triceps', cx + 1 * k, cy + 28 * k, { size: 13, color: '#fff', align: 'center' }); D.text(g, 'bone', cx + 2 * k, cy + 7 * k, { size: 13, color: '#14222f', align: 'center', weight: 650 }); L('artery', A.x, A.y, -8, -9, 'left'); L('vein', V.x, V.y, -24, 0, 'left'); }
    },
    heartbeat: (t) => { const p = (t * 1.1) % 1; return Math.exp(-(((p - 0.15) / 0.09) ** 2)) + 0.35 * Math.exp(-(((p - 0.45) / 0.1) ** 2)); },
  };

  /* turn a fan of beams into a picture: w×h pixels, mm per pixel, probe face centred at the top */
  function sector(B, p, w, h, mm, out) {
    const b = out || D.buffer(w, h), px = b.img.data, src = B.buf.img.data, { nl, ns } = B, Rc = p.Rc || 0, ds = p.depth / ns;
    for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) {
      const u = (x + 0.5 - w / 2) * mm, v = (y + 0.5) * mm; let l, s; if (p.fan) { const sag = Rc * (1 - Math.cos(p.fan / 2)), V = v + Rc - sag, r = Math.hypot(u, V); l = (Math.atan2(u, V) / p.fan + 0.5) * (nl - 1); s = (r - Rc) / ds; } else { l = (u / p.width + 0.5) * (nl - 1); s = v / ds; }
      if (l < 0 || s < 0 || l >= nl - 1 || s >= ns - 1) { px[j + 3] = 0; continue; } const a = l | 0, c = s | 0, f = l - a, q = s - c, k = (c * nl + a) * 4, g = (src[k] * (1 - f) + src[k + 4] * f) * (1 - q) + (src[k + nl * 4] * (1 - f) + src[k + nl * 4 + 4] * f) * q; px[j] = px[j + 1] = px[j + 2] = g; px[j + 3] = 255;
    } b.flush(); return b;
  }
  /* the abdomen of bodies.js as an ultrasound target, from a lookup table */
  let tab = null; const AW = 480, AH = 360, AM = 0.75;
  function abdomenMat() {
    if (!tab) { const N = SI.body.N, L = SI.body.labels(SI.body.ab, AW, AH, AM), M = new Uint8Array(20).fill(T.TISSUE); Object.entries({ AIR: 'GEL', SKIN: 'SKIN', FAT: 'MESENT', MUSCLE: 'MUSCLE', LIVER: 'LIVER', LESION: 'TUMOUR', SPLEEN: 'SPLEEN', CORTEX: 'KIDNEY', MEDULLA: 'MEDULLA', BONE: 'BONE', MARROW: 'BONE', FLUID: 'CYST', BLOOD: 'BLOOD', CHYME: 'CYST', GAS: 'AIR', PANC: 'TISSUE', WALL: 'FASCIA', WM: 'TISSUE' }).forEach(([a, b]) => (M[N[a]] = T[b])); tab = L.map((q) => M[q]); }
    return (x, y) => { const i = Math.round(x / AM + AW / 2 - 0.5), j = Math.round(y / AM + AH / 2 - 0.5); return i < 0 || j < 0 || i >= AW || j >= AH ? T.GEL : tab[j * AW + i]; };
  }
  SI.us = { T, MATS, BMode, noise, N, sector, abdomenMat }; SI.arm = Arm;
})();
