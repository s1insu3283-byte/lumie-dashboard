import React from 'react';
import { MarginType } from '../types';
import { calculateSellingPrice, formatCurrency } from '../utils/calculator';
import { useConfirm } from './ConfirmModal';
import { ConfirmNumberInput } from './ConfirmNumberInput';
import {
  TrendingUp,
  DollarSign,
  AlertCircle,
  PiggyBank,
  CheckCircle2,
} from 'lucide-react';

interface PricingSectionProps {
  garmentName: string;
  unitCost: number;
  orderedQty: number;          // 해당 디자인의 전체 매장 주문 합산 수량
  orderedStoreCount: number;   // 주문한 매장 수
  orderedRecordCount: number;  // 주문 건수
  marginType: MarginType;
  marginPercent: number;
  applyVat: boolean;
  onUpdate: (fields: {
    marginType?: MarginType;
    marginPercent?: number;
  }) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  garmentName,
  unitCost,
  orderedQty,
  orderedStoreCount,
  orderedRecordCount,
  marginType,
  marginPercent,
  applyVat,
  onUpdate,
}) => {
  const confirm = useConfirm();
  const { sellingPrice, unitProfit, error } = calculateSellingPrice(unitCost, marginType, marginPercent);
  const grandTotalCost = unitCost * orderedQty;
  const totalRevenue = sellingPrice * orderedQty;
  const totalProfit = unitProfit * orderedQty;

  const vatPerUnit = applyVat ? Math.round(sellingPrice * 0.1) : 0;
  const totalVat = applyVat ? Math.round(totalRevenue * 0.1) : 0;
  const finalPricePerUnitWithVat = sellingPrice + vatPerUnit;
  const grandTotalWithVat = totalRevenue + totalVat;

  const quickMargins = [20, 30, 40, 50, 60];

  const handleConfirmMarginType = async (nextType: MarginType) => {
    if (nextType === marginType) return;
    const preview = calculateSellingPrice(unitCost, nextType, marginPercent);
    const ok = await confirm({
      title: '마진 계산 방식을 변경할까요?',
      message: '계산 방식 변경 시 1벌당 권장 공급 단가가 다시 계산됩니다.',
      rows: [
        { label: '의류 디자인', value: garmentName },
        {
          label: '현재 방식',
          value: marginType === 'markup' ? '원가 가산율 (Markup %)' : '판매가 마진율 (Margin %)',
        },
        {
          label: '변경할 방식',
          value: nextType === 'markup' ? '원가 가산율 (Markup %)' : '판매가 마진율 (Margin %)',
          highlight: 'primary',
        },
        {
          label: '변경 후 1벌 공급 단가',
          value: `${formatCurrency(preview.sellingPrice)}원`,
          sub: `기존 ${formatCurrency(sellingPrice)}원`,
          highlight: 'primary',
          large: true,
        },
      ],
      confirmText: '확인하고 방식 변경',
    });
    if (ok) {
      onUpdate({ marginType: nextType });
    }
  };

  const handleConfirmQuickMargin = async (nextMargin: number) => {
    if (nextMargin === marginPercent) return;
    const preview = calculateSellingPrice(unitCost, marginType, nextMargin);
    const ok = await confirm({
      title: '마진율을 변경할까요?',
      message: '마진율 변경 시 공급 단가와 예상 이익이 변경됩니다.',
      rows: [
        { label: '의류 디자인', value: garmentName },
        { label: '기존 마진율', value: `${marginPercent}% (${formatCurrency(sellingPrice)}원/벌)` },
        {
          label: '변경할 마진율',
          value: `${nextMargin}% (${formatCurrency(preview.sellingPrice)}원/벌)`,
          highlight: 'primary',
          large: true,
        },
      ],
      confirmText: '확인하고 마진율 변경',
    });
    if (ok) {
      onUpdate({ marginPercent: nextMargin });
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 제조 원가 요약 바 (전체 매장 주문 수량 자동 합산 연동) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-white dark:bg-[#1e293b] rounded-[10px] px-[18px] py-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)] flex items-center justify-between border border-[#e5e7eb] dark:border-[#334155]">
          <div>
            <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block mb-1">
              1벌당 순수 제조 원가
            </span>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-[24px] font-extrabold text-[#111827] dark:text-[#f8fafc] tracking-[-0.02em]">
                {formatCurrency(unitCost)}
              </span>
              <span className="text-[13px] font-medium text-[#6b7280] dark:text-[#94a3b8]">원</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-[8px] bg-[#f9fafb] dark:bg-[#162032] border border-[#e5e7eb] dark:border-[#334155] flex items-center justify-center text-[#1e293b] dark:text-[#60a5fa]">
            <DollarSign size={20} />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] rounded-[10px] px-[18px] py-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)] flex items-center justify-between border border-[#e5e7eb] dark:border-[#334155]">
          <div className="min-w-0 pr-2">
            <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block mb-1">
              전체 총 제작 원가 ({orderedQty.toLocaleString()}장 기준)
            </span>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-[24px] font-extrabold text-[#059669] dark:text-[#34d399] tracking-[-0.02em]">
                {formatCurrency(grandTotalCost)}
              </span>
              <span className="text-[13px] font-medium text-[#6b7280] dark:text-[#94a3b8]">원</span>
            </div>
            <span className="text-[11px] font-semibold text-[#2563eb] dark:text-[#60a5fa] block mt-1 truncate">
              {orderedRecordCount > 0
                ? `'${garmentName}' 전체 매장 주문 자동 합산 (${orderedStoreCount}개 매장 · ${orderedRecordCount}건)`
                : `'${garmentName}' 누적 매장 주문 없음 (발주 시 자동 합산)`}
            </span>
          </div>
          <div className="w-11 h-11 rounded-[8px] bg-[#ecfdf5] dark:bg-[#34d399]/15 border border-[#a7f3d0] dark:border-[#34d399]/30 flex items-center justify-center text-[#059669] dark:text-[#34d399] shrink-0">
            <PiggyBank size={20} />
          </div>
        </div>
      </div>

      {/* 2. 판매 단가 & 마진 시뮬레이션 */}
      <div className="bg-white dark:bg-[#1e293b] rounded-[10px] p-5 border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#e5e7eb] dark:border-[#334155]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#1e293b] dark:bg-[#3b82f6] text-white rounded-[8px]">
              <TrendingUp size={17} />
            </div>
            <div>
              <h2 className="font-bold text-[#111827] dark:text-[#f8fafc] text-[15px]">
                판매 단가 및 마진율 시뮬레이션
              </h2>
              <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
                원가 가산(Markup) 또는 판매가 마진(Margin) 방식으로 공급 단가를 책정합니다. (변경 시 재확인)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="마진 계산 방식 선택"
              value={marginType}
              onChange={(e) => void handleConfirmMarginType(e.target.value as MarginType)}
              className="px-2.5 py-1.5 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[12.5px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] cursor-pointer"
            >
              <option value="markup">원가 가산율 (Markup %)</option>
              <option value="margin">판매가 마진율 (Margin %)</option>
            </select>

            <div className="flex items-center gap-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] px-2.5 py-1">
              <ConfirmNumberInput
                value={marginPercent}
                min={0}
                max={marginType === 'margin' ? 99 : 500}
                step={1}
                ariaLabel="마진율 퍼센트 입력"
                onCommit={(nextVal) => onUpdate({ marginPercent: nextVal })}
                buildConfirmOptions={(oldVal, nextVal) => {
                  const preview = calculateSellingPrice(unitCost, marginType, nextVal);
                  return {
                    title: '마진율 숫자를 변경할까요?',
                    message: '입력하신 마진율과 변경 후 공급 단가를 확인해 주세요.',
                    rows: [
                      { label: '의류 디자인', value: garmentName },
                      { label: '기존 마진율', value: `${oldVal}% (${formatCurrency(sellingPrice)}원/벌)` },
                      {
                        label: '변경할 마진율',
                        value: `${nextVal}%`,
                        highlight: 'primary',
                      },
                      {
                        label: '변경 후 1벌 공급 단가',
                        value: `${formatCurrency(preview.sellingPrice)}원`,
                        highlight: 'primary',
                        large: true,
                      },
                    ],
                    confirmText: '확인하고 마진율 변경',
                  };
                }}
                className="w-12 text-right bg-transparent text-[13.5px] font-bold text-[#2563eb] dark:text-[#60a5fa] tabular-nums focus:outline-none"
              />
              <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">%</span>
            </div>

            <div className="hidden sm:flex items-center gap-1">
              {quickMargins.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void handleConfirmQuickMargin(m)}
                  className={`px-2 py-1 text-[12px] rounded-[5px] font-semibold transition-colors cursor-pointer ${
                    marginPercent === m
                      ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white'
                      : 'bg-[#f5f7fa] dark:bg-[#0f172a] text-[#6b7280] dark:text-[#94a3b8] border border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f3f4f6] dark:hover:bg-[#263348]'
                  }`}
                >
                  {m}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-[#fef2f2] border border-[#fecaca] rounded-[8px] flex items-center gap-2 text-[12.5px] font-semibold text-[#dc2626] animate-fadeIn">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {/* 결과 카드 3열 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-4 tabular-nums">
          <div className="bg-[#f9fafb] dark:bg-[#162032] rounded-[8px] p-4 border border-[#e5e7eb] dark:border-[#334155]">
            <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block mb-1">
              1벌당 권장 공급 단가 ({applyVat ? 'VAT 별도' : '면세'})
            </span>
            <div className="text-[21px] font-extrabold text-[#2563eb] dark:text-[#60a5fa]">
              {formatCurrency(sellingPrice)}
              <span className="text-[13px] font-medium text-[#6b7280] dark:text-[#94a3b8] ml-1">원</span>
            </div>
            {applyVat && (
              <div className="text-[11.5px] font-medium text-[#6b7280] dark:text-[#94a3b8] mt-1">
                VAT 10% 포함:{' '}
                <span className="text-[#111827] dark:text-[#f8fafc] font-bold">
                  {formatCurrency(finalPricePerUnitWithVat)}원
                </span>
              </div>
            )}
          </div>

          <div className="bg-[#f9fafb] dark:bg-[#162032] rounded-[8px] p-4 border border-[#e5e7eb] dark:border-[#334155]">
            <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block mb-1">
              1벌당 남는 마진 (영업이익)
            </span>
            <div className="text-[21px] font-extrabold text-[#059669] dark:text-[#34d399]">
              +{formatCurrency(unitProfit)}
              <span className="text-[13px] font-medium text-[#6b7280] dark:text-[#94a3b8] ml-1">원</span>
            </div>
            <div className="text-[11.5px] font-semibold text-[#059669] dark:text-[#34d399] mt-1 flex items-center gap-1">
              <CheckCircle2 size={12} />
              <span>실제 판매 마진율: {sellingPrice > 0 ? ((unitProfit / sellingPrice) * 100).toFixed(1) : 0}%</span>
            </div>
          </div>

          <div className="bg-[#f9fafb] dark:bg-[#162032] rounded-[8px] p-4 border border-[#e5e7eb] dark:border-[#334155]">
            <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block mb-1">
              총 공급가액 (총 {orderedQty.toLocaleString()}장)
            </span>
            <div className="text-[21px] font-extrabold text-[#111827] dark:text-[#f8fafc]">
              {formatCurrency(totalRevenue)}
              <span className="text-[13px] font-medium text-[#6b7280] dark:text-[#94a3b8] ml-1">원</span>
            </div>
            <div className="text-[11.5px] font-medium text-[#6b7280] dark:text-[#94a3b8] mt-1">
              총 예상 영업이익:{' '}
              <span className="text-[#059669] dark:text-[#34d399] font-bold">{formatCurrency(totalProfit)}원</span>
            </div>
          </div>
        </div>

        {applyVat && (
          <div className="mt-3.5 px-4 py-3 bg-[#eef2ff] dark:bg-[#3b82f6]/15 rounded-[8px] border border-[#c7d2fe] dark:border-[#3b82f6]/30 flex flex-wrap items-center justify-between text-[13px] tabular-nums">
            <span className="font-semibold text-[#374151] dark:text-[#e2e8f0]">
              최종 바이어 청구 금액 (누적 {orderedQty.toLocaleString()}장 · 부가가치세 10% ₩{formatCurrency(totalVat)} 포함)
            </span>
            <span className="text-[17px] font-extrabold text-[#2563eb] dark:text-[#60a5fa]">
              ₩ {formatCurrency(grandTotalWithVat)} 원
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
