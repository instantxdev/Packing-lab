// PACKING LAB – 작은 도구들

export const $ = (s, r = document) => r.querySelector(s);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  outQ: t => 1 - (1 - t) * (1 - t),
  inQ: t => t * t,
};
export const f1 = v => v.toFixed(1);
export const kg = g => (g / 1000).toFixed(2) + 'kg';
// 장비 개별 무게: 1kg 미만은 g, 이상은 kg
export const wt = g => (g < 1000 ? `${Math.round(g)}g` : (g / 1000).toFixed(2) + 'kg');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
// 받침 유무에 따라 조사 선택 (은/는, 을/를 …)
export const josa = (word, withB, withoutB) => {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + withoutB;
  return word + ((c - 0xac00) % 28 ? withB : withoutB);
};

export function replayClass(el, cls) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

const DAYS = '일월화수목금토';
export function fmtDate(iso) {
  const d = new Date(iso), p2 = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]}) · ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
