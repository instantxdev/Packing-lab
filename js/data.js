// PACKING LAB – 장비 분류, 기본 장비, 무게 단계, 추천 구성, 안내 문구
import { artOf } from './share.js';

export const CATS = {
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
export const cat = g => CATS[g.cat] || CATS.etc;
// x: 장비 객체 또는 분류 이름
export const gearImg = x => `assets/gear/${typeof x === 'string' ? x : CATS[x.cat] ? artOf(x) : 'etc'}.webp`;
// 장비 그림 (tools/render-icons.py 로 gear3d.js 모델을 구운 이미지)
export const icon = (c, cls = '') => `<img class="gi ${cls}" src="${gearImg(c)}" alt="" width="48" height="48" draggable="false">`;
// 기본 장비 – 많이 쓰는 실제 제품의 무게(g, 5g 단위)
export const SEED = [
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
export const OLD_SEED = {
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

// 소모품(물·식량·연료)은 베이스웨이트에서 뺀다 — 백패커들이 배낭을 비교하는 표준 기준
export const CONS_CATS = new Set(['water', 'food', 'gas']);

export const baseOf = (items, packW) => packW + items.reduce((s, it) => s + (CONS_CATS.has(it.cat) ? 0 : it.weight * (it.n || 1)), 0);

// 기준: 총무게(배낭 포함). 체중 대비 20% 권장(REI), 베이스웨이트 UL 4.5kg·경량 9kg 구분 등을 참고
export const WEIGHT_TIERS = [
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

export const tierOf = total => WEIGHT_TIERS.find(x => total < x.max);

// 출발 전 꼭 알아둘 백패킹 안전 수칙 (랜덤으로 하나씩)
export const SAFETY_TIPS = [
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

// 무게 단계별 곰 대사
export const DEPART_LINES = ['가뿐하다! 다녀올게요~', '룰루~ 다녀올게요!', '좋아, 출발해볼까!', '으쌰… 조금 무겁네', '끄응… 다녀…올게요', '허억… 이거 맞아요…?'];

const T = {}; // 자주 쓰는 기본 장비
SEED.forEach(([name, c, weight]) => { T[c] ||= (n = 1) => ({ name, cat: c, weight, n }); });
const own = (name, c, weight, n = 1) => ({ name, cat: c, weight, n });
export const TEMPLATES = [
  { emoji: '🌱', title: '첫 백패킹 1박', sub: '봄·가을, 기본만 알차게 챙긴 구성',
    items: [T.shelter(), T.sleep(), T.mat(), T.stove(), T.cook(), T.gas(), T.light(), T.water(4), T.wear(), T.aid(), T.food(), T.etc()] },
  { emoji: '🏝️', title: '여름 섬 1박', sub: '가벼운 침낭에 물은 넉넉히, 체어로 여유롭게',
    items: [T.shelter(), own('여름용 침낭', 'sleep', 600), T.mat(), T.stove(), T.cook(), T.gas(), T.light(), T.water(6), T.food(), T.chair(), T.aid(), own('모기 기피제', 'aid', 100), own('선크림·쿨토시', 'etc', 150)] },
  { emoji: '❄️', title: '겨울 산 2박', sub: '동계 침낭과 보온 의류, 연료를 두 배로',
    items: [T.shelter(), own('동계 구스 침낭', 'sleep', 1600), T.mat(), T.foam(), T.stove(), T.cook(), T.gas(2), T.light(), T.water(6), T.wear(), own('헤비 다운 재킷', 'wear', 800), T.food(2), T.pole(), own('체인 아이젠', 'etc', 400), T.aid()] },
  { emoji: '🪶', title: '초경량 UL 1박', sub: '꼭 필요한 것만, 베이스웨이트 줄이기',
    items: [own('원폴 쉘터', 'shelter', 580), own('다운 퀼트', 'sleep', 550), T.mat(), T.stove(), T.cook(), own('이소가스 110g', 'gas', 210), T.light(), T.water(4), T.wear(), T.food(), T.aid()] },
];
export const sumOf = (items, packW) => packW + items.reduce((s, it) => s + it.weight * it.n, 0);

export const ESSENTIALS = [
  { cats: ['shelter'], label: '텐트·타프', why: '잘 곳이 있어야 해요' },
  { cats: ['sleep'], label: '침낭', why: '산의 밤은 한여름에도 쌀쌀해요' },
  { cats: ['mat', 'foam'], label: '매트', why: '바닥 냉기와 울퉁불퉁함을 막아줘요' },
  { cats: ['light'], label: '조명', why: '해가 지면 한 치 앞도 안 보여요' },
  { cats: ['water'], label: '물', why: '1박에 최소 2L는 필요해요' },
  { cats: ['food'], label: '식량', why: '행동식과 저녁·아침 거리를 챙기세요' },
  { cats: ['aid'], label: '구급·위생', why: '작은 상처도 산에선 큰일이 돼요' },
];
