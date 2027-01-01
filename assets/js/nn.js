/* A small neural-network library: convolutions, a U-Net builder, backpropagation and Adam.
   Plain JavaScript on the CPU, so that visitors can train real networks in the page. */
(function () {
  'use strict';
  const { rng } = SI.m, F = Float64Array; // doubles: no conversion on every load, which makes the loops faster

  /* A network is a fixed list of operations. Every operation knows how to run forwards (f) and backwards (b).
     A blob holds feature maps (d) and the gradient of the loss with respect to them (g). */
  class Net {
    constructor(c, h, w, seed = 1) { this.ops = []; this.params = []; this.blobs = []; this.r = rng(seed); this.t = 0; this.x = this.blob(c, h, w); this.out = this.x; }
    blob(c, h, w) { const n = c * h * w, b = { c, h, w, d: new F(n), g: new F(n) }; this.blobs.push(b); return b; }
    weight(n, sd) { const p = { d: new F(n), g: new F(n), m: new F(n), v: new F(n) }; for (let i = 0; i < n; i++) p.d[i] = sd * this.r.gauss(); this.params.push(p); return p; }
    get size() { return this.params.reduce((s, p) => s + p.d.length, 0); }

    /* 3×3 convolution with zero padding, or a 1×1 convolution (k = 1) */
    conv(a, co, k = 3, gain = 1) {
      const ci = a.c, { h, w } = a, o = this.blob(co, h, w), W = this.weight(k * k * ci * co, gain * Math.sqrt(2 / (k * k * ci))), B = this.weight(co, 0), n = h * w;
      if (k === 1) {
        this.ops.push({
          f() { for (let q = 0; q < co; q++) { const O = q * n; o.d.fill(B.d[q], O, O + n); for (let p = 0; p < ci; p++) { const v = W.d[q * ci + p], A = p * n; for (let i = 0; i < n; i++) o.d[O + i] += v * a.d[A + i]; } } },
          b() { for (let q = 0; q < co; q++) { const O = q * n; let s = 0; for (let i = 0; i < n; i++) s += o.g[O + i]; B.g[q] += s; for (let p = 0; p < ci; p++) { const A = p * n, v = W.d[q * ci + p]; let t = 0; for (let i = 0; i < n; i++) { const u = o.g[O + i]; t += u * a.d[A + i]; a.g[A + i] += v * u; } W.g[q * ci + p] += t; } } },
        });
        return (this.out = o);
      }
      const P = w + 2, N = P * (h + 2), pa = new F(N * ci), pg = new F(N * co);
      const pad = (src, dst, c) => { for (let q = 0; q < c; q++) for (let y = 0; y < h; y++) dst.set(src.subarray((q * h + y) * w, (q * h + y + 1) * w), q * N + (y + 1) * P + 1); };
      /* dst += kernel ∗ padded src */
      const run = (dst, D0, src, S0, k0, k1, k2, k3, k4, k5, k6, k7, k8) => {
        for (let y = 0; y < h; y++) { let i = D0 + y * w, a0 = S0 + y * P, a1 = a0 + P, a2 = a1 + P; let p0 = src[a0++], p1 = src[a0++], q0 = src[a1++], q1 = src[a1++], r0 = src[a2++], r1 = src[a2++]; // slide the window: only three new numbers per step
          for (const e = i + w; i < e; i++) { const p2 = src[a0++], q2 = src[a1++], r2 = src[a2++]; dst[i] += k0 * p0 + k1 * p1 + k2 * p2 + k3 * q0 + k4 * q1 + k5 * q2 + k6 * r0 + k7 * r1 + k8 * r2; p0 = p1; p1 = p2; q0 = q1; q1 = q2; r0 = r1; r1 = r2; } }
      };
      this.ops.push({
        f() { pad(a.d, pa, ci); const v = W.d; for (let q = 0; q < co; q++) { o.d.fill(B.d[q], q * n, q * n + n); for (let p = 0; p < ci; p++) { const j = (q * ci + p) * 9; run(o.d, q * n, pa, p * N, v[j], v[j + 1], v[j + 2], v[j + 3], v[j + 4], v[j + 5], v[j + 6], v[j + 7], v[j + 8]); } } },
        b() {
          pad(o.g, pg, co); const v = W.d, og = o.g;
          for (let q = 0; q < co; q++) {
            const O = q * n; let s = 0; for (let i = 0; i < n; i++) s += og[O + i]; B.g[q] += s;
            for (let p = 0; p < ci; p++) {
              const j = (q * ci + p) * 9; run(a.g, p * n, pg, q * N, v[j + 8], v[j + 7], v[j + 6], v[j + 5], v[j + 4], v[j + 3], v[j + 2], v[j + 1], v[j]);
              let t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0, t8 = 0;
              for (let y = 0; y < h; y++) { let i = O + y * w, a0 = p * N + y * P, a1 = a0 + P, a2 = a1 + P; let p0 = pa[a0++], p1 = pa[a0++], q0 = pa[a1++], q1 = pa[a1++], r0 = pa[a2++], r1 = pa[a2++];
                for (const e = i + w; i < e; i++) { const u = og[i], p2 = pa[a0++], q2 = pa[a1++], r2 = pa[a2++]; t0 += u * p0; t1 += u * p1; t2 += u * p2; t3 += u * q0; t4 += u * q1; t5 += u * q2; t6 += u * r0; t7 += u * r1; t8 += u * r2; p0 = p1; p1 = p2; q0 = q1; q1 = q2; r0 = r1; r1 = r2; } }
              const g = W.g; g[j] += t0; g[j + 1] += t1; g[j + 2] += t2; g[j + 3] += t3; g[j + 4] += t4; g[j + 5] += t5; g[j + 6] += t6; g[j + 7] += t7; g[j + 8] += t8;
            }
          }
        },
      });
      return (this.out = o);
    }
    /* leaky ReLU, in place */
    relu(a) { const s = 0.05; this.ops.push({ f() { const d = a.d; for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] *= s; }, b() { const { d, g } = a; for (let i = 0; i < d.length; i++) if (d[i] < 0) g[i] *= s; } }); return a; }
    /* 2×2 max pooling */
    pool(a) {
      const { c, w } = a, H = a.h >> 1, W = w >> 1, o = this.blob(c, H, W), at = new Int32Array(c * H * W);
      this.ops.push({
        f() { let k = 0; for (let q = 0; q < c; q++) for (let y = 0; y < H; y++) { let i = (q * a.h + 2 * y) * w; for (let x = 0; x < W; x++, i += 2, k++) { let b = i; if (a.d[i + 1] > a.d[b]) b = i + 1; if (a.d[i + w] > a.d[b]) b = i + w; if (a.d[i + w + 1] > a.d[b]) b = i + w + 1; at[k] = b; o.d[k] = a.d[b]; } } },
        b() { for (let k = 0; k < at.length; k++) a.g[at[k]] += o.g[k]; },
      });
      return (this.out = o);
    }
    /* repeat every pixel 2×2 */
    up(a) {
      const { c, h, w } = a, o = this.blob(c, h * 2, w * 2), W = w * 2;
      this.ops.push({
        f() { for (let q = 0; q < c; q++) for (let y = 0; y < h; y++) { let i = (q * h + y) * w, k = (q * h * 2 + 2 * y) * W; for (let x = 0; x < w; x++, i++, k += 2) o.d[k] = o.d[k + 1] = o.d[k + W] = o.d[k + W + 1] = a.d[i]; } },
        b() { for (let q = 0; q < c; q++) for (let y = 0; y < h; y++) { let i = (q * h + y) * w, k = (q * h * 2 + 2 * y) * W; for (let x = 0; x < w; x++, i++, k += 2) a.g[i] += o.g[k] + o.g[k + 1] + o.g[k + W] + o.g[k + W + 1]; } },
      });
      return (this.out = o);
    }
    /* stack the channels of b on top of those of a; gate = 0 silences b (used to switch skip connections off) */
    cat(a, b) {
      const o = this.blob(a.c + b.c, a.h, a.w), n = a.d.length, op = { gate: 1, f() { o.d.set(a.d); if (op.gate) o.d.set(b.d, n); else o.d.fill(0, n); }, b() { for (let i = 0; i < n; i++) a.g[i] += o.g[i]; if (op.gate) for (let i = 0; i < b.d.length; i++) b.g[i] += o.g[n + i]; } };
      this.ops.push(op); (this.skips = this.skips || []).push(op); return (this.out = o);
    }
    forward(x) { if (x) this.x.d.set(x); for (const o of this.ops) o.f(); return this.out.d; }
    /* call after writing the loss gradient into out.g (see grad()) */
    backward() { for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i].b(); }
    zero() { for (const b of this.blobs) b.g.fill(0); return this.out.g; }
    /* Adam update; k is how many samples were summed into the gradients */
    step(lr, k = 1, wd = 0) {
      const t = ++this.t, b1 = 0.9, b2 = 0.999, c1 = 1 - b1 ** t, c2 = 1 - b2 ** t;
      for (const p of this.params) for (let i = 0; i < p.d.length; i++) { const g = p.g[i] / k; p.m[i] = b1 * p.m[i] + (1 - b1) * g; p.v[i] = b2 * p.v[i] + (1 - b2) * g * g; p.d[i] -= lr * (p.m[i] / c1 / (Math.sqrt(p.v[i] / c2) + 1e-7) + wd * p.d[i]); p.g[i] = 0; }
    }
    /* weights as text: 8 bits per weight, one scale per tensor */
    save() { return this.params.map((p) => { let m = 1e-9; for (const v of p.d) m = Math.max(m, Math.abs(v)); let s = ''; for (const v of p.d) s += String.fromCharCode(Math.round((v / m) * 127) + 128); return [+m.toPrecision(5), btoa(s)]; }); }
    load(a) { a.forEach(([m, s], k) => { const b = atob(s), d = this.params[k].d; for (let i = 0; i < d.length; i++) d[i] = ((b.charCodeAt(i) - 128) / 127) * m; }); return this; }
  }

  /* U-Net: ch lists the channels per level, two = two convolutions per level.
     net.taps names the interesting feature maps so that a demo can show them. */
  function unet(ci, h, w, co, ch, o = {}) {
    const net = new Net(ci, h, w, o.seed), two = o.two, taps = (net.taps = []), L = ch.length - 1, enc = [];
    const block = (a, c, name) => { let b = net.relu(net.conv(a, c)); if (two) b = net.relu(net.conv(b, c)); taps.push([name, b]); return b; };
    let a = net.x;
    for (let l = 0; l < L; l++) { a = block(a, ch[l], 'e' + l); enc.push(a); a = net.pool(a); }
    a = block(a, ch[L], 'b');
    for (let l = L - 1; l >= 0; l--) { a = net.up(a); if (!o.noskip) a = net.cat(a, enc[l]); a = block(a, ch[l], 'd' + l); }
    net.conv(a, co, 1, o.out == null ? 0.3 : o.out); return net;
  }

  /* ---------- losses: each writes d(loss)/d(output) and returns the loss ---------- */
  const sig = (x) => 1 / (1 + Math.exp(-x));
  /* two classes, one output map. kind: 'ce' | 'dice' | 'both' */
  function binary(net, y, kind) {
    const o = net.out.d, g = net.zero(), n = o.length; let ce = 0, I = 0, P = 0, Y = 0; const p = (net._p = net._p || new F(n));
    for (let i = 0; i < n; i++) { p[i] = sig(o[i]); ce += Math.log(1 + Math.exp(-Math.abs(o[i]))) + Math.max(o[i], 0) - o[i] * y[i]; I += p[i] * y[i]; P += p[i]; Y += y[i]; }
    ce /= n; const D = (2 * I + 1) / (P + Y + 1), a = kind === 'dice' ? 0 : 1, b = kind === 'ce' ? 0 : 1;
    for (let i = 0; i < n; i++) g[i] = (a * (p[i] - y[i])) / n - b * ((2 * y[i] - D) / (P + Y + 1)) * p[i] * (1 - p[i]);
    return a * ce + b * (1 - D);
  }
  /* many classes: softmax, cross-entropy and mean soft Dice. y holds class numbers */
  function multi(net, y, wt) {
    const { c, h, w, d } = net.out, n = h * w, g = net.zero(), p = (net._p = net._p || new F(c * n)); softmax(net, p); let ce = 0, W = 0;
    for (let i = 0; i < n; i++) { const k = y[i], u = wt ? wt[k] : 1; W += u; ce -= u * Math.log(p[k * n + i] + 1e-7); } ce /= W; void d;
    const G = (net._dg = net._dg || new F(c * n)); let dl = 0, used = 0;
    for (let q = 0; q < c; q++) { let I = 0, P = 0, Y = 0; for (let i = 0; i < n; i++) { const v = p[q * n + i], t = y[i] === q ? 1 : 0; I += v * t; P += v; Y += t; } const D = (2 * I + 1) / (P + Y + 1); dl += 1 - D; used++; for (let i = 0; i < n; i++) G[q * n + i] = -((y[i] === q ? 2 : 0) - D) / (P + Y + 1) / c; }
    for (let i = 0; i < n; i++) { let m = 0; for (let q = 0; q < c; q++) m += G[q * n + i] * p[q * n + i]; const u = (wt ? wt[y[i]] : 1) / W; for (let q = 0; q < c; q++) { const v = p[q * n + i]; g[q * n + i] = u * (v - (y[i] === q ? 1 : 0)) + v * (G[q * n + i] - m); } }
    return ce + dl / used;
  }
  function softmax(net, p) { const { c, h, w, d } = net.out, n = h * w; for (let i = 0; i < n; i++) { let m = -1e9, s = 0; for (let q = 0; q < c; q++) m = Math.max(m, d[q * n + i]); for (let q = 0; q < c; q++) s += p[q * n + i] = Math.exp(d[q * n + i] - m); for (let q = 0; q < c; q++) p[q * n + i] /= s; } return p; }
  function argmax(net, out) { const { c, h, w, d } = net.out, n = h * w; for (let i = 0; i < n; i++) { let b = 0; for (let q = 1; q < c; q++) if (d[q * n + i] > d[b * n + i]) b = q; out[i] = b; } return out; }

  /* spatial transformer: pull `mov` through the displacement field u (two maps, in pixels). Returns the warped image and its slopes. */
  function warp(mov, u, h, w, out, gx, gy) {
    const n = h * w;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const X = Math.min(w - 1.001, Math.max(0, x + u[i])), Y = Math.min(h - 1.001, Math.max(0, y + u[n + i])), a = X | 0, b = Y | 0, f = X - a, q = Y - b, k = b * w + a, p0 = mov[k], p1 = mov[k + 1], p2 = mov[k + w], p3 = mov[k + w + 1];
      out[i] = (p0 * (1 - f) + p1 * f) * (1 - q) + (p2 * (1 - f) + p3 * f) * q; if (gx) { gx[i] = (p1 - p0) * (1 - q) + (p3 - p2) * q; gy[i] = (p2 - p0) * (1 - f) + (p3 - p1) * f; }
    } return out;
  }
  /* unsupervised registration loss: mean squared difference + λ · roughness of the field */
  function regLoss(net, A, M, lam, tmp) {
    const { h, w, d } = net.out, n = h * w, g = net.zero(), T = tmp || (net._w = net._w || [0, 1, 2].map(() => new F(n))); warp(M, d, h, w, T[0], T[1], T[2]); let s = 0, r = 0;
    for (let i = 0; i < n; i++) { const e = T[0][i] - A[i]; s += e * e; g[i] = (2 * e * T[1][i]) / n; g[n + i] = (2 * e * T[2][i]) / n; }
    const k = (2 * lam) / n; for (let c = 0; c < 2; c++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = c * n + y * w + x; if (x < w - 1) { const e = d[i + 1] - d[i]; r += e * e; g[i + 1] += k * e; g[i] -= k * e; } if (y < h - 1) { const e = d[i + w] - d[i]; r += e * e; g[i + w] += k * e; g[i] -= k * e; } }
    return { sim: s / n, reg: r / n };
  }
  SI.nn = { Net, unet, binary, multi, softmax, argmax, warp, regLoss, sig };
})();
