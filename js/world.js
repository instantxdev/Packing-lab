// PACKING LAB – 풍경, 카메라, 인트로 (곰 안무는 stage3d.js)
import { $, clamp, lerp, ease } from './util.js';
import { body, world, far, pack, packSvg, shadow, fx, worldFront, introTitle, hud } from './dom.js';
import { rng, paintClouds, paintMountains, paintForestFar, paintForestNear, paintGround, paintFrontGrass } from './scene.js';
import { renderTags, positionOverlay, clearSelection } from './packing.js';

// 인트로 타임라인 (ms)
export const TL = {
  title: 500, walkIn: [600, 4100], turn: [4100, 4600], reach: [4600, 5000], place: [5000, 5950],
  stand: [5950, 6300], stepOut: [6300, 7400], look: [7400, 7850], wave: [7850, 8750],
  turnOut: [8750, 9100], walkOut: [9100, 11500], zoom: 9400, zoomDur: 2600, ui: 11400,
};
export let stage = null;
export const setStage = s => { stage = s; };
// 개발용: ?debugT=5600 처럼 넣으면 인트로를 그 시점에 멈춰서 보여줌
const FREEZE = (() => { const v = new URLSearchParams(location.search).get('debugT'); return v == null ? null : Number(v); })();

/* ───────── 레이아웃 ───────── */
export let L = {};
export function computeLayout() {
  const W = innerWidth, H = innerHeight;
  const mobile = W < 760;
  const panelW = mobile ? 0 : Math.round(clamp(W * 0.25, 290, 350));
  const bpH = clamp(Math.min(H * 0.3, W * 0.42), 150, 300); // 배낭 요소 높이 (위쪽 여유 포함)
  const bpW = bpH * 200 / 276;
  L = {
    W, H, sceneH: H, mobile, panelW, bpH, bpW,
    bearH: bpH * 1.35,   // 3D 곰 키
    packH: bpH * .9,     // 3D 배낭 높이 (뚜껑 포함)
    horizonY: H * (mobile ? 0.56 : 0.58),
    groundY: H * 0.8,
    dropX: mobile ? W * 0.5 : W * 0.42,
    X0: -0.35 * W, Wd: 1.7 * W, Hd: 1.7 * H,
  };
  document.documentElement.style.setProperty('--panelW', panelW + 'px');
}

export function finalCamera() {
  const { W, H, mobile, panelW, dropX, groundY, bpH, bpW } = L;
  if (mobile) {
    // 모바일: 하단 시트 바로 위에 이름표 줄 → 그 위에 배낭이 딱 붙도록
    const panelTop = H - $('#panel').offsetHeight;
    const hudBottom = hud.offsetTop + hud.offsetHeight;
    const tagsH = 46;
    const bottom = panelTop - tagsH - 6;              // 배낭 요소 아래끝 목표 (화면 y)
    const avail = Math.max(120, bottom - hudBottom - 6);
    // 화면 속 배낭 크기는 가로폭으로만 결정 (세로가 길어져도 커지지 않음, 모자랄 때만 축소)
    const px = Math.min(W * 0.6, 330, avail * .92);
    const s = px / bpH;
    return { s, tx: W / 2 - s * dropX, ty: bottom - s * (groundY + bpH * .015) };
  }
  // 데스크톱: 총무게 카드 아래 ~ 이름표 영역 위 사이에 배낭 (고정 크기, 모자랄 때만 축소)
  const cx = (W - panelW) / 2;
  const top = hud.offsetTop + hud.offsetHeight + 8;
  const bottom = H - 150;
  const px = Math.min(400, (bottom - top), (W - panelW) * 0.5 * bpH / bpW);
  const s = px / bpH, pb = (top + bottom) / 2 + px / 2; // 남는 세로 공간에선 가운데
  return { s, tx: cx - s * dropX, ty: pb - s * (groundY + bpH * .015) };
}
export const IDENTITY = { s: 1, tx: 0, ty: 0 };

