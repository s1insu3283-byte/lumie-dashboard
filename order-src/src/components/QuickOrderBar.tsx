import React, { useState, useMemo, useEffect } from 'react';
import { Store, Garment, StoreOrder, ColorVariant } from '../types/store';
import { formatCurrency } from '../utils/calculator';
import { getColorTheme } from '../utils/colorTheme';
import { getStoreRegion } from '../utils/storeRegion';
import { GarmentIcon } from './GarmentIcon';
import { getGarmentMeta } from '../utils/garmentType';
import {
  NewArrivalItemMedia,
  ResolvedPhoto,
  findMatchingNewArrival,
  resolveDesignMainPhoto,
  resolveColorPhoto,
} from '../utils/newArrivalMedia';
import { useConfirm } from './ConfirmModal';
import {
  Building2,
  Search,
  ArrowRight,
  CheckCircle2,
  Plus,
  ExternalLink,
  Layers,
  ChevronDown,
  Sparkles,
  Pencil,
  Camera,
  ZoomIn,
  X,
  Star,
} from 'lucide-react';

interface QuickOrderBarProps {
  stores: Store[];
  selectedStoreId: string | null;
  onSelectStore: (storeId: string) => void;
  onAddStore: (name: string) => void;
  onRenameStore?: (storeId: string) => void;
  onDeleteStore: (storeId: string) => void;
  onOpenStoreDashboard: (storeId: string) => void;

  garments: Garment[];
  newArrivals?: NewArrivalItemMedia[];
  selectedGarmentId: string | null;
  garmentOrderQtyMap: Record<string, number>; // 디자인별 전체 매장 누적 주문 수량
  onSelectGarment: (garmentId: string) => void;
  onDeleteGarment: (garmentId: string) => void;
  onOpenNewArrivals: (garmentId?: string | null, tab?: 'spec' | 'media' | 'cost') => void;

  currentUnitPrice: number; // 실시간 1벌 공급 단가
  colorVariants: ColorVariant[]; // 색상 및 수량 리스트
  onUpdateColorQty: (variantId: string, qty: number) => void;

  onApplyBatchOrdersToStore: (
    orders: Array<Omit<StoreOrder, 'id'>>,
    openDashboardImmediately: boolean
  ) => void;

  activeColor: string;
  onSelectColor: (color: string) => void;

  recentStoreIds: string[];
  onSelectStoreWithRecent: (storeId: string) => void;
  currentAuthor: string;
}

