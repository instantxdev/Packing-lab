// PACKING LAB – 공유: 링크 인코딩/해석, 배낭 카드 이미지
import { paintMountains, paintForestFar, paintForestNear, paintGround } from './scene.js';

// 장비 그림 이름. 텐트는 이름으로 모양을 구분 (shelter 더블월 돔 / shelter1 싱글월 돔 / shelter2 스틱으로 세우는 쉘터)
export const artOf = it => (it.cat !== 'shelter' ? it.cat : /원폴|쉘터|타프/.test(it.name) ? 'shelter2' : /싱글\s*월/.test(it.name) ? 'shelter1' : 'shelter');

/* ───────── 링크 (#pack=... ───────── 
   목록은 주소의 # 뒤에만 담기므로 서버로 전송되지 않는다 */
const b64 = {
  enc: s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))),
};
// 앱 안의 주소는 남이 열 수 없으므로 항상 공개된 웹 주소로 만든다
const SITE = document.querySelector('link[rel="canonical"]').href;
export function packUrl(items, packWeight) {
  const data = { w: packWeight, i: items.map(it => [it.name, it.cat, it.weight, it.n]) };
  return SITE + '#pack=' + b64.enc(JSON.stringify(data));
}
// 남이 만든 링크이므로 모든 값을 검사하고, 이상하면 null
export function readPackHash(cats) {
  const m = /^#pack=([\w-]{1,12000})$/.exec(location.hash);
  if (!m) return null;
  try {
    const d = JSON.parse(b64.dec(m[1]));
    const items = d.i.slice(0, 60).map(([name, cat, weight, n]) => ({
      name: String(name).trim().slice(0, 24), cat: Object.hasOwn(cats, cat) ? cat : 'etc',
      weight: Math.round(Number(weight)), n: Math.round(Number(n)),
    })).filter(it => it.name && it.weight >= 1 && it.weight <= 20000 && it.n >= 1 && it.n <= 30);
    const w = Number(d.w);
    return items.length ? { items, packWeight: w >= 0 && w <= 10000 ? Math.round(w) : 0 } : null;
  } catch (e) { return null; }
}

/* ───────── 배낭 카드 이미지 (1080×1350) ───────── */
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const FONT = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

export async function packCard({ items, total, base, cons, tier, date, packShot }) {
  const W = 1080, H = 1350, SC = 640; // SC: 위쪽 풍경 높이
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  await Promise.all([700, 800, 900].map(w => document.fonts.load(`${w} 40px ${FONT}`, '배낭 kg 0123').catch(() => { })));
  const text = (s, x, y, size, weight, color, align = 'left') => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); return c.measureText(s).width; };
  const fit = (s, max) => { if (c.measureText(s).width <= max) return s; while (s && c.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };

  // 풍경
  const sky = c.createLinearGradient(0, 0, 0, SC * .7);
  [[0, '#62afd9'], [.5, '#a9d8e8'], [1, '#f3efd2']].forEach(([o, v]) => sky.addColorStop(o, v));
  c.fillStyle = sky; c.fillRect(0, 0, W, SC);
  const sun = c.createRadialGradient(900, 120, 0, 900, 120, 260);
  [[0, '#fffef6'], [.17, 'rgba(255,249,220,.95)'], [.3, 'rgba(255,240,190,.4)'], [1, 'rgba(255,236,180,0)']].forEach(([o, v]) => sun.addColorStop(o, v));
  c.fillStyle = sun; c.fillRect(600, 0, 480, 420);
  const L = { W, H: 760, X0: 0, Wd: W, Hd: 780, horizonY: 400, groundY: 590, dropX: W / 2, bpH: 330, bpW: 239, mobile: false };
  for (const paint of [paintMountains, paintForestFar, paintGround, paintForestNear]) {
    const el = document.createElement('canvas');
    paint(el, L, 1);
    c.drawImage(el, parseFloat(el.style.left), parseFloat(el.style.top), parseFloat(el.style.width), parseFloat(el.style.height));
  }
  text('PACKING LAB', 60, 96, 40, 900, '#1d3a2a');
  text(date, 60, 136, 25, 700, 'rgba(29,58,42,.75)');
  if (packShot) c.drawImage(packShot, W / 2 - 235, 122, 470, 470);

  // 무게 카드
  const card = (x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  c.save(); c.shadowColor = 'rgba(20,40,25,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
  card(0, SC - 36, W, H, 56, '#fffdf4'); c.restore();
  c.font = `800 28px ${FONT}`;
  const tw = c.measureText(tier.tag).width;
  card(60, 652, tw + 44, 48, 24, tier.tone); text(tier.tag, 82, 686, 28, 800, '#fff');
  text(tier.title, 60 + tw + 62, 686, 30, 700, '#3b5546');
  const nw = text((total / 1000).toFixed(2), 56, 826, 136, 900, '#183024');
  text('kg', 66 + nw, 826, 54, 800, tier.tone);
  text('베이스웨이트', 1020, 762, 26, 700, 'rgba(29,51,38,.55)', 'right');
  text(`${(base / 1000).toFixed(2)}kg`, 1020, 802, 38, 900, '#24412f', 'right');
  text(`소모품 ${(cons / 1000).toFixed(2)}kg`, 1020, 836, 24, 700, 'rgba(29,51,38,.55)', 'right');

  // 장비 목록 (두 줄 × 최대 8행)
  const show = items.length > 10 ? items.slice(0, 9) : items, rest = items.length - show.length;
  const icons = await Promise.all(show.map(it => img(`assets/gear/${artOf(it)}.webp`)));
  const cw = 470, rh = 82, y0 = 868;
  show.forEach((it, i) => {
    const x = 60 + (i % 2) * (cw + 20), y = y0 + (i >> 1) * rh;
    card(x, y, cw, 70, 20, '#f4efdd');
    if (icons[i]) c.drawImage(icons[i], x + 10, y + 6, 58, 58);
    const right = (it.n > 1 ? `×${it.n}  ` : '') + (it.weight * it.n < 1000 ? `${it.weight * it.n}g` : `${(it.weight * it.n / 1000).toFixed(2)}kg`);
    const rw = text(right, x + cw - 18, y + 44, 24, 700, 'rgba(29,51,38,.6)', 'right');
    c.font = `800 27px ${FONT}`;
    text(fit(it.name, cw - 110 - rw), x + 80, y + 45, 27, 800, '#1d3326');
  });
  if (rest > 0) { const x = 60 + cw + 20, y = y0 + 4 * rh; card(x, y, cw, 70, 20, '#f4efdd'); text(`외 ${rest}종 더`, x + cw / 2, y + 45, 27, 800, 'rgba(29,51,38,.6)', 'center'); }
  text('필요한 장비와 무게를 미리 체크해보세요!', W / 2, 1316, 25, 700, 'rgba(29,51,38,.5)', 'center');
  // toBlob 은 기기가 한가할 때만 처리돼서, 3D가 계속 그려지는 동안에는 몇 초씩 밀린다 → 바로 변환
  const bin = atob(cv.toDataURL('image/png').split(',')[1]);
  return new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: 'image/png' });
}
