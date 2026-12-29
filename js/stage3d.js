// PACKING LAB – 3D 무대 (곰 캐릭터 + 배낭)
// 2D 배경(SVG) 위에 투명 WebGL 캔버스를 겹치고, CSS 카메라와 같은 좌표계로 투영한다.
// 3D 좌표: x = 월드 px, y = 지면(groundY)에서 위로 px, z = 화면 쪽(+)
import * as THREE from 'three';
import { buildPack, buildItem, group, mesh, std, SPH, CYL, sculpt, fabric, bake, FOAM_LIFT } from './gear3d.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
const smooth = u => u * u * (3 - 2 * u);
const ease3 = u => (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const bell = u => Math.sin(Math.PI * clamp(u, 0, 1));
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ───────── 곰 (매끈한 토이 스타일의 아기곰, 높이 ≈ 1.12) ───────── */
const BEAR_H = 1.12;
const HIP = .2; // 골반 높이 (짧은 다리)
// 손에 드는 등산 지도 그림
function mapTexture() {
  const el = document.createElement('canvas'), c = el.getContext('2d');
  el.width = 256; el.height = 208;
  const poly = (color, ...p) => { c.fillStyle = color; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 208);
  c.fillStyle = '#cfe8f3'; c.fillRect(14, 14, 228, 180);
  poly('#7fa6b8', [14, 120], [62, 48], [96, 92], [128, 58], [186, 128], [14, 128]);
  poly('#fff', [62, 48], [48, 69], [60, 65], [68, 73], [76, 66]); poly('#fff', [128, 58], [116, 72], [128, 70], [140, 72]);
  c.fillStyle = '#a9d07c'; c.fillRect(14, 112, 228, 82);
  c.fillStyle = '#8cc3dd'; c.beginPath(); c.ellipse(70, 172, 40, 14, -.1, 0, 7); c.fill();
  c.strokeStyle = '#f0803a'; c.lineWidth = 6; c.lineCap = 'round'; c.setLineDash([9, 12]);
  c.beginPath(); c.moveTo(36, 142); c.bezierCurveTo(100, 118, 110, 186, 160, 168); c.bezierCurveTo(210, 150, 160, 130, 194, 106); c.stroke();
  c.fillStyle = '#ea5a3a'; c.beginPath(); c.arc(194, 66, 21, Math.PI * .85, Math.PI * 2.15); c.lineTo(194, 106); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(194, 66, 8, 0, 7); c.fill();
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/* ───────── 이음매 없는 몸: 부드럽게 합친 거리함수(SDF)를 표면으로 뽑아 관절에 스키닝 ───────── */
const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ellip = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c), q = Math.hypot(x / a / a, y / b / b, z / c / c); return k < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / q; };
// 두께가 변하는 막대 (y축 0 → -len)
const limb = (x, y, z, len, r0, r1) => { const t = clamp(-y / len, 0, 1); return Math.hypot(x, y + t * len, z) - lerp(r0, r1, t); };
// Surface Nets: 격자에서 매끈한 표면 추출
function sdfGeometry(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const pos = [], nor = [], idx = [], cell = new Int32Array(nx * ny * nz).fill(-1), e = .0015;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) {
      if (a & (1 << b)) continue;
      const p = [a & 1, a >> 1 & 1, a >> 2 & 1], q = [...p]; q[b] = 1;
      const da = D[id(i + p[0], j + p[1], k + p[2])], db = D[id(i + q[0], j + q[1], k + q[2])];
      if ((da < 0) === (db < 0)) continue;
      const t = da / (da - db); c++;
      x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t;
    }
    if (!c) continue;
    let v = [lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h], g;
    for (let s = 0; s < 2; s++) { // 실제 표면으로 밀착 + 정확한 법선
      g = [f(v[0] + e, v[1], v[2]) - f(v[0] - e, v[1], v[2]), f(v[0], v[1] + e, v[2]) - f(v[0], v[1] - e, v[2]), f(v[0], v[1], v[2] + e) - f(v[0], v[1], v[2] - e)];
      const l = Math.hypot(...g) || 1, d = clamp(f(...v), -h, h); g = g.map(w => w / l); v = v.map((w, m) => w - g[m] * d);
    }
    cell[id(i, j, k)] = pos.length / 3; pos.push(...v); nor.push(...g);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, k)] < 0;
    const quad = (o, a, b, c, d) => { if (s !== (D[o] < 0)) (s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c)); };
    quad(id(i + 1, j, k), cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)]);
    quad(id(i, j + 1, k), cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)]);
    quad(id(i, j, k + 1), cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
const ARM_BIND = 1.25; // 팔을 옆으로 벌린 자세로 만들어 올리든 내리든 고르게 휘도록
function buildBody(root, B, mat) {
  const { spine, arms, legs } = B, SX = .142, SY = .258, cs = Math.cos(ARM_BIND), sn = Math.sin(ARM_BIND);
  // 좌표는 골반 기준. 좌우 대칭이라 |x| 로 계산
  const torso = (x, y, z) => {
    const u = clamp((y - .13) / .21, -1, 1), k = 1 - .16 * Math.max(0, u) + .05 * Math.max(0, -u);
    return smin(ellip(x / k, y - .13, z / k, .19, .21, .172), Math.hypot(x, y - .052, z + .178) - .044, .03);
  };
  const armL = (x, y) => [(x - SX) * cs + (y - SY) * sn, -(x - SX) * sn + (y - SY) * cs]; // 어깨 기준 (아래로 뻗은 팔)
  const arm = (x, y, z) => { const [ax, ay] = armL(x, y); return smin(limb(ax, ay, z, .125, .049, .053), Math.hypot(ax, ay + .134, z - .003) - .058, .03); };
  const leg = (x, y, z) => smin(limb(x - .09, y + .015, z, .115, .079, .069), ellip(x - .09, y + .15, z - .026, .074, .048, .093), .045);
  const f = (x, y, z) => { x = Math.abs(x); const t = torso(x, y, z); return Math.min(smin(t, arm(x, y, z), .035), smin(t, leg(x, y, z), .05)); };
  const geo = sdfGeometry(f, [-.4, -.225, -.25], [.4, .37, .21], .0115);
  const P = geo.attributes.position, si = [], sw = [];
  // 뼈 순서: 0 몸통, 왼쪽(1 어깨 2 팔꿈치 3 골반 4 무릎 5 발목), 오른쪽(+5)
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x), o = x >= 0 ? 0 : 5, t = torso(ax, y, z), da = arm(ax, y, z), dl = leg(ax, y, z);
    if (da < dl) {
      const w = sstep(-.05, .012, t - da), e = sstep(.045, .115, -armL(ax, y)[1]);
      si.push(0, 1 + o, 2 + o, 0); sw.push(1 - w, w * (1 - e), w * e, 0);
    } else {
      const w = sstep(-.04, .045, t - dl), k = sstep(.035, .115, -y), a = sstep(.105, .16, -y);
      si.push(0, 3 + o, 4 + o, 5 + o); sw.push(1 - w, w * (1 - k), w * k * (1 - a), w * k * a);
    }
    P.setY(i, y + HIP);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  arms.L.sh.rotation.z = ARM_BIND; arms.R.sh.rotation.z = -ARM_BIND;
  root.updateMatrixWorld(true);
  const m = new THREE.SkinnedMesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  root.add(m);
  m.bind(new THREE.Skeleton(['L', 'R'].reduce((b, k) => [...b, arms[k].sh, arms[k].el, legs[k].hp, legs[k].kn, legs[k].an], [spine])), new THREE.Matrix4());
  return m;
}
// 짧은 벨벳 같은 표면: 가장자리가 은은히 밝고 아주 고운 결만 살짝
function velvet(color, sheen) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .82, sheen: .55, sheenRoughness: .5, sheenColor: new THREE.Color(sheen) });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRaw = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRaw;
      float hs(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ns(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .955 + .09 * ns(vRaw * 26.);');
  };
  return m;
}

