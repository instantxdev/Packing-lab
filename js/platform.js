// PACKING LAB – 웹과 앱(Capacitor)의 차이는 모두 여기에. 다른 파일은 어디서 실행 중인지 몰라도 된다.
const cap = globalThis.Capacitor;
export const isApp = !!cap?.isNativePlatform?.();
const native = cap?.Plugins ?? {};
const quiet = p => Promise.resolve(p).catch(err => console.warn('[PACKING LAB]', err));

/* ───────── 저장 ─────────
   웹: localStorage / 앱: 기기 정리에 지워지지 않는 앱 전용 저장소.
   앱 저장소는 비동기라서 시작할 때 한 번에 읽어 두고, 쓸 때는 메모리와 저장소에 함께 쓴다 */
export const KEYS = { pack: 'packing-lab:v1', trips: 'packing-lab:trips', alarm: 'packing-lab:alarm' };
const mem = {}, unread = new Set();
if (isApp) {
  await Promise.all(Object.values(KEYS).map(async key => {
    try { mem[key] = (await native.Preferences.get({ key })).value; }
    catch (err) { unread.add(key); console.warn('[PACKING LAB] 저장된 내용을 읽지 못했습니다.', key, err); }
  }));
}
export const storage = {
  get: key => (isApp ? mem[key] ?? null : localStorage.getItem(key)),
  set(key, value) {
    if (!isApp) return localStorage.setItem(key, value);
    mem[key] = value;
    if (!unread.has(key)) quiet(native.Preferences.set({ key, value })); // 못 읽은 값은 덮어쓰지 않는다
  },
  remove(key) {
    if (!isApp) return localStorage.removeItem(key);
    mem[key] = null;
    quiet(native.Preferences.remove({ key }));
  },
};

/* ───────── 공유 ─────────
   결과: 'shared' 공유창을 열었음 / 'copied' 링크 복사 / 'saved' 파일로 저장 / 'cancel' 사용자가 닫음 */
const touch = () => !matchMedia('(hover: hover) and (pointer: fine)').matches;
const canceled = err => err?.name === 'AbortError' || /cancel/i.test(err?.message || '');
const attempt = async fn => { try { await fn(); return 'shared'; } catch (err) { if (canceled(err)) return 'cancel'; throw err; } };

export async function shareLink({ title, text, url }) {
  if (isApp) return attempt(() => native.Share.share({ title, text, url }));
  if (navigator.share && touch()) return attempt(() => navigator.share({ title, text, url }));
  await navigator.clipboard.writeText(url);
  return 'copied';
}
const base64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
export async function shareFile(file) {
  if (isApp) {
    const { uri } = await native.Filesystem.writeFile({ path: file.name, data: await base64(file), directory: 'CACHE' });
    return attempt(() => native.Share.share({ files: [uri] }));
  }
  if (touch() && navigator.canShare?.({ files: [file] })) return attempt(() => navigator.share({ files: [file] }));
  const a = document.createElement('a'), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'saved';
}

/* ───────── 진동 (앱 전용) ───────── */
export const buzz = (style = 'LIGHT') => { if (isApp) quiet(native.Haptics.impact({ style })); };

/* ───────── 뒤로 가기 버튼 (안드로이드 앱) ───────── */
// handler: 닫을 화면이 있어 처리했으면 true, 없으면 앱을 내린다
export function onBack(handler) {
  if (isApp) native.App.addListener('backButton', () => { if (!handler()) quiet(native.App.minimizeApp()); });
}

/* ───────── 예약 알림 (앱 전용) ───────── */
export const alarm = {
  available: isApp && !!native.LocalNotifications,
  // list: [{ id, title, body, at: Date }] — 알림을 허용하지 않으면 false
  async schedule(list) {
    const { display } = await native.LocalNotifications.requestPermissions();
    if (display !== 'granted') return false;
    await native.LocalNotifications.schedule({ notifications: list.map(({ id, title, body, at }) => ({ id, title, body, isExactNotification: false, schedule: { at: at.toISOString(), allowWhileIdle: true } })) });
    return true;
  },
  cancel: ids => quiet(native.LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) })),
};

/* ───────── 오프라인 지원 (웹 전용) ───────── */
// 로컬 개발 중에는 캐시가 헷갈리므로 ?sw 를 붙였을 때만 켠다
export function registerOffline() {
  if (isApp || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && !new URLSearchParams(location.search).has('sw')) return;
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('[PACKING LAB] 오프라인 기능을 켜지 못했습니다.', err));
}
