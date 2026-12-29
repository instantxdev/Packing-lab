// PACKING LAB – 메인 스크립트 (ES 모듈)
import { rng, paintClouds, paintMountains, paintForestFar, paintForestNear, paintGround, paintFrontGrass } from './scene.js';
import { packUrl, readPackHash, packCard, artOf } from './share.js';

  /* ───────── 유틸 ───────── */
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    outQ: t => 1 - (1 - t) * (1 - t),
    inQ: t => t * t,
  };
  const f1 = v => v.toFixed(1);
  const kg = g => (g / 1000).toFixed(2) + 'kg';
  // 장비 개별 무게: 1kg 미만은 g, 이상은 kg
  const wt = g => (g < 1000 ? `${Math.round(g)}g` : (g / 1000).toFixed(2) + 'kg');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  // 받침 유무에 따라 조사 선택 (은/는, 을/를 …)
  const josa = (word, withB, withoutB) => {
    const c = word.charCodeAt(word.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return word + withoutB;
    return word + ((c - 0xac00) % 28 ? withB : withoutB);
  };

  /* ───────── 데이터 ───────── */
  const CATS = {
    shelter: { label: '텐트·타프' },
    sleep: { label: '침낭' },
    mat: { label: '매트' },
    foam: { label: '발포매트' },
    stove: { label: '버너' },
    cook: { label: '코펠·식기' },
    gas: { label: '연료' },
    light: { label: '조명' },
    water: { label: '물·정수' },
    wear: { label: '의류' },
    chair: { label: '체어·테이블' },
    aid: { label: '구급·위생' },
    food: { label: '식량' },
    pole: { label: '트레킹폴' },
    etc: { label: '기타' },
  };
  const cat = g => CATS[g.cat] || CATS.etc;
  // x: 장비 객체 또는 분류 이름
  const gearImg = x => `assets/gear/${typeof x === 'string' ? x : CATS[x.cat] ? artOf(x) : 'etc'}.webp`;
  // 장비 그림 (tools/render-icons.py 로 gear3d.js 모델을 구운 이미지)
  const icon = (c, cls = '') => `<img class="gi ${cls}" src="${gearImg(c)}" alt="" width="48" height="48" draggable="false">`;
  // 기본 장비 – 많이 쓰는 실제 제품의 무게(g, 5g 단위)
  const SEED = [
    ['더블월 텐트', 'shelter', 1470],
    ['구스다운 침낭', 'sleep', 965],
    ['에어 매트', 'mat', 370],
    ['미니 가스버너', 'stove', 85],
    ['티타늄 코펠', 'cook', 105],
    ['이소가스 230g', 'gas', 370],
    ['헤드랜턴', 'light', 90],
    ['생수 500ml', 'water', 500],
    ['경량 다운 재킷', 'wear', 370],
    ['경량 체어', 'chair', 895],
    ['구급 파우치', 'aid', 165],
    ['1박 행동식', 'food', 600],
    ['트레킹 폴 (2개)', 'pole', 510],
    ['파우치·소품', 'etc', 120],
    ['발포매트', 'foam', 410],
    ['싱글월 텐트', 'shelter', 1340],
  ];
  // 지금까지의 기본값 → 저장된 장비가 그대로면 새 기본값으로 교체 (직접 고친 값은 유지)
  const OLD_SEED = {
    g1: [['솔로 돔 텐트'], [1450, 1290, 1300, 1070]],
    g2: [['구스다운 침낭', '구스다운 침낭 (-6℃)'], [1180, 884, 900]],
    g3: [['에어 매트'], [480, 450]],
    g4: [['미니 가스버너'], [88, 73]],
    g5: [['티타늄 코펠', '티타늄 코펠 750ml'], [165, 103, 120]],
    g6: [['이소가스 230', '이소가스 227g'], [360, 371]],
    g7: [['헤드랜턴'], [75, 88, 85]],
    g8: [['물통 1L', '물통 1L (물 포함)'], [180, 177, 1177]],
    g9: [['경량 다운 재킷'], [320, 369, 350]],
    g10: [['경량 체어'], [890, 893, 900]],
    g13: [['트레킹 폴 (2개)'], [460, 479, 500]],
    g11: [[], [150]],
    g15: [[], [400]],
    g16: [[], [580]],
  };
  const STORE = 'packing-lab:v1';
  // 인트로 타임라인 (ms)
  const TL = {
    title: 500, walkIn: [600, 4100], turn: [4100, 4600], reach: [4600, 5000], place: [5000, 5950],
    stand: [5950, 6300], stepOut: [6300, 7400], look: [7400, 7850], wave: [7850, 8750],
    turnOut: [8750, 9100], walkOut: [9100, 11500], zoom: 9400, zoomDur: 2600, ui: 11400,
  };
  let stage = null;
  // 개발용: ?debugT=5600 처럼 넣으면 인트로를 그 시점에 멈춰서 보여줌
  const FREEZE = (() => { const v = new URLSearchParams(location.search).get('debugT'); return v == null ? null : Number(v); })();

  const seedGear = i => ({ id: 'g' + (i + 1), name: SEED[i][0], cat: SEED[i][1], weight: SEED[i][2] });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && Array.isArray(s.gear)) {
        for (const g of s.gear) {
          const old = OLD_SEED[g.id], seed = SEED[Number(g.id.slice(1)) - 1];
          if (!old || !seed) continue;
          if (old[1].includes(g.weight)) g.weight = seed[2];
          if (old[0].includes(g.name)) g.name = seed[0];
        }
        // 발포매트 분류 추가 (한 번만): 이미 등록해 둔 게 있으면 분류만 바꾸고, 없으면 새로 넣기
        if (!(s.seedV >= 2)) {
          for (const g of s.gear) if (g.cat === 'mat' && /발포/.test(g.name)) g.cat = 'foam';
          if (!s.gear.some(g => g.cat === 'foam' || g.id === 'g15')) s.gear.splice(s.gear.findIndex(g => g.cat === 'mat') + 1 || s.gear.length, 0, seedGear(14));
        }
        // 텐트를 싱글월·더블월로 나눔 (한 번만): 솔로 돔 텐트는 위에서 더블월로 바뀌고, 싱글월을 그 앞에 추가
        if (!(s.seedV >= 3) && !s.gear.some(g => g.id === 'g16' || g.name === SEED[15][0])) s.gear.splice(Math.max(0, s.gear.findIndex(g => g.cat === 'shelter')), 0, seedGear(15));
        const ids = new Set(s.gear.map(g => g.id));
        return {
          gear: s.gear,
          packed: (s.packed || []).filter(id => ids.has(id)),
          packWeight: Number.isFinite(s.packWeight) ? s.packWeight : 1100,
          seedV: 3,
        };
      }
    } catch (e) { /* 저장값이 깨졌으면 기본값 */ }
    const gear = SEED.map((_, i) => seedGear(i));
    const [foam, single] = gear.splice(14);
    gear.splice(3, 0, foam); // 발포매트는 에어 매트 옆에
    gear.unshift(single);
    return { gear, packed: [], packWeight: 1100, seedV: 3 };
  }
  const state = load();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 저장 불가 무시 */ } };
  save(); // 예전 기본 무게를 고친 결과도 저장
  const gearById = id => state.gear.find(g => g.id === id);
  const isPacked = id => state.packed.includes(id);
  const countOf = id => state.packed.reduce((n, x) => n + (x === id), 0);
  // 배낭 속 장비를 종류별로 (처음 넣은 순서)
  const packedGroups = () => {
    const m = new Map();
    for (const id of state.packed) m.set(id, (m.get(id) || 0) + 1);
    return [...m].map(([id, n]) => ({ id, n, g: gearById(id) })).filter(x => x.g);
  };
  const gearSum = () => state.packed.reduce((s, id) => s + (gearById(id)?.weight || 0), 0);
  // 소모품(물·식량·연료)은 베이스웨이트에서 뺀다 — 백패커들이 배낭을 비교하는 표준 기준
  const CONS_CATS = new Set(['water', 'food', 'gas']);
  const consSum = () => state.packed.reduce((s, id) => { const g = gearById(id); return s + (g && CONS_CATS.has(g.cat) ? g.weight : 0); }, 0);
  const baseOf = (items, packW) => packW + items.reduce((s, it) => s + (CONS_CATS.has(it.cat) ? 0 : it.weight * (it.n || 1)), 0);

  /* ───────── DOM ───────── */
  const body = document.body;
  const world = $('#world'), far = $('#far');
  const pack = $('#pack'), packSvg = $('.pk-svg', pack), peek = $('.pk-peek', pack), fill = $('.pk-fill', pack);
  const shadow = $('#packShadow'), fx = $('#fx'), worldFront = $('#worldFront');
  const introTitle = $('#introTitle');
  const list = $('#gearList'), panel = $('#panel'), tags = $('#tags'), toastEl = $('#toast');
  const departBtn = $('#departBtn');
  const wBase = $('#wBase'), wCons = $('#wCons');
  const hud = $('#hud'), wTier = $('#wTier'), wBar = $('#wBar'), stats = $('#stats');
  const wTotal = $('#wTotal'), wGear = $('#wGear'), wCount = $('#wCount'), bagW = $('#bagW');
  const form = $('#newForm');

  /* ───────── 레이아웃 ───────── */
  let L = {};
  function computeLayout() {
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

  function finalCamera() {
    const { W, H, mobile, panelW, dropX, groundY, bpH, bpW } = L;
    if (mobile) {
      // 모바일: 하단 시트 바로 위에 이름표 줄 → 그 위에 배낭이 딱 붙도록
      const panelTop = H - $('#panel').offsetHeight;
      const hudBottom = 10 + $('#hud').offsetHeight;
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
    const top = 14 + hud.offsetHeight + 8;
    const bottom = H - 150;
    const px = Math.min(400, (bottom - top), (W - panelW) * 0.5 * bpH / bpW);
    const s = px / bpH, pb = (top + bottom) / 2 + px / 2; // 남는 세로 공간에선 가운데
    return { s, tx: cx - s * dropX, ty: pb - s * (groundY + bpH * .015) };
  }
  const IDENTITY = { s: 1, tx: 0, ty: 0 };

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
  function applyCam(cam, dur, done) {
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
  function buildScene() {
    const q = Math.min(devicePixelRatio || 1, 2);
    paintMountains($('#mountains'), L, q);
    paintForestFar($('#forestFar'), L, q);
    paintForestNear($('#forestNear'), L, q);
    paintGround($('#ground'), L, q * 1.35);
    paintFrontGrass([...document.querySelectorAll('#frontGrass canvas')], L, q);
  }

  function placeStatic() {
    const { dropX, groundY, bpH, bpW } = L;
    Object.assign(pack.style, { left: dropX - bpW / 2 + 'px', top: groundY - bpH * .985 + 'px', width: bpW + 'px', height: bpH + 'px' });
    Object.assign(shadow.style, { left: dropX - bpW * .78 + 'px', top: groundY - bpH * .05 + 'px', width: bpW * 1.56 + 'px', height: bpH * .1 + 'px' });
    stage?.layout(L);
  }

  function buildMotes() {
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

  function runIntro() {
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

  function finishIntro() {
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

  function skipIntro() {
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

  const packBounce = () => (stage ? stage.bounce() : replayAnim(packSvg, 'bounce'));
  const packShake = () => (stage ? stage.shake() : replayAnim(packSvg, 'shake'));
  function setPackHover(v) { pack.classList.toggle('hover', v); stage?.setHover(v); }
  function setPackReady(v) { pack.classList.toggle('ready', v); stage?.setReady(v); }

  function replayAnim(el, cls) {
    el.classList.remove('bounce', 'land', 'shake');
    void el.getBoundingClientRect();
    el.classList.add(cls);
  }
  packSvg.addEventListener('animationend', e => { if (e.target === packSvg) packSvg.classList.remove('bounce', 'land', 'shake'); });

  /* ───────── 렌더링 ───────── */
  let selected = null;

  /* 검색·분류 필터 */
  const filter = { q: '', cat: 'all' };
  const matches = g => (filter.cat === 'all' || (filter.cat === 'packed' ? isPacked(g.id) : g.cat === filter.cat))
    && (!filter.q || (g.name + ' ' + cat(g).label).toLowerCase().includes(filter.q.toLowerCase()));
  const chipsEl = $('#gearChips'), searchEl = $('#gearSearch'), filterEl = $('#filter');
  let chipsHtml = '';
  function renderChips() {
    const kinds = Object.keys(CATS).filter(k => state.gear.some(g => g.cat === k));
    if (!['all', 'packed', ...kinds].includes(filter.cat)) filter.cat = 'all';
    const n = new Set(state.packed).size;
    const chip = (k, label) => `<button type="button" data-cat="${k}" aria-pressed="${filter.cat === k}">${label}</button>`;
    const html = chip('all', '전체') + chip('packed', `담은 장비${n ? ` ${n}` : ''}`) + kinds.map(k => chip(k, CATS[k].label)).join('');
    if (html !== chipsHtml) chipsEl.innerHTML = chipsHtml = html; // 가로 스크롤 위치 유지
  }
  function resetFilter() { filter.q = ''; filter.cat = 'all'; searchEl.value = ''; filterEl.classList.remove('searching'); }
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

  function renderList() {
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
  function renderPack(bounce) {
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

  function renderTags(newId) {
    if (!state.packed.length) {
      tags.innerHTML = `<p class="hint">${finePointer() ? '장비를 끌어다 배낭 위에 넣어보세요' : '아래 장비를 고른 뒤 배낭을 터치해 넣어보세요'}</p>`;
    } else {
      tags.innerHTML = packedGroups().map(({ id, n, g }) =>
        `<span class="tag${id === newId ? ' in' : ''}" data-id="${esc(id)}">${icon(g)}<span class="t-txt"><span class="t-name">${esc(g.name)}${n > 1 ? ` <b class="qty">×${n}</b>` : ''}</span><small>${wt(g.weight * n)}</small></span><button type="button" aria-label="${esc(g.name)} 하나 빼기" title="하나 빼기">−</button></span>`
      ).join('') + (state.packed.length > 1 ? '<button type="button" class="clear-all">모두 꺼내기</button>' : '');
    }
    positionOverlay();
  }

  function positionOverlay() {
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
  const shown = { total: 0, gear: 0 };
  let tweenRaf = 0;
  function updateWeights(animate = true) {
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
  function replayClass(el, cls) {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }

  function renderAll() { renderList(); renderPack(false); renderTags(); updateWeights(); }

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

  /* ───────── 배낭 말풍선 (무게 평가) ───────── */
  // 기준: 총무게(배낭 포함). 체중 대비 20% 권장(REI), 베이스웨이트 UL 4.5kg·경량 9kg 구분 등을 참고
  const WEIGHT_TIERS = [
    { max: 5000, tag: '깃털급', tone: '#5fb3c9', title: '어디든 갈 수 있어요',
      sub: '산이든 섬이든 가뿐하게! 1박이라면 빠진 장비가 없는지만 확인해보세요' },
    { max: 10000, tag: '가뿐', tone: '#6fbf5e', title: '초보자도 거뜬한 무게에요',
      sub: '첫 백패킹도 부담 없어요. 발걸음이 가벼워지는 무게예요' },
    { max: 15000, tag: '무난', tone: '#8bbf4a', title: '이 정도면 무난해요',
      sub: '평범한 체격이라면 1박 백패킹 충분히 거뜬해요' },
    { max: 20000, tag: '묵직', tone: '#e8a23c', title: '조금 무거운 편이에요',
      sub: '어깨가 슬슬 항의할 수 있어요. 빼도 되는 장비가 있나 살펴보세요' },
    { max: 25000, tag: '헤비', tone: '#e2733a', title: '등산은 무리에요!',
      sub: '건장한 사람도 오르막에선 숨이 턱까지 차요. 평지 캠핑장을 추천해요' },
    { max: Infinity, tag: '캠핑 짐', tone: '#d9503e', title: '오토캠핑 아니시죠?',
      sub: '배낭보다 자동차 트렁크가 어울리는 무게예요' },
  ];
  const bubble = $('#bubble');
  let bubbleTimer = 0;
  function showBubble() {
    const total = gearSum() + state.packWeight;
    let head, title, sub, tone;
    if (!state.packed.length) {
      head = '배낭만 ' + kg(state.packWeight); tone = '#9aa59c';
      title = '아직 텅 비었어요';
      sub = finePointer() ? '오른쪽에서 장비를 끌어다 넣어주세요' : '아래에서 장비를 골라 넣어주세요';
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
  function hideBubble() { bubble.classList.remove('show'); }
  addEventListener('pointerdown', e => { if (!e.target.closest('#pack, #bubble')) hideBubble(); });

  /* ───────── 선택(터치) 모드 ───────── */
  function select(id) {
    selected = selected === id ? null : id;
    list.querySelectorAll('.gear').forEach(li => li.classList.toggle('selected', li.dataset.id === selected));
    setPackReady(!!selected);
    if (selected) {
      const g = gearById(selected);
      toast(`${josa(g.name, '을', '를')} 골랐어요 · 배낭을 터치하면 넣어요`);
    }
  }
  function clearSelection() {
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

  /* ───────── 드래그 앤 드롭 (마우스/펜) ───────── */
  let drag = null, suppressClick = false;

  function hitPack(x, y) {
    const r = pack.getBoundingClientRect(), m = 28;
    return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
  }

  list.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    if (panel.classList.contains('editing')) return;
    const row = e.target.closest('.gear');
    if (!row || e.target.closest('button')) return;
    drag = { id: row.dataset.id, row, x0: e.clientX, y0: e.clientY, on: false };
    e.preventDefault();
  });

  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      startDrag();
    }
    moveGhost(e.clientX, e.clientY);
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    if (drag.on) endDrag(e.clientX, e.clientY);
    drag = null;
  });
  addEventListener('pointercancel', () => { if (drag?.on) endDrag(-1e4, -1e4); drag = null; });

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
  function moveGhost(x, y) {
    drag.ghost.style.transform = `translate(${x - 26}px,${y - 26}px) rotate(-5deg)`;
    const over = hitPack(x, y);
    if (over !== drag.over) {
      drag.over = over;
      setPackHover(over);
      shadow.classList.toggle('glow', over);
      drag.ghost.classList.toggle('over', over);
    }
  }
  function endDrag(x, y) {
    const { id, ghost, row } = drag;
    const over = hitPack(x, y);
    setPackHover(false);
    shadow.classList.remove('glow');
    body.classList.remove('dragging');
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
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

  /* ───────── 출발하기: 저장 → 곰이 배낭 메고 떠나는 엔딩 ───────── */
  const TRIPS = 'packing-lab:trips';
  const loadTrips = () => { try { return JSON.parse(localStorage.getItem(TRIPS)) || []; } catch (e) { return []; } };
  function saveTrip(total, tier) {
    const trips = loadTrips();
    trips.push({
      at: new Date().toISOString(), total, packWeight: state.packWeight, tier: tier.tag,
      items: packedGroups().map(({ id, n, g }) => ({ id, name: g.name, cat: g.cat, weight: g.weight, n })),
    });
    try { localStorage.setItem(TRIPS, JSON.stringify(trips.slice(-30))); } catch (e) { /* 저장 불가 무시 */ }
    return trips.length;
  }

  // 출발 전 꼭 알아둘 백패킹 안전 수칙 (랜덤으로 하나씩)
  const SAFETY_TIPS = [
    '해 지기 1~2시간 전에는 야영지에 도착하도록 일정을 잡으세요. 어두워지면 길 찾기가 훨씬 어려워져요.',
    '어디로 가서 언제 돌아오는지 가족이나 지인에게 꼭 알려두세요.',
    '국립공원 등 자연공원에서는 지정된 야영장 밖 야영·취사가 금지돼 있어요. 미리 허용 장소를 확인하세요.',
    '봄·가을 산불조심 기간에는 입산 통제 구역이 있어요. 출발 전에 통제 여부를 확인하세요.',
    '텐트 안에서 버너나 난로를 켜지 마세요. 일산화탄소 중독은 소리 없이 찾아와요.',
    '가져간 쓰레기는 모두 되가져오세요. 흔적을 남기지 않는 것이 백패킹의 기본이에요.',
    '산 위는 평지보다 추워요. 100m 오를 때마다 약 0.6℃씩 떨어지니 보온 옷을 한 벌 더 챙기세요.',
    '출발 전 날씨 예보를 확인하세요. 비·강풍·낙뢰 예보가 있다면 과감하게 일정을 미루는 것도 실력이에요.',
    '물은 생각보다 훨씬 많이 필요해요. 가는 길의 식수 보급처를 미리 확인하세요.',
    '휴대폰 배터리는 추위에 빨리 닳아요. 보조배터리와 오프라인 지도를 챙기세요.',
    '무거운 장비는 등에 가깝게 가운데 높이에, 침낭처럼 가벼운 건 아래에 넣으면 훨씬 덜 힘들어요.',
    '새 장비는 출발 전에 집에서 한 번 펼쳐보세요. 현장에서 처음 쳐보는 텐트는 생각보다 어려워요.',
    '50분 걷고 10분 쉬는 페이스를 지키세요. 지치기 전에 쉬는 게 오래 걷는 비결이에요.',
    '나무 그늘이 좋아 보여도 마른 가지 아래나 계곡 바로 옆은 피해서 텐트를 치세요.',
    '헤드랜턴 여분 배터리를 꼭 챙기세요. 밤 산길에서 불빛이 꺼지면 한 걸음도 움직이기 어려워요.',
  ];
  let tipIdx = -1;
  function nextTip() {
    let i;
    do { i = Math.floor(Math.random() * SAFETY_TIPS.length); } while (i === tipIdx && SAFETY_TIPS.length > 1);
    tipIdx = i;
    const el = $('#tipText');
    el.textContent = SAFETY_TIPS[i];
    replayClass(el, 'swap');
  }

  // 무게 단계별 곰 대사
  const DEPART_LINES = ['가뿐하다! 다녀올게요~', '룰루~ 다녀올게요!', '좋아, 출발해볼까!', '으쌰… 조금 무겁네', '끄응… 다녀…올게요', '허억… 이거 맞아요…?'];
  const trip = $('#trip');
  let dep = null;

  function runDepart() {
    if (dep || !state.packed.length || body.classList.contains('intro')) return;
    clearSelection(); hideBubble();
    const total = gearSum() + state.packWeight;
    const tier = WEIGHT_TIERS.find(x => total < x.max), ti = WEIGHT_TIERS.indexOf(tier);
    const h = clamp(ti / 4, 0, 1);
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

  function skipDepart() {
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

  function backToPacking(empty = false) {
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

  /* ───────── 토스트 ───────── */
  let toastTimer = 0;
  function toast(msg, action) {
    toastEl.innerHTML = `<svg viewBox="0 0 64 64"><use href="#bear-head"/></svg><span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action) toastEl.querySelector('button').onclick = () => { action.fn(); toastEl.classList.remove('show'); };
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), action ? 4500 : 2300);
  }

  /* ───────── 공통 시트 ───────── */
  const sheet = $('#sheet'), shPanel = $('.sh-panel', sheet), shBody = $('.sh-body', sheet), shFoot = $('.sh-foot', sheet);
  let sheetCur = null, sheetLastFocus = null;
  // 시트가 떠 있는 동안 뒤쪽 화면은 키보드·스크린리더로도 못 들어가게
  const setInert = on => ['#panel', '#tags', '#stats', '#departBtn', '#menuBtn', '#brand', '#world', '#trip'].forEach(q => { $(q).inert = on; });
  // opts: { title, body, foot, cls, onClick(e, el) }
  function openSheet(opts) {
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
  function closeSheet() {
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

  const tierOf = total => WEIGHT_TIERS.find(x => total < x.max);
  const DAYS = '일월화수목금토';
  function fmtDate(iso) {
    const d = new Date(iso), p2 = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]}) · ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  }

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
        ${canInstall() ? row('install', '📲', '앱으로 설치하기', '산에서 전파가 없어도 열 수 있어요') : ''}
        ${row('intro', '🐻', '인트로 다시 보기', '곰돌이가 배낭을 내려놓는 장면')}
      </nav>`,
      onClick: (e, el) => {
        const act = el.dataset.act;
        if (act === 'history') openHistory();
        else if (act === 'templates') openTemplates();
        else if (act === 'share') openShare();
        else if (act === 'install') promptInstall();
        else if (act === 'intro') { closeSheet(); if (!reduceMotion) runIntro(); }
      },
    });
  }
  menuBtn.addEventListener('click', openMenu);

  /* ───────── 추천 배낭 템플릿 ───────── */
  const T = {}; // 자주 쓰는 기본 장비
  SEED.forEach(([name, c, weight]) => { T[c] ||= (n = 1) => ({ name, cat: c, weight, n }); });
  const own = (name, c, weight, n = 1) => ({ name, cat: c, weight, n });
  const TEMPLATES = [
    { emoji: '🌱', title: '첫 백패킹 1박', sub: '봄·가을, 기본만 알차게 챙긴 구성',
      items: [T.shelter(), T.sleep(), T.mat(), T.stove(), T.cook(), T.gas(), T.light(), T.water(4), T.wear(), T.aid(), T.food(), T.etc()] },
    { emoji: '🏝️', title: '여름 섬 1박', sub: '가벼운 침낭에 물은 넉넉히, 체어로 여유롭게',
      items: [T.shelter(), own('여름용 침낭', 'sleep', 600), T.mat(), T.stove(), T.cook(), T.gas(), T.light(), T.water(6), T.food(), T.chair(), T.aid(), own('모기 기피제', 'aid', 100), own('선크림·쿨토시', 'etc', 150)] },
    { emoji: '❄️', title: '겨울 산 2박', sub: '동계 침낭과 보온 의류, 연료를 두 배로',
      items: [T.shelter(), own('동계 구스 침낭', 'sleep', 1600), T.mat(), T.foam(), T.stove(), T.cook(), T.gas(2), T.light(), T.water(6), T.wear(), own('헤비 다운 재킷', 'wear', 800), T.food(2), T.pole(), own('체인 아이젠', 'etc', 400), T.aid()] },
    { emoji: '🪶', title: '초경량 UL 1박', sub: '꼭 필요한 것만, 베이스웨이트 줄이기',
      items: [own('원폴 쉘터', 'shelter', 580), own('다운 퀼트', 'sleep', 550), T.mat(), T.stove(), T.cook(), own('이소가스 110g', 'gas', 210), T.light(), T.water(4), T.wear(), T.food(), T.aid()] },
  ];
  const sumOf = (items, packW) => packW + items.reduce((s, it) => s + it.weight * it.n, 0);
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
  async function openShare() {
    if (!state.packed.length) return toast('먼저 배낭에 장비를 담아주세요');
    const items = packItems(), total = gearSum() + state.packWeight, cons = consSum(), tier = tierOf(total);
    const d = new Date(), url = packUrl(items, state.packWeight), text = `내 백패킹 배낭은 ${kg(total)} (${tier.tag})! 장비 구성을 확인해보세요`;
    let file = null;
    openSheet({
      title: '배낭 공유하기',
      cls: 'sh-share',
      body: '<div class="sc-prev"><div class="sc-load"><svg class="ld-bear" viewBox="0 0 64 64" aria-hidden="true"><use href="#bear-head"/></svg>카드를 그리는 중…</div></div>',
      foot: '<button type="button" class="btn-l soft" data-act="link">링크 보내기</button><button type="button" class="btn-l primary" data-act="image" disabled>이미지 저장</button>',
      onClick: async (e, el) => {
        if (el.dataset.act === 'link') {
          try {
            if (navigator.share && !finePointer()) return await navigator.share({ title: 'PACKING LAB', text, url });
            await navigator.clipboard.writeText(url);
            toast('링크를 복사했어요. 붙여넣어 보내세요');
          } catch (err) {
            if (err.name !== 'AbortError') toast('링크를 복사하지 못했어요. 다시 시도해주세요');
          }
        } else if (file) {
          // 휴대폰은 공유창(사진에 저장·메신저), PC는 파일로 내려받기
          if (!finePointer() && navigator.canShare?.({ files: [file] })) {
            try { await navigator.share({ files: [file] }); } catch (err) { if (err.name !== 'AbortError') toast('이미지를 공유하지 못했어요'); }
          } else {
            const a = document.createElement('a');
            a.href = cardUrl; a.download = file.name; a.click();
            toast('배낭 카드를 저장했어요');
          }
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
  function openShared({ items, packWeight }) {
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
  const canInstall = () => !installed && (installEvt || isIOS);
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
  // 로컬 개발 중에는 캐시가 헷갈리므로 ?sw 를 붙였을 때만 켠다
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('[PACKING LAB] 오프라인 기능을 켜지 못했습니다.', err));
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
          try { localStorage.setItem(TRIPS, JSON.stringify(all)); } catch (err) { /* 무시 */ }
          openHistory();
          toast('기록을 삭제했어요', { label: '되돌리기', fn: () => { const a = loadTrips(); a.splice(Number(el.dataset.i), 0, t); localStorage.setItem(TRIPS, JSON.stringify(a)); if (sheetCur?.cls === 'sh-history') openHistory(); } });
        }
      },
    });
  }

  /* ───────── 출발 전 빠진 장비 체크 ───────── */
  const ESSENTIALS = [
    { cats: ['shelter'], label: '텐트·타프', why: '잘 곳이 있어야 해요' },
    { cats: ['sleep'], label: '침낭', why: '산의 밤은 한여름에도 쌀쌀해요' },
    { cats: ['mat', 'foam'], label: '매트', why: '바닥 냉기와 울퉁불퉁함을 막아줘요' },
    { cats: ['light'], label: '조명', why: '해가 지면 한 치 앞도 안 보여요' },
    { cats: ['water'], label: '물', why: '1박에 최소 2L는 필요해요' },
    { cats: ['food'], label: '식량', why: '행동식과 저녁·아침 거리를 챙기세요' },
    { cats: ['aid'], label: '구급·위생', why: '작은 상처도 산에선 큰일이 돼요' },
  ];
  function packedCats() {
    const m = {};
    for (const id of state.packed) { const g = gearById(id); if (g) m[g.cat] = (m[g.cat] || 0) + g.weight; }
    return m;
  }
  // 빠진 필수 장비 + 짝이 안 맞는 장비(버너↔연료 등)
  function missingItems() {
    const has = packedCats(), out = [];
    for (const e of ESSENTIALS) if (!e.cats.some(c => has[c])) out.push({ ...e, cat: e.cats[0] });
    if (has.stove && !has.gas) out.push({ cat: 'gas', label: '연료', why: '버너는 있는데 연료가 없어요' });
    if (has.gas && !has.stove) out.push({ cat: 'stove', label: '버너', why: '연료는 있는데 버너가 없어요' });
    if (has.stove && !has.cook) out.push({ cat: 'cook', label: '코펠', why: '코펠이 없으면 물을 끓일 수 없어요' });
    if (has.water && has.water < 2000) out.push({ cat: 'water', label: '물 더 챙기기', why: `물이 ${(has.water / 1000).toFixed(1)}L뿐이에요. 2L 이상 추천해요`, more: true });
    return out;
  }
  function openCheck() {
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

  /* ───────── 기타 이벤트 ───────── */
  $('#skip').addEventListener('click', () => (dep ? skipDepart() : skipIntro()));
  $('#brand').addEventListener('click', () => { if (!reduceMotion) runIntro(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { clearSelection(); if (!sheet.hidden) return closeSheet(); if (!trip.hidden) backToPacking(); }
    if (body.classList.contains('intro') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) skipIntro();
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
    stage = createStage($('#stage3d'), TL);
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
