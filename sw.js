// PACKING LAB – 오프라인 지원
// 온라인: 항상 최신 파일을 먼저 받고 사본을 저장 / 오프라인: 저장해 둔 사본으로 실행
const CACHE = 'packing-lab-v9';
const GEAR = ['shelter', 'shelter1', 'shelter2', 'sleep', 'mat', 'foam', 'stove', 'cook', 'gas', 'light', 'water', 'wear', 'chair', 'aid', 'food', 'pole', 'etc'];
const SHELL = ['./', 'style.css', 'app.js', 'scene.js', 'share.js', 'stage3d.js', 'gear3d.js', 'favicon.svg', 'manifest.webmanifest',
  'vendor/three/three.module.min.js', 'vendor/three/addons/geometries/RoundedBoxGeometry.js', 'assets/app/icon-192.png', ...GEAR.map(g => `assets/gear/${g}.webp`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('packing-lab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

const keep = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    // 전파가 약하면 3초만 기다리고 저장본으로
    e.respondWith((async () => {
      const net = fetch(e.request).then(r => keep(e.request, r));
      net.catch(() => { });
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (!hit) return net;
      return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 3000))]);
    })());
  } else if (url.hostname === 'cdn.jsdelivr.net') { // 글꼴: 버전이 고정된 파일이라 저장본 우선
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => keep(e.request, r))));
  }
});
