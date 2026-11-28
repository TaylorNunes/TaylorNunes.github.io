(() => {
const NS = 'http://www.w3.org/2000/svg';
const W = 1440, H = 220;
const svg = document.getElementById('art');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rand = rng(11);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map(s => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
const f1 = v => v.toFixed(1);
const D2R = Math.PI / 180;

/* ---------- Leaf shapes (stem at 0,0, blade pointing up) ---------- */
// Build a symmetric leaf from the right half: a list of cubic segments [c1x,c1y,c2x,c2y,x,y]
// running from the stem up to the tip at x = 0.
function mirrorLeaf(start, segs) {
  let d = `M${-start[0]} 0L${start[0]} 0L${start[0]} ${start[1]}`;
  segs.forEach(s => d += `C${s.join(' ')}`);
  const pts = [start, ...segs.map(s => [s[4], s[5]])];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], p = pts[i];
    d += `C${-s[2]} ${s[3]} ${-s[0]} ${s[1]} ${-p[0]} ${p[1]}`;
  }
  return d + 'Z';
}
// A symmetric leaf from the right half as straight edges, stem to tip
function mirrorPoly(pts) {
  const r = pts.map(p => `${p[0]} ${p[1]}`), l = [...pts].reverse().slice(1, -1).map(p => `${-p[0]} ${p[1]}`);
  return `M${-pts[0][0]} ${pts[0][1]}L${r.join('L')}L${l.join('L')}Z`;
}
const LEAF = {
  maple: mirrorPoly([[0.6, 0], [0.6, -3.2], [2.6, -2.6], [4.2, -4.2], [8.4, -3.6], [6.6, -6], [9.6, -7.2], [8.6, -8.4], [10, -11.6],
    [6.6, -10.4], [6.2, -12.4], [4, -11.8], [3.6, -15.4], [2, -14.4], [0, -19.5]]),
  oak: mirrorLeaf([0.6, -2.4], [
    [4.8, -1.6, 6.8, -4, 3.8, -5.2],
    [7.4, -5, 8.2, -8.8, 4.8, -9.2],
    [8, -9.4, 8, -13, 4.6, -13.2],
    [7, -13.4, 6.4, -16.8, 3.2, -16.8],
    [5, -17.2, 3.8, -21, 0, -21],
  ]),
  sycamore: mirrorLeaf([0.6, -2.6], [
    [2, -1.4, 5, -1.6, 7, -3],
    [8, -3.6, 9, -4.2, 9.6, -4.6],
    [9, -6, 7.6, -7, 7, -8],
    [8.6, -9, 10.4, -11, 11.4, -12.4],
    [9, -12.6, 6.4, -12.4, 5, -13.2],
    [4.6, -16, 2, -19.6, 0, -22],
  ]),
};
// darker veins drawn over each leaf, like the midrib in the reference drawing
const VEIN = {
  maple: 'M0 0L0-17.5M0-4.5L7.6-10.4M0-4.5L-7.6-10.4M0-3.4L6.8-4.2M0-3.4L-6.8-4.2',
  oak: 'M0 0L0-19.5M0-7L4.6-9.4M0-7L-4.6-9.4M0-11L5-13M0-11L-5-13',
  sycamore: 'M0 0L0-20M0-3L9.8-11.4M0-3L-9.8-11.4M0-2.6L8-4.2M0-2.6L-8-4.2',
};
const LEAF_LEN = { maple: 19.5, oak: 21, sycamore: 22 };

/* ---------- Palettes ---------- */
const PAL = {
  maple: {
    flower: ['#c8483a', '#b33a34', '#d9604a'],
    spring: ['#9ccf62', '#8cc556', '#aad66f'],
    summer: ['#4f9846', '#5aa24c', '#62a952'],
    autumn: ['#e0482a', '#e8722a', '#f0a030', '#d43a26', '#f2b23a'],
  },
  oak: {
    spring: ['#a6cf6a', '#98c45c', '#b2d677'],
    summer: ['#4b8f3c', '#55993f', '#437f36'],
    autumn: ['#a8642a', '#8f5226', '#b87a34', '#c08a3a'],
  },
  sycamore: {
    spring: ['#b4d872', '#a6cf64', '#bfdd80'],
    summer: ['#6aaa3e', '#78b446', '#629f3a'],
    autumn: ['#e6b83e', '#d9a23a', '#c8963a', '#e9c65a'],
  },
  pine: ['#245f36', '#2a6a3d', '#21562f'],
};
const BARK = '#6b4428', SNOW = '#c3d1de';

/* ---------- Scene: just the trees, on the page background ---------- */
const defs = el('defs', {}, svg);
for (const k in LEAF) {
  const g = el('g', { id: 'leaf-' + k }, defs);
  el('path', { d: LEAF[k] }, g);
  el('path', { d: VEIN[k], fill: 'none', stroke: 'rgba(30,40,20,.28)', 'stroke-width': .55, 'stroke-linecap': 'round' }, g);
}
const GROUND = 200;
const treesG = el('g', {}, svg);
// a single line for the ground, drawn over the foot of each trunk
const groundLine = () => el('line', { x1: -400, y1: GROUND, x2: W + 400, y2: GROUND, stroke: '#8a7660', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, svg);

/* ---------- Trees ---------- */
const TREES = window.__TREES || [
  { x: 230,  y: GROUND, h: 150, type: 'maple' },
  { x: 560,  y: GROUND, h: 156, type: 'oak' },
  { x: 900,  y: GROUND, h: 152, type: 'sycamore' },
  { x: 1250, y: GROUND, h: 165, type: 'pine' },
];
const leaves = [], snowBits = [];
// Small leaves grow along every limb: one every GROWTH.step of the tree's height, starting GROWTH.from
// of the way along the limb, each GROWTH.size times the leaf length in the reference drawing
const GROWTH = { step: .034, size: .34, from: .22 };

/* Each tree is traced from a reference drawing. Coordinates are in the drawing's pixels:
   `base` is the foot of the trunk, `top` the highest point, and everything is scaled so the
   tree is t.h tall with its trunk at t.x, t.y.
   limbs: [width at start, width at end, [x,y], [x,y], ...]
   leafLen: the length of one leaf in the reference drawing's pixels */
const TRACE = {
  maple: {
    base: [355, 850], top: 30, leafLen: 150,
    limbs: [
      [22, 20, [355, 850], [355, 600]],
      [18, 12, [355, 600], [355, 440], [368, 300]],
      [11, 8, [368, 300], [345, 250], [335, 210], [340, 150]],
      [9, 6, [345, 255], [300, 210], [250, 175]],
      [9, 6, [370, 275], [410, 220], [450, 180]], [6, 5, [400, 232], [392, 200]],
      [11, 7, [355, 440], [300, 375], [250, 330], [170, 290]], [7, 5, [285, 360], [275, 320]], [6, 5, [215, 330], [178, 330]],
      [10, 7, [360, 410], [430, 360], [490, 320], [545, 265]], [6, 5, [505, 318], [550, 322]], [6, 5, [430, 360], [425, 320]],
      [12, 7, [350, 600], [300, 545], [255, 490], [130, 425]], [7, 5, [255, 490], [190, 500]], [6, 5, [248, 470], [238, 440]], [6, 5, [300, 550], [270, 545]],
      [12, 7, [358, 600], [440, 505], [500, 470], [580, 395]], [7, 5, [500, 475], [555, 475]], [6, 5, [440, 525], [485, 530]], [6, 5, [445, 500], [440, 465]],
    ],
  },
  oak: {
    base: [362, 860], top: 25, leafLen: 140,
    limbs: [
      [24, 20, [362, 860], [362, 530]],
      [14, 9, [370, 620], [430, 560], [470, 540], [510, 540]], [8, 6, [510, 540], [590, 550]], [6, 5, [505, 540], [520, 515]], [6, 5, [495, 550], [515, 575]],
      [18, 12, [362, 530], [400, 460], [385, 380], [345, 290]],
      [10, 7, [345, 290], [300, 250], [260, 240], [200, 235]], [7, 5, [265, 240], [255, 205]],
      [9, 6, [345, 290], [355, 240], [345, 210], [320, 165]], [7, 5, [352, 215], [385, 185]],
      [10, 7, [390, 385], [410, 330], [460, 295], [510, 280]], [7, 5, [455, 300], [465, 260], [480, 225]],
      [11, 7, [398, 465], [440, 445], [520, 425], [560, 385], [595, 355]], [7, 5, [520, 425], [600, 420]], [6, 5, [440, 445], [445, 425]],
      [14, 9, [355, 530], [300, 470], [260, 465], [230, 460]],
      [10, 7, [300, 465], [240, 390], [200, 360], [160, 355], [125, 370]], [7, 5, [160, 355], [135, 330]], [6, 5, [210, 360], [205, 340]],
      [7, 6, [290, 455], [295, 415]],
      [8, 6, [235, 460], [205, 490], [155, 515]], [6, 5, [240, 470], [230, 515]], [6, 5, [230, 460], [200, 445]],
    ],
  },
  sycamore: {
    base: [315, 860], top: 25, leafLen: 160,
    limbs: [
      [22, 18, [315, 860], [315, 510]],
      [14, 7, [320, 625], [380, 555], [440, 470], [480, 440], [540, 435]], [8, 6, [480, 440], [520, 395], [545, 355]],
      [6, 5, [455, 455], [445, 405]], [6, 5, [410, 525], [440, 520], [465, 522]],
      [14, 7, [315, 510], [270, 460], [230, 440], [175, 425], [130, 405]],
      [9, 6, [235, 440], [225, 385], [205, 300], [185, 210]], [7, 5, [215, 330], [150, 290]],
      [6, 5, [190, 445], [175, 470]], [6, 5, [232, 372], [252, 362]],
      [14, 10, [315, 500], [340, 420], [365, 340]],
      [9, 7, [365, 340], [330, 255], [340, 160]], [7, 5, [330, 255], [290, 225], [258, 190]],
      [9, 7, [365, 340], [420, 265], [470, 215]], [6, 5, [420, 265], [425, 215]],
    ],
  },
  // tiers: [y of the tier's top at the trunk, half width, how far the tips droop]
  pine: {
    base: [250, 830], top: 25,
    tiers: [[80, 75, 25], [140, 120, 45], [210, 178, 80], [315, 212, 95], [420, 232, 100], [525, 232, 95]],
  },
};

// A tapered limb: a filled shape between two points, with a round end so joints look smooth
function limbSeg(parent, ax, ay, bx, by, w0, w1) {
  let tx = bx - ax, ty = by - ay; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
  const a = w0 / 2, b = w1 / 2;
  el('path', { d: `M${f1(ax - ty * a)} ${f1(ay + tx * a)}L${f1(bx - ty * b)} ${f1(by + tx * b)}A${f1(b)} ${f1(b)} 0 0 0 ${f1(bx + ty * b)} ${f1(by - tx * b)}L${f1(ax + ty * a)} ${f1(ay - tx * a)}Z`, fill: BARK }, parent);
}

// The traced branches start roughly where they meet their parent. Move each start onto the nearest
// point of the centre line of the branch it grows from, so no branch floats free.
function attachLimbs(limbs) {
  const out = limbs.map(l => [l[0], l[1], ...l.slice(2).map(p => [...p])]);
  out.forEach((l, i) => {
    if (!i) return;                                   // the trunk grows from the ground
    const q = l[2]; let best = Infinity, at = q;
    out.forEach((m, j) => {
      if (j >= i) return;                             // parents are listed before their branches
      for (let n = 2; n < m.length - 1; n++) {
        const a = m[n], b = m[n + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        const u = L2 ? clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2) : 0;
        const p = [a[0] + dx * u, a[1] + dy * u], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d < best) { best = d; at = p; }
      }
    });
    l[2] = at;
  });
  return out;
}

function growTree(t, sg) {
  const T = TRACE[t.type], { x, y, h } = t, k = h / (T.base[1] - T.top);
  const limbs = attachLimbs(T.limbs);
  const P = ([X, Y]) => [x + (X - T.base[0]) * k, y + (Y - T.base[1]) * k];
  const branchG = el('g', {}, sg), snowG = el('g', {}, sg), leafG = el('g', {}, sg);
  limbs.forEach(([w0, w1, ...pts]) => {
    const p = pts.map(P), n = p.length - 1;
    for (let i = 0; i < n; i++) {
      const wa = (w0 + (w1 - w0) * i / n) * k, wb = (w0 + (w1 - w0) * (i + 1) / n) * k;
      limbSeg(branchG, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], wa, wb);
      const ang = Math.atan2(p[i + 1][0] - p[i][0], p[i][1] - p[i + 1][1]) / D2R;
      if (Math.abs(ang) > 30 && Math.abs(ang) < 120)   // snow settles on limbs that aren't too steep
        snowBits.push(el('path', { d: `M${f1(p[i][0])} ${f1(p[i][1] - wa * .5)}L${f1(p[i + 1][0])} ${f1(p[i + 1][1] - wb * .5)}`, fill: 'none', stroke: SNOW, 'stroke-width': f1(Math.max(.8, wb * .6)), 'stroke-linecap': 'round' }, snowG));
    }
  });
  const len = LEAF_LEN[t.type], s = T.leafLen * k / len * GROWTH.size;
  const add = (px, py, rot, sc) => {
    const node = el('use', { href: '#leaf-' + t.type, class: 'leafu' }, leafG);
    leaves.push({ node, type: t.type, px, py, rot, s: sc, u: rand(), c: rand(), c2: rand(), dark: rand() < .3, k: -1 });
  };
  limbs.slice(1).forEach(([w0, w1, ...pts]) => {
    // small leaves along each limb, alternating sides, plus one at the tip
    const p = pts.map(P), seg = [];
    let total = 0;
    for (let i = 0; i < p.length - 1; i++) { const d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); seg.push([total, d, i]); total += d; }
    const at = dd => { const [t0, d, i] = seg.find(([t0, d]) => dd <= t0 + d + 1e-6) || seg[seg.length - 1]; const f = Math.min(1, (dd - t0) / d);
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f, Math.atan2(p[i + 1][0] - p[i][0], p[i][1] - p[i + 1][1]) / D2R]; };
    const place = (qx, qy, ang, sc) => add(qx + Math.sin(ang * D2R) * len * sc / 2, qy - Math.cos(ang * D2R) * len * sc / 2, ang, sc);
    let side = rand() < .5 ? -1 : 1;
    for (let dd = total * GROWTH.from; dd < total - 1; dd += GROWTH.step * h * (.8 + rand() * .4)) {
      const [qx, qy, dir] = at(dd);
      place(qx, qy, dir + side * (40 + rand() * 25), s * (.8 + rand() * .4)); side = -side;
    }
    const [tx, ty, dir] = at(total);
    place(tx, ty, dir + (rand() - .5) * 20, s * (.95 + rand() * .2));
  });
}

