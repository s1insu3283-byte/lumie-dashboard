import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Store, Garment, StoreOrder, GarmentCostData } from './types/store';
import { PRESETS, Preset } from './presets';
import { Header } from './components/Header';
import { StoreSidebar } from './components/StoreSidebar';
import { QuickOrderBar } from './components/QuickOrderBar';
import { StoreDashboard } from './components/StoreDashboard';
import { MonthlyProfitDashboard } from './components/MonthlyProfitDashboard';
import { PrintQuotationModal } from './components/PrintQuotationModal';
import { MobileConnectModal } from './components/MobileConnectModal';
import { useConfirm } from './components/ConfirmModal';
import { calculateSellingPrice, exportToCSV, formatCurrency, getUnitTotalCost } from './utils/calculator';
import { getColorTheme } from './utils/colorTheme';
import { getStoreRegion } from './utils/storeRegion';
import {
  NewArrivalItemMedia,
  NEW_ARRIVALS_STORAGE_KEY,
  readNewArrivalsFromStorage,
  loadNewArrivalsAsync,
} from './utils/newArrivalMedia';
import {
  getCurrentOperator,
  syncAddedStoreToLedger,
  syncDesignToFactory,
  syncOrdersToLedger,
  removeOrderFromLedger,
  getLinkedStoreImpact,
  removeLinkedStoreFromModules,
  syncRenamedStoreToModules,
  LinkedStoreImpact,
  logOrderActivity,
  notifyOrderDataChanged,
  openNewArrivalsModule,
} from './utils/lumieSync';
import { AlertTriangle, Calculator, Pencil, X } from 'lucide-react';

const THEME_KEY = 'apparel_calculator_theme';
const STORES_KEY = 'app_stores';
const RECENT_STORES_KEY = 'app_recent_store_ids';
const GARMENTS_KEY = 'app_garments';
const ORDERS_KEY = 'app_store_orders';
const GARMENT_COSTS_KEY = 'app_garment_costs_map_v4';
const SELECTED_GARMENT_KEY = 'app_selected_garment_id';
const SELECTED_STORE_KEY = 'app_selected_store_id';

// 안전한 UUID 생성 함수
const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id_' + Math.random().toString(36).substring(2, 11);
};

// 기본 샘플 매장 목록 (대만 · 홍콩 · 국내 거점)
const INITIAL_STORES: Store[] = [
  { id: 'store-1', name: '홍콩 침사추이 플래그십', createdAt: '2025-01-10T09:00:00Z' },
  { id: 'store-2', name: '대만 타이베이 신이점', createdAt: '2025-02-01T10:30:00Z' },
  { id: 'store-3', name: '동대문 디자인센터 본점', createdAt: '2025-03-05T14:00:00Z' },
  { id: 'store-4', name: '홍콩 센트럴 IFC몰점', createdAt: '2025-03-10T11:00:00Z' },
  { id: 'store-5', name: '대만 가오슝 한신점', createdAt: '2025-03-15T15:00:00Z' },
];

// 기본 샘플 의류 목록 (조끼, 티, 바지, 잠바 대표 카테고리 구성)
const INITIAL_GARMENTS: Garment[] = [
  { id: 'garment-1', name: '20수 싱글 오버핏 반팔 티셔츠' }, // 티
  { id: 'garment-2', name: '경량 덕다운 퀄팅 패딩 조끼' },     // 조끼
  { id: 'garment-3', name: '테이퍼드 밴딩 슬랙스 바지' },      // 바지
  { id: 'garment-4', name: '헤비웨이트 후드 윈드브레이커 잠바' }, // 잠바
];

// 초기 의류별 원가 계산 기본 데이터 맵
const INITIAL_GARMENT_COSTS: Record<string, GarmentCostData> = {
  'garment-1': {
    productName: '20수 싱글 오버핏 반팔 티셔츠',
    styleNo: 'TS-2025-01',
    clientName: '(주)스타일랩스',
    colorVariants: [
      { id: 'cv-1-1', color: '블랙', qty: 100 },
      { id: 'cv-1-2', color: '화이트', qty: 70 },
      { id: 'cv-1-3', color: '멜란지 그레이', qty: 30 },
    ],
    orderQty: 200,
    marginType: 'markup',
    marginPercent: 35,
    applyVat: true,
    items: PRESETS[0].items,
  },
  'garment-2': {
    productName: '경량 덕다운 퀄팅 패딩 조끼',
    styleNo: 'VT-2025-02',
    clientName: '에이블스튜디오',
    colorVariants: [
      { id: 'cv-2-1', color: '블랙', qty: 60 },
      { id: 'cv-2-2', color: '카키', qty: 40 },
    ],
    orderQty: 100,
    marginType: 'margin',
    marginPercent: 40,
    applyVat: true,
    items: PRESETS[1].items,
  },
  'garment-3': {
    productName: '테이퍼드 밴딩 슬랙스 바지',
    styleNo: 'PT-2025-03',
    clientName: '모던테일러',
    colorVariants: [
      { id: 'cv-3-1', color: '차콜', qty: 70 },
      { id: 'cv-3-2', color: '네이비', qty: 50 },
    ],
    orderQty: 120,
    marginType: 'markup',
    marginPercent: 35,
    applyVat: true,
    items: PRESETS[3].items,
  },
  'garment-4': {
    productName: '헤비웨이트 후드 윈드브레이커 잠바',
    styleNo: 'JK-2025-04',
    clientName: '(주)트렌디웨어',
    colorVariants: [
      { id: 'cv-4-1', color: '블랙', qty: 80 },
      { id: 'cv-4-2', color: '베이지', qty: 70 },
    ],
    orderQty: 150,
    marginType: 'markup',
    marginPercent: 40,
    applyVat: true,
    items: PRESETS[2].items,
  },
};

// 기본 샘플 주문 목록
const INITIAL_ORDERS: StoreOrder[] = [
  { id: 'ord-1', storeId: 'store-1', garmentName: '20수 싱글 오버핏 반팔 티셔츠', orderDate: '2025-03-20', color: '블랙', quantity: 80, unitPrice: 17500, memo: '초도 발주' },
  { id: 'ord-2', storeId: 'store-1', garmentName: '20수 싱글 오버핏 반팔 티셔츠', orderDate: '2025-03-20', color: '화이트', quantity: 120, unitPrice: 17500, memo: '초도 발주' },
  { id: 'ord-3', storeId: 'store-2', garmentName: '경량 덕다운 퀄팅 패딩 조끼', orderDate: '2025-03-21', color: '블랙', quantity: 60, unitPrice: 38000, memo: '매장 디스플레이용' },
  { id: 'ord-4', storeId: 'store-2', garmentName: '테이퍼드 밴딩 슬랙스 바지', orderDate: '2025-03-22', color: '차콜', quantity: 70, unitPrice: 32000, memo: '봄 신상 발주' },
  { id: 'ord-5', storeId: 'store-3', garmentName: '헤비웨이트 후드 윈드브레이커 잠바', orderDate: '2025-03-23', color: '베이지', quantity: 50, unitPrice: 45000, memo: '사전 예약 발주' },
];

