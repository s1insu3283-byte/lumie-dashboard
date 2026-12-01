import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface ConfirmRow {
  label: string;
  value: string;
  sub?: string;
  highlight?: 'primary' | 'danger' | 'success' | 'default';
  large?: boolean;
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  rows?: ConfirmRow[];
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within ConfirmProvider');
  }
  return ctx.confirm;
};

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((result: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setOptions(opts);
    });
  }, []);

  const handleClose = useCallback((result: boolean) => {
    setOptions(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  }, []);

  // ESC로 취소, Enter로 확인
  useEffect(() => {
    if (!options) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options, handleClose]);

  const getValueColor = (highlight?: ConfirmRow['highlight']) => {
    switch (highlight) {
      case 'primary':
        return 'text-[#2563eb] dark:text-[#60a5fa]';
      case 'danger':
        return 'text-[#dc2626] dark:text-[#f87171]';
      case 'success':
        return 'text-[#059669] dark:text-[#34d399]';
      default:
        return 'text-[#111827] dark:text-[#f8fafc]';
    }
  };

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}

      {options && (
        <div
          className="fixed inset-0 z-[260] bg-[#0f172a]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => handleClose(false)}
        >
          <div
            className="bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] rounded-[14px] w-full max-w-[460px] p-5 shadow-[0_12px_32px_rgba(15,23,42,0.22)] animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모달 헤더 (store-ledger #confirmModal 동일 스타일) */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {options.danger ? (
                  <AlertTriangle size={18} className="text-[#dc2626] dark:text-[#f87171] shrink-0" />
                ) : (
                  <CheckCircle2 size={18} className="text-[#2563eb] dark:text-[#60a5fa] shrink-0" />
                )}
                <h3 className="text-[16px] font-bold text-[#111827] dark:text-[#f8fafc]">
                  {options.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleClose(false)}
                aria-label="닫기"
                className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[#6b7280] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {options.message && (
              <p className="text-[13px] text-[#6b7280] dark:text-[#94a3b8] mb-3.5 leading-relaxed">
                {options.message}
              </p>
            )}

            {/* 변경 내용 요약 박스 (store-ledger .confirm-summary 동일 스타일) */}
            {options.rows && options.rows.length > 0 && (
              <div
                className={`rounded-[10px] p-3.5 mb-4 border flex flex-col gap-2 ${
                  options.danger
                    ? 'border-[#dc2626]/40 bg-[#fef2f2] dark:bg-[#f87171]/10'
                    : 'border-[#e5e7eb] dark:border-[#334155] bg-[#f9fafb] dark:bg-[#162032]'
                }`}
              >
                {options.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-baseline justify-between gap-3 text-[13px]"
                  >
                    <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold whitespace-nowrap">
                      {row.label}
                    </span>
                    <div className="text-right tabular-nums break-words">
                      <span
                        className={`font-bold ${row.large ? 'text-[16px]' : 'text-[13px]'} ${getValueColor(
                          row.highlight
                        )}`}
                      >
                        {row.value}
                      </span>
                      {row.sub && (
                        <span className="block text-[11.5px] font-medium text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
                          {row.sub}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 하단 액션 버튼 */}
            <div className="flex items-center justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="px-3.5 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-medium transition-colors cursor-pointer"
              >
                {options.cancelText || '취소 (다시 입력)'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => handleClose(true)}
                className={`px-4 py-2 rounded-[6px] text-white text-[13px] font-semibold transition-colors cursor-pointer ${
                  options.danger
                    ? 'bg-[#dc2626] hover:bg-[#b91c1c]'
                    : 'bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb]'
                }`}
              >
                {options.confirmText || '확인하고 변경'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};
