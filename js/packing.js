// PACKING LAB – 배낭 꾸리기 화면: 목록, 넣기/빼기, 말풍선, 드래그, 장비 등록
import { buzz } from './platform.js';
import { $, clamp, lerp, ease, f1, kg, wt, esc, reduceMotion, finePointer, josa, replayClass } from './util.js';
import { CATS, cat, gearImg, icon, WEIGHT_TIERS } from './data.js';
import { state, save, gearById, isPacked, countOf, packedGroups, gearSum, consSum } from './store.js';
import { body, pack, peek, fill, shadow, list, panel, tags, departBtn, wBase, wCons, hud, wTier, wBar, stats, wTotal, wGear, wCount, bagW, form, bubble } from './dom.js';
import { artOf } from './share.js';
import { toast } from './ui.js';
import { stage, L, packBounce, setPackHover, setPackReady } from './world.js';

export let selected = null;

/* 검색·분류 필터 */
const filter = { q: '', cat: 'all' };
const matches = g => (filter.cat === 'all' || (filter.cat === 'packed' ? isPacked(g.id) : g.cat === filter.cat))
  && (!filter.q || (g.name + ' ' + cat(g).label).toLowerCase().includes(filter.q.toLowerCase()));
export const chipsEl = $('#gearChips'), searchEl = $('#gearSearch'), filterEl = $('#filter');
let chipsHtml = '';
function renderChips() {
  const kinds = Object.keys(CATS).filter(k => state.gear.some(g => g.cat === k));
  if (!['all', 'packed', ...kinds].includes(filter.cat)) filter.cat = 'all';
  const n = new Set(state.packed).size;
  const chip = (k, label) => `<button type="button" data-cat="${k}" aria-pressed="${filter.cat === k}">${label}</button>`;
  const html = chip('all', '전체') + chip('packed', `담은 장비${n ? ` ${n}` : ''}`) + kinds.map(k => chip(k, CATS[k].label)).join('');
  if (html !== chipsHtml) chipsEl.innerHTML = chipsHtml = html; // 가로 스크롤 위치 유지
}
export function resetFilter() { filter.q = ''; filter.cat = 'all'; searchEl.value = ''; filterEl.classList.remove('searching'); }
chipsEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  filter.cat = b.dataset.cat;
  clearSelection(); renderList(); list.scrollTop = 0;
  chipsEl.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
});
searchEl.addEventListener('input', () => { filter.q = searchEl.value.trim(); renderList(); list.scrollTop = 0; });
searchEl.addEventListener('focus', () => filterEl.classList.add('searching'));
searchEl.addEventListener('blur', () => { if (!searchEl.value) filterEl.classList.remove('searching'); });
searchEl.addEventListener('keydown', e => {
  if (e.key === 'Enter') searchEl.blur();
  if (e.key === 'Escape') { e.stopPropagation(); resetFilter(); renderList(); searchEl.blur(); }
});

export function renderList() {
  $('#gearCount').textContent = `${state.gear.length}개`;
  if (!state.gear.length) {
    list.innerHTML = '<li class="empty">아직 등록한 장비가 없어요.<br>‘+ 등록’으로 첫 장비를 추가해보세요.</li>';
    return;
  }
  const items = state.gear.filter(matches);
  renderChips();
  if (!items.length) {
    list.innerHTML = `<li class="empty">${filter.q ? `‘${esc(filter.q)}’에 맞는 장비가 없어요.` : '아직 담은 장비가 없어요.'}<br><button type="button" class="reset" data-act="reset">전체 보기</button></li>`;
    return;
  }
  list.innerHTML = items.map(g => {
    const c = cat(g), n = countOf(g.id);
    return `<li class="gear${n ? ' packed' : ''}${selected === g.id ? ' selected' : ''}" data-id="${esc(g.id)}">
      <span class="g-ico">${icon(g)}<i class="g-check">${n > 1 ? n : ''}</i></span>
      <span class="g-meta"><span class="g-name">${esc(g.name)}</span><span class="g-sub">${wt(g.weight)}<span class="g-catl"> · ${c.label}</span></span></span>
      ${n ? `<button class="g-act g-minus" type="button" data-act="minus" aria-label="${esc(g.name)} 하나 빼기" title="하나 빼기">−</button>` : ''}
      <button class="g-act" type="button" data-act="plus" aria-label="${esc(g.name)} 배낭에 넣기" title="${n ? '하나 더 넣기' : '배낭에 넣기'}">+</button>
      <button class="g-del" type="button" data-act="del" aria-label="${esc(g.name)} 삭제">삭제</button>
    </li>`;
  }).join('');
}

