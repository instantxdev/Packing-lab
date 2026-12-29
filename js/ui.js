// PACKING LAB – 알림(토스트)과 공통 시트
import { $, esc } from './util.js';
import { body, toastEl, sheet, shPanel, shBody, shFoot } from './dom.js';
import { hideBubble, clearSelection } from './packing.js';

/* ───────── 토스트 ───────── */
let toastTimer = 0;
export function toast(msg, action) {
  toastEl.innerHTML = `<svg viewBox="0 0 64 64"><use href="#bear-head"/></svg><span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) toastEl.querySelector('button').onclick = () => { action.fn(); toastEl.classList.remove('show'); };
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), action ? 4500 : 2300);
}

export let sheetCur = null, sheetLastFocus = null;
// 시트가 떠 있는 동안 뒤쪽 화면은 키보드·스크린리더로도 못 들어가게
const setInert = on => ['#panel', '#tags', '#stats', '#departBtn', '#menuBtn', '#brand', '#world', '#trip'].forEach(q => { $(q).inert = on; });
// opts: { title, body, foot, cls, onClick(e, el) }
export function openSheet(opts) {
  sheetCur = opts;
  $('#shTitle').textContent = opts.title;
  shPanel.className = 'sh-panel' + (opts.cls ? ' ' + opts.cls : '');
  shBody.innerHTML = opts.body;
  shFoot.innerHTML = opts.foot || '';
  shFoot.hidden = !opts.foot;
  shBody.scrollTop = 0;
  if (!sheet.classList.contains('show')) {
    if (sheet.hidden) sheetLastFocus = document.activeElement;
    sheet.hidden = false;
    body.classList.add('sheet-on');
    setInert(true);
    shPanel.style.transform = '';
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('show')));
    setTimeout(() => $('.sh-close', sheet).focus({ preventScroll: true }), 50);
  }
  hideBubble(); clearSelection();
}
export function closeSheet() {
  if (sheet.hidden) return;
  sheet.classList.remove('show');
  body.classList.remove('sheet-on');
  setInert(false);
  sheetCur = null;
  setTimeout(() => { if (!sheet.classList.contains('show')) sheet.hidden = true; }, 380);
  sheetLastFocus?.focus?.({ preventScroll: true });
}
sheet.addEventListener('click', e => {
  if (e.target.closest('.sh-close') || e.target.classList.contains('sh-back')) return closeSheet();
  const el = e.target.closest('[data-act]');
  if (el && sheetCur?.onClick) sheetCur.onClick(e, el);
});
// 모바일: 손잡이·제목을 아래로 끌어내려 닫기
{
  let sy = null, dy = 0;
  shPanel.addEventListener('pointerdown', e => {
    if (!e.target.closest('.sh-grip, .sh-head') || e.target.closest('button')) return;
    sy = e.clientY; dy = 0;
    shPanel.setPointerCapture(e.pointerId);
    shPanel.style.transition = 'none';
  });
  shPanel.addEventListener('pointermove', e => {
    if (sy == null) return;
    dy = Math.max(0, e.clientY - sy);
    shPanel.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (sy == null) return;
    sy = null;
    shPanel.style.transition = '';
    shPanel.style.transform = '';
    if (dy > 90) closeSheet();
  };
  shPanel.addEventListener('pointerup', end);
  shPanel.addEventListener('pointercancel', end);
}
