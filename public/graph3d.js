// A small 3D force-directed graph drawn on a 2D canvas, in the spirit of
// Obsidian's graph view: glowing nodes on a dark field, links coloured by kind.
// Drag to turn it, scroll to zoom, hover to light up a node's neighbours, click a
// link or a node to select it. No libraries, so it runs under the app's strict
// Content-Security-Policy.
//
//   const g = graph3d(canvas, { color: (link) => '#fff', onSelect: (sel) => {} });
//   g.setData(nodes, links)   nodes: [{ id, name, hollow }], links: [{ id, a, b, directed, dashed, label }]
//   g.select({ kind: 'node' | 'link', id }) · g.start() · g.stop()

export function graph3d(canvas, { color = () => '#b8c2c0', onSelect = () => {} } = {}) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let nodes = [], links = [], byId = new Map();
  let yaw = 0.7, pitch = -0.32, dist = 560, alpha = 1;
  let W = 0, H = 0, dpr = 1, raf = 0, running = false;
  let hover = null, sel = null, drag = null, lastInput = 0, zoomed = false, cx = 0, cy0 = 0, cz = 0;

  const ro = new ResizeObserver(() => size());
  ro.observe(canvas);
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function inSphere(r) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, k = r * Math.cbrt(Math.random()), q = Math.sqrt(1 - u * u);
    return { x: k * q * Math.cos(t), y: k * u, z: k * q * Math.sin(t) };
  }
  // Positions are kept for nodes already on screen, so a refresh does not scramble the layout.
  function setData(N, L) {
    const old = byId, R = 70 * Math.cbrt(Math.max(1, N.length));
    byId = new Map();
    nodes = N.map((n) => { const o = old.get(n.id), p = o || inSphere(R); const m = { ...n, x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, deg: 0 }; byId.set(n.id, m); return m; });
    links = L.filter((l) => byId.has(l.a) && byId.has(l.b) && l.a !== l.b).map((l) => ({ ...l, s: byId.get(l.a), t: byId.get(l.b) }));
    for (const l of links) { l.s.deg++; l.t.deg++; }
    if (sel) sel = find(sel.kind, sel.id);
    if (hover) hover = find(hover.kind, hover.id);
    alpha = old.size ? Math.max(alpha, 0.35) : 1;
    if (!running) frame();
  }
  const find = (kind, id) => {
    const o = kind === 'node' ? byId.get(id) : links.find((l) => String(l.id) === String(id));
    return o ? { kind, id: o.id, o } : null;
  };

  // One step of the layout: nodes repel, links pull to a rest length, everything drifts to the centre.
  function tick() {
    if (alpha < 0.003) return;
    const n = nodes.length;
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 250000) continue;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; dz = Math.random() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2), f = (1400 * alpha) / d2;
        dx /= d; dy /= d; dz /= d;
        a.vx -= dx * f; a.vy -= dy * f; a.vz -= dz * f; b.vx += dx * f; b.vy += dy * f; b.vz += dz * f;
      }
    }
    for (const l of links) {
      const a = l.s, b = l.t;
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const f = (d - 80) * 0.05 * alpha; dx /= d; dy /= d; dz /= d;
      a.vx += dx * f; a.vy += dy * f; a.vz += dz * f; b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f;
    }
    for (const p of nodes) {
      p.vx -= p.x * 0.006 * alpha; p.vy -= p.y * 0.006 * alpha; p.vz -= p.z * 0.006 * alpha;
      p.vx *= 0.8; p.vy *= 0.8; p.vz *= 0.8;
      p.x += p.vx; p.y += p.vy; p.z += p.vz;
    }
    alpha *= 0.988;
  }

  // Camera: turn by yaw (around the vertical axis), then pitch, then perspective.
  // The camera looks at the middle of the graph and, until the user zooms, keeps
  // the whole graph filling the view.
  function fit() {
    if (!nodes.length) return;
    let x = 0, y = 0, z = 0;
    for (const p of nodes) { x += p.x; y += p.y; z += p.z; }
    x /= nodes.length; y /= nodes.length; z /= nodes.length;
    cx += (x - cx) * 0.1; cy0 += (y - cy0) * 0.1; cz += (z - cz) * 0.1;
    if (zoomed) return;
    let r = 0;
    for (const p of nodes) r = Math.max(r, Math.hypot(p.x - cx, p.y - cy0, p.z - cz));
    const want = Math.max(220, r * 2.3 + r);
    dist += (want - dist) * 0.08;
  }
  function project() {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = Math.min(W, H) * 0.95;
    for (const p of nodes) {
      const px = p.x - cx, py = p.y - cy0, pz = p.z - cz;
      const x = px * cy - pz * sy, z1 = px * sy + pz * cy;
      const y = py * cp - z1 * sp, z = py * sp + z1 * cp;
      const depth = z + dist;
      p.sc = depth > 20 ? f / depth : 0;
      p.sx = W / 2 + x * p.sc; p.sy = H / 2 + y * p.sc; p.depth = depth;
      p.r = (5 + Math.min(p.deg, 8) * 1.1) * p.sc * dist / f;
    }
  }

  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`; };
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    bg.addColorStop(0, '#203637'); bg.addColorStop(1, '#0f1a1b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!nodes.length) return;
    project();
    let zmin = Infinity, zmax = -Infinity;
    for (const p of nodes) { zmin = Math.min(zmin, p.depth); zmax = Math.max(zmax, p.depth); }
    const far = (z) => (zmax > zmin ? (z - zmin) / (zmax - zmin) : 0);
    // Hovering or selecting a node dims everything not linked to it, as in Obsidian.
    const fo = hover && hover.kind === 'node' ? hover.o : sel && sel.kind === 'node' ? sel.o : null;
    const near = new Set(); if (fo) { near.add(fo); for (const l of links) { if (l.s === fo) near.add(l.t); if (l.t === fo) near.add(l.s); } }
    const hotLink = (l) => (hover && hover.o === l) || (sel && sel.o === l);

    const L = links.filter((l) => l.s.sc && l.t.sc).sort((x, y) => (y.s.depth + y.t.depth) - (x.s.depth + x.t.depth));
    for (const l of L) {
      const hot = hotLink(l), dim = fo && l.s !== fo && l.t !== fo;
      const a = (l.dashed ? 0.6 : 0.95) * (1 - 0.55 * far((l.s.depth + l.t.depth) / 2)) * (dim ? 0.12 : 1);
      const c = color(l);
      ctx.strokeStyle = rgba(c, hot ? 1 : a);
      ctx.lineWidth = hot ? 3.2 : fo && !dim ? 2 : 1.4;
      ctx.setLineDash(l.dashed ? [6, 5] : []);
      ctx.shadowColor = hot ? rgba(c, 0.9) : 'transparent'; ctx.shadowBlur = hot ? 12 : 0;
      ctx.beginPath(); ctx.moveTo(l.s.sx, l.s.sy); ctx.lineTo(l.t.sx, l.t.sy); ctx.stroke();
      if (l.directed) {
        // An arrowhead part of the way along, pointing from a to b.
        const t = 0.6, mx = l.s.sx + (l.t.sx - l.s.sx) * t, my = l.s.sy + (l.t.sy - l.s.sy) * t, ang = Math.atan2(l.t.sy - l.s.sy, l.t.sx - l.s.sx), k = hot ? 9 : 7;
        ctx.setLineDash([]); ctx.fillStyle = rgba(c, hot ? 1 : a);
        ctx.beginPath(); ctx.moveTo(mx + Math.cos(ang) * k, my + Math.sin(ang) * k);
        ctx.lineTo(mx + Math.cos(ang + 2.5) * k, my + Math.sin(ang + 2.5) * k); ctx.lineTo(mx + Math.cos(ang - 2.5) * k, my + Math.sin(ang - 2.5) * k); ctx.fill();
      }
    }
    ctx.setLineDash([]); ctx.shadowBlur = 0;

    const P = nodes.filter((p) => p.sc).sort((x, y) => y.depth - x.depth);
    for (const p of P) {
      const t = far(p.depth), dim = fo && !near.has(p), focus = (sel && sel.o === p) || (hover && hover.o === p);
      const a = (1 - 0.5 * t) * (dim ? 0.2 : 1);
      ctx.shadowColor = focus ? 'rgba(255,255,255,.9)' : 'rgba(232,228,218,.55)'; ctx.shadowBlur = focus ? 22 : 10;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(2, p.r * (focus ? 1.35 : 1)), 0, Math.PI * 2);
      if (p.hollow) { ctx.fillStyle = `rgba(15,26,27,${a})`; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = `rgba(232,228,218,${a})`; ctx.stroke(); }
      else { ctx.fillStyle = focus ? `rgba(255,255,255,${a})` : `rgba(226,221,208,${a})`; ctx.fill(); }
      ctx.shadowBlur = 0;
      const fs = Math.max(10, Math.min(15, 12.5 * p.sc * dist / (Math.min(W, H) * 0.95)));
      ctx.font = `${focus ? 600 : 500} ${fs}px "DM Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = `rgba(240,236,226,${focus ? 1 : a * 0.85})`;
      ctx.fillText(p.name, p.sx, p.sy + p.r + 5);
    }

    // The hovered or selected link's label, in a pill at its middle.
    const lab = (hover && hover.kind === 'link' && hover.o) || (sel && sel.kind === 'link' && sel.o);
    if (lab && lab.s.sc && lab.t.sc && lab.label) {
      const mx = (lab.s.sx + lab.t.sx) / 2, my = (lab.s.sy + lab.t.sy) / 2;
      ctx.font = '500 13px "DM Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(lab.label).width + 20;
      ctx.fillStyle = 'rgba(15,26,27,.92)'; ctx.strokeStyle = rgba(color(lab), 0.9); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(mx - w / 2, my - 13, w, 26, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f3efe6'; ctx.fillText(lab.label, mx, my + 0.5);
    }
  }

  function frame() {
    tick(); fit();
    if (!drag && !(hover) && !reduce && performance.now() - lastInput > 2500) yaw += 0.0016;
    if (W && H) draw();
    if (running) raf = requestAnimationFrame(frame);
  }

  // What is under the pointer: the nearest node first, then the nearest link.
  function hit(x, y) {
    let best = null, bd = Infinity;
    for (const p of nodes) {
      if (!p.sc) continue;
      const d = Math.hypot(p.sx - x, p.sy - y);
      if (d <= Math.max(p.r, 4) + 6 && (d < bd || (best && p.depth < best.depth && d < bd + 4))) { best = p; bd = d; }
    }
    if (best) return { kind: 'node', id: best.id, o: best };
    let bl = null; bd = 7;
    for (const l of links) {
      if (!l.s.sc || !l.t.sc) continue;
      const ax = l.s.sx, ay = l.s.sy, bx = l.t.sx, by = l.t.sy, vx = bx - ax, vy = by - ay, len = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / len));
      const d = Math.hypot(ax + vx * t - x, ay + vy * t - y);
      if (d < bd) { bd = d; bl = l; }
    }
    return bl ? { kind: 'link', id: bl.id, o: bl } : null;
  }
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e); drag = { x, y, yaw, pitch, moved: false }; lastInput = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e); lastInput = performance.now();
    if (drag) {
      if (Math.abs(x - drag.x) + Math.abs(y - drag.y) > 4) drag.moved = true;
      if (drag.moved) { yaw = drag.yaw + (x - drag.x) * 0.008; pitch = Math.max(-1.45, Math.min(1.45, drag.pitch + (y - drag.y) * 0.008)); }
      canvas.style.cursor = drag.moved ? 'grabbing' : canvas.style.cursor;
      return;
    }
    hover = hit(x, y);
    canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; lastInput = performance.now();
    if (d && !d.moved) { const [x, y] = pos(e); sel = hit(x, y); onSelect(sel && { kind: sel.kind, id: sel.id }); }
    canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) hover = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); lastInput = performance.now(); zoomed = true;
    dist = Math.max(160, Math.min(3000, dist * Math.exp(e.deltaY * 0.0012)));
  }, { passive: false });

  return {
    setData,
    select(s) { sel = s ? find(s.kind, s.id) : null; },
    start() { if (running) return; running = true; size(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