let camCur = { ...IDENTITY }, camRaf = 0;
function setCamNow(cam) {
  const tr = `translate(${cam.tx}px,${cam.ty}px) scale(${cam.s})`;
  world.style.transform = tr;
  worldFront.style.transform = tr;
  // 원경은 덜 확대 → 깊이감 (배낭 위치의 지평선을 맞춰서 이동)
  const fs = 1 + (cam.s - 1) * 0.22;
  const sx = cam.tx + cam.s * L.dropX, sy = cam.ty + cam.s * L.horizonY;
  far.style.transform = `translate(${sx - fs * L.dropX}px,${sy - fs * L.horizonY}px) scale(${fs})`;
  stage?.setCamera(cam);
}
// 배낭 지점을 기준으로 줌 (배율은 로그 보간 → 일정한 속도감)
export function applyCam(cam, dur, done) {
  cancelAnimationFrame(camRaf);
  if (!dur) { camCur = { ...cam }; setCamNow(camCur); done?.(); return; }
  const from = { ...camCur }, t0 = performance.now();
  const px = L.dropX, py = L.groundY - L.bpH / 2;
  const s0 = { x: from.tx + from.s * px, y: from.ty + from.s * py }, s1 = { x: cam.tx + cam.s * px, y: cam.ty + cam.s * py };
  const step = now => {
    const p = clamp((now - t0) / dur, 0, 1), e = ease.inOut(p);
    const s = Math.exp(lerp(Math.log(from.s), Math.log(cam.s), e));
    camCur = { s, tx: lerp(s0.x, s1.x, e) - s * px, ty: lerp(s0.y, s1.y, e) - s * py };
    setCamNow(camCur);
    if (p < 1) camRaf = requestAnimationFrame(step); else done?.();
  };
  camRaf = requestAnimationFrame(step);
}

/* ───────── 자연 장면 생성 ───────── */
// 그림은 scene.js, 여기서는 해상도만 정한다. 확대되는 땅은 조금 더 촘촘하게.
export function buildScene() {
  const q = Math.min(devicePixelRatio || 1, 2);
  paintMountains($('#mountains'), L, q);
  paintForestFar($('#forestFar'), L, q);
  paintForestNear($('#forestNear'), L, q);
  paintGround($('#ground'), L, q * 1.35);
  paintFrontGrass([...document.querySelectorAll('#frontGrass canvas')], L, q);
}

export function placeStatic() {
  const { dropX, groundY, bpH, bpW } = L;
  Object.assign(pack.style, { left: dropX - bpW / 2 + 'px', top: groundY - bpH * .985 + 'px', width: bpW + 'px', height: bpH + 'px' });
  Object.assign(shadow.style, { left: dropX - bpW * .78 + 'px', top: groundY - bpH * .05 + 'px', width: bpW * 1.56 + 'px', height: bpH * .1 + 'px' });
  stage?.layout(L);
}

export function buildMotes() {
  paintClouds([...document.querySelectorAll('.cloud')]);
  const m = $('#motes'), r = rng(5);
  let h = '';
  for (let i = 0; i < 26; i++) {
    const s = 2 + r() * 3;
    h += `<span class="mote" style="left:${(r() * 100).toFixed(1)}%;top:${(35 + r() * 60).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;--dx:${((r() - .5) * 80).toFixed(0)}px;animation-duration:${(7 + r() * 9).toFixed(1)}s;animation-delay:${(-r() * 14).toFixed(1)}s"></span>`;
  }
  m.innerHTML = h;
}

/* ───────── 인트로 타임라인 ───────── */
// 곰 안무는 stage3d.js, 여기서는 시간 진행과 화면 연출(제목·줌·UI)을 맡는다.
let intro = null;

export function runIntro() {
  if (intro) cancelAnimationFrame(intro.raf);
  clearSelection();
  body.classList.add('intro');
  body.classList.remove('packing', 'zoomed');
  applyCam(IDENTITY, 0);
  shadow.classList.remove('on');
  introTitle.classList.remove('show');
  stage?.startIntro();
  intro = { t0: performance.now(), done: {}, raf: 0 };
  intro.raf = requestAnimationFrame(tick);
}
const once = (k, fn) => { if (!intro.done[k]) { intro.done[k] = 1; fn(); } };