/* Pine: a straight trunk to the tip; each tier is a pair of drooping branches with long needle
   strands hanging from their undersides and short ones along the top */
function needle(parent, x0, y0, ang, len, w, fill) {
  const ex = x0 + Math.sin(ang * D2R) * len, ey = y0 - Math.cos(ang * D2R) * len;
  const nx = Math.cos(ang * D2R) * w / 2, ny = Math.sin(ang * D2R) * w / 2;
  const mx = (x0 + ex) / 2, my = (y0 + ey) / 2;
  el('path', { d: `M${f1(x0 - nx)} ${f1(y0 - ny)}Q${f1(mx - nx * 1.2)} ${f1(my - ny * 1.2)} ${f1(ex)} ${f1(ey)}Q${f1(mx + nx * 1.2)} ${f1(my + ny * 1.2)} ${f1(x0 + nx)} ${f1(y0 + ny)}Z`, fill }, parent);
}
function growPine(t, sg) {
  const T = TRACE.pine, { x, y, h } = t, k = h / (T.base[1] - T.top);
  const Y = v => y + (v - T.base[1]) * k;
  const trunkG = el('g', {}, sg), needleG = el('g', {}, sg), snowG = el('g', {}, sg);
  el('path', { d: `M${f1(x - 11 * k)} ${y}L${f1(x - 5 * k)} ${f1(y - h + 30 * k)}L${f1(x + 5 * k)} ${f1(y - h + 30 * k)}L${f1(x + 11 * k)} ${y}Z`, fill: BARK }, trunkG);
  const col = PAL.pine[0], dark = mix(col, '#14251a', .25);
  const tier = (ty, hw, drop, side) => {
    // the branch arcs out and droops toward its tip
    const S = [x, Y(ty)], C = [x + side * hw * .45 * k, Y(ty + drop * .2)], E = [x + side * hw * k, Y(ty + drop)];
    const at = s => { const u = 1 - s; return [u * u * S[0] + 2 * u * s * C[0] + s * s * E[0], u * u * S[1] + 2 * u * s * C[1] + s * s * E[1]]; };
    const dir = s => { const u = 1 - s; return Math.atan2(2 * u * (C[0] - S[0]) + 2 * s * (E[0] - C[0]), -(2 * u * (C[1] - S[1]) + 2 * s * (E[1] - C[1]))) / D2R; };
    const n = Math.max(3, Math.round(hw / 26));
    for (let i = 1; i <= n; i++) {
      const s = i / (n + .4), [px, py] = at(s), a = dir(s), L = (100 - 45 * s) * k * Math.min(1, hw / 120 + .3);
      needle(needleG, px, py, a + side * 42, L, 12 * k, dark);       // long strand hanging below
      needle(needleG, px, py, a - side * 30, L * .45, 11 * k, col);  // short needles on top
    }
    // the branch itself, thick at the trunk and fading to a point
    const p = [0, .25, .5, .75, 1].map(at);
    let d = '', w0 = 15 * k * Math.min(1, hw / 150 + .4);
    p.forEach(([px, py], i) => { const w = w0 * (1 - i / 4) + .4, a = dir(i / 4) * D2R; d += `${i ? 'L' : 'M'}${f1(px - Math.cos(a) * w / 2)} ${f1(py - Math.sin(a) * w / 2)}`; });
    [...p].reverse().forEach(([px, py], j) => { const i = 4 - j, w = w0 * (1 - i / 4) + .4, a = dir(i / 4) * D2R; d += `L${f1(px + Math.cos(a) * w / 2)} ${f1(py + Math.sin(a) * w / 2)}`; });
    el('path', { d: d + 'Z', fill: col }, needleG);
    snowBits.push(el('path', { d: `M${f1(S[0])} ${f1(S[1] - w0 * .45)}Q${f1(C[0])} ${f1(C[1] - w0 * .45)} ${f1(E[0])} ${f1(E[1] - .6)}`, fill: 'none', stroke: SNOW, 'stroke-width': f1(w0 * .7), 'stroke-linecap': 'round' }, snowG));
  };
  T.tiers.forEach(([ty, hw, drop]) => [-1, 1].forEach(side => tier(ty, hw, drop, side)));
  // the tuft at the very top
  [-14, 0, 14].forEach(a => needle(needleG, x, Y(T.top + 70), a, 70 * k, 12 * k, col));
}

