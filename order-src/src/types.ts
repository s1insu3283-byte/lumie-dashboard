export type CostCategory = 
  | 'fabric'       // 원단
  | 'rib'          // 시보리/배색
  | 'labor'        // 공임 (봉제/재단/완성)
  | 'processing'   // 후가공 (나염/자수/워싱)
  | 'submaterial'  // 부자재 (단추/지퍼/스냅/스트링/라벨)
  | 'packaging'    // 포장 (폴리백/박스/택/행거)
  | 'other';       // 기타

export interface CostItem {
  id: string;
  name: string;
  category: CostCategory;
  unit: string;        // 야드(yd), 개(ea), 건(job), m, 세트(set) 등
  price: number;       // 단가 (원)
  qty: number;         // 소요량
  lossPercent: number; // 로스율 (%)
  notes?: string;      // 메모/비고
}

export type MarginType = 'markup' | 'margin';

export interface CompanyInfo {
  name: string;
  representative: string;
  bizNumber: string;
  address: string;
  contact: string;
  email: string;
}

export interface QuotationData {
  productName: string;
  styleNo: string;
  clientName: string;
  orderQty: number;
  marginType: MarginType;
  marginPercent: number;
  applyVat: boolean;
  notes: string;
  companyInfo: CompanyInfo;
  items: CostItem[];
}
