// PACKING LAB – 출발 전날 알림 (앱 전용)
import { alarm, storage, KEYS } from './platform.js';
import { $, fmtDate } from './util.js';
import { sheet } from './dom.js';
import { openSheet, closeSheet, toast } from './ui.js';

const ID = 1, HOUR = 19;
const dayText = d => fmtDate(d).split(' · ')[0];
const ymd = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const local = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const eveBefore = day => new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1, HOUR);

export const canAlarm = alarm.available;
// 예약해 둔 출발일 (알림 시각이 지났으면 없음)
export function alarmDay() {
  const s = storage.get(KEYS.alarm);
  if (!s || !/^\d{4}-\d\d-\d\d$/.test(s)) return null;
  const day = local(s);
  return eveBefore(day) > new Date() ? day : null;
}
export const alarmText = () => { const d = alarmDay(); return d ? `${dayText(d)} 출발 · 전날 저녁 7시에 알려드려요` : '전날 저녁 7시에 짐 확인을 알려드려요'; };

export function openAlarm() {
  const cur = alarmDay(), now = new Date();
  // 오늘 저녁 7시가 지났으면 내일 출발은 전날 알림이 불가능하니 모레부터
  const min = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (now.getHours() < HOUR ? 1 : 2));
  openSheet({
    title: '출발 알림',
    body: `<p class="sh-lead">출발하는 날을 고르면 <b>전날 저녁 7시</b>에 배낭을 확인하라고 알려드려요.</p>
      <input class="al-date" type="date" aria-label="출발하는 날" min="${ymd(min)}" value="${ymd(cur || min)}">`,
    foot: `${cur ? '<button type="button" class="btn-l soft" data-act="off">알림 끄기</button>' : ''}<button type="button" class="btn-l primary${cur ? '' : ' wide'}" data-act="on">알림 받기</button>`,
    onClick: async (e, el) => {
      if (el.dataset.act === 'off') {
        await alarm.cancel([ID]);
        storage.remove(KEYS.alarm);
        closeSheet();
        return toast('출발 알림을 껐어요');
      }
      const v = $('.al-date', sheet).value;
      if (!v) return toast('출발하는 날을 골라주세요');
      const day = local(v), at = eveBefore(day);
      if (at <= new Date()) return toast('전날 저녁이 이미 지났어요. 다른 날을 골라주세요');
      try {
        if (!await alarm.schedule([{ id: ID, at, title: '내일 백패킹 출발이에요! 🎒', body: '배낭을 한 번 더 확인하고, 날씨 예보와 마실 물도 챙겨보세요.' }])) {
          return toast('휴대폰 설정에서 PACKING LAB 알림을 허용해주세요');
        }
        storage.set(KEYS.alarm, v);
        closeSheet();
        toast(`${dayText(at)} 저녁 7시에 알려드릴게요`);
      } catch (err) {
        console.warn('[PACKING LAB] 알림을 예약하지 못했습니다.', err);
        toast('알림을 예약하지 못했어요');
      }
    },
  });
}
