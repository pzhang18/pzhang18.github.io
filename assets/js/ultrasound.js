/* Chapter 1 demos: sound, echoes, beams, images, flow, 3-D sweeps. */
(function () {
  'use strict';
  const { TAU, clamp, lerp, map, rng, rad, deg, smooth } = EMM.m, D = EMM.d, S = EMM.scope, { T, BMode } = EMM.us, Arm = EMM.arm;

  /* ---- 1. particles in a longitudinal wave ---- */
  EMM.demo('wave', (d) => {
    const v = d.view({ scope: true, ratio: 3, minH: 230, maxH: 320, label: 'Particles of tissue bunching and spreading as a sound wave passes' });
    const C = { air: 343, fat: 1450, tissue: 1540, muscle: 1580, bone: 3500 }, WMM = 3; let ph = 0, pts = [];
    const f = d.slider('Frequency', { min: 1, max: 15, step: 0.5, value: 2, unit: 'MHz' }, upd), m = d.select('Travelling through', [['air', 'Air (343 m/s)'], ['fat', 'Fat (1,450 m/s)'], ['tissue', 'Soft tissue (1,540 m/s)'], ['muscle', 'Muscle (1,580 m/s)'], ['bone', 'Bone (about 3,500 m/s)']], 'tissue', upd);
    const [rl, rp, rs] = d.read('Wavelength', 'One cycle lasts', 'Finest detail, roughly');
    const lam = () => C[m.v] / f.v / 1000; // mm
    function upd() { const L = lam(); rl.set(L.toFixed(3) + ' mm'); rp.set((1000 / f.v).toFixed(0) + ' ns'); rs.set(L.toFixed(2) + ' mm'); if (L < 0.2 && m.v !== 'air') d.done('fine'); }
    v.onfit = (w, h) => { const r = rng(3); pts = Array.from({ length: Math.round((w * h) / 75) }, () => [r() * w, r() * (h - 58) + 10]); };
    v.draw = (g, w, h) => {
      const L = (lam() / WMM) * w, k = TAU / L, A = Math.min(L * 0.13, 16), hh = h - 40; g.fillStyle = '#7fb4e6';
      for (const p of pts) { const x = p[0] + 14 + A * Math.sin(k * p[0] - ph); g.fillRect(x, p[1], 2, 2); }
      const x0 = w * 0.42, xx = x0 + 14 + A * Math.sin(k * x0 - ph); D.dot(g, xx, hh * 0.5, 6, S.orange, S.bg); D.text(g, w < 480 ? 'only wobbles' : 'this bit of tissue only wobbles', xx + 13, hh * 0.5, { size: 14, color: S.ink, halo: S.bg });
      g.fillStyle = '#dfe8ee'; g.fillRect(0, 6, 10 + A * Math.sin(-ph), hh - 12);
      const y = h - 24, bx = w * 0.42; if (L < w * 0.56) { D.line(g, [[bx, y - 5], [bx, y + 5]], S.ink); D.line(g, [[bx + L, y - 5], [bx + L, y + 5]], S.ink); D.line(g, [[bx, y], [bx + L, y]], S.ink); D.text(g, 'one wavelength', bx + L + 10, y, { size: 14, color: S.ink }); } else D.text(g, 'the wavelength is wider than this 3 mm view', bx, y, { size: 14, color: S.ink });
      D.text(g, 'probe', 4, y, { size: 13, color: S.muted });
    };
    d.loop((dt) => { ph += dt * 5; }); upd();
  });

  /* ---- 2. pulse–echo through a stack of layers ---- */
  EMM.demo('echo', (d) => {
    const v = d.view({ scope: true, ratio: 2.05, minH: 330, maxH: 430, label: 'A pulse travelling through tissue layers with an echo trace below' });
    const M = { gel: ['Gel', 1.5, 1500, '#2f6f8f'], fat: ['Fat', 1.38, 1450, '#b99a55'], muscle: ['Muscle', 1.7, 1580, '#8f3f3d'], blood: ['Blood', 1.61, 1570, '#a3262b'], liver: ['Liver', 1.65, 1560, '#7b4a33'], bone: ['Bone', 7.8, 3500, '#d9cfb8'], air: ['Air', 0.0004, 343, '#33414d'] };
    const lay = ['fat', 'muscle', 'bone'], th = [9, 15, 14], opts = Object.entries(M).map(([k, q]) => [k, q[0]]);
    lay.forEach((k, i) => d.select(['First', 'Second', 'Third'][i] + ' layer', opts, k, (x) => { lay[i] = x; calc(); }));
    const rs = d.read('Energy bounced at wall 1', 'Energy bounced at wall 2'), say = d.say(); let ev = [], tt = 0, Tmax = 1;
    function calc() {
      let z = 0, t = 0, a = 1; ev = [];
      for (let i = 0; i < 2; i++) { const A = M[lay[i]], B = M[lay[i + 1]]; z += th[i]; t += (2 * th[i]) / A[2]; const R = (B[1] - A[1]) / (B[1] + A[1]); ev.push({ z, t, R, amp: a * R }); a *= 1 - R * R; rs[i].set((R * R * 100 < 0.1 && R ? '< 0.1' : (R * R * 100).toFixed(1)) + ' %'); }
      Tmax = ev[1].t + 0.012; tt = 0; const [e1, e2] = ev, p = (M[lay[0]][0]), blocked = Math.abs(e1.R) > 0.99;
      if (blocked) { say('<strong>A wall of air.</strong> Practically nothing gets through, so everything behind it is invisible. This is why sonographers use gel, and why lungs are hard to scan.'); d.done('wall'); }
      else if (e1.R === 0) { say(`<strong>No wall at all.</strong> ${p} against ${p.toLowerCase()} has the same impedance on both sides, so there is no echo.`); d.done('ghost'); }
      else say(`Wall 1 returns ${(e1.R * e1.R * 100).toFixed(1)} % of the energy and passes on the rest. ${Math.abs(e2.R) > 0.5 ? 'Wall 2 is a strong reflector, so very little carries on past it.' : 'The scanner lives on these small returns.'}`);
    }
    v.draw = (g, w, h) => {
      const x0 = 26, tot = th[0] + th[1] + th[2], k = (w - x0 - 8) / tot, top = 34, hh = h * 0.42; let x = x0;
      lay.forEach((q, i) => { g.fillStyle = M[q][3]; g.globalAlpha = 0.85; g.fillRect(x, top, th[i] * k, hh); g.globalAlpha = 1; D.text(g, M[q][0], x + (th[i] * k) / 2, top - 14, { align: 'center', color: S.ink, size: 14, weight: 650 }); x += th[i] * k; });
      g.fillStyle = '#dfe8ee'; g.beginPath(); g.roundRect(2, top, 22, hh, 4); g.fill();
      const packet = (px, amp, y, col) => { const n = 26, a = Math.max(3, Math.min(1, Math.abs(amp) ** 0.45) * hh * 0.2), pts = []; if (Math.abs(amp) < 1e-5) return; for (let i = -n; i <= n; i++) { const xx = px + i; if (xx < x0 || xx > w - 8) continue; pts.push([xx, y - a * Math.exp(-((i / 11) ** 2)) * Math.cos(i * 0.62)]); } if (pts.length > 1) D.line(g, pts, col, 2.5); };
      /* outgoing */ let t = tt, zpos = 0, amp = 1; for (let i = 0; i < 3; i++) { const dur = th[i] / M[lay[i]][2]; if (t < dur || i === 2) { zpos += Math.min(t * M[lay[i]][2], th[i] + 9); break; } t -= dur; zpos += th[i]; if (i < 2) amp *= 1 - Math.abs(ev[i].R); }
      packet(x0 + zpos * k, amp, top + hh * 0.3, '#ffffff');
      for (let i = 0; i < 2; i++) { let te = tt - ev[i].t / 2; if (te < 0) continue; let z = ev[i].z; for (let j = i; j >= 0 && te > 0; j--) { const c = M[lay[j]][2], u = Math.min(te * c, th[j]); z -= u; te -= u / c; } if (z > 0.05) packet(x0 + z * k, ev[i].amp, top + hh * 0.72, i ? '#ffd28a' : '#ff9a66'); }
      D.text(g, 'going out', w - 14, top + hh * 0.3 - 22, { align: 'right', size: 13, color: '#fff', halo: 'rgb(0 0 0 / .5)' }); D.text(g, 'coming back', w - 14, top + hh * 0.72 - 22, { align: 'right', size: 13, color: '#fff', halo: 'rgb(0 0 0 / .5)' });
      /* A-line: the scanner turns time into depth with one assumed speed */
      const py = top + hh + 44, ph = h - py - 40, base = py + ph, pts = [], amax = tt * 1540 / 2; for (let px = 0; px <= w - x0 - 8; px += 1.5) { const z = px / k; if (z > amax) break; let e = 0.012; for (const q of ev) { const zd = (q.t * 1540) / 2; const a = Math.max(0, (20 * Math.log10(Math.abs(q.amp) + 1e-6) + 60) / 60); e = Math.max(e, a * Math.exp(-(((z - zd) / 0.55) ** 2))); } pts.push([x0 + px, base - e * ph]); }
      g.fillStyle = S.line; g.fillRect(x0, base, w - x0 - 8, 1); if (pts.length > 1) D.line(g, pts, S.blue, 2.5); D.text(g, w < 480 ? 'What the probe hears (decibels)' : 'What the probe hears (louder is taller, on a decibel scale)', x0, py - 14, { size: 13, color: S.muted });
      ev.forEach((q, i) => { const zd = (q.t * 1540) / 2; if (amax > zd + 1 && Math.abs(q.amp) > 1e-3 && zd * k + x0 < w - 60) D.text(g, `echo ${i + 1}: ${zd.toFixed(1)} mm`, x0 + zd * k, base + 16, { align: 'center', size: 13, color: S.ink }); });
    };
    d.loop((dt) => { tt += dt * Tmax / 3.6; if (tt > Tmax * 1.25) tt = 0; }); if (d.paused) tt = 0.05; calc(); if (d.paused) tt = Tmax;
  });

  /* ---- 3. frequency trade-off on a test phantom ---- */
  EMM.demo('tradeoff', (d) => {
    const v = d.view({ scope: true, ratio: 1.35, minH: 320, maxH: 520, label: 'Simulated ultrasound image of a test phantom with wires and cysts' }), B = new BMode(200, 300), W = 60, Z = 100;
    const wires = [[-14, 16], [-12.9, 16], [-14, 40], [-14, 64], [-14, 88], [4, 12], [4, 13], [4, 30], [4, 31.4]], cy = [[18, 26, 4], [18, 52, 5], [18, 82, 6]];
    const mat = (x, y) => { for (const q of wires) if (Math.abs(x - q[0]) < 0.2 && Math.abs(y - q[1]) < 0.2) return T.WIRE; for (const q of cy) if ((x - q[0]) ** 2 + (y - q[1]) ** 2 < q[2] ** 2) return T.CYST; return T.TISSUE; };
    let dirty = true; const f = d.slider('Frequency', { min: 2, max: 15, step: 0.5, value: 7, unit: 'MHz' }, () => (dirty = true)), gain = d.slider('Overall gain', { min: -20, max: 20, value: 0, unit: 'dB' }, () => (dirty = true)), tg = d.toggle('Time-gain compensation (TGC)', true, () => (dirty = true));
    const [ra, rl, rp] = d.read('Axial resolution', 'Lateral resolution', 'Useful depth, roughly'), say = d.say();
    v.draw = (g, w, h) => {
      if (dirty) { B.run({ x: 0, y: 0, ang: Math.PI / 2, width: W, depth: Z, f: f.v, mat, gain: gain.v + 2, tgc: tg.v ? 0.92 : 0, first: T.TISSUE, floor: -88, focus: 34, frozen: true, fnum: 2 }); dirty = false; const L = 1.54 / f.v, pen = clamp(62 / (2 * 0.5 * f.v), 0, 10); ra.set((1.6 * L / 2).toFixed(2) + ' mm'); rl.set((2 * L).toFixed(2) + ' mm'); rp.set(pen >= 10 ? '10 cm or more' : pen.toFixed(1) + ' cm'); if (f.v >= 9) d.done('twins'); if (tg.v && f.v <= 5) d.done('deep');
        say(!tg.v ? 'Without TGC the deep echoes are still there, just far too faint to show. TGC turns the volume up for late arrivals.' : f.v >= 9 ? 'Crisp near the surface: the twin wires split apart. The deep half has drowned in electronic noise, and turning up the gain only brightens the noise.' : f.v <= 5 ? 'You can see all the way down, but the twin wires near the top merge into one blob.' : 'A compromise: fair detail, fair depth. This is where most abdominal scanning happens.'); }
      const iw = Math.min(w, (h * W) / Z * 1.32), x = (w - iw) / 2; g.imageSmoothingEnabled = true; g.drawImage(B.buf.c, x, 0, iw, h); const Y = (z) => (z / Z) * h, X = (q) => x + (q / W + 0.5) * iw;
      for (let z = 20; z < 100; z += 20) D.text(g, z / 10 + ' cm', x - 8 > 44 ? x - 8 : x + 44, Y(z), { align: 'right', size: 13, color: S.muted, halo: S.bg }); D.text(g, 'twin wires', X(-13.4), Y(16) - 20, { align: 'center', size: 14, color: '#fff', halo: S.bg }); D.text(g, 'deepest cyst', X(18), Y(82) + Y(6) + 14, { align: 'center', size: 14, color: '#fff', halo: S.bg });
    };
  });

  /* ---- 4. beamforming ---- */
  EMM.demo('beam', (d) => {
    const v = d.view({ scope: true, ratio: 1.55, minH: 320, maxH: 540, label: 'Wavefronts from an array of elements adding up at a focal point' });
    const GW = 190, GH = 122, buf = D.buffer(GW, GH), Wl = 48; /* view is 48 wavelengths wide */ let foc = { x: 0, y: 17 }, t = 0, els = [], dist = null, dirty = true, pat = null;
    const n = d.slider('Elements firing', { min: 1, max: 48, value: 24 }, geo), pitch = d.slider('Spacing between elements', { min: 0.25, max: 2, step: 0.05, value: 0.5, unit: 'λ' }, geo), mode = d.seg('Delays', [['focus', 'Focus on the dot'], ['steer', 'Steer flat wave'], ['none', 'All at once']], 'focus', geo, true), show = d.seg('Show', [['pulse', 'Moving pulses'], ['beam', 'Beam strength']], 'pulse', geo), apo = d.toggle('Fire the edges more softly (apodisation)', false, geo), say = d.say();
    const Hl = () => (Wl * GH) / GW; // height in wavelengths
    const LUT = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const u = (i - 1024) / 256; LUT[i] = Math.cos(TAU * u) * Math.exp(-(u * u) / 1.1); }
    function geo() {
      const N = n.v; els = Array.from({ length: N }, (_, i) => { const x = (i - (N - 1) / 2) * pitch.v; return { x, a: apo.v && N > 2 ? 0.5 - 0.5 * Math.cos((TAU * (i + 0.5)) / N) : 1 }; });
      if (mode.v === 'focus') { els.forEach((e) => (e.r = Math.hypot(e.x - foc.x, foc.y))); const m = Math.max(...els.map((e) => e.r)); els.forEach((e) => (e.d = m - e.r)); } else if (mode.v === 'steer') { const th = Math.atan2(foc.x, foc.y); els.forEach((e) => (e.d = e.x * Math.sin(th))); const m = Math.min(...els.map((e) => e.d)); els.forEach((e) => (e.d -= m)); } else els.forEach((e) => (e.d = 0));
      dist = new Float32Array(GW * GH * N); let k = 0; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = ((i + 0.5) / GW - 0.5) * Wl, y = ((j + 0.5) / GH) * Hl(); for (const e of els) dist[k++] = Math.hypot(x - e.x, y); } dirty = true;
      const s = Math.abs(Math.sin(Math.atan2(foc.x, foc.y))), gl = mode.v !== 'none' && N > 3 && pitch.v * (1 + s) >= 1; if (gl) d.done('grating'); if (N >= 32 && mode.v === 'focus' && pitch.v * (1 + s) < 1) d.done('tight');
      say(N === 1 ? 'One tiny element spreads sound in every direction, like a pebble dropped in a pond.' : gl ? '<strong>Grating lobes.</strong> The elements are so far apart that their waves also line up in a second direction. Echoes from there show up as ghosts in the image.' : mode.v === 'focus' ? 'The outer elements fire first because they are farther away. Everyone arrives at the dot at the same moment.' : mode.v === 'steer' ? 'A steady ramp of delays tilts the whole wavefront. Nothing moved, yet the beam turned.' : 'With no delays the wavefront leaves flat and heads straight down.');
    }
    v.drag({ hit: () => 0, move: (_, x, y) => { foc = { x: clamp((x / v.w - 0.5) * Wl, -20, 20), y: clamp((y - 40) / (v.h - 40) * Hl(), 5, Hl() - 2) }; geo(); }, key: (dx, dy) => { foc.x = clamp(foc.x + dx, -20, 20); foc.y = clamp(foc.y + dy, 5, Hl() - 2); geo(); } });
    v.draw = (g, w, h) => {
      const N = els.length, px = buf.img.data, top = 40, norm = 1 / Math.sqrt(N), H = h - top;
      if (show.v === 'beam') { if (dirty) { let k = 0, mx = 0; pat = new Float32Array(GW * GH); for (let i = 0; i < GW * GH; i++) { let a = 0, b = 0; for (let e = 0; e < N; e++) { const r = dist[k++], p = TAU * (r + els[e].d), s = els[e].a / Math.sqrt(r + 0.6); a += s * Math.cos(p); b += s * Math.sin(p); } pat[i] = a * a + b * b; if (i > GW * 14) mx = Math.max(mx, pat[i]); } for (let i = 0; i < pat.length; i++) { const q = clamp((10 * Math.log10(pat[i] / mx + 1e-9) + 36) / 36, 0, 1); px[i * 4] = lerp(10, 225, q * q); px[i * 4 + 1] = lerp(18, 242, q ** 1.3); px[i * 4 + 2] = lerp(26, 255, q ** 0.8); px[i * 4 + 3] = 255; } buf.flush(); dirty = false; } }
      else { let k = 0; for (let i = 0; i < GW * GH; i++) { let a = 0; for (let e = 0; e < N; e++) { const r = dist[k++], u = ((t - r - els[e].d) * 256 + 1024) | 0; if (u >= 0 && u < 2048) a += (LUT[u] * els[e].a) / Math.sqrt(r + 0.6); } a = clamp(a * norm * 1.9, -1, 1); const p = a > 0 ? a : 0, m = a < 0 ? -a : 0; px[i * 4] = 10 + p * 80 + m * 235; px[i * 4 + 1] = 18 + p * 170 + m * 110; px[i * 4 + 2] = 26 + p * 225 + m * 30; px[i * 4 + 3] = 255; } buf.flush(); dirty = true; }
      g.imageSmoothingEnabled = true; g.drawImage(buf.c, 0, top, w, H); const X = (x) => (x / Wl + 0.5) * w, md = Math.max(1e-6, ...els.map((e) => e.d)), ew = Math.max(2, (pitch.v / Wl) * w * 0.72);
      for (const e of els) { const b = mode.v === 'none' ? 0 : (e.d / md) * 24, hot = show.v === 'pulse' && t > e.d && t < e.d + 1.4; g.fillStyle = S.orange; g.fillRect(X(e.x) - ew / 2, top - 9 - b, ew, b); g.fillStyle = hot ? '#fff' : '#7d93a3'; g.fillRect(X(e.x) - ew / 2, top - 8, ew, 8); }
      D.text(g, 'waiting time', 8, 14, { size: 13, color: S.muted }); if (mode.v !== 'none') { const fx = X(foc.x), fy = top + (foc.y / Hl()) * H; D.ring(g, fx, fy, 11, '#fff', 2.5); D.dot(g, fx, fy, 3.5, '#fff'); D.text(g, 'drag me', fx + 18, fy, { size: 14, color: '#fff', halo: S.bg }); }
    };
    d.loop((dt) => { t += dt * 9; if (t > Hl() + 14 + Math.max(0, ...els.map((e) => e.d))) t = -1; }); geo(); if (d.paused) t = 16;
  });

  /* ---- 5. from raw signal to gray pixels ---- */
  EMM.demo('pipeline', (d) => {
    const v = d.view({ scope: true, ratio: 2.1, minH: 320, maxH: 420, label: 'One scan line at each processing step' }), n = 1400, Z = 40, f0 = 5, r = rng(11);
    const walls = [[6, 0.9], [13, 0.35], [14.2, 0.35], [21, 0.5], [27, 0.45], [33, 0.8]], sc = Array.from({ length: 420 }, () => [r() * Z, r.gauss() * 0.055]).filter((p) => p[0] < 21 || p[0] > 27), all = [...walls, ...sc], att = 0.5, rf = new Float32Array(n), z = (i) => (i / n) * Z;
    for (let i = 0; i < n; i++) { let a = 0; const zi = z(i); for (const [zz, s] of all) { const u = zi - zz; if (Math.abs(u) < 1.1) a += s * Math.exp(-((u / 0.34) ** 2)) * Math.cos((TAU * 2 * f0 * u) / 1.54) * 10 ** ((-2 * att * f0 * (zz / 10)) / 20); } rf[i] = a; }
    const tgc = rf.map((a, i) => a * 10 ** ((2 * att * f0 * (z(i) / 10)) / 20)); // demodulate: shift to baseband, low-pass, magnitude
    const I = new Float32Array(n), Q = new Float32Array(n); for (let i = 0; i < n; i++) { const p = (TAU * 2 * f0 * z(i)) / 1.54; I[i] = 2 * tgc[i] * Math.cos(p); Q[i] = -2 * tgc[i] * Math.sin(p); } const bi = EMM.m.blur(I, n, 1, 4.4, 0), bq = EMM.m.blur(Q, n, 1, 4.4, 0), env = bi.map((a, i) => Math.hypot(a, bq[i])), mx = Math.max(...env);
    const st = d.seg('Processing step', [['rf', '1. Raw echo'], ['tgc', '2. Turn up the late echoes'], ['env', '3. Trace the outline'], ['log', '4. Squeeze loud and quiet'], ['img', '5. Paint the image']], 'rf', upd, true), dr = d.slider('Dynamic range', { min: 20, max: 80, step: 1, value: 55, unit: 'dB' }, upd), say = d.say(), seen = new Set(); let strip = D.buffer(n, 1), B = null;
    const TXT = { rf: 'The raw signal wiggles millions of times a second and fades with depth. The strip underneath is this same signal shown as brightness.', tgc: 'Each echo is amplified according to how late it arrived. Now the deep wall is as tall as the shallow one deserves.', env: 'We care how strong an echo is, not how it wiggles. Demodulation strips the carrier wave and keeps the outline.', log: 'Echo strengths span a factor of thousands. A logarithm squeezes them into the few hundred grays a screen can show. Try the dynamic range slider.', img: 'Repeat for a couple of hundred neighbouring lines, put them side by side, and you have a B-mode image: B for brightness.' };
    const sig = (k) => { if (k === 'rf') return Array.from(rf); if (k === 'tgc') return Array.from(tgc); if (k === 'env') return Array.from(env); return Array.from(env, (e) => clamp((20 * Math.log10(e / mx + 1e-9) + dr.v) / dr.v, 0, 1)); };
    let cur; function upd() { cur = sig(st.v); const m = Math.max(...cur.map(Math.abs)); for (let i = 0; i < n; i++) { const q = (Math.abs(cur[i]) / m) * 255; strip.img.data.set([q, q, q, 255], i * 4); } strip.flush(); say(TXT[st.v]); seen.add(st.v); if (seen.size === 5) d.done('all');
      if (st.v === 'img') { B = B || new BMode(200, 260); const cyst = (x, y) => (Math.abs(y - 6) < 0.25 || Math.abs(y - 33) < 0.35 || (Math.abs(y - 13 - 0.6 * Math.sin(x / 6)) < 0.2) || (Math.abs(y - 14.2 - 0.6 * Math.sin(x / 6)) < 0.2) ? T.FASCIA : (x / 11) ** 2 + ((y - 24) / 3) ** 2 < 1 ? T.CYST : T.TISSUE); B.run({ x: 0, y: 0, ang: Math.PI / 2, width: 60, depth: Z, f: 8, mat: cyst, first: T.TISSUE, dr: dr.v, gain: -4, frozen: true }); } }
    v.draw = (g, w, h) => {
      if (st.v === 'img' && B) { g.drawImage(B.buf.c, 0, 0, w, h); D.line(g, [[w / 2, 0], [w / 2, h]], S.orange, 1.5); D.text(g, 'the line from steps 1 to 4', w / 2 + 8, 16, { size: 14, color: '#fff', halo: S.bg }); return; }
      const box = { x: 26, y: 34, w: w - 52, h: h - 120 }, lin = st.v === 'rf' || st.v === 'tgc', m = st.v === 'log' ? 1 : Math.max(...cur.map(Math.abs)); EMM.plot(v, g, box, { xr: [0, Z], yr: lin ? [-m, m] : [0, m], yt: [0], yf: () => '', xt: [0, 10, 20, 30, 40], xf: (q) => q + ' mm', yl: st.v === 'log' ? 'Loudness (log scale)' : 'Signal', series: [{ pts: cur.map((y, i) => [z(i), y]), color: S.blue, w: 1.6 }], hover: false });
      g.imageSmoothingEnabled = true; g.drawImage(strip.c, 0, 0, n, 1, box.x, h - 48, box.w, 34); D.ring(g, -99, -99, 1, S.line);
    }; upd();
  });

  /* ---- 6. scan the virtual arm ---- */
  EMM.demo('scanner', (d) => {
    d.cols(2, 1); const a = d.view({ scope: true, ratio: 1.12, minH: 300, maxH: 460, label: 'Cross-section of an upper arm with a movable probe' }), b = d.view({ scope: true, ratio: 1.12, minH: 300, maxH: 460, label: 'Live simulated ultrasound image' }), B = new BMode(150, 230), W = 38, Z = 48; let phi = rad(-62), t = 0;
    const press = d.slider('Pressure on the skin', { min: 0, max: 10, step: 0.5, value: 2, unit: 'N' }), tilt = d.slider('Tilt', { min: -30, max: 30, value: 0, unit: '°' }), f = d.slider('Frequency', { min: 4, max: 14, step: 0.5, value: 9, unit: 'MHz' }), lab = d.toggle('Name what I am looking at', true), say = d.say(); let hold = 0;
    const pose = () => { const s = Arm.surf(phi), n = s.n, ang = n + Math.PI + rad(tilt.v), ind = press.v * 0.55; return { x: s.x - Math.cos(n) * (ind - 0.3), y: s.y - Math.sin(n) * (ind - 0.3), ang, n, lift: press.v < 0.5 }; };
    const setPhi = (x, y) => { let q = Math.atan2(y, x); if (q > 0) q = x > 0 ? 0 : -Math.PI; phi = clamp(q, rad(-172), rad(-8)); };
    a.drag({ hit: () => 0, move: (_, x, y) => setPhi(x - a.w / 2, y - a.h * 0.56), key: (dx) => (phi = clamp(phi + dx * 0.03, rad(-172), rad(-8))) });
    const loc = (p, q) => { const u = q.x - p.x, w = q.y - p.y; return { l: u * Math.sin(p.ang) - w * Math.cos(p.ang), z: u * Math.cos(p.ang) + w * Math.sin(p.ang) }; };
    a.draw = (g, w, h) => { const k = Math.min(w, h) / 118, cx = w / 2, cy = h * 0.56, p = pose(); Arm.paint(g, k, cx, cy, { labels: lab.v }); const lx = Math.sin(p.ang), ly = -Math.cos(p.ang), P = (l, z) => [cx + (p.x + lx * l + Math.cos(p.ang) * z) * k, cy + (p.y + ly * l + Math.sin(p.ang) * z) * k]; g.beginPath(); [P(-W / 2, 0), P(W / 2, 0), P(W / 2, Z), P(-W / 2, Z)].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fillStyle = 'rgb(159 208 255 / .16)'; g.fill(); g.strokeStyle = 'rgb(159 208 255 / .8)'; g.lineWidth = 1.5; g.stroke(); const c = P(0, 0); g.save(); g.translate(...c); g.rotate(p.ang - Math.PI / 2); const q = (W / 2) * k; g.fillStyle = '#dfe8ee'; g.beginPath(); g.moveTo(-q, 0); g.lineTo(q, 0); g.lineTo(q, -9); g.lineTo(9, -20); g.lineTo(9, -46); g.lineTo(-9, -46); g.lineTo(-9, -20); g.lineTo(-q, -9); g.closePath(); g.fill(); g.fillStyle = S.orange; g.beginPath(); g.arc(-q + 7, -4.5, 3, 0, TAU); g.fill(); g.restore(); D.text(g, 'drag the probe around the arm', w / 2, h - 14, { align: 'center', size: 14, color: S.muted }); };
    b.draw = (g, w, h) => {
      const p = pose(), st = Arm.state; st.pulse = Arm.heartbeat(t); const vz = loc(p, Arm.vein); st.squash = Math.abs(vz.l) < W / 2 ? smooth(3, 7.5, press.v) : 0; st.ang = p.ang; B.run({ ...p, width: W, depth: Z, f: f.v, mat: p.lift ? () => T.AIR : Arm.mat, first: p.lift ? T.AIR : T.GEL, gain: 5, floor: -108, frozen: d.paused });
      const iw = Math.min(w, (h * W) / Z), x = (w - iw) / 2; g.drawImage(B.buf.c, x, 0, iw, h); D.dot(g, x + 9, 10, 4.5, S.orange); if (p.lift) { D.text(g, 'no contact: air blocks the sound', w / 2, h / 2, { align: 'center', size: 16, color: S.ink }); say('Without contact there is a sliver of air under the probe, and air reflects almost everything.'); return; }
      const lb = (o, s, left) => { const q = loc(p, o); if (Math.abs(q.l) < W / 2 - 1 && q.z > 1 && q.z < Z - 3 && lab.v) D.text(g, s, x + (q.l / W + 0.5) * iw + (o.r + 1.3) * (iw / W) * (left ? -1 : 1), (q.z / Z) * h, { size: 14, align: left ? 'right' : 'left', color: '#fff', halo: 'rgb(0 0 0 / .7)' }); return q; };
      const qa = lb(Arm.artery, 'artery'), qv = st.squash < 0.8 ? lb(Arm.vein, 'vein', true) : { l: 99 }, qb = loc(p, Arm.bone); if (lab.v && Math.abs(qb.l) < 14 && qb.z + 6 < Z) D.text(g, 'bone, then shadow', x + clamp(qb.l / W + 0.5, 0.25, 0.75) * iw, Math.min(h - 14, ((qb.z - 4) / Z) * h), { align: 'center', size: 14, color: '#fff', halo: 'rgb(0 0 0 / .7)' });
      if (Math.abs(qa.l) < 3 && qa.z < Z) d.done('artery'); if (st.squash > 0.85 && Math.abs(qa.l) < W / 2) d.done('vein');
      say(st.squash > 0.85 ? '<strong>The vein collapsed, the artery did not.</strong> Sonographers use exactly this squeeze to tell them apart, and to check a vein for clots.' : Math.abs(qa.l) < 5 ? 'The artery is round, dark and pulsing. Now press harder and watch its neighbour.' : Math.abs(qb.l) < 9 ? 'The bright curve is the bone surface. Bone reflects and absorbs so much that everything behind it is a black shadow.' : Math.abs(tilt.v) > 14 ? 'Tilted away, smooth surfaces send their echoes past the probe, so the bright lines fade.' : 'Slide towards the inner side of the arm (left) to look for two dark circles side by side.');
    };
    d.loop((dt) => { t += dt; });
  });

  /* ---- 7. Doppler ---- */
  EMM.demo('doppler', (d) => {
    const a = d.view({ scope: true, ratio: 3.1, minH: 190, maxH: 270, label: 'Vessel with flowing blood cells crossed by an ultrasound beam' }), b = d.view({ scope: true, ratio: 3.1, minH: 200, maxH: 270, label: 'Doppler spectrum over time' }), f0 = 5e6, c = 1540, r = rng(5);
    const ang = d.slider('Angle between beam and flow', { min: 0, max: 120, value: 50, unit: '°' }), vel = d.slider('Peak blood speed', { min: 10, max: 150, step: 5, value: 60, unit: 'cm/s' }), prf = d.slider('Pulses per second (PRF)', { min: 2, max: 12, step: 0.5, value: 9, unit: 'kHz' }), [rs, rn, rv] = d.read('Doppler shift at the peak', 'Nyquist limit (PRF ÷ 2)', 'Speed the machine reports'), say = d.say(); let t = 0, au = null;
    const cells = Array.from({ length: 150 }, () => ({ x: r(), y: r() * 2 - 1 })), wave = (q) => { const p = (q * 1.1) % 1; return 0.18 + 0.82 * Math.exp(-(((p - 0.17) / 0.075) ** 2)) + 0.22 * Math.exp(-(((p - 0.45) / 0.12) ** 2)); };
    const W = 360, H = 120, buf = D.buffer(W, H); for (let i = 3; i < buf.img.data.length; i += 4) buf.img.data[i] = 255; let col = 0; const fd = (u) => (2 * f0 * (u / 100) * Math.cos(rad(ang.v))) / c, wrap = (q) => { const P = prf.v * 1000; return ((((q + P / 2) % P) + P) % P) - P / 2; };
    const [snd] = d.buttons([['Listen to it', () => { if (au) { au.ctx.close(); au = null; snd.textContent = 'Listen to it'; return; } const ctx = new AudioContext(), len = ctx.sampleRate * 2, nb = ctx.createBuffer(1, len, ctx.sampleRate), q = nb.getChannelData(0); for (let i = 0; i < len; i++) q[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; const gn = ctx.createGain(); gn.gain.value = 0; s.connect(bp).connect(gn).connect(ctx.destination); s.start(); au = { ctx, bp, gn }; snd.textContent = 'Stop the sound'; d.play(); }, true]]);
    function column() { const u = vel.v * wave(t), px = buf.img.data, P = prf.v * 1000; for (let j = 0; j < H; j++) { const k = (j * W + col) * 4, n = Math.random() * 14; px[k] = px[k + 1] = px[k + 2] = n; } for (let i = 0; i < 90; i++) { const q = wrap(fd(u * (1 - 0.35 * Math.random() ** 2)) + (Math.random() - 0.5) * P * 0.02), j = clamp(Math.round((0.5 - q / P) * H), 0, H - 1), k = (j * W + col) * 4; const e = Math.min(255, px[k] + 80); px[k] = px[k + 1] = px[k + 2] = e; } col = (col + 1) % W; }
    a.draw = (g, w, h) => {
      const y0 = h * 0.6, R = h * 0.23; g.fillStyle = '#5a1c20'; g.fillRect(0, y0 - R, w, 2 * R); D.line(g, [[0, y0 - R], [w, y0 - R]], '#ffb3a8', 3); D.line(g, [[0, y0 + R], [w, y0 + R]], '#ffb3a8', 3); for (const q of cells) { g.fillStyle = '#f0605c'; g.beginPath(); g.ellipse(q.x * w, y0 + q.y * R * 0.9, 5, 3, 0, 0, TAU); g.fill(); }
      const th = rad(ang.v), L = h * 1.2, dx = -Math.cos(th), dy = -Math.sin(th), cx = w * 0.5; /* beam comes from up-left when angle < 90 */ const ex = cx - dx * L, sy = Math.min(L, (y0 - 8) / Math.max(Math.sin(th), 0.12)), sx = cx - Math.cos(th) * -sy, tx = cx + Math.cos(th) * sy, ty = y0 - Math.sin(th) * sy; D.line(g, [[tx, ty], [cx - Math.cos(th) * R * 1.5, y0 + Math.sin(th) * R * 1.5]], '#9fd0ff', 2.5); D.dot(g, tx, ty, 9, '#dfe8ee'); D.text(g, 'probe', tx + 15, ty + 3, { size: 14, color: S.ink, halo: S.bg }); const nx = Math.sin(th) * 9, ny = Math.cos(th) * 9; for (const s of [-1, 1]) { const qx = cx + Math.cos(th) * s * 9, qy = y0 - Math.sin(th) * s * 9; D.line(g, [[qx - nx, qy - ny], [qx + nx, qy + ny]], '#fff', 3); } if (ang.v > 4) { g.beginPath(); g.arc(cx, y0, 36, -th, 0); g.strokeStyle = S.yellow; g.lineWidth = 2; g.stroke(); D.text(g, ang.v + '°', cx + 48 * Math.cos(th / 2) + 4, y0 - 48 * Math.sin(th / 2), { size: 14, weight: 700, color: '#fff', halo: '#5a1c20' }); } D.arrow(g, w - 100, y0 + R + 16, w - 24, y0 + R + 16, S.ink, 2.5); D.text(g, 'flow', w - 108, y0 + R + 16, { size: 14, color: S.ink, align: 'right' });
    };
    b.draw = (g, w, h) => { buf.flush(); const x0 = 58, W2 = w - x0 - 10, H2 = h - 40, y = 26, P = prf.v; g.imageSmoothingEnabled = true; const s1 = ((W - col) / W) * W2; g.drawImage(buf.c, col, 0, W - col, H, x0, y, s1, H2); if (col) g.drawImage(buf.c, 0, 0, col, H, x0 + s1, y, W2 - s1, H2); D.line(g, [[x0, y + H2 / 2], [x0 + W2, y + H2 / 2]], S.muted, 1); D.text(g, `+${P / 2}`, x0 - 8, y + 4, { align: 'right', size: 13, color: S.muted }); D.text(g, '0 kHz', x0 - 8, y + H2 / 2, { align: 'right', size: 13, color: S.muted }); D.text(g, `−${P / 2}`, x0 - 8, y + H2 - 4, { align: 'right', size: 13, color: S.muted }); D.text(g, 'Doppler shift over time', x0, 12, { size: 13, color: S.muted }); };
    let acc = 0; d.loop((dt) => {
      const u = wave(t); acc += dt; while (acc > 1 / 75) { acc -= 1 / 75; t += 1 / 75; column(); } for (const q of cells) { q.x += dt * 0.0042 * vel.v * u * (1 - q.y * q.y) + 0.0002; if (q.x > 1.02) { q.x = -0.02; q.y = r() * 2 - 1; } } if (au) { const s = Math.abs(fd(vel.v * u)); au.bp.frequency.setTargetAtTime(clamp(s, 60, 9000), au.ctx.currentTime, 0.02); au.gn.gain.setTargetAtTime(s < 120 ? 0 : 0.35 * u, au.ctx.currentTime, 0.02); } note();
    });
    function note() { const s = fd(vel.v), ny = prf.v * 500, al = Math.abs(s) > ny, m = wrap(s), sp = (m * c * 100) / (2 * f0 * Math.cos(rad(ang.v))); rs.set((s / 1000).toFixed(2) + ' kHz', al ? 'crit' : ''); rn.set((ny / 1000).toFixed(2) + ' kHz'); const near = Math.abs(ang.v - 90) < 4; rv.set(near ? 'cannot tell' : sp.toFixed(0) + ' cm/s', al ? 'crit' : 'good'); const back = al && m * s < 0; if (back) d.done('alias'); if (near) d.done('vanish'); say(near ? '<strong>At 90° the flow disappears.</strong> The blood moves neither towards nor away from the probe, so there is no shift to measure.' : al ? `<strong>Aliasing.</strong> The shift is faster than the pulses can follow, so the peak ${back ? 'wraps round and seems to flow backwards' : 'wraps right round and reports a wrong speed'}, like wagon wheels in old films.` : ang.v > 60 ? 'Above about 60° the correction by cos θ becomes touchy: a few degrees of angle error now changes the reported speed a lot.' : 'The shift lands in the range of human hearing, so Doppler machines simply play it through a speaker.'); } note(); for (let i = 0; i < W; i++) { t += 1 / 75; column(); }
  });

  /* ---- 8. freehand 3-D ultrasound ---- */
  EMM.demo('sweep', (d) => {
    const v = d.view({ scope: true, ratio: 1.75, minH: 330, maxH: 500, label: 'Image slices from a hand-held sweep stacked in three dimensions' }), NS = 34, r = rng(21); let yaw = -0.75, pit = 0.42, last = null;
    const wob = Array.from({ length: NS }, (_, i) => { const u = i / (NS - 1); return { z: 60 * (u + 0.055 * Math.sin(u * 9) + 0.02 * Math.sin(u * 23)), x: 5 * Math.sin(u * 7 + 0.4), y: 1.4 * Math.sin(u * 11), roll: rad(15) * Math.sin(u * 8 + 1), nx: r.gauss() * 0.15, ny: r.gauss() * 0.15 }; }), ves = (z) => [7 * Math.sin(z / 19), 20 + 5 * Math.cos(z / 15)];
    const n = d.slider('Sweep progress', { min: 1, max: NS, value: 20, fmt: (q) => `${q} of ${NS} slices` }), mode = d.seg('How do we know where each slice was?', [['none', 'Guess: straight and steady'], ['track', 'Track the probe']], 'none', null, true), cal = d.slider('Calibration error', { min: 0, max: 10, step: 0.5, value: 8, unit: 'mm' }), [re] = [d.read('Average error of the rebuilt vessel')], say = d.say();
    v.drag({ hit: () => 0, start: (_, x, y) => (last = [x, y]), move: (_, x, y) => { yaw += (x - last[0]) * 0.01; pit = clamp(pit + (y - last[1]) * 0.008, -0.2, 1.3); last = [x, y]; }, key: (dx, dy) => { yaw += dx * 0.08; pit = clamp(pit + dy * 0.06, -0.2, 1.3); } });
    const texs = wob.map((q, i) => { const b = D.buffer(56, 56), [vx, vy] = ves(q.z), c = Math.cos(q.roll), s = Math.sin(q.roll), u0 = (vx - q.x) * c + (vy - q.y) * s, w0 = -(vx - q.x) * s + (vy - q.y) * c; q.u = u0; q.w = w0; const rr = rng(100 + i); for (let j = 0; j < 56; j++) for (let k = 0; k < 56; k++) { const u = (k / 55 - 0.5) * 40, w = (j / 55) * 40, dd = Math.hypot(u - u0, w - w0), g = dd < 4 ? 12 + rr() * 14 : dd < 5 ? 210 : (80 + 100 * rr()) * (1 - w / 95); b.img.data.set([g, g, g * 1.05, 235], (j * 56 + k) * 4); } b.flush(); return b.c; });
    /* where the software believes a slice point (u,w) sits */
    const place = (i, u, w) => { const q = wob[i]; if (mode.v === 'none') return [u, w, (60 * i) / (NS - 1)]; const uu = u + cal.v * 0.75, ww = w + cal.v * 0.66, c = Math.cos(q.roll), s = Math.sin(q.roll); return [q.x + uu * c - ww * s + q.nx, q.y + uu * s + ww * c + q.ny, q.z]; };
    v.draw = (g, w, h) => {
      const k = Math.min(w / 95, h / 68), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), P = ([x, y, z]) => { const X = x, Y = y - 20, Z = z - 30, x1 = X * cy + Z * sy, z1 = -X * sy + Z * cy; return [w / 2 + x1 * k, h / 2 + (Y * cp + z1 * sp) * k, z1 * cp - Y * sp]; };
      const idx = Array.from({ length: n.v }, (_, i) => i).sort((a, b) => P(place(b, 0, 20))[2] - P(place(a, 0, 20))[2]);
      for (const i of idx) { const o = P(place(i, -20, 0)), a = P(place(i, 20, 0)), b = P(place(i, -20, 40)); g.save(); g.transform((a[0] - o[0]) / 56, (a[1] - o[1]) / 56, (b[0] - o[0]) / 56, (b[1] - o[1]) / 56, o[0], o[1]); g.globalAlpha = i === n.v - 1 ? 0.95 : 0.3; g.drawImage(texs[i], 0, 0); g.restore(); if (i === n.v - 1) D.line(g, [o, a, [a[0] + b[0] - o[0], a[1] + b[1] - o[1]], b, o], '#9fd0ff', 1.5); }
      const tr = [], rc = []; let e = 0; for (let i = 0; i < n.v; i++) { const q = wob[i], [vx, vy] = ves(q.z), p = place(i, q.u, q.w); tr.push(P([vx, vy, q.z])); rc.push(P(p)); e += Math.hypot(p[0] - vx, p[1] - vy, p[2] - q.z); } e /= n.v; D.line(g, tr, '#fff', 7); D.line(g, tr, S.aqua, 4); D.line(g, rc, S.bg, 8); D.line(g, rc, S.orange, 4.5);
      D.line(g, [[14, 18], [34, 18]], S.aqua, 4); D.text(g, 'true vessel', 42, 18, { size: 14, color: S.ink }); D.line(g, [[14, 40], [34, 40]], S.orange, 4); D.text(g, 'rebuilt vessel', 42, 40, { size: 14, color: S.ink }); D.text(g, 'drag to turn', w - 14, h - 16, { align: 'right', size: 13, color: S.muted });
      re.set(e.toFixed(1) + ' mm', e < 1 ? 'good' : e > 4 ? 'crit' : ''); if (e < 0.5 && n.v === NS) d.done('sub'); cal.input.disabled = mode.v === 'none'; say(mode.v === 'none' ? 'A human hand is neither straight nor steady, so stacking slices evenly bends the vessel. Switch tracking on.' : cal.v > 0.5 ? 'Tracking knows where the <em>sensor</em> is, but the picture forms a little way off. That fixed offset is what probe calibration measures. Slide the error down.' : 'Tracked and calibrated: the rebuilt vessel sits right on the true one. The tiny leftover is tracker noise.');
    };
  });
})();
