// PACKING LAB – 시트로 여는 화면들: 메뉴, 추천 구성, 공유, 출발 기록, 빠진 장비 체크
import { isApp, shareLink, shareFile } from './platform.js';
import { $, kg, wt, esc, reduceMotion, fmtDate } from './util.js';
import { CATS, icon, SEED, baseOf, WEIGHT_TIERS, tierOf, TEMPLATES, sumOf, ESSENTIALS } from './data.js';
import { state, save, gearById, packedGroups, gearSum, consSum, loadTrips, writeTrips } from './store.js';
import { sheet } from './dom.js';
import { packUrl, packCard } from './share.js';
import { toast, sheetCur, openSheet, closeSheet } from './ui.js';
import { stage, runIntro } from './world.js';
import { resetFilter, renderList, renderPack, renderTags, updateWeights, renderAll } from './packing.js';
import { runDepart } from './depart.js';
import { openBackup } from './backup.js';
import { canAlarm, alarmText, openAlarm } from './alarm.js';

/* ───────── 장비 묶음을 배낭에 담기 (기록·템플릿·공유 공용) ───────── */
// items: [{ id?, name, cat, weight, n }] — 내 장비에 없으면 새로 등록, 되돌리기 지원
function applyItems(items, { packWeight = null, label = '배낭을 불러왔어요' } = {}) {
  const prev = { packed: [...state.packed], packWeight: state.packWeight };
  const packed = [], fresh = new Set();
  for (let it of items) {
    if (it.name === '솔로 돔 텐트') it = { ...it, name: SEED[0][0] }; // 이름이 바뀌기 전의 출발 기록
    let g = (it.id && state.gear.find(x => x.id === it.id && x.name === it.name)) || state.gear.find(x => x.name === it.name);
    if (!g) {
      g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: it.name, cat: CATS[it.cat] ? it.cat : 'etc', weight: Math.max(1, Math.round(it.weight)) };
      state.gear.push(g);
      fresh.add(g.id);
    }
    for (let k = 0; k < (it.n || 1); k++) packed.push(g.id);
  }
  state.packed = packed;
  resetFilter();
  if (packWeight != null) state.packWeight = packWeight;
  save();
  renderAll();
  renderPack(true);
  closeSheet();
  const added = fresh.size;
  toast(added ? `${label} · 새 장비 ${added}개를 내 장비에 추가했어요` : label, {
    label: '되돌리기',
    fn: () => {
      state.gear = state.gear.filter(g => !fresh.has(g.id));
      state.packed = prev.packed.filter(gearById);
      state.packWeight = prev.packWeight;
      save(); renderAll(); renderPack(true);
    },
  });
}

/* ───────── 메뉴 ───────── */
const menuBtn = $('#menuBtn');
function openMenu() {
  const trips = loadTrips(), last = trips[trips.length - 1];
  const row = (act, ic, title, sub) => `<button type="button" class="m-row" data-act="${act}"><span class="m-ico">${ic}</span><span class="m-txt"><b>${title}</b><small>${sub}</small></span><span class="m-go" aria-hidden="true">›</span></button>`;
  openSheet({
    title: '메뉴',
    cls: 'sh-menu',
    body: `<nav class="m-list">
      ${row('templates', '🎒', '추천 배낭 템플릿', '첫 백패킹 · 여름 섬 · 겨울 산 · 초경량')}
      ${row('history', '🕘', '출발 기록', trips.length ? `${trips.length}번 출발 · 최근 ${fmtDate(last.at).split(' · ')[0]}` : '아직 기록이 없어요')}
      ${row('share', '🔗', '내 배낭 공유하기', state.packed.length ? '배낭 카드 이미지나 링크로 보내요' : '장비를 담으면 공유할 수 있어요')}
      ${canAlarm ? row('alarm', '🔔', '출발 알림', alarmText()) : ''}
      ${row('backup', '💾', '백업·불러오기', '기기를 바꿔도 내 장비 그대로')}
      ${canInstall() ? row('install', '📲', '앱으로 설치하기', '산에서 전파가 없어도 열 수 있어요') : ''}
      ${row('intro', '🐻', '인트로 다시 보기', '곰돌이가 배낭을 내려놓는 장면')}
    </nav>`,
    onClick: (e, el) => {
      const act = el.dataset.act;
      if (act === 'history') openHistory();
      else if (act === 'templates') openTemplates();
      else if (act === 'share') openShare();
      else if (act === 'alarm') openAlarm();
      else if (act === 'backup') openBackup();
      else if (act === 'install') promptInstall();
      else if (act === 'intro') { closeSheet(); if (!reduceMotion) runIntro(); }
    },
  });
}
menuBtn.addEventListener('click', openMenu);