function tick(now) {
  if (!intro) return;
  const t = FREEZE ?? now - intro.t0;
  stage?.intro(t);
  if (FREEZE != null) { intro.raf = requestAnimationFrame(tick); return; }
  if (t >= TL.title) once('title', () => introTitle.classList.add('show'));
  if (t >= TL.place[1]) once('land', land);
  if (t >= TL.wave[0] + 150) once('heart', () => heart(L.dropX + L.bearH * .62, L.groundY - L.bearH * 1.2));
  if (t >= TL.zoom) once('zoom', () => {
    introTitle.classList.remove('show');
    body.classList.add('zoomed');
    applyCam(finalCamera(), TL.zoomDur, positionOverlay);
  });
  if (t >= TL.ui) return finishIntro();
  intro.raf = requestAnimationFrame(tick);
}

export function finishIntro() {
  if (intro) { cancelAnimationFrame(intro.raf); clearTimeout(intro.skipTimer); }
  intro = null;
  stage?.finishIntro();
  shadow.classList.add('on');
  introTitle.classList.remove('show');
  body.classList.remove('intro');
  body.classList.add('packing', 'zoomed');
  renderTags();
  setTimeout(positionOverlay, 50);
}

export function skipIntro() {
  if (!intro || intro.skipping) return;
  const t = performance.now() - intro.t0;
  if (t >= TL.zoom) return finishIntro();
  intro.skipping = true;
  cancelAnimationFrame(intro.raf);
  stage?.finishIntro();
  shadow.classList.add('on');
  introTitle.classList.remove('show');
  body.classList.add('zoomed');
  applyCam(finalCamera(), 1300, positionOverlay);
  intro.skipTimer = setTimeout(finishIntro, 700);
}

function land() {
  shadow.classList.add('on');
  if (!stage) replayAnim(packSvg, 'land');
  const { dropX, groundY, bpW, bpH } = L;
  for (let i = 0; i < 12; i++) {
    const d = document.createElement('span');
    d.className = 'dust';
    const s = bpH * (.03 + Math.random() * .04), side = i % 2 ? 1 : -1;
    Object.assign(d.style, { width: s + 'px', height: s + 'px', left: dropX + side * bpW * (.2 + Math.random() * .3) + 'px', top: groundY - s / 2 + 'px' });
    fx.appendChild(d);
    d.animate([
      { transform: 'translate(0,0) scale(.6)', opacity: .9 },
      { transform: `translate(${side * (20 + Math.random() * 50)}px,${-10 - Math.random() * 30}px) scale(1.6)`, opacity: 0 },
    ], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => d.remove();
  }
}

function heart(x, y) {
  const h = document.createElement('div');
  h.className = 'heart';
  h.innerHTML = '<svg viewBox="0 0 34 30"><path d="M17 29C6 21 1 15 1 9a7.5 7.5 0 0 1 16-3 7.5 7.5 0 0 1 16 3c0 6-5 12-16 20z" fill="#f2777a"/></svg>';
  Object.assign(h.style, { left: x + 'px', top: y + 'px' });
  fx.appendChild(h);
  h.animate([
    { transform: 'translate(-50%,0) scale(.2)', opacity: 0 },
    { transform: 'translate(-50%,-20px) scale(1.1)', opacity: 1, offset: .3 },
    { transform: 'translate(-50%,-60px) scale(1)', opacity: 0 },
  ], { duration: 1600, easing: 'ease-out' }).onfinish = () => h.remove();
}

export const packBounce = () => (stage ? stage.bounce() : replayAnim(packSvg, 'bounce'));
export function setPackHover(v) { pack.classList.toggle('hover', v); stage?.setHover(v); }
export function setPackReady(v) { pack.classList.toggle('ready', v); stage?.setReady(v); }

function replayAnim(el, cls) {
  el.classList.remove('bounce', 'land', 'shake');
  void el.getBoundingClientRect();
  el.classList.add(cls);
}
packSvg.addEventListener('animationend', e => { if (e.target === packSvg) packSvg.classList.remove('bounce', 'land', 'shake'); });
