import React, { useMemo, useState } from 'react';
import { Garment, GarmentCostData, Store, StoreOrder } from '../types/store';
import { calculateSellingPrice, formatCurrency, getUnitTotalCost } from '../utils/calculator';
import { GarmentIcon } from './GarmentIcon';
import { getGarmentMeta } from '../utils/garmentType';
import { ArrowLeft, Calendar, Download, TrendingUp, BarChart3, ExternalLink } from 'lucide-react';

interface MonthlyProfitDashboardProps {
  garments: Garment[];
  orders: StoreOrder[];
  stores: Store[];
  garmentCostsMap: Record<string, GarmentCostData>;
  onBackToCalculator: () => void;
  onSelectGarmentAndOpenCalculator: (garmentId: string) => void;
}

interface DesignProfitRow {
  garmentId: string | null;
  garmentName: string;
  unitCost: number;
  defaultSellingPrice: number;
  totalQty: number;
  orderCount: number;
  storeCount: number;
  totalProductionCost: number;
  totalSupplyRevenue: number;
  netProfit: number;
  profitRate: number;
}

interface MonthlySummaryRow {
  month: string; // YYYY-MM
  orderCount: number;
  totalQty: number;
  totalProductionCost: number;
  totalSupplyRevenue: number;
  netProfit: number;
  profitRate: number;
}

const formatMonthLabel = (ym: string) => {
  if (ym === 'ALL') return '전체 기간';
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return `${y}년 ${parseInt(m, 10)}월`;
};

