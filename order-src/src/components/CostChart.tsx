import React, { useState } from 'react';
import { CostCategory, CostItem } from '../types';
import { CATEGORY_LABELS, formatCurrency, getItemSubtotal, getUnitTotalCost } from '../utils/calculator';
import { PieChart as PieIcon } from 'lucide-react';

interface CostChartProps {
  items: CostItem[];
}

export const CostChart: React.FC<CostChartProps> = ({ items }) => {
  const [hoveredCategory, setHoveredCategory] = useState<CostCategory | null>(null);

  const totalCost = getUnitTotalCost(items);

  const categoryMap = new Map<CostCategory, number>();
  items.forEach((item) => {
    const subtotal = getItemSubtotal(item);
    categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + subtotal);
  });

  const slices = Array.from(categoryMap.entries())
    .filter(([_, value]) => value > 0)
    .map(([category, value]) => ({
      category,
      label: CATEGORY_LABELS[category].name,
      color: CATEGORY_LABELS[category].color,
      badge: CATEGORY_LABELS[category].badge,
      value,
      percent: totalCost > 0 ? (value / totalCost) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  let cumulativeAngle = 0;
  const radius = 80;
  const strokeWidth = 32;
  const center = 100;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="bg-white dark:bg-[#1e293b] rounded-[10px] p-5 border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-[#f9fafb] dark:bg-[#162032] rounded-[8px] text-[#1e293b] dark:text-[#60a5fa] border border-[#e5e7eb] dark:border-[#334155]">
            <PieIcon size={17} />
          </div>
          <h2 className="font-bold text-[#111827] dark:text-[#f8fafc] text-[15px]">원가 구성 비중</h2>
        </div>
        <span className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-medium">항목별 비용 비율</span>
      </div>

      {totalCost === 0 ? (
        <div className="py-12 text-center text-[#6b7280] dark:text-[#94a3b8] text-[13px]">
          단가와 수량을 입력하면 원가 비중 차트가 표시됩니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 flex justify-center relative">
            <svg width="200" height="200" viewBox="0 0 200 200" className="transform -rotate-90">
              {slices.map((slice) => {
                const strokeDasharray = `${(slice.percent / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((cumulativeAngle / 100) * circumference);
                cumulativeAngle += slice.percent;
                const isHovered = hoveredCategory === slice.category;

                return (
                  <circle
                    key={slice.category}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? strokeWidth + 6 : strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-300 cursor-pointer"
                    onMouseEnter={() => setHoveredCategory(slice.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center tabular-nums">
              <span className="text-[11px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">1벌 총 원가</span>
              <span className="text-[17px] font-extrabold text-[#111827] dark:text-[#f8fafc]">
                {formatCurrency(totalCost)}
                <span className="text-[12px] font-medium text-[#6b7280] dark:text-[#94a3b8] ml-0.5">원</span>
              </span>
            </div>
          </div>

          <div className="md:col-span-7 space-y-2">
            {slices.map((slice) => {
              const isHovered = hoveredCategory === slice.category;
              return (
                <div
                  key={slice.category}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-[8px] border transition-colors cursor-pointer ${
                    isHovered
                      ? 'border-[#1e293b] dark:border-[#3b82f6] bg-[#f3f4f6] dark:bg-[#263348]'
                      : 'border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f9fafb] dark:hover:bg-[#162032]'
                  }`}
                  onMouseEnter={() => setHoveredCategory(slice.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-semibold text-[13px] text-[#111827] dark:text-[#f8fafc]">{slice.label}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${slice.badge}`}>
                      {slice.percent.toFixed(1)}%
                    </span>
                  </div>

                  <div className="text-right tabular-nums">
                    <span className="font-bold text-[13px] text-[#111827] dark:text-[#f8fafc]">
                      {formatCurrency(slice.value)}원
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
