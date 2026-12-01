import React from 'react';
import { PRESETS, Preset } from '../presets';
import {
  Printer,
  Download,
  RotateCcw,
  Smartphone,
  ChevronDown,
  Menu,
} from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  selectedPresetId: string;
  currentAuthor?: string;
  onOpenSidebar: () => void;
  onSelectPreset: (preset: Preset) => void;
  onOpenPrintModal: () => void;
  onOpenMobileModal: () => void;
  onExportCSV: () => void;
  onReset: () => void;
  showCalculatorActions?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  selectedPresetId,
  currentAuthor,
  onOpenSidebar,
  onSelectPreset,
  onOpenPrintModal,
  onOpenMobileModal,
  onExportCSV,
  onReset,
  showCalculatorActions = true,
}) => {
  return (
    <header className="bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] border-b border-[#e5e7eb] dark:border-[#334155] shrink-0 z-20 transition-colors print:hidden">
      <div className="px-4 py-2.5 sm:px-7 flex items-center justify-between gap-3">
        {/* 좌측: 모바일 햄버거 버튼 + 현재 페이지 제목 */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="매장 목록 열기"
            className="lg:hidden w-8 h-8 inline-flex items-center justify-center rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#374151] dark:text-[#e2e8f0] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] shrink-0 cursor-pointer"
          >
            <Menu size={16} />
          </button>

          <div className="min-w-0">
            <h1 className="text-[15px] sm:text-[17px] font-extrabold tracking-[-0.025em] text-[#111827] dark:text-[#f8fafc] truncate flex items-center gap-2">
              <span>{title}</span>
              {currentAuthor && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#fdf0e8] text-[#944c27] border border-[#f0cbb4] shrink-0">
                  👤 작업자: {currentAuthor}
                </span>
              )}
            </h1>
            {subtitle && (
              <p className="hidden sm:block text-[12px] text-[#6b7280] dark:text-[#94a3b8] truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* 우측: store-ledger 스타일 정갈한 액션 버튼 그룹 */}
        <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 shrink-0">
          {/* 핸드폰(스마트폰) 모바일 접속 버튼 */}
          <button
            type="button"
            onClick={onOpenMobileModal}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white rounded-[6px] text-[12px] sm:text-[12.5px] font-semibold transition-colors cursor-pointer"
            title="스마트폰에서 접속할 수 있는 QR 코드 및 주소 보기"
          >
            <Smartphone size={14} />
            <span className="hidden sm:inline">핸드폰으로 보기</span>
            <span className="sm:hidden">모바일</span>
          </button>

          {showCalculatorActions && (
            <>
              {/* 샘플 프리셋 선택 드롭다운 (선택 시 2단계 의류 종류 디자인도 실시간 연동) */}
              <div className="hidden md:flex items-center gap-1.5 bg-[#f9fafb] dark:bg-[#162032] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] px-2.5 py-[5px] text-[12px] text-[#111827] dark:text-[#f8fafc]">
                <span className="font-semibold text-[#6b7280] dark:text-[#94a3b8]">샘플:</span>
                <select
                  aria-label="의류 샘플 프리셋 선택"
                  className="bg-transparent text-[12px] font-semibold text-[#111827] dark:text-[#f8fafc] focus:outline-none cursor-pointer"
                  value={selectedPresetId}
                  onChange={(e) => {
                    const found = PRESETS.find((p) => p.id === e.target.value);
                    if (found) onSelectPreset(found);
                  }}
                >
                  {selectedPresetId === '' && (
                    <option value="" disabled className="bg-white dark:bg-[#1e293b] text-[#6b7280]">
                      샘플 디자인 선택...
                    </option>
                  )}
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id} className="bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc]">
                      {p.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="text-[#6b7280]" />
              </div>

              {/* 견적서 인쇄 / PDF */}
              <button
                type="button"
                onClick={onOpenPrintModal}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-[6px] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[12px] sm:text-[12.5px] font-medium transition-colors cursor-pointer"
                title="정식 견적서 인쇄 또는 PDF 저장"
              >
                <Printer size={14} />
                <span className="hidden sm:inline">견적서 인쇄</span>
              </button>

              {/* 엑셀/CSV 다운로드 */}
              <button
                type="button"
                onClick={onExportCSV}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-[6px] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer"
                title="현재 견적 데이터 엑셀(CSV) 다운로드"
              >
                <Download size={14} />
                <span className="hidden md:inline">엑셀</span>
              </button>

              {/* 데이터 초기화 */}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center justify-center p-[6px] bg-white dark:bg-[#1e293b] hover:bg-[#fef2f2] dark:hover:bg-[#f87171]/15 text-[#6b7280] dark:text-[#94a3b8] hover:text-[#dc2626] border border-[#d1d5db] dark:border-[#475569] rounded-[6px] transition-colors cursor-pointer"
                title="기본값으로 초기화"
              >
                <RotateCcw size={13} />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
