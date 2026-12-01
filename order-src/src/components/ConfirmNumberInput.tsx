import React, { useEffect, useRef, useState } from 'react';
import { ConfirmOptions, useConfirm } from './ConfirmModal';

interface ConfirmNumberInputProps {
  value: number;
  onCommit: (nextValue: number) => void;
  buildConfirmOptions: (oldValue: number, nextValue: number) => ConfirmOptions;
  min?: number;
  max?: number;
  step?: number | string;
  placeholder?: string;
  className?: string;
  emptyWhenZero?: boolean;
  integer?: boolean;
  ariaLabel?: string;
}

/**
 * 숫자 입력 시 타이핑 중에는 자유롭게 입력하고,
 * 입력 완료(Enter 또는 포커스 해제) 시 숫자가 변경되었으면
 * 반드시 ConfirmModal로 한 번 더 확인 후 반영하는 안전한 숫자 입력 컴포넌트입니다.
 * 취소 시 기존 값으로 자동 복원됩니다.
 */
export const ConfirmNumberInput: React.FC<ConfirmNumberInputProps> = ({
  value,
  onCommit,
  buildConfirmOptions,
  min = 0,
  max,
  placeholder = '0',
  className = '',
  emptyWhenZero = false,
  integer = false,
  ariaLabel,
}) => {
  const confirm = useConfirm();
  const formatDisplay = (v: number) => (emptyWhenZero && v === 0 ? '' : String(v));

  const [draft, setDraft] = useState<string>(() => formatDisplay(value));
  const isConfirmingRef = useRef(false);

  // 외부 value가 바뀔 때(예: 다른 의류 선택 등) 입력값 동기화
  useEffect(() => {
    if (!isConfirmingRef.current) {
      setDraft(formatDisplay(value));
    }
  }, [value, emptyWhenZero]);

  const attemptCommit = async () => {
    if (isConfirmingRef.current) return;

    const raw = draft.trim();
    let parsed = raw === '' ? 0 : integer ? parseInt(raw, 10) : parseFloat(raw);
    if (Number.isNaN(parsed)) parsed = value;
    if (min !== undefined && parsed < min) parsed = min;
    if (max !== undefined && parsed > max) parsed = max;

    // 값이 바뀌지 않았으면 그대로 포맷 정리
    if (parsed === value) {
      setDraft(formatDisplay(value));
      return;
    }

    isConfirmingRef.current = true;
    try {
      const ok = await confirm(buildConfirmOptions(value, parsed));
      if (ok) {
        onCommit(parsed);
        setDraft(formatDisplay(parsed));
      } else {
        // 취소 시 원래 숫자로 복구
        setDraft(formatDisplay(value));
      }
    } finally {
      isConfirmingRef.current = false;
    }
  };

  return (
    <input
      type="number"
      min={min}
      max={max}
      step="any"
      value={draft}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        void attemptCommit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.currentTarget as HTMLInputElement).blur();
        } else if (e.key === 'Escape') {
          setDraft(formatDisplay(value));
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      className={className}
    />
  );
};