/* ───────── 추천 배낭 템플릿 ───────── */

function openTemplates() {
  openSheet({
    title: '추천 배낭 템플릿',
    cls: 'sh-tpl',
    body: `<p class="sh-lead">고르면 지금 배낭이 이 구성으로 바뀌어요. 바로 되돌릴 수 있어요.</p><div class="h-list">${TEMPLATES.map((t, i) => {
      const total = sumOf(t.items, state.packWeight), tier = tierOf(total), n = t.items.reduce((s, it) => s + it.n, 0);
      return `<article class="h-card" style="--tone:${tier.tone}">
        <div class="tp-top"><span class="m-ico">${t.emoji}</span><div><b>${t.title}</b><small>${t.sub}</small></div><span class="chip">${tier.tag}</span></div>
        <div class="h-w"><b>${kg(total)}</b><span>베이스 ${kg(baseOf(t.items, state.packWeight))} · 장비 ${n}개</span></div>
        <div class="h-icons">${t.items.slice(0, 7).map(it => icon(it)).join('')}${t.items.length > 7 ? `<em>+${t.items.length - 7}</em>` : ''}</div>
        <div class="h-act"><button type="button" class="btn-s primary" data-act="use" data-i="${i}">이 구성으로 꾸리기</button></div>
      </article>`;
    }).join('')}</div>`,
    onClick: (e, el) => { const t = TEMPLATES[el.dataset.i]; if (t) applyItems(t.items, { label: `‘${t.title}’ 구성을 담았어요` }); },
  });
}

