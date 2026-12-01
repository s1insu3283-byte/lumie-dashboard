export type GarmentCategoryType = 'vest' | 'tshirt' | 'pants' | 'jumper' | 'other';

export interface GarmentTypeMeta {
  type: GarmentCategoryType;
  label: string;
  badgeBg: string;
  badgeText: string;
}

/**
 * 의류 이름에서 종류(조끼, 티, 바지, 잠바)를 감지합니다.
 */
export function detectGarmentType(name: string): GarmentCategoryType {
  if (!name) return 'other';
  const clean = name.toLowerCase().replace(/\s+/g, '');

  // 1. 조끼 (조끼, 베스트)
  if (clean.includes('조끼') || clean.includes('베스트') || clean.includes('패딩조끼') || clean.includes('니트조끼')) {
    return 'vest';
  }

  // 2. 잠바 (잠바, 점퍼, 자켓, 재킷, 패딩, 코트, 아우터, 집업, 바람막이, 가디건)
  if (
    clean.includes('잠바') ||
    clean.includes('점퍼') ||
    clean.includes('자켓') ||
    clean.includes('재킷') ||
    clean.includes('패딩') ||
    clean.includes('코트') ||
    clean.includes('아우터') ||
    clean.includes('집업') ||
    clean.includes('바람막이') ||
    clean.includes('가디건')
  ) {
    return 'jumper';
  }

  // 3. 바지 (바지, 팬츠, 슬랙스, 청바지, 데님, 반바지, 쇼츠, 트레이닝, 레깅스)
  if (
    clean.includes('바지') ||
    clean.includes('팬츠') ||
    clean.includes('슬랙스') ||
    clean.includes('청바지') ||
    clean.includes('데님') ||
    clean.includes('반바지') ||
    clean.includes('트레이닝') ||
    clean.includes('레깅스') ||
    clean.includes('쇼츠')
  ) {
    return 'pants';
  }

  // 4. 티 (티, 티셔츠, 셔츠, 맨투맨, 반팔, 긴팔, 나시, 후드, 탑, 블라우스)
  if (
    clean.includes('티') ||
    clean.includes('티셔츠') ||
    clean.includes('셔츠') ||
    clean.includes('맨투맨') ||
    clean.includes('반팔') ||
    clean.includes('긴팔') ||
    clean.includes('나시') ||
    clean.includes('후드') ||
    clean.includes('탑') ||
    clean.includes('블라우스')
  ) {
    return 'tshirt';
  }

  return 'other';
}

export function getGarmentMeta(name: string): GarmentTypeMeta {
  const type = detectGarmentType(name);
  switch (type) {
    case 'vest':
      return { type, label: '조끼', badgeBg: 'bg-amber-50 text-amber-700 border-amber-200', badgeText: '조끼' };
    case 'jumper':
      return { type, label: '잠바', badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200', badgeText: '잠바' };
    case 'pants':
      return { type, label: '바지', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200', badgeText: '바지' };
    case 'tshirt':
      return { type, label: '티', badgeBg: 'bg-blue-50 text-blue-700 border-blue-200', badgeText: '티' };
    default:
      return { type, label: '의류', badgeBg: 'bg-slate-50 text-slate-700 border-slate-200', badgeText: '의류' };
  }
}
