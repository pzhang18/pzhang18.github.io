/* Small synthetic training pictures, 40 × 40 pixels, for the networks that visitors train in the page. */
(function () {
  'use strict';
  const { TAU, rng, blur, clamp } = SI.m, { shape } = SI.body, N = 40;
  const mix = (r, a, b) => a + (b - a) * r();

  /* One picture with its expert mask.
     'organ': find the large organ; small round neighbours have the same brightness, so a threshold cannot do it.
     'lesion': find a tiny bright spot inside the organ; equally bright spots outside do not count. */
  function picture(r, task) {
    const im = new Float32Array(N * N), y = new Float32Array(N * N), a = mix(r, 8, 11), b = mix(r, 6, 8.5), R = r() * TAU, d = 0.9 * Math.hypot(a, b) * 0.72, cx = mix(r, d + 2, N - d - 2), cy = mix(r, d + 2, N - d - 2);
    const organ = shape(cx, cy, a, b, R, [[2, mix(r, 0, 0.08), r() * 6], [3, mix(r, 0.04, 0.12), r() * 6], [5, mix(r, 0, 0.05), r() * 6]]), gx = mix(r, -0.006, 0.006), gy = mix(r, -0.006, 0.006), lv = mix(r, 0.68, 0.82), spots = [];
    for (let t = 0; t < 40 && spots.length < (task === 'organ' ? 3 : 4); t++) { const q = task === 'organ' ? mix(r, 2.4, 4) : mix(r, 1.5, 2.3), x = mix(r, 4, N - 4), z = mix(r, 4, N - 4); if (organ(x, z) > 1 + (q + 2.5) / 8 && spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > s[2] + q + 2)) spots.push([x, z, q]); }
    const an = r() * TAU, rr = r() * 0.6, lx = cx + rr * a * Math.cos(an) * 0.75, ly = cy + rr * b * Math.sin(an) * 0.75, lr = mix(r, 1.6, 2.4);
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) {
      const X = k + 0.5, Y = j + 0.5, o = organ(X, Y) < 1; let v = 0.34;
      if (task === 'organ') { if (o) { v = lv; y[i] = 1; } for (const s of spots) if (Math.hypot(X - s[0], Y - s[1]) < s[2]) v = lv; }
      else { if (o) v = 0.58; for (const s of spots) if (Math.hypot(X - s[0], Y - s[1]) < s[2]) v = 0.92; if (Math.hypot(X - lx, Y - ly) < lr) { v = 0.92; y[i] = 1; } }
      im[i] = v + gx * (k - 20) + gy * (j - 20);
    }
    const o = blur(im, N, N, 0.6); for (let i = 0; i < o.length; i++) o[i] = (o[i] + 0.075 * r.gauss() - 0.5) * 3; return { x: o, y };
  }
  /* random flips and quarter turns, brightness and contrast: cheap augmentation */
  function augment(p, r) {
    const f = r() < 0.5, t = (r() * 4) | 0, c = mix(r, 0.8, 1.2), b = mix(r, -0.25, 0.25), x = new Float32Array(N * N), y = new Float32Array(N * N);
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { let u = f ? N - 1 - k : k, v = j; for (let q = 0; q < t; q++) [u, v] = [v, N - 1 - u]; const s = v * N + u; x[i] = p.x[s] * c + b + 0.08 * r.gauss(); y[i] = p.y[s]; } return { x, y };
  }
  /* a pair of slices of two different "patients": same parts, different shape and place */
  function slice(r) {
    const cx = 20 + mix(r, -2.5, 2.5), cy = 20 + mix(r, -2.5, 2.5), R = mix(r, -0.5, 0.5), body = shape(cx, cy, mix(r, 12, 16), mix(r, 9.5, 13), R, [[2, mix(r, 0, 0.08), r() * 6], [3, mix(r, 0, 0.1), r() * 6]]), c = Math.cos(R), s = Math.sin(R), ox = mix(r, -5.5, -3.5), oy = mix(r, -1.5, 1.5), px = mix(r, 4, 6.5), py = mix(r, -1.5, 1.5);
    const organ = shape(cx + c * ox - s * oy, cy + s * ox + c * oy, mix(r, 4, 6), mix(r, 4.5, 6.5), R + mix(r, -0.4, 0.4), [[3, mix(r, 0, 0.12), r() * 6]]), hole = shape(cx + c * px - s * py, cy + s * px + c * py, mix(r, 2.2, 3.4), mix(r, 2.2, 3.4), 0, []), o = new Float32Array(N * N), m = new Uint8Array(N * N);
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) { let v = 0; for (let q = 0; q < 4; q++) { const X = k + 0.25 + 0.5 * (q & 1), Y = j + 0.25 + 0.5 * (q >> 1); v += organ(X, Y) < 1 ? 1 : hole(X, Y) < 1 ? 0.12 : body(X, Y) < 1 ? 0.5 : 0; } o[i] = v / 4; m[i] = organ(k + 0.5, j + 0.5) < 1 ? 1 : 0; }
    return { im: blur(o, N, N, 0.7), organ: m };
  }
  const dice = (p, y, t = 0.5) => { let a = 0, b = 0, c = 0; for (let i = 0; i < y.length; i++) { const q = p[i] > t ? 1 : 0; a += q; b += y[i]; c += q * y[i]; } return a + b ? (2 * c) / (a + b) : 1; };
  SI.toys = { N, picture, augment, slice, dice, rng, clamp };
})();