/* ───────── 공유 ───────── */
const packItems = () => packedGroups().map(({ n, g }) => ({ name: g.name, cat: g.cat, weight: g.weight, n }));
let cardUrl = null;
export async function openShare() {
  if (!state.packed.length) return toast('먼저 배낭에 장비를 담아주세요');
  const items = packItems(), total = gearSum() + state.packWeight, cons = consSum(), tier = tierOf(total);
  const d = new Date(), url = packUrl(items, state.packWeight), text = `내 백패킹 배낭은 ${kg(total)} (${tier.tag})! 장비 구성을 확인해보세요`;
  let file = null;
  openSheet({
    title: '배낭 공유하기',
    cls: 'sh-share',
    body: '<div class="sc-prev"><div class="sc-load"><svg class="ld-bear" viewBox="0 0 64 64" aria-hidden="true"><use href="#bear-head"/></svg>카드를 그리는 중…</div></div>',
    foot: `<button type="button" class="btn-l soft" data-act="link">링크 보내기</button><button type="button" class="btn-l primary" data-act="image" disabled>${isApp ? '이미지 공유' : '이미지 저장'}</button>`,
    onClick: async (e, el) => {
      if (el.dataset.act === 'link') {
        try {
          if (await shareLink({ title: 'PACKING LAB', text, url }) === 'copied') toast('링크를 복사했어요. 붙여넣어 보내세요');
        } catch (err) { toast('링크를 공유하지 못했어요. 다시 시도해주세요'); }
      } else if (file) {
        // 휴대폰은 공유창(사진에 저장·메신저), PC는 파일로 내려받기
        try {
          if (await shareFile(file) === 'saved') toast('배낭 카드를 저장했어요');
        } catch (err) { toast('이미지를 공유하지 못했어요'); }
      }
    },
  });
  const mine = sheetCur;
  await new Promise(r => setTimeout(r, 450)); // 시트가 올라온 뒤에 그려서 끊기지 않게
  if (sheetCur !== mine) return;
  try {
    const blob = await packCard({ items, total, base: total - cons, cons, tier, date: `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, packShot: stage?.packShot(600) });
    if (sheetCur !== mine) return;
    file = new File([blob], `packing-lab-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.png`, { type: 'image/png' });
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = URL.createObjectURL(blob);
    $('.sc-prev', sheet).innerHTML = `<img src="${cardUrl}" alt="총무게 ${kg(total)}, 장비 ${state.packed.length}개가 담긴 배낭 카드">`;
    $('[data-act="image"]', sheet).disabled = false;
  } catch (err) {
    console.warn('[PACKING LAB] 배낭 카드를 그리지 못했습니다.', err);
    if (sheetCur === mine) $('.sc-prev', sheet).innerHTML = '<p class="sh-lead">이미지를 만들지 못했어요. 링크로 공유해주세요.</p>';
  }
}

// 공유 링크로 들어왔을 때
export function openShared({ items, packWeight }) {
  const total = sumOf(items, packWeight), tier = tierOf(total);
  openSheet({
    title: '공유받은 배낭이에요',
    cls: 'sh-shared',
    body: `<div class="h-card" style="--tone:${tier.tone}"><div class="h-w"><b>${kg(total)}</b><span>베이스 ${kg(baseOf(items, packWeight))}</span><span class="chip">${tier.tag}</span></div></div>
      <ul class="ck-list sd-list">${items.map(it => `<li class="ck-row">${icon(it, 'ck-ico')}<span class="ck-txt"><b>${esc(it.name)}${it.n > 1 ? ` <i>×${it.n}</i>` : ''}</b></span><small>${wt(it.weight * it.n)}</small></li>`).join('')}</ul>`,
    foot: '<button type="button" class="btn-l soft" data-act="close">구경만 할게요</button><button type="button" class="btn-l primary" data-act="use">내 배낭에 담기</button>',
    onClick: (e, el) => (el.dataset.act === 'use' ? applyItems(items, { label: '공유받은 배낭을 담았어요' }) : closeSheet()),
  });
}

/* ───────── 앱 설치 (PWA) ───────── */
let installEvt = null;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const canInstall = () => !isApp && !installed && (installEvt || isIOS);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; });
function promptInstall() {
  if (installEvt) { closeSheet(); installEvt.prompt(); installEvt = null; return; }
  openSheet({
    title: '홈 화면에 추가하기',
    body: '<ol class="steps"><li>브라우저의 <b>공유 버튼</b>(네모에 위쪽 화살표)을 눌러요</li><li><b>홈 화면에 추가</b>를 골라요</li><li>오른쪽 위 <b>추가</b>를 누르면 끝!</li></ol>',
    foot: '<button type="button" class="btn-l primary wide" data-act="close">알겠어요</button>',
    onClick: () => closeSheet(),
  });
}
/* ───────── 출발 기록 ───────── */
function openHistory() {
  const trips = loadTrips();
  const list = trips.map((t, i) => ({ t, i })).reverse();
  const card = ({ t, i }) => {
    const n = t.items.reduce((s, it) => s + it.n, 0);
    const tier = WEIGHT_TIERS.find(x => x.tag === t.tier) || tierOf(t.total);
    const shown = t.items.slice(0, 7);
    const names = t.items.map(it => it.name + (it.n > 1 ? ` ×${it.n}` : ''));
    return `<article class="h-card" style="--tone:${tier.tone}">
      <div class="h-top"><span class="h-date">${fmtDate(t.at)}</span><span class="chip">${esc(tier.tag)}</span></div>
      <div class="h-w"><b>${kg(t.total)}</b><span>베이스 ${kg(baseOf(t.items, t.packWeight || 0))} · 장비 ${n}개</span></div>
      <div class="h-icons">${shown.map(it => icon(it)).join('')}${t.items.length > shown.length ? `<em>+${t.items.length - shown.length}</em>` : ''}</div>
      <p class="h-names">${esc(names.slice(0, 3).join(', '))}${names.length > 3 ? ` 외 ${names.length - 3}종` : ''}</p>
      <div class="h-act"><button type="button" class="btn-s primary" data-act="load" data-i="${i}">이 배낭 다시 꾸리기</button><button type="button" class="btn-s soft" data-act="del" data-i="${i}" aria-label="${fmtDate(t.at)} 기록 삭제">삭제</button></div>
    </article>`;
  };
  openSheet({
    title: '출발 기록',
    cls: 'sh-history',
    body: list.length
      ? `<p class="sh-lead">출발할 때마다 이 기기에 자동으로 저장돼요 (최근 30번)</p><div class="h-list">${list.map(card).join('')}</div>`
      : `<div class="sh-empty"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#bear-head"/></svg><b>아직 출발 기록이 없어요</b><p>배낭을 꾸리고 [출발하기]를 누르면<br>그때의 배낭 구성이 여기에 쌓여요.</p></div>`,
    onClick: (e, el) => {
      const t = trips[Number(el.dataset.i)];
      if (!t) return;
      if (el.dataset.act === 'load') applyItems(t.items, { packWeight: t.packWeight, label: `${fmtDate(t.at).split(' · ')[0]} 배낭을 다시 꾸렸어요` });
      if (el.dataset.act === 'del') {
        const all = loadTrips();
        all.splice(Number(el.dataset.i), 1);
        writeTrips(all);
        openHistory();
        toast('기록을 삭제했어요', { label: '되돌리기', fn: () => { const a = loadTrips(); a.splice(Number(el.dataset.i), 0, t); writeTrips(a); if (sheetCur?.cls === 'sh-history') openHistory(); } });
      }
    },
  });
}

/* ───────── 출발 전 빠진 장비 체크 ───────── */

function packedCats() {
  const m = {};
  for (const id of state.packed) { const g = gearById(id); if (g) m[g.cat] = (m[g.cat] || 0) + g.weight; }
  return m;
}
// 빠진 필수 장비 + 짝이 안 맞는 장비(버너↔연료 등)
export function missingItems() {
  const has = packedCats(), out = [];
  for (const e of ESSENTIALS) if (!e.cats.some(c => has[c])) out.push({ ...e, cat: e.cats[0] });
  if (has.stove && !has.gas) out.push({ cat: 'gas', label: '연료', why: '버너는 있는데 연료가 없어요' });
  if (has.gas && !has.stove) out.push({ cat: 'stove', label: '버너', why: '연료는 있는데 버너가 없어요' });
  if (has.stove && !has.cook) out.push({ cat: 'cook', label: '코펠', why: '코펠이 없으면 물을 끓일 수 없어요' });
  if (has.water && has.water < 2000) out.push({ cat: 'water', label: '물 더 챙기기', why: `물이 ${(has.water / 1000).toFixed(1)}L뿐이에요. 2L 이상 추천해요`, more: true });
  return out;
}
export function openCheck() {
  const miss = missingItems(), has = packedCats();
  const okList = ESSENTIALS.filter(e => e.cats.some(c => has[c]));
  const firstGear = c => state.gear.find(g => g.cat === c);
  const done = okList.length, all = ESSENTIALS.length;
  openSheet({
    title: miss.length ? '잠깐! 빠진 장비가 있어요' : '준비 완료!',
    cls: 'sh-check',
    body: `<div class="ck-sum"><div class="ck-dots">${ESSENTIALS.map(e => `<i class="${e.cats.some(c => has[c]) ? 'on' : ''}"></i>`).join('')}</div><span>필수 장비 ${all}개 중 <b>${done}개</b> 챙겼어요</span></div>
      <ul class="ck-list">
        ${miss.map(m => {
          const g = firstGear(m.cat);
          return `<li class="ck-row miss">${icon(m.cat, 'ck-ico')}<span class="ck-txt"><b>${esc(m.label)}</b><small>${esc(m.why)}</small></span>${g ? `<button type="button" class="btn-s primary" data-act="add" data-id="${esc(g.id)}">+ ${esc(g.name.length > 7 ? '넣기' : g.name)}</button>` : '<span class="ck-none">내 장비에 없음</span>'}</li>`;
        }).join('')}
        ${okList.map(e => `<li class="ck-row ok">${icon(e.cats[0], 'ck-ico')}<span class="ck-txt"><b>${e.label}</b></span><span class="ck-mark" aria-label="챙김">✓</span></li>`).join('')}
      </ul>`,
    foot: miss.length
      ? `<button type="button" class="btn-l soft" data-act="close">더 챙길게요</button><button type="button" class="btn-l primary" data-act="go">그냥 출발하기</button>`
      : `<button type="button" class="btn-l primary wide" data-act="go">출발하기</button>`,
    onClick: (e, el) => {
      const act = el.dataset.act;
      if (act === 'close') closeSheet();
      if (act === 'go') { closeSheet(); setTimeout(runDepart, 200); }
      if (act === 'add') {
        state.packed.push(el.dataset.id);
        save(); renderList(); renderPack(true); renderTags(el.dataset.id); updateWeights();
        openCheck();
      }
    },
  });
}