const PEEK_SLOTS = [
  { x: 28, y: -26, r: -18 }, { x: 112, y: -28, r: 16 }, { x: 70, y: -36, r: -4 }, { x: 46, y: -16, r: 9 }, { x: 94, y: -18, r: -10 },
];
export function renderPack(bounce) {
  const items = state.packed.slice(-PEEK_SLOTS.length).map(gearById).filter(Boolean);
  peek.innerHTML = items.map((g, i) => {
    const s = PEEK_SLOTS[i];
    return `<image href="${gearImg(g)}" x="${s.x}" y="${s.y}" width="58" height="58" transform="rotate(${s.r} ${s.x + 29} ${s.y + 29})"/>`;
  }).join('');
  const n = Math.min(state.packed.length, 14);
  fill.style.transform = `scale(${1 + n * .009},${1 + n * .006})`;
  pack.classList.toggle('has-items', state.packed.length > 0);
  stage?.setPacked(state.packed.map(id => ({ id, cat: gearById(id)?.cat, art: gearById(id) && artOf(gearById(id)) })), bounce);
  if (bounce) packBounce();
}

export function renderTags(newId) {
  if (!state.packed.length) {
    tags.innerHTML = `<p class="hint">${finePointer() ? '장비를 끌어다 배낭 위에 넣어보세요' : '장비를 길게 눌러 배낭으로 끌어다 넣어보세요'}</p>`;
  } else {
    tags.innerHTML = packedGroups().map(({ id, n, g }) =>
      `<span class="tag${id === newId ? ' in' : ''}" data-id="${esc(id)}">${icon(g)}<span class="t-txt"><span class="t-name">${esc(g.name)}${n > 1 ? ` <b class="qty">×${n}</b>` : ''}</span><small>${wt(g.weight * n)}</small></span><button type="button" aria-label="${esc(g.name)} 하나 빼기" title="하나 빼기">−</button></span>`
    ).join('') + (state.packed.length > 1 ? '<button type="button" class="clear-all">모두 꺼내기</button>' : '');
  }
  positionOverlay();
}

export function positionOverlay() {
  const { W, H, mobile, panelW } = L;
  const r = pack.getBoundingClientRect();
  const stageW = W - panelW;
  const cx = r.left + r.width / 2;
  if (mobile) {
    // 모바일: 화면 끝에서 끝까지 (가로 스크롤)
    tags.style.width = W + 'px';
    tags.style.left = '0px';
  } else {
    const width = Math.min(620, stageW - 40);
    tags.style.width = width + 'px';
    tags.style.left = clamp(cx - width / 2, 12, stageW - width - 12) + 'px';
  }
  tags.style.top = r.bottom + (mobile ? 8 : 14) + 'px';
  // 알림(토스트)은 총무게 카드 바로 아래에 (모바일)
  document.documentElement.style.setProperty('--hudB', hud.offsetTop + hud.offsetHeight + 8 + 'px');
  // 무게 상세: 배낭 왼쪽, 세로 가운데
  const sw = stats.offsetWidth, sh = stats.offsetHeight;
  stats.style.left = Math.max(6, r.left - sw - (mobile ? 16 : 22)) + 'px';
  stats.style.top = r.top + r.height * .55 - sh / 2 + 'px';
  // 출발하기: 배낭 오른쪽 (무게 상세와 좌우 대칭)
  const db = departBtn, dw = db.offsetWidth, dh = db.offsetHeight;
  db.style.left = Math.min(W - (mobile ? 0 : panelW) - dw - 6, r.right + (mobile ? 16 : 22)) + 'px';
  db.style.top = r.top + r.height * .55 - dh / 2 + 'px';
  tags.style.maxHeight = Math.max(40, (mobile ? H - $('#panel').offsetHeight : H) - r.bottom - (mobile ? 4 : 24)) + 'px';
}

