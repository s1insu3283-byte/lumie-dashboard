import React, { useState } from 'react';
import { CostCategory, CostItem } from '../types';
import { CATEGORY_LABELS, formatCurrency, getEffectiveQty, getItemSubtotal } from '../utils/calculator';
import { getColorTheme } from '../utils/colorTheme';
import { useConfirm } from './ConfirmModal';
import { ConfirmNumberInput } from './ConfirmNumberInput';
import {
  Plus,
  Trash2,
  Layers,
  Percent,
  HelpCircle,
  Sparkles,
  Palette,
} from 'lucide-react';

interface CostTableProps {
  items: CostItem[];
  onAddItem: (item: Omit<CostItem, 'id'>) => void;
  onUpdateItem: (id: string, updates: Partial<CostItem>) => void;
  onDeleteItem: (id: string) => void;
  activeColor?: string;
}

export const CostTable: React.FC<CostTableProps> = ({
  items,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  activeColor = '블랙',
}) => {
  const confirm = useConfirm();
  const [showAddPreset, setShowAddPreset] = useState(false);
  const colorTheme = getColorTheme(activeColor);

  const quickPresets: Array<{ name: string; category: CostCategory; unit: string; price: number; qty: number; lossPercent: number }> = [
    { name: '추가 메인 원단', category: 'fabric', unit: '야드(yd)', price: 6500, qty: 1.5, lossPercent: 5 },
    { name: '배색 원단', category: 'fabric', unit: '야드(yd)', price: 6000, qty: 0.4, lossPercent: 5 },
    { name: '시보리 립조직', category: 'rib', unit: '야드(yd)', price: 7000, qty: 0.25, lossPercent: 3 },
    { name: '특수 봉제 공임', category: 'labor', unit: '건', price: 4500, qty: 1, lossPercent: 0 },
    { name: '나염 / 전사 인쇄', category: 'processing', unit: '건', price: 1500, qty: 1, lossPercent: 0 },
    { name: '컴퓨터 자수', category: 'processing', unit: '개', price: 1800, qty: 1, lossPercent: 0 },
    { name: 'YKK 지퍼', category: 'submaterial', unit: '개', price: 1500, qty: 1, lossPercent: 0 },
    { name: '금속/플라스틱 단추', category: 'submaterial', unit: '개', price: 200, qty: 5, lossPercent: 0 },
    { name: '직조 라벨 / 행택', category: 'submaterial', unit: '세트', price: 400, qty: 1, lossPercent: 0 },
    { name: '개별 포장 폴리백', category: 'packaging', unit: '개', price: 250, qty: 1, lossPercent: 0 },
  ];

  const handleAddNewBlank = () => {
    onAddItem({
      name: '새 원가 항목',
      category: 'submaterial',
      unit: '개',
      price: 0,
      qty: 1,
      lossPercent: 0,
      notes: '',
    });
  };

  const handleConfirmDelete = async (item: CostItem) => {
    const subtotal = getItemSubtotal(item);
    const ok = await confirm({
      title: '원가 항목을 삭제할까요?',
      message: '삭제 시 1벌 제조 원가 및 공급 단가가 즉시 다시 계산됩니다.',
      danger: true,
      rows: [
        { label: '항목명', value: item.name || '(이름 없음)' },
        { label: '구분', value: CATEGORY_LABELS[item.category]?.name || '기타' },
        { label: '단가 × 소요량', value: `${formatCurrency(item.price)}원 × ${item.qty} ${item.unit}` },
        { label: '항목 소계', value: `${formatCurrency(subtotal)}원`, highlight: 'danger', large: true },
      ],
      confirmText: '확인하고 삭제',
      cancelText: '취소',
    });
    if (ok) {
      onDeleteItem(item.id);
    }
  };

  return (
    <div
      className="bg-white dark:bg-[#1e293b] rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] mb-5 overflow-hidden transition-colors"
      style={{
        borderTopWidth: '3px',
        borderTopColor: colorTheme.displayText,
      }}
    >
      {/* 테이블 상단 헤더 & 액션 */}
      <div className="p-4 sm:p-5 border-b border-[#e5e7eb] dark:border-[#334155] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="p-2 rounded-[8px] text-white shrink-0 transition-colors"
            style={{ backgroundColor: colorTheme.displayText }}
          >
            <Layers size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-[#111827] dark:text-[#f8fafc] text-[15px]">
                의류 원단 및 정밀 원가 계산기 (1벌 기준)
              </h2>
              <span
                className="text-[11.5px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 transition-colors"
                style={{
                  backgroundColor: colorTheme.bgLight,
                  color: colorTheme.displayText,
                  borderColor: colorTheme.border,
                }}
              >
                <Palette size={11} />
                <span>{colorTheme.name} 원단 연동</span>
              </span>
            </div>
            <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
              단가·소요량·로스율 숫자를 변경하면 실수 방지를 위해 한 번 더 확인 후 안전하게 반영됩니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddPreset(!showAddPreset)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[12.5px] font-medium transition cursor-pointer"
            >
              <Sparkles size={13} className="text-[#2563eb] dark:text-[#60a5fa]" />
              <span>자주 쓰는 자재</span>
            </button>

            {showAddPreset && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#1e293b] rounded-[10px] shadow-[0_8px_24px_rgba(15,23,42,0.14)] border border-[#e5e7eb] dark:border-[#334155] py-1.5 z-20 animate-fadeIn">
                <div className="px-3 py-1 text-[11px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">
                  퀵 프리셋 선택
                </div>
                {quickPresets.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onAddItem(qp);
                      setShowAddPreset(false);
                    }}
                    className="w-full text-left px-3 py-2 text-[12.5px] text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="font-medium">{qp.name}</span>
                    <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8] font-semibold">
                      {CATEGORY_LABELS[qp.category].name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddNewBlank}
            className="flex items-center gap-1 px-3 py-1.5 bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white rounded-[6px] text-[12.5px] font-semibold transition cursor-pointer"
          >
            <Plus size={14} />
            <span>항목 추가</span>
          </button>
        </div>
      </div>

      {/* PC 테이블 뷰 */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f9fafb] dark:bg-[#162032] border-b border-[#e5e7eb] dark:border-[#334155] text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-semibold">
              <th className="py-2.5 px-4 w-[18%]">항목명</th>
              <th className="py-2.5 px-3 w-[12%]">구분</th>
              <th className="py-2.5 px-3 w-[10%] text-center">단위</th>
              <th className="py-2.5 px-3 w-[14%] text-right">단가 (원)</th>
              <th className="py-2.5 px-3 w-[12%] text-right">소요량</th>
              <th className="py-2.5 px-3 w-[14%] text-right">
                <div className="inline-flex items-center gap-1 justify-end">
                  <span>로스율 (%)</span>
                  <div className="group relative cursor-pointer">
                    <HelpCircle size={12} className="text-[#9ca3af]" />
                    <div className="absolute hidden group-hover:block bottom-full right-0 mb-1 w-48 p-2 bg-[#111827] text-white text-[11px] rounded-[6px] shadow-lg z-30 font-normal">
                      원단 재단 손실율이나 부자재 여유분(%)을 반영하여 실질 소요량을 자동 계산합니다.
                    </div>
                  </div>
                </div>
              </th>
              <th className="py-2.5 px-4 w-[14%] text-right">소계 (원)</th>
              <th className="py-2.5 px-3 w-[6%] text-center">삭제</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e7eb] dark:divide-[#334155] text-[13.5px] tabular-nums">
            {items.map((item) => {
              const effectiveQty = getEffectiveQty(item.qty, item.lossPercent);
              const subtotal = getItemSubtotal(item);
              const catInfo = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.other;
              const isFabric = item.category === 'fabric';

              return (
                <tr
                  key={item.id}
                  className={`hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition-colors ${
                    isFabric ? 'bg-[#f9fafb]/70 dark:bg-[#162032]/50' : ''
                  }`}
                >
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      {isFabric && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                          style={{ backgroundColor: colorTheme.hex }}
                          title={`${colorTheme.name} 원단 연동`}
                        />
                      )}
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                        placeholder="항목명 입력"
                        className="w-full bg-transparent font-semibold text-[#111827] dark:text-[#f8fafc] border-b border-transparent hover:border-[#d1d5db] focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:outline-none py-1 text-[13px]"
                      />
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <select
                      aria-label="원가 항목 구분 선택"
                      value={item.category}
                      onChange={(e) => onUpdateItem(item.id, { category: e.target.value as CostCategory })}
                      className={`text-[11.5px] font-semibold px-2 py-1 rounded-[5px] border-0 focus:ring-1 focus:ring-[#1e293b] cursor-pointer ${catInfo.badge}`}
                    >
                      <option value="fabric">원단</option>
                      <option value="rib">시보리</option>
                      <option value="labor">공임</option>
                      <option value="processing">후가공</option>
                      <option value="submaterial">부자재</option>
                      <option value="packaging">포장/기타</option>
                      <option value="other">기타</option>
                    </select>
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => onUpdateItem(item.id, { unit: e.target.value })}
                      placeholder="야드, 개 등"
                      className="w-full bg-transparent text-[12px] text-[#6b7280] dark:text-[#94a3b8] border-b border-transparent hover:border-[#d1d5db] focus:border-[#1e293b] focus:outline-none py-1 text-center"
                    />
                  </td>

                  {/* 단가 (재확인 숫자 입력) */}
                  <td className="py-2.5 px-3 text-right">
                    <ConfirmNumberInput
                      value={item.price}
                      min={0}
                      step={100}
                      emptyWhenZero={true}
                      ariaLabel={`${item.name} 단가`}
                      onCommit={(nextVal) => onUpdateItem(item.id, { price: nextVal })}
                      buildConfirmOptions={(oldVal, nextVal) => ({
                        title: '원가 단가를 변경할까요?',
                        message: '입력하신 단가 숫자를 다시 한 번 확인해 주세요.',
                        rows: [
                          { label: '항목명', value: item.name },
                          { label: '기존 단가', value: `${formatCurrency(oldVal)}원` },
                          {
                            label: '변경할 단가',
                            value: `${formatCurrency(nextVal)}원`,
                            highlight: 'primary',
                            large: true,
                          },
                          {
                            label: '변경 후 소계',
                            value: `${formatCurrency(getItemSubtotal({ ...item, price: nextVal }))}원`,
                            highlight: 'success',
                          },
                        ],
                        confirmText: '확인하고 단가 변경',
                      })}
                      className="w-full text-right px-2.5 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[13px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
                    />
                  </td>

                  {/* 소요량 (재확인 숫자 입력) */}
                  <td className="py-2.5 px-3 text-right">
                    <ConfirmNumberInput
                      value={item.qty}
                      min={0}
                      step={0.05}
                      emptyWhenZero={true}
                      ariaLabel={`${item.name} 소요량`}
                      onCommit={(nextVal) => onUpdateItem(item.id, { qty: nextVal })}
                      buildConfirmOptions={(oldVal, nextVal) => ({
                        title: '소요량(요척/수량)을 변경할까요?',
                        message: '입력하신 소요량 숫자를 다시 한 번 확인해 주세요.',
                        rows: [
                          { label: '항목명', value: item.name },
                          { label: '기존 소요량', value: `${oldVal} ${item.unit}` },
                          {
                            label: '변경할 소요량',
                            value: `${nextVal} ${item.unit}`,
                            highlight: 'primary',
                            large: true,
                          },
                          {
                            label: '변경 후 소계',
                            value: `${formatCurrency(getItemSubtotal({ ...item, qty: nextVal }))}원`,
                            highlight: 'success',
                          },
                        ],
                        confirmText: '확인하고 소요량 변경',
                      })}
                      className="w-full text-right px-2.5 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[13px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
                    />
                  </td>

                  {/* 로스율 (재확인 숫자 입력) */}
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <ConfirmNumberInput
                        value={item.lossPercent}
                        min={0}
                        max={50}
                        step={1}
                        emptyWhenZero={true}
                        ariaLabel={`${item.name} 로스율`}
                        onCommit={(nextVal) => onUpdateItem(item.id, { lossPercent: nextVal })}
                        buildConfirmOptions={(oldVal, nextVal) => ({
                          title: '로스율(%)을 변경할까요?',
                          message: '입력하신 로스율 숫자를 다시 한 번 확인해 주세요.',
                          rows: [
                            { label: '항목명', value: item.name },
                            { label: '기존 로스율', value: `${oldVal}%` },
                            {
                              label: '변경할 로스율',
                              value: `${nextVal}%`,
                              highlight: 'primary',
                              large: true,
                            },
                            {
                              label: '변경 후 소계',
                              value: `${formatCurrency(getItemSubtotal({ ...item, lossPercent: nextVal }))}원`,
                              highlight: 'success',
                            },
                          ],
                          confirmText: '확인하고 로스율 변경',
                        })}
                        className="w-14 text-right px-1.5 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[12.5px] font-semibold text-[#2563eb] dark:text-[#60a5fa] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
                      />
                      <span className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-semibold">%</span>
                    </div>
                    {item.lossPercent > 0 && (
                      <div className="text-[10.5px] text-[#2563eb] dark:text-[#60a5fa] font-semibold mt-0.5">
                        실소요: {effectiveQty.toFixed(2)}
                      </div>
                    )}
                  </td>

                  <td className="py-2.5 px-4 text-right">
                    <span className="font-bold text-[#111827] dark:text-[#f8fafc] text-[13.5px]">
                      {formatCurrency(subtotal)}
                    </span>
                    <span className="text-[11.5px] font-medium text-[#6b7280] dark:text-[#94a3b8] ml-0.5">원</span>
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => void handleConfirmDelete(item)}
                      className="text-[#9ca3af] hover:text-[#dc2626] p-1 rounded transition-colors cursor-pointer"
                      title="항목 삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 모바일 카드 뷰 */}
      <div className="md:hidden divide-y divide-[#e5e7eb] dark:divide-[#334155] p-4 space-y-4">
        {items.map((item) => {
          const effectiveQty = getEffectiveQty(item.qty, item.lossPercent);
          const subtotal = getItemSubtotal(item);
          const catInfo = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.other;

          return (
            <div key={item.id} className="pt-4 first:pt-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                  placeholder="항목명"
                  className="font-bold text-[#111827] dark:text-[#f8fafc] bg-transparent text-[14px] w-full focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete(item)}
                  className="text-[#9ca3af] hover:text-[#dc2626] p-1 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div>
                  <span className="text-[#6b7280] dark:text-[#94a3b8] block mb-1">구분 & 단위</span>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="원가 항목 구분 선택"
                      value={item.category}
                      onChange={(e) => onUpdateItem(item.id, { category: e.target.value as CostCategory })}
                      className={`text-[11.5px] font-semibold px-2 py-1 rounded-[5px] ${catInfo.badge}`}
                    >
                      <option value="fabric">원단</option>
                      <option value="rib">시보리</option>
                      <option value="labor">공임</option>
                      <option value="processing">후가공</option>
                      <option value="submaterial">부자재</option>
                      <option value="packaging">포장</option>
                      <option value="other">기타</option>
                    </select>
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => onUpdateItem(item.id, { unit: e.target.value })}
                      className="w-16 px-1.5 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[5px] text-center text-[12px] text-[#111827] dark:text-[#f8fafc]"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[#6b7280] dark:text-[#94a3b8] block mb-1">단가 (원)</span>
                  <ConfirmNumberInput
                    value={item.price}
                    min={0}
                    step={100}
                    emptyWhenZero={true}
                    onCommit={(nextVal) => onUpdateItem(item.id, { price: nextVal })}
                    buildConfirmOptions={(oldVal, nextVal) => ({
                      title: '원가 단가를 변경할까요?',
                      rows: [
                        { label: '항목명', value: item.name },
                        { label: '기존 단가', value: `${formatCurrency(oldVal)}원` },
                        { label: '변경할 단가', value: `${formatCurrency(nextVal)}원`, highlight: 'primary', large: true },
                      ],
                      confirmText: '확인하고 단가 변경',
                    })}
                    className="w-full text-right px-2 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[5px] font-semibold text-[#111827] dark:text-[#f8fafc] text-[12px] tabular-nums"
                  />
                </div>

                <div>
                  <span className="text-[#6b7280] dark:text-[#94a3b8] block mb-1">소요량</span>
                  <ConfirmNumberInput
                    value={item.qty}
                    min={0}
                    step={0.05}
                    emptyWhenZero={true}
                    onCommit={(nextVal) => onUpdateItem(item.id, { qty: nextVal })}
                    buildConfirmOptions={(oldVal, nextVal) => ({
                      title: '소요량을 변경할까요?',
                      rows: [
                        { label: '항목명', value: item.name },
                        { label: '기존 소요량', value: `${oldVal} ${item.unit}` },
                        { label: '변경할 소요량', value: `${nextVal} ${item.unit}`, highlight: 'primary', large: true },
                      ],
                      confirmText: '확인하고 소요량 변경',
                    })}
                    className="w-full text-right px-2 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[5px] font-semibold text-[#111827] dark:text-[#f8fafc] text-[12px] tabular-nums"
                  />
                </div>

                <div>
                  <span className="text-[#6b7280] dark:text-[#94a3b8] block mb-1 flex items-center justify-between">
                    <span>로스율</span>
                    {item.lossPercent > 0 && (
                      <span className="text-[10px] text-[#2563eb] font-bold">실소요 {effectiveQty.toFixed(2)}</span>
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    <ConfirmNumberInput
                      value={item.lossPercent}
                      min={0}
                      max={50}
                      step={1}
                      emptyWhenZero={true}
                      onCommit={(nextVal) => onUpdateItem(item.id, { lossPercent: nextVal })}
                      buildConfirmOptions={(oldVal, nextVal) => ({
                        title: '로스율(%)을 변경할까요?',
                        rows: [
                          { label: '항목명', value: item.name },
                          { label: '기존 로스율', value: `${oldVal}%` },
                          { label: '변경할 로스율', value: `${nextVal}%`, highlight: 'primary', large: true },
                        ],
                        confirmText: '확인하고 로스율 변경',
                      })}
                      className="w-full text-right px-2 py-1 bg-white dark:bg-[#0f172a] border border-[#d1d5db] dark:border-[#475569] rounded-[5px] font-semibold text-[#2563eb] dark:text-[#60a5fa] text-[12px] tabular-nums"
                    />
                    <Percent size={12} className="text-[#9ca3af]" />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-[#e5e7eb] dark:border-[#334155] tabular-nums">
                <span className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-medium">계산 금액:</span>
                <span className="text-[15px] font-extrabold text-[#111827] dark:text-[#f8fafc]">
                  {formatCurrency(subtotal)}원
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
