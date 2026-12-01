// 의류 색상명에 따른 동적 컬러 테마 유틸리티

export interface ColorTheme {
  name: string;
  hex: string;          // 원색 Hex 코드
  displayText: string;  // 흰 배경에서도 눈에 잘 띄고 가독성 높은 글씨 색상
  bgLight: string;      // 부드러운 배경 틴트 색상
  border: string;       // 테두리 강조 색상
  isWhite: boolean;     // 흰색/아이보리 여부
}

// 대표 의류 색상 매핑 테이블
const COLOR_MAP: Record<string, Omit<ColorTheme, 'name'>> = {
  '블랙': { hex: '#111827', displayText: '#0F172A', bgLight: '#F1F5F9', border: '#334155', isWhite: false },
  '검정': { hex: '#111827', displayText: '#0F172A', bgLight: '#F1F5F9', border: '#334155', isWhite: false },
  'black': { hex: '#111827', displayText: '#0F172A', bgLight: '#F1F5F9', border: '#334155', isWhite: false },

  '화이트': { hex: '#FFFFFF', displayText: '#1E293B', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: true },
  '흰색': { hex: '#FFFFFF', displayText: '#1E293B', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: true },
  '아이보리': { hex: '#FFFEF5', displayText: '#78350F', bgLight: '#FEFCE8', border: '#CBD5E1', isWhite: true },
  '백아이': { hex: '#FAF9F6', displayText: '#1E293B', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: true },
  'white': { hex: '#FFFFFF', displayText: '#1E293B', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: true },

  '네이비': { hex: '#1E3A8A', displayText: '#1E3A8A', bgLight: '#EFF6FF', border: '#2563EB', isWhite: false },
  '곤색': { hex: '#172554', displayText: '#172554', bgLight: '#EFF6FF', border: '#1D4ED8', isWhite: false },
  'navy': { hex: '#1E3A8A', displayText: '#1E3A8A', bgLight: '#EFF6FF', border: '#2563EB', isWhite: false },

  '블루': { hex: '#2563EB', displayText: '#1D4ED8', bgLight: '#EFF6FF', border: '#3B82F6', isWhite: false },
  '파랑': { hex: '#2563EB', displayText: '#1D4ED8', bgLight: '#EFF6FF', border: '#3B82F6', isWhite: false },
  '소라': { hex: '#38BDF8', displayText: '#0284C7', bgLight: '#F0F9FF', border: '#38BDF8', isWhite: false },
  '스카이블루': { hex: '#38BDF8', displayText: '#0284C7', bgLight: '#F0F9FF', border: '#38BDF8', isWhite: false },

  '차콜': { hex: '#334155', displayText: '#1E293B', bgLight: '#F1F5F9', border: '#475569', isWhite: false },
  '먹색': { hex: '#334155', displayText: '#1E293B', bgLight: '#F1F5F9', border: '#475569', isWhite: false },
  'charcoal': { hex: '#334155', displayText: '#1E293B', bgLight: '#F1F5F9', border: '#475569', isWhite: false },

  '그레이': { hex: '#64748B', displayText: '#334155', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: false },
  '회색': { hex: '#64748B', displayText: '#334155', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: false },
  '멜란지': { hex: '#64748B', displayText: '#334155', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: false },
  '멜란지 그레이': { hex: '#64748B', displayText: '#334155', bgLight: '#F8FAFC', border: '#94A3B8', isWhite: false },

  '카키': { hex: '#4D7C0F', displayText: '#365314', bgLight: '#F7FEE7', border: '#65A30D', isWhite: false },
  '올리브': { hex: '#3F6212', displayText: '#3F6212', bgLight: '#F7FEE7', border: '#4D7C0F', isWhite: false },
  '국방': { hex: '#3F6212', displayText: '#3F6212', bgLight: '#F7FEE7', border: '#4D7C0F', isWhite: false },
  'khaki': { hex: '#4D7C0F', displayText: '#365314', bgLight: '#F7FEE7', border: '#65A30D', isWhite: false },

  '베이지': { hex: '#D97706', displayText: '#92400E', bgLight: '#FFFBEB', border: '#F59E0B', isWhite: false },
  '연베이지': { hex: '#F59E0B', displayText: '#B45309', bgLight: '#FEF3C7', border: '#FBBF24', isWhite: false },
  '오트밀': { hex: '#B45309', displayText: '#78350F', bgLight: '#FFFBEB', border: '#D97706', isWhite: false },
  '크림': { hex: '#D97706', displayText: '#92400E', bgLight: '#FFFBEB', border: '#F59E0B', isWhite: false },

  '브라운': { hex: '#78350F', displayText: '#78350F', bgLight: '#FEF3C7', border: '#92400E', isWhite: false },
  '모카': { hex: '#5A3E2B', displayText: '#3D2B1F', bgLight: '#F5EFEB', border: '#B85D19', isWhite: false },
  '갈색': { hex: '#78350F', displayText: '#78350F', bgLight: '#FEF3C7', border: '#92400E', isWhite: false },

  '레드': { hex: '#DC2626', displayText: '#B91C1C', bgLight: '#FEF2F2', border: '#EF4444', isWhite: false },
  '빨강': { hex: '#DC2626', displayText: '#B91C1C', bgLight: '#FEF2F2', border: '#EF4444', isWhite: false },
  '와인': { hex: '#881337', displayText: '#881337', bgLight: '#FFF1F2', border: '#BE123C', isWhite: false },
  '버건디': { hex: '#881337', displayText: '#881337', bgLight: '#FFF1F2', border: '#BE123C', isWhite: false },

  '핑크': { hex: '#DB2777', displayText: '#BE185D', bgLight: '#FDF2F8', border: '#EC4899', isWhite: false },
  '분홍': { hex: '#DB2777', displayText: '#BE185D', bgLight: '#FDF2F8', border: '#EC4899', isWhite: false },
  '인디핑크': { hex: '#BE185D', displayText: '#9D174D', bgLight: '#FDF2F8', border: '#DB2777', isWhite: false },

  '그린': { hex: '#059669', displayText: '#047857', bgLight: '#ECFDF5', border: '#10B981', isWhite: false },
  '초록': { hex: '#059669', displayText: '#047857', bgLight: '#ECFDF5', border: '#10B981', isWhite: false },
  '민트': { hex: '#0D9488', displayText: '#0F766E', bgLight: '#F0FDFA', border: '#14B8A6', isWhite: false },

  '옐로우': { hex: '#CA8A04', displayText: '#854D0E', bgLight: '#FEFCE8', border: '#EAB308', isWhite: false },
  '노랑': { hex: '#CA8A04', displayText: '#854D0E', bgLight: '#FEFCE8', border: '#EAB308', isWhite: false },
  '머스타드': { hex: '#B45309', displayText: '#78350F', bgLight: '#FEF3C7', border: '#D97706', isWhite: false },

  '퍼플': { hex: '#7C3AED', displayText: '#6D28D9', bgLight: '#F5F3FF', border: '#8B5CF6', isWhite: false },
  '보라': { hex: '#7C3AED', displayText: '#6D28D9', bgLight: '#F5F3FF', border: '#8B5CF6', isWhite: false },

  '오렌지': { hex: '#EA580C', displayText: '#C2410C', bgLight: '#FFF7ED', border: '#F97316', isWhite: false },
  '주황': { hex: '#EA580C', displayText: '#C2410C', bgLight: '#FFF7ED', border: '#F97316', isWhite: false },
};

/**
 * 색상 이름을 분석하여 최적의 텍스트 색상, 테두리, 배경 틴트 컬러 테마를 반환합니다.
 */
export function getColorTheme(colorName: string): ColorTheme {
  if (!colorName) {
    return {
      name: '기본',
      hex: '#2563EB',
      displayText: '#1D4ED8',
      bgLight: '#EFF6FF',
      border: '#3B82F6',
      isWhite: false,
    };
  }

  const clean = colorName.trim().toLowerCase();

  // 정확한 매칭 검사
  if (COLOR_MAP[clean]) {
    return { name: colorName, ...COLOR_MAP[clean] };
  }

  // 부분 문자열 매칭 검사 (예: "딥네이비", "라이트그레이", "다크카키", "코랄핑크" 등)
  for (const [key, theme] of Object.entries(COLOR_MAP)) {
    if (clean.includes(key)) {
      return { name: colorName, ...theme };
    }
  }

  // 매칭되지 않는 새로운 색상명일 경우 (안전한 인디고/블루 테마 기본값 제공)
  return {
    name: colorName,
    hex: '#4F46E5',
    displayText: '#4338CA',
    bgLight: '#EEF2FF',
    border: '#6366F1',
    isWhite: false,
  };
}