// 무게 숫자 부드럽게
export const shown = { total: 0, gear: 0 };
let tweenRaf = 0;
export function updateWeights(animate = true) {
  hideBubble();
  const gear = gearSum(), total = gear + state.packWeight;
  wCount.textContent = `${state.packed.length}개`;
  body.classList.toggle('has-items', state.packed.length > 0);
  // 총무게 카드: 무게 단계 색상 + 0~25kg 게이지
  const tier = state.packed.length ? WEIGHT_TIERS.find(x => total < x.max) : null;
  hud.style.setProperty('--tone', tier ? tier.tone : '#9aa59c');
  wTier.textContent = tier ? tier.tag : '';
  wBar.style.width = Math.min(100, total / 250) + '%';
  bagW.textContent = kg(state.packWeight);
  const cons = consSum();
  wBase.textContent = kg(total - cons);
  wCons.textContent = kg(cons);
  const from = { ...shown }, t0 = performance.now(), dur = animate && !reduceMotion ? 700 : 0;
  cancelAnimationFrame(tweenRaf);
  const step = now => {
    const p = dur ? clamp((now - t0) / dur, 0, 1) : 1, e = ease.out(p);
    shown.total = lerp(from.total, total, e);
    shown.gear = lerp(from.gear, gear, e);
    wTotal.textContent = (shown.total / 1000).toFixed(2);
    wGear.textContent = kg(shown.gear);
    if (p < 1) tweenRaf = requestAnimationFrame(step);
  };
  step(t0);
  if (animate && from.total !== total) replayClass(wTotal.parentElement, 'bump');
}

export function renderAll() { renderList(); renderPack(false); renderTags(); updateWeights(); }

/* ───────── 넣기 / 빼기 ───────── */
function packMouth() {
  const r = pack.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * .22 };
}
function rowIconRect(id) {
  const ico = list.querySelector(`.gear[data-id="${CSS.escape(id)}"] .g-ico`);
  if (!ico) return null;
  const r = ico.getBoundingClientRect(), lr = list.getBoundingClientRect();
  if (r.bottom < lr.top || r.top > lr.bottom) return null; // 스크롤 밖
  return r;
}

function fly(g, from, to, { out = false } = {}) {
  const n = document.createElement('div');
  n.className = 'fly';
  n.innerHTML = `${icon(g)}`;
  body.appendChild(n);
  const S = 52;
  const x0 = from.x - S / 2, y0 = from.y - S / 2, x1 = to.x - S / 2, y1 = to.y - S / 2;
  const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - (out ? 60 : 110);
  const s0 = out ? .4 : 1, s1 = out ? .9 : .35;
  const frames = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = u * u * y0 + 2 * u * t * my + t * t * y1;
    const s = lerp(s0, s1, t) * (1 + Math.sin(Math.PI * t) * .2);
    frames.push({ transform: `translate(${f1(x)}px,${f1(y)}px) scale(${s.toFixed(3)}) rotate(${f1(Math.sin(t * Math.PI * 1.5) * 16)}deg)`, opacity: out && t > .7 ? (1 - t) / .3 : 1 });
  }
  const a = n.animate(frames, { duration: reduceMotion ? 1 : (out ? 560 : 640), easing: 'cubic-bezier(.4,.1,.4,1)' });
  return a.finished.catch(() => { }).then(() => n.remove());
}

