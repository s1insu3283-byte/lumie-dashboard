import React, { useState } from 'react';
import { Smartphone, X, Copy, Check, Wifi, QrCode } from 'lucide-react';

interface MobileConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  networkUrl: string;
}

export const MobileConnectModal: React.FC<MobileConnectModalProps> = ({
  isOpen,
  onClose,
  networkUrl,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(networkUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(networkUrl)}`;

  return (
    <div
      className="fixed inset-0 z-[200] overflow-y-auto bg-[#0f172a]/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1e293b] rounded-[14px] max-w-md w-full shadow-[0_12px_32px_rgba(15,23,42,0.25)] border border-[#e5e7eb] dark:border-[#334155] overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-[#1e293b] dark:bg-[#0f172a] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone size={18} />
            <h3 className="font-bold text-[14px]">핸드폰(스마트폰)에서 대시보드 보기</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-white/80 hover:text-white rounded-[6px] transition cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-5 text-center space-y-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef2ff] dark:bg-[#3b82f6]/15 text-[#2563eb] dark:text-[#60a5fa] text-[12px] font-semibold mb-2">
              <QrCode size={13} />
              <span>카메라로 QR 코드 스캔</span>
            </span>
            <p className="text-[12.5px] text-[#6b7280] dark:text-[#94a3b8]">
              스마트폰 기본 카메라로 아래 QR 코드를 비추면 즉시 대시보드가 열립니다.
            </p>
          </div>

          <div className="inline-block p-3.5 bg-white rounded-[12px] border border-[#e5e7eb] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
            <img
              src={qrImageUrl}
              alt="모바일 접속 QR 코드"
              className="w-44 h-44 block mx-auto rounded-[6px]"
            />
          </div>

          <div className="bg-[#f9fafb] dark:bg-[#162032] p-3 rounded-[8px] border border-[#e5e7eb] dark:border-[#334155] flex items-center justify-between gap-2">
            <div className="text-left overflow-hidden">
              <span className="text-[10.5px] font-semibold text-[#6b7280] dark:text-[#94a3b8] block">
                스마트폰 브라우저 주소창 입력
              </span>
              <span className="text-[13px] font-bold text-[#2563eb] dark:text-[#60a5fa] truncate block">
                {networkUrl}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] rounded-[6px] text-[12px] font-semibold border border-[#d1d5db] dark:border-[#475569] flex items-center gap-1 hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition shrink-0 cursor-pointer"
            >
              {copied ? <Check size={14} className="text-[#059669]" /> : <Copy size={14} />}
              <span>{copied ? '복사됨' : '복사'}</span>
            </button>
          </div>

          <div className="text-left bg-[#f9fafb] dark:bg-[#162032] border border-[#e5e7eb] dark:border-[#334155] rounded-[8px] p-3.5 text-[12px] text-[#374151] dark:text-[#e2e8f0] space-y-1.5">
            <div className="font-bold text-[#111827] dark:text-[#f8fafc]">
              📱 핸드폰 바탕화면에 앱 아이콘 만드는 법
            </div>
            <p className="leading-relaxed text-[11.5px] text-[#6b7280] dark:text-[#94a3b8]">
              • <strong>아이폰(Safari)</strong>: 하단 <strong>공유 아이콘(⎋)</strong> 터치 → <strong>'홈 화면에 추가'</strong><br />
              • <strong>갤럭시(Chrome)</strong>: 우측 상단 <strong>메뉴(⋮)</strong> 터치 → <strong>'홈 화면에 추가'</strong>
            </p>
          </div>

          <div className="text-left bg-[#ecfdf5] dark:bg-[#34d399]/10 border border-[#a7f3d0] dark:border-[#34d399]/30 rounded-[8px] p-3 text-[12px] text-[#059669] dark:text-[#34d399] space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Wifi size={13} />
              <span>공식 영구 인터넷 배포 (24시간 접속 가능)</span>
            </div>
            <p className="leading-relaxed text-[11.5px] opacity-90">
              Wi-Fi뿐만 아니라 <strong>LTE / 5G 모바일 데이터</strong>에서도 언제 어디서나 열립니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-[8px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white font-semibold text-[13px] transition cursor-pointer"
          >
            확인 및 닫기
          </button>
        </div>
      </div>
    </div>
  );
};