function buildBear() {
  const M = {
    fur: velvet(0xa3683c, 0xffc890), cream: velvet(0xfdebd0, 0xffffff), brow: std(0x5f361c, .9), iris: std(0x6b3a1c, .25), pink: std(0xf3aaa0, .7), pad: std(0xf6d9bd, .7),
    blush: new THREE.MeshStandardMaterial({ color: 0xff9a86, roughness: 1, transparent: true, opacity: .5, depthWrite: false }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x1c1210, roughness: .18, clearcoat: 1, clearcoatRoughness: .08 }),
    white: new THREE.MeshBasicMaterial({ color: 0xffffff }), mouth: std(0x7c2a22, .7, { side: THREE.DoubleSide }), tongue: std(0xf07a6c, .6),
    hat: std(0x7f9f45, .8, { bumpMap: fabric('felt', 3), bumpScale: .5, side: THREE.DoubleSide }),
    band: std(0xee7c37, .75), scarf: std(0xf07f38, .72), leaf: std(0x74b83f, .6),
    strap: std(0x26352e, .8), gold: std(0xf3c14e, .3, { metalness: .6 }),
  };
  const root = new THREE.Group();
  const hips = group(root, 0, HIP, 0);
  const spine = group(hips);

  // 몸통: 아래가 통통한 물방울 하나로 이음매 없이
  const pear = v => { const k = 1 - .16 * Math.max(0, v.y) + .05 * Math.max(0, -v.y); v.x *= k; v.z *= k; };
  mesh(sculpt(SPH.clone(), pear), M.cream, spine, [0, .125, .07], [.136, .158, .118]);
  // 스카프: 목 둘레 + 매듭 + 두 갈래 끝자락
  mesh(new THREE.TorusGeometry(.118, .036, 18, 56), M.scarf, spine, [0, .318, .012], [1.06, 1, 1], [Math.PI / 2 + .12, 0, 0]);
  mesh(SPH, M.scarf, spine, [0, .288, .168], [.036, .031, .028]);
  const tail = sculpt(new THREE.SphereGeometry(1, 28, 20), v => { v.x *= .72 - v.y * .42; });
  for (const s of [1, -1]) mesh(tail, M.scarf, spine, [s * .043, .24, .17], [.046, .062, .015], [-.06, s * .25, s * .52]);

  // 머리 (몸보다 크게): 볼이 통통한 둥근 얼굴
  const neck = group(spine, 0, .34, 0);
  const head = group(neck);
  head.scale.setScalar(1.25);
  const HR = [.2, .176, .176], HY = .162, cheek = y => 1 + .07 * Math.max(0, -y) - .05 * Math.max(0, y);
  mesh(sculpt(new THREE.SphereGeometry(1, 56, 40), v => { v.x *= cheek(v.y); }), M.fur, head, [0, HY, 0], HR);
  const faceZ = (x, y) => { const v = (y - HY) / HR[1], u = x / HR[0] / cheek(v); return HR[2] * Math.sqrt(Math.max(0, 1 - u * u - v * v)); };
  mesh(SPH, M.cream, head, [0, .106, .143], [.078, .061, .058]);
  mesh(sculpt(SPH.clone(), v => { if (v.y < 0) v.x *= 1 + v.y * .4; }), M.black, head, [0, .142, .194], [.028, .019, .018]);
  mesh(SPH, M.white, head, [.008, .151, .2095], [.008, .004, .003], [0, 0, -.2]);
  // 활짝 웃는 입
  const mouth = group(head, 0, .107, .1975);
  mouth.rotation.x = .22;
  for (const s of [1, -1]) mesh(new THREE.TorusGeometry(.017, .0032, 8, 20, Math.PI), M.black, mouth, [s * .017, .003, .001], [1, .7, 1], [0, s * .16, Math.PI]);
  mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.mouth, mouth, [0, -.006, -.004], [.029, .04, .013]);
  mesh(SPH, M.tongue, mouth, [0, -.032, .001], [.018, .0115, .009]);
  const eyes = [];
  for (const s of [1, -1]) {
    const ex = s * .084, ey = .172, eye = group(head, ex, ey, faceZ(ex, ey) - .004);
    eye.rotation.set(-.06, s * .4, 0);
    mesh(SPH, M.black, eye, [0, 0, 0], [.0305, .037, .017]);
    mesh(SPH, M.iris, eye, [0, -.0075, .0035], [.022, .0255, .0148]);
    mesh(SPH, M.black, eye, [0, .0005, .0045], [.0205, .0245, .0152]);
    mesh(SPH, M.white, eye, [.0085, .0135, .0165], [.0105, .0118, .004]);
    mesh(SPH, M.white, eye, [-.0095, -.0125, .0165], [.0048, .0052, .003]);
    mesh(new THREE.CapsuleGeometry(.0048, .017, 4, 10), M.brow, head, [s * .083, .2265, faceZ(s * .083, .2265) + .001], [1, 1, .6], [-.35, s * .4, Math.PI / 2 - s * .22]);
    eyes.push(eye);
    const bx = s * .128, by = .115;
    mesh(SPH, M.blush, head, [bx, by, faceZ(bx, by) - .003], [.03, .019, .007], [.2, s * .78, 0]).castShadow = false;
  }
  // 모자: 둥근 챙 + 주황 띠 + 새싹 잎, 귀는 모자 옆으로 쏙
  const hat = group(head, 0, .262, 0);
  hat.rotation.set(-.17, 0, .1);
  const prof = pts => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(48).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), 64);
  mesh(prof([[.168, -.012], [.215, -.016], [.252, -.008], [.259, .001], [.25, .008], [.212, .004], [.182, .012], [.176, .04], [.166, .085], [.137, .134], [.078, .159], [0, .165]]), M.hat, hat, [0, 0, 0], [1, 1, .95]);
  mesh(prof([[.181, .012], [.1835, .028], [.177, .048], [.171, .05]]), M.band, hat, [0, 0, 0], [1, 1, .95]);
  for (const [x, y, rz, k] of [[.118, .06, .75, .9], [.135, .07, 0, 1.1], [.15, .055, -.85, .95]])
    mesh(sculpt(new THREE.SphereGeometry(1, 18, 14), v => { v.x *= 1 - v.y * v.y * .35; }), M.leaf, hat, [x, y, .128 - (x - .118) * .6], [.016 * k, .03 * k, .008], [-.1, .7, rz]);
  for (const s of [1, -1]) {
    mesh(SPH, M.fur, hat, [s * .15, .118, -.02], [.062, .062, .034], [0, s * .12, -s * .3]);
    mesh(SPH, M.pink, hat, [s * .152, .12, .006], [.038, .038, .016], [0, s * .12, -s * .3]);
  }

  // 팔 (짧고 통통하게, 끝으로 갈수록 도톰)
  const arms = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const sh = group(spine, s * .142, .258, 0), el = group(sh, 0, -.078, 0);
    arms[k] = { sh, el };
  }
  // 다리 + 발바닥 젤리
  const legs = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const hp = group(hips, s * .09, 0, 0);
    const kn = group(hp, 0, -.075, 0);
    const an = group(kn, 0, -.07, 0);
    mesh(SPH, M.pad, an, [0, -.054, .012], [.034, .008, .032]);
    for (const [x, z] of [[-.041, .052], [-.015, .072], [.015, .072], [.041, .052]]) mesh(SPH, M.pad, an, [x, -.052 + z * .1, z], [.0125, .009, .0145]);
    legs[k] = { hp, kn, an };
  }
  // 인사할 때 드는 지도 (세 번 접힌 종이)
  const map = group(spine, -.115, .14, .232);
  map.rotation.set(-.12, .12, .16);
  mesh(sculpt(new THREE.PlaneGeometry(.23, .185, 30, 1), v => { const u = (v.x / .23 + .5) * 3; v.z = .016 * (Math.abs(((u + 1) % 2) - 1) - .5); }).toNonIndexed(), std(0xffffff, .85, { map: mapTexture(), side: THREE.DoubleSide }), map).geometry.computeVertexNormals();
  map.visible = false;

  // 배낭을 멨을 때만 보이는 어깨끈 + 가슴 버클
  const straps = group(spine);
  for (const s of [1, -1]) mesh(new THREE.TorusGeometry(.142, .016, 10, 48), M.strap, straps, [s * .1, .2, -.008], [1.22, .92, 1.25], [0, Math.PI / 2 - s * .14, s * .1]);

  // 배낭을 메는 위치 (등)
  const socket = group(spine, 0, -.03, -.315);
  socket.rotation.y = Math.PI;

  buildBody(root, { spine, arms, legs }, M.fur);
  // 함께 움직이는 부품끼리 합쳐서 가볍게
  eyes.forEach(e => bake(e)); bake(map); bake(straps); bake(head, eyes); bake(spine, [neck, map, straps, socket, arms.L.sh, arms.R.sh]);
  for (const k of 'LR') bake(legs[k].an);
  return { root, hips, spine, neck, head, eyes, arms, legs, socket, straps, map };
}