function burst(pt) {
  const colors = ['#9ed36a', '#f4ad5f', '#fff3b0', '#6fbf5e'];
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    const size = 5 + Math.random() * 6;
    Object.assign(s.style, { width: size + 'px', height: size + 'px', background: colors[i % 4] });
    body.appendChild(s);
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, d = 30 + Math.random() * 50;
    s.animate([
      { transform: `translate(${pt.x}px,${pt.y}px) rotate(0) scale(1)`, opacity: 1 },
      { transform: `translate(${pt.x + Math.cos(a) * d}px,${pt.y + Math.sin(a) * d + 18}px) rotate(${Math.random() * 360}deg) scale(.3)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove();
  }
}

function addToPack(id, fromRect) {
  const g = gearById(id);
  if (!g) return;
  state.packed.push(id);
  const n = countOf(id);
  save();
  renderList();
  const to = packMouth();
  const r = fromRect || rowIconRect(id);
  const from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: to.x, y: to.y - 120 };
  fly(g, from, to).then(() => {
    renderPack(true);
    buzz();
    burst(packMouth());
    updateWeights();
    renderTags(id);
    toast(n > 1 ? `${g.name} ${n}개째 넣었어요  +${wt(g.weight)}` : `${josa(g.name, '을', '를')} 배낭에 넣었어요  +${wt(g.weight)}`);
  });
}

function removeFromPack(id) {
  const i = state.packed.lastIndexOf(id);
  if (i < 0) return;
  const g = gearById(id);
  const tag = tags.querySelector(`.tag[data-id="${CSS.escape(id)}"]`);
  state.packed.splice(i, 1);
  save();
  renderPack(true);
  renderList();
  updateWeights();
  if (g) {
    const from = packMouth();
    const r = rowIconRect(id);
    const tr = tag?.getBoundingClientRect();
    const to = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      : tr ? { x: tr.left + tr.width / 2, y: tr.top + 40 } : { x: from.x + 120, y: from.y + 60 };
    fly(g, from, to, { out: true }).then(() => {
      const row = list.querySelector(`.gear[data-id="${CSS.escape(id)}"]`);
      if (row) replayClass(row, 'flash');
    });
    const left = countOf(id);
    toast(left ? `${g.name} 하나 꺼냈어요 (${left}개 남음)  −${wt(g.weight)}` : `${josa(g.name, '을', '를')} 꺼냈어요  −${wt(g.weight)}`);
  }
  renderTags();
}

function clearPack() {
  if (!state.packed.length) return;
  const prev = [...state.packed];
  state.packed = [];
  save();
  renderPack(true);
  renderList();
  renderTags();
  updateWeights();
  toast('배낭을 모두 비웠어요', { label: '되돌리기', fn: () => { state.packed = prev.filter(gearById); save(); renderAll(); renderPack(true); } });
}

let bubbleTimer = 0;
function showBubble() {
  const total = gearSum() + state.packWeight;
  let head, title, sub, tone;
  if (!state.packed.length) {
    head = '배낭만 ' + kg(state.packWeight); tone = '#9aa59c';
    title = '아직 텅 비었어요';
    sub = finePointer() ? '오른쪽에서 장비를 끌어다 넣어주세요' : '아래 장비를 길게 눌러 끌어다 넣어주세요';
  } else {
    const tier = WEIGHT_TIERS.find(x => total < x.max);
    head = `총 ${kg(total)}`; tone = tier.tone; title = tier.title; sub = tier.sub;
    head = `<span class="b-chip">${tier.tag}</span>${head}`;
    sub += `<span class="b-base">베이스웨이트 ${kg(total - consSum())} · 물·식량·연료 제외</span>`;
  }
  bubble.style.setProperty('--tone', tone);
  bubble.innerHTML = `<div class="b-head">${head}</div><div class="b-title">${title}</div><div class="b-sub">${sub}</div>`;
  // 배낭 뚜껑 위에 꼬리가 오도록 배치 (상단 무게 표시와 겹치지 않게)
  const r = pack.getBoundingClientRect(), bw = bubble.offsetWidth, bh = bubble.offsetHeight;
  const cx = r.left + r.width / 2;
  const x = clamp(cx - bw / 2, 12, innerWidth - L.panelW - bw - 12);
  const hudBottom = $('#hud').getBoundingClientRect().bottom + 6;
  const y = Math.max(hudBottom, r.top + r.height * .14 - bh - 10);
  bubble.style.setProperty('--bx', x + 'px');
  bubble.style.setProperty('--by', y + 'px');
  bubble.style.setProperty('--tail', clamp(cx - x, 22, bw - 22) + 'px');
  replayClass(bubble, 'show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, 4200);
}
export function hideBubble() { bubble.classList.remove('show'); }
addEventListener('pointerdown', e => { if (!e.target.closest('#pack, #bubble')) hideBubble(); });

/* ───────── 선택(터치) 모드 ───────── */
function select(id) {
  buzz();
  selected = selected === id ? null : id;
  list.querySelectorAll('.gear').forEach(li => li.classList.toggle('selected', li.dataset.id === selected));
  setPackReady(!!selected);
  if (selected) {
    const g = gearById(selected);
    toast(`${josa(g.name, '을', '를')} 골랐어요 · 배낭을 터치하면 넣어요`);
  }
}
export function clearSelection() {
  selected = null;
  setPackReady(false);
  list.querySelectorAll('.gear.selected').forEach(li => li.classList.remove('selected'));
}

pack.addEventListener('click', () => {
  if (body.classList.contains('intro') || body.classList.contains('departing')) return;
  if (selected) {
    const id = selected;
    const r = rowIconRect(id);
    clearSelection();
    addToPack(id, r);
  } else {
    packBounce();
    showBubble();
  }
});
pack.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pack.click(); }
});

/* ───────── 드래그 앤 드롭 ─────────
   마우스·펜은 바로 끌고, 손가락은 살짝 길게 눌러 든 다음 끈다 (바로 밀면 목록 스크롤) */
const HOLD_MS = 220, LIFT = 44; // LIFT: 손가락에 가리지 않게 띄우는 높이
let drag = null, suppressClick = false;

function hitPack(x, y) {
  const r = pack.getBoundingClientRect(), m = 28;
  return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
}

list.addEventListener('pointerdown', e => {
  if (drag || e.button !== 0) return;
  if (panel.classList.contains('editing')) return;
  const row = e.target.closest('.gear');
  if (!row || e.target.closest('button')) return;
  const touch = e.pointerType === 'touch';
  drag = { id: row.dataset.id, row, pid: e.pointerId, touch, x0: e.clientX, y0: e.clientY, on: false, moved: false };
  if (!touch) return e.preventDefault();
  drag.hold = setTimeout(() => {
    drag.wasSelected = selected === drag.id;
    startDrag();
    if (!drag) return;
    buzz('MEDIUM');
    moveGhost(drag.x0, drag.y0);
  }, HOLD_MS);
});
// 장비를 든 동안에는 목록이 스크롤되거나 길게 누르기 메뉴가 뜨지 않게
list.addEventListener('touchmove', e => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false });
list.addEventListener('touchend', e => { if (suppressClick && e.cancelable) e.preventDefault(); });
list.addEventListener('contextmenu', e => { if (drag?.touch) e.preventDefault(); });

addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (drag.touch ? 8 : 6)) return;
    if (drag.touch && !drag.on) return dropDrag(); // 들기 전에 움직이면 스크롤
    drag.moved = true;
    if (!drag.on) startDrag();
    if (!drag) return;
  }
  moveGhost(e.clientX, e.clientY);
});
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  const { id, on, moved, wasSelected } = drag;
  if (on) endDrag(e.clientX, e.clientY);
  dropDrag();
  if (on && !moved && !wasSelected) select(id); // 끌지 않고 떼면 느린 터치로 본다
});
addEventListener('pointercancel', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  if (drag.on) endDrag(-1e4, -1e4);
  dropDrag();
});
function dropDrag() { clearTimeout(drag?.hold); drag = null; }

function startDrag() {
  const g = gearById(drag.id);
  if (!g) { drag = null; return; }
  drag.on = true;
  clearSelection();
  const gh = document.createElement('div');
  gh.className = 'ghost';
  gh.innerHTML = `<span class="g-ico">${icon(g)}</span>${esc(g.name)} · ${wt(g.weight)}`;
  body.appendChild(gh);
  drag.ghost = gh;
  drag.row.classList.add('dragging-src');
  body.classList.add('dragging');
}
// 손가락 위치나 그 위에 떠 있는 장비 중 하나라도 배낭에 닿으면 넣는다
const overPack = (x, y) => hitPack(x, y) || (drag.touch && hitPack(x, y - LIFT));
function moveGhost(x, y) {
  drag.ghost.style.transform = `translate(${x - 26}px,${y - 26 - (drag.touch ? LIFT : 0)}px) rotate(-5deg)`;
  const over = overPack(x, y);
  if (over !== drag.over) {
    drag.over = over;
    setPackHover(over);
    shadow.classList.toggle('glow', over);
    drag.ghost.classList.toggle('over', over);
  }
}
function endDrag(x, y) {
  const { id, ghost, row, touch } = drag;
  const over = overPack(x, y);
  setPackHover(false);
  shadow.classList.remove('glow');
  body.classList.remove('dragging');
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, touch ? 80 : 0);
  const ico = ghost.querySelector('.g-ico').getBoundingClientRect();
  if (over) {
    ghost.remove();
    row.classList.remove('dragging-src');
    addToPack(id, ico);
  } else {
    // 원래 자리로 돌아감
    const target = rowIconRect(id) || row.getBoundingClientRect();
    const a = ghost.animate([
      { transform: ghost.style.transform, opacity: 1 },
      { transform: `translate(${target.left - 5}px,${target.top - 5}px) rotate(0)`, opacity: .2 },
    ], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' });
    a.onfinish = () => { ghost.remove(); row.classList.remove('dragging-src'); };
  }
}

/* ───────── 목록 클릭 ───────── */
list.addEventListener('click', e => {
  if (suppressClick) return;
  if (e.target.closest('[data-act="reset"]')) { resetFilter(); return renderList(); }
  const row = e.target.closest('.gear');
  if (!row) return;
  const id = row.dataset.id;
  const act = e.target.closest('button')?.dataset.act;
  if (act === 'plus') {
    clearSelection();
    addToPack(id);
  } else if (act === 'minus') {
    clearSelection();
    removeFromPack(id);
  } else if (act === 'del') {
    deleteGear(id);
  } else if (!panel.classList.contains('editing')) {
    select(id);
  }
});

tags.addEventListener('click', e => {
  if (e.target.closest('.clear-all')) return clearPack();
  const tag = e.target.closest('.tag');
  if (tag && e.target.closest('button')) removeFromPack(tag.dataset.id);
});

/* ───────── 장비 등록 / 삭제 ───────── */
const catSel = form.elements.cat;
catSel.innerHTML = Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

$('#btnNew').addEventListener('click', () => {
  form.hidden = !form.hidden;
  if (!form.hidden) { panel.classList.remove('editing'); $('#btnEdit').textContent = '편집'; form.elements.name.focus(); }
});
$('#btnCancel').addEventListener('click', () => { form.reset(); form.hidden = true; });
$('#btnEdit').addEventListener('click', e => {
  const on = panel.classList.toggle('editing');
  e.currentTarget.textContent = on ? '완료' : '편집';
  if (on) { form.hidden = true; clearSelection(); }
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const name = form.elements.name.value.trim();
  const weight = Math.round(Number(form.elements.weight.value));
  if (!name || !(weight > 0)) return;
  const g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, weight, cat: catSel.value };
  state.gear.push(g);
  save();
  resetFilter();
  renderList();
  form.reset();
  form.hidden = true;
  const row = list.querySelector(`.gear[data-id="${CSS.escape(g.id)}"]`);
  if (row) { row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); replayClass(row, 'flash'); }
  toast(`${josa(name, '을', '를')} 내 장비에 등록했어요`);
});

function deleteGear(id) {
  const idx = state.gear.findIndex(g => g.id === id);
  if (idx < 0) return;
  const g = state.gear[idx], prevPacked = [...state.packed];
  state.gear.splice(idx, 1);
  state.packed = state.packed.filter(x => x !== id);
  save();
  renderAll();
  toast(`${josa(g.name, '을', '를')} 삭제했어요`, {
    label: '되돌리기',
    fn: () => {
      state.gear.splice(idx, 0, g);
      state.packed = prevPacked;
      save();
      renderAll();
    },
  });
}

/* ───────── 배낭 자체 무게 수정 ───────── */
bagW.addEventListener('click', () => {
  const inp = document.createElement('input');
  inp.type = 'number'; inp.step = '0.01'; inp.min = '0'; inp.max = '10';
  inp.className = 'bag-input';
  inp.value = (state.packWeight / 1000).toFixed(2);
  inp.setAttribute('aria-label', '배낭 무게 (kg)');
  bagW.hidden = true;
  bagW.after(inp);
  inp.focus(); inp.select();
  let done = false;
  const commit = ok => {
    if (done) return;
    done = true;
    const v = Number(inp.value);
    if (ok && Number.isFinite(v) && v >= 0 && v <= 10) {
      state.packWeight = Math.round(v * 1000);
      save();
      updateWeights();
    }
    inp.remove();
    bagW.hidden = false;
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') commit(true); if (e.key === 'Escape') commit(false); });
  inp.addEventListener('blur', () => commit(true));
});