export const QuickOrderBar: React.FC<QuickOrderBarProps> = ({
  stores,
  selectedStoreId,
  onAddStore,
  onRenameStore,
  onDeleteStore,
  onOpenStoreDashboard,

  garments,
  newArrivals = [],
  selectedGarmentId,
  garmentOrderQtyMap,
  onSelectGarment,
  onDeleteGarment,
  onOpenNewArrivals,

  currentUnitPrice,
  colorVariants,
  onUpdateColorQty,
  onApplyBatchOrdersToStore,

  activeColor,
  onSelectColor,

  recentStoreIds,
  onSelectStoreWithRecent,
  currentAuthor,
}) => {
  const confirm = useConfirm();

  // 1단계 매장 검색 및 추가 폼 상태
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [showAddStore, setShowAddStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [showAllStores, setShowAllStores] = useState(false);

  // 2단계 디자인 검색 상태 (신규 의류 등록은 1번 신상 대시보드에서 일원화 관리)
  const [garmentSearchQuery, setGarmentSearchQuery] = useState('');

  // 토스트 메시지 상태
  const [appliedToast, setAppliedToast] = useState<string | null>(null);

  // 3단계 신상 메인 사진 보기 모드 ('main' 기본값, 선택 색상에 별도 사진이 있을 때 전환 가능) + 확대 모달
  const [photoViewMode, setPhotoViewMode] = useState<'main' | 'color'>('main');
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    dataUrl: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const activeStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const activeGarment = garments.find((g) => g.id === selectedGarmentId) || garments[0];

  // 2단계 디자인이 바뀌면 3단계 미리보기를 항상 '신상 메인 사진'으로 초기화
  useEffect(() => {
    setPhotoViewMode('main');
  }, [activeGarment?.id]);

  // ESC 키로 사진 확대 모달 닫기
  useEffect(() => {
    if (!zoomedPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPhoto]);

  // 2단계 칩 및 3단계 미리보기용 디자인별 메인 사진 맵
  const garmentMainPhotoMap = useMemo(() => {
    const map: Record<string, ResolvedPhoto | null> = {};
    for (const g of garments) {
      const matched = findMatchingNewArrival(newArrivals, g);
      map[g.id] = resolveDesignMainPhoto(matched);
    }
    return map;
  }, [garments, newArrivals]);

  const activeNewArrival = useMemo(
    () => findMatchingNewArrival(newArrivals, activeGarment),
    [newArrivals, activeGarment]
  );
  const activeMainPhoto = useMemo(
    () => resolveDesignMainPhoto(activeNewArrival),
    [activeNewArrival]
  );
  const effectiveActiveColor = activeColor || colorVariants[0]?.color || '';
  const activeColorPhoto = useMemo(
    () => resolveColorPhoto(activeNewArrival, effectiveActiveColor),
    [activeNewArrival, effectiveActiveColor]
  );
  const hasDistinctColorPhoto = Boolean(
    activeColorPhoto &&
      activeMainPhoto &&
      activeColorPhoto.dataUrl !== activeMainPhoto.dataUrl
  );
  const displayedPhoto: ResolvedPhoto | null =
    photoViewMode === 'color' && hasDistinctColorPhoto
      ? activeColorPhoto
      : activeMainPhoto;

  // 총합산 수량 및 총합산 금액
  const totalQuantity = colorVariants.reduce((sum, cv) => sum + (cv.qty || 0), 0);
  const totalGrandAmount = totalQuantity * currentUnitPrice;

  // 현재 활성화된 색상 테마 (글씨 색상, 배경 틴트 등)
  const activeColorTheme = getColorTheme(activeColor || (colorVariants[0]?.color ?? '블랙'));

  // 1단계: 최근 검색/선택한 거래처 5개 추출 로직
  const visibleStores = useMemo(() => {
    const trimmed = storeSearchQuery.trim().toLowerCase();

    if (trimmed) {
      return stores.filter((s) => s.name.toLowerCase().includes(trimmed)).slice(0, 5);
    }

    if (showAllStores) {
      return stores;
    }

    const ordered: Store[] = [];
    const usedIds = new Set<string>();

    for (const rid of recentStoreIds) {
      const match = stores.find((s) => s.id === rid);
      if (match && !usedIds.has(match.id)) {
        ordered.push(match);
        usedIds.add(match.id);
        if (ordered.length >= 5) break;
      }
    }

    if (ordered.length < 5) {
      for (const s of stores) {
        if (!usedIds.has(s.id)) {
          ordered.push(s);
          usedIds.add(s.id);
          if (ordered.length >= 5) break;
        }
      }
    }

    return ordered;
  }, [stores, storeSearchQuery, showAllStores, recentStoreIds]);

  // 2단계: 디자인명 / 카테고리 검색 필터링
  const visibleGarments = useMemo(() => {
    const trimmed = garmentSearchQuery.trim().toLowerCase();
    if (!trimmed) return garments;
    return garments.filter((g) => {
      const meta = getGarmentMeta(g.name);
      return (
        g.name.toLowerCase().includes(trimmed) ||
        meta.label.toLowerCase().includes(trimmed)
      );
    });
  }, [garments, garmentSearchQuery]);

  const handleStoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    onAddStore(newStoreName.trim());
    setNewStoreName('');
    setShowAddStore(false);
  };

  const handleApplyAllColors = async (openDashboardImmediately: boolean) => {
    if (!activeStore) {
      alert('주문을 적용할 거래처(매장)를 먼저 선택해 주세요.');
      return;
    }
    if (!activeGarment) {
      alert('주문할 의류 종류를 선택해 주세요.');
      return;
    }
    const validVariants = colorVariants.filter((cv) => cv.qty > 0);
    if (validVariants.length === 0 || totalQuantity <= 0) {
      alert('색상별 주문 수량을 1장 이상 입력해 주세요.');
      return;
    }

    const colorBreakdown = validVariants
      .map((cv) => `${cv.color} ${cv.qty.toLocaleString()}장`)
      .join(', ');

    const ok = await confirm({
      title: '매장 발주 등록을 다시 한 번 확인해 주세요',
      message: '발주 등록 시 3번 매장별 입출금(출고 금액)과 5번 공장 발주 대시보드(색상별 수량)에 자동 반영됩니다.',
      rows: [
        { label: '작업자', value: currentAuthor },
        { label: '대상 매장', value: activeStore.name },
        { label: '의류 디자인', value: activeGarment.name },
        { label: '색상별 수량', value: colorBreakdown },
        { label: '1벌당 단가', value: `${formatCurrency(currentUnitPrice)}원` },
        { label: '총 발주 수량', value: `${totalQuantity.toLocaleString()} 장`, highlight: 'primary' },
        {
          label: '총 발주 금액 (출고·공장 자동반영)',
          value: `${formatCurrency(totalGrandAmount)}원`,
          highlight: 'primary',
          large: true,
        },
      ],
      confirmText: openDashboardImmediately ? '확인하고 발주 후 매장 가기' : '확인하고 발주 등록',
      cancelText: '취소 (다시 확인)',
    });

    if (!ok) return;

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const newOrders: Array<Omit<StoreOrder, 'id'>> = validVariants.map((cv) => ({
      storeId: activeStore.id,
      garmentName: activeGarment.name,
      orderDate: today,
      color: cv.color,
      quantity: cv.qty,
      unitPrice: currentUnitPrice,
      memo: `정상 발주 접수 (${formatCurrency(currentUnitPrice)}원/장)`,
      author: currentAuthor,
    }));

    onApplyBatchOrdersToStore(newOrders, openDashboardImmediately);

    if (!openDashboardImmediately) {
      setAppliedToast(
        `[${activeStore.name}] '${activeGarment.name}' 총 ${totalQuantity.toLocaleString()}장 (${formatCurrency(totalGrandAmount)}원) 발주 완료 · 3번 입출금 & 5번 공장발주 자동반영! (작업자: ${currentAuthor})`
      );
      setTimeout(() => setAppliedToast(null), 4500);
    }
  };

  return (
    <div className="bg-white dark:bg-[#1e293b] rounded-[10px] p-5 border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] mb-6 transition-colors space-y-5">
      {/* ─────────────────────────────────────────────────────────────
          1단계: 매장 추가 & 검색 & 최근 5개 거래처 우선 표시
         ───────────────────────────────────────────────────────────── */}
      <div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#f9fafb] dark:bg-[#162032] text-[#1e293b] dark:text-[#60a5fa] rounded-[8px] shrink-0 border border-[#e5e7eb] dark:border-[#334155]">
              <Building2 size={17} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold bg-[#1e293b] dark:bg-[#3b82f6] text-white px-2 py-0.5 rounded-[5px]">
                  1단계
                </span>
                <h2 className="text-[14px] font-bold text-[#111827] dark:text-[#f8fafc]">
                  발주 대상 거래처 (매장) 선택
                </h2>
                <span
                  className={`text-[12px] font-semibold px-2.5 py-0.5 rounded-full ${
                    activeStore && getStoreRegion(activeStore.name) === 'hk'
                      ? 'text-[#dc2626] dark:text-[#fca5a5] bg-[#fef2f2] dark:bg-[#dc2626]/20'
                      : activeStore && getStoreRegion(activeStore.name) === 'tw'
                      ? 'text-[#2563eb] dark:text-[#93c5fd] bg-[#eff6ff] dark:bg-[#2563eb]/20'
                      : 'text-[#2563eb] dark:text-[#60a5fa] bg-[#eef2ff] dark:bg-[#3b82f6]/15'
                  }`}
                >
                  선택: <strong className="font-bold">{activeStore ? activeStore.name : '미선택'}</strong>
                </span>
              </div>
              <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
                좌측 세로 목록에서 매장을 바로 보거나, 여기서 발주할 거래처를 선택하세요.
              </p>
            </div>
          </div>

          {/* 오른쪽: 검색창 + 매장 추가 + 대시보드 바로가기 */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={storeSearchQuery}
                onChange={(e) => setStoreSearchQuery(e.target.value)}
                placeholder="매장 검색..."
                className="pl-7 pr-6 py-1.5 text-[12.5px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-[#f5f7fa] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] placeholder-[#6b7280] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white dark:focus:bg-[#1e293b] w-36 sm:w-44 transition"
              />
              {storeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStoreSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827] text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAddStore(!showAddStore)}
              className="text-[12px] font-medium text-[#111827] dark:text-[#f8fafc] flex items-center gap-1 bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] px-2.5 py-1.5 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] transition cursor-pointer"
            >
              <Plus size={13} />
              <span>매장 추가</span>
            </button>

            {stores.length > 5 && !storeSearchQuery && (
              <button
                type="button"
                onClick={() => setShowAllStores(!showAllStores)}
                className="text-[12px] font-medium text-[#374151] dark:text-[#e2e8f0] flex items-center gap-1 bg-[#f9fafb] dark:bg-[#162032] px-2.5 py-1.5 rounded-[6px] border border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition cursor-pointer"
              >
                <span>{showAllStores ? '최근 5개' : `전체 (${stores.length})`}</span>
                <ChevronDown size={13} className={`transition-transform ${showAllStores ? 'rotate-180' : ''}`} />
              </button>
            )}

            {activeStore && onRenameStore && (
              <button
                type="button"
                onClick={() => onRenameStore(activeStore.id)}
                className="text-[12px] font-medium text-[#374151] dark:text-[#e2e8f0] flex items-center gap-1 bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] px-2.5 py-1.5 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] transition cursor-pointer"
                title={`${activeStore.name} 상호(매장명) 변경`}
              >
                <Pencil size={12} />
                <span>상호 변경</span>
              </button>
            )}

            {activeStore && (
              <button
                type="button"
                onClick={() => onOpenStoreDashboard(activeStore.id)}
                className="text-[12px] font-semibold text-[#2563eb] dark:text-[#60a5fa] flex items-center gap-1 bg-[#eef2ff] dark:bg-[#3b82f6]/15 hover:bg-[#dbeafe] dark:hover:bg-[#3b82f6]/25 px-2.5 py-1.5 rounded-[6px] transition cursor-pointer"
                title={`${activeStore.name} 주문 현황 열기`}
              >
                <span>매장 현황</span>
                <ExternalLink size={12} />
              </button>
            )}
          </div>
        </div>

        {/* 새 매장 추가 인라인 폼 */}
        {showAddStore && (
          <form
            onSubmit={handleStoreSubmit}
            className="flex gap-2 mb-3 p-3 bg-[#f9fafb] dark:bg-[#162032] rounded-[8px] border border-[#e5e7eb] dark:border-[#334155] animate-fadeIn"
          >
            <input
              type="text"
              value={newStoreName}
              onChange={(e) => setNewStoreName(e.target.value)}
              placeholder="추가할 새 매장명 (예: 대만 타이베이 신이점, 홍콩 센트럴 IFC)"
              className="flex-1 px-3 py-1.5 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
              autoFocus
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 text-[12.5px] font-semibold rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white transition cursor-pointer"
            >
              등록
            </button>
            <button
              type="button"
              onClick={() => setShowAddStore(false)}
              className="px-3 py-1.5 text-[12.5px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] text-[#374151] dark:text-[#e2e8f0] hover:bg-[#f3f4f6] cursor-pointer"
            >
              취소
            </button>
          </form>
        )}

        {/* 최근 5개 거래처 칩 목록 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleStores.length === 0 ? (
            <span className="text-[12.5px] text-[#6b7280] dark:text-[#94a3b8] py-1">
              {storeSearchQuery ? `'${storeSearchQuery}' 검색 결과가 없습니다.` : '등록된 매장이 없습니다.'}
            </span>
          ) : (
            visibleStores.map((store) => {
              const isSelected = store.id === (activeStore ? activeStore.id : null);
              const region = getStoreRegion(store.name);
              const chipStyle = isSelected
                ? region === 'hk'
                  ? 'border-[#b91c1c] bg-[#dc2626] text-white'
                  : region === 'tw'
                  ? 'border-[#1d4ed8] bg-[#2563eb] text-white'
                  : 'border-[#1e293b] dark:border-[#3b82f6] bg-[#1e293b] dark:bg-[#3b82f6] text-white'
                : region === 'hk'
                ? 'border-[#fca5a5] dark:border-[#ef4444]/40 bg-[#fef2f2] dark:bg-[#dc2626]/15 hover:bg-[#fee2e2] dark:hover:bg-[#dc2626]/25 text-[#b91c1c] dark:text-[#fca5a5]'
                : region === 'tw'
                ? 'border-[#93c5fd] dark:border-[#3b82f6]/40 bg-[#eff6ff] dark:bg-[#2563eb]/15 hover:bg-[#dbeafe] dark:hover:bg-[#2563eb]/25 text-[#1d4ed8] dark:text-[#93c5fd]'
                : 'border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#162032] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc]';
              return (
                <div
                  key={store.id}
                  className={`inline-flex items-center rounded-[6px] border transition-colors overflow-hidden ${chipStyle}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectStoreWithRecent(store.id)}
                    className="px-2.5 py-1.5 text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {region && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected
                            ? 'bg-white'
                            : region === 'hk'
                            ? 'bg-[#dc2626] dark:bg-[#ef4444]'
                            : 'bg-[#2563eb] dark:bg-[#3b82f6]'
                        }`}
                      />
                    )}
                    <span>{store.name}</span>
                    {isSelected && (
                      <span className="text-[10px] bg-white/20 px-1.5 rounded-full font-bold">
                        선택
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStore(store.id)}
                    title="매장 삭제"
                    className={`px-1.5 py-1.5 text-[11px] transition cursor-pointer ${
                      isSelected ? 'text-white/75 hover:text-white hover:bg-black/20' : 'text-[#9ca3af] hover:text-[#dc2626]'
                    }`}
                  >
                    ✕
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <hr className="border-[#e5e7eb] dark:border-[#334155]" />

      {/* ─────────────────────────────────────────────────────────────
          2단계: 의류종류 선택 (조끼/티/바지/잠바 자동 아이콘)
         ───────────────────────────────────────────────────────────── */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#f9fafb] dark:bg-[#162032] text-[#2563eb] dark:text-[#60a5fa] rounded-[8px] shrink-0 border border-[#e5e7eb] dark:border-[#334155]">
              <Sparkles size={17} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold bg-[#2563eb] text-white px-2 py-0.5 rounded-[5px]">
                  2단계
                </span>
                <h2 className="text-[14px] font-bold text-[#111827] dark:text-[#f8fafc]">
                  의류 종류(디자인) 선택
                </h2>
                <span className="text-[12px] font-bold text-[#2563eb] dark:text-[#60a5fa] bg-[#eef2ff] dark:bg-[#3b82f6]/15 px-2.5 py-0.5 rounded-full tabular-nums">
                  실시간 단가: {formatCurrency(currentUnitPrice)}원 / 벌
                </span>
              </div>
              <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
                <strong>1번 신상 대시보드</strong>에서 등록한 의류·컬러·공급단가가 실시간 자동 연동됩니다.
              </p>
            </div>
          </div>

          {/* 2단계 오른쪽: 디자인 검색창 + 새 의류 추가 버튼 */}
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={garmentSearchQuery}
                onChange={(e) => setGarmentSearchQuery(e.target.value)}
                placeholder="디자인 / 의류 검색..."
                className="pl-7 pr-6 py-1.5 text-[12.5px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-[#f5f7fa] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] placeholder-[#6b7280] focus:outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white dark:focus:bg-[#1e293b] w-40 sm:w-48 transition"
              />
              {garmentSearchQuery && (
                <button
                  type="button"
                  onClick={() => setGarmentSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827] text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenNewArrivals(null, 'spec')}
              className="text-[12px] font-bold text-[#a64d6d] flex items-center gap-1 bg-[#fdf0f4] hover:bg-[#fae2ea] px-2.5 py-1.5 rounded-[6px] border border-[#ebc8d5] transition cursor-pointer"
              title="신규 의류 등록은 1번 신상 대시보드에서 진행하면 2번 발주와 5번 공장에 자동 연동됩니다"
            >
              <span>✨ 1번 신상에서 등록 →</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleGarments.length === 0 ? (
            <span className="text-[12.5px] text-[#6b7280] dark:text-[#94a3b8] py-1">
              {garmentSearchQuery ? `'${garmentSearchQuery}' 디자인 검색 결과가 없습니다.` : '등록된 의류가 없습니다.'}
            </span>
          ) : (
            visibleGarments.map((garment) => {
              const isSelected = garment.id === (activeGarment ? activeGarment.id : null);
              const meta = getGarmentMeta(garment.name);
              const orderedQty = garmentOrderQtyMap[garment.name] || 0;
              return (
              <div
                key={garment.id}
                className={`inline-flex items-center rounded-[6px] border transition-colors overflow-hidden ${
                  isSelected
                    ? 'border-[#1e293b] dark:border-[#3b82f6] bg-[#1e293b] dark:bg-[#3b82f6] text-white'
                    : 'border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#162032] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectGarment(garment.id)}
                  className="px-2.5 py-1.5 text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {garmentMainPhotoMap[garment.id]?.dataUrl ? (
                    <img
                      src={garmentMainPhotoMap[garment.id]!.dataUrl}
                      alt={garment.name}
                      className="w-5 h-5 rounded-[4px] object-cover border border-black/15 shrink-0 bg-white"
                    />
                  ) : (
                    <GarmentIcon
                      name={garment.name}
                      size={16}
                      className={isSelected ? 'text-white' : undefined}
                    />
                  )}
                  <span>{garment.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-[1px] rounded-full font-semibold ${
                      isSelected ? 'bg-white/20 text-white' : meta.badgeBg
                    }`}
                  >
                    {meta.label}
                  </span>
                  <span
                    className={`text-[10.5px] px-1.5 py-[1px] rounded-full font-bold tabular-nums ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : orderedQty > 0
                        ? 'bg-[#eef2ff] text-[#2563eb] dark:bg-[#3b82f6]/20 dark:text-[#60a5fa]'
                        : 'bg-[#f3f4f6] text-[#6b7280] dark:bg-[#0f172a] dark:text-[#94a3b8]'
                    }`}
                    title="전체 매장 누적 주문 합산 수량"
                  >
                    {orderedQty.toLocaleString()}장
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteGarment(garment.id)}
                  title="의류 삭제"
                  className={`px-1.5 py-1.5 text-[11px] transition cursor-pointer ${
                    isSelected ? 'text-white/75 hover:text-white hover:bg-black/20' : 'text-[#9ca3af] hover:text-[#dc2626]'
                  }`}
                >
                  ✕
                </button>
              </div>
            );
          })
          )}
        </div>
      </div>

      <hr className="border-[#e5e7eb] dark:border-[#334155]" />

      {/* ─────────────────────────────────────────────────────────────
          3단계: 색상 선택(글씨 색상 실시간 연동) + 세로 수량/단가/합산 명세표
         ───────────────────────────────────────────────────────────── */}
      <div
        className="p-4 sm:p-5 rounded-[10px] border transition-all space-y-4"
        style={{
          backgroundColor: activeColorTheme.bgLight,
          borderColor: activeColorTheme.border,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="p-2 rounded-[8px] text-white shrink-0 transition-colors"
              style={{ backgroundColor: activeColorTheme.displayText }}
            >
              <Layers size={17} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[11px] font-bold text-white px-2 py-0.5 rounded-[5px]"
                  style={{ backgroundColor: activeColorTheme.displayText }}
                >
                  3단계
                </span>
                <h3
                  className="text-[14px] font-extrabold transition-colors flex items-center gap-1.5"
                  style={{ color: activeColorTheme.displayText }}
                >
                  <span>{activeGarment?.name || '의류'}</span>
                  <span className="text-[#9ca3af] font-normal">|</span>
                  <span className="underline decoration-2 underline-offset-4">
                    [{activeColorTheme.name}] 색상 발주 명세
                  </span>
                </h3>
              </div>
              <p className="text-[12px] text-[#4b5563] mt-0.5">
                각 색상의 발주 수량을 직접 입력한 뒤 발주 적용 시 <strong>3번 매장별 입출금</strong>과 <strong>5번 공장 발주</strong>에 자동 반영됩니다.
              </p>
            </div>
          </div>

          <span
            className="text-[12px] font-bold px-3 py-1 rounded-[6px] border bg-white tabular-nums self-start sm:self-auto"
            style={{
              color: activeColorTheme.displayText,
              borderColor: activeColorTheme.border,
            }}
          >
            1벌 단가: {formatCurrency(currentUnitPrice)}원
          </span>
        </div>

        {/* 3단계 본문: 좌측 신상 메인 사진 카드 + 우측 색상 선택 및 발주 명세표 */}
        <div className="flex flex-col md:flex-row gap-4 items-stretch">
          {/* 좌측: 1번 신상 대시보드에 지정된 메인 사진 미리보기 카드 */}
          <div className="w-full md:w-[205px] lg:w-[225px] shrink-0 flex flex-col">
            <div
              className="bg-white rounded-[10px] border overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.06)] flex flex-col h-full"
              style={{ borderColor: activeColorTheme.border }}
            >
              {displayedPhoto ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomedPhoto({
                        dataUrl: displayedPhoto.dataUrl,
                        title: activeGarment?.name || '디자인 사진',
                        subtitle: `${activeNewArrival?.styleCode ? `${activeNewArrival.styleCode} · ` : ''}${
                          photoViewMode === 'color' && hasDistinctColorPhoto
                            ? `선택 색상 (${displayedPhoto.label})`
                            : displayedPhoto.isExplicitMain
                            ? `★ 신상 메인 사진 (${displayedPhoto.label})`
                            : `신상 대표 사진 (${displayedPhoto.label})`
                        }`,
                      })
                    }
                    className="group relative w-full h-[210px] md:h-[235px] bg-[#f8fafc] overflow-hidden cursor-zoom-in text-left"
                    title="클릭하여 사진 크게 보기"
                  >
                    <img
                      src={displayedPhoto.dataUrl}
                      alt={`${activeGarment?.name || '디자인'} 메인 사진`}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span
                      className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold shadow-xs ${
                        photoViewMode === 'color' && hasDistinctColorPhoto
                          ? 'bg-[#1e293b]/85 text-white'
                          : 'bg-[#d97706] text-white'
                      }`}
                    >
                      {photoViewMode === 'color' && hasDistinctColorPhoto ? (
                        <span>선택 색상</span>
                      ) : (
                        <>
                          <Star size={10} className="fill-current" />
                          <span>{displayedPhoto.isExplicitMain ? '신상 메인' : '대표 사진'}</span>
                        </>
                      )}
                    </span>
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-black/65 text-white text-[10.5px] font-semibold opacity-90 group-hover:opacity-100">
                      <ZoomIn size={11} />
                      <span>확대</span>
                    </span>
                  </button>

                  <div className="p-2.5 flex flex-col gap-1.5 flex-1 justify-between bg-white">
                    <div>
                      <div className="text-[12.5px] font-extrabold text-[#111827] leading-snug line-clamp-1">
                        {activeGarment?.name || '의류'}
                      </div>
                      <div className="text-[11px] text-[#6b7280] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {activeNewArrival?.styleCode && (
                          <span className="font-mono font-semibold text-[#374151] bg-[#f3f4f6] px-1.5 py-[1px] rounded-[4px]">
                            {activeNewArrival.styleCode}
                          </span>
                        )}
                        <span className="truncate">{displayedPhoto.label}</span>
                      </div>
                    </div>

                    {hasDistinctColorPhoto && (
                      <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#f1f5f9]">
                        <button
                          type="button"
                          onClick={() => setPhotoViewMode('main')}
                          className={`py-1 px-1.5 rounded-[5px] text-[10.5px] font-bold transition cursor-pointer ${
                            photoViewMode === 'main'
                              ? 'bg-[#fef3c7] text-[#b45309] border border-[#f59e0b]'
                              : 'bg-[#f8fafc] text-[#64748b] border border-[#e2e8f0] hover:bg-[#f1f5f9]'
                          }`}
                        >
                          ★ 메인 사진
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoViewMode('color')}
                          className={`py-1 px-1.5 rounded-[5px] text-[10.5px] font-bold transition truncate cursor-pointer ${
                            photoViewMode === 'color'
                              ? 'bg-[#eef2ff] text-[#2563eb] border border-[#93c5fd]'
                              : 'bg-[#f8fafc] text-[#64748b] border border-[#e2e8f0] hover:bg-[#f1f5f9]'
                          }`}
                          title={`${effectiveActiveColor} 색상 사진 보기`}
                        >
                          {effectiveActiveColor}
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenNewArrivals(activeGarment?.id || null, 'media')}
                      className="w-full py-1 px-2 rounded-[6px] text-[11px] font-semibold text-[#a64d6d] bg-[#fdf0f4] hover:bg-[#fae2ea] border border-[#f1d1dc] transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Camera size={11} />
                      <span>1번 신상에서 메인사진 변경</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex-1 min-h-[210px] md:min-h-[245px] p-4 flex flex-col items-center justify-center text-center gap-2.5 bg-[#fafaf9]">
                  <div className="w-12 h-12 rounded-full bg-white border border-[#e5e7eb] flex items-center justify-center text-[#9ca3af] shadow-2xs">
                    <GarmentIcon name={activeGarment?.name || '의류'} size={24} />
                  </div>
                  <div>
                    <div className="text-[12.5px] font-bold text-[#374151]">
                      신상 메인 사진 미등록
                    </div>
                    <p className="text-[11px] text-[#6b7280] mt-0.5 leading-relaxed">
                      1번 신상에서 사진을 올리면<br />여기서 디자인을 바로 확인할 수 있어요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenNewArrivals(activeGarment?.id || null, 'media')}
                    className="px-3 py-1.5 rounded-[6px] text-[11.5px] font-bold text-white bg-[#a64d6d] hover:bg-[#8e3d5b] transition flex items-center gap-1 cursor-pointer"
                  >
                    <Camera size={12} />
                    <span>신상 사진 등록 →</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 우측: 빠른 색상 선택 칩 바 + 색상별 세로 테이블 */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* 빠른 색상 선택 칩 바 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] font-semibold text-[#374151] mr-1">색상 선택:</span>
              {colorVariants.map((cv) => {
                const cvTheme = getColorTheme(cv.color);
                const isCurrent = cv.color === (activeColor || colorVariants[0]?.color);
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => onSelectColor(cv.color)}
                    className={`px-2.5 py-1 text-[12px] font-bold rounded-[6px] border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isCurrent ? 'ring-2 ring-offset-1 shadow-xs' : 'bg-white hover:bg-[#f9fafb]'
                    }`}
                    style={{
                      borderColor: cvTheme.border,
                      backgroundColor: isCurrent ? cvTheme.bgLight : '#FFFFFF',
                      color: cvTheme.displayText,
                      boxShadow: isCurrent ? `0 0 0 2px ${cvTheme.border}` : undefined,
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                      style={{ backgroundColor: cvTheme.hex }}
                    />
                    <span>{cv.color}</span>
                    <span className="text-[11px] text-[#6b7280] font-normal tabular-nums">({cv.qty}장)</span>
                  </button>
                );
              })}
            </div>

            {/* 색상별 세로 테이블 (store-ledger 테이블 스타일) */}
            <div className="overflow-x-auto bg-white rounded-[8px] border border-[#e5e7eb] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
              <table className="w-full text-[13px] text-left">
                <thead className="bg-[#f9fafb] text-[#6b7280] text-[12px] font-semibold border-b border-[#e5e7eb]">
                  <tr>
                    <th className="py-2.5 px-3.5 w-[28%]">색상 (클릭 시 선택)</th>
                    <th className="py-2.5 px-3.5 w-[24%] text-right">수량 (장)</th>
                    <th className="py-2.5 px-3.5 w-[24%] text-right">1벌당 단가</th>
                    <th className="py-2.5 px-3.5 w-[24%] text-right">합산 금액</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] tabular-nums">
                  {colorVariants.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[#6b7280]">
                        등록된 색상이 없습니다. 1번 신상 대시보드에서 색상을 추가해 주세요.
                      </td>
                    </tr>
                  ) : (
                    colorVariants.map((cv) => {
                      const subtotal = cv.qty * currentUnitPrice;
                      const cvTheme = getColorTheme(cv.color);
                      const isCurrent = cv.color === (activeColor || colorVariants[0]?.color);

                      return (
                        <tr
                          key={cv.id}
                          onClick={() => onSelectColor(cv.color)}
                          className={`cursor-pointer transition-colors ${
                            isCurrent ? 'font-bold' : 'hover:bg-[#f3f4f6]'
                          }`}
                          style={{
                            backgroundColor: isCurrent ? cvTheme.bgLight : undefined,
                          }}
                        >
                          <td className="py-2.5 px-3.5 flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                              style={{ backgroundColor: cvTheme.hex }}
                            />
                            <span
                              className="text-[13px] transition-colors"
                              style={{
                                color: isCurrent ? cvTheme.displayText : '#111827',
                                fontWeight: isCurrent ? 800 : 600,
                              }}
                            >
                              {cv.color}
                            </span>
                            {isCurrent && (
                              <span
                                className="text-[10px] font-bold px-1.5 rounded-[4px] border bg-white"
                                style={{
                                  color: cvTheme.displayText,
                                  borderColor: cvTheme.border,
                                }}
                              >
                                선택됨
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3.5 text-right font-bold text-[#111827]" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min={0}
                                step={1}
                                value={cv.qty}
                                onChange={(e) => {
                                  const nextVal = Math.max(0, Math.round(Number(e.target.value) || 0));
                                  onUpdateColorQty(cv.id, nextVal);
                                }}
                                aria-label={`${cv.color} 발주 수량`}
                                className="w-20 px-2 py-1 text-right text-[13px] font-extrabold rounded-[6px] border border-[#cbd5e1] bg-white text-[#111827] focus:outline-none focus:border-[#2563eb] tabular-nums"
                              />
                              <span className="text-[12px] text-[#6b7280] font-semibold">장</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-right text-[#6b7280]">
                            {formatCurrency(currentUnitPrice)} 원
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-extrabold text-[#111827]">
                            {formatCurrency(subtotal)} 원
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>

                <tfoot className="bg-[#f9fafb] border-t-2 border-[#e5e7eb] font-bold tabular-nums">
                  <tr>
                    <td className="py-2.5 px-3.5 text-[#111827] text-[12.5px]">총합산</td>
                    <td className="py-2.5 px-3.5 text-right text-[#2563eb] text-[13.5px]">
                      {totalQuantity.toLocaleString()} 장
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-[#6b7280] text-[12px] font-semibold">
                      (평균 {formatCurrency(currentUnitPrice)}원)
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-[#111827] text-[15px] font-extrabold">
                      {formatCurrency(totalGrandAmount)} 원
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* 액션 버튼 2종 */}
        <div className="pt-1 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => handleApplyAllColors(true)}
            className="flex-1 py-2.5 px-4 rounded-[8px] bg-[#1e293b] hover:bg-[#0f172a] text-white font-bold text-[13.5px] flex items-center justify-center gap-2 shadow-xs transition active:scale-[0.99] cursor-pointer"
            title="위 색상별 발주 내역을 해당 매장에 즉시 등록하고 매장 대시보드로 바로 이동합니다"
          >
            <span>[ {activeStore?.name || '매장'} ]에 바로 적용하고 매장 가기</span>
            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => handleApplyAllColors(false)}
            className="py-2.5 px-4 rounded-[8px] bg-white hover:bg-[#f3f4f6] text-[#111827] border border-[#d1d5db] font-semibold text-[12.5px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>+ 매장 주문 목록에만 추가</span>
          </button>
        </div>

        {/* 알림 토스트 메시지 */}
        {appliedToast && (
          <div className="p-3 bg-[#ecfdf5] border border-[#a7f3d0] rounded-[8px] flex items-center gap-2 text-[12.5px] font-semibold text-[#059669] animate-fadeIn">
            <CheckCircle2 size={16} className="text-[#059669] shrink-0" />
            <span>{appliedToast}</span>
          </div>
        )}
      </div>

      {/* 신상 메인 사진 크게 보기 라이트박스 모달 */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-[280] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedPhoto(null)}
        >
          <div
            className="bg-white dark:bg-[#1e293b] rounded-[14px] max-w-[520px] w-full overflow-hidden shadow-2xl border border-[#e5e7eb] dark:border-[#334155]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#e5e7eb] dark:border-[#334155] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[14.5px] font-extrabold text-[#111827] dark:text-[#f8fafc] truncate">
                  {zoomedPhoto.title}
                </div>
                <div className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] truncate">
                  {zoomedPhoto.subtitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
                aria-label="닫기"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6b7280] hover:bg-[#f3f4f6] dark:hover:bg-[#334155] cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-3 bg-[#f8fafc] dark:bg-[#0f172a] flex items-center justify-center">
              <img
                src={zoomedPhoto.dataUrl}
                alt={zoomedPhoto.title}
                className="max-h-[70vh] w-auto max-w-full rounded-[8px] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
