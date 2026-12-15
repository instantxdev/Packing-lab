// PACKING LAB – 메인 스크립트 (ES 모듈)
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
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ───────── 데이터 ───────── */
  const CATS = {
    shelter: { label: '텐트·타프', icon: 'ic-tent' },
    sleep: { label: '침낭', icon: 'ic-bag' },
    mat: { label: '매트', icon: 'ic-mat' },
    stove: { label: '버너', icon: 'ic-stove' },
    cook: { label: '코펠·식기', icon: 'ic-pot' },
    gas: { label: '연료', icon: 'ic-gas' },
    light: { label: '조명', icon: 'ic-lamp' },
    water: { label: '물·정수', icon: 'ic-bottle' },
    wear: { label: '의류', icon: 'ic-jacket' },
    chair: { label: '체어·테이블', icon: 'ic-chair' },
    aid: { label: '구급·위생', icon: 'ic-aid' },
    food: { label: '식량', icon: 'ic-food' },
    pole: { label: '트레킹폴', icon: 'ic-pole' },
    etc: { label: '기타', icon: 'ic-pouch' },
  };
  const cat = g => CATS[g.cat] || CATS.etc;
  // 기본 장비 – 같은 종류 장비들의 평균 무게(g, 5g 단위)
  const SEED = [
    ['솔로 돔 텐트', 'shelter', 1300],
    ['구스다운 침낭', 'sleep', 900],
    ['에어 매트', 'mat', 450],
    ['미니 가스버너', 'stove', 85],
    ['티타늄 코펠', 'cook', 120],
    ['이소가스 230g', 'gas', 370],
    ['헤드랜턴', 'light', 85],
    ['생수 500ml', 'water', 500],
    ['경량 다운 재킷', 'wear', 350],
    ['경량 체어', 'chair', 900],
    ['구급 파우치', 'aid', 150],
    ['1박 행동식', 'food', 600],
    ['트레킹 폴 (2개)', 'pole', 500],
    ['파우치·소품', 'etc', 120],
  ];
  // 지금까지의 기본값 → 저장된 장비가 그대로면 새 기본값으로 교체 (직접 고친 값은 유지)
  const OLD_SEED = {
    g1: [['솔로 돔 텐트'], [1450, 1290]],
    g2: [['구스다운 침낭', '구스다운 침낭 (-6℃)'], [1180, 884]],
    g3: [['에어 매트'], [480, 370]],
    g4: [['미니 가스버너'], [88, 73]],
    g5: [['티타늄 코펠', '티타늄 코펠 750ml'], [165, 103]],
    g6: [['이소가스 230', '이소가스 227g'], [360, 371]],
    g7: [['헤드랜턴'], [75, 88]],
    g8: [['물통 1L', '물통 1L (물 포함)'], [180, 177, 1177]],
    g9: [['경량 다운 재킷'], [320, 369]],
    g10: [['경량 체어'], [890, 893]],
    g13: [['트레킹 폴 (2개)'], [460, 479]],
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
        const ids = new Set(s.gear.map(g => g.id));
        return {
          gear: s.gear,
          packed: (s.packed || []).filter(id => ids.has(id)),
          packWeight: Number.isFinite(s.packWeight) ? s.packWeight : 1100,
        };
      }
    } catch (e) { /* 저장값이 깨졌으면 기본값 */ }
    return { gear: SEED.map(([name, c, weight], i) => ({ id: 'g' + (i + 1), name, cat: c, weight })), packed: [], packWeight: 1100 };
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

  /* ───────── DOM ───────── */
  const body = document.body;
  const world = $('#world'), far = $('#far');
  const pack = $('#pack'), packSvg = $('.pk-svg', pack), peek = $('.pk-peek', pack), fill = $('.pk-fill', pack);
  const shadow = $('#packShadow'), fx = $('#fx'), worldFront = $('#worldFront');
  const introTitle = $('#introTitle');
  const list = $('#gearList'), panel = $('#panel'), tags = $('#tags'), toastEl = $('#toast');
  const departBtn = $('#departBtn');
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
      W, H, mobile, panelW, bpH, bpW,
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
  function frameSvg(svg, y0, y1) {
    const { X0, Wd } = L;
    svg.setAttribute('viewBox', `${f1(X0)} ${f1(y0)} ${f1(Wd)} ${f1(y1 - y0)}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    Object.assign(svg.style, { left: X0 + 'px', top: y0 + 'px', width: Wd + 'px', height: (y1 - y0) + 'px' });
  }

  function pine(x, base, h, w) {
    const tiers = [[0, .5, .3], [.2, .76, .42], [.42, .98, .52]];
    let d = '', s = '';
    for (const [a, b, hw] of tiers) {
      const top = base - h + a * h, bot = base - h + b * h * .94, half = w * hw;
      d += `M${f1(x)} ${f1(top)}L${f1(x + half)} ${f1(bot)}Q${f1(x)} ${f1(bot + half * .2)} ${f1(x - half)} ${f1(bot)}Z`;
      s += `M${f1(x)} ${f1(top)}L${f1(x - half)} ${f1(bot)}Q${f1(x - half * .5)} ${f1(bot + half * .14)} ${f1(x)} ${f1(bot + half * .2)}Z`;
    }
    return { d, s };
  }
  const circ = (cx, cy, r) => `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`;
  function roundTree(x, base, h, r) {
    const R = h * .27;
    let d = circ(x, base - h * .62, R) + circ(x - R * .7, base - h * .46, R * .8) + circ(x + R * .72, base - h * .48, R * .82);
    if (r() > .4) d += circ(x + R * .1, base - h * .8, R * .7);
    return { d, hi: circ(x + R * .35, base - h * .7, R * .55), trunk: `M${f1(x - h * .03)} ${f1(base - h * .35)}h${f1(h * .06)}V${f1(base)}h${f1(-h * .06)}Z` };
  }
  function tuft(x, y, s, r) {
    let d = '';
    const n = 3 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = (r() - .5) * 1.1, len = s * (.55 + r() * .6);
      const bx = x + (i - (n - 1) / 2) * s * .12;
      const tx = bx + Math.sin(a) * len, ty = y - Math.cos(a) * len;
      const cx = bx + Math.sin(a) * len * .25, cy = y - len * .55, w = s * .07;
      d += `M${f1(bx - w)} ${f1(y)}Q${f1(cx)} ${f1(cy)} ${f1(tx)} ${f1(ty)}Q${f1(cx + w * .6)} ${f1(cy)} ${f1(bx + w)} ${f1(y)}Z`;
    }
    return d;
  }

  function buildScene() {
    const { W, H, X0, Wd, Hd, horizonY: hz, groundY, bpH, bpW, dropX } = L;
    const X1 = X0 + Wd;

    // 산 (원경 레이어)
    {
      const r = rng(11), y0 = hz - H * .26, y1 = hz + 6;
      const ridge = (amp, color, k) => {
        const ph = [r() * 6, r() * 6, r() * 6];
        let d = `M${f1(X0)} ${f1(y1)}`;
        for (let x = X0; x <= X1 + 12; x += 12) {
          const u = x / W * k;
          const y = hz - amp * (.5 + .27 * Math.sin(u * 5.1 + ph[0]) + .16 * Math.sin(u * 11.3 + ph[1]) + .08 * Math.abs(Math.sin(u * 23 + ph[2])));
          d += `L${f1(x)} ${f1(y)}`;
        }
        return `<path d="${d}L${f1(X1)} ${f1(y1)}Z" fill="${color}"/>`;
      };
      const m = $('#mountains');
      frameSvg(m, y0, y1);
      m.innerHTML = `<defs><linearGradient id="mHaze" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4ecd2" stop-opacity="0"/><stop offset="1" stop-color="#f4ecd2" stop-opacity=".7"/></linearGradient></defs>`
        + ridge(H * .21, '#b6cfd6', 1) + ridge(H * .12, '#a3c4bb', 1.4)
        + `<rect x="${f1(X0)}" y="${f1(hz - H * .12)}" width="${f1(Wd)}" height="${f1(H * .12 + 6)}" fill="url(#mHaze)"/>`;
    }

    // 먼 숲
    {
      const r = rng(23), y0 = hz - H * .18, y1 = hz + H * .03;
      let back = '', front = ['', '', ''], shade = '';
      for (let x = X0; x < X1; x += H * (.011 + r() * .012)) {
        back += pine(x, hz - H * .004 + r() * H * .004, H * (.05 + r() * .045), H * .03 * (.8 + r() * .4)).d;
      }
      for (let x = X0; x < X1; x += H * (.014 + r() * .016)) {
        const h = H * (.06 + r() * .07), p = pine(x, hz + r() * H * .012, h, h * (.42 + r() * .12));
        front[(r() * 3) | 0] += p.d; shade += p.s;
      }
      const el = $('#forestFar');
      frameSvg(el, y0, y1);
      el.innerHTML = `<path d="${back}" fill="#a9c6b3"/>`
        + `<path d="${front[0]}" fill="#7fa58e"/><path d="${front[1]}" fill="#88ad95"/><path d="${front[2]}" fill="#769c85"/>`
        + `<path d="${shade}" fill="#1c3a28" opacity=".12"/>`;
    }

    // 가까운 숲 (양옆을 감싸는 큰 나무)
    {
      const r = rng(37), y0 = hz - H * .4, y1 = hz + H * .1;
      const trees = [];
      const add = (x, scale) => {
        const h = H * (.16 + r() * .15) * scale, base = hz + H * (.012 + r() * .045) * scale;
        trees.push({ x, h, base, round: r() < .32, tone: r() });
      };
      for (let x = X0; x < W * .2; x += H * (.035 + r() * .03)) add(x + r() * 10, 1);
      for (let x = W * .8; x < X1; x += H * (.035 + r() * .03)) add(x + r() * 10, 1);
      [.28, .55, .64, .71].forEach(k => add(W * k, .5)); // 배낭 뒤로 보이는 작은 나무
      trees.sort((a, b) => a.base - b.base);
      let out = '';
      for (const t of trees) {
        if (t.round) {
          const p = roundTree(t.x, t.base, t.h, r);
          out += `<path d="${p.trunk}" fill="#5a4330"/><path d="${p.d}" fill="${t.tone < .5 ? '#4f8545' : '#5a9150'}"/><path d="${p.hi}" fill="#7bb065" opacity=".55"/>`;
        } else {
          const p = pine(t.x, t.base, t.h, t.h * (.4 + r() * .1));
          out += `<path d="M${f1(t.x - t.h * .025)} ${f1(t.base - t.h * .12)}h${f1(t.h * .05)}V${f1(t.base)}h${f1(-t.h * .05)}Z" fill="#4a3626"/>`
            + `<path d="${p.d}" fill="${['#2f5e43', '#36684a', '#3d7350'][(t.tone * 3) | 0]}"/><path d="${p.s}" fill="#0f2a18" opacity=".22"/>`;
        }
      }
      const el = $('#forestNear');
      frameSvg(el, y0, y1);
      el.innerHTML = out;
    }

    // 초원
    {
      const r = rng(51), y0 = hz - 2, y1 = Hd;
      const n = clamp((W * H) / 1500, 380, 1300) | 0;
      const cols = ['', '', '', ''];
      for (let i = 0; i < n; i++) {
        const y = hz + (y1 - hz) * Math.pow(r(), 1.8), x = X0 + r() * Wd;
        cols[(r() * 4) | 0] += tuft(x, y, 2 + (y - hz) * .06, r);
      }
      // 배낭 주변 잔디는 더 촘촘하게
      for (let i = 0; i < 90; i++) {
        const x = dropX + (r() - .5) * bpW * 4.5, y = groundY + (r() - .35) * bpH * .7;
        cols[(r() * 4) | 0] += tuft(x, y, 2 + (y - hz) * .06, r);
      }
      let patches = '';
      for (let i = 0; i < 70; i++) {
        const y = hz + (y1 - hz) * Math.pow(r(), 1.5), x = X0 + r() * Wd, k = (y - hz) * .9 + 10;
        patches += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(k * (1 + r()))}" ry="${f1(k * .22)}" fill="${r() < .5 ? '#5b9a3d' : '#a2cf72'}" opacity=".28"/>`;
      }
      let flowers = '';
      const fcol = ['#fffdf5', '#fff3a8', '#f7c6d2', '#cbb8f0', '#fffdf5'];
      for (let i = 0; i < 170; i++) {
        const y = hz + H * .03 + (y1 - hz) * Math.pow(r(), 1.4), x = X0 + r() * Wd, rad = .7 + (y - hz) * .011;
        flowers += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rad)}" fill="${fcol[(r() * 5) | 0]}"/>`;
      }
      const el = $('#ground');
      frameSvg(el, y0, y1);
      el.innerHTML = `<defs>
          <linearGradient id="gG" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(hz)}" y2="${f1(y1)}">
            <stop offset="0" stop-color="#c2d898"/><stop offset=".025" stop-color="#a3cb6f"/><stop offset=".12" stop-color="#82b755"/>
            <stop offset=".3" stop-color="#67a245"/><stop offset="1" stop-color="#3f7a2e"/></linearGradient>
          <radialGradient id="gClear"><stop offset="0" stop-color="#c8e39a" stop-opacity=".55"/><stop offset="1" stop-color="#c8e39a" stop-opacity="0"/></radialGradient>
          <linearGradient id="gHaze" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4ecd2" stop-opacity=".6"/><stop offset="1" stop-color="#f4ecd2" stop-opacity="0"/></linearGradient>
        </defs>
        <rect x="${f1(X0)}" y="${f1(y0)}" width="${f1(Wd)}" height="${f1(y1 - y0)}" fill="url(#gG)"/>
        ${patches}
        <ellipse cx="${f1(dropX)}" cy="${f1(groundY)}" rx="${f1(bpW * 2.2)}" ry="${f1(bpH * .3)}" fill="url(#gClear)"/>
        <path d="${cols[0]}" fill="#5c9a3c"/><path d="${cols[1]}" fill="#74b04a"/><path d="${cols[2]}" fill="#4d8a34"/><path d="${cols[3]}" fill="#8cc45c"/>
        ${flowers}
        <rect x="${f1(X0)}" y="${f1(y0)}" width="${f1(Wd)}" height="${f1(H * .05)}" fill="url(#gHaze)"/>`;
    }

    // 앞쪽 풀 (배낭과 곰 발치를 덮음)
    {
      const r = rng(67), y0 = groundY - bpH * .25, y1 = groundY + bpH * .2;
      const g = ['', '', ''];
      for (let i = 0; i < 18; i++) {
        const x = dropX + (r() - .5) * bpW * 1.4, y = groundY + r() * bpH * .035;
        g[i % 3] += tuft(x, y, bpH * (.06 + r() * .06), r);
      }
      for (let i = 0; i < 110; i++) {
        const x = X0 + r() * Wd, y = groundY + (r() - .2) * bpH * .1;
        g[i % 3] += tuft(x, y, bpH * (.05 + r() * .07), r);
      }
      const el = $('#frontGrass');
      frameSvg(el, y0, y1);
      el.innerHTML = `<g class="sway a"><path d="${g[0]}" fill="#4f8d36"/></g><g class="sway b"><path d="${g[1]}" fill="#6aa846"/></g><g class="sway c"><path d="${g[2]}" fill="#83bf57"/></g>`;
    }
  }

  function placeStatic() {
    const { dropX, groundY, bpH, bpW } = L;
    Object.assign(pack.style, { left: dropX - bpW / 2 + 'px', top: groundY - bpH * .985 + 'px', width: bpW + 'px', height: bpH + 'px' });
    Object.assign(shadow.style, { left: dropX - bpW * .78 + 'px', top: groundY - bpH * .05 + 'px', width: bpW * 1.56 + 'px', height: bpH * .1 + 'px' });
    stage?.layout(L);
  }

  function buildMotes() {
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

  function renderList() {
    $('#gearCount').textContent = `${state.gear.length}개`;
    if (!state.gear.length) {
      list.innerHTML = '<li class="empty">아직 등록한 장비가 없어요.<br>‘+ 등록’으로 첫 장비를 추가해보세요.</li>';
      return;
    }
    list.innerHTML = state.gear.map(g => {
      const c = cat(g), n = countOf(g.id);
      return `<li class="gear${n ? ' packed' : ''}${selected === g.id ? ' selected' : ''}" data-id="${esc(g.id)}">
        <span class="g-ico"><svg viewBox="0 0 48 48"><use href="#${c.icon}"/></svg><i class="g-check">${n > 1 ? n : ''}</i></span>
        <span class="g-meta"><span class="g-name">${esc(g.name)}</span><span class="g-sub">${wt(g.weight)} · ${c.label}</span></span>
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
      return `<use href="#${cat(g).icon}" x="${s.x}" y="${s.y}" width="58" height="58" transform="rotate(${s.r} ${s.x + 29} ${s.y + 29})"/>`;
    }).join('');
    const n = Math.min(state.packed.length, 14);
    fill.style.transform = `scale(${1 + n * .009},${1 + n * .006})`;
    pack.classList.toggle('has-items', state.packed.length > 0);
    stage?.setPacked(state.packed.map(id => ({ id, cat: gearById(id)?.cat })), bounce);
    if (bounce) packBounce();
  }

  function renderTags(newId) {
    if (!state.packed.length) {
      tags.innerHTML = `<p class="hint">${finePointer() ? '장비를 끌어다 배낭 위에 넣어보세요' : '아래 장비를 고른 뒤 배낭을 터치해 넣어보세요'}</p>`;
    } else {
      tags.innerHTML = packedGroups().map(({ id, n, g }) =>
        `<span class="tag${id === newId ? ' in' : ''}" data-id="${esc(id)}"><svg viewBox="0 0 48 48"><use href="#${cat(g).icon}"/></svg><span class="t-txt"><span class="t-name">${esc(g.name)}${n > 1 ? ` <b class="qty">×${n}</b>` : ''}</span><small>${wt(g.weight * n)}</small></span><button type="button" aria-label="${esc(g.name)} 하나 빼기" title="하나 빼기">−</button></span>`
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
    n.innerHTML = `<svg viewBox="0 0 48 48"><use href="#${cat(g).icon}"/></svg>`;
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
    gh.innerHTML = `<span class="g-ico"><svg viewBox="0 0 48 48"><use href="#${cat(g).icon}"/></svg></span>${esc(g.name)} · ${wt(g.weight)}`;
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

  departBtn.addEventListener('click', runDepart);
  $('#tipNext').addEventListener('click', nextTip);
  $('#tripAgain').addEventListener('click', () => backToPacking(false));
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

  /* ───────── 기타 이벤트 ───────── */
  $('#skip').addEventListener('click', () => (dep ? skipDepart() : skipIntro()));
  $('#brand').addEventListener('click', () => { if (!reduceMotion) runIntro(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { clearSelection(); if (!trip.hidden) backToPacking(); }
    if (body.classList.contains('intro') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) skipIntro();
  });

  let resizeT = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      computeLayout();
      buildScene();
      placeStatic();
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
  if (reduceMotion) {
    shadow.classList.add('on');
    applyCam(finalCamera(), 0);
    finishIntro();
  } else {
    runIntro();
  }
