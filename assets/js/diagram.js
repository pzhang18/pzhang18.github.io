/* Animated block diagrams of neural networks, as SVG. Blocks can be clicked and explained. */
(function () {
  'use strict';
  const css = (c) => `var(--${c})`;
  /* node: {id, x, y, w, h, c: colour, t: 'maps' | 'box' | 'op' | 'img', label, sub, info}
     edge: {p: [x1, y1, x2, y2, ...], c, skip, label} ; canvas 900 × spec.h */
  function diagram(host, spec, sel, pick) {
    let s = '';
    for (const e of spec.edges) {
      const P = e.p, d = 'M' + P.slice(0, 2).join(' ') + P.slice(2).reduce((a, v, i) => a + (i % 2 ? ' ' + v : 'L' + v), ''), n = P.length, a = Math.atan2(P[n - 1] - P[n - 3], P[n - 2] - P[n - 4]), x = P[n - 2], y = P[n - 1], c = css(e.c || 'muted'), q = (k) => `${(x - 10 * Math.cos(a + k)).toFixed(1)} ${(y - 10 * Math.sin(a + k)).toFixed(1)}`;
      s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round" ${e.still ? '' : 'class="flow"'} stroke-dasharray="${e.skip ? '4 7' : '15 7'}"/><path d="M${q(0.45)}L${x} ${y}L${q(-0.45)}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`; if (e.label) s += `<text x="${e.lx}" y="${e.ly}" font-size="13.5" fill="${css('muted')}" text-anchor="${e.la || 'middle'}">${e.label}</text>`;
    }
    for (const b of spec.nodes) {
      const { x, y, w, h } = b, c = css(b.c || 'blue'), on = sel === b.id, o = b.t === 'maps' ? Math.min(22, h * 0.24) : 0, ring = on ? css('ink') : 'transparent'; s += `<g role="button" tabindex="0" data-id="${b.id}" aria-label="${(b.label || b.id).replace(/<[^>]+>/g, '')}"${on ? ' aria-pressed="true"' : ''}>`;
      if (b.t === 'maps') s += `<path d="M${x} ${y}l${o} ${-o}h${w}l${-o} ${o}z" fill="${c}" opacity=".55"/><path d="M${x + w} ${y}l${o} ${-o}v${h}l${-o} ${o}z" fill="${c}" opacity=".75"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><path class="hit" d="M${x} ${y}l${o} ${-o}h${w}v${h}l${-o} ${o}h${-w}z" fill="transparent" stroke="${ring}" stroke-width="3" stroke-linejoin="round"/>`;
      else if (b.t === 'op') s += `<circle class="hit" cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2}" fill="${css('surface')}" stroke="${on ? css('ink') : c}" stroke-width="${on ? 3.5 : 2.2}"/><text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="${css('ink')}">${b.sign || '+'}</text>`;
      else s += `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${b.t === 'img' ? css('scope') : css('surface')}" stroke="${on ? css('ink') : c}" stroke-width="${on ? 3.5 : 2}"/>`;
      if (b.t === 'box' && b.label) { const L = b.label.split('|'), y0 = y + h / 2 - (L.length - 1) * 8.5 + 5; L.forEach((l, i) => (s += `<text x="${x + w / 2}" y="${y0 + i * 17}" text-anchor="middle" font-size="14" font-weight="600" fill="${css('ink')}">${l}</text>`)); }
      else if (b.t === 'img' && b.label) s += `<text x="${x + w / 2}" y="${y + h + 17}" text-anchor="middle" font-size="13.5" fill="${css('ink')}">${b.label}</text>${b.art || ''}`;
      else if (b.t === 'maps' && b.label) s += `<text x="${x + (w + o) / 2}" y="${y - o - 7}" text-anchor="middle" font-size="13.5" font-weight="600" fill="${css('ink')}">${b.label}</text>`; if (b.sub) s += `<text x="${x + (w + o) / 2}" y="${y + h + 16}" text-anchor="middle" font-size="12.5" fill="${css('muted')}">${b.sub}</text>`;
      s += '</g>';
    }
    for (const t of spec.texts || []) s += `<text x="${t[0]}" y="${t[1]}" font-size="${t[3] || 13.5}" text-anchor="${t[4] || 'middle'}" fill="${css('muted')}">${t[2]}</text>`;
    const keep = host.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.id : null; host.innerHTML = `<svg viewBox="0 0 900 ${spec.h}">${s}</svg>`;
    host.querySelectorAll('[data-id]').forEach((n) => { const go = () => pick(n.dataset.id); n.onclick = go; n.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } }; }); if (keep) { const n = host.querySelector(`[data-id="${keep}"]`); if (n) n.focus(); }
  }
  /* little pictures for input and output tiles: an abdomen in a few strokes */
  const scan = (x, y, w, h, seg) => `<g pointer-events="none"><ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w * 0.42}" ry="${h * 0.36}" fill="#5d6f7c"/><ellipse cx="${x + w * 0.38}" cy="${y + h * 0.45}" rx="${w * 0.19}" ry="${h * 0.2}" fill="${seg ? '#2f82d6' : '#8fa0ac'}"/><circle cx="${x + w * 0.32}" cy="${y + h * 0.44}" r="${h * 0.06}" fill="${seg ? '#f0584a' : '#75868f'}"/><circle cx="${x + w * 0.5}" cy="${y + h * 0.68}" r="${h * 0.08}" fill="${seg ? '#e2c878' : '#dfe8ee'}"/><ellipse cx="${x + w * 0.72}" cy="${y + h * 0.5}" rx="${w * 0.06}" ry="${h * 0.14}" fill="${seg ? '#9670d6' : '#8fa0ac'}"/></g>`;
  const input = (x = 14, y = 62, w = 92, h = 74) => ({ id: 'in', x, y, w, h, t: 'img', c: 'line', label: 'scan', art: scan(x, y, w, h), info: '<strong>Input.</strong> A slice, or a 3D patch, with normalised brightness and a common voxel size.' });
  const output = (x = 794, y = 62, w = 92, h = 74) => ({ id: 'out', x, y, w, h, t: 'img', c: 'line', label: 'label map', art: scan(x, y, w, h, 1), info: '<strong>Output.</strong> One score per class for every pixel. The highest score becomes the label.' });

  /* U-shaped networks: L levels, options for what sits on the shortcuts and inside the blocks */
  function ushape(o = {}) {
    const L = o.L || 3, nodes = [input()], edges = [], X0 = 136, X1 = 660, H = 360, hh = [96, 66, 44, 28, 20], ww = [16, 24, 34, 46, 58], ys = (l) => 58 + [0, 88, 168, 244, 300][l] * (L === 3 ? 1 : 0.9), ch = o.ch || [64, 128, 256, 512], step = (X1 - X0) / (2 * L);
    const info = o.info || {}; for (let l = 0; l <= L; l++) nodes.push({ id: l === L ? 'b' : 'e' + l, x: X0 + l * step, y: ys(l), w: ww[l], h: hh[l], t: 'maps', c: l === L ? 'orange' : 'blue', label: String(ch[l]), info: l === L ? info.b : info.e });
    for (let l = L - 1; l >= 0; l--) nodes.push({ id: 'd' + l, x: X1 - l * step + 20, y: ys(l), w: ww[l], h: hh[l], t: 'maps', c: 'aqua', label: String(ch[l]), info: info.d }); const N = Object.fromEntries(nodes.map((n) => [n.id, n])), off = (n) => Math.min(22, n.h * 0.24); edges.push({ p: [110, 99, X0 - 6, 99] });
    for (let l = 0; l < L; l++) { const a = N['e' + l], b = N[l + 1 === L ? 'b' : 'e' + (l + 1)]; edges.push({ p: [a.x + a.w / 2, a.y + a.h + 6, a.x + a.w / 2, b.y + b.h * 0.5, b.x - 7, b.y + b.h * 0.5] }); const c = N[l + 1 === L ? 'b' : 'd' + (l + 1)], d = N['d' + l]; edges.push({ p: [c.x + c.w + off(c) + 5, c.y + c.h * 0.4, d.x + d.w / 2, c.y + c.h * 0.4, d.x + d.w / 2, d.y + d.h + 7] }); const y = a.y + a.h * 0.42; if (o.gate) { const gx = d.x - 66; nodes.push({ id: 'g' + l, x: gx, y: y - 15, w: 30, h: 30, t: 'op', c: 'orange', sign: '×', info: info.g }); edges.push({ p: [a.x + a.w + off(a) + 6, y, gx - 5, y], skip: 1, c: 'blue' }, { p: [gx + 34, y, d.x - 7, y], skip: 1, c: 'blue' }, { p: [c.x + c.w / 2 + 8, c.y - off(c) - 24, gx + 15, c.y - off(c) - 24, gx + 15, y + 20], c: 'orange', skip: 1 }); } else edges.push({ p: [a.x + a.w + off(a) + 6, y, d.x - 7, y], skip: 1, c: 'blue', label: l === 0 ? o.skipLabel || 'copied across (skip connection)' : null, lx: (a.x + d.x) / 2 + 20, ly: y - 9 }); }
    if (o.res) for (const n of nodes.filter((q) => q.t === 'maps')) edges.push({ p: [n.x - 9, n.y + n.h + 3, n.x - 9, n.y + n.h + 13, n.x + n.w + 9, n.y + n.h + 13, n.x + n.w + 9, n.y + n.h + 2], c: 'orange', still: 1 }); edges.push({ p: [N.d0.x + N.d0.w + off(N.d0) + 6, 99, 789, 99] }); nodes.push(output()); return { h: H, nodes, edges };
  }
  SI.net = { diagram, ushape, input, output, scan };
})();
