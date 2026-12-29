// PACKING LAB – 출발하기: 저장 → 곰이 배낭 메고 떠나는 엔딩
import { buzz } from './platform.js';
import { $, clamp, kg, replayClass } from './util.js';
import { WEIGHT_TIERS, SAFETY_TIPS, DEPART_LINES } from './data.js';
import { state, save, gearSum, saveTrip } from './store.js';
import { body, pack, shadow, fx, departBtn, trip } from './dom.js';
import { stage, L, finalCamera, IDENTITY, applyCam } from './world.js';
import { renderList, renderPack, renderTags, positionOverlay, updateWeights, hideBubble, clearSelection } from './packing.js';
import { openShare, missingItems, openCheck } from './sheets.js';

let tipIdx = -1;
function nextTip() {
  let i;
  do { i = Math.floor(Math.random() * SAFETY_TIPS.length); } while (i === tipIdx && SAFETY_TIPS.length > 1);
  tipIdx = i;
  const el = $('#tipText');
  el.textContent = SAFETY_TIPS[i];
  replayClass(el, 'swap');
}

export let dep = null;

export function runDepart() {
  if (dep || !state.packed.length || body.classList.contains('intro')) return;
  clearSelection(); hideBubble();
  const total = gearSum() + state.packWeight;
  const tier = WEIGHT_TIERS.find(x => total < x.max), ti = WEIGHT_TIERS.indexOf(tier);
  const h = clamp(ti / 4, 0, 1);
  buzz('MEDIUM');
  const nth = saveTrip(total, tier);
  // 타임라인 (ms) — 무거울수록 천천히 걸어 나감
  const walkDur = Math.round(2300 + 1700 * h);
  const D = {
    walkIn: [900, 3300], turn: [3300, 3700], reach: [3750, 4150], lift: [4150, 5050], stand: [5050, 5500],
    turnFace: [5600, 6050], say: 6100, wave: [6150, 7050], turnOut: [7150, 7500],
  };
  D.walkOut = [7500, 7500 + walkDur];
  D.card = D.walkOut[1] - 300;
  dep = { t0: performance.now(), raf: 0, D, h, ti, tier, total, nth, done: {} };

  body.classList.remove('packing', 'zoomed');
  body.classList.add('departing');
  applyCam(IDENTITY, 1500);
  stage?.startDepart();
  dep.raf = requestAnimationFrame(departTick);
}
const depOnce = (k, fn) => { if (!dep.done[k]) { dep.done[k] = 1; fn(); } };

function departTick(now) {
  if (!dep) return;
  const t = now - dep.t0, { D } = dep;
  if (stage) {
    stage.depart(t, D, dep.h);
    if (t >= D.lift[0] + 200) depOnce('lift', () => shadow.classList.remove('on'));
    if (t >= D.say) depOnce('say', () => say(DEPART_LINES[dep.ti], L.dropX, L.groundY - L.bearH * 1.1));
  } else if (t >= 1200) {
    depOnce('lift', () => { shadow.classList.remove('on'); pack.style.opacity = '0'; });
  }
  if (t >= (stage ? D.card : 1800)) return showTrip();
  dep.raf = requestAnimationFrame(departTick);
}

function say(text, x, y) {
  const el = document.createElement('div');
  el.className = 'say';
  el.textContent = text;
  Object.assign(el.style, { left: x + 'px', top: y + 'px' });
  fx.appendChild(el);
  el.animate([
    { transform: 'translate(-50%,-100%) scale(.5)', opacity: 0 },
    { transform: 'translate(-50%,-100%) scale(1.05)', opacity: 1, offset: .08 },
    { transform: 'translate(-50%,-100%) scale(1)', opacity: 1, offset: .85 },
    { transform: 'translate(-50%,-120%) scale(1)', opacity: 0 },
  ], { duration: 1900, easing: 'ease-out' }).onfinish = () => el.remove();
}

export function skipDepart() {
  if (!dep) return;
  showTrip();
}

function showTrip() {
  if (!dep) return;
  cancelAnimationFrame(dep.raf);
  stage?.depart(dep.D.walkOut[1] + 1, dep.D, dep.h); // 곰과 배낭은 화면 밖으로
  shadow.classList.remove('on');
  const { tier, total, nth } = dep;
  trip.style.setProperty('--tone', tier.tone);
  $('#tripTier').textContent = tier.tag;
  $('#tripTotal').textContent = kg(total);
  $('#tripCount').textContent = `장비 ${state.packed.length}개`;
  $('#tripSaved').textContent = `배낭 목록을 이 기기에 저장했어요 · ${nth}번째 출발`;
  nextTip();
  body.classList.add('trip-on');
  trip.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => trip.classList.add('show')));
  setTimeout(() => $('#tripAgain').focus({ preventScroll: true }), 300);
}

export function backToPacking(empty = false) {
  if (!dep) return;
  cancelAnimationFrame(dep.raf);
  dep = null;
  trip.classList.remove('show');
  setTimeout(() => { trip.hidden = true; }, 450);
  fx.querySelectorAll('.say').forEach(el => el.remove());
  if (empty) {
    state.packed = [];
    save();
    renderList(); renderPack(false); renderTags(); updateWeights(false);
  }
  pack.style.opacity = '';
  stage?.endDepart();
  shadow.classList.add('on');
  body.classList.remove('departing', 'trip-on');
  body.classList.add('packing', 'zoomed');
  applyCam(finalCamera(), 1300, positionOverlay);
  renderTags();
}

departBtn.addEventListener('click', () => (missingItems().length ? openCheck() : runDepart()));
$('#tipNext').addEventListener('click', nextTip);
$('#tripAgain').addEventListener('click', () => backToPacking(false));
$('#tripShare').addEventListener('click', () => openShare());
$('#tripNew').addEventListener('click', () => backToPacking(true));
