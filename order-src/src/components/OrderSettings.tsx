import React from 'react';
import { Layers, FileText, Building2, Palette, Plus, Trash2 } from 'lucide-react';
import { ColorVariant } from '../types/store';
import { getColorTheme } from '../utils/colorTheme';
import { useConfirm } from './ConfirmModal';
import { ConfirmNumberInput } from './ConfirmNumberInput';

interface OrderSettingsProps {
  productName: string;
  styleNo: string;
  clientName: string;
  orderQty: number;
  applyVat: boolean;
  colorVariants: ColorVariant[];
  onUpdate: (fields: {
    productName?: string;
    styleNo?: string;
    clientName?: string;
    orderQty?: number;
    applyVat?: boolean;
    colorVariants?: ColorVariant[];
  }) => void;
  activeColor?: string;
  onSelectColor?: (color: string) => void;
}

export const OrderSettings: React.FC<OrderSettingsProps> = ({
  productName,
  styleNo,
  clientName,
  orderQty,
  applyVat,
  colorVariants,
  onUpdate,
  activeColor,
  onSelectColor,
}) => {
  const confirm = useConfirm();

  const handleAddColor = (colorName = '블랙', qty = 50) => {
    const newVariant: ColorVariant = {
      id: 'cv_' + Math.random().toString(36).substring(2, 9),
      color: colorName,
      qty,
    };
    const updated = [...colorVariants, newVariant];
    const newTotal = updated.reduce((sum, c) => sum + (c.qty || 0), 0);
    onUpdate({
      colorVariants: updated,
      orderQty: Math.max(1, newTotal),
    });
    if (onSelectColor) {
      onSelectColor(colorName);
    }
  };

  const handleUpdateColor = (id: string, updates: Partial<ColorVariant>) => {
    const updated = colorVariants.map((c) => (c.id === id ? { ...c, ...updates } : c));
    const newTotal = updated.reduce((sum, c) => sum + (c.qty || 0), 0);
    onUpdate({
      colorVariants: updated,
      orderQty: Math.max(1, newTotal),
    });
  };

  const handleDeleteColor = async (variant: ColorVariant) => {
    if (colorVariants.length <= 1) {
      alert('최소 1개 이상의 색상이 등록되어 있어야 합니다.');
      return;
    }
    const ok = await confirm({
      title: '등록된 색상을 삭제할까요?',
      message: '해당 색상과 배분된 수량이 목록에서 제거됩니다.',
      danger: true,
      rows: [
        { label: '의류 디자인', value: productName },
        { label: '삭제할 색상', value: variant.color, highlight: 'danger' },
        { label: '배분 수량', value: `${variant.qty.toLocaleString()}장` },
      ],
      confirmText: '확인하고 삭제',
      cancelText: '취소',
    });
    if (!ok) return;

    const updated = colorVariants.filter((c) => c.id !== variant.id);
    const newTotal = updated.reduce((sum, c) => sum + (c.qty || 0), 0);
    onUpdate({
      colorVariants: updated,
      orderQty: Math.max(1, newTotal),
    });
  };

  const handleToggleVat = async (nextChecked: boolean) => {
    const ok = await confirm({
      title: '부가세 (VAT 10%) 반영 설정을 변경할까요?',
      message: '견적서 및 청구 금액 계산에 부가세 10% 적용 여부가 변경됩니다.',
      rows: [
        { label: '현재 설정', value: applyVat ? '부가세 10% 포함' : '부가세 미반영 (면세)' },
        {
          label: '변경할 설정',
          value: nextChecked ? '부가세 10% 포함' : '부가세 미반영 (면세)',
          highlight: 'primary',
        },
      ],
      confirmText: '확인하고 변경',
    });
    if (ok) {
      onUpdate({ applyVat: nextChecked });
    }
  };

  const quickColorPresets = ['블랙', '화이트', '네이비', '차콜', '베이지', '카키', '멜란지 그레이'];

  return (
    <div className="bg-white dark:bg-[#1e293b] rounded-[10px] p-5 border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] mb-5 space-y-5 transition-colors">
      {/* 1. 상단 타이틀 & 부가세 10% 토글 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-[#e5e7eb] dark:border-[#334155]">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#f9fafb] dark:bg-[#162032] text-[#1e293b] dark:text-[#60a5fa] rounded-[8px] shrink-0 border border-[#e5e7eb] dark:border-[#334155]">
            <FileText size={17} />
          </div>
          <div>
            <h2 className="font-bold text-[#111827] dark:text-[#f8fafc] text-[15px]">
              기본 생산 및 견적 정보
            </h2>
            <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
              디자인별 색상과 수량을 입력하면 총 생산 수량과 발주 명세에 자동 반영됩니다. (숫자 변경 시 재확인)
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer bg-[#f9fafb] dark:bg-[#162032] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] px-3 py-1.5 rounded-[6px] border border-[#e5e7eb] dark:border-[#334155] transition-colors self-start sm:self-auto">
          <input
            type="checkbox"
            checked={applyVat}
            onChange={(e) => void handleToggleVat(e.target.checked)}
            className="w-4 h-4 accent-[#1e293b] dark:accent-[#3b82f6] rounded cursor-pointer"
          />
          <span className="text-[12.5px] font-semibold text-[#111827] dark:text-[#f8fafc] select-none">
            부가세 (VAT 10%) 반영
          </span>
        </label>
      </div>

      {/* 2. 기본 정보 3열 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1">
            의류 품명
          </label>
          <input
            type="text"
            value={productName}
            onChange={(e) => onUpdate({ productName: e.target.value })}
            placeholder="예: 20수 싱글 오버핏 티셔츠"
            className="w-full px-3 py-2 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[13px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] transition"
          />
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1">
            스타일 No / 품번
          </label>
          <input
            type="text"
            value={styleNo}
            onChange={(e) => onUpdate({ styleNo: e.target.value })}
            placeholder="예: ST-2025-01"
            className="w-full px-3 py-2 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[13px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] transition"
          />
        </div>

        <div>
          <label className="block text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1 flex items-center gap-1">
            <Building2 size={12} className="text-[#6b7280]" />
            <span>고객사 / 바이어명</span>
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => onUpdate({ clientName: e.target.value })}
            placeholder="예: (주)스타일랩스"
            className="w-full px-3 py-2 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[13px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] transition"
          />
        </div>
      </div>

      {/* 3. 디자인 색상 추가 및 수량 배분 */}
      <div className="bg-[#f9fafb] dark:bg-[#162032] p-4 rounded-[8px] border border-[#e5e7eb] dark:border-[#334155] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Palette size={15} className="text-[#1e293b] dark:text-[#60a5fa]" />
            <h3 className="text-[13px] font-bold text-[#111827] dark:text-[#f8fafc]">
              디자인 색상 및 색상별 수량 배분
            </h3>
            <span className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8]">
              ({colorVariants.length}개 색상)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mr-1 hidden sm:inline">
              빠른 추가:
            </span>
            {quickColorPresets.map((qc) => {
              const theme = getColorTheme(qc);
              return (
                <button
                  key={qc}
                  type="button"
                  onClick={() => handleAddColor(qc, 50)}
                  className="px-2 py-0.5 text-[11px] font-semibold bg-white dark:bg-[#1e293b] border border-[#d1d5db] dark:border-[#475569] rounded-[5px] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#374151] dark:text-[#e2e8f0] transition flex items-center gap-1 cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full border border-black/20" style={{ backgroundColor: theme.hex }} />
                  <span>+{qc}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleAddColor('새 색상', 50)}
              className="px-2.5 py-0.5 text-[11px] font-semibold bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white rounded-[5px] flex items-center gap-1 transition ml-1 cursor-pointer"
            >
              <Plus size={12} />
              <span>색상 추가</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {colorVariants.map((variant) => {
            const theme = getColorTheme(variant.color);
            const isSelected = activeColor === variant.color;

            return (
              <div
                key={variant.id}
                onClick={() => onSelectColor && onSelectColor(variant.color)}
                className={`flex items-center gap-2 p-2 rounded-[6px] border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white dark:bg-[#1e293b] ring-2 ring-[#1e293b] dark:ring-[#3b82f6] border-[#1e293b] dark:border-[#3b82f6]'
                    : 'bg-white dark:bg-[#1e293b] border-[#e5e7eb] dark:border-[#334155] hover:border-[#9ca3af]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20 ml-1"
                  style={{ backgroundColor: theme.hex }}
                />
                <input
                  type="text"
                  value={variant.color}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleUpdateColor(variant.id, { color: e.target.value })}
                  placeholder="색상명"
                  className="flex-1 min-w-0 px-2 py-1 text-[12.5px] font-semibold rounded-[5px] border border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white dark:focus:bg-[#1e293b]"
                />
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <ConfirmNumberInput
                    value={variant.qty}
                    min={0}
                    step={10}
                    integer={true}
                    ariaLabel={`${variant.color} 주문 수량`}
                    onCommit={(nextQty) => handleUpdateColor(variant.id, { qty: nextQty })}
                    buildConfirmOptions={(oldVal, nextVal) => {
                      const nextTotal = colorVariants.reduce(
                        (s, c) => s + (c.id === variant.id ? nextVal : c.qty || 0),
                        0
                      );
                      return {
                        title: '색상별 주문 수량을 변경할까요?',
                        message: '입력하신 수량을 다시 한 번 확인해 주세요.',
                        rows: [
                          { label: '의류 디자인', value: productName },
                          { label: '색상', value: variant.color },
                          { label: '기존 수량', value: `${oldVal.toLocaleString()} 장` },
                          {
                            label: '변경할 수량',
                            value: `${nextVal.toLocaleString()} 장`,
                            highlight: 'primary',
                            large: true,
                          },
                          {
                            label: '변경 후 총 수량',
                            value: `${nextTotal.toLocaleString()} 장`,
                            highlight: 'success',
                          },
                        ],
                        confirmText: '확인하고 수량 변경',
                      };
                    }}
                    className="w-16 px-2 py-1 text-[12.5px] font-bold text-right tabular-nums rounded-[5px] border border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white dark:focus:bg-[#1e293b]"
                  />
                  <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">장</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDeleteColor(variant);
                  }}
                  title="색상 삭제"
                  className="p-1 text-[#9ca3af] hover:text-[#dc2626] transition cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>

        {/* 총 수량 자동 합산 표시 바 */}
        <div className="flex flex-wrap items-center justify-between bg-white dark:bg-[#1e293b] p-3.5 rounded-[8px] border border-[#e5e7eb] dark:border-[#334155]">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-[#f5f7fa] dark:bg-[#0f172a] text-[#1e293b] dark:text-[#60a5fa] rounded-[6px] border border-[#e5e7eb] dark:border-[#334155]">
              <Layers size={15} />
            </div>
            <div>
              <span className="text-[13px] font-bold text-[#111827] dark:text-[#f8fafc] block">
                발주 예정 수량 합계 (전체 색상 수량 합산)
              </span>
              <span className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8]">
                상단 3단계 색상별 발주 명세에 실시간 연동됩니다.
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-semibold">총합:</span>
            <span className="text-[22px] font-extrabold text-[#2563eb] dark:text-[#60a5fa]">
              {orderQty.toLocaleString()}
            </span>
            <span className="text-[12.5px] font-bold text-[#111827] dark:text-[#f8fafc]">장</span>
          </div>
        </div>
      </div>
    </div>
  );
};
