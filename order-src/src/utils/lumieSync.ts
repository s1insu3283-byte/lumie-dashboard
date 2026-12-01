import { Store, StoreOrder } from '../types/store';

interface LumieBridgeApi {
  getActiveAuthor: () => string;
  syncStoreFromOrder: (payload: { id: string; name: string; author: string }) => { created: boolean };
  syncOrdersToStoreLedger: (payload: {
    orders: StoreOrder[];
    storeName: string;
    author: string;
  }) => { syncedCount: number; totalShip: number };
  removeLinkedOrderFromStoreLedger: (orderId: string, author?: string) => boolean;
  logActivity: (
    moduleId: string,
    action: string,
    detail: string,
    amount?: number | null,
    explicitAuthor?: string | null
  ) => void;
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

export function syncAddedStoreToLedger(store: Store, author: string): boolean {
  const b = getBridge();
  if (!b) return false;
  const res = b.syncStoreFromOrder({ id: store.id, name: store.name, author });
  return Boolean(res?.created);
}

export function syncOrdersToLedger(orders: StoreOrder[], storeName: string, author: string) {
  const b = getBridge();
  if (!b) return { syncedCount: 0, totalShip: 0 };
  return b.syncOrdersToStoreLedger({ orders, storeName, author });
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
