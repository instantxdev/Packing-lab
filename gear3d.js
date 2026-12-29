// PACKING LAB – 배낭과 장비 3D 모델
// buildPack(): 배낭 본체 / buildItem(cat): 배낭 위로 삐져나온 수납 상태 / buildGear(cat): 목록 아이콘용 펼친 모습
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { PI } = Math;
export const std = (color, roughness = .8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const SPH = new THREE.SphereGeometry(1, 40, 28);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 40);
export const RB = (w, h, d, r, s = 5) => new RoundedBoxGeometry(w, h, d, s, r);
const TOR = (R, r, arc = PI * 2) => new THREE.TorusGeometry(R, r, 12, 40, arc);
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const soft = pts => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(36).map(v => [Math.max(0, v.x), v.y]);
const tube = (pts, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8);

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
export function mesh(geo, mat, parent, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
// 정점을 직접 밀어 모양 잡기
export function sculpt(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  return geo;
}

/* ───────── 천 질감 (캔버스로 만든 요철) ───────── */
const texCache = {};
export function fabric(kind = 'weave', rep = 4) {
  const key = kind + rep;
  if (texCache[key]) return texCache[key];
  const S = 256, el = document.createElement('canvas');
  el.width = el.height = S;
  const c = el.getContext('2d');
  c.fillStyle = '#999'; c.fillRect(0, 0, S, S);
  if (kind === 'felt') {
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.13)`; c.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 3, 1); }
  } else {
    for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) {
      const v = ((x + y) / 4) % 2 ? 176 : 122, n = (Math.random() * 26) | 0;
      c.fillStyle = `rgb(${v + n},${v + n},${v + n})`; c.fillRect(x, y, 3.4, 3.4);
    }
    // 립스톱: 일정 간격의 굵은 실
    c.fillStyle = 'rgba(255,255,255,.4)';
    for (let k = 0; k < S; k += 32) { c.fillRect(k, 0, 3, S); c.fillRect(0, k, S, 3); }
  }
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return (texCache[key] = t);
}
const cloth = (color, extra = {}, rep = 4) => std(color, .88, { bumpMap: fabric('weave', rep), bumpScale: 1.1, ...extra });

// 박음질: 점선처럼 이어지는 짧은 실 (한 번의 드로우콜)
const STITCH = new THREE.CapsuleGeometry(.0032, .011, 3, 6);
function stitches(parent, pts, mat, closed = false, gap = .026, size = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', .15);
  const n = Math.max(2, Math.round(curve.getLength() / gap)), im = new THREE.InstancedMesh(STITCH, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(size, size, size);
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n;
    im.setMatrixAt(i, m.compose(curve.getPointAt(u), q.setFromUnitVectors(up, curve.getTangentAt(u)), one));
  }
  parent.add(im);
}
const rrect = (x, y, w, h, r, z) => [[x - w / 2 + r, y - h / 2, z], [x + w / 2 - r, y - h / 2, z], [x + w / 2, y - h / 2 + r, z], [x + w / 2, y + h / 2 - r, z], [x + w / 2 - r, y + h / 2, z], [x - w / 2 + r, y + h / 2, z], [x - w / 2, y + h / 2 - r, z], [x - w / 2, y - h / 2 + r, z]];

function buckle(parent, x, y, z, M) {
  mesh(RB(.062, .05, .02, .008, 3), M.plastic, parent, [x, y, z]);
  mesh(RB(.036, .022, .024, .006, 3), M.plastic2, parent, [x, y - .004, z + .003]);
}
// 말린 매트의 달팽이 무늬 끝면
function spiral(parent, x, y, z, R, mat, s) {
  const pts = [];
  for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 6, k = R * (.12 + .8 * i / 60); pts.push([0, Math.sin(a) * k, Math.cos(a) * k]); }
  mesh(tube(pts, R * .035, 90), mat, parent, [x, y, z], [s, 1, 1]);
}


/* ───────── 배낭 (다이니마 초경량 롤탑 배낭) ───────── */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
// 높이별 값 목록을 부드럽게 잇기
function curveOf(keys) {
  return y => {
    let i = 0;
    while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
    const [a, va] = keys[i], [b, vb] = keys[i + 1], u = Math.min(1, Math.max(0, (y - a) / (b - a)));
    return va + (vb - va) * u * u * (3 - 2 * u);
  };
}
const bodyW = curveOf([[.02, .16], [.07, .2], [.16, .22], [.45, .228], [.7, .238], [.88, .24]]);
const bodyF = curveOf([[.02, .115], [.07, .16], [.16, .18], [.45, .188], [.7, .175], [.88, .152]]);
// 몸통 표면의 점. a: 각도(0 = 오른쪽 옆, π/2 = 앞), off: 표면에서 띄우는 거리
function bodyP(a, y, off = 0) {
  const at = b => {
    const c = Math.cos(b), s = Math.sin(b), w = bodyW(y), d = s > 0 ? bodyF(y) : .155;
    const fold = .0028 * Math.sin(b * 9 + y * 34) * Math.sin(y * 27 + b * 2) + .002 * Math.sin(b * 17 - y * 51); // 천이 자연스럽게 우는 결
    return V((w + fold) * spow(c, .72), y, (d + fold) * spow(s, .72));
  };
  const p = at(a), t = at(a + .02).sub(at(a - .02));
  return p.add(V(t.z, 0, -t.x).normalize().multiplyScalar(-off * Math.sign(t.z * p.x - t.x * p.z) * -1));
}
// 앞면에서 x좌표로 찾기
function frontP(x, y, off = 0) { return bodyP(Math.acos(spow(Math.max(-1, Math.min(1, x / bodyW(y))), 1 / .72)), y, off); }

// (u,v) 격자로 곡면 만들기
function sheet(fn, nu, nv, flip = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// 웨빙(납작한 끈): 점을 따라가며 바깥 방향 out 으로 두께를 줌
function webbing(pts, w, th, out) {
  const cv = new THREE.CatmullRomCurve3(pts), n = Math.max(12, pts.length * 5), rows = [];
  for (let i = 0; i <= n; i++) {
    const p = cv.getPoint(i / n), t = cv.getTangent(i / n), o = out(p).normalize(), b = V().crossVectors(t, o).normalize(), q = V().crossVectors(b, t).normalize();
    const e = th * .5, c = (x, y) => p.clone().addScaledVector(b, x * w / 2).addScaledVector(q, y * e);
    rows.push([c(-1, 0), c(-.9, 1), c(0, 1.25), c(.9, 1), c(1, 0), c(.9, -1), c(0, -1), c(-.9, -1), c(-1, 0)]);
  }
  return sheet((u, v) => rows[Math.round(v * n)][Math.round(u * 8)], 8, n, true);
}
const radial = p => V(p.x, 0, p.z);
const strapOn = (list, w, th, off) => webbing(list.map(([a, y]) => bodyP(a, y, off)), w, th, radial);

// 같은 재질끼리 한 덩어리로 합쳐 그리는 횟수를 줄임
export function bake(root, skip = []) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map(), gone = [];
  (function walk(o) {
    if (skip.includes(o)) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.material.transparent) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); gone.push(o); }
    o.children.forEach(walk);
  })(root);
  for (const [mat, list] of by) {
    const pos = [], nor = [], uv = [], idx = [], v = V(), nm = new THREE.Matrix3();
    for (const m of list) {
      const g = m.geometry, base = pos.length / 3, mx = inv.clone().multiply(m.matrixWorld), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      nm.getNormalMatrix(mx);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(mx); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      }
      const flip = mx.determinant() < 0, I = g.index, c = I ? I.count : P.count;
      for (let i = 0; i < c; i += 3) { const [a, b, d] = [0, 1, 2].map(k => base + (I ? I.getX(i + k) : i + k)); flip ? idx.push(a, d, b) : idx.push(a, b, d); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    mesh(g, mat, root);
  }
  gone.forEach(m => m.removeFromParent());
}

// 헤드 대신 원단에 인쇄한 로고
function logoTexture() {
  const el = document.createElement('canvas'), c = el.getContext('2d');
  el.width = 512; el.height = 110;
  c.fillStyle = '#565d60';
  c.beginPath(); c.ellipse(52, 70, 25, 20, 0, 0, 7); c.fill();
  for (const [x, y] of [[20, 46], [41, 30], [63, 30], [84, 46]]) { c.beginPath(); c.ellipse(x, y, 9.5, 12, 0, 0, 7); c.fill(); }
  c.font = "900 54px 'Pretendard Variable', Pretendard, Arial, sans-serif";
  c.fillText('PACKING LAB', 108, 78, 396);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// 다이니마(DCF): 얇은 필름 사이로 비치는 다이아몬드 격자 실 + 종이처럼 바스락거리는 구김
const dcfCache = {};
function dyneema(kind) {
  if (dcfCache[kind]) return dcfCache[kind];
  const S = 512, el = document.createElement('canvas'), c = el.getContext('2d');
  el.width = el.height = S;
  const line = (x0, y0, x1, y1) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.beginPath(); c.moveTo(x0 + ox, y0 + oy); c.lineTo(x1 + ox, y1 + oy); c.stroke(); } };
  if (kind === 'crinkle') {
    c.fillStyle = '#808080'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 150; i++) { // 접힌 자국: 한쪽은 밝고 한쪽은 어두운 면
      const x = Math.random() * S, y = Math.random() * S, a = Math.random() * PI, l = 30 + Math.random() * 110, dx = Math.cos(a), dy = Math.sin(a), w = 5 + Math.random() * 12;
      for (let k = 0; k < w; k += 2) for (const s of [1, -1]) {
        c.lineWidth = 2.4; c.strokeStyle = s > 0 ? `rgba(255,255,255,${.16 * (1 - k / w)})` : `rgba(0,0,0,${.16 * (1 - k / w)})`;
        line(x - dy * k * s, y + dx * k * s, x + dx * l - dy * k * s * .4, y + dy * l + dx * k * s * .4);
      }
    }
  } else {
    c.fillStyle = '#e9edec'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { c.lineWidth = 1; c.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.5)' : 'rgba(150,164,168,.2)'; const x = Math.random() * S, y = Math.random() * S, a = Math.random() * PI, l = 40 + Math.random() * 90; line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l); }
    c.lineWidth = 3.2; c.strokeStyle = 'rgba(112,127,133,.62)';
    for (let k = 0; k < S; k += S / 7) { line(k, 0, k + S, S); line(k, S, k + S, 0); }
  }
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (kind !== 'crinkle') t.colorSpace = THREE.SRGBColorSpace;
  return (dcfCache[kind] = t);
}
function dcf(color, rx, ry, grid, extra = {}) {
  const tex = k => { const t = dyneema(k).clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const bump = tex('crinkle'); bump.repeat.set(rx * .5, ry * .5);
  return std(color, .46, { map: grid ? tex('grid') : null, bumpMap: bump, bumpScale: grid ? 1.9 : 1.5, ...extra });
}

export const FOAM_LIFT = .13; // 하단에 매단 발포매트 두께만큼 배낭이 올라앉는 높이
export function buildPack() {
  const glow = { emissive: 0xc99a4c, emissiveIntensity: 0 };
  const M = {
    body: dcf(0xffffff, 6, 3.6, true, glow), lid: dcf(0xffffff, 6, .8, true, { ...glow, side: THREE.DoubleSide }), roll: dcf(0xf4f7f6, 1, 2.6, true),
    pocket: std(0x1b1d1f, .95, { bumpMap: fabric('weave', 6), bumpScale: 1.2, ...glow }), // 신축 메쉬
    side: dcf(0x383c3f, 4, 3.4, false, { side: THREE.DoubleSide }), base: dcf(0x2c3033, 5, 1, false),
    web: std(0x17191a, .82), foam: std(0x24282a, .95, { bumpMap: fabric('weave', 6), bumpScale: 1 }), plastic: std(0x111415, .38), plastic2: std(0x2c3235, .32), hole: std(0x33393b, 1),
    cord: std(0x4a4f52, .75), fleck: std(0xdfe5e5, .5), accent: std(0xc6ee3e, .55, { emissive: 0x5c7a08, emissiveIntensity: .35 }),
    pole: std(0x3a4043, .32, { metalness: .7 }), grip: std(0x23292a, .9), cork: std(0xb98a55, .9),
  };
  const root = new THREE.Group(), inner = group(root), TAU = PI * 2, F = PI / 2;
  // 촘촘히 직선으로 이은 점 (끈이 팽팽해 보이게)
  const taut = (pts, k = 8) => pts.slice(1).flatMap((b, i) => [...Array(k)].map((_, j) => [0, 1].map(q => pts[i][q] + (b[q] - pts[i][q]) * j / k))).concat([pts[pts.length - 1]]);

  // ── 몸통 + 튼튼한 검정 바닥
  mesh(sheet((u, v) => bodyP(u * TAU, .02 + v * .81), 96, 60), M.body, inner);
  mesh(sheet((u, v) => bodyP(u * TAU, .02 + v * .185, .004), 96, 14), M.base, inner);
  mesh(CYL, M.base, inner, [0, .024, 0], [.16, .02, .12]);
  mesh(CYL, M.hole, inner, [0, .822, -.002], [.205, .02, .135]);

  // ── 롤탑 입구: 열림(원통) ↔ 닫힘(납작하게 말림)을 모프로 오감
  const crease = (a, v) => .004 * Math.sin(a * 7 + v * 9) * v + .003 * Math.sin(a * 13 - v * 14) * v;
  const openP = (u, v) => { const a = u * TAU, p = bodyP(a, .825), k = 1 + .035 * v + crease(a, v) * 3; return V(p.x * k, .825 + v * .115 + .008 * v * Math.sin(a * 3 + 1), p.z * k); };
  const shutP = (u, v) => { const a = u * TAU, p = bodyP(a, .825), e = v * v * (3 - 2 * v), k = Math.sqrt(1 - v * v * .985); return V(p.x + (.25 * spow(Math.cos(a), .8) - p.x) * e, .825 + v * .13, p.z * k + crease(a, v) * 1.6); };
  const top = sheet(openP, 96, 18), shut = sheet(shutP, 96, 18);
  top.morphAttributes.position = [shut.attributes.position]; top.morphAttributes.normal = [shut.attributes.normal];
  const collar = mesh(top, M.lid, inner);
  collar.updateMorphTargets();

  // 닫혔을 때만 보이는 말린 단과 스트랩
  const roll = group(inner, 0, .95, 0), down = p => V(p.x, p.y - .95, p.z);
  mesh(sculpt(new THREE.CapsuleGeometry(.027, .455, 10, 32), v => { v.z *= 1.25; const w = 1 + .05 * Math.sin(v.y * 45); v.x *= w; }), M.roll, roll, [0, .004, 0], [1, 1, 1], [0, 0, F]);
  mesh(webbing([V(0, .87, -.165), V(0, .93, -.115), V(0, .975, -.05), V(0, .986, 0), V(0, .976, .045), V(0, .945, .088), V(0, .895, .14), V(0, .84, .166), V(0, .805, .176)].map(down), .026, .008, p => V(0, p.y + .16, p.z * 1.6)), M.web, roll);
  for (const s of [1, -1]) {
    mesh(webbing([V(s * .235, .965, 0), V(s * .262, .945, 0), V(s * .264, .88, .005), V(s * .254, .8, .01)].map(down), .02, .007, () => V(s, .15, 0)), M.web, roll);
    mesh(RB(.022, .034, .045, .006, 3), M.web, roll, [s * .238, .004, 0]);
  }
  // 몸통 쪽 스트랩과 버클 (열려 있어도 남음)
  mesh(webbing([.8, .76, .7, .64].map(y => frontP(0, y, .01)), .026, .007, () => V(0, 0, 1)), M.web, inner);
  { const p = frontP(0, .8, .018); buckle(inner, 0, p.y, p.z, M); }

  // ── 앞 스트레치 메쉬 포켓
  const PW = y => .166 + .016 * (y - .19) / .45, PB = .165, PT = .64;
  mesh(sheet((u, v) => {
    const y = PB + v * (PT - PB), t = u * 2 - 1, puff = (1 - t ** 8) * (1 - (1 - v) ** 10);
    return frontP(-t * PW(y), y - .012 * (1 - t * t) * v, .004 + (.026 + .009 * Math.sin(v * 7 + t * 2) * Math.cos(t * 4 - v * 3) + .008 * Math.sin(v * PI)) * puff);
  }, 48, 44), M.pocket, inner);
  mesh(webbing([...Array(17)].map((_, i) => { const t = i / 8 - 1; return frontP(t * .183, PT - .012 * (1 - t * t), .012 + .022 * (1 - t ** 8)); }), .02, .009, p => V(p.x * .5, 0, .2)), M.web, inner);
  for (const s of [1, -1]) mesh(webbing([.17, .25, .34, .43, .52, .6, .64].map(y => frontP(s * PW(y), y, .008)), .013, .008, p => V(p.x * .6, 0, .2)), M.web, inner);

  // 번지코드: 반사사가 섞인 X자 끈 + 고리 + 스토퍼
  const cordOn = list => { const pts = taut(list).map(([x, y]) => frontP(x, y, .046).toArray()); mesh(tube(pts, .0046, pts.length * 2), M.cord, inner); stitches(inner, pts.map(([x, y, z]) => [x, y, z + .0034]), M.fleck, false, .021, .5); };
  for (const s of [1, -1]) {
    cordOn([[s * .012, .6], [s * .172, .53], [-s * .168, .375], [s * .162, .245], [s * .09, .2], [0, .188]]);
    for (const [k, y] of [[1, .53], [1, .375], [1, .245]]) mesh(RB(.022, .018, .026, .005, 3), M.web, inner, frontP(s * (.17 * k), y, .032).toArray());
    // 바닥 끈 고리 (매트·텐트 폴 고정용)
    const q = frontP(s * .125, .15, .014);
    mesh(tube([[q.x - .009, q.y + .03, q.z], [q.x - .011, q.y - .02, q.z + .008], [q.x, q.y - .042, q.z + .008], [q.x + .011, q.y - .02, q.z + .008], [q.x + .009, q.y + .03, q.z]], .0036, 24), M.fleck, inner);
    const low = taut([[s * .125, .108], [s * .045, .062], [-s * .03, .125]], 5).map(([x, y]) => frontP(x, y, .014).toArray());
    mesh(tube(low, .0042, 40), M.cord, inner);
  }
  { const p = frontP(0, .6, .05); mesh(RB(.026, .034, .022, .008, 3), M.plastic, inner, p.toArray()); mesh(CYL, M.plastic2, inner, [p.x, p.y + .02, p.z], [.007, .012, .007]);
    for (const s of [1, -1]) mesh(tube([[p.x, p.y - .012, p.z], [p.x + s * .012, p.y - .035, p.z + .004], [p.x + s * .02, p.y - .06, p.z]], .004, 12), M.cord, inner); }

  // ── 양옆 대형 포켓: 바스락한 검정 원단이 불룩하게
  for (const s of [1, -1]) {
    const c = s > 0 ? 0 : PI, big = s > 0 ? .098 : .088, T = t => .43 - .035 * Math.cos((t + .1) * 1.6) + .02 * t;
    const bag = (t, v) => { // t: -1(등쪽) ~ 1(앞쪽)
      const a = c + s * (t * .82 + .02), y = .04 + v * (T(t) - .04), wide = Math.cos(t * F) ** .7;
      return bodyP(a, y, .007 + wide * (big * Math.sin(Math.min(1, .12 + v * 1.12) * PI * .72) ** .8 + .0028 * Math.sin(t * 9 + v * 11) * v + .0022 * Math.sin(t * 19 - v * 7) * v));
    };
    mesh(sheet((u, v) => bag(u * 2 - 1, v), 52, 34, s < 0), M.side, inner);
    mesh(webbing([...Array(21)].map((_, i) => bag(i / 10 - 1, 1)), .014, .01, radial), M.web, inner);
    // 옆 압축 스트랩 + 늘어진 끝
    mesh(webbing([.8, .74, .66, .58].map(y => bodyP(c, y, .006)), .02, .007, radial), M.web, inner);
    mesh(RB(.016, .044, .034, .005, 3), M.plastic, inner, [s * .256, .775, .005]);
    mesh(webbing([V(s * .262, .765, .012), V(s * .284, .7, .022), V(s * .282, .62, .02), V(s * .296, .555, .026)], .016, .004, () => V(s, 0, .2)), M.web, inner);
    // 형광 드로코드 + 스토퍼
    const at = (t, y, o = .01) => bodyP(c + s * t, y, o).toArray(), n = at(.72, .665, .016);
    mesh(tube([at(.86, .63, .02), at(.8, .69, .02), n, at(.62, .625, .02), at(.72, .59, .022)], .0045, 36), M.accent, inner);
    mesh(tube([at(-.5, .6), at(-.1, .665), at(.3, .6), at(.66, .67)], .0042, 40), M.cord, inner);
    mesh(tube([at(-.5, .5), at(-.1, .55), at(.3, .5), at(.7, .6)], .0042, 40), M.cord, inner);
    mesh(RB(.02, .026, .018, .006, 3), M.plastic, inner, at(.72, .592, .024));
  }
  // ── 바깥 포켓에 꽂는 장비: 실제로 담았을 때만 보임
  const outside = { water: [group(inner, .284, .25, 0), group(inner, -.262, .25, .034)], pole: [group(inner, -.272, .16, 0)], foam: [group(inner, 0, -FOAM_LIFT / 2, .03)] };
  outside.water.forEach(bottle);
  // 등산 스틱 (왼쪽 포켓)
  const orange = std(0xe0532a, .35, { metalness: .35 });
  for (const [z, k] of [[-.078, 0], [-.036, .03]]) {
    const g = group(outside.pole[0], 0, 0, z); g.rotation.set(.02, 0, .015);
    mesh(CYL, M.pole, g, [0, .27, 0], [.0075, .54, .0075]);
    mesh(CYL, orange, g, [0, .52 + k, 0], [.0098, .14, .0098]);
    mesh(CYL, M.web, g, [0, .445 + k, 0], [.0125, .02, .0125]);
    mesh(lathe(soft([[0, 0], [.012, .002], [.014, .02], [.0125, .06], [.0155, .1], [.014, .125], [0, .134]]), 20), M.cork, g, [0, .585 + k, 0]);
    mesh(TOR(.026, .0035), M.web, g, [-.012, .65 + k, .01], [.55, 1.35, 1], [0, .7, .1]);
  }

  // 발포매트: 접은 블록을 바닥 아래에 스트랩 두 줄로 매달기
  {
    const g = outside.foam[0], R = .064;
    foamBlock(g, .56, .116, .124);
    for (const s of [1, -1]) {
      const x = s * .145;
      mesh(webbing([...Array(19)].map((_, i) => { const a = i / 18 * TAU; return V(x, (R + .002) * spow(Math.sin(a), .3), (R + .005) * spow(Math.cos(a), .3)); }), .024, .008, p => V(0, p.y, p.z)), M.web, g);
      // 배낭 바닥 앞뒤로 이어지는 끈
      const q = frontP(x, .13, .014), y0 = FOAM_LIFT / 2, z0 = .03;
      mesh(webbing([V(x, .02, R + .004), V(x, .062, R + .03), V(x, y0 + .05, frontP(x, .05, .012).z - z0), V(x, y0 + q.y, q.z - z0)], .022, .007, () => V(0, 0, 1)), M.web, g);
      mesh(webbing([V(x, .02, -R - .004), V(x, y0 + .02, -.15), V(x, y0 + .1, -.2)], .022, .007, () => V(0, 0, -1)), M.web, g);
      buckle(g, x, .028, R + .016, M);
    }
  }

  // ── 등판, 어깨끈, 힙벨트
  mesh(RB(.36, .68, .045, .022), M.foam, inner, [0, .47, -.155]);
  for (const s of [1, -1]) {
    mesh(webbing([V(s * .08, .77, -.17), V(s * .105, .79, -.235), V(s * .14, .68, -.3), V(s * .155, .51, -.3), V(s * .165, .36, -.24), V(s * .17, .27, -.18)], .075, .026, () => V(0, .25, -1)), M.foam, inner);
    mesh(webbing([V(s * .09, .85, -.14), V(s * .1, .815, -.24)], .014, .006, () => V(0, 1, -.2)), M.web, inner);
    mesh(webbing([V(s * .1, .185, -.17), V(s * .22, .185, -.18), V(s * .305, .17, -.215), V(s * .345, .155, -.28), V(s * .33, .145, -.35)], .09, .032, p => V(p.x, 0, .12)), M.foam, inner);
  }
  mesh(webbing([V(-.05, .81, -.15), V(-.035, .87, -.18), V(0, .885, -.185), V(.035, .87, -.18), V(.05, .81, -.15)], .018, .01, () => V(0, .3, -1)), M.web, inner);

  // 로고 (가운데 스트랩 오른쪽)
  mesh(sheet((u, v) => frontP(.034 + u * .168, .694 + v * .0361, .004), 16, 4, true), std(0xffffff, .7, { map: logoTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }), inner).castShadow = false;

  const items = group(inner, 0, .285, -.01);
  items.scale.set(.8, .8, .7);
  const slots = Object.values(outside).flat();
  slots.forEach(o => { bake(o); o.visible = false; });
  bake(roll); bake(inner, [roll, items, collar, ...slots]);
  // o: 0 = 말아서 닫힘, 1 = 활짝 열림
  const setOpen = o => {
    collar.morphTargetInfluences[0] = 1 - o;
    const k = 1 - Math.min(1, Math.max(0, o) / .45);
    roll.visible = k > .02;
    roll.scale.set(1, .3 + .7 * k, Math.max(.02, k));
  };
  setOpen(0);
  return { root, inner, items, outside, M, setOpen };
}

/* ───────── 장비 부품 ───────── */
// 모서리 네 곳에서 폴이 교차하는 돔 텐트의 표면 (반길이 L, 반폭 W, 높이 H). v: 0 바닥 ~ 1 꼭대기
function domeTent(L, W, H) {
  const ring = v => Math.max(0, Math.cos(v * PI / 2)) ** .9, up = v => H * Math.sin(v * PI / 2) + .006, edge = q => (1 - Math.min(1, Math.abs(q)) ** 6) ** (1 / 6);
  const at = (x, z, v, o) => { const p = V(x * ring(v), up(v), z * ring(v)); return o ? p.add(V(p.x / L / L, (p.y + .02) / H / H, p.z / W / W).normalize().multiplyScalar(o)) : p; };
  return {
    skin: (a, v, o = 0) => at(L * spow(Math.cos(a), 1 / 3), W * spow(Math.sin(a), 1 / 3), v, o), // 둘레 각도로
    side: (q, v, o = 0) => at(L * q, W * edge(q), v, o),  // 긴 면 (q: -1 ~ 1)
    end: (q, v, o = 0) => at(L * edge(q), W * q, v, o),   // 짧은 면
  };
}
// 아코디언처럼 접는 발포매트: 은색 윗면 + 노란 폼이 물결치며 겹친 블록 (x축 방향, 가운데가 원점)
const egg = (x, z) => .0036 * Math.cos(x * 118) * Math.cos(z * 118);
function foamBlock(g, len, h, d, n = 6) {
  const yel = std(0xf0c419, .85), sil = std(0xc9d0d4, .5, { metalness: .25 }), t = h / n;
  for (let i = 0; i < n; i++) {
    const top = i === n - 1, y = -h / 2 + t * (i + .5), wave = v => { v.y += egg(v.x, top ? v.z : d / 2) * (i % 2 ? 1 : -1); };
    mesh(sculpt(new THREE.BoxGeometry(len, t * .66, d, 90, 1, top ? 24 : 1), wave), yel, g, [0, y - t * .12, 0]);
    mesh(sculpt(new THREE.BoxGeometry(len * .998, t * .3, d * .985, 90, 1, top ? 24 : 1), wave), sil, g, [0, y + t * .33, 0]);
  }
}
// 캔버스에 그린 그림을 재질로
const picCache = {};
function pic(key, w, h, draw) {
  if (picCache[key]) return picCache[key];
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  draw(el.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (picCache[key] = t);
}
const C = {
  steel: () => std(0xcfd6db, .25, { metalness: .85 }), ti: () => std(0xb9bec4, .36, { metalness: .8 }), dark: () => std(0x2b3336, .55),
  white: () => std(0xfffaf0, .6), lamp: () => std(0xfff6cc, .2, { emissive: 0xffeb9a, emissiveIntensity: .9 }),
};
// 스터프색: 졸라맨 입구가 있는 원통 주머니
function stuffSack(g, r, h, color, accent) {
  mesh(sculpt(lathe(soft([[0, 0], [r * .72, 0], [r * .98, r * .3], [r * 1.02, h * .5], [r * .92, h * .78], [r * .5, h * .93], [r * .16, h * .98]]), 54), v => { const a = Math.atan2(v.z, v.x); const k = 1 + .035 * Math.sin(a * 9) * (v.y / h); v.x *= k; v.z *= k; }), cloth(color, {}, 3), g);
  mesh(TOR(r * .2, r * .07), std(accent, .7), g, [0, h * .97, 0], [1, 1, 1], [PI / 2, 0, 0]);
  mesh(lathe([[r * .12, 0], [r * .34, r * .3], [r * .3, r * .34], [0, r * .16]], 24), cloth(color, {}, 3), g, [0, h * .97, 0]);
  mesh(RB(r * .9, h * .2, .008, .003, 2), std(0xf4e8cc, .8), g, [0, h * .45, r * 1.0]);
}
function gasCan(g) { // 빨간 나사식 가스통 + 검정 캡
  const red = std(0xc8202b, .3, { metalness: .3 }), R = .0672;
  mesh(lathe([[0, .01], [.05, .01], [.058, 0], [.0685, .002], [.0695, .008], [.0675, .012]]), C.steel(), g);
  mesh(lathe([[R, .012], [R, .088], [.0655, .1], [.059, .115], [.046, .128], [.03, .135], [.02, .137]]), red, g);
  mesh(lathe(soft([[.029, .134], [.031, .137], [.03, .148], [.024, .152], [.022, .164], [.018, .168], [0, .168]])), std(0x1d2022, .5), g);
  const label = pic('gas', 256, 256, (c, w, h) => {
    c.fillStyle = '#f7f5ef'; c.beginPath(); c.moveTo(58, 10); c.lineTo(198, 10); c.lineTo(246, 70); c.lineTo(246, 186); c.lineTo(198, 246); c.lineTo(58, 246); c.lineTo(10, 186); c.lineTo(10, 70); c.closePath(); c.fill();
    c.fillStyle = '#c8202b'; c.beginPath(); c.moveTo(128, 34); c.bezierCurveTo(140, 66, 176, 84, 170, 122); c.bezierCurveTo(166, 150, 90, 150, 86, 122); c.bezierCurveTo(84, 100, 104, 96, 104, 72); c.bezierCurveTo(116, 78, 124, 64, 128, 34); c.fill();
    c.fillStyle = '#26292b'; c.font = '800 52px sans-serif'; c.textAlign = 'center'; c.fillText('230g', 128, 206);
  });
  mesh(sheet((u, v) => { const a = (u - .5) * 1.15; return V(Math.sin(a) * (R + .0008), .014 + v * .074, Math.cos(a) * (R + .0008)); }, 20, 2, true), std(0xffffff, .45, { map: label, transparent: true }), g);
}
function pot(g) { // 티타늄 머그형 코펠 + 접이식 와이어 손잡이
  const ti = std(0xa9a49c, .42, { metalness: .7 }), wire = std(0xb9b5ae, .3, { metalness: .8 }), R = .066;
  mesh(lathe([[0, 0], [R - .012, 0], [R - .003, .004], [R, .014], [R, .138], [R + .0035, .1405], [R + .0035, .143], [R - .002, .143]]), ti, g);
  mesh(lathe([[R + .002, .1435], [R + .002, .147], [R - .006, .149], [R - .012, .146], [0, .147]]), ti, g);
  for (let i = 0; i < 3; i++) mesh(CYL, C.dark(), g, [-.03 + i * .008, .1475, .035], [.0018, .002, .0018]);
  mesh(tube([[-.014, .148, .004], [-.017, .158, .004], [-.004, .176, .004], [.004, .176, .004], [.017, .158, .004], [.014, .148, .004]], .0024), wire, g);
  for (const y of [.122, .032]) mesh(RB(.012, .016, .03, .003, 2), wire, g, [R + .001, y, 0]);
  for (const s of [1, -1]) mesh(tube([[R, .126, s * .012], [R + .03, .127, s * .011], [R + .05, .124, s * .009], [R + .054, .11, s * .008], [R + .053, .062, s * .008], [R + .046, .047, s * .009], [R + .032, .042, s * .011], [R + .02, .03, s * .012], [R, .028, s * .012]], .0031, 70), wire, g);
  for (let i = 0; i < 4; i++) mesh(RB(.014 - (i % 2) * .005, .0016, .001, .0004, 1), std(0x7d7972, .6), g, [-.03, .04 + i * .022, Math.sqrt(R * R - .0009) + .0004], [1, 1, 1], [0, -.47, 0]);
}
function stove(g) { // 오목한 버너 헤드 + 네 갈래 삼발이 + 접이식 와이어 밸브
  const st = C.steel(), blk = std(0x2a2d2f, .7, { metalness: .3 }), brass = std(0xc79a45, .35, { metalness: .8 });
  mesh(CYL, blk, g, [0, .008, 0], [.017, .016, .017]);
  mesh(CYL, st, g, [0, .026, 0], [.02, .02, .02]);
  mesh(RB(.034, .026, .026, .004, 3), st, g, [-.014, .034, 0]);
  mesh(CYL, st, g, [0, .075, 0], [.0125, .078, .0125]);
  mesh(CYL, st, g, [0, .066, 0], [.0155, .026, .0155]);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .5; mesh(SPH, C.dark(), g, [Math.sin(a) * .0148, .066, Math.cos(a) * .0148], [.0045, .0045, .0025], [0, a, 0]); }
  mesh(CYL, brass, g, [.026, .036, 0], [.0085, .026, .0085], [0, 0, PI / 2]);
  mesh(RB(.012, .012, .014, .003, 2), std(0xd8322a, .5), g, [.004, .034, .018]);
  mesh(tube([[.036, .036, .006], [.06, .034, .014], [.1, .02, .017], [.104, .016, 0], [.1, .02, -.017], [.06, .034, -.014], [.036, .036, -.006]], .0021, 60), st, g);
  mesh(lathe([[.012, .11], [.02, .114], [.038, .128], [.0445, .134], [.046, .146], [.0445, .148], [.0425, .146], [.0415, .137]]), st, g);
  mesh(lathe([[.042, .14], [.028, .1375], [.012, .1355], [0, .135]]), blk, g);
  for (const [r, n] of [[.01, 6], [.02, 12], [.031, 18]]) for (let i = 0; i < n; i++) mesh(SPH, C.steel(), g, [Math.cos(i / n * PI * 2) * r, .1365 + r * .06, Math.sin(i / n * PI * 2) * r], [.0016, .0012, .0016]);
  for (let i = 0; i < 4; i++) {
    const a = group(g, 0, 0, 0); a.rotation.y = i * PI / 2 + .6;
    // 아래 고리에서 바깥으로 뻗어 위로 꺾이는 톱니 팔
    const sh = new THREE.Shape([[.016, .112], [.052, .118], [.066, .134], [.112, .17], [.108, .1745], [.1, .1705], [.097, .173], [.09, .167], [.087, .1695], [.08, .163], [.076, .164], [.056, .144], [.046, .127], [.016, .12]].map(q => new THREE.Vector2(...q)));
    mesh(new THREE.ExtrudeGeometry(sh, { depth: .0035, bevelEnabled: true, bevelSize: .0008, bevelThickness: .0008, bevelSegments: 1 }), st, a, [0, 0, -.0018]);
  }
}
function headlamp(g, strap) { // 넓은 밴드 + 렌즈 창이 큰 납작한 본체
  const red = std(0xd8402c, .45), sil = std(0xd5dadc, .35, { metalness: .4 }), blk = std(0x1f2325, .4);
  if (strap) {
    const band = (r, m, h = .034) => mesh(sculpt(new THREE.CylinderGeometry(r, r, h, 72, 1, true), v => { v.z *= .78; }), m, g, [0, .05, -.075]);
    band(.128, std(0x2b2f33, .9, { side: THREE.FrontSide, bumpMap: fabric('weave', 8) }));
    band(.1265, std(0xe9692c, .9, { side: THREE.BackSide, bumpMap: fabric('weave', 8) }));
    for (const y of [.041, .047]) band(.1284, std(0xe9692c, .8), .0022).position.y = y;
    for (const s of [1, -1]) mesh(RB(.01, .042, .008, .003, 2), red, g, [s * .07, .05, -.075 - .0835], [1, 1, 1], [0, s * .42, 0]);
  }
  const slope = v => { const k = 1 - .16 * Math.max(0, v.z / .024) - .1 * Math.abs(v.y / .035); v.x *= k; if (v.z > 0) v.y *= .94; };
  mesh(sculpt(RB(.122, .068, .046, .014, 6), slope), red, g, [0, .05, .03]);
  mesh(sculpt(RB(.1, .054, .012, .006, 5), v => { v.x *= 1 - .3 * (v.y < 0 ? -v.y / .027 : 0); }), sil, g, [0, .05, .052]);
  mesh(sculpt(RB(.084, .038, .01, .005, 5), v => { v.x *= 1 - .3 * (v.y < 0 ? -v.y / .019 : 0); }), blk, g, [0, .05, .0565]);
  for (const x of [-.024, 0, .024]) { mesh(CYL, C.steel(), g, [x, .051, .061], [.0112, .003, .0112], [PI / 2, 0, 0]); mesh(SPH, C.lamp(), g, [x, .051, .0625], [.0085, .0085, .0035]); }
  mesh(RB(.03, .01, .018, .004, 3), blk, g, [.012, .084, .03]);
}
function bottle(g) { // 하늘색 트라이탄 물병 (검정 손잡이 뚜껑)
  const cap = std(0x1f2a2d, .45);
  mesh(lathe(soft([[0, 0], [.03, .001], [.044, .008], [.046, .03], [.046, .18], [.043, .205], [.032, .222], [.031, .235]])), new THREE.MeshPhysicalMaterial({ color: 0x6fc0dc, roughness: .14, clearcoat: 1 }), g);
  mesh(CYL, cap, g, [0, .252, 0], [.037, .036, .037]);
  mesh(TOR(.022, .0048, PI), cap, g, [0, .268, 0], [1, .8, 1.6]);
}
// 납작한 지퍼 파우치의 앞면 점 (s: 1 앞 / -1 뒤)
const puffy = (w, h, d, e = 2.4) => (u, v, s) => { const x = u * 2 - 1, y = v * 2 - 1; return V(x * w / 2 * (1 - .03 * (1 - y * y)), v * h, s * d / 2 * Math.max(0, (1 - Math.abs(x) ** e) * (1 - Math.max(0, y) ** 2 * .96) * (1 - Math.max(0, -y) ** 8 * .8)) ** .62); };
function aidKit(g) { // 방수 구급 파우치: 노랑·주황 바탕에 남색 산 능선
  const art = pic('aid', 512, 400, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f39a1d'); sky.addColorStop(.4, '#f9b91f'); sky.addColorStop(1, '#fbe03a');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const ridge = (y, amp, col, k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + amp * (Math.sin(x * .013 * k + k) + .4 * Math.sin(x * .045 + k * 3))); c.lineTo(w, h); c.fill(); };
    ridge(168, 14, '#22345c', 1.2); ridge(232, 9, '#fbd52e', 1.8); ridge(338, 12, '#22345c', 2.3);
    c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(256, 226, 82, 0, 7); c.fill();
    c.fillStyle = '#d8322a'; c.fillRect(235, 172, 42, 108); c.fillRect(202, 205, 108, 42);
  });
  const P = puffy(.21, .165, .07), back = std(0xf3a51f, .5, { side: THREE.DoubleSide }), zip = std(0x1d2124, .6);
  mesh(sheet((u, v) => P(u, v, 1), 40, 30, true), std(0xffffff, .5, { map: art, side: THREE.DoubleSide }), g);
  mesh(sheet((u, v) => P(u, v, -1), 40, 30), back, g);
  mesh(RB(.216, .014, .014, .005, 3), zip, g, [0, .166, 0]);
  mesh(RB(.016, .012, .02, .004, 2), C.steel(), g, [-.07, .168, .004]);
  for (const s of [1, -1]) mesh(tube([[s * .104, .166, 0], [s * .122, .172, .004], [s * .126, .155, .008], [s * .11, .16, .004]], .0038), zip, g);
}
function foodPouch(g) { // 은색 동결건조 식품 파우치
  const art = pic('food', 440, 512, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#eceeee'); bg.addColorStop(.5, '#cdd2d4'); bg.addColorStop(1, '#e6e8e8');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,130,135,.5)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = 0; x <= w; x += 20) c.lineTo(x, 300 + i * 44 + 26 * Math.sin(x * .02 + i * 1.7)); c.stroke(); }
    c.fillStyle = '#1d3f86'; c.beginPath(); c.arc(220, 330, 154, 0, 7); c.fill();
    c.fillStyle = '#e9c987'; c.beginPath(); c.arc(220, 330, 138, 0, 7); c.fill();
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; // 늘 같은 그림이 나오게
    for (let i = 0; i < 120; i++) { const a = rnd() * 7, q = Math.sqrt(rnd()) * 122; c.save(); c.translate(220 + Math.cos(a) * q, 330 + Math.sin(a) * q); c.rotate(rnd() * 7); c.fillStyle = ['#f3dca6', '#dcae62', '#8b5a34', '#f7e6bd', '#6f8f3c'][i % 9 === 0 ? 4 : i % 4]; c.beginPath(); c.ellipse(0, 0, 22, 9, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#2458a8'; c.fillRect(106, 0, 228, 232);
    c.fillStyle = '#d23a2c'; c.fillRect(106, 232, 228, 66);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(220, 142, 52, 0, Math.PI); c.fill(); c.fillRect(196, 192, 48, 10); // 김이 나는 그릇
    c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; for (const x of [194, 220, 246]) { c.beginPath(); c.moveTo(x, 122); c.bezierCurveTo(x - 14, 104, x + 14, 92, x, 72); c.stroke(); }
    c.fillRect(138, 256, 164, 16);
  });
  const P = puffy(.17, .205, .085, 3), foil = std(0xc6ccce, .38, { metalness: .45, side: THREE.DoubleSide });
  mesh(sheet((u, v) => P(u, v, 1), 40, 36, true), std(0xffffff, .42, { map: art, side: THREE.DoubleSide }), g);
  mesh(sheet((u, v) => P(u, v, -1), 40, 36), foil, g);
  mesh(RB(.17, .012, .006, .002, 2), foil, g, [0, .208, 0]);
}
function polePair(g, cross) { // 코르크 그립 + 검정 연장 폼 + 주황 상단 샤프트, 레버 잠금
  const cork = std(0xd0a068, .9), foam = std(0x24282a, .95), org = std(0xe0532a, .35, { metalness: .35 }), low = std(0x3a3f43, .35, { metalness: .6 }), blk = C.dark();
  for (const s of [1, -1]) {
    const p = group(g, s * (cross ? 0 : .032), 0, s * .012);
    if (cross) { p.position.set(0, .25, s * .012); p.rotation.z = s * .3; p.translateY(-.25); }
    mesh(new THREE.ConeGeometry(.007, .03, 12), C.steel(), p, [0, -.012, 0], [1, 1, 1], [PI, 0, 0]);
    mesh(CYL, low, p, [0, .1, 0], [.0075, .2, .0075]);
    mesh(CYL, org, p, [0, .245, 0], [.0105, .13, .0105]);
    mesh(lathe([[.007, 0], [.026, .004], [.029, .008], [.01, .014]], 24), blk, p, [0, .03, 0]);
    for (const y of [.115, .19]) { mesh(CYL, blk, p, [0, y, 0], [.0135, .022, .0135]); mesh(RB(.01, .026, .014, .003, 2), y > .15 ? org : blk, p, [s * .016, y + .002, 0]); }
    mesh(CYL, foam, p, [0, .345, 0], [.0135, .085, .0135]);
    // 앞으로 살짝 숙인 인체공학 코르크 그립
    const h = group(p, 0, .385, 0); h.rotation.z = s * .16;
    mesh(lathe(soft([[0, 0], [.0155, 0], [.0165, .02], [.0145, .045], [.017, .075], [.0195, .092]]), 24), cork, h);
    mesh(SPH, foam, h, [s * .003, .1, 0], [.0245, .014, .02]);
    mesh(webbing([V(0, .098, .012), V(s * .034, .088, .016), V(s * .052, .045, .016), V(s * .05, .008, .012), V(s * .036, .02, .008), V(s * .024, .07, .004), V(0, .094, -.004)], .014, .003, () => V(0, 0, 1)), std(0x2b2f31, .9, { side: THREE.DoubleSide }), h);
  }
}
function zipPouch(g) { // 회색 다이니마 지퍼 파우치 + 주황 당김 끈
  const gray = dcf(0xa9afb1, 2, 1.4, true), zip = std(0x1d2124, .7), w = .22, h = .1, d = .1;
  mesh(sculpt(RB(w, h, d, .02, 8), v => { const u = v.y / h + .5; v.z *= 1 - .22 * u * u; v.y += .006 * (1 - (v.x / w * 2) ** 2) * u; const k = 1 + .012 * Math.sin(v.x * 60 + v.y * 40); v.z *= k; }), gray, g, [0, h / 2, 0]);
  mesh(webbing([V(-w / 2 - .003, .045, 0), V(-w / 2 - .003, .08, 0), V(-w / 2 + .014, .102, 0), V(-.05, .1075, 0), V(.05, .1075, 0), V(w / 2 - .014, .102, 0), V(w / 2 + .003, .08, 0), V(w / 2 + .003, .045, 0)], .022, .004, p => V(p.x * .5, p.y, 0)), zip, g);
  mesh(RB(.014, .009, .012, .003, 2), C.steel(), g, [.074, .11, 0]);
  mesh(tube([[.08, .11, 0], [.104, .108, .01], [.122, .08, .018], [.124, .045, .02]], .0032), std(0xef6a2e, .7), g);
  mesh(RB(.012, .02, .008, .003, 2), std(0xef6a2e, .6), g, [.124, .04, .02]);
  mesh(sheet((u, v) => V((u - .5) * .17, .034 + v * .02, d / 2 * (1 - .22 * .19) + .0025), 2, 1, true), std(0xf4f5f2, .6, { side: THREE.DoubleSide }), g);
}

/* ───────── 배낭 위로 보이는 수납 상태 ───────── */
export function buildItem(cat) {
  const g = new THREE.Group();
  switch (cat) {
    case 'shelter': stuffSack(g, .078, .32, 0x575d60, 0xf08a2c); break;
    case 'shelter1': stuffSack(g, .074, .3, 0xf2a922, 0x3a4043); break;
    case 'shelter2': stuffSack(g, .066, .27, 0xc3d8cd, 0xa9cf3a); break;
    case 'sleep': stuffSack(g, .098, .28, 0x2359a8, 0x5a5f62); break;
    case 'mat': stuffSack(g, .066, .25, 0xdcae22, 0x26292b); break;
    case 'foam': { const b = group(g, 0, .15, 0); b.rotation.z = PI / 2; foamBlock(b, .3, .11, .11); break; }
    case 'stove': stove(g); break;
    case 'cook': pot(g); break;
    case 'gas': gasCan(g); break;
    case 'light': headlamp(g, false); break;
    case 'water': bottle(g); break;
    case 'wear': stuffSack(g, .085, .24, 0x3f7a5c, 0x1f2a26); break;
    case 'chair': stuffSack(g, .062, .33, 0x26292b, 0x35a9d6); break;
    case 'aid': aidKit(g); break;
    case 'food': foodPouch(g); break;
    case 'pole': polePair(g, false); break;
    default: zipPouch(g);
  }
  return g;
}

/* ───────── 목록 아이콘용: 펼쳐 놓은 모습 ───────── */
export function buildGear(cat) {
  const g = new THREE.Group();
  switch (cat) {
    case 'shelter': { // 더블월: 폴이 바깥에 드러난 차콜 플라이 + 옆으로 활짝 열린 문 안쪽의 주황 이너텐트
      const out = domeTent(.31, .2, .27), inn = domeTent(.283, .15, .232), D = PI / 180;
      const fly = std(0x62686b, .5, { side: THREE.DoubleSide }), orange = std(0xf28a22, .6, { side: THREE.DoubleSide, emissive: 0x7a3200, emissiveIntensity: .35 }), black = std(0x26292a, .85, { side: THREE.DoubleSide });
      mesh(sheet((u, v) => out.skin(D * (135 + 270 * u), v), 150, 26), fly, g);
      const gap = v => .86 * Math.max(0, 1 - v / .8) ** .9; // 문이 열려 삼각형으로 비는 폭
      for (const s of [1, -1]) {
        mesh(sheet((u, v) => out.side(s * (.892 + (gap(v) - .892) * u), v), 12, 40, s > 0), fly, g);
        mesh(tube([...Array(16)].map((_, i) => { const v = i / 15 * .79; return out.side(s * gap(v), v, .003).toArray(); }), .0055), std(0x3d4244, .7), g);
      }
      mesh(sheet((u, v) => inn.skin(D * 360 * u, v), 150, 26), orange, g);
      mesh(sheet((u, v) => inn.skin(D * 360 * u, v * .12, .004), 150, 4), black, g);
      // 이너 문: 반쯤 걷어 둔 메쉬 창
      const door = (r, f, o) => inn.side(.2 + .36 * r * spow(Math.cos(f), .8), .4 + .27 * r * spow(Math.sin(f), .8), o);
      mesh(sheet((u, v) => door(v, u * PI * 2, .005), 48, 8), std(0x4a3a30, .95, { side: THREE.DoubleSide }), g);
      mesh(tube([...Array(41)].map((_, i) => door(1, i / 40 * PI * 2, .007).toArray()), .0038, 80), black, g);
      mesh(tube([.16, .28, .4, .52, .62].map(v => inn.side(-.19 + v * .06, v, .012).toArray()), .012), std(0xffb04e, .7), g);
      // 바깥 폴 두 개가 꼭대기에서 교차 + 짧은 릿지 폴
      const pole = std(0xc3c9cd, .28, { metalness: .8 });
      for (const s of [1, -1]) {
        mesh(tube([...Array(25)].map((_, i) => { const t = i / 24 * PI, k = Math.cos(t), e = Math.sign(k) * Math.abs(k) ** .9; return [e * .31 * .925, .27 * 1.05 * Math.sin(t) + .004, e * s * .2 * .94]; }), .0058, 80), pole, g);
        for (const c of [1, -1]) for (const v of [.2, .38, .56, .74]) { const p = out.skin(Math.atan2(c * s, c), v, .006); mesh(RB(.014, .02, .014, .004, 2), C.dark(), g, p.toArray()); }
      }
      mesh(tube([[0, .262, -.09], [0, .286, -.03], [0, .287, .03], [0, .262, .095]], .0052), pole, g);
      for (const x of [1, -1]) for (const z of [1, -1]) { const p = out.skin(Math.atan2(z, x), 0); mesh(tube([[p.x, .012, p.z], [p.x * 1.13, .003, p.z * 1.17]], .003), C.dark(), g); mesh(CYL, C.steel(), g, [p.x * 1.13, .01, p.z * 1.17], [.0045, .028, .0045]); }
      mesh(RB(.58, .01, .37, .004, 2), black, g, [0, 0, 0]);
      break;
    }
    case 'shelter1': { // 싱글월: 노란 한 겹 돔, 짧은 쪽 아치형 문과 환기구
      const T = domeTent(.3, .165, .275), wall = std(0xf4a51d, .55, { side: THREE.DoubleSide }), seam = std(0xd4860f, .7), D = PI / 180;
      mesh(sheet((u, v) => T.skin(D * 360 * u, v), 160, 30), wall, g);
      mesh(sheet((u, v) => T.skin(D * 360 * u, v * .085, .003), 160, 3), std(0x656b6e, .8, { side: THREE.DoubleSide }), g);
      for (const x of [1, -1]) for (const z of [1, -1]) {
        const a = Math.atan2(z, x);
        mesh(tube([...Array(22)].map((_, i) => T.skin(a, i / 21, .001).toArray()), .0052, 60), seam, g); // 폴이 지나는 능선
        for (const v of [.24, .46, .7]) mesh(RB(.013, .02, .013, .004, 2), C.dark(), g, T.skin(a, v, .006).toArray());
        const p = T.skin(a, 0), q = T.skin(a, .13, .005);
        mesh(tube([q.toArray(), [p.x * 1.01, .008, p.z * 1.02]], .0042), std(0xd8402c, .6), g); // 모서리 빨간 웨빙
        const h = T.skin(a, .24, .008);
        mesh(tube([h.toArray(), [p.x * 1.22, .004, p.z * 1.3]], .0024), std(0x8a8f92, .7), g);
        mesh(CYL, C.steel(), g, [p.x * 1.22, .01, p.z * 1.3], [.0045, .028, .0045]);
      }
      // 짧은 면의 아치형 문 지퍼 + 여밈
      mesh(tube([...Array(31)].map((_, i) => { const f = -.12 + i / 30 * (PI + .24); return T.end(.62 * spow(Math.cos(f), .7), .13 + .5 * Math.max(-.02, Math.sin(f)) ** .8 || .13, .0035).toArray(); }), .0042, 80), std(0xb56f08, .7), g);
      mesh(RB(.008, .024, .01, .003, 2), C.dark(), g, T.end(.6, .2, .008).toArray());
      // 긴 면 위쪽 환기구
      const p = T.side(-.3, .58, .004), vent = group(g, p.x, p.y, p.z); vent.rotation.set(.75, -.25, 0);
      mesh(new THREE.CylinderGeometry(.03, .036, .042, 28, 1, true), std(0xf4a51d, .55, { side: THREE.DoubleSide }), vent, [0, .014, 0]);
      mesh(TOR(.03, .0045), seam, vent, [0, .035, 0], [1, 1, 1], [PI / 2, 0, 0]);
      mesh(CYL, std(0x5a3a10, .95), vent, [0, .02, 0], [.029, .004, .029]);
      break;
    }
    case 'shelter2': { // 원폴 쉘터: 스틱 하나로 세우는 한 겹짜리 초경량 텐트
      const H = .36, d = .5, wall = dcf(0xb4d0c3, 5, 1.6, true, { side: THREE.DoubleSide });
      const skin = (a, v) => { const k = (1 - v) ** 1.18, x = .31 * spow(Math.cos(a), .42), z = .225 * spow(Math.sin(a), .42), sag = 1 - .1 * Math.sin(v * PI) * (1 - Math.abs(Math.sin(a * 2)) ** 3 * .6); return V(x * k * sag, .012 + v * H, z * k * sag); };
      const F0 = PI / 2 + d, F1 = PI * 2.5 - d;
      mesh(sheet((u, v) => skin(F0 + (F1 - F0) * u, v), 90, 24), wall, g);
      // 문: 한쪽은 닫혀 있고 한쪽은 걷어 묶음
      mesh(sheet((u, v) => skin(PI / 2 + .04 + (d - .04) * u, v), 14, 24), wall, g);
      mesh(tube([...Array(10)].map((_, i) => skin(PI / 2 - d, i / 9 * .93).toArray()), .013), std(0xdcebe3, .6), g);
      mesh(RB(.022, .03, .03, .006, 2), std(0xa9cf3a, .6), g, skin(PI / 2 - d, .42).toArray());
      for (const c of [PI * .25, PI * .75, PI * 1.25, PI * 1.75]) { // 모서리 솔기 + 팩
        mesh(tube([...Array(12)].map((_, i) => skin(c, i / 11 * .97).toArray()), .0042), C.dark(), g);
        const p = skin(c, 0); mesh(tube([p.toArray(), [p.x * 1.14, .004, p.z * 1.14]], .003), std(0xa9cf3a, .6), g); mesh(CYL, C.steel(), g, [p.x * 1.14, .012, p.z * 1.14], [.005, .034, .005]);
      }
      mesh(CYL, C.dark(), g, [0, H / 2, .02], [.0065, H, .0065]); // 가운데 스틱
      mesh(CYL, std(0xb98a55, .9), g, [0, H * .9, .01], [.0105, .05, .0105]);
      mesh(SPH, C.dark(), g, [0, H + .014, 0], [.02, .013, .017]);
      mesh(RB(.58, .012, .41, .005, 2), std(0x34403c, .9), g, [0, .002, 0]);
      mesh(RB(.55, .075, .02, .008, 2), std(0x34403c, .9), g, [0, .04, -.185]); // 물이 안 들어오게 올린 바닥 턱
      break;
    }
    case 'sleep': { // 머미형 다운 침낭: 얼굴 쪽이 열려 남색 안감이 보임
      const b = group(g); b.rotation.set(-.95, 0, .5);
      const wid = curveOf([[0, .06], [.05, .08], [.2, .092], [.62, .122], [.8, .115], [.92, .088], [1, .03]]), L = .62;
      const P = (a, t, o = 0) => {
        const puff = .0022 * Math.sin(t * 52 + 1.2 * Math.sin(a * 2)) + .0012 * Math.sin(t * 90 + a * 4) + .0011 * Math.sin(a * 9 + t * 21), w = wid(t) + puff + o;
        return V(w * Math.cos(a), (t - .5) * L, w * .62 * Math.sin(a));
      };
      mesh(sheet((u, v) => P(u * PI * 2, v), 72, 110), std(0x2560b4, .5, { side: THREE.DoubleSide }), b);
      for (const v of [0, 1]) mesh(SPH, std(0x2560b4, .5), b, [0, (v - .5) * L, 0], [wid(v) * 1.02, .016, wid(v) * .64]);
      // 얼굴 구멍
      const hole = (f, r, o) => { const x = .078 * r * Math.cos(f), t = .845 + .1 * r * Math.sin(f) - .02 * Math.cos(f) * r, w = wid(t), k = Math.min(.98, Math.abs(x) / w); return V(x, (t - .5) * L, w * .62 * Math.sqrt(1 - k * k) + o); };
      mesh(sheet((u, v) => hole(u * PI * 2, v, .008 - .004 * (1 - v)), 48, 8), std(0x17233f, .8, { side: THREE.DoubleSide }), b);
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(28)].map((_, i) => hole(i / 28 * PI * 2, 1.04, .006)), true), 90, .0125, 10, true), std(0x2f6cc4, .5), b);
      for (const y of [-.03, .005, .04]) mesh(tube([[-.05, .205 + y, .068], [0, .197 + y, .076], [.05, .205 + y, .068]], .0085), std(0x22345c, .7), b);
      mesh(tube([...Array(20)].map((_, i) => P(.55, .1 + i / 19 * .62, .003).toArray()), .0032, 80), std(0x14203a, .6), b);
      break;
    }
    case 'mat': { // 가로 칸이 촘촘한 노란 경량 에어 매트 (발치가 좁은 머미형)
      const b = group(g, 0, .03, 0), n = 21, L = .62; b.rotation.set(.5, 0, 0);
      const half = t => (.148 - .046 * t) * (1 - Math.abs(t * 2 - 1) ** 7) ** .42;
      const cell = t => Math.abs(Math.sin(t * PI * n)) ** .55;
      mesh(sheet((u, v) => {
        const t = .002 + v * .996, a = u * PI * 2, c = cell(t), w = half(t) * (.975 + .025 * c), h = .032 * (.7 + .3 * c) * Math.min(1, half(t) / .05);
        return V(w * spow(Math.cos(a), .45), h * spow(Math.sin(a), .62), (t - .5) * L);
      }, 64, n * 12), std(0xe2b01c, .48, { side: THREE.DoubleSide }), b);
      const vx = .083, vz = .295;
      mesh(CYL, std(0x24282a, .5), b, [vx, .006, vz], [.015, .022, .015], [PI / 2, 0, -.4]);
      mesh(CYL, std(0x3c4245, .5), b, [vx + .006, .006, vz + .014], [.011, .014, .011], [PI / 2, 0, -.4]);
      break;
    }
    case 'foam': { // 접이식 발포매트: 지그재그로 펼치는 중
      const yel = std(0xf0c419, .85), sil = std(0xccd3d7, .45, { metalness: .25 }), W = .36, D = .105, up = 1.12;
      const slab = (parent, flip) => {
        for (const [m, y, h] of [[yel, -.0045, .011], [sil, .004, .007]]) mesh(sculpt(new THREE.BoxGeometry(W, h, D, 64, 1, 18), v => { v.y += egg(v.x, v.z); }), m, parent, [0, y * flip, 0]);
      };
      let z = -.17, y = 0;
      for (let i = 0; i < 7; i++) {
        const s = i % 2 ? -1 : 1, a = i === 6 ? .06 : up, dz = Math.cos(a) * D, dy = Math.sin(a) * D * s;
        const p = group(g, 0, y + dy / 2 + .01, z + dz / 2); p.rotation.x = -a * s; slab(p, 1);
        z += dz; y = Math.max(0, y + dy);
      }
      break;
    }
    case 'stove': stove(g); break;
    case 'cook': pot(g); break;
    case 'gas': gasCan(g); break;
    case 'light': headlamp(g, true); break;
    case 'water': bottle(g); break;
    case 'wear': { // 촘촘한 가로 누빔 다운 재킷 (스탠드 칼라 + 가슴 라벨)
      const m = std(0x3f7f60, .5, { side: THREE.DoubleSide }), H = .31, n = 13;
      const wid = curveOf([[0, .098], [.08, .104], [.5, .108], [.8, .118], [.9, .104], [1, .05]]), dep = curveOf([[0, .05], [.5, .056], [.85, .05], [1, .04]]);
      const q = t => .82 + .18 * Math.abs(Math.sin(t * PI * n)) ** .5;
      const P = (a, t, o = 0) => V((wid(t) - .012 * (1 - q(t)) * 5 + o) * spow(Math.cos(a), .8), t * H, (dep(t) * q(t) + o) * spow(Math.sin(a), .8));
      mesh(sheet((u, v) => P(u * PI * 2, v), 60, n * 12), m, g);
      // 소매
      for (const s of [1, -1]) {
        const cv = new THREE.CatmullRomCurve3([V(s * .062, .262, 0), V(s * .122, .238, .002), V(s * .158, .17, .008), V(s * .17, .085, .016), V(s * .172, .035, .02)]), k = 12;
        mesh(sheet((u, v) => {
          const c = cv.getPoint(v), t = cv.getTangent(v), nx = V(t.y, -t.x, 0).normalize(), a = u * PI * 2, r = (.045 - .019 * v) * Math.min(1, .35 + v * 5) * (.84 + .16 * Math.abs(Math.sin(v * PI * k)) ** .5);
          return c.addScaledVector(nx, r * Math.cos(a)).add(V(0, 0, r * 1.05 * Math.sin(a)));
        }, 28, k * 10), m, g);
        mesh(CYL, std(0x22352c, .8), g, [s * .172, .034, .02], [.0245, .012, .0255]);
      }
      // 칼라
      for (const [y, r] of [[.306, .054], [.324, .052], [.341, .05]]) mesh(TOR(r, .0125), m, g, [0, y, -.002], [1, .8, 1], [PI / 2, 0, 0]);
      mesh(CYL, std(0x1b2a23, .95), g, [0, .338, -.002], [.046, .012, .036]);
      mesh(tube([...Array(14)].map((_, i) => P(PI / 2, i / 13 * .97, .002).toArray()).concat([[0, .32, .052], [0, .35, .05]]), .0036, 80), std(0x1d2a24, .5), g);
      mesh(RB(.034, .014, .004, .001, 2), std(0xf0ede2, .6), g, [.056, .222, .052], [1, 1, 1], [0, .22, 0]);
      for (const s of [1, -1]) mesh(tube([[s * .066, .1, .047], [s * .082, .05, .041]], .0026), std(0x1d2a24, .5), g);
      break;
    }
    case 'chair': { // 허브에서 폴이 뻗는 경량 체어: 검정 천 + 회색 메쉬 + 하늘색 프레임
      const fab = std(0x26292b, .9, { side: THREE.DoubleSide, bumpMap: fabric('weave', 6) }), net = std(0xa9afb1, .9, { side: THREE.DoubleSide, bumpMap: fabric('weave', 10), bumpScale: 1.6 }), blue = std(0x2fa8d8, .32, { metalness: .4 }), blk = C.dark();
      const mid = new THREE.CatmullRomCurve3([V(0, .215, .15), V(0, .168, .06), V(0, .175, -.03), V(0, .28, -.105), V(0, .455, -.165)]);
      const rim = new THREE.CatmullRomCurve3([V(.16, .245, .155), V(.176, .252, .06), V(.18, .285, -.03), V(.168, .37, -.105), V(.13, .475, -.17)]);
      const seat = (u, v, o = 0) => { const x = u * 2 - 1, k = Math.abs(x) ** 2.2, a = mid.getPoint(v), b = rim.getPoint(v); return V(b.x * x, a.y + (b.y - a.y) * k + o * .5, a.z + (b.z - a.z) * k + o); };
      mesh(sheet((u, v) => seat(u, v), 36, 44), fab, g);
      mesh(sheet((u, v) => { const t = .6 + v * .33, w = .2 + .1 * v; return seat(.5 + (u - .5) * 2 * w, t, .003); }, 20, 20), net, g);
      for (const s of [0, 1]) mesh(tube([...Array(20)].map((_, i) => seat(s, i / 19).toArray()), .0052, 60), blue, g);
      for (const v of [0, 1]) mesh(tube([...Array(16)].map((_, i) => seat(i / 15, v).toArray()), .0048, 40), blk, g);
      mesh(tube([[-.066, .125, 0], [.066, .125, 0]], .0085), blue, g);
      for (const s of [1, -1]) {
        mesh(RB(.032, .036, .036, .009, 3), blk, g, [s * .07, .125, 0]);
        for (const z of [1, -1]) {
          mesh(tube([[s * .072, .122, z * .008], [s * .152, .008, z * .13 - .005]], .0078), blue, g);
          mesh(CYL, blk, g, [s * .15, .012, z * .127 - .005], [.0115, .026, .0115], [z * .75, 0, s * .55]);
        }
        mesh(tube([[s * .072, .128, .008], [s * .12, .185, .085], [s * .16, .243, .153]], .0072), blue, g);
        mesh(tube([[s * .072, .128, -.008], [s * .112, .27, -.115], [s * .13, .472, -.172]], .0072), blue, g);
        for (const v of [.02, .985]) mesh(SPH, blk, g, seat(s > 0 ? 1 : 0, v).toArray(), [.012, .012, .012]);
      }
      break;
    }
    case 'aid': aidKit(g); break;
    case 'food': foodPouch(g); break;
    case 'pole': polePair(g, true); break;
    default: zipPouch(g);
  }
  return g;
}