function restPose() {
  return {
    hipsY: 0, hipsRY: 0, hipsRZ: 0, lean: 0, twist: 0, hX: 0, hY: 0, hZ: 0,
    shL: [0, 0, .14], shR: [0, 0, -.14], elL: [-.18, 0, 0], elR: [-.18, 0, 0],
    hipL: 0, hipR: 0, knL: 0, knR: 0, anL: 0, anR: 0,
  };
}
// 보행 사이클 (phi: 위상, k: 강도)
function addWalk(P, phi, k) {
  if (k <= 0) return;
  const s = Math.sin(phi), c = Math.cos(phi);
  P.hipL += -.5 * s * k;
  P.hipR += .5 * s * k;
  P.knL += (.08 + .85 * Math.max(0, c)) * k;
  P.knR += (.08 + .85 * Math.max(0, -c)) * k;
  P.anL += (-.5 * Math.max(0, c) + .25 * s) * k;
  P.anR += (-.5 * Math.max(0, -c) - .25 * s) * k;
  P.shL[0] += .5 * s * k;
  P.shR[0] += -.5 * s * k;
  P.elL[0] += -.25 * Math.max(0, -s) * k;
  P.elR[0] += -.25 * Math.max(0, s) * k;
  P.hipsY += (-.008 + .011 * Math.cos(2 * phi)) * k;
  P.hipsRZ += .1 * s * k;   // 좌우로 뒤뚱
  P.hipsRY += -.09 * s * k;
  P.twist += .13 * s * k;
  P.lean += .07 * k;
  P.hZ += -.07 * s * k;
  P.hX += -.02 * Math.cos(2 * phi) * k;
}
function applyPose(B, P) {
  B.hips.position.y = HIP + P.hipsY;
  B.hips.rotation.set(0, P.hipsRY, P.hipsRZ);
  B.spine.rotation.set(P.lean, P.twist, 0);
  B.neck.rotation.set(P.hX, P.hY, P.hZ);
  B.arms.L.sh.rotation.set(...P.shL); B.arms.R.sh.rotation.set(...P.shR);
  B.arms.L.el.rotation.set(...P.elL); B.arms.R.el.rotation.set(...P.elR);
  B.legs.L.hp.rotation.x = P.hipL; B.legs.R.hp.rotation.x = P.hipR;
  B.legs.L.kn.rotation.x = P.knL; B.legs.R.kn.rotation.x = P.knR;
  B.legs.L.an.rotation.x = P.anL; B.legs.R.an.rotation.x = P.anR;
}

