import React from 'react';
import { getGarmentMeta } from '../utils/garmentType';

interface GarmentIconProps {
  name: string;
  size?: number;
  className?: string;
  showBadge?: boolean;
}

export const GarmentIcon: React.FC<GarmentIconProps> = ({
  name,
  size = 18,
  className = '',
  showBadge = false,
}) => {
  const meta = getGarmentMeta(name);

  const renderSvg = () => {
    switch (meta.type) {
      case 'vest':
        // 🦺 조끼 아이콘: V-넥 민소매 조끼 형태와 중앙 지퍼/단추 디테일
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className || 'text-amber-600 shrink-0'}
            aria-label="조끼"
          >
            <title>조끼</title>
            <path d="M5 4h3.5l3.5 6 3.5-6H19l1 6-2.5 3.5V20H6.5v-6.5L4 10l1-6z" />
            <path d="M12 10v10" strokeDasharray="1.5 1.5" />
            <circle cx="12" cy="13" r="0.75" fill="currentColor" />
            <circle cx="12" cy="16.5" r="0.75" fill="currentColor" />
          </svg>
        );

      case 'jumper':
        // 🧥 잠바/점퍼/자켓 아이콘: 목 깃, 긴 소매, 중앙 풀지퍼 자켓 형태
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className || 'text-indigo-600 shrink-0'}
            aria-label="잠바 / 자켓"
          >
            <title>잠바 / 자켓</title>
            <path d="M7 3h10l3 4-2.5 4-1.5-.5V20H8v-9.5L6.5 11 4 7l3-4z" />
            <path d="M12 3v17" />
            <path d="M9 3v2" />
            <path d="M15 3v2" />
            <rect x="11" y="7" width="2" height="3" rx="1" fill="currentColor" />
          </svg>
        );

      case 'pants':
        // 👖 바지/슬랙스 아이콘: 허리 밴딩과 양쪽 바지통 형태
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className || 'text-emerald-600 shrink-0'}
            aria-label="바지 / 슬랙스"
          >
            <title>바지 / 슬랙스</title>
            <path d="M5 3h14l.5 4-2 14h-4L12 9.5 10.5 21h-4L4.5 7 5 3z" />
            <path d="M5 6h14" />
            <path d="M12 3v6.5" />
          </svg>
        );

      case 'tshirt':
        // 👕 티/셔츠 아이콘: 반팔/라운드넥 티셔츠 형태
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className || 'text-blue-600 shrink-0'}
            aria-label="티셔츠 / 셔츠"
          >
            <title>티셔츠 / 셔츠</title>
            <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.5a2 2 0 0 0 1.97 1.67h1.46v9.14a2 2 0 0 0 2 2h8.62a2 2 0 0 0 2-2v-9.14h1.46a2 2 0 0 0 1.97-1.67l.58-3.5a2 2 0 0 0-1.34-2.23z" />
          </svg>
        );

      default:
        // 🏷️ 기타 의류/옷걸이 아이콘
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className || 'text-slate-600 shrink-0'}
            aria-label="의류"
          >
            <title>의류</title>
            <path d="M12 2a3 3 0 0 0-3 3c0 1.25.77 2.32 1.87 2.76L3 14.5A2 2 0 0 0 4.3 18h15.4a2 2 0 0 0 1.3-3.5L13.13 7.76A3.001 3.001 0 0 0 12 2z" />
            <path d="M4 18v2h16v-2" />
          </svg>
        );
    }
  };

  if (!showBadge) {
    return renderSvg();
  }

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      {renderSvg()}
      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md border ${meta.badgeBg}`}>
        {meta.badgeText}
      </span>
    </span>
  );
};
