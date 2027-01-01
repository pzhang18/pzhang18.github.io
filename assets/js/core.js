/* Core: theme, page furniture, and the small toolkit every demo is built from. */
(function () {
  'use strict';
  const SI = (window.SI = { demos: {}, live: {}, views: new Set() });
  const TAU = Math.PI * 2;

  /* ---------- maths ---------- */
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const map = (x, a, b, c, d) => c + ((x - a) / (b - a)) * (d - c);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) { // mulberry32: same picture on every visit
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    u.gauss = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(TAU * u());
    return u;
  }
  /* separable Gaussian blur of a w×h Float32Array */
  function blur(src, w, h, sx, sy = sx) {
    const kern = (s) => { const r = Math.max(1, Math.ceil(s * 2.6)), k = new Float32Array(2 * r + 1); let n = 0; for (let i = -r; i <= r; i++) n += k[i + r] = Math.exp(-(i * i) / (2 * s * s)); return k.map((v) => v / n); };
    let a = src;
    if (sx > 0.05) {
      const k = kern(sx), r = (k.length - 1) / 2, o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * a[y * w + clamp(x + i, 0, w - 1)]; o[y * w + x] = s; }
      a = o;
    }
    if (sy > 0.05) {
      const k = kern(sy), r = (k.length - 1) / 2, o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += k[i + r] * a[clamp(y + i, 0, h - 1) * w + x]; o[y * w + x] = s; }
      a = o;
    }
    return a === src ? Float32Array.from(src) : a;
  }
  /* smooth 2-D gradient noise, roughly −1..1 */
  const P2 = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256); { const r = rng(1234), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P2[i] = p[i & 255]; for (let i = 0; i < 256; i++) { GX[i] = Math.cos((i / 256) * TAU); GY[i] = Math.sin((i / 256) * TAU); } }
  function noise2(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10), X = i & 255, Y = j & 255, g = (q, w, e, f) => { const h = P2[P2[q & 255] + (w & 255)]; return GX[h] * e + GY[h] * f; };
    return 1.5 * lerp(lerp(g(X, Y, u, v), g(X + 1, Y, u - 1, v), a), lerp(g(X, Y + 1, u, v - 1), g(X + 1, Y + 1, u - 1, v - 1), a), b);
  }
  /* in-place radix-2 FFT of complex numbers stored in re and im; inv = true for the inverse */
  function fft(re, im, inv) {
    const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) { const H = L >> 1, a = ((inv ? 1 : -1) * TAU) / L, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += L) { let c = 1, s = 0; for (let k = i; k < i + H; k++) { const q = k + H, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c; re[q] = re[k] - xr; im[q] = im[k] - xi; re[k] += xr; im[k] += xi; const t = c * wr - s * wi; s = c * wi + s * wr; c = t; } } }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  /* 2-D FFT of a w×h image (both powers of two) */
  function fft2(re, im, w, h, inv) {
    for (let y = 0; y < h; y++) fft(re.subarray(y * w, y * w + w), im.subarray(y * w, y * w + w), inv);
    const a = new Float64Array(h), b = new Float64Array(h); for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) { a[y] = re[y * w + x]; b[y] = im[y * w + x]; } fft(a, b, inv); for (let y = 0; y < h; y++) { re[y * w + x] = a[y]; im[y * w + x] = b[y]; } }
  }
  SI.m = { TAU, clamp, lerp, map, smooth, rng, blur, noise2, fft, fft2, rad: (d) => (d * Math.PI) / 180, deg: (r) => (r * 180) / Math.PI };

  /* ---------- storage ---------- */
  const store = (SI.store = {
    get(k, d) { try { const v = localStorage.getItem('si-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('si-' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  });

  /* ---------- colour ---------- */
  const DARK = { bg: '#0a121a', grid: '#1c2a35', line: '#40535f', ink: '#e6eef3', muted: '#a3b4c0', blue: '#338ced', orange: '#e76624', aqua: '#00a888', yellow: '#d28e05', red: '#eb6263', good: '#0aac23', crit: '#dc3c3d', skin: '#c98d6b' };
  const DARKUI = { ...DARK, bg: '#17222b', grid: '#24333f' };
  const LIGHT = { bg: '#ffffff', grid: '#e6ecf0', line: '#a9b9c3', ink: '#14222f', muted: '#4d5e6b', blue: '#257de0', orange: '#f47230', aqua: '#00b894', yellow: '#f2a600', red: '#ec4647', good: '#0aac23', crit: '#dc3c3d', skin: '#d79c78' };
  const media = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (document.documentElement.dataset.theme || (media.matches ? 'dark' : 'light')) === 'dark';
  SI.scope = DARK;
  const t0 = store.get('theme'); if (t0) document.documentElement.dataset.theme = t0;
  const repaint = () => SI.views.forEach((v) => v.redraw());
  media.addEventListener('change', repaint);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  SI.still = () => still.matches;

  /* ---------- drawing helpers ---------- */
  const FONT = '"Atkinson Next",Verdana,sans-serif';
  const D = (SI.d = {
    text(g, s, x, y, o = {}) {
      g.font = `${o.weight || 500} ${o.size || 14}px ${o.mono ? '"Atkinson Mono",monospace' : FONT}`;
      g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle';
      if (g._w) { const tw = g.measureText(s).width, m = 5, a = o.align; x = a === 'center' ? clamp(x, tw / 2 + m, Math.max(tw / 2 + m, g._w - tw / 2 - m)) : a === 'right' ? Math.max(x, Math.min(tw + m, g._w - m)) : Math.min(x, Math.max(m, g._w - tw - m)); } // keep labels on the canvas
      if (o.halo) { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = o.halo; g.strokeText(s, x, y); }
      g.fillStyle = o.color || '#fff'; g.fillText(s, x, y);
    },
    line(g, pts, color, w = 2, dash) {
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; if (dash) g.setLineDash(dash); g.stroke(); g.setLineDash([]);
    },
    dot(g, x, y, r, color, ring) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (ring) { g.strokeStyle = ring; g.lineWidth = 4; g.stroke(); } g.fillStyle = color; g.fill(); },
    ring(g, x, y, r, color, w = 2, dash) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = color; g.lineWidth = w; if (dash) g.setLineDash(dash); g.stroke(); g.setLineDash([]); },
    arrow(g, x1, y1, x2, y2, color, w = 2.5) {
      const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return;
      const s = Math.min(6 + w * 1.6, L);
      D.line(g, [[x1, y1], [x2 - Math.cos(a) * s * 0.7, y2 - Math.sin(a) * s * 0.7]], color, w);
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)); g.lineTo(x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)); g.closePath(); g.fillStyle = color; g.fill();
    },
    /* put a w×h grayscale / RGBA buffer on screen */
    buffer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); return { c, x, img: x.createImageData(w, h), flush() { x.putImageData(this.img, 0, 0); } }; },
  });

  /* nice tick positions */
  function ticks(a, b, n = 5) {
    const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p, step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p, out = [];
    for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : +v.toFixed(8));
    return out;
  }
  /* line plot with recessive grid, direct labels and a hover crosshair */
  SI.plot = function (view, g, box, o) {
    const c = view.c, { x, y, w, h } = box, [x0, x1] = o.xr, [y0, y1] = o.yr;
    const X = (v) => x + ((v - x0) / (x1 - x0)) * w, Y = (v) => y + h - ((v - y0) / (y1 - y0)) * h;
    g.save();
    (o.bands || []).forEach((b) => { g.fillStyle = b.color; g.globalAlpha = b.alpha || 0.14; g.fillRect(x, Y(b.to), w, Y(b.from) - Y(b.to)); g.globalAlpha = 1; });
    for (const v of o.yt || ticks(y0, y1, h < 130 ? 3 : 5)) { g.fillStyle = c.grid; g.fillRect(x, Math.round(Y(v)), w, 1); D.text(g, o.yf ? o.yf(v) : String(v), x - 7, Y(v), { size: 12, align: 'right', color: c.muted }); }
    if (o.xt !== null) for (const v of o.xt || ticks(x0, x1, Math.max(3, Math.min(8, w / 80)))) D.text(g, o.xf ? o.xf(v) : String(v), X(v), y + h + 12, { size: 12, align: 'center', color: c.muted });
    if (o.xl) D.text(g, o.xl, x + w, y + h + 28, { size: 12.5, align: 'right', color: c.muted });
    if (o.yl) D.text(g, o.yl, x, y - 12, { size: 13, color: c.muted });
    (o.refs || []).forEach((r) => { if (r.y != null) { D.line(g, [[x, Y(r.y)], [x + w, Y(r.y)]], c.muted, 1.5, [6, 4]); if (r.label) D.text(g, r.label, x + w - 4, Y(r.y) - 9, { size: 12.5, align: 'right', color: c.ink, halo: c.bg }); } });
    g.beginPath(); g.rect(x - 1, y - 3, w + 2, h + 6); g.clip();
    for (const s of o.series) {
      if (!s.pts.length) continue;
      if (s.fill) { g.beginPath(); g.moveTo(X(s.pts[0][0]), Y(Math.max(y0, 0))); s.pts.forEach((p) => g.lineTo(X(p[0]), Y(p[1]))); g.lineTo(X(s.pts[s.pts.length - 1][0]), Y(Math.max(y0, 0))); g.fillStyle = s.color; g.globalAlpha = 0.1; g.fill(); g.globalAlpha = 1; }
      if (s.dots) s.pts.forEach((p) => D.dot(g, X(p[0]), Y(p[1]), s.r || 2.5, s.color)); else D.line(g, s.pts.map((p) => [X(p[0]), Y(p[1])]), s.color, s.w || 2, s.dash);
    }
    g.restore();
    /* legend: coloured key, ink text */
    if (o.legend !== false && o.series.filter((s) => s.name).length > 1) {
      let lx = x + w - (view.demo.pp && y < 60 && x + w > view.w - 50 ? 40 : 0); g.font = `500 13px ${FONT}`;
      for (const s of o.series.filter((q) => q.name).reverse()) { const tw = g.measureText(s.name).width; lx -= tw; D.text(g, s.name, lx, y - 12, { size: 13, color: c.ink }); lx -= 20; if (s.dots) D.dot(g, lx + 8, y - 12, 4, s.color); else D.line(g, [[lx, y - 12], [lx + 14, y - 12]], s.color, 3, s.dash); lx -= 14; }
    }
    const hv = view.hover;
    if (hv && o.hover !== false && hv.x > x && hv.x < x + w && hv.y > y - 6 && hv.y < y + h + 6) {
      const vx = map(hv.x, x, x + w, x0, x1), rows = [];
      for (const s of o.series) { if (!s.name || !s.pts.length) continue; let b = s.pts[0]; for (const p of s.pts) if (Math.abs(p[0] - vx) < Math.abs(b[0] - vx)) b = p; if (Math.abs(b[0] - vx) < (x1 - x0) * 0.05) { rows.push([s, b[1]]); D.dot(g, X(b[0]), clamp(Y(b[1]), y, y + h), 4.5, s.color, c.bg); } }
      if (rows.length) {
        D.line(g, [[hv.x, y], [hv.x, y + h]], c.muted, 1);
        const lines = rows.map(([s, v]) => `${s.name}: ${o.vf ? o.vf(v) : (+v.toPrecision(3))}`); g.font = `600 13px ${FONT}`;
        const tw = Math.max(...lines.map((l) => g.measureText(l).width)) + 18, th = lines.length * 18 + 10, tx = hv.x + tw + 12 > x + w ? hv.x - tw - 8 : hv.x + 8, ty = clamp(hv.y - th - 6, y, y + h - th);
        g.fillStyle = c.ink; g.beginPath(); g.roundRect(tx, ty, tw, th, 6); g.fill(); lines.forEach((l, i) => D.text(g, l, tx + 9, ty + 14 + i * 18, { size: 13, weight: 600, color: c.bg }));
      }
    }
    return { X, Y };
  };

  /* ---------- a canvas that knows its size, theme and pointer ---------- */
  class View {
    constructor(demo, o = {}) {
      this.o = o; this.demo = demo; this.scope = !!o.scope; this.w = 0; this.h = 0; this.hover = null;
      this.el = document.createElement('div'); this.el.className = 'view' + (this.scope ? ' scope' : '') + (o.span ? ' span' : '');
      this.cv = document.createElement('canvas'); this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', o.label || demo.title);
      this.el.append(this.cv); this.g = this.cv.getContext('2d'); SI.views.add(this);
      new ResizeObserver(() => this.fit()).observe(this.el);
      this.cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.hover = this.at(e); this.redraw(); } });
      this.cv.addEventListener('pointerleave', () => { this.hover = null; this.redraw(); });
    }
    get c() { return this.scope ? DARK : isDark() ? DARKUI : LIGHT; }
    at(e) { const r = this.cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * this.w) / r.width, y: ((e.clientY - r.top) * this.h) / r.height }; }
    fit() {
      const full = Math.round(this.el.clientWidth); if (!full || full === this._full) return; this._full = full;
      const w = this.o.keep ? Math.min(full, Math.round((this.o.maxH || 640) * this.o.ratio)) : full; // keep: pictures are never stretched, the canvas gets narrower and is centred
      this.w = w; this.h = Math.round(clamp(w / (this.o.ratio || 1.9), this.o.minH || 0, this.o.maxH || 640));
      const k = Math.min(window.devicePixelRatio || 1, 2); this.k = k; this.cv.width = w * k; this.cv.height = this.h * k; this.cv.style.height = this.h + 'px'; if (this.o.keep) { this.cv.style.width = w + 'px'; this.cv.style.margin = '0 auto'; }
      if (this.onfit) this.onfit(w, this.h); this.paint();
    }
    redraw() { if (this._q || !this.w) return; this._q = true; requestAnimationFrame(() => { this._q = false; this.paint(); }); }
    paint() { if (!this.w || !this.draw) return; const g = this.g; g._w = this.w; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, this.w, this.h); this.demo.guard(() => this.draw(g, this.w, this.h, this.c)); }
    /* o.hit(x,y) → id or null; o.move(id,x,y); o.key(dx,dy) for arrow keys */
    drag(o) {
      const cv = this.cv; let id = null; cv.classList.add('drag');
      const hit = (e) => { const p = this.at(e); return o.hit ? o.hit(p.x, p.y) : 0; };
      cv.addEventListener('touchstart', (e) => { if (hit(e.touches[0]) !== null) e.preventDefault(); }, { passive: false });
      cv.addEventListener('pointerdown', (e) => { id = hit(e); if (id === null) return; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } const p = this.at(e); if (o.start) o.start(id, p.x, p.y); if (o.move) o.move(id, p.x, p.y); this.demo.redraw(); });
      cv.addEventListener('pointermove', (e) => { if (id === null) return; const p = this.at(e); if (o.move) o.move(id, p.x, p.y); this.demo.redraw(); });
      const up = () => { if (id !== null && o.end) o.end(id); id = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      if (o.key) { cv.tabIndex = 0; cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); const s = e.shiftKey ? 4 : 1; o.key(k[0] * s, k[1] * s); this.demo.redraw(); } }); }
      return this;
    }
  }

  /* ---------- a demo: stage, panel, readouts, goals ---------- */
  const el = (SI.el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; });
  const PLAY = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>', PAUSE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>';
  class Demo {
    constructor(fig) {
      this.fig = fig; this.name = fig.dataset.demo; this.title = (fig.querySelector('h3') || {}).textContent || this.name;
      this.body = el('div', 'demo-body'); this.stage = el('div', 'stage'); this.panel = el('div', 'panel'); this.body.append(this.stage, this.panel);
      const goals = fig.querySelector('.goals'); fig.insertBefore(this.body, goals);
      this.foot = el('div'); fig.insertBefore(this.foot, goals);
      const done = store.get('goals', []); this.goals = {};
      if (goals) goals.querySelectorAll('[data-goal]').forEach((li) => { const id = this.name + '/' + li.dataset.goal; this.goals[li.dataset.goal] = li; if (done.includes(id)) { li.classList.add('done'); li.append(el('span', 'vh', ' (done)')); } });
      this.views = []; this.visible = false; this.paused = still.matches;
      new IntersectionObserver((en) => { this.visible = en[en.length - 1].isIntersecting; this._tick(); }, { rootMargin: '60px' }).observe(fig);
    }
    guard(fn) { try { return fn(); } catch (e) { if (!this.broken) { this.broken = true; console.error('demo ' + this.name, e); this.fig.append(el('p', 'err', 'This demo hit a problem and stopped. Reloading the page usually brings it back.')); } } }
    view(o) { const v = new View(this, o); this.views.push(v); this.stage.append(v.el); return v; }
    cols(n, sm = 1) { this.stage.classList.add('cols'); this.stage.style.setProperty('--n', n); this.stage.style.setProperty('--sm', sm); }
    redraw() { this.views.forEach((v) => v.redraw()); }
    done(id) { const li = this.goals[id]; if (!li || li.classList.contains('done')) return; li.classList.add('done', 'ping'); li.append(el('span', 'vh', ' (done)')); const k = this.name + '/' + id, a = store.get('goals', []); if (!a.includes(k)) store.set('goals', [...a, k]); }
    loop(fn, o = {}) {
      this._fn = fn; const b = (this.pp = el('button', 'pp')); b.type = 'button';
      const ui = () => { b.innerHTML = this.paused ? PLAY : PAUSE; b.setAttribute('aria-label', (this.paused ? 'Play' : 'Pause') + ' animation'); };
      b.onclick = () => { this.paused = !this.paused; ui(); this._tick(); }; ui(); if (!o.noButton) this.stage.append(b); this._ui = ui; this._tick();
    }
    play() { if (this.paused) { this.paused = false; this._ui && this._ui(); } this._tick(); }
    _tick() {
      if (this._raf || !this._fn || this.paused || !this.visible || this.broken) return; let last = performance.now();
      const step = (now) => { this._raf = 0; if (this.paused || !this.visible || this.broken) return; const dt = clamp((now - last) / 1000, 0, 0.05); last = now; this.guard(() => this._fn(dt, now / 1000)); this.views.forEach((v) => v.paint()); this._raf = requestAnimationFrame(step); };
      this._raf = requestAnimationFrame(step);
    }
    /* controls */
    add(e, wide) { if (wide) e.classList.add('wide'); this.panel.append(e); return e; }
    slider(label, o, on) {
      const e = el('label', 'ctl'), row = el('span', 'row'), out = el('output'), i = el('input'); row.append(el('span', '', label), out); i.type = 'range';
      const toV = (r) => (o.log ? o.min * (o.max / o.min) ** (r / 1000) : +r), toR = (v) => (o.log ? (1000 * Math.log(v / o.min)) / Math.log(o.max / o.min) : v);
      i.min = o.log ? 0 : o.min; i.max = o.log ? 1000 : o.max; i.step = o.log ? 1 : o.step || 1;
      const show = (v) => { const s = o.fmt ? o.fmt(v) : +v.toFixed(3) + (o.unit ? ' ' + o.unit : ''); out.textContent = s; i.setAttribute('aria-valuetext', s); };
      const api = { el: e, input: i, get v() { return toV(i.value); }, set(v, quiet) { i.value = toR(v); show(toV(i.value)); if (!quiet && on) on(toV(i.value)); } };
      i.value = toR(o.value); show(toV(i.value)); i.oninput = () => { show(api.v); this.guard(() => on && on(api.v)); this.redraw(); }; e.append(row, i); this.add(e); return api;
    }
    seg(label, opts, value, on, wide) {
      const f = el('fieldset', 'ctl'); f.append(el('legend', '', label)); const box = el('div', 'seg'), nm = this.name + '-' + Math.random().toString(36).slice(2, 7), ins = [];
      opts.forEach(([v, t]) => { const l = el('label'), i = el('input'); i.type = 'radio'; i.name = nm; i.checked = v === value; i.onchange = () => { api.v = v; this.guard(() => on && on(v)); this.redraw(); }; l.append(i, el('span', '', t)); box.append(l); ins.push([v, i]); });
      const api = { el: f, v: value, set: (v) => { api.v = v; ins.forEach(([q, i]) => (i.checked = q === v)); if (on) on(v); this.redraw(); } }; f.append(box); this.add(f, wide); return api;
    }
    toggle(label, value, on) { const l = el('label', 'tog'), i = el('input'); i.type = 'checkbox'; i.checked = value; const api = { el: l, get v() { return i.checked; }, set(v) { i.checked = v; if (on) on(v); } }; i.onchange = () => { this.guard(() => on && on(i.checked)); this.redraw(); }; l.append(i, el('span', '', label)); this.add(l); return api; }
    select(label, opts, value, on) { const e = el('label', 'ctl'), s = el('select', 'sel'); opts.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); }); s.value = value; const r = el('span', 'row'); r.append(el('span', '', label)); s.onchange = () => { this.guard(() => on && on(s.value)); this.redraw(); }; e.append(r, s); this.add(e); return { el: e, get v() { return s.value; }, set(v) { s.value = v; if (on) on(v); } }; }
    buttons(list) { const b = el('div', 'btns'); const out = list.map(([t, fn, alt]) => { const x = el('button', 'btn' + (alt ? ' alt' : ''), t); x.type = 'button'; x.onclick = () => { this.guard(fn); this.redraw(); }; b.append(x); return x; }); this.add(b, true); return out; }
    read(...labels) { if (!this.dl) { this.dl = el('dl', 'reads'); this.foot.prepend(this.dl); } const out = labels.map((l) => { const d = el('div'), dd = el('dd', '', '–'); d.append(el('dt', '', l), dd); this.dl.append(d); let last; return { set(s, cls = '') { if (s + cls === last) return; last = s + cls; dd.textContent = s; dd.className = cls; } }; }); return labels.length === 1 ? out[0] : out; }
    say() { const p = el('p', 'say'); this.foot.append(p); let last; return (html) => { if (html !== last) { last = html; p.innerHTML = html; } }; }
  }
  SI.demo = (name, fn) => { SI.demos[name] = fn; };

  /* ---------- page furniture ---------- */
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>', MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/></svg>';
  function theme() {
    const b = document.querySelector('.theme'); if (!b) return;
    const ui = () => { b.innerHTML = isDark() ? SUN : MOON; b.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'); };
    b.onclick = () => { const t = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); ui(); repaint(); }; ui(); media.addEventListener('change', ui);
  }
  function toc() {
    const box = document.querySelector('.toc'); if (!box) return; const hs = [...document.querySelectorAll('main section[id]>h2')]; if (!hs.length) return;
    document.querySelector('.chapter').classList.add('has-toc'); const ol = el('ol'), links = hs.map((h) => { const li = el('li'), a = el('a', '', h.dataset.short || h.textContent); a.href = '#' + h.parentNode.id; li.append(a); ol.append(li); return a; });
    const deeps = [...document.querySelectorAll('.deep')], l = el('label', 'tog'), i = el('input'); i.type = 'checkbox'; i.onchange = () => deeps.forEach((d) => (d.open = i.checked)); l.append(i, el('span', '', 'Open every technical section')); box.append(ol); if (deeps.length) box.append(l);
    let raf = 0; const mark = () => { raf = 0; let k = 0; hs.forEach((h, j) => { if (h.getBoundingClientRect().top < innerHeight * 0.35) k = j; }); links.forEach((a, j) => a.classList.toggle('on', j === k)); };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(mark); }, { passive: true }); mark();
  }
  function terms() {
    const tip = el('div', 'tip'); tip.setAttribute('role', 'tooltip'); tip.id = 'tip'; tip.hidden = true; document.body.append(tip);
    const show = (a) => { const g = (SI.glossary || {})[a.hash.slice(1)]; if (!g) return; tip.textContent = g[1]; tip.hidden = false; const r = a.getBoundingClientRect(); tip.style.left = clamp(r.left, 12, innerWidth - tip.offsetWidth - 12) + scrollX + 'px'; const above = r.top > tip.offsetHeight + 80; tip.style.top = (above ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + scrollY + 'px'; a.setAttribute('aria-describedby', 'tip'); };
    document.querySelectorAll('a.t').forEach((a) => { a.addEventListener('mouseenter', () => show(a)); a.addEventListener('focus', () => show(a)); a.addEventListener('mouseleave', () => (tip.hidden = true)); a.addEventListener('blur', () => (tip.hidden = true)); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') tip.hidden = true; });
  }
  /* every term that belongs to this chapter, straight from the glossary */
  function termList() {
    const box = document.querySelector('[data-terms]'); if (!box) return; const page = box.dataset.terms;
    for (const [id, [t, x, h]] of Object.entries(SI.glossary || {}).filter((e) => e[1][2].startsWith(page)).sort((a, b) => a[1][0].localeCompare(b[1][0]))) { const d = el('div'); d.append(el('dt', '', t), el('dd', '', x)); d.dataset.id = id; box.append(d); void h; }
  }
  function quizzes() {
    document.querySelectorAll('.quiz').forEach((q) => {
      const items = JSON.parse(q.querySelector('script').textContent); let right = 0, n = 0; const end = el('p'); end.setAttribute('role', 'status');
      items.forEach((it) => {
        const f = el('fieldset'); f.append(el('legend', '', it.q)); const bs = it.a.map((t, k) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { bs.forEach((x) => (x.disabled = true)); bs[it.c].classList.add('right'); if (k !== it.c) b.classList.add('wrong'); else right++; const w = el('p', 'why', (k === it.c ? '<strong>Yes.</strong> ' : '<strong>Not quite.</strong> ') + it.why); w.setAttribute('role', 'status'); f.append(w); if (++n === items.length) end.innerHTML = `<strong>${right} of ${items.length} right.</strong>`; }; f.append(b); return b; }); q.append(f);
      });
      q.append(end);
    });
  }
  function counts() { const a = store.get('goals', []); document.querySelectorAll('[data-count]').forEach((e) => { const ids = e.dataset.count.split(' '), n = a.filter((k) => ids.includes(k.split('/')[0])).length; e.textContent = n ? `${n} of ${e.dataset.total} exercises done` : `${e.dataset.total} exercises`; }); }

  document.addEventListener('DOMContentLoaded', () => {
    theme(); toc(); terms(); termList(); quizzes(); counts(); const here = document.querySelector('.top nav [aria-current]'); if (here) here.parentNode.scrollLeft = here.offsetLeft - 60;
    const rs = document.querySelector('[data-reset]'); if (rs && store.get('goals', []).length) { rs.hidden = false; rs.onclick = () => { store.set('goals', []); counts(); rs.hidden = true; }; }
    if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
    /* build every demo right away, one per task, so the page stops growing before anyone jumps to a section */
    const land = () => { const t = location.hash && !SI.touched && SI.ready && document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'instant' }); }; // a linked section stays put while fonts and demos settle
    const figs = [...document.querySelectorAll('[data-demo]')];
    const next = () => { const e = figs.shift(); if (!e) { SI.ready = true; land(); return; } const f = SI.demos[e.dataset.demo]; if (f) { const d = new Demo(e); SI.live[d.name] = d; d.guard(() => f(d)); d.views.forEach((v) => v.fit()); } setTimeout(next, 0); };
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((k) => addEventListener(k, () => (SI.touched = true), { once: true, passive: true })); next();
    document.fonts && document.fonts.ready.then(() => { repaint(); land(); }); const ro = new ResizeObserver(land); ro.observe(document.body); setTimeout(() => ro.disconnect(), 4000);
  });
})();
