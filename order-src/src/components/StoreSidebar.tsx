import React, { useMemo, useState } from 'react';
import { Store, StoreOrder } from '../types/store';
import { formatCurrency } from '../utils/calculator';
import { getStoreRegion, RegionFilter } from '../utils/storeRegion';
import lumieLogo from '../assets/lumie_logo.jpeg';

type SortMode = 'ko-first' | 'en-first' | 'amount-desc' | 'recent';

interface StoreSidebarProps {
  stores: Store[];
  orders: StoreOrder[];
  activeView: 'calculator' | 'monthly-profit' | 'store';
  activeStoreDashboardId: string | null;
  selectedStoreId: string | null;
  recentStoreIds: string[];
  isDark: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onToggleDark: () => void;
  onGoHome: () => void;
  onOpenMonthlyProfit: () => void;
  onOpenStoreDashboard: (storeId: string) => void;
  onAddStore: (name: string) => void;
  onRenameStore: (storeId: string) => void;
  onDeleteStore: (storeId: string) => void;
  onOpenMobileModal: () => void;
  onOpenPrintModal: () => void;
  onExportCSV: () => void;
}

// 한글/영문 정렬 헬퍼 (store-ledger 동일 방식)
const isKoreanFirst = (str: string) => /^[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(str.trim());

const formatCompactAmount = (amount: number): string => {
  if (amount <= 0) return '0원';
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(1).replace(/\.0$/, '')}억`;
  }
  if (amount >= 10000) {
    return `${Math.round(amount / 10000).toLocaleString()}만`;
  }
  return `${formatCurrency(amount)}원`;
};

export const StoreSidebar: React.FC<StoreSidebarProps> = ({
  stores,
  orders,
  activeView,
  activeStoreDashboardId,
  selectedStoreId,
  recentStoreIds,
  isDark,
  isOpenMobile,
  onCloseMobile,
  onToggleDark,
  onGoHome,
  onOpenMonthlyProfit,
  onOpenStoreDashboard,
  onAddStore,
  onRenameStore,
  onDeleteStore,
  onOpenMobileModal,
  onOpenPrintModal,
  onExportCSV,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithOrders, setOnlyWithOrders] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('ko-first');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>(null);

  const toggleRegionFilter = (region: 'hk' | 'tw') => {
    setRegionFilter((prev) => (prev === region ? null : region));
  };

  // 지역별 매장 수 자동 집계 (이름 앞 '홍콩' / '대만')
  const regionCounts = useMemo(() => {
    let hk = 0;
    let tw = 0;
    stores.forEach((s) => {
      const r = getStoreRegion(s.name);
      if (r === 'hk') hk += 1;
      else if (r === 'tw') tw += 1;
    });
    return { hk, tw };
  }, [stores]);

  // 새 매장 추가 모달 상태
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');

  // 매장별 주문 수량 / 금액 / 건수 집계
  const storeStatsMap = useMemo(() => {
    const map = new Map<string, { totalQty: number; totalAmount: number; orderCount: number; latestDate: string }>();
    orders.forEach((o) => {
      const prev = map.get(o.storeId) || { totalQty: 0, totalAmount: 0, orderCount: 0, latestDate: '' };
      prev.totalQty += o.quantity || 0;
      prev.totalAmount += (o.unitPrice || 0) * (o.quantity || 0);
      prev.orderCount += 1;
      if (o.orderDate > prev.latestDate) prev.latestDate = o.orderDate;
      map.set(o.storeId, prev);
    });
    return map;
  }, [orders]);

  // 필터 및 정렬 적용된 매장 리스트
  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = stores.filter((s) => {
      if (regionFilter && getStoreRegion(s.name) !== regionFilter) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      if (onlyWithOrders) {
        const st = storeStatsMap.get(s.id);
        if (!st || st.orderCount === 0) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortMode === 'amount-desc') {
        const amtA = storeStatsMap.get(a.id)?.totalAmount || 0;
        const amtB = storeStatsMap.get(b.id)?.totalAmount || 0;
        if (amtB !== amtA) return amtB - amtA;
        return a.name.localeCompare(b.name, 'ko');
      }
      if (sortMode === 'recent') {
        const idxA = recentStoreIds.indexOf(a.id);
        const idxB = recentStoreIds.indexOf(b.id);
        const rankA = idxA === -1 ? 9999 : idxA;
        const rankB = idxB === -1 ? 9999 : idxB;
        if (rankA !== rankB) return rankA - rankB;
        return a.name.localeCompare(b.name, 'ko');
      }
      if (sortMode === 'en-first') {
        const aKo = isKoreanFirst(a.name);
        const bKo = isKoreanFirst(b.name);
        if (aKo !== bKo) return aKo ? 1 : -1;
        return a.name.localeCompare(b.name, 'en');
      }
      // default: ko-first (가나다 -> ABC)
      const aKo = isKoreanFirst(a.name);
      const bKo = isKoreanFirst(b.name);
      if (aKo !== bKo) return aKo ? -1 : 1;
      return a.name.localeCompare(b.name, 'ko');
    });

    return list;
  }, [stores, regionFilter, searchQuery, onlyWithOrders, sortMode, storeStatsMap, recentStoreIds]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStoreName.trim();
    if (!trimmed) return;
    onAddStore(trimmed);
    setNewStoreName('');
    setIsAddModalOpen(false);
  };

  return (
    <>
      {/* 모바일 사이드바 오버레이 */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-[#0f172a]/45 z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* 좌측 세로 고정 사이드바 (2. 매장별 입출금 관리와 동일한 레이아웃·스타일) */}
      <aside
        aria-label="매장 목록 및 탐색"
        className={`fixed inset-y-0 left-0 z-50 lg:static w-[276px] min-w-[276px] h-screen bg-white dark:bg-[#1e293b] border-r border-[#e5e7eb] dark:border-[#334155] flex flex-col transition-transform duration-200 print:hidden ${
          isOpenMobile ? 'translate-x-0 shadow-[0_8px_24px_rgba(15,23,42,0.18)]' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* 1. 상단 브랜드 헤더 */}
        <div className="px-4 pt-4 pb-3 border-b border-[#e5e7eb] dark:border-[#334155]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[8px] overflow-hidden border border-[#e5e7eb] dark:border-[#334155] shrink-0 bg-white">
                <img
                  src={lumieLogo}
                  alt="LUMIE"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[17px] font-extrabold tracking-[-0.025em] text-[#111827] dark:text-[#f8fafc] leading-tight truncate">
                  루미 발주 관리
                </div>
                <div className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] mt-[1px] truncate">
                  의류 단가 · 매장별 발주
                </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onToggleDark}
                title="다크/라이트 모드 전환"
                aria-label="테마 전환"
                className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[15px] text-[#6b7280] dark:text-[#94a3b8] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-[#f8fafc] transition-colors cursor-pointer"
              >
                <span>{isDark ? '☀️' : '🌙'}</span>
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                title="메뉴 닫기"
                aria-label="메뉴 닫기"
                className="lg:hidden w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[15px] text-[#6b7280] dark:text-[#94a3b8] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-[#f8fafc] transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {/* 2. 상단 네비게이션 버튼 (전체 현황 / 월별 당기 순이익 / 새 매장 추가) */}
        <div className="px-3 pt-3 pb-2.5 border-b border-[#e5e7eb] dark:border-[#334155] flex flex-col gap-[7px]">
          <button
            type="button"
            onClick={() => {
              onGoHome();
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-[9px] rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
              activeView === 'calculator'
                ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white'
                : 'bg-transparent text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348]'
            }`}
          >
            <span>전체 현황 (단가 계산기)</span>
          </button>

          {/* 전체 현황 바로 아래: 같은 짙은색 월별 당기 순이익(디자인별) 버튼 */}
          <button
            type="button"
            onClick={() => {
              onOpenMonthlyProfit();
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-[9px] rounded-[6px] text-[13px] font-semibold transition-colors cursor-pointer ${
              activeView === 'monthly-profit'
                ? 'bg-[#0f172a] dark:bg-[#2563eb] text-white ring-2 ring-[#2563eb]/40 dark:ring-[#93c5fd]/40'
                : 'bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white'
            }`}
          >
            <span>월별 당기 순이익 (디자인별)</span>
            <span className="text-[11px] bg-white/20 px-1.5 py-[1px] rounded-full font-bold">
              손익표
            </span>
          </button>

          {/* 홍콩(빨간색) / 대만(파란색) 지역 필터 버튼 (미선택 시 전 매장 표시) */}
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="지역별 매장 필터">
            <button
              type="button"
              onClick={() => toggleRegionFilter('hk')}
              aria-pressed={regionFilter === 'hk'}
              title="홍콩 매장만 보기 (다시 누르면 전 매장)"
              className={`flex items-center justify-between px-2.5 py-[7px] rounded-[6px] border text-[12.5px] font-bold transition-all cursor-pointer ${
                regionFilter === 'hk'
                  ? 'bg-[#dc2626] border-[#b91c1c] text-white shadow-[0_2px_8px_rgba(220,38,38,0.28)]'
                  : 'bg-[#fef2f2] hover:bg-[#fee2e2] dark:bg-[#dc2626]/15 dark:hover:bg-[#dc2626]/25 border-[#fca5a5] dark:border-[#ef4444]/40 text-[#dc2626] dark:text-[#f87171]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    regionFilter === 'hk' ? 'bg-white' : 'bg-[#dc2626] dark:bg-[#ef4444]'
                  }`}
                />
                <span>홍콩</span>
              </span>
              <span
                className={`text-[11px] font-bold px-1.5 py-[1px] rounded-full tabular-nums ${
                  regionFilter === 'hk'
                    ? 'bg-white/25 text-white'
                    : 'bg-[#fee2e2] dark:bg-[#ef4444]/25 text-[#b91c1c] dark:text-[#fca5a5]'
                }`}
              >
                {regionCounts.hk}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleRegionFilter('tw')}
              aria-pressed={regionFilter === 'tw'}
              title="대만 매장만 보기 (다시 누르면 전 매장)"
              className={`flex items-center justify-between px-2.5 py-[7px] rounded-[6px] border text-[12.5px] font-bold transition-all cursor-pointer ${
                regionFilter === 'tw'
                  ? 'bg-[#2563eb] border-[#1d4ed8] text-white shadow-[0_2px_8px_rgba(37,99,235,0.28)]'
                  : 'bg-[#eff6ff] hover:bg-[#dbeafe] dark:bg-[#2563eb]/15 dark:hover:bg-[#2563eb]/25 border-[#93c5fd] dark:border-[#3b82f6]/40 text-[#2563eb] dark:text-[#60a5fa]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    regionFilter === 'tw' ? 'bg-white' : 'bg-[#2563eb] dark:bg-[#3b82f6]'
                  }`}
                />
                <span>대만</span>
              </span>
              <span
                className={`text-[11px] font-bold px-1.5 py-[1px] rounded-full tabular-nums ${
                  regionFilter === 'tw'
                    ? 'bg-white/25 text-white'
                    : 'bg-[#dbeafe] dark:bg-[#3b82f6]/25 text-[#1d4ed8] dark:text-[#93c5fd]'
                }`}
              >
                {regionCounts.tw}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] hover:bg-[#f3f4f6] dark:bg-[#162032] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-semibold transition-colors cursor-pointer"
          >
            + 새 매장 추가
          </button>
        </div>

        {/* 3. 검색 / 필터 / 정렬 컨트롤 */}
        <div className="px-3 py-2.5 border-b border-[#e5e7eb] dark:border-[#334155] flex flex-col gap-2">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="매장명 검색..."
              autoComplete="off"
              className="w-full py-[7px] pl-2.5 pr-7 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-[#f5f7fa] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] placeholder-[#6b7280] dark:placeholder-[#94a3b8] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white dark:focus:bg-[#1e293b] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="검색어 지우기"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[12px] text-[#6b7280] hover:text-[#111827] dark:hover:text-white px-1 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <label className="inline-flex items-center gap-[5px] text-[12px] text-[#374151] dark:text-[#e2e8f0] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyWithOrders}
                onChange={(e) => setOnlyWithOrders(e.target.checked)}
                className="rounded cursor-pointer accent-[#1e293b] dark:accent-[#3b82f6]"
              />
              <span>발주 있는 매장만</span>
            </label>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="매장 정렬 기준"
              className="text-[11.5px] py-1 px-[7px] rounded-[5px] border border-[#d1d5db] dark:border-[#475569] bg-[#f5f7fa] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] cursor-pointer outline-none"
            >
              <option value="ko-first">가나다 → ABC</option>
              <option value="en-first">ABC → 가나다</option>
              <option value="amount-desc">발주액 높은순</option>
              <option value="recent">최근 선택순</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8] font-semibold">
              {regionFilter
                ? `${regionFilter === 'hk' ? '홍콩' : '대만'} ${filteredStores.length}개 / 전체 ${stores.length}개`
                : searchQuery || onlyWithOrders
                ? `검색 ${filteredStores.length}개 / 전체 ${stores.length}개`
                : `전체 ${stores.length}개 매장`}
            </span>
            <span
              className="inline-flex items-center gap-[5px] text-[11px] font-semibold text-[#6b7280] dark:text-[#94a3b8] px-[7px] py-[2px] rounded-full bg-[#f5f7fa] dark:bg-[#0f172a] border border-[#e5e7eb] dark:border-[#334155]"
              title="브라우저에 자동 저장됩니다"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              <span>자동 저장</span>
            </span>
          </div>
        </div>

        {/* 4. 세로 일직선 매장 목록 (바로 클릭해서 매장별 대시보드 보기) */}
        <div className="flex-1 overflow-y-auto px-2.5 pt-2 pb-3.5 flex flex-col gap-1 custom-scrollbar" role="list">
          {filteredStores.length === 0 ? (
            <div className="py-10 px-3 text-center text-[12.5px] text-[#6b7280] dark:text-[#94a3b8]">
              {searchQuery
                ? '일치하는 매장이 없습니다.'
                : regionFilter === 'hk'
                ? '홍콩 매장이 없습니다.'
                : regionFilter === 'tw'
                ? '대만 매장이 없습니다.'
                : '등록된 매장이 없습니다.'}
            </div>
          ) : (
            filteredStores.map((store) => {
              const stats = storeStatsMap.get(store.id) || {
                totalQty: 0,
                totalAmount: 0,
                orderCount: 0,
                latestDate: '',
              };
              const isViewingDashboard = activeView === 'store' && activeStoreDashboardId === store.id;
              const isSelectedTarget = activeView === 'calculator' && selectedStoreId === store.id;
              const region = getStoreRegion(store.name);

              const regionBorderClass =
                region === 'hk'
                  ? isViewingDashboard
                    ? 'border-l-[3px] border-l-[#fca5a5]'
                    : 'border-l-[3px] border-l-[#dc2626]'
                  : region === 'tw'
                  ? isViewingDashboard
                    ? 'border-l-[3px] border-l-[#93c5fd]'
                    : 'border-l-[3px] border-l-[#2563eb]'
                  : '';

              const regionBgClass = isViewingDashboard
                ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white font-semibold border-transparent'
                : isSelectedTarget
                ? region === 'hk'
                  ? 'bg-[#fef2f2] dark:bg-[#dc2626]/20 text-[#b91c1c] dark:text-[#fca5a5] font-semibold border-[#fca5a5] dark:border-[#ef4444]/40'
                  : region === 'tw'
                  ? 'bg-[#eff6ff] dark:bg-[#2563eb]/20 text-[#1d4ed8] dark:text-[#93c5fd] font-semibold border-[#93c5fd] dark:border-[#3b82f6]/40'
                  : 'bg-[#f3f4f6] dark:bg-[#263348] text-[#111827] dark:text-[#f8fafc] font-semibold border-[#d1d5db] dark:border-[#475569]'
                : region === 'hk'
                ? 'bg-transparent text-[#b91c1c] dark:text-[#fca5a5] border-transparent hover:bg-[#fef2f2] dark:hover:bg-[#dc2626]/15'
                : region === 'tw'
                ? 'bg-transparent text-[#1d4ed8] dark:text-[#93c5fd] border-transparent hover:bg-[#eff6ff] dark:hover:bg-[#2563eb]/15'
                : 'bg-transparent text-[#111827] dark:text-[#f8fafc] border-transparent hover:bg-[#f3f4f6] dark:hover:bg-[#263348]';

              return (
                <div
                  key={store.id}
                  role="listitem"
                  className="group relative flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenStoreDashboard(store.id);
                      onCloseMobile();
                    }}
                    className={`w-full text-left px-[11px] py-[9px] rounded-[6px] border transition-colors cursor-pointer flex items-center justify-between gap-2 text-[13px] ${regionBgClass} ${regionBorderClass}`}
                  >
                    <div className="min-w-0 flex flex-col">
                      <span className="truncate flex items-center gap-1.5 font-semibold">
                        {region === 'hk' && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isViewingDashboard
                                ? 'bg-[#f87171] ring-1 ring-white/80'
                                : 'bg-[#dc2626] dark:bg-[#ef4444]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        {region === 'tw' && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isViewingDashboard
                                ? 'bg-[#60a5fa] ring-1 ring-white/80'
                                : 'bg-[#2563eb] dark:bg-[#3b82f6]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{store.name}</span>
                      </span>
                      <span
                        className={`text-[11px] truncate ${
                          isViewingDashboard
                            ? 'text-white/75'
                            : 'text-[#6b7280] dark:text-[#94a3b8]'
                        }`}
                      >
                        {stats.orderCount > 0
                          ? `총 ${stats.totalQty.toLocaleString()}장 · ${stats.orderCount}건`
                          : '주문 내역 없음'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[11.5px] font-semibold tabular-nums whitespace-nowrap px-1.5 py-[2px] rounded-full ${
                          isViewingDashboard
                            ? 'bg-white/20 text-white'
                            : stats.totalAmount > 0
                            ? 'text-[#2563eb] bg-[#eef2ff] dark:text-[#60a5fa] dark:bg-[#3b82f6]/15'
                            : 'text-[#059669] bg-[#ecfdf5] dark:text-[#34d399] dark:bg-[#34d399]/15'
                        }`}
                      >
                        {stats.totalAmount > 0 ? formatCompactAmount(stats.totalAmount) : '0원'}
                      </span>
                    </div>
                  </button>

                  {/* 호버 시 상호 변경 / 삭제 미니 버튼 */}
                  <div className="opacity-0 group-hover:opacity-100 absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRenameStore(store.id);
                      }}
                      title="상호(매장명) 변경"
                      aria-label="상호 변경"
                      className={`w-5 h-5 rounded flex items-center justify-center text-[11px] cursor-pointer ${
                        isViewingDashboard
                          ? 'bg-[#0f172a]/70 text-white hover:bg-[#2563eb]'
                          : 'bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] text-[#6b7280] hover:text-[#2563eb] hover:bg-[#eff6ff]'
                      }`}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteStore(store.id);
                      }}
                      title="매장 삭제"
                      aria-label="매장 삭제"
                      className={`w-5 h-5 rounded flex items-center justify-center text-[11px] cursor-pointer ${
                        isViewingDashboard
                          ? 'bg-[#0f172a]/70 text-white hover:bg-red-600'
                          : 'bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] text-[#6b7280] hover:text-[#dc2626] hover:bg-[#fef2f2]'
                      }`}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 5. 사이드바 하단 푸터 액션 (3등분 버튼 - store-ledger 동일) */}
        <div className="px-3 py-2.5 border-t border-[#e5e7eb] dark:border-[#334155] grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onOpenMobileModal}
            title="스마트폰 QR 접속 및 바로가기"
            className="py-[5px] px-2 text-[12px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition-colors cursor-pointer truncate"
          >
            📱 모바일
          </button>
          <button
            type="button"
            onClick={onOpenPrintModal}
            title="정식 견적서 인쇄 / PDF"
            className="py-[5px] px-2 text-[12px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition-colors cursor-pointer truncate"
          >
            인쇄
          </button>
          <button
            type="button"
            onClick={onExportCSV}
            title="엑셀(CSV) 내보내기"
            className="py-[5px] px-2 text-[12px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition-colors cursor-pointer truncate"
          >
            엑셀
          </button>
        </div>
      </aside>

      {/* 새 매장 추가 모달 (store-ledger #storeModal 동일 스타일) */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-[200] bg-[#0f172a]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] rounded-[14px] w-full max-w-[400px] p-5 shadow-[0_8px_24px_rgba(15,23,42,0.12)] animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[16px] font-bold text-[#111827] dark:text-[#f8fafc]">
                새 매장 추가
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[#6b7280] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                aria-label="닫기"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">
                  매장명 <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  placeholder="예: 홍콩 IHTI, 대만 타이베이점"
                  required
                  autoFocus
                  className="w-full px-2.5 py-2 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
                />
              </div>
              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 text-[13px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#111827] dark:text-[#f8fafc] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-[13px] font-semibold rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white cursor-pointer"
                >
                  추가
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
