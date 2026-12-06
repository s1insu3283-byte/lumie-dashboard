export type StoreRegion = 'hk' | 'tw';
export type RegionFilter = StoreRegion | null;

/**
 * 매장 이름 앞부분에 '홍콩' 또는 '대만'이 들어가면 자동으로 해당 지역으로 분류합니다.
 * 예: "홍콩 IHTI", "홍콩. MY", "[홍콩] PH", "대만 타이베이", "대만. 신이점"
 */
export const getStoreRegion = (name: string): StoreRegion | null => {
  const cleaned = String(name || '')
    .trim()
    .replace(/^[\[\(\{【\s]+/, '');
  if (cleaned.startsWith('홍콩')) return 'hk';
  if (cleaned.startsWith('대만')) return 'tw';
  return null;
};
