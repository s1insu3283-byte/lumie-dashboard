import { CostItem } from './types';

export interface Preset {
  id: string;
  name: string;
  orderQty: number;
  items: CostItem[];
}

export const PRESETS: Preset[] = [
  {
    id: 'tshirt',
    name: '20수 싱글 오버핏 반팔 티셔츠',
    orderQty: 200,
    items: [
      { id: '1', name: '20수 코마사 싱글 원단', category: 'fabric', unit: '야드(yd)', price: 4800, qty: 1.3, lossPercent: 5, notes: '원단 로스 5% 반영' },
      { id: '2', name: '1x1 후라이스 넥 시보리', category: 'rib', unit: '야드(yd)', price: 5500, qty: 0.15, lossPercent: 3, notes: '목 늘어남 방지' },
      { id: '3', name: '봉제 공임 (재단+삼봉+오바로크)', category: 'labor', unit: '건', price: 3800, qty: 1, lossPercent: 0, notes: '국내 공장 기준' },
      { id: '4', name: '앞가슴 1도 실크스크린 나염', category: 'processing', unit: '건', price: 1200, qty: 1, lossPercent: 0, notes: '도료 및 인쇄비' },
      { id: '5', name: '메인 직조 라벨 + 케어라벨', category: 'submaterial', unit: '세트', price: 350, qty: 1, lossPercent: 0, notes: '넥라인 부착' },
      { id: '6', name: '개별 OPP 폴리백 + 바코드 스티커', category: 'packaging', unit: '개', price: 250, qty: 1, lossPercent: 0, notes: '개별 포장' },
    ],
  },
  {
    id: 'hoodie',
    name: '헤비웨이트 쭈리 후드 집업',
    orderQty: 100,
    items: [
      { id: '1', name: '프렌치 테리 헤비 쭈리 (850g)', category: 'fabric', unit: '야드(yd)', price: 9200, qty: 2.2, lossPercent: 7, notes: '원단 로스 7%' },
      { id: '2', name: '2x2 헤비 립 시보리 (소매/밑단)', category: 'rib', unit: '야드(yd)', price: 7800, qty: 0.35, lossPercent: 5, notes: '텐션 유지' },
      { id: '3', name: '후드 안감 싱글 원단', category: 'fabric', unit: '야드(yd)', price: 4200, qty: 0.5, lossPercent: 5, notes: '배색 안감' },
      { id: '4', name: 'YKK 5호 니켈 2웨이 지퍼', category: 'submaterial', unit: '개', price: 2800, qty: 1, lossPercent: 0, notes: '양방향 오픈' },
      { id: '5', name: '후드 스트링 끈 + 메탈 팁/아일렛', category: 'submaterial', unit: '세트', price: 900, qty: 1, lossPercent: 0, notes: '부자재 세트' },
      { id: '6', name: '봉제 공임 (재단+봉제+완성)', category: 'labor', unit: '건', price: 9500, qty: 1, lossPercent: 0, notes: '집업 난이도 공임' },
      { id: '7', name: '브랜드 라벨 & 행택 세트', category: 'submaterial', unit: '세트', price: 600, qty: 1, lossPercent: 0, notes: '종이택 포함' },
      { id: '8', name: '두꺼운 지퍼백 + 옷걸이/박스', category: 'packaging', unit: '세트', price: 850, qty: 1, lossPercent: 0, notes: '출고 포장재' },
    ],
  },
  {
    id: 'sweatshirt',
    name: '3단 쭈리 맨투맨 스웨트셔츠',
    orderQty: 150,
    items: [
      { id: '1', name: '3단 쭈리 원단 (650g)', category: 'fabric', unit: '야드(yd)', price: 7500, qty: 1.8, lossPercent: 5, notes: '덤블 텐타 가공' },
      { id: '2', name: '2x1 시보리 (넥, 소매, 밑단)', category: 'rib', unit: '야드(yd)', price: 6500, qty: 0.3, lossPercent: 3, notes: '스판사 혼용' },
      { id: '3', name: '봉제 공임 (갈라삼봉 포함)', category: 'labor', unit: '건', price: 6000, qty: 1, lossPercent: 0, notes: '고급 스티치 공임' },
      { id: '4', name: '가슴 컴퓨터 자수 와펜', category: 'processing', unit: '개', price: 1800, qty: 1, lossPercent: 0, notes: '고밀도 자수' },
      { id: '5', name: '라벨 (메인+케어+사이즈)', category: 'submaterial', unit: '세트', price: 400, qty: 1, lossPercent: 0, notes: '3종 라벨' },
      { id: '6', name: 'OPP 폴리백 + 겉박스 분담금', category: 'packaging', unit: '개', price: 350, qty: 1, lossPercent: 0, notes: '개별 포장' },
    ],
  },
  {
    id: 'slacks',
    name: '테이퍼드 밴딩 슬랙스 팬츠',
    orderQty: 120,
    items: [
      { id: '1', name: 'TR 2way 스판 수트 원단', category: 'fabric', unit: '야드(yd)', price: 6800, qty: 1.6, lossPercent: 6, notes: '신축성 원단' },
      { id: '2', name: '주머니 T/C 안감', category: 'fabric', unit: '야드(yd)', price: 2500, qty: 0.3, lossPercent: 3, notes: '포켓 주머니감' },
      { id: '3', name: '허리 이밴드 (35mm)', category: 'submaterial', unit: 'm', price: 600, qty: 0.8, lossPercent: 0, notes: '고탄력 밴드' },
      { id: '4', name: 'YKK 3호 바지 지퍼', category: 'submaterial', unit: '개', price: 650, qty: 1, lossPercent: 0, notes: '바지용 지퍼' },
      { id: '5', name: '마이깡(걸고리) 및 혼단추', category: 'submaterial', unit: '세트', price: 500, qty: 1, lossPercent: 0, notes: '허리 버클' },
      { id: '6', name: '실크 심지 (허리단, 지퍼단)', category: 'submaterial', unit: '야드(yd)', price: 1200, qty: 0.25, lossPercent: 0, notes: '형태 보강용' },
      { id: '7', name: '봉제 공임 (재단+바지봉제+시야게)', category: 'labor', unit: '건', price: 8000, qty: 1, lossPercent: 0, notes: '바지 전문 공임' },
      { id: '8', name: '바지 옷걸이 + 롱 폴리백', category: 'packaging', unit: '세트', price: 700, qty: 1, lossPercent: 0, notes: '구김 방지 포장' },
    ],
  },
  {
    id: 'custom',
    name: '새로운 의류 품목 (직접 입력)',
    orderQty: 100,
    items: [
      { id: '1', name: '메인 원단', category: 'fabric', unit: '야드(yd)', price: 0, qty: 1.5, lossPercent: 5, notes: '' },
      { id: '2', name: '봉제 공임', category: 'labor', unit: '건', price: 0, qty: 1, lossPercent: 0, notes: '' },
      { id: '3', name: '부자재 세트', category: 'submaterial', unit: '세트', price: 0, qty: 1, lossPercent: 0, notes: '' },
    ],
  },
];
