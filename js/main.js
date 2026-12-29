// PACKING LAB – 시작점
import { onBack, registerOffline } from './platform.js';
import { $, reduceMotion } from './util.js';
import { CATS } from './data.js';
import { body, shadow, trip, sheet, form, panel } from './dom.js';
import { readPackHash } from './share.js';
import { closeSheet } from './ui.js';
import { TL, stage, setStage, L, computeLayout, finalCamera, IDENTITY, applyCam, buildScene, placeStatic, buildMotes, runIntro, finishIntro, skipIntro } from './world.js';
import { renderList, renderPack, renderTags, updateWeights, clearSelection, selected, filterEl, resetFilter } from './packing.js';
import { dep, skipDepart, backToPacking } from './depart.js';
import { openShared } from './sheets.js';

/* ───────── 기타 이벤트 ───────── */
$('#skip').addEventListener('click', () => (dep ? skipDepart() : skipIntro()));
$('#brand').addEventListener('click', () => { if (!reduceMotion) runIntro(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { clearSelection(); if (!sheet.hidden) return closeSheet(); if (!trip.hidden) backToPacking(); }
  if (body.classList.contains('intro') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) skipIntro();
});

// 안드로이드 뒤로 가기: 가장 위에 떠 있는 것부터 닫기
onBack(() => {
  if (sheet.classList.contains('show')) closeSheet();
  else if (dep) trip.hidden ? skipDepart() : backToPacking();
  else if (body.classList.contains('intro')) skipIntro();
  else if (!form.hidden) $('#btnCancel').click();
  else if (panel.classList.contains('editing')) $('#btnEdit').click();
  else if (filterEl.classList.contains('searching')) { resetFilter(); renderList(); }
  else if (selected) clearSelection();
  else return false;
  return true;
});

let resizeT = 0;
addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    const heightOnly = L.mobile && innerWidth === L.W;
    if (heightOnly && document.activeElement?.matches('input, select')) return; // 화면 키보드
    if (heightOnly && Math.abs(innerHeight - L.sceneH) < L.sceneH * .22) {
      L.H = innerHeight;
      stage?.layout(L);
    } else {
      computeLayout();
      buildScene();
      placeStatic();
    }
    applyCam(body.classList.contains('zoomed') ? finalCamera() : IDENTITY, 0);
    renderTags();
  }, 120);
});

/* ───────── 시작 ───────── */
computeLayout();
try {
  const { createStage } = await import('./stage3d.js');
  setStage(createStage($('#stage3d'), TL));
  body.classList.add('three');
} catch (err) {
  console.warn('[PACKING LAB] 3D를 불러오지 못해 2D 배낭으로 표시합니다.', err);
}
buildScene();
placeStatic();
buildMotes();
renderList();
renderPack(false);
updateWeights(false);

applyCam(IDENTITY, 0);
// 장면이 실제로 한 번 그려진 뒤 로딩 화면을 걷어내고 인트로 시작
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
body.classList.remove('loading');
const shared = readPackHash(CATS);
if (location.hash.startsWith('#pack=')) history.replaceState(null, '', location.pathname + location.search);
if (reduceMotion || shared) {
  shadow.classList.add('on');
  applyCam(finalCamera(), 0);
  finishIntro();
} else {
  runIntro();
}
if (shared) openShared(shared);
registerOffline();
