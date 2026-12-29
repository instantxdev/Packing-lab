// PACKING LAB – 백업 파일 내보내기 / 불러오기 (웹에서 만든 파일을 앱에서 열 수 있어 이사용으로도 쓴다)
import { shareFile, isApp } from './platform.js';
import { kg, esc, fmtDate } from './util.js';
import { CATS } from './data.js';
import { state, save, loadTrips, writeTrips } from './store.js';
import { openSheet, closeSheet, toast } from './ui.js';
import { resetFilter, renderAll, renderPack } from './packing.js';

const pick = (v, max) => String(v ?? '').trim().slice(0, max);
const int = (v, lo, hi) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : null; };
const catOf = c => (Object.hasOwn(CATS, c) ? c : 'etc');
const okId = id => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);

// 밖에서 온 파일이므로 값을 모두 검사하고, 우리 백업이 아니면 null
export function parseBackup(text) {
  try {
    const d = JSON.parse(text);
    if (d.app !== 'packing-lab' || !Array.isArray(d.gear)) return null;
    const seen = new Set(), gear = [];
    for (const g of d.gear.slice(0, 500)) {
      const name = pick(g?.name, 24), weight = int(g?.weight, 1, 20000);
      if (!okId(g?.id) || seen.has(g.id) || !name || !weight) continue;
      seen.add(g.id);
      gear.push({ id: g.id, name, cat: catOf(g.cat), weight });
    }
    const trips = (Array.isArray(d.trips) ? d.trips : []).slice(-30).flatMap(t => {
      const items = (Array.isArray(t?.items) ? t.items : []).slice(0, 60).map(it => ({
        ...(okId(it?.id) && { id: it.id }), name: pick(it?.name, 24), cat: catOf(it?.cat), weight: int(it?.weight, 1, 20000), n: int(it?.n, 1, 99) ?? 1,
      })).filter(it => it.name && it.weight);
      const at = new Date(t?.at), total = int(t?.total, 0, 1e7);
      return items.length && !isNaN(at) && total != null ? [{ at: at.toISOString(), total, packWeight: int(t.packWeight, 0, 10000) ?? 0, tier: pick(t.tier, 10), items }] : [];
    });
    if (!gear.length && !trips.length) return null;
    return { gear, packed: (Array.isArray(d.packed) ? d.packed : []).filter(id => seen.has(id)).slice(0, 300), packWeight: int(d.packWeight, 0, 10000) ?? 1100, trips };
  } catch (e) { return null; }
}

async function exportBackup() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('');
  const data = { app: 'packing-lab', v: 1, at: d.toISOString(), gear: state.gear, packed: state.packed, packWeight: state.packWeight, trips: loadTrips() };
  try {
    if (await shareFile(new File([JSON.stringify(data, null, 1)], `packing-lab-backup-${day}.json`, { type: 'application/json' })) === 'saved') toast('백업 파일을 저장했어요');
  } catch (err) { toast('백업 파일을 만들지 못했어요'); }
}

function replaceAll(d) {
  const put = x => {
    Object.assign(state, { gear: x.gear, packed: x.packed, packWeight: x.packWeight });
    save(); writeTrips(x.trips);
    resetFilter(); renderAll(); renderPack(true);
  };
  const prev = { gear: state.gear, packed: state.packed, packWeight: state.packWeight, trips: loadTrips() };
  put(d);
  closeSheet();
  toast('백업을 불러왔어요', { label: '되돌리기', fn: () => put(prev) });
}

function confirmImport(d) {
  const sum = d.packWeight + d.packed.reduce((s, id) => s + d.gear.find(g => g.id === id).weight, 0), last = d.trips[d.trips.length - 1];
  openSheet({
    title: '이 백업을 불러올까요?',
    body: `<p class="sh-lead">지금 이 기기에 있는 장비와 기록이 아래 내용으로 바뀌어요.</p>
      <ul class="bk-sum"><li>내 장비 <b>${d.gear.length}개</b></li><li>배낭 <b>${kg(sum)}</b> · ${d.packed.length}개 담김</li><li>출발 기록 <b>${d.trips.length}번</b>${last ? ` · 최근 ${esc(fmtDate(last.at).split(' · ')[0])}` : ''}</li></ul>`,
    foot: '<button type="button" class="btn-l soft" data-act="close">그만두기</button><button type="button" class="btn-l primary" data-act="use">불러오기</button>',
    onClick: (e, el) => (el.dataset.act === 'use' ? replaceAll(d) : closeSheet()),
  });
}

function importBackup() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    const d = f.size < 2e6 ? parseBackup(await f.text().catch(() => '')) : null;
    if (d) confirmImport(d); else toast('PACKING LAB 백업 파일이 아니에요');
  };
  inp.click();
}

export function openBackup() {
  openSheet({
    title: '백업·불러오기',
    body: `<p class="sh-lead">내 장비, 지금 배낭, 출발 기록을 파일 하나로 보관해요. ${isApp ? '웹에서 쓰던 목록도 백업 파일로 가져올 수 있어요.' : '휴대폰을 바꾸거나 앱으로 옮길 때 쓰세요.'}</p>`,
    foot: '<button type="button" class="btn-l soft" data-act="in">파일 불러오기</button><button type="button" class="btn-l primary" data-act="out">백업 파일 만들기</button>',
    onClick: (e, el) => (el.dataset.act === 'out' ? exportBackup() : importBackup()),
  });
}