export const MonthlyProfitDashboard: React.FC<MonthlyProfitDashboardProps> = ({
  garments,
  orders,
  garmentCostsMap,
  onBackToCalculator,
  onSelectGarmentAndOpenCalculator,
}) => {
  // 선택된 연월 ('ALL' 또는 'YYYY-MM')
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');

  // 디자인명으로 원가 정보 조회 헬퍼
  const findCostInfoByName = useMemo(() => {
    const map = new Map<string, { garmentId: string | null; unitCost: number; defaultSellingPrice: number }>();

    garments.forEach((g) => {
      const costData = garmentCostsMap[g.id];
      const unitCost = costData ? getUnitTotalCost(costData.items) : 0;
      const defaultSellingPrice = costData
        ? calculateSellingPrice(unitCost, costData.marginType, costData.marginPercent).sellingPrice
        : 0;
      map.set(g.name, { garmentId: g.id, unitCost, defaultSellingPrice });
      if (costData && costData.productName && costData.productName !== g.name) {
        map.set(costData.productName, { garmentId: g.id, unitCost, defaultSellingPrice });
      }
    });

    return map;
  }, [garments, garmentCostsMap]);

  // 주문 데이터에 존재하는 모든 연월 추출 (최신순)
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.orderDate && o.orderDate.length >= 7) {
        set.add(o.orderDate.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  // 선택 월 기준 필터링된 주문
  const filteredOrders = useMemo(() => {
    if (selectedMonth === 'ALL') return orders;
    return orders.filter((o) => o.orderDate && o.orderDate.startsWith(selectedMonth));
  }, [orders, selectedMonth]);

  // 1. 모든 디자인별 제작 원가 / 공급가액 / 이익분 집계
  const designRows = useMemo<DesignProfitRow[]>(() => {
    const aggMap = new Map<
      string,
      {
        garmentId: string | null;
        garmentName: string;
        unitCost: number;
        defaultSellingPrice: number;
        totalQty: number;
        orderCount: number;
        storeIds: Set<string>;
        totalSupplyRevenue: number;
      }
    >();

    // 등록된 모든 의류 디자인을 먼저 행으로 등록 (주문이 0건이어도 모든 디자인이 나열되도록)
    garments.forEach((g) => {
      const info = findCostInfoByName.get(g.name) || {
        garmentId: g.id,
        unitCost: 0,
        defaultSellingPrice: 0,
      };
      aggMap.set(g.name, {
        garmentId: g.id,
        garmentName: g.name,
        unitCost: info.unitCost,
        defaultSellingPrice: info.defaultSellingPrice,
        totalQty: 0,
        orderCount: 0,
        storeIds: new Set(),
        totalSupplyRevenue: 0,
      });
    });

    // 필터링된 주문을 디자인별로 합산
    filteredOrders.forEach((o) => {
      const info = findCostInfoByName.get(o.garmentName) || {
        garmentId: null,
        unitCost: 0,
        defaultSellingPrice: 0,
      };
      let entry = aggMap.get(o.garmentName);
      if (!entry) {
        entry = {
          garmentId: info.garmentId,
          garmentName: o.garmentName,
          unitCost: info.unitCost,
          defaultSellingPrice: info.defaultSellingPrice,
          totalQty: 0,
          orderCount: 0,
          storeIds: new Set(),
          totalSupplyRevenue: 0,
        };
        aggMap.set(o.garmentName, entry);
      }

      const appliedSellingUnit =
        o.unitPrice && o.unitPrice > 0 ? o.unitPrice : entry.defaultSellingPrice;

      entry.totalQty += o.quantity;
      entry.orderCount += 1;
      entry.storeIds.add(o.storeId);
      entry.totalSupplyRevenue += appliedSellingUnit * o.quantity;
    });

    return Array.from(aggMap.values())
      .map((entry) => {
        const totalProductionCost = entry.unitCost * entry.totalQty;
        const netProfit = entry.totalSupplyRevenue - totalProductionCost;
        const profitRate =
          entry.totalSupplyRevenue > 0 ? (netProfit / entry.totalSupplyRevenue) * 100 : 0;

        return {
          garmentId: entry.garmentId,
          garmentName: entry.garmentName,
          unitCost: entry.unitCost,
          defaultSellingPrice: entry.defaultSellingPrice,
          totalQty: entry.totalQty,
          orderCount: entry.orderCount,
          storeCount: entry.storeIds.size,
          totalProductionCost,
          totalSupplyRevenue: entry.totalSupplyRevenue,
          netProfit,
          profitRate,
        };
      })
      .sort((a, b) => b.totalSupplyRevenue - a.totalSupplyRevenue || b.totalQty - a.totalQty);
  }, [garments, filteredOrders, findCostInfoByName]);

  // 전체 합계 (선택 월 기준)
  const totals = useMemo(() => {
    const totalQty = designRows.reduce((s, r) => s + r.totalQty, 0);
    const totalOrderCount = designRows.reduce((s, r) => s + r.orderCount, 0);
    const totalProductionCost = designRows.reduce((s, r) => s + r.totalProductionCost, 0);
    const totalSupplyRevenue = designRows.reduce((s, r) => s + r.totalSupplyRevenue, 0);
    const totalNetProfit = totalSupplyRevenue - totalProductionCost;
    const profitRate = totalSupplyRevenue > 0 ? (totalNetProfit / totalSupplyRevenue) * 100 : 0;
    const orderedDesignCount = designRows.filter((r) => r.totalQty > 0).length;

    return {
      totalQty,
      totalOrderCount,
      totalProductionCost,
      totalSupplyRevenue,
      totalNetProfit,
      profitRate,
      orderedDesignCount,
    };
  }, [designRows]);

  // 2. 월별 당기 순이익 추이 집계 (전체 주문 기준)
  const monthlyRows = useMemo<MonthlySummaryRow[]>(() => {
    const map = new Map<
      string,
      { orderCount: number; totalQty: number; totalProductionCost: number; totalSupplyRevenue: number }
    >();

    orders.forEach((o) => {
      const month = o.orderDate && o.orderDate.length >= 7 ? o.orderDate.slice(0, 7) : '미지정';
      const info = findCostInfoByName.get(o.garmentName) || {
        garmentId: null,
        unitCost: 0,
        defaultSellingPrice: 0,
      };
      const unitSell = o.unitPrice && o.unitPrice > 0 ? o.unitPrice : info.defaultSellingPrice;
      const prodCost = info.unitCost * o.quantity;
      const supplyRev = unitSell * o.quantity;

      const prev = map.get(month) || {
        orderCount: 0,
        totalQty: 0,
        totalProductionCost: 0,
        totalSupplyRevenue: 0,
      };
      prev.orderCount += 1;
      prev.totalQty += o.quantity;
      prev.totalProductionCost += prodCost;
      prev.totalSupplyRevenue += supplyRev;
      map.set(month, prev);
    });

    return Array.from(map.entries())
      .map(([month, v]) => {
        const netProfit = v.totalSupplyRevenue - v.totalProductionCost;
        const profitRate = v.totalSupplyRevenue > 0 ? (netProfit / v.totalSupplyRevenue) * 100 : 0;
        return {
          month,
          orderCount: v.orderCount,
          totalQty: v.totalQty,
          totalProductionCost: v.totalProductionCost,
          totalSupplyRevenue: v.totalSupplyRevenue,
          netProfit,
          profitRate,
        };
      })
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [orders, findCostInfoByName]);

  const maxMonthlyRevenue = useMemo(
    () => Math.max(1, ...monthlyRows.map((m) => Math.max(m.totalSupplyRevenue, m.totalProductionCost))),
    [monthlyRows]
  );

  // 손익 현황 엑셀(CSV) 내보내기
  const handleExportProfitCSV = () => {
    const header = ['디자인명', '주문매장수', '주문건수', '총주문수량(장)', '1벌제조원가(원)', '총제작원가(원)', '총공급가액(원)', '이익분_당기순이익(원)', '이익률(%)'];
    const rows = designRows.map((r) => [
      `"${r.garmentName.replace(/"/g, '""')}"`,
      r.storeCount,
      r.orderCount,
      r.totalQty,
      Math.round(r.unitCost),
      Math.round(r.totalProductionCost),
      Math.round(r.totalSupplyRevenue),
      Math.round(r.netProfit),
      r.profitRate.toFixed(1),
    ]);
    rows.push([
      '"전체 합계"',
      '-',
      totals.totalOrderCount,
      totals.totalQty,
      '-',
      Math.round(totals.totalProductionCost),
      Math.round(totals.totalSupplyRevenue),
      Math.round(totals.totalNetProfit),
      totals.profitRate.toFixed(1),
    ]);

    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `루미_월별당기순이익_${selectedMonth === 'ALL' ? '전체' : selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* 상단 페이지 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#111827] dark:text-[#f8fafc]">
              월별 당기 순이익 · 디자인별 손익 현황
            </h1>
            <span className="inline-flex items-center text-[12px] px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] text-[#2563eb] dark:text-[#60a5fa] font-semibold">
              {formatMonthLabel(selectedMonth)}
            </span>
          </div>
          <p className="text-[13px] text-[#6b7280] dark:text-[#94a3b8] mt-0.5">
            모든 의류 디자인의 누적 주문 수량을 기준으로 총 제작 원가, 총 공급가액, 당기 순이익(이익분)을 월별로 자동 집계합니다.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportProfitCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-medium transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>손익표 엑셀</span>
          </button>
          <button
            type="button"
            onClick={onBackToCalculator}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>단가 계산기로 돌아가기</span>
          </button>
        </div>
      </div>

      {/* 월별 기간 선택 필터 바 (store-ledger .filter-bar 동일 스타일) */}
      <div className="bg-white dark:bg-[#1e293b] px-3.5 py-3 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] inline-flex items-center gap-1 mr-1">
            <Calendar size={13} />
            <span>월별 조회:</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonth('ALL')}
            className={`px-2.5 py-1 text-[12px] font-semibold rounded-full border transition-colors cursor-pointer ${
              selectedMonth === 'ALL'
                ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white border-[#1e293b] dark:border-[#3b82f6]'
                : 'bg-[#f5f7fa] dark:bg-[#0f172a] text-[#374151] dark:text-[#e2e8f0] border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f3f4f6] dark:hover:bg-[#263348]'
            }`}
          >
            전체 누적
          </button>
          {availableMonths.map((ym) => (
            <button
              key={ym}
              type="button"
              onClick={() => setSelectedMonth(ym)}
              className={`px-2.5 py-1 text-[12px] font-semibold rounded-full border transition-colors tabular-nums cursor-pointer ${
                selectedMonth === ym
                  ? 'bg-[#1e293b] dark:bg-[#3b82f6] text-white border-[#1e293b] dark:border-[#3b82f6]'
                  : 'bg-[#f5f7fa] dark:bg-[#0f172a] text-[#374151] dark:text-[#e2e8f0] border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f3f4f6] dark:hover:bg-[#263348]'
              }`}
            >
              {formatMonthLabel(ym)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="month"
            value={selectedMonth === 'ALL' ? '' : selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value || 'ALL')}
            aria-label="특정 연월 직접 선택"
            className="px-2.5 py-1 text-[12px] rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none"
          />
          {selectedMonth !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedMonth('ALL')}
              className="text-[12px] text-[#2563eb] dark:text-[#60a5fa] font-semibold hover:underline cursor-pointer"
            >
              전체
            </button>
          )}
        </div>
      </div>

      {/* 상단 4대 요약 카드 (store-ledger .summary-grid-4 동일 스타일) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 tabular-nums">
        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            총 발주 수량 ({formatMonthLabel(selectedMonth)})
          </div>
          <div className="text-[21px] font-extrabold text-[#111827] dark:text-[#f8fafc] tracking-[-0.02em]">
            {totals.totalQty.toLocaleString()} <span className="text-[13px] font-medium text-[#6b7280]">장</span>
          </div>
          <div className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] mt-1">
            주문 {totals.totalOrderCount}건 · {totals.orderedDesignCount}개 디자인 발주
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            총 제작 원가 합계
          </div>
          <div className="text-[21px] font-extrabold text-[#111827] dark:text-[#f8fafc] tracking-[-0.02em]">
            {formatCurrency(totals.totalProductionCost)}{' '}
            <span className="text-[13px] font-medium text-[#6b7280]">원</span>
          </div>
          <div className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] mt-1">
            디자인별 1벌 원가 × 주문 수량
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8] mb-1.5">
            총 공급가액 합계 (매출)
          </div>
          <div className="text-[21px] font-extrabold text-[#2563eb] dark:text-[#60a5fa] tracking-[-0.02em]">
            {formatCurrency(totals.totalSupplyRevenue)}{' '}
            <span className="text-[13px] font-medium text-[#6b7280]">원</span>
          </div>
          <div className="text-[11.5px] text-[#6b7280] dark:text-[#94a3b8] mt-1">
            VAT 포함 참고: {formatCurrency(Math.round(totals.totalSupplyRevenue * 1.1))}원
          </div>
        </div>

        <div className="bg-white dark:bg-[#1e293b] px-[18px] py-4 rounded-[10px] border-2 border-[#059669]/30 dark:border-[#34d399]/35 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <div className="text-[12px] font-semibold text-[#059669] dark:text-[#34d399] mb-1.5 flex items-center justify-between">
            <span>당기 순이익 (이익분)</span>
            <TrendingUp size={14} />
          </div>
          <div
            className={`text-[21px] font-extrabold tracking-[-0.02em] ${
              totals.totalNetProfit >= 0
                ? 'text-[#059669] dark:text-[#34d399]'
                : 'text-[#dc2626] dark:text-[#f87171]'
            }`}
          >
            {totals.totalNetProfit >= 0 ? '+' : ''}
            {formatCurrency(totals.totalNetProfit)}{' '}
            <span className="text-[13px] font-medium text-[#6b7280]">원</span>
          </div>
          <div className="text-[11.5px] font-semibold text-[#059669] dark:text-[#34d399] mt-1">
            평균 순이익률 {totals.profitRate.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* 1. 모든 디자인별 제작 원가 / 공급가액 / 이익분 상세 테이블 */}
      <div className="bg-white dark:bg-[#1e293b] rounded-[10px] border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#e5e7eb] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#111827] dark:text-[#f8fafc]">
              디자인별 제작 원가 · 공급가액 · 이익분 상세 ({formatMonthLabel(selectedMonth)})
            </h2>
            <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
              디자인 행을 클릭하면 해당 의류의 원가 계산기로 바로 이동합니다.
            </p>
          </div>
          <span className="text-[12px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">
            전체 {designRows.length}개 디자인
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px] text-left">
            <thead className="bg-[#f9fafb] dark:bg-[#162032] text-[#6b7280] dark:text-[#94a3b8] text-[12px] font-semibold border-b border-[#e5e7eb] dark:border-[#334155]">
              <tr>
                <th className="px-4 py-2.5">의류 디자인</th>
                <th className="px-3 py-2.5 text-center">발주 현황</th>
                <th className="px-3 py-2.5 text-right">주문 수량</th>
                <th className="px-3 py-2.5 text-right">1벌 원가</th>
                <th className="px-3 py-2.5 text-right">총 제작 원가</th>
                <th className="px-3 py-2.5 text-right">총 공급가액</th>
                <th className="px-3 py-2.5 text-right">이익분 (순이익)</th>
                <th className="px-4 py-2.5 text-right">이익률</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb] dark:divide-[#334155] tabular-nums">
              {designRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#6b7280] dark:text-[#94a3b8]">
                    등록된 의류 디자인이 없습니다.
                  </td>
                </tr>
              ) : (
                designRows.map((row) => {
                  const meta = getGarmentMeta(row.garmentName);
                  return (
                    <tr
                      key={row.garmentName}
                      onClick={() => {
                        if (row.garmentId) onSelectGarmentAndOpenCalculator(row.garmentId);
                      }}
                      className={`transition-colors ${
                        row.garmentId ? 'cursor-pointer hover:bg-[#f3f4f6] dark:hover:bg-[#263348]' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <GarmentIcon name={row.garmentName} size={16} />
                          <span className="font-semibold text-[#111827] dark:text-[#f8fafc]">
                            {row.garmentName}
                          </span>
                          <span className={`text-[10.5px] px-1.5 py-[1px] rounded-full font-semibold ${meta.badgeBg}`}>
                            {meta.label}
                          </span>
                          {row.garmentId && (
                            <ExternalLink size={11} className="text-[#9ca3af] shrink-0" />
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center text-[12px] text-[#6b7280] dark:text-[#94a3b8] whitespace-nowrap">
                        {row.orderCount > 0 ? `${row.storeCount}개 매장 · ${row.orderCount}건` : '주문 없음'}
                      </td>

                      <td className="px-3 py-3 text-right font-bold text-[#111827] dark:text-[#f8fafc] whitespace-nowrap">
                        {row.totalQty.toLocaleString()} 장
                      </td>

                      <td className="px-3 py-3 text-right text-[#6b7280] dark:text-[#94a3b8] whitespace-nowrap">
                        {row.unitCost > 0 ? `${formatCurrency(row.unitCost)}원` : '-'}
                      </td>

                      <td className="px-3 py-3 text-right font-semibold text-[#111827] dark:text-[#f8fafc] whitespace-nowrap">
                        {formatCurrency(row.totalProductionCost)}원
                      </td>

                      <td className="px-3 py-3 text-right font-bold text-[#2563eb] dark:text-[#60a5fa] whitespace-nowrap">
                        {formatCurrency(row.totalSupplyRevenue)}원
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span
                          className={`font-extrabold ${
                            row.netProfit > 0
                              ? 'text-[#059669] dark:text-[#34d399]'
                              : row.netProfit < 0
                              ? 'text-[#dc2626] dark:text-[#f87171]'
                              : 'text-[#6b7280] dark:text-[#94a3b8]'
                          }`}
                        >
                          {row.netProfit > 0 ? '+' : ''}
                          {formatCurrency(row.netProfit)}원
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${
                            row.netProfit > 0
                              ? 'bg-[#ecfdf5] text-[#059669] dark:bg-[#34d399]/15 dark:text-[#34d399]'
                              : row.netProfit < 0
                              ? 'bg-[#fef2f2] text-[#dc2626] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                              : 'bg-[#f5f7fa] text-[#6b7280] dark:bg-[#0f172a] dark:text-[#94a3b8]'
                          }`}
                        >
                          {row.profitRate.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-[#f9fafb] dark:bg-[#162032] border-t-2 border-[#e5e7eb] dark:border-[#334155] font-bold tabular-nums">
              <tr>
                <td className="px-4 py-3 text-[#111827] dark:text-[#f8fafc]">전체 합계</td>
                <td className="px-3 py-3 text-center text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
                  총 {totals.totalOrderCount}건
                </td>
                <td className="px-3 py-3 text-right text-[#111827] dark:text-[#f8fafc]">
                  {totals.totalQty.toLocaleString()} 장
                </td>
                <td className="px-3 py-3 text-right text-[#6b7280] dark:text-[#94a3b8]">-</td>
                <td className="px-3 py-3 text-right text-[#111827] dark:text-[#f8fafc]">
                  {formatCurrency(totals.totalProductionCost)}원
                </td>
                <td className="px-3 py-3 text-right text-[#2563eb] dark:text-[#60a5fa]">
                  {formatCurrency(totals.totalSupplyRevenue)}원
                </td>
                <td className="px-3 py-3 text-right text-[#059669] dark:text-[#34d399] text-[14px] font-extrabold">
                  {totals.totalNetProfit >= 0 ? '+' : ''}
                  {formatCurrency(totals.totalNetProfit)}원
                </td>
                <td className="px-4 py-3 text-right text-[#059669] dark:text-[#34d399]">
                  {totals.profitRate.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 2. 월별 당기 순이익 추이 차트 & 요약표 (store-ledger .chart-card 스타일) */}
      <div className="bg-white dark:bg-[#1e293b] rounded-[10px] p-5 border border-[#e5e7eb] dark:border-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 size={17} className="text-[#1e293b] dark:text-[#60a5fa]" />
            <h2 className="text-[14.5px] font-bold text-[#111827] dark:text-[#f8fafc]">
              월별 제작 원가 · 공급가액 · 당기 순이익 추이
            </h2>
          </div>
          <div className="flex items-center gap-3.5 text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#1e293b] dark:bg-[#94a3b8]" />
              제작 원가
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2563eb]" />
              공급가액
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#059669]" />
              당기 순이익
            </span>
          </div>
        </div>

        {monthlyRows.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-[#6b7280] dark:text-[#94a3b8]">
            아직 월별 주문 내역이 없습니다.
          </div>
        ) : (
          <>
            {/* 막대 그래프 (클릭 시 해당 월 필터 적용) */}
            <div className="space-y-3">
              {monthlyRows.map((m) => {
                const costPct = Math.min(100, (m.totalProductionCost / maxMonthlyRevenue) * 100);
                const revPct = Math.min(100, (m.totalSupplyRevenue / maxMonthlyRevenue) * 100);
                const profitPct = Math.min(100, (Math.max(0, m.netProfit) / maxMonthlyRevenue) * 100);
                const isActive = selectedMonth === m.month;

                return (
                  <div
                    key={m.month}
                    onClick={() => setSelectedMonth(isActive ? 'ALL' : m.month)}
                    className={`p-3 rounded-[8px] border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#2563eb] bg-[#eef2ff]/60 dark:bg-[#3b82f6]/15'
                        : 'border-[#e5e7eb] dark:border-[#334155] hover:bg-[#f9fafb] dark:hover:bg-[#162032]'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-[110px_1fr_240px] items-center gap-3">
                      <div className="tabular-nums">
                        <div className="text-[13px] font-bold text-[#111827] dark:text-[#f8fafc]">
                          {formatMonthLabel(m.month)}
                        </div>
                        <div className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                          {m.totalQty.toLocaleString()}장 · {m.orderCount}건
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-2 bg-[#f5f7fa] dark:bg-[#0f172a] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1e293b] dark:bg-[#94a3b8] rounded-full transition-all"
                            style={{ width: `${costPct}%` }}
                          />
                        </div>
                        <div className="h-2 bg-[#f5f7fa] dark:bg-[#0f172a] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2563eb] rounded-full transition-all"
                            style={{ width: `${revPct}%` }}
                          />
                        </div>
                        <div className="h-2 bg-[#f5f7fa] dark:bg-[#0f172a] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#059669] rounded-full transition-all"
                            style={{ width: `${profitPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-left md:text-right text-[12px] tabular-nums space-y-0.5">
                        <div className="text-[#6b7280] dark:text-[#94a3b8]">
                          원가 <strong className="text-[#111827] dark:text-[#f8fafc]">{formatCurrency(m.totalProductionCost)}원</strong> · 매출{' '}
                          <strong className="text-[#2563eb] dark:text-[#60a5fa]">{formatCurrency(m.totalSupplyRevenue)}원</strong>
                        </div>
                        <div className="font-extrabold text-[13px] text-[#059669] dark:text-[#34d399]">
                          당기 순이익 {m.netProfit >= 0 ? '+' : ''}
                          {formatCurrency(m.netProfit)}원 ({m.profitRate.toFixed(1)}%)
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