/* ───────── 무대 ───────── */
export function createStage(canvas, TL) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  scene.add(new THREE.HemisphereLight(0xe4f1ff, 0x7da653, .95));
  const sun = new THREE.DirectionalLight(0xffedc8, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xcfe3ff, .55);
  scene.add(fill, fill.target);

  // 유리·금속·눈동자에 비치는 하늘과 풀밭
  {
    const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    env.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 p; void main(){ vec3 n = normalize(p); vec3 c = mix(vec3(.3,.42,.2), vec3(.72,.87,1.), smoothstep(-.12, .22, n.y)); c += vec3(5.,4.2,3.) * smoothstep(.9, .98, dot(n, normalize(vec3(.6,.7,.45)))); gl_FragColor = vec4(c, 1.); }',
    })));
    scene.environment = pm.fromScene(env).texture;
    scene.environmentIntensity = .42;
    pm.dispose();
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: .26 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const B = buildBear();
  const P = buildPack();
  scene.add(B.root, P.root);
  B.root.visible = false;

  let L = null;
  const st = {
    hover: false, ready: false, landed: true, intro: false,
    bounce: { x: 0, v: 0 }, shakeAt: -1, open: 0, lift: 0, ground: 1, fill: 1, fillTarget: 1, hasItems: false,
  };
  const itemMap = new Map();
  const SLOTS = [
    { x: -.15, z: .02, rx: .1, rz: .3 }, { x: .15, z: 0, rx: .05, rz: -.26 }, { x: 0, z: -.06, rx: -.12, rz: .04 },
    { x: -.05, z: .08, rx: .22, rz: .14 }, { x: .07, z: .08, rx: .2, rz: -.12 },
  ];

  function layout(l) {
    L = l;
    wake();
    renderer.setSize(L.W, L.H);
    B.root.scale.setScalar(L.bearH / BEAR_H);
    P.root.scale.setScalar(L.packH);
    const tgt = new THREE.Vector3(L.W * .5, 0, 0);
    sun.target.position.copy(tgt);
    sun.position.set(tgt.x + L.bearH * 4, L.bearH * 6, L.bearH * 5);
    const ext = Math.max(L.W, L.H) * .9, sc = sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = L.bearH * 40;
    sc.updateProjectionMatrix();
    sun.shadow.normalBias = 2 * ext / 2048 * 1.2;
    fill.target.position.copy(tgt);
    fill.position.set(tgt.x - L.bearH * 5, L.bearH * 2, L.bearH * 4);
    ground.scale.set(L.W * 4, L.bearH * 14, 1);
    ground.position.set(L.W * .5, 0, -L.bearH * 4);
    if (!st.intro) placeOnGround();
  }

  // CSS 카메라(translate+scale)와 같은 화면이 나오도록 비대칭 원근 투영
  function setCamera(cam) {
    if (!L) return;
    const key = `${cam.s},${cam.tx},${cam.ty},${L.W},${L.H},${L.groundY}`;
    if (key !== camKey) { camKey = key; wake(300); }
    const { W, H, groundY } = L, s = cam.s;
    const xL = -cam.tx / s, xR = (W - cam.tx) / s;
    const yT = groundY + cam.ty / s, yB = groundY - (H - cam.ty) / s;
    const vh = yT - yB, D = vh * 1.9;
    const cx = (xL + xR) / 2, ey = yB + vh * .75;
    camera.position.set(cx, ey, D);
    camera.near = D * .05; camera.far = D * 6;
    const n = camera.near / D;
    camera.projectionMatrix.makePerspective((xL - cx) * n, (xR - cx) * n, (yT - ey) * n, (yB - ey) * n, camera.near, camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function placeOnGround() {
    if (!L) return;
    P.root.position.set(L.dropX, 0, 0);
    P.root.quaternion.identity();
  }

  /* ── 인트로 안무 ── */
  const tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), qGround = new THREE.Quaternion();
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), vc = new THREE.Vector3(), vd = new THREE.Vector3();
  // 방향(rotation.y): 0 = 카메라를 봄, π = 등을 보임
  const WALK_HEAD = Math.PI / 2 - .35;          // 오른쪽으로 걸으며 살짝 카메라 쪽
  const AWAY_HEAD = Math.PI + .08;              // 등(배낭)을 정면으로 → 곰 몸은 배낭에 가려짐
  const FACE_HEAD = -.3;                        // 카메라를 봄 (배낭 쪽으로 살짝)

  // 공통 동작: 손 흔들기
  function addWave(R, t, w, showMap = false) {
    B.map.visible = showMap && w > 0;
    if (w <= 0) return;
    // 한 발을 들어 발바닥을 보이고, 다른 손엔 지도
    R.hipL -= .95 * w; R.knL += .35 * w; R.anL -= .75 * w;
    R.hipsRZ += .07 * w; R.hZ -= .05 * w;
    if (showMap) {
      R.shR = mix3(R.shR, [-.7, 0, -.42], w); R.elR = mix3(R.elR, [-.75, 0, .35], w);
      B.map.scale.setScalar(Math.max(.01, w));
    }
    R.shL = mix3(R.shL, [-.25, 0, 2.35], w);
    R.elL = mix3(R.elL, [-.25, 0, .55 * Math.sin(t * .016)], w);
    R.hZ += .13 * w * Math.sin(t * .008);
    R.hY += .12 * w;
    R.hipsY += .006 * w * Math.sin(t * .016);
  }

  function intro(t) {
    if (!L) return;
    st.intro = true;
    const { dropX, bearH, W, packH } = L;
    // ① 중앙(배낭 놓을 자리 바로 뒤)까지 걸어와 ② 등을 돌려 배낭에 몸이 가려진 채 내려놓고
    // ③ 오른쪽 옆으로 걸어 나와 ④ 인사하고 ⑤ 퇴장
    const startX = -bearH * .5, zb = -bearH * .3;
    const sideX = dropX + bearH * .62, sideZ = bearH * .05, exitX = W + bearH * .8;
    const stepHead = Math.atan2(sideX - dropX, sideZ - zb); // 옆으로 나오는 방향
    const stride = .36 * bearH; // 짧은 다리 → 짧은 보폭
    const R = restPose();
    let x, z, heading;

    if (t < TL.walkIn[1]) {
      const p = seg(t, TL.walkIn);
      x = lerp(startX, dropX, 1 - Math.pow(1 - p, 1.5)); z = zb;
      heading = WALK_HEAD;
      addWalk(R, (x - startX) / stride * Math.PI * 2, clamp((1 - p) * 5, 0, 1));
    } else if (t < TL.stepOut[0]) {
      x = dropX; z = zb;
      const tIn = seg(t, TL.turn);
      heading = lerp(WALK_HEAD, AWAY_HEAD, smooth(tIn));
      if (tIn > 0 && tIn < 1) addWalk(R, tIn * Math.PI * 2, .35 * bell(tIn)); // 제자리 종종걸음

      // 어깨끈 잡기 → 쪼그려 앉아 앞(카메라 쪽)으로 내려놓기 → 일어서기
      const grab = smooth(seg(t, TL.reach)), pu = seg(t, TL.place), ps = smooth(pu), sd = smooth(seg(t, TL.stand));
      const crouch = smooth(clamp(pu / .7, 0, 1)) * (1 - sd);
      const shGrabL = [-1.05, 0, .22], shGrabR = [-1.05, 0, -.22], elGrab = [-1.55, 0, 0];   // 가슴 앞 어깨끈
      const shDownL = [.55, 0, .38], shDownR = [.55, 0, -.38], elDown = [-.25, 0, 0];       // 등 뒤로 내려 배낭 받치기
      R.shL = mix3(mix3(mix3(R.shL, shGrabL, grab), shDownL, ps), [0, 0, .14], sd);
      R.shR = mix3(mix3(mix3(R.shR, shGrabR, grab), shDownR, ps), [0, 0, -.14], sd);
      R.elL = mix3(mix3(mix3(R.elL, elGrab, grab), elDown, ps), [-.18, 0, 0], sd);
      R.elR = mix3(mix3(mix3(R.elR, elGrab, grab), elDown, ps), [-.18, 0, 0], sd);
      R.hY += .55 * grab * (1 - sd);    // 배낭 너머로 살짝 뒤돌아봄
      R.hX += .22 * crouch;
      R.lean += .28 * crouch;
      R.hipsY -= .03 * crouch;
      R.hipL -= .75 * crouch; R.hipR -= .75 * crouch;
      R.knL += 1.3 * crouch; R.knR += 1.3 * crouch;
      R.anL -= .55 * crouch; R.anR -= .55 * crouch;
    } else if (t < TL.stepOut[1]) {
      // 배낭 뒤에서 옆으로 걸어 나오며 몸을 돌림
      const p = seg(t, TL.stepOut), e = ease3(p);
      x = lerp(dropX, sideX, e); z = lerp(zb, sideZ, e);
      heading = p < .7 ? lerp(AWAY_HEAD, stepHead, smooth(clamp(p / .35, 0, 1)))
        : lerp(stepHead, FACE_HEAD, smooth((p - .7) / .3));
      const dist = Math.hypot(sideX - dropX, sideZ - zb) * e;
      addWalk(R, dist / stride * Math.PI * 2, clamp(Math.min(p * 5, (1 - p) * 3.5), 0, 1));
    } else if (t < TL.walkOut[0]) {
      x = sideX; z = sideZ;
      const tOut = seg(t, TL.turnOut);
      heading = lerp(FACE_HEAD, WALK_HEAD, smooth(tOut));
      if (tOut > 0 && tOut < 1) addWalk(R, tOut * Math.PI * 2, .35 * bell(tOut));
      // 내려놓은 배낭 한번 내려다보기 → 손 흔들기
      const lk = bell(seg(t, TL.look));
      R.hX += .32 * lk; R.hY += -.6 * lk;
      const wu = seg(t, TL.wave);
      addWave(R, t, smooth(clamp(wu * 5, 0, 1)) * smooth(clamp((1 - wu) * 5, 0, 1)), true);
    } else {
      const p = seg(t, TL.walkOut);
      x = lerp(sideX, exitX, Math.pow(p, 1.25)); z = sideZ;
      heading = WALK_HEAD;
      addWalk(R, (x - sideX) / stride * Math.PI * 2, clamp(p * 8, 0, 1));
    }
    // 숨쉬기, 눈 깜빡임
    R.lean += .015 * Math.sin(t * .003);
    const blink = (t % 3300) < 110 ? .12 : 1;
    B.eyes.forEach(e => { e.scale.y = blink; });

    B.root.visible = t < TL.walkOut[1];
    B.root.position.set(x, 0, z);
    B.root.rotation.y = heading;
    applyPose(B, R);
    B.root.updateMatrixWorld(true);

    // 배낭: 등 → 잔디
    B.socket.getWorldPosition(tmpP);
    B.socket.getWorldQuaternion(tmpQ);
    B.straps.visible = t < TL.place[0] + 200;
    st.ground = smooth(seg(t, TL.place));
    if (t < TL.place[0]) {
      st.landed = false;
      P.root.position.copy(tmpP);
      P.root.quaternion.copy(tmpQ);
    } else if (t < TL.place[1]) {
      st.landed = false;
      const u = smooth(seg(t, TL.place));
      v0.copy(tmpP);
      v1.set(dropX, 0, 0);
      // 등에서 살짝 들어 바로 앞(카메라 쪽) 잔디에 내려놓는 3차 베지어
      vc.set(v0.x, v0.y + packH * .06, v0.z + packH * .2);
      vd.set(v1.x, packH * .18, v1.z + packH * .15);
      const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
      P.root.position.set(
        a * v0.x + b * vc.x + c * vd.x + d * v1.x,
        a * v0.y + b * vc.y + c * vd.y + d * v1.y,
        a * v0.z + b * vc.z + c * vd.z + d * v1.z);
      P.root.quaternion.slerpQuaternions(tmpQ, qGround, u);
    } else {
      placeOnGround();
      if (!st.landed) { st.landed = true; st.bounce.v = -3.2; }
    }
  }

  function startIntro() {
    st.intro = true;
    st.landed = false;
    B.root.visible = true;
  }
  function finishIntro() {
    st.ground = 1;
    wake(2500);
    B.map.visible = false;
    st.intro = false;
    B.root.visible = false;
    if (!st.landed) { st.landed = true; st.bounce.v = -2.4; }
    placeOnGround();
  }

  /* ── 출발 안무: 걸어와 → 등을 돌려 배낭 메기 → 돌아서 인사 → 무게에 맞는 걸음으로 퇴장 ── */
  // h: 0(깃털급) ~ 1(헤비 이상)
  const shStrapL = [-1.05, 0, .22], shStrapR = [-1.05, 0, -.22], elStrap = [-1.55, 0, 0];
  function addLoad(R, phi, h, k) {
    const s = Math.sin(phi);
    // 무거움: 앞으로 숙이고 무릎 굽히고 크게 뒤뚱
    R.lean += .2 * h * k; R.hX -= .1 * h * k;
    R.knL += .14 * h * k; R.knR += .14 * h * k; R.hipL -= .1 * h * k; R.hipR -= .1 * h * k;
    R.hipsRZ += .09 * h * s * k; R.hZ += .06 * h * s * k;
    // 가벼움: 통통 튀는 발걸음 + 큰 팔 흔들기
    const l = (1 - h) * k;
    R.hipsY += .024 * l * Math.abs(s);
    R.shL[0] += .25 * s * l; R.shR[0] -= .25 * s * l;
    R.hX -= .06 * l;
  }
  function holdStraps(R, w) {
    if (w <= 0) return;
    R.shL = mix3(R.shL, shStrapL, w); R.shR = mix3(R.shR, shStrapR, w);
    R.elL = mix3(R.elL, elStrap, w); R.elR = mix3(R.elR, elStrap, w);
  }

  function depart(t, D, h) {
    if (!L) return;
    st.intro = true;
    const { dropX, bearH, W, packH } = L;
    const startX = -bearH * .5, zb = -bearH * .3, exitX = W + bearH * .9;
    const stride = .36 * bearH;
    const R = restPose();
    let x, z = zb, heading;

    if (t < D.walkIn[1]) {
      const p = seg(t, D.walkIn);
      x = lerp(startX, dropX, 1 - Math.pow(1 - p, 1.5));
      heading = WALK_HEAD;
      addWalk(R, (x - startX) / stride * Math.PI * 2, clamp((1 - p) * 5, 0, 1));
    } else if (t < D.walkOut[0]) {
      x = dropX;
      const tA = seg(t, D.turn), tF = seg(t, D.turnFace), tO = seg(t, D.turnOut);
      heading = t < D.turnFace[0] ? lerp(WALK_HEAD, AWAY_HEAD, smooth(tA))
        : t < D.turnOut[0] ? lerp(AWAY_HEAD, Math.PI * 2 + FACE_HEAD, smooth(tF))
          : lerp(FACE_HEAD, WALK_HEAD, smooth(tO));
      for (const q of [tA, tF, tO]) if (q > 0 && q < 1) addWalk(R, q * Math.PI * 2, .35 * bell(q));

      // 쪼그려 앉아 등 뒤 배낭 잡기 → 일어서며 메기 → 어깨끈 꽉
      const rc = smooth(seg(t, D.reach)), lu = seg(t, D.lift), ls = smooth(lu), sd = smooth(seg(t, D.stand));
      const crouch = rc * (1 - ls);
      const shDownL = [.55, 0, .38], shDownR = [.55, 0, -.38], elDown = [-.25, 0, 0];
      R.shL = mix3(R.shL, shDownL, rc * (1 - sd)); R.shR = mix3(R.shR, shDownR, rc * (1 - sd));
      R.elL = mix3(R.elL, elDown, rc * (1 - sd)); R.elR = mix3(R.elR, elDown, rc * (1 - sd));
      // 가벼우면 돌아설 때 손을 놓고, 무거우면 계속 어깨끈을 붙잡음
      holdStraps(R, sd * (1 - (1 - h) * smooth(tF)));
      R.hY += .5 * rc * (1 - sd);
      R.hX += .22 * crouch; R.lean += .28 * crouch; R.hipsY -= .03 * crouch;
      R.hipL -= .75 * crouch; R.hipR -= .75 * crouch;
      R.knL += 1.3 * crouch; R.knR += 1.3 * crouch;
      R.anL -= .55 * crouch; R.anR -= .55 * crouch;
      // 메고 난 뒤: 무게만큼 휘청 + 숙임
      if (t > D.stand[0]) {
        const e = (t - D.stand[0]) / 1000;
        R.hipsRZ += .13 * h * Math.sin(e * 13) * Math.exp(-e * 2.2);
        R.lean += .16 * h * sd;
        R.knL += .12 * h * sd; R.knR += .12 * h * sd;
      }
      const wu = seg(t, D.wave);
      addWave(R, t, smooth(clamp(wu * 5, 0, 1)) * smooth(clamp((1 - wu) * 5, 0, 1)) * (1 - .35 * h));
    } else {
      const p = seg(t, D.walkOut);
      x = lerp(dropX, exitX, Math.pow(p, 1.15));
      heading = WALK_HEAD;
      const k = clamp(p * 8, 0, 1), phi = (x - dropX) / (stride * (1 - .3 * h)) * Math.PI * 2;
      addWalk(R, phi, k);
      addLoad(R, phi, h, k);
      holdStraps(R, h * .85);
    }
    R.lean += .015 * Math.sin(t * .003);
    const blink = (t % 3300) < 110 ? .12 : 1;
    B.eyes.forEach(e => { e.scale.y = blink; });

    B.root.visible = t >= D.walkIn[0] && t < D.walkOut[1];
    P.root.visible = t < D.walkOut[1]; // 퇴장 뒤 그림자만 남지 않게
    B.root.position.set(x, 0, z);
    B.root.rotation.y = heading;
    applyPose(B, R);
    B.root.updateMatrixWorld(true);

    // 배낭: 잔디 → 등 (내려놓을 때의 역순)
    B.socket.getWorldPosition(tmpP);
    B.socket.getWorldQuaternion(tmpQ);
    B.straps.visible = t >= D.lift[1] - 150;
    st.landed = false; // 출발하기를 누른 순간부터 입구를 말아 닫아 둠
    st.ground = 1 - smooth(seg(t, D.lift));
    if (t < D.lift[0]) {
      placeOnGround();
    } else if (t < D.lift[1]) {
      const u = 1 - smooth(seg(t, D.lift));
      v0.copy(tmpP); v1.set(dropX, 0, 0);
      vc.set(v0.x, v0.y + packH * .06, v0.z + packH * .2);
      vd.set(v1.x, packH * .18, v1.z + packH * .15);
      const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
      P.root.position.set(
        a * v0.x + b * vc.x + c * vd.x + d * v1.x,
        a * v0.y + b * vc.y + c * vd.y + d * v1.y,
        a * v0.z + b * vc.z + c * vd.z + d * v1.z);
      P.root.quaternion.slerpQuaternions(tmpQ, qGround, u);
    } else {
      P.root.position.copy(tmpP);
      P.root.quaternion.copy(tmpQ);
    }
  }
  function startDepart() {
    st.landed = false;
    B.map.visible = false;
    st.intro = true; st.hover = false; st.ready = false;
    B.root.visible = false;
  }
  function endDepart() {
    st.ground = 1;
    st.intro = false; st.landed = true;
    wake(2500);
    P.root.visible = true;
    B.root.visible = false;
    placeOnGround();
    st.bounce.v = -2.6;
  }

  /* ── 패킹 상태 ── */
  function setPacked(list, animate) {
    wake(2500);
    const seen = {};
    const keyed = list.map(it => ({ ...it, key: `${it.id}#${(seen[it.id] = (seen[it.id] || 0) + 1)}` }));
    // 물병(좌우 하나씩)·등산 스틱은 바깥 포켓에, 발포매트는 하단에, 나머지는 입구 쪽에
    const rest = keyed.filter(it => !P.outside[it.cat]);
    for (const [cat, slots] of Object.entries(P.outside)) {
      const mine = keyed.filter(it => it.cat === cat), n = Math.min(mine.length, slots.length);
      slots.forEach((g, i) => {
        if (i < n && !g.visible) g.userData.pop = animate ? 0 : 1;
        g.visible = i < n;
        g.scale.setScalar(Math.max(.001, g.userData.pop ?? 1));
      });
      rest.push(...mine.slice(n));
    }
    const top = new Set(rest), show = keyed.filter(it => top.has(it)).slice(-SLOTS.length);
    const keep = new Set(show.map(i => i.key));
    for (const [id, it] of itemMap) if (!keep.has(id)) { P.items.remove(it); itemMap.delete(id); }
    show.forEach((it, i) => {
      let g = itemMap.get(it.key);
      if (!g) {
        g = buildItem(it.art || it.cat);
        g.userData.pop = animate ? 0 : 1;
        itemMap.set(it.key, g);
        P.items.add(g);
      }
      const s = SLOTS[i];
      g.position.set(s.x, .7, s.z);
      g.rotation.set(s.rx, 0, s.rz);
    });
    st.hasItems = show.length > 0;
    st.fillTarget = 1 + Math.min(list.length, 14) * .011;
  }

  /* ── 렌더 루프 ── */
  // 화면이 실제로 변할 때만 그려서 배터리와 발열을 아낀다
  let last = performance.now(), awake = last + 1000, camKey = '';
  const wake = (ms = 1500) => { awake = Math.max(awake, performance.now() + ms); };
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    // 착지/넣기 출렁임 (스프링)
    const b = st.bounce;
    b.v += (-190 * b.x - 13 * b.v) * dt;
    b.x += b.v * dt;
    st.fill += (st.fillTarget - st.fill) * (1 - Math.exp(-dt * 6));
    P.inner.scale.set(st.fill * (1 - .55 * b.x), 1 + b.x, st.fill * (1 - .55 * b.x));
    // 중복일 때 흔들기
    const se = st.shakeAt < 0 ? 99 : (now - st.shakeAt) / 1000;
    P.inner.rotation.z = se < 1 ? .09 * Math.sin(se * 42) * Math.exp(-se * 6) : 0;
    // 발포매트를 매달면 바닥에 놓였을 때 그 두께만큼 올라앉음 (멨을 땐 그대로 아래에 매달림)
    st.lift += ((P.outside.foam[0].visible ? FOAM_LIFT : 0) - st.lift) * (1 - Math.exp(-dt * 9));
    P.inner.position.y = st.lift * st.ground;
    // 롤탑 입구: 메고 걸을 땐 말아 닫고, 장비가 있으면 열림
    const openT = !st.landed ? 0 : st.hover ? 1.25 : st.hasItems ? 1 : 0;
    st.open += (openT - st.open) * (1 - Math.exp(-dt * 8));
    P.setOpen(st.open);
    P.items.scale.y = lerp(.5, .8, clamp(st.open, 0, 1)); // 닫히면 장비가 안으로 쏙
    P.items.position.y = .848 - .7 * P.items.scale.y - .1 * (1 - clamp(st.open, 0, 1));
    P.items.visible = st.open > .12;
    // 빛남
    const gT = st.hover ? .5 : st.ready ? .18 + .14 * Math.sin(now * .005) : 0;
    for (const m of [P.M.body, P.M.pocket, P.M.lid]) m.emissiveIntensity += (gT - m.emissiveIntensity) * (1 - Math.exp(-dt * 10));
    // 새로 들어온 장비 톡 튀어나오기
    for (const g of [...itemMap.values(), ...Object.values(P.outside).flat()]) {
      if (g.userData.pop < 1) {
        g.userData.pop = Math.min(1, g.userData.pop + dt / .5);
        const u = g.userData.pop, k = 1.7;
        g.scale.setScalar(1 + (k + 1) * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2));
      }
    }
    if (st.intro || st.hover || st.ready || se < 1 || now < awake) renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 공유 카드용: 투명 배경에 배낭만 정사각형으로 찍기
  function packShot(size) {
    const shot = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 20), rt = document.createElement('canvas');
    const pos = P.root.position.clone(), quat = P.root.quaternion.clone(), sc = P.root.scale.x, parent = P.root.parent, vis = P.root.visible;
    P.root.visible = true;
    const buf = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio();
    const key = new THREE.DirectionalLight(0xffedc8, 2.9), hemi = new THREE.HemisphereLight(0xe4f1ff, 0x7da653, .95);
    key.position.set(2, 3, 2.6);
    shot.add(key, hemi, P.root);
    shot.environment = scene.environment; shot.environmentIntensity = scene.environmentIntensity;
    P.root.position.set(0, 0, 0); P.root.scale.setScalar(1); P.root.rotation.set(0, -.28, 0);
    cam.position.set(0, .98, 3.1); cam.lookAt(0, .56, 0);
    renderer.setPixelRatio(1); renderer.setSize(size, size, false);
    renderer.render(shot, cam);
    rt.width = rt.height = size;
    rt.getContext('2d').drawImage(renderer.domElement, 0, 0);
    parent.add(P.root);
    P.root.visible = vis;
    P.root.position.copy(pos); P.root.quaternion.copy(quat); P.root.scale.setScalar(sc);
    renderer.setPixelRatio(ratio); renderer.setSize(buf.x, buf.y);
    renderer.render(scene, camera);
    return rt;
  }

  return {
    packShot, layout, setCamera, intro, startIntro, finishIntro, setPacked, depart, startDepart, endDepart,
    bounce: () => { st.bounce.v = -2.2; wake(2500); },
    shake: () => { st.shakeAt = performance.now(); },
    setHover: v => { st.hover = v; wake(); },
    setReady: v => { st.ready = v; wake(); },
  };
}
