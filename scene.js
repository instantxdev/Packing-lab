// PACKING LAB – 배경 그림 (캔버스)
// 빛은 오른쪽 위에서 온다. 모든 좌표는 월드 px (app.js의 레이아웃 L 기준).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => {
  const p = hex(a), q = hex(b);
  return '#' + p.map((v, i) => Math.round(lerp(v, q[i], clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('');
};

// 부드러운 1차원 노이즈
function noise1(r) {
  const v = Array.from({ length: 256 }, () => r());
  return x => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return lerp(v[i & 255], v[(i + 1) & 255], u);
  };
}

// 월드 좌표 그대로 그릴 수 있는 캔버스 준비 (메모리 상한을 두고 해상도 결정)
function layer(el, x0, y0, x1, y1, wanted, maxPx = 7e6) {
  const w = x1 - x0, h = y1 - y0;
  const s = Math.min(wanted, Math.sqrt(maxPx / (w * h)), 8000 / Math.max(w, h));
  el.width = Math.round(w * s); el.height = Math.round(h * s);
  Object.assign(el.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: h + 'px' });
  const c = el.getContext('2d');
  c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  c.lineCap = c.lineJoin = 'round';
  return c;
}
function vgrad(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}
function glow(c, x, y, rx, ry, rgb, a) {
  c.save();
  c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.55, `rgba(${rgb},${a * .45})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/* ───────── 구름 ───────── */
export function paintClouds(els) {
  els.forEach((el, i) => {
    const r = rng(90 + i * 7), W = 520, H = 220;
    el.width = W; el.height = H;
    const c = el.getContext('2d');
    const puffs = [];
    const n = 9 + (r() * 4 | 0);
    for (let k = 0; k < n; k++) {
      const u = (k + .5) / n, arch = Math.sin(u * Math.PI);
      const R = 24 + arch * 44 * (.7 + r() * .5);
      puffs.push([60 + u * (W - 120), H * .74 - R * .55 - arch * 26 * r(), R]);
    }
    const blob = (dx, dy, k, col) => {
      c.fillStyle = col; c.beginPath();
      for (const [x, y, R] of puffs) { c.moveTo(x + dx + R * k, y + dy); c.arc(x + dx, y + dy, R * k, 0, TAU); }
      c.fill();
    };
    c.filter = 'blur(3px)';
    blob(0, 4, 1, '#c9dfe9');
    c.filter = 'blur(5px)';
    blob(3, -5, .92, '#e9f3f5');
    blob(8, -13, .74, '#ffffff');
    blob(15, -20, .46, '#fffaf0');
    c.filter = 'none';
    // 납작한 바닥
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = vgrad(c, H * .66, H * .84, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']]);
    c.fillRect(0, H * .66, W, H);
  });
}

/* ───────── 산 ───────── */
function peak(c, r, x, base, w, h, col, snow) {
  const top = base - h, n = 9;
  const side = dir => {
    const pts = [[x, top]];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      pts.push([x + dir * w * (Math.pow(u, 1.12) + (r() - .5) * .05), top + h * (u + (i < n ? (r() - .5) * .07 : 0))]);
    }
    return pts;
  };
  const L = side(-1), R = side(1);
  // 능선이 지그재그로 내려오며 밝은 면과 그늘 면을 나눔
  const mid = [[x, top]];
  for (let i = 1; i <= n; i++) mid.push([x + w * (-.05 * i / n + (i % 2 ? .085 : -.085) * (.35 + i / n) * (.5 + r())), top + h * i / n]);
  const poly = (a, b) => { c.beginPath(); a.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); [...b].reverse().forEach(([px, py]) => c.lineTo(px, py)); c.closePath(); };
  poly(L, mid); c.fillStyle = vgrad(c, top, base, [[0, col.shade], [1, col.haze]]); c.fill();
  poly(mid, R); c.fillStyle = vgrad(c, top, base, [[0, col.lit], [1, col.haze]]); c.fill();
  // 바위 결
  c.save(); poly(L, R); c.clip();
  for (let i = 0; i < 16; i++) {
    const u = .2 + r() * .6, dir = r() < .5 ? -1 : 1, px = x + dir * w * u * r() * .9, py = top + h * u, len = h * (.08 + r() * .16);
    c.fillStyle = dir > 0 ? 'rgba(255,250,235,.13)' : 'rgba(40,70,100,.1)';
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + dir * len * .7, py + len); c.lineTo(px + dir * len * .25, py + len * .92); c.fill();
  }
  if (snow) {
    const sh = h * snow, cut = (px, k) => top + sh * (.55 + .45 * k);
    for (const [dir, fill] of [[-1, '#cfe0ec'], [1, '#fffdf6']]) {
      c.save(); poly(dir < 0 ? L : mid, dir < 0 ? mid : R); c.clip();
      c.fillStyle = fill; c.beginPath(); c.moveTo(x - w, top - 5); c.lineTo(x + w, top - 5);
      const m = 34;
      for (let i = 0; i <= m; i++) { const px = x + w * (1 - 2 * i / m); c.lineTo(px, cut(px, i % 2 ? .6 + r() * .6 : -.2 + r() * .4)); }
      c.fill(); c.restore();
    }
  }
  c.restore();
}

export function paintMountains(el, L, q) {
  const { W, H, X0, Wd, horizonY: hz } = L, X1 = X0 + Wd, r = rng(11);
  const c = layer(el, X0, hz - H * .5, X1, hz + 8, q, 4e6), base = hz + 4;
  const u = Math.max(H * .3, Math.min(W, H) * .42);
  const far = { lit: '#c3d5e0', shade: '#94b3ca', haze: '#dbe7e4' }, near = { lit: '#b4cbd0', shade: '#7fa5b6', haze: '#d6e4da' };
  // 뒤쪽 설산
  for (const [k, w, h] of [[-.22, .8, .62], [.06, .72, .74], [.3, .85, .66], [.55, .95, .92], [.86, .82, .7], [1.12, .9, .82], [1.3, .7, .6]])
    peak(c, r, W * k + u * .1, base, u * w, u * h, far, .36);
  c.fillStyle = vgrad(c, base - u * .5, base, [[0, 'rgba(236,240,228,0)'], [1, 'rgba(240,240,222,.6)']]);
  c.fillRect(X0, base - u * .5, Wd, u * .5);
  for (const [k, w, h] of [[-.05, .7, .4], [.2, .6, .5], [.72, .7, .46], [1, .65, .54]]) peak(c, r, W * k, base, u * w, u * h, near, .2);
  // 숲으로 덮인 언덕
  for (const [amp, top, bot, seed] of [[.27, '#93b9ac', '#c2d8c4', 3], [.16, '#79a890', '#aeccae', 9]]) {
    const n = noise1(rng(seed));
    c.beginPath(); c.moveTo(X0, base);
    for (let x = X0; x <= X1 + 3; x += 3) {
      const s = x / u, y = base - u * amp * (.35 + .75 * n(s * 1.6 + 40)) - u * .012 * n(s * 60 + 9) - (Math.abs((x * .37) % 5 - 2.5)) * .4;
      c.lineTo(x, y);
    }
    c.lineTo(X1, base); c.fillStyle = vgrad(c, base - u * amp * 1.1, base, [[0, top], [1, bot]]); c.fill();
  }
  c.fillStyle = vgrad(c, base - u * .2, base, [[0, 'rgba(250,244,220,0)'], [1, 'rgba(250,244,220,.8)']]);
  c.fillRect(X0, base - u * .2, Wd, u * .2 + 4);
}

/* ───────── 나무 ───────── */
// 전나무: 가지 층마다 들쭉날쭉한 끝 + 왼쪽 그늘·오른쪽 빛
function pine(c, r, x, base, h, w, col, detail) {
  c.fillStyle = col.trunk; c.fillRect(x - h * .022, base - h * .14, h * .044, h * .14);
  const tiers = detail ? 8 : 4;
  for (let i = tiers - 1; i >= 0; i--) {
    const u = i / tiers, top = base - h + h * u * .84, bot = top + h * (.17 + .13 * u) * (detail ? 1 : 1.5), half = w * (.12 + .4 * (u + 1 / tiers)) * (.92 + r() * .16);
    const teeth = detail ? 5 : 2, pts = [];
    for (let k = -teeth; k <= teeth; k++) {
      const v = k / teeth, droop = (1 - v * v) * h * .028;
      pts.push([x + half * v, bot - Math.abs(v) * h * .012 + droop + (r() - .5) * h * .012]);
      if (k < teeth) pts.push([x + half * (v + .5 / teeth), bot - h * .022 + droop]);
    }
    const body = () => { c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x - half * .28, (top + bot) / 2, ...pts[0]); pts.forEach(p => c.lineTo(...p)); c.quadraticCurveTo(x + half * .28, (top + bot) / 2, x, top); };
    body();
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    g.addColorStop(0, col.dark); g.addColorStop(.52, col.mid); g.addColorStop(1, col.lit);
    c.fillStyle = g; c.fill();
    if (detail) { // 층 사이 그늘
      c.save(); body(); c.clip();
      c.fillStyle = vgrad(c, top, bot, [[0, 'rgba(8,30,24,.42)'], [.5, 'rgba(8,30,24,.06)'], [.8, 'rgba(255,244,190,0)'], [1, 'rgba(255,244,190,.2)']]);
      c.fillRect(x - half, top, half * 2, bot - top + h * .05); c.restore();
    }
  }
}
// 활엽수: 잎 뭉치를 어두운 것부터 밝은 것 순서로 쌓음
function leafy(c, r, x, base, h, col) {
  c.strokeStyle = col.trunk; c.lineWidth = h * .055;
  c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x - h * .02, base - h * .25, x + h * .015, base - h * .5); c.stroke();
  c.lineWidth = h * .025; c.beginPath(); c.moveTo(x, base - h * .3); c.lineTo(x + h * .13, base - h * .46); c.moveTo(x, base - h * .26); c.lineTo(x - h * .13, base - h * .42); c.stroke();
  const cy = base - h * .64, puffs = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    puffs.push([Math.cos(a) * d * h * .27, Math.sin(a) * d * h * .24, h * (.08 + r() * .06)]);
  }
  const lay = (dx, dy, k, color, keep) => {
    c.fillStyle = color; c.beginPath();
    for (const [px, py, R] of puffs) if (keep(px / h, py / h)) { c.moveTo(x + px + dx + R * k, cy + py + dy); c.arc(x + px + dx, cy + py + dy, R * k, 0, TAU); }
    c.fill();
  };
  lay(0, 0, 1.08, col.dark, () => true);
  lay(h * .022, -h * .022, .9, col.mid, (a, b) => b < .16);
  lay(h * .045, -h * .045, .64, col.lit, (a, b) => a - b > -.06);
  lay(h * .066, -h * .07, .34, col.hi, (a, b) => a - b > .06);
  // 잎 결
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * .94, px = Math.cos(a) * d * h * .33, py = Math.sin(a) * d * h * .3;
    c.fillStyle = (px - py) > 0 ? 'rgba(236,246,160,.3)' : 'rgba(20,56,24,.1)';
    c.beginPath(); c.ellipse(x + px, cy + py, h * .012, h * .007, r() * 3, 0, TAU); c.fill();
  }
}

export function paintForestFar(el, L, q) {
  const { W, H, X0, Wd, horizonY: hz } = L, X1 = X0 + Wd, r = rng(23);
  const c = layer(el, X0, hz - H * .2, X1, hz + H * .03, q, 4e6);
  // 멀수록 옅고 푸르게, 층 사이마다 안개
  for (const [size, dy, tone, step] of [[.085, 0, .58, .013], [.115, .006, .3, .018]]) {
    for (let x = X0 - 10; x < X1; x += H * step * (.6 + r() * .8)) {
      const gap = Math.abs(x / W - .5) < .13 ? .62 : 1; // 가운데는 낮게 → 산과 호수가 보이도록
      const h = H * size * (.6 + r() * .65) * gap, k = tone + r() * .1;
      pine(c, r, x, hz + H * dy, h, h * (.46 + r() * .12), { dark: mix('#2f6a55', '#d3e2d0', k), mid: mix('#478365', '#d9e6d2', k), lit: mix('#78a970', '#ece9cd', k), trunk: mix('#4a3a2c', '#d0d6c4', k) }, false);
    }
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = vgrad(c, hz - H * .07, hz + H * .01, [[0, 'rgba(245,242,215,0)'], [1, 'rgba(245,242,215,.62)']]);
    c.fillRect(X0, hz - H * .2, Wd, H * .24);
    c.globalCompositeOperation = 'source-over';
  }
}

export function paintForestNear(el, L, q) {
  const { W, H, X0, Wd, horizonY: hz, mobile } = L, X1 = X0 + Wd, r = rng(37);
  const c = layer(el, X0, hz - H * .44, X1, hz + H * .14, q, 6e6);
  const trees = [], step = H * (mobile ? .03 : .036);
  const add = (x, scale, depth) => trees.push({ x, base: hz + H * (.012 + depth * .06), h: H * (.17 + r() * .13) * scale, round: r() < .3, tone: r(), depth });
  const lIn = mobile ? .17 : .25, rIn = mobile ? .84 : .76;
  for (let x = X0; x < W * lIn; x += step * (.7 + r() * .8)) { const e = clamp((W * lIn - x) / (W * .22), 0, 1); add(x, .55 + e * .62, r() * (.35 + e * .65)); }
  for (let x = W * rIn; x < X1; x += step * (.7 + r() * .8)) { const e = clamp((x - W * rIn) / (W * .22), 0, 1); add(x, .55 + e * .62, r() * (.35 + e * .65)); }
  trees.sort((a, b) => a.base - b.base);
  for (const t of trees) {
    const k = .24 * (1 - t.depth);
    glow(c, t.x - t.h * .2, t.base, t.h * .42, t.h * .055, '22,58,24', .5); // 왼쪽으로 눕는 그림자
    if (t.round) {
      const warm = t.tone > .88;
      leafy(c, r, t.x, t.base, t.h * .95, warm
        ? { dark: mix('#8a6a2c', '#dfe6c8', k), mid: mix('#c1963c', '#e6e8c8', k), lit: mix('#e2bd5a', '#f0ecc8', k), hi: '#f6dd8c', trunk: '#5f4530' }
        : { dark: mix('#2c6540', '#d3e2c8', k), mid: mix('#4b8c48', '#d9e6c8', k), lit: mix('#7db455', '#e6ecc8', k), hi: '#b5d873', trunk: '#5a4330' });
    } else {
      const s = t.tone * .25;
      pine(c, r, t.x, t.base, t.h * 1.1, t.h * (.46 + r() * .1), { dark: mix(mix('#143f36', '#25573c', s * 3), '#cfe0cc', k), mid: mix('#2b6a4a', '#d3e2cc', k + s * .3), lit: mix('#6da25a', '#e6eac8', k), trunk: '#4a3626' }, true);
    }
    for (let i = 0; i < 9; i++) blade(c, t.x + (r() - .5) * t.h * .3, t.base + r() * 4, H * (.008 + r() * .01), (r() - .5) * .9, H * .0016, r() < .5 ? '#5c9a3e' : '#7fb84f');
  }
}

/* ───────── 초원 ───────── */
function blade(c, x, y, len, lean, w, col) {
  const tx = x + Math.sin(lean) * len, ty = y - Math.cos(lean) * len, mx = x + Math.sin(lean) * len * .28, my = y - len * .6;
  c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(mx - w * .5, my, tx, ty); c.quadraticCurveTo(mx + w * .8, my, x + w, y); c.fill();
}
function flower(c, r, x, y, s, col) {
  c.strokeStyle = '#4f8a38'; c.lineWidth = Math.max(.5, s * .16);
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .2, y - s * .9, x, y - s * 1.7); c.stroke();
  const cy = y - s * 1.8;
  if (s < 1.6) { c.fillStyle = col; c.beginPath(); c.arc(x, cy, s * .62, 0, TAU); c.fill(); return; }
  const n = 6, a0 = r();
  for (let i = 0; i < n; i++) {
    const a = a0 + i / n * TAU;
    c.fillStyle = Math.cos(a - .8) > -.2 ? col : mix(col, '#7f7aa0', .22);
    c.beginPath(); c.ellipse(x + Math.cos(a) * s * .55, cy + Math.sin(a) * s * .42, s * .46, s * .27, a, 0, TAU); c.fill();
  }
  c.fillStyle = '#f3b83c'; c.beginPath(); c.ellipse(x, cy, s * .3, s * .24, 0, 0, TAU); c.fill();
}
function rock(c, r, x, y, s) {
  glow(c, x - s * .5, y, s * 1.7, s * .42, '20,46,18', .5);
  const pts = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i / 8 * Math.PI, k = .82 + r() * .26; return [x + Math.cos(a) * s * k, y + Math.sin(a) * s * .74 * k]; });
  const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.quadraticCurveTo(x, y + s * .22, ...pts[0]); };
  path();
  const g = c.createLinearGradient(x - s, y, x + s * .7, y - s * .7);
  g.addColorStop(0, '#6d7a76'); g.addColorStop(.55, '#a3aca2'); g.addColorStop(1, '#dcdccb');
  c.fillStyle = g; c.fill();
  c.save(); path(); c.clip();
  c.fillStyle = 'rgba(104,150,70,.75)'; c.beginPath(); c.ellipse(x - s * .3, y - s * .68, s * .55, s * .2, -.2, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(60,72,70,.35)'; c.lineWidth = s * .04; c.beginPath(); c.moveTo(x + s * .1, y - s * .7); c.lineTo(x + s * .2, y - s * .3); c.lineTo(x + s * .05, y); c.stroke();
  c.restore();
}

// 오솔길 중심선: 화면 아래에서 배낭 옆을 지나 호수로
function trailX(L, y) {
  const { W, H, horizonY: hz, dropX, mobile } = L, v = (y - hz) / (H - hz);
  return dropX + W * (mobile ? .16 : .1) * Math.sin(v * 3.6 + .5) * (.35 + v) - W * .02;
}

export function paintGround(el, L, q) {
  const { W, H, X0, Wd, Hd, horizonY: hz, groundY, bpH, bpW, dropX } = L, X1 = X0 + Wd, r = rng(51);
  const c = layer(el, X0, hz - 3, X1, Hd, q, 9e6), D = H - hz;
  const persp = y => clamp((y - hz) / D, 0, 1.6);
  c.fillStyle = vgrad(c, hz, hz + D * 1.5, [[0, '#d5dda2'], [.05, '#b9d182'], [.2, '#93c25d'], [.48, '#73ac47'], [1, '#4a8a34']]);
  c.fillRect(X0, hz - 3, Wd, Hd - hz + 3);

  // 호수 (지평선 가운데)
  const lx = W * .5, lw = Math.max(W * .3, H * .22), ly = hz + D * .035, lh = D * .042;
  c.save();
  c.beginPath(); c.ellipse(lx, ly, lw, lh, 0, 0, TAU); c.fillStyle = '#cfcf9c'; c.fill();
  c.beginPath(); c.ellipse(lx, ly - lh * .08, lw * .985, lh * .88, 0, 0, TAU); c.clip();
  c.fillStyle = vgrad(c, ly - lh, ly + lh, [[0, '#b4cfc6'], [.35, '#9dcbd6'], [1, '#69aecb']]); c.fillRect(X0, ly - lh, Wd, lh * 2);
  for (let i = 0; i < 46; i++) {
    const y = ly - lh + r() * lh * 2, x = lx + (r() - .5) * lw * 2;
    c.fillStyle = x > lx ? 'rgba(255,252,228,.65)' : 'rgba(255,255,255,.35)';
    c.fillRect(x, y, lw * (.02 + r() * .08), Math.max(.6, lh * .05));
  }
  c.restore();

  // 완만한 언덕의 빛과 그늘
  for (let i = 0; i < 46; i++) {
    const y = hz + D * (.08 + Math.pow(r(), 1.3) * 1.35), k = persp(y), x = X0 + r() * Wd, w = W * .1 + H * (.08 + k * .3) * (.6 + r());
    glow(c, x, y, w, w * (.1 + k * .08), r() < .52 ? '214,232,128' : '40,104,44', .3);
  }

  // 오솔길
  const edge = side => { const a = [], n = noise1(rng(side > 0 ? 71 : 72)); for (let y = hz + D * .07; y < Hd; y += 3) a.push([trailX(L, y) + side * (W * .004 + D * .085 * Math.pow(persp(y), 1.25)) * (.82 + n(y * .09) * .36), y]); return a; };
  const tl = edge(-1), tr = edge(1).reverse(), trail = () => { c.beginPath(); [...tl, ...tr].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); };
  c.save(); c.filter = 'blur(1.2px)'; trail();
  c.fillStyle = vgrad(c, hz, H, [[0, '#dccf9b'], [.3, '#d3b97f'], [1, '#bd9a60']]); c.globalAlpha = .82; c.fill(); c.restore();
  c.save(); trail(); c.clip();
  for (let i = 0; i < 300; i++) {
    const y = hz + D * (.08 + r() * 1.3), k = persp(y), x = trailX(L, y) + (r() - .5) * D * .2 * k, s = .4 + k * 2.4 * r();
    c.fillStyle = r() < .5 ? 'rgba(255,244,208,.5)' : 'rgba(112,82,44,.3)'; c.beginPath(); c.ellipse(x, y, s * 1.5, s * .7, 0, 0, TAU); c.fill();
  }
  c.restore();
  glow(c, dropX, groundY, bpW * 2, bpH * .24, '226,240,150', .42); // 배낭 자리에 드는 햇빛

  // 풀: 뒤에서 앞으로, 멀수록 작고 옅게. 얼룩 노이즈로 색이 자연스럽게 섞이도록
  const nA = noise1(rng(5)), nB = noise1(rng(6));
  const n = clamp(W * H / 95, 3200, 11000) | 0, ys = Array.from({ length: n }, () => hz + D * (.05 + Math.pow(r(), 1.55) * 1.42)).sort((a, b) => a - b);
  const tones = ['#4f8f36', '#5fa03e', '#77b34a', '#93c559', '#b3d76c'];
  const deco = [];
  for (let i = 0; i < 230; i++) { const y = hz + D * (.09 + Math.pow(r(), 1.3) * 1.25), cl = Math.floor(r() * 26); const cx = X0 + ((cl * 137.5) % 100) / 100 * Wd; deco.push({ y, x: cx + (r() - .5) * W * .22, f: cl % 5 }); }
  for (let i = 0; i < 9; i++) deco.push({ y: hz + D * (.2 + r() * .95), x: X0 + r() * Wd, rock: 1 });
  deco.sort((a, b) => a.y - b.y);
  const fc = ['#fffdf5', '#ffe486', '#f9b9c8', '#c7b3f2', '#ffffff'];
  let di = 0;
  for (const y of ys) {
    while (di < deco.length && deco[di].y < y) {
      const d = deco[di++], k = persp(d.y);
      if (Math.abs(d.x - trailX(L, d.y)) < D * .1 * k + 4) continue;
      if (d.rock) { if (Math.abs(d.x - dropX) > bpW * 1.6) rock(c, r, d.x, d.y, D * (.012 + k * .05) * (.7 + r() * .6)); } else flower(c, r, d.x, d.y, .7 + k * D * .0135, fc[d.f]);
    }
    const x = X0 + r() * Wd, k = persp(y), tr2 = Math.abs(x - trailX(L, y)) / (D * .085 * Math.pow(k, 1.25) + 1);
    if (tr2 < .85 && r() < .94) continue;
    const v = nA(x / 46) * .6 + nB(y / 15 + x / 90) * .6, tone = clamp(v * 4.4 - .3 + (r() - .5) * 1.2, 0, 4) | 0;
    const len = (1.6 + k * D * .062) * (.55 + r() * .7), m = 2 + (r() * 3 | 0);
    for (let j = 0; j < m; j++) blade(c, x + (j - m / 2) * len * .16, y, len * (.7 + r() * .5), (r() - .42) * .95, .35 + len * .045, mix(tones[tone], '#cfdc98', (1 - k) * .55 * (k < 1 ? 1 : 0)));
  }
  c.fillStyle = vgrad(c, hz, hz + D * .16, [[0, 'rgba(250,244,214,.5)'], [1, 'rgba(250,244,214,0)']]);
  c.fillRect(X0, hz - 3, Wd, D * .16 + 3);
}

// 앞쪽 풀 (배낭·곰 발치를 살짝 덮음, 세 장이 따로 흔들림)
export function paintFrontGrass(els, L, q) {
  const { X0, Wd, groundY, bpH, bpW, dropX } = L, r = rng(67);
  const cs = els.map(el => layer(el, X0, groundY - bpH * .2, X0 + Wd, groundY + bpH * .2, q * 1.6, 4e6));
  const cols = ['#4f8f36', '#6cad45', '#8fc858'];
  const clump = (c, x, y, s, i) => {
    const n = 4 + (r() * 4 | 0);
    for (let k = 0; k < n; k++) {
      const len = s * (.5 + r() * .6), lean = (k / (n - 1) - .5) * 1.2 + (r() - .5) * .3;
      blade(c, x + (k - n / 2) * s * .07, y, len, lean, s * .035, r() < .25 ? '#b5dc72' : cols[(i + (r() * 2 | 0)) % 3]);
    }
  };
  for (let i = 0; i < 20; i++) clump(cs[i % 3], dropX + (r() - .5) * bpW * 1.4, groundY + r() * bpH * .04, bpH * (.06 + r() * .06), i);
  for (let i = 0; i < 90; i++) {
    const x = X0 + r() * Wd, y = groundY + (r() - .2) * bpH * .1;
    if (Math.abs(x - trailX(L, y)) < bpW * .3 && r() < .7) continue;
    clump(cs[i % 3], x, y, bpH * (.05 + r() * .07), i);
  }
  for (let i = 0; i < 12; i++) flower(cs[i % 3], r, X0 + r() * Wd, groundY + bpH * (.02 + r() * .08), bpH * .016, ['#fffdf5', '#ffe486', '#f9b9c8'][i % 3]);
}
