import { Store, StoreOrder } from '../types/store';

interface LumieBridgeApi {
  getActiveAuthor: () => string;
  syncStoreFromOrder: (payload: { id: string; name: string; author: string }) => { created: boolean };
  syncDesignToFactory: (payload: {
    id: string;
    name: string;
    code?: string;
    colors?: string[];
    author: string;
  }) => { created: boolean };
  syncOrdersToStoreLedger: (payload: {
    orders: StoreOrder[];
    storeName: string;
    author: string;
  }) => { syncedCount: number; totalShip: number };
  syncOrdersToFactory: (payload: {
    orders: StoreOrder[];
    storeName: string;
    designId?: string | null;
    designCode?: string;
    designColors?: string[];
    author: string;
  }) => { syncedCount: number; totalQty: number };
  removeLinkedOrderFromStoreLedger: (orderId: string, author?: string) => boolean;
  logActivity: (
    moduleId: string,
    action: string,
    detail: string,
    amount?: number | null,
    explicitAuthor?: string | null
  ) => void;
  broadcast?: (payload: Record<string, unknown>) => void;
}

function getBridge(): LumieBridgeApi | null {
  try {
    const win = window as unknown as { LumieBridge?: LumieBridgeApi };
    if (win.LumieBridge) return win.LumieBridge;
    const parentWin = window.parent as unknown as { LumieBridge?: LumieBridgeApi };
    if (parentWin && parentWin.LumieBridge) return parentWin.LumieBridge;
  } catch {
    // ignore cross-origin
  }
  return null;
}

export function getCurrentOperator(): string {
  const b = getBridge();
  return b ? b.getActiveAuthor() : '신인수';
}

// 1번 매장 추가 → 2번 매장별 입출금 + 4번 공장 발주 동시 자동 추가
export function syncAddedStoreToLedger(store: Store, author: string): boolean {
  const b = getBridge();
  if (!b) return false;
  const res = b.syncStoreFromOrder({ id: store.id, name: store.name, author });
  return Boolean(res?.created);
}

// 1번 디자인 추가/색상 갱신 → 4번 공장 발주 디자인 자동 추가
export function syncDesignToFactory(
  payload: { id: string; name: string; code?: string; colors?: string[] },
  author: string
): boolean {
  const b = getBridge();
  if (!b || typeof b.syncDesignToFactory !== 'function') return false;
  const res = b.syncDesignToFactory({ ...payload, author });
  return Boolean(res?.created);
}

// 1번 발주 등록(색상별 수량 전부) → 2번 출고 금액 + 4번 공장 발주 색상별 수량 동시 자동 반영
export function syncOrdersToLedger(
  orders: StoreOrder[],
  storeName: string,
  author: string,
  designMeta?: { designId?: string | null; designCode?: string; designColors?: string[] }
) {
  const b = getBridge();
  if (!b) return { syncedCount: 0, totalShip: 0 };
  const ledgerRes = b.syncOrdersToStoreLedger({ orders, storeName, author });
  if (typeof b.syncOrdersToFactory === 'function') {
    b.syncOrdersToFactory({
      orders,
      storeName,
      designId: designMeta?.designId || null,
      designCode: designMeta?.designCode || '',
      designColors: designMeta?.designColors || [],
      author,
    });
  }
  return ledgerRes;
}

export function removeOrderFromLedger(orderId: string, author: string) {
  const b = getBridge();
  if (!b) return false;
  return b.removeLinkedOrderFromStoreLedger(orderId, author);
}

export function logOrderActivity(action: string, detail: string, amount: number | null = null, author?: string) {
  const b = getBridge();
  if (!b) return;
  b.logActivity('order', action, detail, amount, author || getCurrentOperator());
}

export function notifyOrderDataChanged(reason = 'order-state-changed') {
  const b = getBridge();
  if (!b || typeof b.broadcast !== 'function') return;
  b.broadcast({ type: 'lumie:order-updated', reason });
}
