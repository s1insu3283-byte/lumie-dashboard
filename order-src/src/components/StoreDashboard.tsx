import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Store, Garment, StoreOrder, GarmentCostData } from '../types/store';
import { calculateSellingPrice, formatCurrency, getUnitTotalCost } from '../utils/calculator';
import { getColorTheme } from '../utils/colorTheme';
import { getStoreRegion } from '../utils/storeRegion';
import { GarmentIcon } from './GarmentIcon';
import {
  NewArrivalItemMedia,
  findMatchingNewArrival,
  resolveDesignMainPhoto,
} from '../utils/newArrivalMedia';
import { useConfirm } from './ConfirmModal';
import { ConfirmNumberInput } from './ConfirmNumberInput';
import { Filter, ArrowLeft, Trash2, Calculator, RotateCcw, CheckCircle2, Pencil } from 'lucide-react';

const getLocalTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

interface StoreDashboardProps {
  store: Store;
  garments: Garment[];
  newArrivals?: NewArrivalItemMedia[];
  orders: StoreOrder[];
  garmentCostsMap: Record<string, GarmentCostData>;
  currentAuthor: string;
  onBack: () => void;
  onOrderForThisStore: () => void;
  onRenameStore: (storeId: string) => void;
  onDeleteStore: (storeId: string) => void;
  onAddOrder: (order: Omit<StoreOrder, 'id'>) => void;
  onDeleteOrder: (orderId: string) => void;
}

const CUSTOM_COLOR_VALUE = '__CUSTOM_COLOR__';

