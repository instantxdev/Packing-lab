// PACKING LAB – 3D 무대 (곰 캐릭터 + 배낭)
// 2D 배경(SVG) 위에 투명 WebGL 캔버스를 겹치고, CSS 카메라와 같은 좌표계로 투영한다.
// 3D 좌표: x = 월드 px, y = 지면(groundY)에서 위로 px, z = 화면 쪽(+)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
const smooth = u => u * u * (3 - 2 * u);
const ease3 = u => (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const bell = u => Math.sin(Math.PI * clamp(u, 0, 1));
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ───────── 재질 ───────── */
const fur = (color, sheen) => new THREE.MeshPhysicalMaterial({ color, roughness: .92, sheen: 1, sheenRoughness: .5, sheenColor: sheen });
const std = (color, roughness = .8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

const SPH = new THREE.SphereGeometry(1, 40, 28);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 36);

function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mesh(geo, mat, parent, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* ───────── 곰 (두 발로 서는 인간형, 높이 ≈ 1.12) ───────── */
const BEAR_H = 1.12;
const HIP = .2; // 골반 높이 (짧은 다리)
function buildBear() {
  const M = {
    fur: fur(0x8d5b37, 0xe2b07c),
    furDark: fur(0x6a4228, 0xb88358),
    cream: fur(0xeed3ad, 0xffffff),
    pink: std(0xf09a96, .7),
    black: std(0x1a1210, .22),
    white: std(0xffffff, .2, { emissive: 0xffffff, emissiveIntensity: .6 }),
    hat: std(0x6f7f48, .95),
    hatDark: std(0x5a6938, .95),
    orange: std(0xe07a3a, .85),
  };
  const root = new THREE.Group();
  const hips = group(root, 0, HIP, 0);
  const spine = group(hips);

  // 몸통 (동글동글 아기 체형)
  mesh(SPH, M.fur, spine, [0, .13, 0], [.215, .2, .2]);
  mesh(SPH, M.fur, spine, [0, .26, 0], [.18, .13, .16]);
  mesh(SPH, M.cream, spine, [0, .13, .135], [.15, .15, .08]);
  mesh(SPH, M.fur, spine, [0, .05, -.2], [.048, .048, .048]);
  mesh(new THREE.TorusGeometry(.105, .03, 14, 40), M.orange, spine, [0, .335, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  mesh(new THREE.ConeGeometry(.055, .09, 20), M.orange, spine, [0, .295, .12], [1, 1, .45], [Math.PI + .25, 0, 0]);

  // 머리 (몸에 비해 크게)
  const neck = group(spine, 0, .34, 0);
  const head = group(neck);
  head.scale.setScalar(1.25);
  mesh(SPH, M.fur, head, [0, .15, 0], [.17, .16, .16]);
  mesh(SPH, M.cream, head, [0, .1, .13], [.085, .066, .072]);
  mesh(SPH, M.black, head, [0, .133, .198], [.034, .024, .022]);
  mesh(new THREE.TorusGeometry(.022, .005, 8, 20, Math.PI), M.black, head, [0, .085, .197], [1, 1, 1], [0, 0, Math.PI]);
  const eyes = [];
  for (const s of [1, -1]) {
    const eye = group(head, s * .066, .175, .14);
    mesh(SPH, M.black, eye, [0, 0, 0], [.025, .029, .02]);
    mesh(SPH, M.white, eye, [s * .007, .01, .016], [.009, .009, .004]);
    eyes.push(eye);
    mesh(SPH, M.pink, head, [s * .107, .1, .118], [.036, .024, .012], [0, s * .6, 0]);
  }
  // 버킷햇 + 모자 위로 나온 귀
  const hat = group(head, 0, 0, 0);
  hat.rotation.set(-.08, 0, .07);
  mesh(CYL, M.hatDark, hat, [0, .272, 0], [.215, .016, .215]);
  mesh(new THREE.CylinderGeometry(.82, 1, 1, 40), M.hat, hat, [0, .33, 0], [.158, .11, .158]);
  mesh(CYL, M.orange, hat, [0, .298, 0], [.162, .026, .162]);
  for (const s of [1, -1]) {
    mesh(SPH, M.fur, hat, [s * .112, .405, -.01], [.056, .056, .034]);
    mesh(SPH, M.pink, hat, [s * .112, .405, .016], [.03, .03, .012]);
  }

  // 팔 (짧고 통통하게)
  const arms = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const sh = group(spine, s * .175, .27, 0);
    mesh(new THREE.CapsuleGeometry(.058, .015, 8, 20), M.fur, sh, [0, -.035, 0]);
    const el = group(sh, 0, -.07, 0);
    mesh(new THREE.CapsuleGeometry(.054, .01, 8, 20), M.fur, el, [0, -.028, 0]);
    mesh(SPH, M.furDark, el, [0, -.065, .005], [.058, .055, .055]);
    arms[k] = { sh, el };
  }
  // 다리 (짧고 통통하게)
  const legs = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const hp = group(hips, s * .095, 0, 0);
    mesh(new THREE.CapsuleGeometry(.08, .01, 8, 20), M.fur, hp, [0, -.04, 0]);
    const kn = group(hp, 0, -.075, 0);
    mesh(new THREE.CapsuleGeometry(.072, .005, 8, 20), M.fur, kn, [0, -.03, 0]);
    const an = group(kn, 0, -.07, 0);
    mesh(SPH, M.furDark, an, [0, -.01, .035], [.078, .048, .105]);
    mesh(SPH, M.cream, an, [0, -.042, .045], [.056, .014, .078]);
    legs[k] = { hp, kn, an };
  }
  // 배낭을 메는 위치 (등)
  const socket = group(spine, 0, -.03, -.315);
  socket.rotation.y = Math.PI;

  return { root, hips, spine, neck, head, eyes, arms, legs, socket };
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

/* ───────── 배낭 (바닥 중앙이 원점, 높이 ≈ 0.92) ───────── */
function buildPack() {
  const glow = { emissive: 0xffc870, emissiveIntensity: 0 };
  const M = {
    body: std(0x3d6e58, .85, glow), pocket: std(0x335e4b, .85, glow), lid: std(0xe57b3d, .8, glow),
    dark: std(0x22302a, .7), cream: std(0xf1e6cc, .8), mat: std(0xe6a83f, .75), matEnd: std(0xc88a28, .8),
    bottle: std(0x6cc0d4, .3), cap: std(0x2f5d6b, .5), metal: std(0xc3cbd2, .35, { metalness: .6 }),
  };
  const root = new THREE.Group();
  const inner = group(root);
  const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);

  mesh(RB(.62, .72, .36, .13), M.body, inner, [0, .46, 0]);
  mesh(RB(.46, .34, .1, .05), M.pocket, inner, [0, .36, .17]);
  mesh(new THREE.BoxGeometry(.42, .012, .012), M.dark, inner, [0, .49, .222]);
  mesh(new THREE.BoxGeometry(.03, .05, .012), M.lid, inner, [.17, .47, .225]);
  // 곰 발바닥 패치
  mesh(CYL, M.cream, inner, [0, .33, .221], [.066, .01, .066], [Math.PI / 2, 0, 0]);
  mesh(SPH, M.dark, inner, [0, .312, .228], [.027, .022, .006]);
  for (const [x, y] of [[-.033, .345], [-.012, .358], [.012, .358], [.033, .345]]) mesh(SPH, M.dark, inner, [x, y, .228], [.011, .011, .005]);
  // 압축 스트랩
  for (const y of [.69, .2]) mesh(RB(.636, .032, .372, .012), M.dark, inner, [0, y, 0]);
  // 옆 물통 + 머그컵
  mesh(RB(.07, .16, .17, .03), M.pocket, inner, [.32, .36, .03]);
  mesh(CYL, M.bottle, inner, [.33, .45, .03], [.048, .22, .048]);
  mesh(CYL, M.cap, inner, [.33, .575, .03], [.032, .04, .032]);
  mesh(new THREE.CylinderGeometry(.045, .04, .075, 24), M.metal, inner, [-.335, .5, .06]);
  mesh(new THREE.TorusGeometry(.022, .007, 8, 20), M.metal, inner, [-.335, .5, .11], [1, 1, 1], [0, Math.PI / 2, 0]);
  // 하단 매트 롤
  mesh(CYL, M.mat, inner, [0, .085, .03], [.085, .7, .085], [0, 0, Math.PI / 2]);
  for (const s of [1, -1]) {
    mesh(CYL, M.matEnd, inner, [s * .352, .085, .03], [.08, .006, .08], [0, 0, Math.PI / 2]);
    mesh(new THREE.TorusGeometry(.088, .013, 8, 32), M.dark, inner, [s * .2, .085, .03], [1, 1, 1], [0, Math.PI / 2, 0]);
  }
  // 등판 어깨끈, 힙벨트, 손잡이
  for (const s of [1, -1]) {
    mesh(RB(.07, .5, .045, .02), M.dark, inner, [s * .14, .5, -.19]);
    mesh(RB(.16, .1, .06, .03), M.dark, inner, [s * .29, .2, -.12]);
  }
  mesh(new THREE.TorusGeometry(.045, .013, 8, 24, Math.PI), M.dark, inner, [0, .84, -.16]);

  // 넣은 장비가 꽂히는 자리
  const items = group(inner);

  // 뚜껑 (등 쪽 가장자리를 축으로 열림)
  const lid = group(inner, 0, .8, -.17);
  mesh(RB(.6, .14, .38, .06), M.lid, lid, [0, .05, .175]);
  for (const s of [1, -1]) {
    mesh(new THREE.BoxGeometry(.035, .2, .012), M.dark, lid, [s * .16, -.04, .368]);
    mesh(RB(.055, .035, .02, .006), M.cream, lid, [s * .16, -.12, .372]);
  }
  return { root, inner, lid, items, M };
}

/* ───────── 장비 소품 (배낭 위로 삐져나옴) ───────── */
function buildItem(cat) {
  const g = new THREE.Group();
  const cyl = (r, h, color, y = 0, x = 0, rough = .8, extra) => mesh(CYL, std(color, rough, extra), g, [x, y + h / 2, 0], [r, h, r]);
  const box = (w, h, d, color, y = 0) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * .3), std(color, .8), g, [0, y + h / 2, 0]);
  switch (cat) {
    case 'shelter': cyl(.075, .3, 0xe57b3d); mesh(SPH, std(0xc9622b), g, [0, .3, 0], [.075, .03, .075]); break;
    case 'sleep': mesh(new THREE.CapsuleGeometry(.085, .12, 8, 20), std(0x4a81b8), g, [0, .14, 0]); cyl(.06, .02, 0x2d5d8c, .26); break;
    case 'mat': cyl(.06, .3, 0xeab13d); cyl(.062, .02, 0x5d4318, .2); break;
    case 'stove': cyl(.05, .07, 0x8d949d, 0, 0, .4, { metalness: .5 }); cyl(.06, .015, 0x5c636c, .07); break;
    case 'cook': cyl(.08, .11, 0xbcc4cc, 0, 0, .3, { metalness: .7 }); cyl(.083, .012, 0x9aa3ad, .11, 0, .3, { metalness: .7 }); cyl(.015, .02, 0x5c636c, .122); break;
    case 'gas': cyl(.065, .13, 0x3c7dbd, 0, 0, .4); cyl(.066, .035, 0xf2c14a, .05, 0, .4); cyl(.025, .03, 0x9aa3ad, .13, 0, .3, { metalness: .6 }); break;
    case 'light': box(.11, .07, .06, 0xe2663a, .02); mesh(CYL, std(0xfff4b8, .2, { emissive: 0xfff0a0, emissiveIntensity: .5 }), g, [0, .055, .032], [.022, .01, .022], [Math.PI / 2, 0, 0]); break;
    case 'water': cyl(.055, .22, 0x8fd0e0, 0, 0, .25); cyl(.04, .04, 0x2f5d6b, .22); break;
    case 'wear': mesh(new THREE.CapsuleGeometry(.08, .1, 8, 20), std(0xd8523f), g, [0, .13, 0]); break;
    case 'chair': cyl(.06, .3, 0x3c7556); cyl(.062, .02, 0x22302a, .26); break;
    case 'aid': box(.16, .12, .07, 0xe4493c); mesh(new THREE.BoxGeometry(.05, .014, .01), std(0xffffff), g, [0, .06, .037]); mesh(new THREE.BoxGeometry(.014, .05, .01), std(0xffffff), g, [0, .06, .037]); break;
    case 'food': box(.14, .19, .08, 0xd9a65e); box(.145, .03, .085, 0xb98340, .19); break;
    case 'pole':
      for (const x of [-.03, .03]) { cyl(.012, .5, 0x75808c, 0, x, .3, { metalness: .6 }); cyl(.022, .1, 0x2f3a33, .42, x); }
      break;
    default: box(.14, .11, .08, 0x7f925b);
  }
  return g;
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
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x6d9a4c, 1.35));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xcfe3ff, .55);
  scene.add(fill, fill.target);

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
    bounce: { x: 0, v: 0 }, shakeAt: -1, fill: 1, fillTarget: 1, hasItems: false,
  };
  const itemMap = new Map();
  const SLOTS = [
    { x: -.15, z: .02, rx: .1, rz: .3 }, { x: .15, z: 0, rx: .05, rz: -.26 }, { x: 0, z: -.06, rx: -.12, rz: .04 },
    { x: -.05, z: .08, rx: .22, rz: .14 }, { x: .07, z: .08, rx: .2, rz: -.12 },
  ];

  function layout(l) {
    L = l;
    renderer.setSize(L.W, L.H);
    B.root.scale.setScalar(L.bearH / BEAR_H);
    P.root.scale.setScalar(L.packH);
    const tgt = new THREE.Vector3(L.W * .5, 0, 0);
    sun.target.position.copy(tgt);
    sun.position.set(tgt.x + L.bearH * 4, L.bearH * 6, L.bearH * 5);
    const ext = Math.max(L.W, L.H) * .9, sc = sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = L.bearH * 40;
    sc.updateProjectionMatrix();
    fill.target.position.copy(tgt);
    fill.position.set(tgt.x - L.bearH * 5, L.bearH * 2, L.bearH * 4);
    ground.scale.set(L.W * 4, L.bearH * 14, 1);
    ground.position.set(L.W * .5, 0, -L.bearH * 4);
    if (!st.intro) placeOnGround();
  }

  // CSS 카메라(translate+scale)와 같은 화면이 나오도록 비대칭 원근 투영
  function setCamera(cam) {
    if (!L) return;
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
  function addWave(R, t, w) {
    if (w <= 0) return;
    R.shL = mix3(R.shL, [-.25, 0, 2.55], w);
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
      addWave(R, t, smooth(clamp(wu * 5, 0, 1)) * smooth(clamp((1 - wu) * 5, 0, 1)));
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
    B.root.position.set(x, 0, z);
    B.root.rotation.y = heading;
    applyPose(B, R);
    B.root.updateMatrixWorld(true);

    // 배낭: 잔디 → 등 (내려놓을 때의 역순)
    B.socket.getWorldPosition(tmpP);
    B.socket.getWorldQuaternion(tmpQ);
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
    st.intro = true; st.hover = false; st.ready = false;
    B.root.visible = false;
  }
  function endDepart() {
    st.intro = false;
    B.root.visible = false;
    placeOnGround();
    st.bounce.v = -2.6;
  }

  /* ── 패킹 상태 ── */
  function setPacked(list, animate) {
    const seen = {};
    const keyed = list.map(it => ({ ...it, key: `${it.id}#${(seen[it.id] = (seen[it.id] || 0) + 1)}` }));
    const show = keyed.slice(-SLOTS.length);
    const keep = new Set(show.map(i => i.key));
    for (const [id, it] of itemMap) if (!keep.has(id)) { P.items.remove(it); itemMap.delete(id); }
    show.forEach((it, i) => {
      let g = itemMap.get(it.key);
      if (!g) {
        g = buildItem(it.cat);
        g.userData.pop = animate ? 0 : 1;
        itemMap.set(it.key, g);
        P.items.add(g);
      }
      const s = SLOTS[i];
      g.position.set(s.x, .7, s.z);
      g.rotation.set(s.rx, 0, s.rz);
    });
    st.hasItems = list.length > 0;
    st.fillTarget = 1 + Math.min(list.length, 14) * .011;
  }

  /* ── 렌더 루프 ── */
  let last = performance.now();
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
    // 뚜껑
    const lidT = st.hover ? -1.05 : st.hasItems ? -.75 : 0;
    P.lid.rotation.x += (lidT - P.lid.rotation.x) * (1 - Math.exp(-dt * 9));
    // 빛남
    const gT = st.hover ? .5 : st.ready ? .18 + .14 * Math.sin(now * .005) : 0;
    for (const m of [P.M.body, P.M.pocket, P.M.lid]) m.emissiveIntensity += (gT - m.emissiveIntensity) * (1 - Math.exp(-dt * 10));
    // 새로 들어온 장비 톡 튀어나오기
    for (const g of itemMap.values()) {
      if (g.userData.pop < 1) {
        g.userData.pop = Math.min(1, g.userData.pop + dt / .5);
        const u = g.userData.pop, k = 1.7;
        g.scale.setScalar(1 + (k + 1) * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2));
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    layout, setCamera, intro, startIntro, finishIntro, setPacked, depart, startDepart, endDepart,
    bounce: () => { st.bounce.v = -2.2; },
    shake: () => { st.shakeAt = performance.now(); },
    setHover: v => { st.hover = v; },
    setReady: v => { st.ready = v; },
  };
}