export const App: React.FC = () => {
  const confirm = useConfirm();

  // 통합 로그인 작업자 실시간 동기화 + 클라우드/백업 복원 시 실시간 재로드
  const [currentAuthor, setCurrentAuthor] = useState<string>(() => getCurrentOperator());
  const suppressCloudPushRef = useRef<boolean>(true);

  // 1. 다크 모드 상태
  const [isDark, setIsDark] = useState<boolean>(() => {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme) return savedTheme === 'dark';
    return false; // 실수 방지를 위한 기본 깔끔한 화이트 테마
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [isDark]);

  // 2. 매장 / 의류 / 주문 목록 상태
  const [stores, setStores] = useState<Store[]>(() => {
    const saved = localStorage.getItem(STORES_KEY);
    return saved ? JSON.parse(saved) : INITIAL_STORES;
  });

  const [recentStoreIds, setRecentStoreIds] = useState<string[]>(() => {
    const saved = localStorage.getItem(RECENT_STORES_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return ['store-1', 'store-2', 'store-3', 'store-4', 'store-5'];
  });

  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(() => {
    const saved = localStorage.getItem(SELECTED_STORE_KEY);
    return saved || 'store-1';
  });

  const [garments, setGarments] = useState<Garment[]>(() => {
    const saved = localStorage.getItem(GARMENTS_KEY);
    return saved ? JSON.parse(saved) : INITIAL_GARMENTS;
  });

  const [selectedGarmentId, setSelectedGarmentId] = useState<string | null>(() => {
    const saved = localStorage.getItem(SELECTED_GARMENT_KEY);
    return saved || 'garment-1';
  });

  const [orders, setOrders] = useState<StoreOrder[]>(() => {
    const saved = localStorage.getItem(ORDERS_KEY);
    return saved ? JSON.parse(saved) : INITIAL_ORDERS;
  });

  // 3단계 요구사항: 사용자가 선택한 활성 색상 (글씨 및 원단계산기 동적 색상 변화)
  const [activeColor, setActiveColor] = useState<string>('블랙');

  // 현재 메인 화면 뷰 ('calculator' | 'monthly-profit' | 'store')
  const [activeView, setActiveView] = useState<'calculator' | 'monthly-profit' | 'store'>('calculator');
  // 현재 열려있는 매장 대시보드 ID
  const [activeStoreDashboardId, setActiveStoreDashboardId] = useState<string | null>(null);

  // 1번 신상 대시보드 미디어/메인사진 연동 상태 (localStorage 즉시 표시 + IndexedDB 원본 비동기 동기화)
  const [newArrivals, setNewArrivals] = useState<NewArrivalItemMedia[]>(() =>
    readNewArrivalsFromStorage()
  );

  const refreshNewArrivalsMedia = useCallback(() => {
    setNewArrivals(readNewArrivalsFromStorage());
    loadNewArrivalsAsync()
      .then((full) => {
        if (Array.isArray(full)) setNewArrivals(full);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshNewArrivalsMedia();
  }, [refreshNewArrivalsMedia]);

  // 의류별 원가 계산 데이터 맵 (LocalStorage 동기화)
  const [garmentCostsMap, setGarmentCostsMap] = useState<Record<string, GarmentCostData>>(() => {
    const saved = localStorage.getItem(GARMENT_COSTS_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch { /* ignore */ }
    }
    return INITIAL_GARMENT_COSTS;
  });

  // 다른 기기 클라우드 동기화, 백업 복원, 또는 1번 신상 대시보드 연동 시 React 상태 즉시 갱신 (무한 루프 방지)
  const reloadFromLocalStorage = useCallback(() => {
    suppressCloudPushRef.current = true;
    try {
      const sStores = localStorage.getItem(STORES_KEY);
      if (sStores) setStores(JSON.parse(sStores));
      const sRecent = localStorage.getItem(RECENT_STORES_KEY);
      if (sRecent) setRecentStoreIds(JSON.parse(sRecent));
      const sGarments = localStorage.getItem(GARMENTS_KEY);
      if (sGarments) {
        const parsedGarments: Garment[] = JSON.parse(sGarments);
        setGarments(parsedGarments);
        const preferredId = localStorage.getItem(SELECTED_GARMENT_KEY);
        if (preferredId && parsedGarments.some((g) => g.id === preferredId)) {
          setSelectedGarmentId(preferredId);
        } else if (parsedGarments.length > 0) {
          setSelectedGarmentId((prev) =>
            prev && parsedGarments.some((g) => g.id === prev) ? prev : parsedGarments[0].id
          );
        }
      }
      const sOrders = localStorage.getItem(ORDERS_KEY);
      if (sOrders) setOrders(JSON.parse(sOrders));
      const sCosts = localStorage.getItem(GARMENT_COSTS_KEY);
      if (sCosts) setGarmentCostsMap(JSON.parse(sCosts));
      refreshNewArrivalsMedia();
    } catch {
      /* ignore parse error */
    }
    setTimeout(() => {
      suppressCloudPushRef.current = false;
    }, 200);
  }, []);

  useEffect(() => {
    const refreshAuthor = () => setCurrentAuthor(getCurrentOperator());
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data._lumie) {
        if (e.data.type === 'lumie:author-changed') {
          setCurrentAuthor(e.data.author || getCurrentOperator());
        } else if (
          e.data.type === 'lumie:module-activated' ||
          e.data.type === 'lumie:cloud-pulled' ||
          e.data.type === 'lumie:new-arrivals-updated' ||
          (e.data.type === 'lumie:order-updated' &&
            (e.data.reason === 'new-arrival-added' ||
              e.data.reason === 'new-arrival-updated' ||
              e.data.reason === 'new-arrival-deleted'))
        ) {
          if (e.data.author) setCurrentAuthor(e.data.author);
          reloadFromLocalStorage();
        }
      }
    };
    const onStorage = (e: StorageEvent) => {
      refreshAuthor();
      if (
        !e.key ||
        e.key === NEW_ARRIVALS_STORAGE_KEY ||
        e.key === 'lumie_new_arrivals_saved_at_v1' ||
        e.key === GARMENTS_KEY ||
        e.key === GARMENT_COSTS_KEY
      ) {
        refreshNewArrivalsMedia();
      }
    };
    const onFocus = () => {
      refreshNewArrivalsMedia();
    };
    window.addEventListener('message', onMsg);
    window.addEventListener('lumie:event', refreshAuthor);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('lumie:event', refreshAuthor);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
    };
  }, [reloadFromLocalStorage, refreshNewArrivalsMedia]);

  // 초기 마운트 완료 후부터 변경 시 클라우드 자동 동기화 신호 발송
  useEffect(() => {
    const t = setTimeout(() => {
      suppressCloudPushRef.current = false;
    }, 200);
    return () => clearTimeout(t);
  }, []);

  // LocalStorage 저장 이펙트들 + 실시간 클라우드 푸시 트리거
  useEffect(() => {
    localStorage.setItem(STORES_KEY, JSON.stringify(stores));
    if (!suppressCloudPushRef.current) notifyOrderDataChanged('stores-updated');
  }, [stores]);
  useEffect(() => {
    localStorage.setItem(RECENT_STORES_KEY, JSON.stringify(recentStoreIds));
    if (!suppressCloudPushRef.current) notifyOrderDataChanged('recent-stores-updated');
  }, [recentStoreIds]);
  useEffect(() => {
    localStorage.setItem(GARMENTS_KEY, JSON.stringify(garments));
    if (!suppressCloudPushRef.current) notifyOrderDataChanged('garments-updated');
  }, [garments]);
  useEffect(() => {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    if (!suppressCloudPushRef.current) notifyOrderDataChanged('orders-updated');
  }, [orders]);
  useEffect(() => {
    localStorage.setItem(GARMENT_COSTS_KEY, JSON.stringify(garmentCostsMap));
    if (!suppressCloudPushRef.current) notifyOrderDataChanged('costs-updated');
  }, [garmentCostsMap]);
  useEffect(() => {
    if (selectedStoreId) localStorage.setItem(SELECTED_STORE_KEY, selectedStoreId);
  }, [selectedStoreId]);
  useEffect(() => {
    if (selectedGarmentId) localStorage.setItem(SELECTED_GARMENT_KEY, selectedGarmentId);
  }, [selectedGarmentId]);

  // 현재 선택된 의류의 원가 계산 데이터
  const rawCostData = selectedGarmentId && garmentCostsMap[selectedGarmentId];
  const currentGarmentCost: GarmentCostData = rawCostData
    ? {
        ...rawCostData,
        colorVariants: rawCostData.colorVariants || [
          { id: 'cv_default_1', color: '블랙', qty: Math.round((rawCostData.orderQty || 100) * 0.6) },
          { id: 'cv_default_2', color: '화이트', qty: Math.round((rawCostData.orderQty || 100) * 0.4) },
        ],
      }
    : {
        productName: garments.find((g) => g.id === selectedGarmentId)?.name || '의류 품목',
        styleNo: 'ST-001',
        clientName: '',
        colorVariants: [
          { id: 'cv_init_1', color: '블랙', qty: 60 },
          { id: 'cv_init_2', color: '화이트', qty: 40 },
        ],
        orderQty: 100,
        marginType: 'markup',
        marginPercent: 35,
        applyVat: true,
        items: PRESETS[0].items,
      };

  // 선택된 의류가 변경될 때 활성 색상 자동 조정
  useEffect(() => {
    const variants = currentGarmentCost.colorVariants || [];
    if (variants.length > 0 && !variants.some((v) => v.color === activeColor)) {
      setActiveColor(variants[0].color);
    }
  }, [selectedGarmentId, currentGarmentCost.colorVariants, activeColor]);

  // 현재 선택된 의류 데이터 갱신 헬퍼
  const updateCurrentCostData = useCallback(
    (updates: Partial<GarmentCostData>) => {
      if (!selectedGarmentId) return;
      setGarmentCostsMap((prev) => {
        const existing = prev[selectedGarmentId] || {
          productName: garments.find((g) => g.id === selectedGarmentId)?.name || '의류 품목',
          styleNo: 'ST-001',
          clientName: '',
          colorVariants: [
            { id: 'cv_init_1', color: '블랙', qty: 60 },
            { id: 'cv_init_2', color: '화이트', qty: 40 },
          ],
          orderQty: 100,
          marginType: 'markup',
          marginPercent: 35,
          applyVat: true,
          items: PRESETS[0].items,
        };
        const next = {
          ...existing,
          ...updates,
        };
        if (updates.colorVariants || updates.styleNo || updates.productName) {
          const gName = garments.find((g) => g.id === selectedGarmentId)?.name || next.productName;
          const colors = (next.colorVariants || []).map((cv) => cv.color).filter(Boolean);
          syncDesignToFactory(
            { id: selectedGarmentId, name: gName, code: next.styleNo, colors },
            getCurrentOperator()
          );
        }
        return {
          ...prev,
          [selectedGarmentId]: next,
        };
      });
    },
    [selectedGarmentId, garments]
  );

  // 현재 선택된 의류 객체 및 이름
  const selectedGarmentObj = garments.find((g) => g.id === selectedGarmentId) || garments[0];
  const activeGarmentName = selectedGarmentObj?.name || currentGarmentCost.productName;

  // 디자인별 전체 매장 누적 주문 수량 맵
  const garmentOrderQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    orders.forEach((o) => {
      map[o.garmentName] = (map[o.garmentName] || 0) + (o.quantity || 0);
    });
    return map;
  }, [orders]);

  // 현재 선택된 디자인의 전체 매장 주문 합산 집계 (수량 / 매장수 / 건수)
  const selectedGarmentOrderStats = useMemo(() => {
    const matched = orders.filter(
      (o) =>
        o.garmentName === activeGarmentName ||
        (currentGarmentCost.productName && o.garmentName === currentGarmentCost.productName)
    );
    const totalQty = matched.reduce((sum, o) => sum + (o.quantity || 0), 0);
    const storeIds = new Set(matched.map((o) => o.storeId));
    return {
      totalQty,
      storeCount: storeIds.size,
      recordCount: matched.length,
    };
  }, [orders, activeGarmentName, currentGarmentCost.productName]);

  // 현재 단가 계산
  const unitCost = getUnitTotalCost(currentGarmentCost.items);
  const { sellingPrice } = calculateSellingPrice(
    unitCost,
    currentGarmentCost.marginType,
    currentGarmentCost.marginPercent
  );

  // 상단 샘플 드롭다운 연동 ID (현재 선택 디자인명과 일치하는 프리셋 ID)
  const selectedPresetId = useMemo(() => {
    const found = PRESETS.find((p) => p.name === activeGarmentName);
    return found ? found.id : '';
  }, [activeGarmentName]);

  // 1단계: 최근 매장 선택 헬퍼 (클릭한 매장을 최근 목록 맨 앞으로 이동)
  const handleSelectStoreWithRecent = (storeId: string) => {
    setSelectedStoreId(storeId);
    setRecentStoreIds((prev) => [storeId, ...prev.filter((id) => id !== storeId)].slice(0, 10));
  };

  // 매장 핸들러 (1번 매장 추가 → 2번 매장별 입출금 매장 자동 추가)
  const handleAddStore = (name: string) => {
    const op = getCurrentOperator();
    const newStore: Store = {
      id: generateId(),
      name,
      createdAt: new Date().toISOString(),
      createdBy: op,
    };
    setStores((prev) => [...prev, newStore]);
    setSelectedStoreId(newStore.id);
    setRecentStoreIds((prev) => [newStore.id, ...prev.filter((id) => id !== newStore.id)].slice(0, 10));
    syncAddedStoreToLedger(newStore, op);
  };

  // 조건부 매장 삭제 모달 & 상호(매장명) 변경 모달 상태
  const [deleteStoreModal, setDeleteStoreModal] = useState<{
    store: Store;
    orderCount: number;
    impact: LinkedStoreImpact;
    alsoDeleteLinked: boolean;
  } | null>(null);

  const [renameStoreModal, setRenameStoreModal] = useState<{
    store: Store;
    nextName: string;
    error: string;
  } | null>(null);

  const handleOpenRenameStore = (id: string) => {
    const target = stores.find((s) => s.id === id);
    if (!target) return;
    setRenameStoreModal({
      store: target,
      nextName: target.name,
      error: '',
    });
  };

  const handleConfirmRenameStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameStoreModal) return;
    const { store, nextName } = renameStoreModal;
    const trimmed = nextName.trim();
    if (!trimmed) {
      setRenameStoreModal({ ...renameStoreModal, error: '변경할 상호(매장명)를 입력해 주세요.' });
      return;
    }
    if (trimmed === store.name) {
      setRenameStoreModal(null);
      return;
    }
    const isDuplicate = stores.some(
      (s) => s.id !== store.id && s.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setRenameStoreModal({ ...renameStoreModal, error: '이미 같은 이름의 매장이 등록되어 있습니다.' });
      return;
    }

    const op = getCurrentOperator();
    const oldName = store.name;
    setStores((prev) => prev.map((s) => (s.id === store.id ? { ...s, name: trimmed } : s)));
    syncRenamedStoreToModules(store, oldName, trimmed, op);
    logOrderActivity('매장 상호 변경', `'${oldName}' → '${trimmed}'`, null, op);
    notifyOrderDataChanged('store-renamed');
    setRenameStoreModal(null);
  };

  const handleDeleteStore = (id: string) => {
    const target = stores.find((s) => s.id === id);
    if (!target) return;
    const storeOrderCount = orders.filter((o) => o.storeId === id).length;
    const impact = getLinkedStoreImpact(target);
    // 거래·주문 내역이 없는 빈 매장은 기본 동시 삭제 체크, 미수금/거래/공장 주문이 있으면 장부 보호를 위해 기본 해제
    const defaultAlsoDelete = !impact.hasLinkedHistory;
    setDeleteStoreModal({
      store: target,
      orderCount: storeOrderCount,
      impact,
      alsoDeleteLinked: defaultAlsoDelete,
    });
  };

  const handleConfirmDeleteStore = () => {
    if (!deleteStoreModal) return;
    const { store, orderCount, impact, alsoDeleteLinked } = deleteStoreModal;
    const id = store.id;
    const op = getCurrentOperator();

    setStores((prev) => prev.filter((s) => s.id !== id));
    setRecentStoreIds((prev) => prev.filter((rid) => rid !== id));
    setOrders((prev) => prev.filter((o) => o.storeId !== id));

    if (alsoDeleteLinked && (impact.ledgerExists || impact.factoryExists)) {
      removeLinkedStoreFromModules(
        store,
        { removeLedger: impact.ledgerExists, removeFactory: impact.factoryExists },
        op
      );
    }

    logOrderActivity(
      '매장 삭제',
      `'${store.name}' 매장 삭제 (주문 ${orderCount}건${
        alsoDeleteLinked && (impact.ledgerExists || impact.factoryExists)
          ? ' · 3번 입출금/5번 공장 발주 동시 삭제'
          : ' · 3번/5번 유지'
      })`,
      null,
      op
    );
    notifyOrderDataChanged('store-deleted');

    if (selectedStoreId === id) {
      const remaining = stores.filter((s) => s.id !== id);
      setSelectedStoreId(remaining.length > 0 ? remaining[0].id : null);
    }
    if (activeStoreDashboardId === id) {
      setActiveStoreDashboardId(null);
      setActiveView('calculator');
    }
    setDeleteStoreModal(null);
  };

  // 3단계 색상별 발주 수량 인라인 수정 핸들러
  const handleUpdateColorQty = useCallback(
    (variantId: string, qty: number) => {
      const nextVariants = (currentGarmentCost.colorVariants || []).map((cv) =>
        cv.id === variantId ? { ...cv, qty } : cv
      );
      const nextTotal = nextVariants.reduce((sum, cv) => sum + (cv.qty || 0), 0);
      updateCurrentCostData({
        colorVariants: nextVariants,
        orderQty: Math.max(1, nextTotal),
      });
    },
    [currentGarmentCost.colorVariants, updateCurrentCostData]
  );

  const handleDeleteGarment = async (id: string) => {
    const target = garments.find((g) => g.id === id);
    const ok = await confirm({
      title: '의류 디자인을 삭제할까요?',
      message: '해당 의류의 원가 계산 데이터도 함께 삭제됩니다.',
      danger: true,
      rows: [
        { label: '작업자', value: currentAuthor },
        { label: '삭제할 의류 디자인', value: target?.name || '-', highlight: 'danger', large: true },
      ],
      confirmText: '확인하고 의류 삭제',
      cancelText: '취소',
    });
    if (!ok) return;

    const op = getCurrentOperator();
    setGarments((prev) => prev.filter((g) => g.id !== id));
    setGarmentCostsMap((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    logOrderActivity('의류 디자인 삭제', `'${target?.name || id}' 삭제`, null, op);
    if (selectedGarmentId === id) {
      const remaining = garments.filter((g) => g.id !== id);
      setSelectedGarmentId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  // 상단 발주 바에서 모든 색상 일괄 주문 적용 (→ 2번 출고 금액 + 4번 공장 발주 색상별 수량 전부 자동 반영)
  const handleApplyBatchOrdersToStore = (
    newOrders: Array<Omit<StoreOrder, 'id'>>,
    openDashboardImmediately: boolean
  ) => {
    const op = getCurrentOperator();
    const ordersWithId: StoreOrder[] = newOrders.map((o) => ({
      ...o,
      author: o.author || op,
      id: generateId(),
    }));
    setOrders((prev) => [...prev, ...ordersWithId]);

    if (ordersWithId.length > 0) {
      const targetStore = stores.find((s) => s.id === ordersWithId[0].storeId);
      const matchedGarment = garments.find((g) => g.name === ordersWithId[0].garmentName);
      const matchedCost = matchedGarment ? garmentCostsMap[matchedGarment.id] : currentGarmentCost;
      const designColors = (matchedCost?.colorVariants || []).map((cv) => cv.color).filter(Boolean);
      syncOrdersToLedger(ordersWithId, targetStore?.name || '매장', op, {
        designId: matchedGarment?.id || selectedGarmentId,
        designCode: matchedCost?.styleNo || '',
        designColors,
      });
    }

    if (openDashboardImmediately && newOrders.length > 0) {
      setActiveStoreDashboardId(newOrders[0].storeId);
      setActiveView('store');
    }
  };

  // 매장 대시보드 수동 주문 핸들러 (→ 2번 출고 금액 + 4번 공장 발주 자동 반영)
  const handleAddOrder = (order: Omit<StoreOrder, 'id'>) => {
    const op = getCurrentOperator();
    const newOrder: StoreOrder = { ...order, author: order.author || op, id: generateId() };
    setOrders((prev) => [...prev, newOrder]);
    const targetStore = stores.find((s) => s.id === newOrder.storeId);
    const matchedGarment = garments.find((g) => g.name === newOrder.garmentName);
    const matchedCost = matchedGarment ? garmentCostsMap[matchedGarment.id] : undefined;
    const designColors = (matchedCost?.colorVariants || []).map((cv) => cv.color).filter(Boolean);
    syncOrdersToLedger([newOrder], targetStore?.name || '매장', op, {
      designId: matchedGarment?.id || null,
      designCode: matchedCost?.styleNo || '',
      designColors,
    });
  };

  const handleDeleteOrder = (orderId: string) => {
    const op = getCurrentOperator();
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    removeOrderFromLedger(orderId, op);
  };

  // 상단 샘플 프리셋 선택 시: 2단계 의류 종류 디자인도 실시간으로 함께 변경/추가 및 선택
  const handleSelectPreset = (preset: Preset) => {
    const op = getCurrentOperator();
    const existing = garments.find((g) => g.name === preset.name);

    if (existing) {
      setSelectedGarmentId(existing.id);
      if (!garmentCostsMap[existing.id]) {
        const styleNo = `ST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
        setGarmentCostsMap((prev) => ({
          ...prev,
          [existing.id]: {
            productName: preset.name,
            styleNo,
            clientName: '',
            colorVariants: [
              { id: generateId(), color: '블랙', qty: Math.round(preset.orderQty * 0.6) },
              { id: generateId(), color: '화이트', qty: preset.orderQty - Math.round(preset.orderQty * 0.6) },
            ],
            orderQty: preset.orderQty,
            marginType: 'markup',
            marginPercent: 35,
            applyVat: true,
            items: preset.items.map((item) => ({ ...item, id: generateId() })),
          },
        }));
      }
    } else {
      const newId = generateId();
      const styleNo = `ST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      const newGarment: Garment = { id: newId, name: preset.name, createdBy: op };
      setGarments((prev) => [...prev, newGarment]);
      setGarmentCostsMap((prev) => ({
        ...prev,
        [newId]: {
          productName: preset.name,
          styleNo,
          clientName: '',
          colorVariants: [
            { id: generateId(), color: '블랙', qty: Math.round(preset.orderQty * 0.6) },
            { id: generateId(), color: '화이트', qty: preset.orderQty - Math.round(preset.orderQty * 0.6) },
          ],
          orderQty: preset.orderQty,
          marginType: 'markup',
          marginPercent: 35,
          applyVat: true,
          items: preset.items.map((item) => ({ ...item, id: generateId() })),
        },
      }));
      syncDesignToFactory({ id: newId, name: preset.name, code: styleNo, colors: ['블랙', '화이트'] }, op);
      setSelectedGarmentId(newId);
      setActiveColor('블랙');
    }

    setActiveView('calculator');
    setActiveStoreDashboardId(null);
  };

  // 초기화 핸들러
  const handleReset = async () => {
    const ok = await confirm({
      title: '현재 의류 원가 데이터를 초기화할까요?',
      message: '현재 선택된 의류의 단가 항목과 마진율이 기본값으로 초기화됩니다.',
      danger: true,
      rows: [
        { label: '초기화 대상 의류', value: activeGarmentName, highlight: 'danger' },
      ],
      confirmText: '확인하고 초기화',
      cancelText: '취소',
    });
    if (ok) {
      updateCurrentCostData({
        productName: activeGarmentName,
        orderQty: PRESETS[0].orderQty,
        items: PRESETS[0].items.map((item) => ({ ...item, id: generateId() })),
        marginPercent: 35,
        marginType: 'markup',
        applyVat: true,
        clientName: '',
      });
    }
  };

  // 견적서 인쇄 모달 상태
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  // 스마트폰 모바일 접속 모달 상태
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);
  // 모바일 좌측 사이드바 열림 상태
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // CSV 내보내기
  const handleExportCSV = () => {
    const qtyForExport = selectedGarmentOrderStats.totalQty > 0
      ? selectedGarmentOrderStats.totalQty
      : currentGarmentCost.orderQty;
    exportToCSV(
      activeGarmentName,
      qtyForExport,
      currentGarmentCost.items,
      unitCost,
      unitCost * qtyForExport,
      sellingPrice,
      sellingPrice * qtyForExport,
      currentGarmentCost.applyVat
    );
  };

  // 좌측 사이드바 또는 퀵바에서 매장 대시보드 열기 (최근 선택 매장도 동시 갱신)
  const handleOpenStoreDashboard = (storeId: string) => {
    handleSelectStoreWithRecent(storeId);
    setActiveStoreDashboardId(storeId);
    setActiveView('store');
  };

  // 좌측 사이드바에서 전체 현황(단가 계산기) 열기
  const handleGoHome = () => {
    setActiveStoreDashboardId(null);
    setActiveView('calculator');
  };

  // 좌측 사이드바에서 월별 당기 순이익(디자인별) 페이지 열기
  const handleOpenMonthlyProfit = () => {
    setActiveStoreDashboardId(null);
    setActiveView('monthly-profit');
  };

  const activeStoreDashboard =
    activeView === 'store' ? stores.find((s) => s.id === activeStoreDashboardId) : undefined;
  const activeColorTheme = getColorTheme(activeColor);

  const headerTitle =
    activeView === 'monthly-profit'
      ? '월별 당기 순이익 · 디자인별 손익 현황'
      : activeStoreDashboard
      ? `${activeStoreDashboard.name} 발주 현황`
      : '2. 매장별 발주 대시보드 (1번 신상 자동연동)';

  const headerSubtitle =
    activeView === 'monthly-profit'
      ? '모든 디자인별 총 제작 원가 · 총 공급가액 · 월별 당기 순이익 자동 집계'
      : activeStoreDashboard
      ? '매장별 발주 내역 조회 및 수동 주문 추가'
      : '1번 신상 대시보드 연동 의류·정밀단가 기반 실시간 매장 발주 관리';

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#f5f7fa] dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] transition-colors">
      {/* 좌측 세로 매장 사이드바 (2. 매장별 입출금 관리와 동일한 구조·스타일) */}
      <StoreSidebar
        stores={stores}
        orders={orders}
        activeView={activeView}
        activeStoreDashboardId={activeStoreDashboardId}
        selectedStoreId={selectedStoreId}
        recentStoreIds={recentStoreIds}
        isDark={isDark}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleDark={() => setIsDark(!isDark)}
        onGoHome={handleGoHome}
        onOpenMonthlyProfit={handleOpenMonthlyProfit}
        onOpenStoreDashboard={handleOpenStoreDashboard}
        onAddStore={handleAddStore}
        onRenameStore={handleOpenRenameStore}
        onDeleteStore={handleDeleteStore}
        onOpenMobileModal={() => setIsMobileModalOpen(true)}
        onOpenPrintModal={() => setIsPrintModalOpen(true)}
        onExportCSV={handleExportCSV}
      />

      {/* 우측 메인 래퍼 (store-ledger .main-wrapper 동일 구조) */}
      <div className="flex-1 min-w-0 h-screen flex flex-col">
        {/* 상단 컴팩트 액션 헤더 */}
        <Header
          title={headerTitle}
          subtitle={headerSubtitle}
          selectedPresetId={selectedPresetId}
          currentAuthor={currentAuthor}
          onOpenSidebar={() => setIsMobileSidebarOpen(true)}
          onSelectPreset={handleSelectPreset}
          onOpenPrintModal={() => setIsPrintModalOpen(true)}
          onOpenMobileModal={() => setIsMobileModalOpen(true)}
          onExportCSV={handleExportCSV}
          onReset={handleReset}
          showCalculatorActions={activeView === 'calculator'}
        />

        {/* 스크롤 가능한 메인 작업 영역 */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6 custom-scrollbar">
          <div className="max-w-5xl mx-auto">
            {activeView === 'monthly-profit' ? (
              /* 월별 당기 순이익 · 디자인별 손익 페이지 */
              <MonthlyProfitDashboard
                garments={garments}
                orders={orders}
                stores={stores}
                garmentCostsMap={garmentCostsMap}
                onBackToCalculator={handleGoHome}
                onSelectGarmentAndOpenCalculator={(garmentId) => {
                  setSelectedGarmentId(garmentId);
                  handleGoHome();
                }}
              />
            ) : activeStoreDashboard ? (
              /* 매장 대시보드 화면 */
              <StoreDashboard
                store={activeStoreDashboard}
                garments={garments}
                newArrivals={newArrivals}
                orders={orders}
                garmentCostsMap={garmentCostsMap}
                currentAuthor={currentAuthor}
                onBack={handleGoHome}
                onOrderForThisStore={() => {
                  handleSelectStoreWithRecent(activeStoreDashboard.id);
                  handleGoHome();
                }}
                onRenameStore={handleOpenRenameStore}
                onDeleteStore={handleDeleteStore}
                onAddOrder={handleAddOrder}
                onDeleteOrder={handleDeleteOrder}
              />
            ) : (
              /* 메인 페이지:
                 [상단] 1단계 매장선택/검색(최근 5개) -> 2단계 의류선택(조끼/티/바지/잠바 아이콘) -> 3단계 색상선택 및 색상별 글씨 변환 세로 명세표
                 [하단] 의류 정밀 원가계산기 (선택 색상 실시간 연동, 원단, 공임, 부자재, 로스율, 마진 시뮬레이션)
              */
              <>
                <QuickOrderBar
                  stores={stores}
                  selectedStoreId={selectedStoreId}
                  onSelectStore={(id) => setSelectedStoreId(id)}
                  onAddStore={handleAddStore}
                  onRenameStore={handleOpenRenameStore}
                  onDeleteStore={handleDeleteStore}
                  onOpenStoreDashboard={handleOpenStoreDashboard}
                  garments={garments}
                  newArrivals={newArrivals}
                  selectedGarmentId={selectedGarmentId}
                  garmentOrderQtyMap={garmentOrderQtyMap}
                  onSelectGarment={(id) => setSelectedGarmentId(id)}
                  onDeleteGarment={handleDeleteGarment}
                  onOpenNewArrivals={(gid, tab) => openNewArrivalsModule(gid, tab)}
                  currentUnitPrice={sellingPrice}
                  colorVariants={currentGarmentCost.colorVariants || []}
                  onUpdateColorQty={handleUpdateColorQty}
                  onApplyBatchOrdersToStore={handleApplyBatchOrdersToStore}
                  activeColor={activeColor}
                  onSelectColor={setActiveColor}
                  recentStoreIds={recentStoreIds}
                  onSelectStoreWithRecent={handleSelectStoreWithRecent}
                  currentAuthor={currentAuthor}
                />

                {/* 1번 신상 대시보드로 이전된 정밀 원가 계산기 요약 안내 카드 */}
                <div className="bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] rounded-[12px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] mt-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e5e7eb] dark:border-[#334155]">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="p-2 text-white rounded-[8px] transition-colors shrink-0"
                        style={{ backgroundColor: activeColorTheme.displayText }}
                      >
                        <Calculator size={17} />
                      </div>
                      <div>
                        <h2 className="text-[14.5px] font-extrabold text-[#111827] dark:text-[#f8fafc] flex items-center gap-2 flex-wrap">
                          <span>확정 원가 · 공급단가 요약</span>
                          <span
                            className="text-[11.5px] font-bold px-2.5 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: activeColorTheme.bgLight,
                              color: activeColorTheme.displayText,
                              borderColor: activeColorTheme.border,
                            }}
                          >
                            {activeGarmentName} ({currentGarmentCost.styleNo || '-'})
                          </span>
                        </h2>
                        <p className="text-[12px] text-[#6b7280] dark:text-[#94a3b8]">
                          의류 원단 및 정밀 원가 계산기는 <strong>1번 신상 대시보드</strong>로 이전되어 실시간 자동 연동됩니다.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewArrivalsModule(selectedGarmentId, 'cost')}
                      className="px-3.5 py-2 rounded-[8px] text-[12.5px] font-bold text-white bg-[#a64d6d] hover:bg-[#8e3d5b] transition cursor-pointer shrink-0"
                    >
                      🧮 1번 신상에서 정밀 원가·컬러 수정 →
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 tabular-nums">
                    <div className="rounded-[8px] p-3 bg-[#f9fafb] dark:bg-[#162032] border border-[#e5e7eb] dark:border-[#334155]">
                      <div className="text-[11.5px] font-semibold text-[#6b7280] dark:text-[#94a3b8]">1벌 제조 원가</div>
                      <div className="text-[16px] font-extrabold text-[#111827] dark:text-[#f8fafc] mt-0.5">
                        {formatCurrency(unitCost)}원
                      </div>
                    </div>
                    <div className="rounded-[8px] p-3 bg-[#fdf1e8] dark:bg-[#b86439]/15 border border-[#ecc9ab] dark:border-[#b86439]/40">
                      <div className="text-[11.5px] font-semibold text-[#944c27] dark:text-[#fdba74]">1벌 공급 단가 (발주 기준)</div>
                      <div className="text-[16px] font-extrabold text-[#b86439] dark:text-[#fb923c] mt-0.5">
                        {formatCurrency(sellingPrice)}원
                      </div>
                    </div>
                    <div className="rounded-[8px] p-3 bg-[#edf7f2] dark:bg-[#10b981]/15 border border-[#bce2d2] dark:border-[#10b981]/40">
                      <div className="text-[11.5px] font-semibold text-[#2d6a4f] dark:text-[#6ee7b7]">1벌 예상 순이익</div>
                      <div className="text-[16px] font-extrabold text-[#3c8669] dark:text-[#34d399] mt-0.5">
                        {formatCurrency(sellingPrice - unitCost)}원
                      </div>
                    </div>
                    <div className="rounded-[8px] p-3 bg-[#eef5fc] dark:bg-[#3b82f6]/15 border border-[#c5dcf3] dark:border-[#3b82f6]/40">
                      <div className="text-[11.5px] font-semibold text-[#1d4ed8] dark:text-[#93c5fd]">전체 매장 누적 발주</div>
                      <div className="text-[16px] font-extrabold text-[#2563eb] dark:text-[#60a5fa] mt-0.5">
                        {selectedGarmentOrderStats.totalQty.toLocaleString()}장 ({selectedGarmentOrderStats.storeCount}매장)
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* 푸터 */}
            <footer className="mt-8 py-5 text-center text-[12px] text-[#6b7280] dark:text-[#94a3b8] border-t border-[#e5e7eb] dark:border-[#334155] print:hidden">
              루미 (LUMIE) 의류 정밀 원가 산출 & 매장별 발주 관리 시스템
            </footer>
          </div>
        </main>
      </div>

      {/* 정식 견적서 인쇄 / PDF 모달 */}
      <PrintQuotationModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        productName={activeGarmentName}
        styleNo={currentGarmentCost.styleNo}
        clientName={currentGarmentCost.clientName}
        orderQty={
          selectedGarmentOrderStats.totalQty > 0
            ? selectedGarmentOrderStats.totalQty
            : currentGarmentCost.orderQty
        }
        items={currentGarmentCost.items}
        unitCost={unitCost}
        sellingPrice={sellingPrice}
        applyVat={currentGarmentCost.applyVat}
      />

      {/* 스마트폰 모바일 접속 QR 모달 (공식 영구 인터넷 주소) */}
      <MobileConnectModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
        networkUrl="https://s1insu3283-byte.github.io/lumie-dashboard/"
      />

      {/* 매장 상호(이름) 변경 모달 */}
      {renameStoreModal && (
        <div
          className="fixed inset-0 z-[260] bg-[#0f172a]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setRenameStoreModal(null)}
        >
          <div
            className="bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] rounded-[14px] w-full max-w-[430px] p-5 shadow-[0_12px_32px_rgba(15,23,42,0.22)] animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Pencil size={17} className="text-[#2563eb] dark:text-[#60a5fa] shrink-0" />
                <h3 className="text-[16px] font-bold text-[#111827] dark:text-[#f8fafc]">
                  매장 상호(이름) 변경
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRenameStoreModal(null)}
                aria-label="닫기"
                className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[#6b7280] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-[12.5px] text-[#6b7280] dark:text-[#94a3b8] mb-3.5 leading-relaxed">
              변경한 상호는 <strong className="text-[#111827] dark:text-[#f8fafc]">3번 매장별 입출금</strong>과{' '}
              <strong className="text-[#111827] dark:text-[#f8fafc]">5번 공장 발주 대시보드</strong>에도 자동으로 함께 반영됩니다.
            </p>

            <form onSubmit={handleConfirmRenameStore} className="flex flex-col gap-3">
              <div className="rounded-[8px] px-3 py-2 bg-[#f9fafb] dark:bg-[#162032] border border-[#e5e7eb] dark:border-[#334155] text-[12px] flex items-center justify-between">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">현재 상호</span>
                <span className="font-bold text-[#111827] dark:text-[#f8fafc]">{renameStoreModal.store.name}</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12px] font-semibold text-[#374151] dark:text-[#cbd5e1]">
                    새 상호(매장명) <span className="text-[#dc2626]">*</span>
                  </label>
                  {(() => {
                    const nextRegion = getStoreRegion(renameStoreModal.nextName);
                    if (nextRegion === 'hk') {
                      return (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fef2f2] dark:bg-[#dc2626]/20 text-[#dc2626] dark:text-[#fca5a5] border border-[#fca5a5] dark:border-[#ef4444]/40">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#dc2626]" />
                          홍콩 자동 분류 (빨간색)
                        </span>
                      );
                    }
                    if (nextRegion === 'tw') {
                      return (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#eff6ff] dark:bg-[#2563eb]/20 text-[#2563eb] dark:text-[#93c5fd] border border-[#93c5fd] dark:border-[#3b82f6]/40">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]" />
                          대만 자동 분류 (파란색)
                        </span>
                      );
                    }
                    return (
                      <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                        앞에 &apos;홍콩&apos; 또는 &apos;대만&apos; 입력 시 자동 분류
                      </span>
                    );
                  })()}
                </div>
                <input
                  type="text"
                  value={renameStoreModal.nextName}
                  onChange={(e) =>
                    setRenameStoreModal({
                      ...renameStoreModal,
                      nextName: e.target.value,
                      error: '',
                    })
                  }
                  placeholder="예: 홍콩 IHTI, 대만 타이베이점"
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  className="w-full px-3 py-2 text-[13.5px] font-medium rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#0f172a] text-[#111827] dark:text-[#f8fafc] outline-none focus:border-[#1e293b] dark:focus:border-[#3b82f6]"
                />
                {renameStoreModal.error && (
                  <p className="text-[12px] font-semibold text-[#dc2626] dark:text-[#f87171]">
                    {renameStoreModal.error}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setRenameStoreModal(null)}
                  className="px-3.5 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-medium transition-colors cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[6px] bg-[#1e293b] hover:bg-[#0f172a] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  상호 변경 저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 조건부 매장 삭제 확인 모달 (2번 입출금 · 4번 공장 발주 영향도 표시 및 선택 연동) */}
      {deleteStoreModal && (
        <div
          className="fixed inset-0 z-[260] bg-[#0f172a]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteStoreModal(null)}
        >
          <div
            className="bg-white dark:bg-[#1e293b] border border-[#e5e7eb] dark:border-[#334155] rounded-[14px] w-full max-w-[470px] p-5 shadow-[0_12px_32px_rgba(15,23,42,0.22)] animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle size={18} className="text-[#dc2626] dark:text-[#f87171] shrink-0" />
                <h3 className="text-[16px] font-bold text-[#111827] dark:text-[#f8fafc]">
                  매장을 삭제할까요?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteStoreModal(null)}
                aria-label="닫기"
                className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[6px] text-[#6b7280] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] hover:text-[#111827] dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-[13px] text-[#6b7280] dark:text-[#94a3b8] mb-3.5 leading-relaxed">
              2번 발주 대시보드의 매장과 주문 내역이 삭제됩니다. 아래 연동 대시보드 현황을 확인해 주세요.
            </p>

            {/* 영향도 요약 박스 */}
            <div className="rounded-[10px] p-3.5 mb-3.5 border border-[#dc2626]/35 bg-[#fef2f2] dark:bg-[#f87171]/10 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">작업자</span>
                <span className="font-bold text-[#111827] dark:text-[#f8fafc]">{currentAuthor}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">삭제할 매장명</span>
                <span className="font-bold text-[15px] text-[#dc2626] dark:text-[#f87171]">
                  {deleteStoreModal.store.name}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">2번 발주 주문</span>
                <span className="font-bold text-[#111827] dark:text-[#f8fafc] tabular-nums">
                  {deleteStoreModal.orderCount}건
                </span>
              </div>
              <hr className="border-[#dc2626]/20 my-0.5" />
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">3번 매장별 입출금</span>
                <span
                  className={`font-bold tabular-nums ${
                    deleteStoreModal.impact.ledgerBalance > 0
                      ? 'text-[#dc2626] dark:text-[#f87171]'
                      : 'text-[#111827] dark:text-[#f8fafc]'
                  }`}
                >
                  {deleteStoreModal.impact.ledgerExists
                    ? `거래 ${deleteStoreModal.impact.ledgerRecordCount}건 · 잔액 ${formatCurrency(
                        deleteStoreModal.impact.ledgerBalance
                      )}원`
                    : '등록 안 됨'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-[#6b7280] dark:text-[#94a3b8] font-semibold">5번 공장 발주</span>
                <span
                  className={`font-bold tabular-nums ${
                    deleteStoreModal.impact.factoryOrderCount > 0
                      ? 'text-[#dc2626] dark:text-[#f87171]'
                      : 'text-[#111827] dark:text-[#f8fafc]'
                  }`}
                >
                  {deleteStoreModal.impact.factoryExists
                    ? `주문 ${deleteStoreModal.impact.factoryOrderCount}건 (${deleteStoreModal.impact.factoryTotalQty.toLocaleString()}장)`
                    : '등록 안 됨'}
                </span>
              </div>
            </div>

            {/* 조건부 동시 삭제 체크박스 */}
            {(deleteStoreModal.impact.ledgerExists || deleteStoreModal.impact.factoryExists) && (
              <label
                className={`flex items-start gap-2.5 p-3 rounded-[9px] border mb-4 cursor-pointer select-none transition-colors ${
                  deleteStoreModal.impact.hasLinkedHistory
                    ? deleteStoreModal.alsoDeleteLinked
                      ? 'border-[#dc2626] bg-[#fef2f2] dark:bg-[#dc2626]/20'
                      : 'border-[#f59e0b]/50 bg-[#fffbeb] dark:bg-[#f59e0b]/10'
                    : 'border-[#d1d5db] dark:border-[#475569] bg-[#f9fafb] dark:bg-[#162032]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={deleteStoreModal.alsoDeleteLinked}
                  onChange={(e) =>
                    setDeleteStoreModal({
                      ...deleteStoreModal,
                      alsoDeleteLinked: e.target.checked,
                    })
                  }
                  className="mt-0.5 rounded cursor-pointer accent-[#dc2626]"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12.5px] font-bold text-[#111827] dark:text-[#f8fafc]">
                    3번 매장별 입출금 · 5번 공장 발주에서도 함께 삭제
                  </span>
                  <span
                    className={`text-[11.5px] leading-snug ${
                      deleteStoreModal.impact.hasLinkedHistory
                        ? 'text-[#b45309] dark:text-[#fbbf24] font-medium'
                        : 'text-[#059669] dark:text-[#34d399]'
                    }`}
                  >
                    {deleteStoreModal.impact.hasLinkedHistory
                      ? '거래/미수금 또는 공장 주문 내역이 남아 있어 장부 보호를 위해 기본 해제되어 있습니다. 함께 삭제하면 해당 내역도 모두 지워집니다.'
                      : '연결된 입출금·공장 주문 내역이 없는 빈 매장입니다. 체크 상태로 두면 3개 대시보드에서 한 번에 정리됩니다.'}
                  </span>
                </div>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setDeleteStoreModal(null)}
                className="px-3.5 py-2 rounded-[6px] border border-[#d1d5db] dark:border-[#475569] bg-white dark:bg-[#1e293b] hover:bg-[#f3f4f6] dark:hover:bg-[#263348] text-[#111827] dark:text-[#f8fafc] text-[13px] font-medium transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStore}
                className="px-4 py-2 rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] text-white text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {deleteStoreModal.alsoDeleteLinked &&
                (deleteStoreModal.impact.ledgerExists || deleteStoreModal.impact.factoryExists)
                  ? '3개 대시보드에서 함께 삭제'
                  : '2번 발주에서만 삭제'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
