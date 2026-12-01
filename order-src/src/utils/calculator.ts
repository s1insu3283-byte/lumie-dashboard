import { CostCategory, CostItem, MarginType } from '../types';

export const CATEGORY_LABELS: Record<CostCategory, { name: string; color: string; badge: string }> = {
  fabric: { name: '원단', color: '#B85D19', badge: 'bg-[#FAF0E6] text-[#B85D19] border border-[#E8DFD1] dark:bg-[#3D2B1F] dark:text-[#E8B993]' },
  rib: { name: '시보리', color: '#C87D55', badge: 'bg-[#FDF2EE] text-[#C87D55] border border-[#F5D5C6] dark:bg-[#4A3222] dark:text-[#F5D5C6]' },
  labor: { name: '공임', color: '#5A3E2B', badge: 'bg-[#F5EFEB] text-[#3D2B1F] border border-[#E8DFD1] dark:bg-[#3D2B1F] dark:text-[#FDFBF7]' },
  processing: { name: '후가공', color: '#E07A5F', badge: 'bg-[#FDF2EE] text-[#E07A5F] border border-[#FCD5C8] dark:bg-[#452A1C] dark:text-[#FCD5C8]' },
  submaterial: { name: '부자재', color: '#DDA15E', badge: 'bg-[#FEF9E7] text-[#9E6822] border border-[#F5E4B8] dark:bg-[#3E2E1A] dark:text-[#DDA15E]' },
  packaging: { name: '포장/기타', color: '#52B788', badge: 'bg-[#E8F5E9] text-[#2D6A4F] border border-[#C8E6C9] dark:bg-[#1E3A2F] dark:text-[#81C784]' },
  other: { name: '기타', color: '#6E5D4F', badge: 'bg-[#F5EFEB] text-[#6E5D4F] border border-[#E8DFD1] dark:bg-[#2F2118] dark:text-[#B8A89A]' },
};

// 실질 소요량 (로스율 반영)
export function getEffectiveQty(qty: number, lossPercent: number = 0): number {
  if (!qty) return 0;
  return qty * (1 + (lossPercent || 0) / 100);
}

// 개별 항목 소계 계산
export function getItemSubtotal(item: CostItem): number {
  const effectiveQty = getEffectiveQty(item.qty, item.lossPercent);
  return Math.round(item.price * effectiveQty);
}

// 1벌당 총 원가
export function getUnitTotalCost(items: CostItem[]): number {
  return items.reduce((sum, item) => sum + getItemSubtotal(item), 0);
}

// 판매 단가 계산
export function calculateSellingPrice(
  unitCost: number,
  marginType: MarginType,
  percent: number
): { sellingPrice: number; unitProfit: number; error: boolean } {
  if (unitCost <= 0) {
    return { sellingPrice: 0, unitProfit: 0, error: false };
  }

  if (marginType === 'markup') {
    const sellingPrice = Math.round(unitCost * (1 + percent / 100));
    return {
      sellingPrice,
      unitProfit: sellingPrice - unitCost,
      error: false,
    };
  } else {
    // margin (판매가 기준 마진율)
    if (percent >= 100) {
      return { sellingPrice: 0, unitProfit: 0, error: true };
    }
    const sellingPrice = Math.round(unitCost / (1 - percent / 100));
    return {
      sellingPrice,
      unitProfit: sellingPrice - unitCost,
      error: false,
    };
  }
}

// 카테고리별 합계 계산
export function getCategoryTotals(items: CostItem[]): Record<CostCategory, number> {
  const totals: Record<CostCategory, number> = {
    fabric: 0,
    rib: 0,
    labor: 0,
    processing: 0,
    submaterial: 0,
    packaging: 0,
    other: 0,
  };

  items.forEach(item => {
    totals[item.category] = (totals[item.category] || 0) + getItemSubtotal(item);
  });

  return totals;
}

// 금액 콤마 포맷
export function formatCurrency(amount: number): string {
  if (isNaN(amount)) return '0';
  return amount.toLocaleString('ko-KR');
}

// CSV 파일 내보내기 (UTF-8 BOM 추가로 엑셀 한글 깨짐 방지)
export function exportToCSV(
  productName: string,
  orderQty: number,
  items: CostItem[],
  unitCost: number,
  grandTotal: number,
  sellingPrice: number,
  totalRevenue: number,
  applyVat: boolean
) {
  const vatUnit = applyVat ? Math.round(sellingPrice * 0.1) : 0;
  const vatTotal = applyVat ? Math.round(totalRevenue * 0.1) : 0;

  const rows = [
    ['의류 단가 및 견적 산출 내역서'],
    ['품명', productName || '의류 샘플'],
    ['생산 수량', `${orderQty} 장`],
    ['작성일자', new Date().toLocaleDateString('ko-KR')],
    [],
    ['항목명', '구분', '단위', '단가 (원)', '소요량', '로스율 (%)', '실질소요량', '계산 금액 (원)', '비고'],
    ...items.map(item => {
      const effectiveQty = getEffectiveQty(item.qty, item.lossPercent);
      const subtotal = getItemSubtotal(item);
      return [
        `"${item.name}"`,
        CATEGORY_LABELS[item.category]?.name || '기타',
        item.unit,
        item.price,
        item.qty,
        `${item.lossPercent || 0}%`,
        effectiveQty.toFixed(2),
        subtotal,
        `"${item.notes || ''}"`,
      ];
    }),
    [],
    ['1벌당 제조 원가', '', '', '', '', '', '', unitCost],
    ['총 생산 원가 (총 수량 기준)', '', '', '', '', '', '', grandTotal],
    ['1벌당 공급 단가', '', '', '', '', '', '', sellingPrice],
    ['총 예상 매출 (공급가)', '', '', '', '', '', '', totalRevenue],
  ];

  if (applyVat) {
    rows.push(['1벌당 부가세 (VAT 10%)', '', '', '', '', '', '', vatUnit]);
    rows.push(['1벌당 최종 판매가 (VAT 포함)', '', '', '', '', '', '', sellingPrice + vatUnit]);
    rows.push(['총 견적 금액 (VAT 포함)', '', '', '', '', '', '', totalRevenue + vatTotal]);
  }

  const csvContent = '\uFEFF' + rows.map(e => e.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const cleanName = (productName || '의류_단가_계산서').replace(/[^\w가-힣]/g, '_');
  link.setAttribute('download', `${cleanName}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