TREES.forEach((t, ti) => {
  rand = rng(101 + ti * 7919);   // each tree has its own fixed shape
  const g = el('g', {}, treesG);
  const sg = el('g', { class: 'sway ' + ['', 'b', 'c'][ti % 3], style: `transform-origin:${t.x}px ${t.y}px` }, g);
  if (t.type === 'pine') growPine(t, sg); else growTree(t, sg);
});
groundLine();
rand = rng(5);

/* ---------- Season state ---------- */
function autoSeason(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth();
  let s, a, b;
  if (m >= 2 && m <= 4) { s = 'spring'; a = new Date(y, 2, 1); b = new Date(y, 5, 1); }
  else if (m >= 5 && m <= 7) { s = 'summer'; a = new Date(y, 5, 1); b = new Date(y, 8, 1); }
  else if (m >= 8 && m <= 10) { s = 'autumn'; a = new Date(y, 8, 1); b = new Date(y, 11, 1); }
  else { s = 'winter'; a = m === 11 ? new Date(y, 11, 1) : new Date(y - 1, 11, 1); b = new Date(a.getFullYear() + 1, 2, 1); }
  return { season: s, p: clamp((d - a) / (b - a)) };
}
let state = autoSeason(), mode = 'auto';
const q = new URLSearchParams(location.search);
if (q.get('season')) { mode = q.get('season'); state = { season: mode, p: q.has('p') ? +q.get('p') : .5 }; }

