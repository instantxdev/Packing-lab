// PACKING LAB – 저장되는 상태: 내 장비, 배낭 속 장비, 출발 기록
import { KEYS, storage } from './platform.js';
import { SEED, OLD_SEED, CONS_CATS } from './data.js';

const seedGear = i => ({ id: 'g' + (i + 1), name: SEED[i][0], cat: SEED[i][1], weight: SEED[i][2] });
export function load() {
  try {
    const s = JSON.parse(storage.get(KEYS.pack));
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
export const state = load();
export const save = () => { try { storage.set(KEYS.pack, JSON.stringify(state)); } catch (e) { /* 저장 불가 무시 */ } };
save(); // 예전 기본 무게를 고친 결과도 저장
export const gearById = id => state.gear.find(g => g.id === id);
export const isPacked = id => state.packed.includes(id);
export const countOf = id => state.packed.reduce((n, x) => n + (x === id), 0);
// 배낭 속 장비를 종류별로 (처음 넣은 순서)
export const packedGroups = () => {
  const m = new Map();
  for (const id of state.packed) m.set(id, (m.get(id) || 0) + 1);
  return [...m].map(([id, n]) => ({ id, n, g: gearById(id) })).filter(x => x.g);
};
export const gearSum = () => state.packed.reduce((s, id) => s + (gearById(id)?.weight || 0), 0);

export const consSum = () => state.packed.reduce((s, id) => { const g = gearById(id); return s + (g && CONS_CATS.has(g.cat) ? g.weight : 0); }, 0);

export const loadTrips = () => { try { return JSON.parse(storage.get(KEYS.trips)) || []; } catch (e) { return []; } };
export const writeTrips = trips => { try { storage.set(KEYS.trips, JSON.stringify(trips)); } catch (e) { /* 저장 불가 무시 */ } };
export function saveTrip(total, tier) {
  const trips = loadTrips();
  trips.push({
    at: new Date().toISOString(), total, packWeight: state.packWeight, tier: tier.tag,
    items: packedGroups().map(({ id, n, g }) => ({ id, name: g.name, cat: g.cat, weight: g.weight, n })),
  });
  writeTrips(trips.slice(-30));
  return trips.length;
}
