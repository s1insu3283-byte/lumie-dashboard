import { Garment } from '../types/store';

export interface NewArrivalPhotoObj {
  name?: string;
  dataUrl: string;
}

export interface NewArrivalColorEntry {
  name: string;
  hex?: string;
  confirmed?: boolean;
  qty?: number;
  photos?: {
    front?: NewArrivalPhotoObj | null;
    back?: NewArrivalPhotoObj | null;
    side?: NewArrivalPhotoObj | null;
  };
}

export type NewArrivalMainPhotoRef =
  | { type: 'color'; colorName: string; slot: 'front' | 'back' | 'side' }
  | { type: 'model'; index: number }
  | null;

export interface NewArrivalItemMedia {
  id: string;
  linkedGarmentId?: string;
  name: string;
  styleCode?: string;
  category?: string;
  fabric?: string;
  colors?: NewArrivalColorEntry[];
  modelImages?: NewArrivalPhotoObj[];
  mainPhotoRef?: NewArrivalMainPhotoRef;
}

export interface ResolvedPhoto {
  dataUrl: string;
  label: string;
  fileName: string;
  isExplicitMain: boolean;
  colorName?: string;
  slot?: 'front' | 'back' | 'side';
}

export const NEW_ARRIVALS_STORAGE_KEY = 'lumie_new_arrivals_v1';

export function readNewArrivalsFromStorage(): NewArrivalItemMedia[] {
  try {
    const raw = localStorage.getItem(NEW_ARRIVALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadNewArrivalsAsync(): Promise<NewArrivalItemMedia[]> {
  try {
    const win = window as unknown as {
      LumieBridge?: { loadNewArrivalsFull?: () => Promise<NewArrivalItemMedia[]> };
    };
    const parentWin = window.parent as unknown as {
      LumieBridge?: { loadNewArrivalsFull?: () => Promise<NewArrivalItemMedia[]> };
    };
    const loader =
      win.LumieBridge?.loadNewArrivalsFull ||
      parentWin?.LumieBridge?.loadNewArrivalsFull;
    if (typeof loader === 'function') {
      const full = await loader();
      if (Array.isArray(full)) return full;
    }
  } catch {
    // fallback to localStorage
  }
  return readNewArrivalsFromStorage();
}

function normalizeName(str?: string): string {
  return String(str || '').trim().toLowerCase();
}

export function getSlotKoreanLabel(slot?: string): string {
  if (slot === 'back') return '뒷모습';
  if (slot === 'side') return '옆·디테일';
  return '앞모습';
}

export function findMatchingNewArrival(
  items: NewArrivalItemMedia[],
  garment?: Garment | null
): NewArrivalItemMedia | null {
  if (!garment || !Array.isArray(items) || items.length === 0) return null;
  const gName = normalizeName(garment.name);
  return (
    items.find((na) => na.linkedGarmentId === garment.id || na.id === garment.id) ||
    items.find((na) => normalizeName(na.name) === gName) ||
    null
  );
}

/**
 * 1번 신상 대시보드에 지정해 둔 메인 사진(또는 자동 대표 사진)을 반환합니다.
 * 우선순위:
 *  1) 사용자가 '★ 메인'으로 직접 지정한 사진 (컬러 슬롯 또는 모델 컷)
 *  2) 등록된 첫 번째 컬러의 앞/뒤/옆 사진
 *  3) 공통 모델 착장/디테일 첫 번째 사진
 */
export function resolveDesignMainPhoto(item?: NewArrivalItemMedia | null): ResolvedPhoto | null {
  if (!item) return null;
  const colors = Array.isArray(item.colors) ? item.colors : [];
  const models = Array.isArray(item.modelImages) ? item.modelImages : [];
  const ref = item.mainPhotoRef;

  if (ref && ref.type === 'color') {
    const targetColor = colors.find(
      (c) => normalizeName(c.name) === normalizeName(ref.colorName)
    );
    const img = targetColor?.photos?.[ref.slot];
    if (img?.dataUrl) {
      return {
        dataUrl: img.dataUrl,
        label: `${targetColor?.name || ref.colorName} · ${getSlotKoreanLabel(ref.slot)}`,
        fileName: img.name || '',
        isExplicitMain: true,
        colorName: targetColor?.name || ref.colorName,
        slot: ref.slot,
      };
    }
  } else if (ref && ref.type === 'model') {
    const m = models[Number(ref.index)];
    if (m?.dataUrl) {
      return {
        dataUrl: m.dataUrl,
        label: '모델 착장 · 디테일',
        fileName: m.name || '',
        isExplicitMain: true,
      };
    }
  }

  for (const c of colors) {
    const p = c?.photos;
    if (!p) continue;
    for (const slot of ['front', 'back', 'side'] as const) {
      const img = p[slot];
      if (img?.dataUrl) {
        return {
          dataUrl: img.dataUrl,
          label: `${c.name} · ${getSlotKoreanLabel(slot)}`,
          fileName: img.name || '',
          isExplicitMain: false,
          colorName: c.name,
          slot,
        };
      }
    }
  }

  if (models[0]?.dataUrl) {
    return {
      dataUrl: models[0].dataUrl,
      label: '모델 착장 · 디테일',
      fileName: models[0].name || '',
      isExplicitMain: false,
    };
  }

  return null;
}

/**
 * 3단계에서 특정 색상을 선택했을 때 해당 색상의 등록 사진이 있으면 반환합니다.
 */
export function resolveColorPhoto(
  item: NewArrivalItemMedia | null | undefined,
  colorName?: string
): ResolvedPhoto | null {
  if (!item || !colorName) return null;
  const colors = Array.isArray(item.colors) ? item.colors : [];
  const target = colors.find((c) => normalizeName(c.name) === normalizeName(colorName));
  if (!target?.photos) return null;

  for (const slot of ['front', 'back', 'side'] as const) {
    const img = target.photos[slot];
    if (img?.dataUrl) {
      return {
        dataUrl: img.dataUrl,
        label: `${target.name} · ${getSlotKoreanLabel(slot)}`,
        fileName: img.name || '',
        isExplicitMain: false,
        colorName: target.name,
        slot,
      };
    }
  }
  return null;
}