// leaves turn unevenly through autumn, then drop
const turnAmt = (p, c2) => clamp(p * 2.3 - c2 * .9);
function leafLook(b, s, p) {
  const pal = PAL[b.type];
  if (s === 'winter') return null;
  if (s === 'summer') return { f: pick(pal.summer, b.c) };
  if (s === 'spring') {
    if (b.type === 'maple' && p < .18) return b.u < .5 ? { f: pick(pal.flower, b.c), k: .4 } : null;
    const late = b.type === 'oak' ? .12 : 0;            // oaks leaf out a little later
    const dens = .25 + .75 * clamp((p - .1 - late) * 2.2);
    return b.u < dens ? { f: pick(pal.spring, b.c), k: .45 + .55 * clamp((p - .08 - late) * 1.8) } : null;
  }
  const dens = 1 - .97 * Math.pow(p, b.type === 'oak' ? 1.8 : 1.3);  // oaks hold their leaves longer
  return b.u < dens ? { f: mix(pick(pal.summer, b.c), pick(pal.autumn, b.c), turnAmt(p, b.c2)) } : null;
}

function apply() {
  const { season: s, p } = state;

  leaves.forEach(b => {
    const L = leafLook(b, s, p);
    b.on = !!L;
    if (L) {
      const k = L.k || 1;
      if (k !== b.k) { b.node.setAttribute('transform', `translate(${f1(b.px)} ${f1(b.py)}) rotate(${b.rot.toFixed(0)}) scale(${(b.s * k).toFixed(3)}) translate(0 ${LEAF_LEN[b.type] / 2})`); b.k = k; }
      b.node.setAttribute('fill', b.dark ? mix(L.f, '#1c2a1e', .15) : L.f);
      b.col = L.f;
      b.node.style.opacity = 1;
    } else b.node.style.opacity = 0;
  });
  snowBits.forEach(n => n.style.opacity = s === 'winter' ? .95 : 0);

  document.querySelectorAll('.seasons button').forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.s === mode));
  if (prog) prog.value = p;
  const phase = p < .34 ? 'early' : p < .67 ? 'mid' : 'late';
  const note = document.getElementById('seasonNote');
  if (note) note.textContent = mode === 'auto' ? `It's ${phase} ${s} in the banner, matching today's date.` : `Showing ${phase} ${s}.`;
}