export const StoreDashboard: React.FC<StoreDashboardProps> = ({
  store,
  garments,
  newArrivals = [],
  orders,
  garmentCostsMap,
  currentAuthor,
  onBack,
  onOrderForThisStore,
  onRenameStore,
  onDeleteStore,
  onAddOrder,
  onDeleteOrder,
}) => {
  const confirm = useConfirm();
  const today = getLocalTodayString();
  const detailTableRef = useRef<HTMLDivElement>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // 디자인별 자동 단가 및 등록 색상 목록 계산
  const garmentInfoMap = useMemo(() => {
    const map = new Map<string, { sellingPrice: number; colors: string[] }>();
    garments.forEach((g) => {
      const costData = garmentCostsMap[g.id];
      if (costData) {
        const unitCost = getUnitTotalCost(costData.items);
        const { sellingPrice } = calculateSellingPrice(
          unitCost,
          costData.marginType,
          costData.marginPercent
        );
        const colors = (costData.colorVariants || [])
          .map((cv) => cv.color.trim())
          .filter(Boolean);
        map.set(g.id, {
          sellingPrice,
          colors: colors.length > 0 ? Array.from(new Set(colors)) : ['블랙', '화이트'],
        });
      } else {
        map.set(g.id, { sellingPrice: 18000, colors: ['블랙', '화이트'] });
      }
    });
    return map;
  }, [garments, garmentCostsMap]);

  // 새 주문 입력 상태 (스크롤 디자인 선택 -> 해당 색상 스크롤 & 자동 단가 반영)
  const [selectedFormGarmentId, setSelectedFormGarmentId] = useState<string>(garments[0]?.id || '');
  const [orderDate, setOrderDate] = useState(today);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [customColor, setCustomColor] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(10);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [memo, setMemo] = useState('');

  // 필터 상태 (기존 필터 그대로 유지)
  const [filterGarment, setFilterGarment] = useState('ALL');
  const [filterColor, setFilterColor] = useState('ALL');
  const [filterDate, setFilterDate] = useState('');

  // 의류별·색상별 집계 카드 클릭 선택 상태 (null이면 전부 표시, 클릭 시 해당 내역만 표시)
  const [selectedSummaryKey, setSelectedSummaryKey] = useState<string | null>(null);

  // 매장이 바뀔 때 집계 카드 선택 상태 초기화
  useEffect(() => {
    setSelectedSummaryKey(null);
  }, [store.id]);

  // 선택된 폼 디자인 정보
  const activeFormGarment =
    garments.find((g) => g.id === selectedFormGarmentId) || garments[0] || null;
  const activeFormInfo = activeFormGarment
    ? garmentInfoMap.get(activeFormGarment.id) || { sellingPrice: 0, colors: ['블랙', '화이트'] }
    : { sellingPrice: 0, colors: ['블랙', '화이트'] };

  // 디자인 목록이 바뀌거나 초기 로드 시 첫 번째 디자인으로 색상·단가 자동 동기화
  useEffect(() => {
    if (!activeFormGarment) return;
    if (selectedFormGarmentId !== activeFormGarment.id) {
      setSelectedFormGarmentId(activeFormGarment.id);
    }
    const info = garmentInfoMap.get(activeFormGarment.id);
    if (info) {
      setUnitPrice(info.sellingPrice);
      setSelectedColor((prev) =>
        prev && prev !== CUSTOM_COLOR_VALUE && info.colors.includes(prev)
          ? prev
          : info.colors[0] || '블랙'
      );
    }
  }, [activeFormGarment?.id, garmentInfoMap]);

  // 디자인 스크롤 변경 핸들러 -> 해당 디자인의 색상 목록 첫 번째 색상 & 단가 자동 반영
  const handleFormGarmentChange = (nextGarmentId: string) => {
    setSelectedFormGarmentId(nextGarmentId);
    const info = garmentInfoMap.get(nextGarmentId);
    if (info) {
      setUnitPrice(info.sellingPrice);
      setSelectedColor(info.colors[0] || '블랙');
      setCustomColor('');
    }
  };

  // 해당 매장의 주문만 추출
  const storeOrders = useMemo(
    () => orders.filter((o) => o.storeId === store.id),
    [orders, store.id]
  );

  // 필터용 고유 의류명 / 색상 목록
  const uniqueGarments = useMemo(
    () => Array.from(new Set(storeOrders.map((o) => o.garmentName))),
    [storeOrders]
  );
  const uniqueColors = useMemo(
    () => Array.from(new Set(storeOrders.map((o) => o.color))),
    [storeOrders]
  );

  // 1차 필터(상단 필터 바 적용) 주문 목록 (최신 날짜순 + 같은 날짜면 최근 추가순 맨 위)
  const baseFilteredOrders = useMemo(() => {
    return storeOrders
      .map((order, idx) => ({ order, idx }))
      .filter(({ order: o }) => (filterGarment === 'ALL' ? true : o.garmentName === filterGarment))
      .filter(({ order: o }) => (filterColor === 'ALL' ? true : o.color === filterColor))
      .filter(({ order: o }) => (filterDate ? o.orderDate === filterDate : true))
      .sort((a, b) => {
        const dateCmp = b.order.orderDate.localeCompare(a.order.orderDate);
        if (dateCmp !== 0) return dateCmp;
        return b.idx - a.idx;
      })
      .map(({ order }) => order);
  }, [storeOrders, filterGarment, filterColor, filterDate]);

  // 의류별 × 색깔별 누적 집계 (상단 필터 적용 결과 기준 - 클릭해도 다른 카드 유지)
  const summaryByGarmentColor = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        garmentName: string;
        color: string;
        orderCount: number;
        totalQty: number;
        totalAmount: number;
        latestDate: string;
      }
    >();
    baseFilteredOrders.forEach((o) => {
      const key = `${o.garmentName}__${o.color}`;
      const amount = (o.unitPrice || 0) * o.quantity;
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
        existing.totalQty += o.quantity;
        existing.totalAmount += amount;
        if (o.orderDate > existing.latestDate) existing.latestDate = o.orderDate;
      } else {
        map.set(key, {
          key,
          garmentName: o.garmentName,
          color: o.color,
          orderCount: 1,
          totalQty: o.quantity,
          totalAmount: amount,
          latestDate: o.orderDate,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.totalQty - a.totalQty);
  }, [baseFilteredOrders]);

  // 만약 상단 필터가 바뀌어 선택된 카드 키가 목록에서 사라지면 선택 해제
  useEffect(() => {
    if (selectedSummaryKey && !summaryByGarmentColor.some((s) => s.key === selectedSummaryKey)) {
      setSelectedSummaryKey(null);
    }
  }, [selectedSummaryKey, summaryByGarmentColor]);

  // 하단 상세 내역 테이블 표시 목록:
  // 집계 카드를 클릭했으면 해당 디자인·색상 내역만, 클릭하지 않았으면 전체 내역 표시!
  const detailOrders = useMemo(() => {
    if (!selectedSummaryKey) return baseFilteredOrders;
    return baseFilteredOrders.filter(
      (o) => `${o.garmentName}__${o.color}` === selectedSummaryKey
    );
  }, [baseFilteredOrders, selectedSummaryKey]);

  const selectedSummaryItem = useMemo(
    () => summaryByGarmentColor.find((s) => s.key === selectedSummaryKey) || null,
    [summaryByGarmentColor, selectedSummaryKey]
  );

  const totalQuantity = useMemo(
    () => detailOrders.reduce((sum, o) => sum + o.quantity, 0),
    [detailOrders]
  );

  const totalOrderAmount = useMemo(
    () => detailOrders.reduce((sum, o) => sum + (o.unitPrice || 0) * o.quantity, 0),
    [detailOrders]
  );

  // 수동 주문 저장 (반드시 한 번 더 재확인 모달 표시 후 아래 내역으로 바로 이동!)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalGarmentName = activeFormGarment?.name || '';
    const finalColor =
      selectedColor === CUSTOM_COLOR_VALUE ? customColor.trim() : selectedColor.trim();

    if (!finalGarmentName || !finalColor || quantity <= 0) {
      alert('의류 디자인, 색상, 수량(1장 이상)을 정확히 선택해 주세요.');
      return;
    }

    const totalAmt = unitPrice * quantity;

    const ok = await confirm({
      title: '수동 주문 기록을 저장할까요?',
      message: '저장 시 2번 매장별 입출금(출고 금액)과 4번 공장 발주 대시보드(색상별 수량)에 자동 반영됩니다.',
      rows: [
        { label: '작업자', value: currentAuthor },
        { label: '매장명', value: store.name },
        { label: '주문 날짜', value: orderDate },
        { label: '의류 디자인', value: finalGarmentName },
        { label: '선택 색상', value: finalColor },
        { label: '1벌당 단가', value: `${formatCurrency(unitPrice)}원` },
        { label: '주문 수량', value: `${quantity.toLocaleString()} 장`, highlight: 'primary' },
        {
          label: '총 발주 금액 (출고·공장 자동반영)',
          value: `${formatCurrency(totalAmt)}원`,
          highlight: 'primary',
          large: true,
        },
        ...(memo.trim() ? [{ label: '비고', value: memo.trim() }] : []),
      ],
      confirmText: '확인하고 주문 저장',
      cancelText: '취소 (다시 입력)',
    });

    if (!ok) return;

    onAddOrder({
      storeId: store.id,
      garmentName: finalGarmentName,
      orderDate,
      color: finalColor,
      quantity,
      unitPrice,
      memo: memo.trim() || `수동 발주 (${formatCurrency(unitPrice)}원/장)`,
      author: currentAuthor,
    });

    // 방금 넣은 주문이 기존 필터에 가려지지 않도록 자동 조정
    if (filterGarment !== 'ALL' && filterGarment !== finalGarmentName) {
      setFilterGarment('ALL');
    }
    if (filterColor !== 'ALL' && filterColor !== finalColor) {
      setFilterColor('ALL');
    }
    if (filterDate && filterDate !== orderDate) {
      setFilterDate('');
    }
    if (selectedSummaryKey && selectedSummaryKey !== `${finalGarmentName}__${finalColor}`) {
      setSelectedSummaryKey(null);
    }

    setMemo('');
    if (selectedColor === CUSTOM_COLOR_VALUE) {
      setCustomColor('');
    }

    setSavedNotice(
      `'${finalGarmentName} (${finalColor})' ${quantity.toLocaleString()}장 (${formatCurrency(totalAmt)}원) 등록 완료 · 2번 입출금 & 4번 공장발주 자동반영! (작업자: ${currentAuthor})`
    );
    setTimeout(() => setSavedNotice(null), 4500);

    // 주문 저장 직후 아래 주문 상세 내역으로 부드럽게 이동
    setTimeout(() => {
      detailTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  // 주문 삭제 재확인
  const handleConfirmDeleteOrder = async (order: StoreOrder) => {
    const itemAmount = (order.unitPrice || 0) * order.quantity;
    const ok = await confirm({
      title: '주문 기록을 삭제할까요?',
      message: '삭제된 주문 내역은 되돌릴 수 없습니다. 내역을 다시 확인해 주세요.',
      danger: true,
      rows: [
        { label: '매장명', value: store.name },
        { label: '주문 날짜', value: order.orderDate },
        { label: '의류 디자인', value: order.garmentName },
        { label: '색상 · 수량', value: `${order.color} / ${order.quantity.toLocaleString()}장` },
        {
          label: '발주 금액',
          value: `${formatCurrency(itemAmount)}원`,
          highlight: 'danger',
          large: true,
        },
      ],
      confirmText: '확인하고 삭제',
      cancelText: '취소',
    });

    if (ok) {
      onDeleteOrder(order.id);
    }
  };

  const resolvedColorForSwatch =
    selectedColor === CUSTOM_COLOR_VALUE ? customColor || '블랙' : selectedColor || '블랙';
  const colorSwatchTheme = getColorTheme(resolvedColorForSwatch);

  return (
    <div className="space-y-5">
      {/* 상단 페이지 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1
              className={`text-[22px] font-extrabold tracking-[-0.025em] inline-flex items-center gap-2 ${
                getStoreRegion(store.name) === 'hk'
                  ? 'text-[#b91c1c] dark:text-[#fca5a5]'
                  : getStoreRegion(store.name) === 'tw'
                  ? 'text-[#1d4ed8] dark:text-[#93c5fd]'
                  : 'text-[#111827] dark:text-[#f8fafc]'
              }`}
            >
              {getStoreRegion(store.name) === 'hk' && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626] dark:bg-[#ef4444] shrink-0" />
              )}
              {getStoreRegion(store.name) === 'tw' && (
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb] dark:bg-[#3b82f6] shrink-0" />
              )}
              <span>{store.name}</span>
            </h1>
            <button
              type="button"
              onClick={() => onRenameStore(store.id)}
              title="매장 이름(상호) 변경"
              className="inline-flex items-center gap-1 text-[12px] px-2.5 py-1 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#374151] dark:text-[#e2e8f0] font-semibold transition-colors cursor-pointer"
            >
              <Pencil size={12} />
              <span>상호 변경</span>
            </button>
            <span className="inline-flex items-center text-[12px] px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] text-[#374151] dark:text-[#e2e8f0] font-medium">
              전체 주문 {storeOrders.length}건
            </span>
          </div>
          <p className="text-[13px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
            매장별 의류 발주 수량 및 금액 실시간 집계 내역
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={onOrderForThisStore}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors cursor-pointer"
          >
            <Calculator size={14} />
            <span>이 매장으로 단가 계산 · 발주</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>전체 현황</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteStore(store.id)}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] border border-[#dc2626]/35 bg-white dark:bg-[#1e293b] hover:bg-[#fef2f2] dark:hover:bg-[#f87171]/15 text-[#dc2626] dark:text-[#f87171] text-[12.5px] font-medium transition-colors cursor-pointer"
          >
            매장 삭제
          </button>
        </div>
      </div>

      {/* 요약 카드 4개 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            {selectedSummaryItem ? '선택 디자인 발주 수량' : '조회된 총 발주 수량'}
          </div>
          <div className="text-[21px] font-extrabold text-[#111827] dark:text-[#f8fafc] tabular-nums tracking-[-0.02em]">
            {totalQuantity.toLocaleString()} <span className="text-[13px] font-medium text-[#6b7280]">장</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            {selectedSummaryItem ? '선택 디자인 발주 금액' : '조회된 총 발주 금액'}
          </div>
          <div className="text-[21px] font-extrabold text-[#2563eb] dark:text-[#60a5fa] tabular-nums tracking-[-0.02em]">
            {formatCurrency(totalOrderAmount)} <span className="text-[13px] font-medium text-[#6b7280]">원</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            조회된 주문 건수
          </div>
          <div className="text-[21px] font-extrabold text-[#059669] dark:text-[#34d399] tabular-nums tracking-[-0.02em]">
            {detailOrders.length.toLocaleString()} <span className="text-[13px] font-medium text-[#6b7280]">건</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            주문 의류 품목 수
          </div>
          <div className="text-[21px] font-extrabold text-[#4f46e5] dark:text-[#818cf8] tabular-nums tracking-[-0.02em]">
            {uniqueGarments.length} <span className="text-[13px] font-medium text-[#6b7280]">종</span>
          </div>
        </div>
      </div>

      {/* 수동 주문 등록 박스 (디자인 스크롤 -> 색상 스크롤 & 단가 자동 반영) */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white dark:bg-[#1e293b] p-[18px] rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[14px] font-bold text-[#111827] dark:text-[#f8fafc]">
            수동 주문 기록 추가
          </div>
          <span className="text-[11.5px] font-medium text-[#2563eb] dark:text-[#60a5fa] bg-[#eef2ff] dark:bg-[#3b82f6]/15 px-2.5 py-0.5 rounded-full">
            디자인 선택 시 신상 메인 사진·색상·단가가 자동 반영됩니다
          </span>
        </div>

        {activeFormGarment && (() => {
          const matchedNa = findMatchingNewArrival(newArrivals, activeFormGarment);
          const mainPhoto = resolveDesignMainPhoto(matchedNa);
          if (!mainPhoto) return null;
          return (
            <div className="flex items-center gap-3 p-2.5 rounded-[8px] bg-[#f8fafc] dark:bg-[#162032] border border-[#e5e7eb] dark:border-[#334155]">
              <img
                src={mainPhoto.dataUrl}
                alt={`${activeFormGarment.name} 메인 사진`}
                className="w-12 h-14 rounded-[6px] object-cover border border-[#cbd5e1] shrink-0 bg-white"
              />
              <div className="min-w-0">
                <div className="text-[12.5px] font-extrabold text-[#111827] dark:text-[#f8fafc] flex items-center gap-1.5 flex-wrap">
                  <span>{activeFormGarment.name}</span>
                  <span className="text-[10px] font-bold px-1.5 py-[1px] rounded-full bg-[#fef3c7] text-[#b45309]">
                    ★ {mainPhoto.isExplicitMain ? '신상 메인' : '대표 사진'}
                  </span>
                </div>
                <div className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
                  {matchedNa?.styleCode ? `${matchedNa.styleCode} · ` : ''}{mainPhoto.label} · 1벌 {formatCurrency(activeFormInfo.sellingPrice)}원
                </div>
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          {/* 날짜 */}
          <div className="flex flex-col gap-1 lg:col-span-2">
            <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">날짜</label>
            <input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              required
              className="w-full px-2.5 py-2 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
            />
          </div>

          {/* 의류 디자인 스크롤 선택 */}
          <div className="flex flex-col gap-1 lg:col-span-3">
            <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">
              의류 디자인 (스크롤 선택)
            </label>
            <select
              value={activeFormGarment?.id || ''}
              onChange={(e) => handleFormGarmentChange(e.target.value)}
              aria-label="의류 디자인 선택"
              required
              className="w-full px-2.5 py-2 text-[13px] font-semibold rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] cursor-pointer"
            >
              {garments.map((g) => {
                const info = garmentInfoMap.get(g.id);
                return (
                  <option key={g.id} value={g.id}>
                    {g.name} ({formatCurrency(info?.sellingPrice || 0)}원)
                  </option>
                );
              })}
            </select>
          </div>

          {/* 디자인 맞춤 색상 스크롤 선택 */}
          <div className="flex flex-col gap-1 lg:col-span-2">
            <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] flex items-center gap-1.5">
              <span>색상 (맞춤 스크롤)</span>
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/20 inline-block"
                style={{ backgroundColor: colorSwatchTheme.hex }}
              />
            </label>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              aria-label="디자인 맞춤 색상 선택"
              required
              className="w-full px-2.5 py-2 text-[13px] font-semibold rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] cursor-pointer"
            >
              {activeFormInfo.colors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value={CUSTOM_COLOR_VALUE}>+ 직접 색상 입력...</option>
            </select>
          </div>

          {/* 단가 (자동 반영 + 수정 시 재확인) */}
          <div className="flex flex-col gap-1 lg:col-span-2">
            <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] flex items-center justify-between">
              <span>단가 (원)</span>
              <span className="text-[10.5px] text-[#2563eb] dark:text-[#60a5fa] font-bold">자동반영</span>
            </label>
            <ConfirmNumberInput
              value={unitPrice}
              min={0}
              step="any"
              integer={true}
              ariaLabel="1벌당 단가 입력"
              onCommit={(nextVal) => setUnitPrice(nextVal)}
              buildConfirmOptions={(oldVal, nextVal) => ({
                title: '수동 주문 단가를 변경할까요?',
                message: '자동 반영된 디자인 단가를 직접 수정하시겠습니까?',
                rows: [
                  { label: '의류 디자인', value: activeFormGarment?.name || '-' },
                  { label: '기존 단가', value: `${formatCurrency(oldVal)}원` },
                  {
                    label: '변경할 단가',
                    value: `${formatCurrency(nextVal)}원`,
                    highlight: 'primary',
                    large: true,
                  },
                ],
                confirmText: '확인하고 단가 변경',
              })}
              className="w-full px-2.5 py-2 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#0f172a] text-[#2563eb] dark:text-[#60a5fa] text-right font-bold tabular-nums outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6] focus:bg-white"
            />
          </div>

          {/* 주문 수량 (장) */}
          <div className="flex flex-col gap-1 lg:col-span-1">
            <label className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">수량 (장)</label>
            <input
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 0))}
              className="w-full px-2 py-2 text-[13px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] text-right font-bold tabular-nums outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
            />
          </div>

          {/* 저장 버튼 */}
          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full py-2 px-3.5 text-[13px] font-semibold rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white transition-colors cursor-pointer"
            >
              주문 저장 ({formatCurrency(unitPrice * quantity)}원)
            </button>
          </div>
        </div>

        {/* 직접 색상 입력 선택 시 또는 메모 입력 보조 행 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {selectedColor === CUSTOM_COLOR_VALUE && (
            <input
              type="text"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              placeholder="직접 추가할 색상명 입력 (예: 아이보리, 버건디)"
              className="w-full px-2.5 py-1.5 text-[12.5px] rounded-[6px] border border-[#2563eb] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none"
            />
          )}
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="비고 / 메모 입력 (선택)"
            className={`w-full px-2.5 py-1.5 text-[12.5px] rounded-[6px] border border-[#e5e7eb] dark:border-[#334155] bg-[#f9fafb] dark:bg-[#162032] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] ${
              selectedColor !== CUSTOM_COLOR_VALUE ? 'sm:col-span-2' : ''
            }`}
          />
        </div>

        {savedNotice && (
          <div className="p-2.5 bg-[#ecfdf5] dark:bg-[#34d399]/15 border border-[#a7f3d0] dark:border-[#34d399]/30 rounded-[8px] flex items-center gap-2 text-[12.5px] font-semibold text-[#059669] dark:text-[#34d399] animate-fadeIn">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}
      </form>

      {/* 필터 바 (기존 필터 그대로 유지) */}
      <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-[#1e293b] px-3.5 py-3 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155]">
        <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] flex items-center gap-1">
          <Filter size={13} />
          <span>필터</span>
        </span>
        <select
          value={filterGarment}
          onChange={(e) => setFilterGarment(e.target.value)}
          className="px-2.5 py-1.5 text-[12.5px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none"
        >
          <option value="ALL">전체 의류 ({uniqueGarments.length})</option>
          {uniqueGarments.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          value={filterColor}
          onChange={(e) => setFilterColor(e.target.value)}
          className="px-2.5 py-1.5 text-[12.5px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none"
        >
          <option value="ALL">전체 색상 ({uniqueColors.length})</option>
          {uniqueColors.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="px-2.5 py-1.5 text-[12.5px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none"
        />

        {(filterGarment !== 'ALL' || filterColor !== 'ALL' || filterDate) && (
          <button
            type="button"
            onClick={() => {
              setFilterGarment('ALL');
              setFilterColor('ALL');
              setFilterDate('');
            }}
            className="text-[12px] text-[#2563eb] dark:text-[#60a5fa] font-semibold hover:underline cursor-pointer"
          >
            필터 초기화
          </button>
        )}
      </div>

      {/* 의류별 · 색상별 누적 수량 및 금액 집계 (클릭 시 아래 상세 내역 필터링, 미클릭 시 전부 표시) */}
      <div className="bg-white dark:bg-[#1e293b] p-[18px] rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-[14px] font-bold text-[#111827] dark:text-[#f8fafc]">
              의류별 · 색상별 누적 수량 및 금액 집계
            </h2>
            <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
              아래 디자인 카드를 클릭하면 해당 디자인의 주문 내역만 표시되며, 선택을 해제하면 전체 내역이 표시됩니다.
            </p>
          </div>
          {selectedSummaryKey && (
            <button
              type="button"
              onClick={() => setSelectedSummaryKey(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#eef2ff] dark:bg-[#3b82f6]/15 text-[#2563eb] dark:text-[#60a5fa] text-[12px] font-semibold hover:bg-[#dbeafe] transition cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>전체 내역 보기</span>
            </button>
          )}
        </div>

        {summaryByGarmentColor.length === 0 ? (
          <p className="text-[13px] text-[#6b7280] dark:text-[#94a3b8] py-2">
            집계할 주문 내역이 없습니다.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {summaryByGarmentColor.map((item) => {
              const isSelected = selectedSummaryKey === item.key;
              const swatch = getColorTheme(item.color);

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setSelectedSummaryKey((prev) => (prev === item.key ? null : item.key))
                  }
                  className={`px-3 py-2.5 rounded-[8px] text-[13px] flex items-center gap-2 border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white border-[#1e293b] dark:border-[#3b82f6] shadow-sm'
                      : 'bg-[#f9fafb] dark:bg-[#162032] text-[#111827] dark:text-[#f8fafc] border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:border-[#9ca3af]'
                  }`}
                >
                  <GarmentIcon
                    name={item.garmentName}
                    size={15}
                    className={isSelected ? 'text-white' : undefined}
                  />
                  <span className="font-semibold">{item.garmentName}</span>
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border font-semibold inline-flex items-center gap-1 ${
                      isSelected
                        ? 'bg-white/20 border-white/25 text-white'
                        : 'bg-white dark:bg-[#1e293b] border-[#e5e7eb] dark:border-[#334155] text-[#374151] dark:text-[#e2e8f0]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full border border-black/20"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    {item.color}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#eef2ff] dark:bg-[#3b82f6]/15 text-[#2563eb] dark:text-[#60a5fa]'
                    }`}
                  >
                    주문 {item.orderCount}건
                  </span>
                  <span className="font-bold tabular-nums ml-0.5">
                    {item.totalQty.toLocaleString()}장
                  </span>
                  {item.totalAmount > 0 && (
                    <span
                      className={`text-[12px] font-semibold tabular-nums ${
                        isSelected ? 'text-white/90' : 'text-[#2563eb] dark:text-[#60a5fa]'
                      }`}
                    >
                      ({formatCurrency(item.totalAmount)}원)
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 날짜별 상세 주문 테이블 */}
      <div
        ref={detailTableRef}
        className="bg-white dark:bg-[#1e293b] rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#e5e7eb] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[14px] font-bold text-[#111827] dark:text-[#f8fafc]">
              날짜별 주문 상세 내역
            </h2>
            {selectedSummaryItem ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1e293b] dark:bg-[#3b82f6] text-white text-[11.5px] font-semibold">
                <span>
                  선택됨: {selectedSummaryItem.garmentName} · {selectedSummaryItem.color}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSummaryKey(null)}
                  className="hover:text-red-200 cursor-pointer ml-0.5"
                  title="선택 해제 (전체 내역 보기)"
                >
                  ✕
                </button>
              </span>
            ) : (
              <span className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] font-medium">
                (전체 내역 표시 중)
              </span>
            )}
          </div>
          <span className="text-[12px] text-[#6b7280] dark:text-[#94a3b8] font-semibold tabular-nums">
            총 {detailOrders.length}건 · {totalQuantity.toLocaleString()}장
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] text-left">
            <thead className="bg-[#f9fafb] dark:bg-[#162032] text-[#6b7280] dark:text-[#94a3b8] text-[12px] font-semibold border-b border-[#e5e7eb] dark:border-[#334155]">
              <tr>
                <th className="px-3.5 py-2.5">주문 날짜</th>
                <th className="px-3.5 py-2.5">의류명</th>
                <th className="px-3.5 py-2.5">색상</th>
                <th className="px-3.5 py-2.5 text-right">단가 (원)</th>
                <th className="px-3.5 py-2.5 text-right">주문 수량</th>
                <th className="px-3.5 py-2.5 text-right">발주 금액</th>
                <th className="px-3.5 py-2.5">비고</th>
                <th className="px-3.5 py-2.5 text-center">작업자</th>
                <th className="px-3.5 py-2.5 text-center">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb] dark:divide-[#334155] tabular-nums">
              {detailOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[#6b7280] dark:text-[#94a3b8]">
                    등록된 주문 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                detailOrders.map((order) => {
                  const itemAmount = (order.unitPrice || 0) * order.quantity;
                  return (
                    <tr key={order.id} className="hover:bg-[#f3f4f6] dark:hover:bg-[#263348] transition-colors">
                      <td className="px-3.5 py-3 text-[12.5px] text-[#6b7280] dark:text-[#94a3b8] whitespace-nowrap">
                        {order.orderDate}
                      </td>
                      <td className="px-3.5 py-3 font-semibold text-[#111827] dark:text-[#f8fafc]">
                        {order.garmentName}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f7fa] dark:bg-[#0f172a] text-[#374151] dark:text-[#e2e8f0] text-[11.5px] font-semibold border border-[#e5e7eb] dark:border-[#334155]">
                          {order.color}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-right text-[12.5px] text-[#6b7280] dark:text-[#94a3b8]">
                        {order.unitPrice ? `${formatCurrency(order.unitPrice)}원` : '-'}
                      </td>
                      <td className="px-3.5 py-3 text-right font-bold text-[#111827] dark:text-[#f8fafc]">
                        {order.quantity.toLocaleString()} 장
                      </td>
                      <td className="px-3.5 py-3 text-right font-bold text-[#2563eb] dark:text-[#60a5fa]">
                        {itemAmount > 0 ? `${formatCurrency(itemAmount)}원` : '-'}
                      </td>
                      <td
                        className="px-3.5 py-3 text-[12px] text-[#6b7280] dark:text-[#94a3b8] max-w-[160px] truncate"
                        title={order.memo}
                      >
                        {order.memo || '-'}
                      </td>
                      <td className="px-3.5 py-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#fdf0e8] text-[#944c27] border border-[#f0cbb4]">
                          {order.author || '신인수'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeleteOrder(order)}
                          className="p-1 text-[#9ca3af] hover:text-[#dc2626] rounded transition cursor-pointer"
                          title="삭제"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
