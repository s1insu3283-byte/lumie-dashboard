import { CostItem, MarginType } from '../types';

export interface Store {
  id: string;
  name: string;
  createdAt: string;
  createdBy?: string;
}

export interface Garment {
  id: string;
  name: string;
  storeId?: string; // 특정 매장에 연결하거나 공통 의류로 사용 가능
  createdBy?: string;
}

export interface ColorVariant {
  id: string;
  color: string;
  qty: number;
}

export interface StoreOrder {
  id: string;
  storeId: string;
  garmentName: string; // 의류별
  orderDate: string;   // 날짜별 (YYYY-MM-DD)
  color: string;       // 색깔별
  quantity: number;    // 주문 수량
  unitPrice?: number;  // 1벌 단가 (원)
  memo?: string;
  author?: string;     // 발주 등록 작업자
}

export interface GarmentCostData {
  productName: string;
  styleNo: string;
  clientName: string;
  colorVariants: ColorVariant[];
  orderQty: number;
  marginType: MarginType;
  marginPercent: number;
  applyVat: boolean;
  items: CostItem[];
  updatedBy?: string;
}