const prog = document.getElementById('prog');
document.querySelectorAll('.seasons button').forEach(btn => btn.addEventListener('click', () => {
  mode = btn.dataset.s;
  state = mode === 'auto' ? autoSeason() : { season: mode, p: mode === state.season ? state.p : .5 };
  particles.length = 0; apply();
}));
if (prog) prog.addEventListener('input', () => {
  if (mode === 'auto') mode = state.season;
  state = { season: state.season, p: +prog.value }; apply();
});
const yr = document.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();

/* ---------- Particles: falling snow ---------- */
const cv = document.getElementById('fx'), ctx = cv.getContext('2d');
const particles = [];
let k = 1, ox = 0, oy = 0, vx0 = 0, vx1 = W, dpr = 1;
function resize() {
  const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  k = Math.max(r.width / W, r.height / H); ox = (r.width - W * k) / 2; oy = r.height - H * k;
  vx0 = -ox / k; vx1 = vx0 + r.width / k;
}
addEventListener('resize', resize); resize();

const landY = () => GROUND - .8;
function spawn(s) {
  if (s === 'winter') {  } else if (s === 'winter') {
    const x = vx0 - 20 + Math.random() * (vx1 - vx0 + 40);
    particles.push({ kind: 'snow', x, y: -6 - Math.random() * 20, vy: 10 + Math.random() * 14, vx: 2, sz: .8 + Math.random() * 1.6, ph: Math.random() * 6, land: landY(x), a: .9 });
  }
}
function rate() {
  const { season: s, p } = state;
  const wide = (vx1 - vx0) / W;
  if (s === 'winter') return wide * (7 + 8 * Math.sin(Math.PI * p));
  return 0;
}
let last = performance.now(), acc = 0, visible = true;
new IntersectionObserver(e => visible = e[0].isIntersecting).observe(cv);
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (visible && !document.hidden) {
    acc += rate() * dt;
    while (acc > 1 && particles.length < 200) { spawn(state.season); acc--; }
    if (acc > 1) acc = 0;
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
    ctx.clearRect(vx0 - 50, -50, vx1 - vx0 + 100, H + 100);
    const t = now / 1000;
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      if (!q.landed) {
        q.x += (q.vx + Math.sin(t * 1.6 + q.ph) * (q.kind === 'snow' ? 6 : 16)) * dt;
        q.y += q.vy * dt; if (q.rot !== undefined) q.rot += q.vr * dt;
        if (q.y >= q.land) { q.landed = true; q.y = q.land; }
      } else {
        q.a -= dt / (q.kind === 'snow' ? 1.2 : 4);
        if (q.a <= 0) { particles.splice(i, 1); continue; }
      }
      if (q.x > vx1 + 40) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, q.a);
      if (q.kind === 'snow') {
        ctx.fillStyle = SNOW; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, 7); ctx.fill();
      } else {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.scale(q.sz, q.sz * (q.landed ? .5 : .3 + .7 * Math.abs(Math.cos(t * 2.4 + q.ph))));
        ctx.translate(0, q.half);
        ctx.fillStyle = q.col; ctx.fill(q.shape);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
apply();
// turn on the season-change fades only after the first paint, so the page never loads with black leaves
requestAnimationFrame(() => requestAnimationFrame(() => svg.closest(".scene")?.classList.add("ready")));
if (!reduce) requestAnimationFrame(frame);
})();
