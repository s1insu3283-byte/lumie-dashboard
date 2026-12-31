(() => {
  "use strict";

  // =========================================================================
  // 상수 및 스토리지 키 (Git 미연동 · 로컬 단독 저장 / 추후 통합 호환)
  // =========================================================================
  const STORAGE_KEY = "lumie_factory_order_dashboard_v1";
  const THEME_KEY = "lumie_factory_order_theme_v1";
  const AUTHORS = ["신인수", "김문철"];

  // 1번 발주 대시보드(colorTheme.ts)와 동일한 동적 의류 색상 테마 맵
  const COLOR_MAP = {
    블랙: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    검정: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    black: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    화이트: { hex: "#FFFFFF", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    흰색: { hex: "#FFFFFF", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    아이보리: { hex: "#FEFCE8", text: "#854D0E", bg: "#FEFCE8", border: "#D97706" },
    백아이: { hex: "#FAF9F6", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    white: { hex: "#FFFFFF", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    네이비: { hex: "#1E3A8A", text: "#1E3A8A", bg: "#EFF6FF", border: "#2563EB" },
    곤색: { hex: "#172554", text: "#172554", bg: "#EFF6FF", border: "#1D4ED8" },
    navy: { hex: "#1E3A8A", text: "#1E3A8A", bg: "#EFF6FF", border: "#2563EB" },
    블루: { hex: "#2563EB", text: "#1D4ED8", bg: "#EFF6FF", border: "#3B82F6" },
    소라: { hex: "#38BDF8", text: "#0284C7", bg: "#F0F9FF", border: "#38BDF8" },
    차콜: { hex: "#334155", text: "#1E293B", bg: "#F1F5F9", border: "#475569" },
    먹색: { hex: "#334155", text: "#1E293B", bg: "#F1F5F9", border: "#475569" },
    그레이: { hex: "#64748B", text: "#334155", bg: "#F8FAFC", border: "#94A3B8" },
    회색: { hex: "#64748B", text: "#334155", bg: "#F8FAFC", border: "#94A3B8" },
    멜란지: { hex: "#64748B", text: "#334155", bg: "#F8FAFC", border: "#94A3B8" },
    카키: { hex: "#4D7C0F", text: "#365314", bg: "#F7FEE7", border: "#65A30D" },
    올리브: { hex: "#3F6212", text: "#3F6212", bg: "#F7FEE7", border: "#4D7C0F" },
    베이지: { hex: "#D97706", text: "#92400E", bg: "#FFFBEB", border: "#F59E0B" },
    오트밀: { hex: "#B45309", text: "#78350F", bg: "#FFFBEB", border: "#D97706" },
    크림: { hex: "#D97706", text: "#92400E", bg: "#FFFBEB", border: "#F59E0B" },
    브라운: { hex: "#78350F", text: "#78350F", bg: "#FEF3C7", border: "#92400E" },
    모카: { hex: "#5A3E2B", text: "#3D2B1F", bg: "#F5EFEB", border: "#B85D19" },
    레드: { hex: "#DC2626", text: "#B91C1C", bg: "#FEF2F2", border: "#EF4444" },
    빨강: { hex: "#DC2626", text: "#B91C1C", bg: "#FEF2F2", border: "#EF4444" },
    와인: { hex: "#881337", text: "#881337", bg: "#FFF1F2", border: "#BE123C" },
    버건디: { hex: "#881337", text: "#881337", bg: "#FFF1F2", border: "#BE123C" },
    핑크: { hex: "#DB2777", text: "#BE185D", bg: "#FDF2F8", border: "#EC4899" },
    그린: { hex: "#059669", text: "#047857", bg: "#ECFDF5", border: "#10B981" },
    민트: { hex: "#0D9488", text: "#0F766E", bg: "#F0FDFA", border: "#14B8A6" },
    옐로우: { hex: "#CA8A04", text: "#854D0E", bg: "#FEFCE8", border: "#EAB308" },
    퍼플: { hex: "#7C3AED", text: "#6D28D9", bg: "#F5F3FF", border: "#8B5CF6" },
    오렌지: { hex: "#EA580C", text: "#C2410C", bg: "#FFF7ED", border: "#F97316" },
  };

  function getColorTheme(colorName) {
    const clean = String(colorName || "").trim().toLowerCase();
    if (!clean) {
      return { hex: "#2563EB", text: "#1D4ED8", bg: "#EFF6FF", border: "#3B82F6" };
    }
    if (COLOR_MAP[clean]) return COLOR_MAP[clean];
    for (const [k, v] of Object.entries(COLOR_MAP)) {
      if (clean.includes(k)) return v;
    }
    return { hex: "#4F46E5", text: "#4338CA", bg: "#EEF2FF", border: "#6366F1" };
  }

  function getDesignIcon(name) {
    const s = String(name || "");
    if (/조끼|베스트|vest/i.test(s)) return "🦺";
    if (/바지|슬랙스|팬츠|데님|청바지|pants/i.test(s)) return "👖";
    if (/잠바|자켓|재킷|코트|패딩|윈드|점퍼|아우터|jacket/i.test(s)) return "🧥";
    if (/원피스|드레스|스커트|치마/i.test(s)) return "👗";
    if (/셔츠|남방|블라우스/i.test(s)) return "👔";
    if (/후드|맨투맨|니트|가디건|티셔츠|반팔|긴팔/i.test(s)) return "👕";
    return "🏷️";
  }

  // =========================================================================
  // 유틸리티 함수
  // =========================================================================
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatNumber(n) {
    return Math.round(Number(n || 0)).toLocaleString("ko-KR");
  }

  function getTodayLocal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDateOffsetLocal(daysOffset) {
    const now = new Date();
    now.setDate(now.getDate() + daysOffset);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatKoreanDateShort(ymd) {
    const parts = String(ymd || "").split("-");
    if (parts.length !== 3) return ymd || "-";
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const dow = Number.isNaN(dt.getDay()) ? "" : `(${days[dt.getDay()]})`;
    return `${parts[1]}/${parts[2]} ${dow}`;
  }

  function getNowTimeShort() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }

  function makeWorkKey(designId, color) {
    return `${designId}::${String(color || "").trim()}`;
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function isKoreanFirst(str) {
    return /^[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(String(str || "").trim());
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3000);
  }

  // =========================================================================
  // ★ 공통 재확인 모달 (Promise 기반 — 모든 저장/수정/삭제 전 다시 한번 확인!)
  // =========================================================================
  let confirmResolver = null;

  function showConfirmModal({ title, message, rows = [], confirmText = "확인하고 진행", cancelText = "취소 (다시 확인)", danger = false }) {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      $("confirmModalTitle").textContent = title || "내용을 다시 한 번 확인해 주세요";
      $("confirmModalMessage").textContent = message || "";
      $("confirmCancelBtn").textContent = cancelText;

      const okBtn = $("confirmOkBtn");
      okBtn.textContent = confirmText;
      okBtn.className = danger ? "btn btn-red" : "btn btn-primary";

      const box = $("confirmSummaryBox");
      if (rows.length === 0) {
        box.style.display = "none";
        box.innerHTML = "";
      } else {
        box.style.display = "flex";
        box.innerHTML = rows
          .map((r) => {
            const cls = r.tone === "red" ? "is-red" : r.tone === "blue" ? "is-blue" : "";
            return `
              <div class="confirm-row">
                <span class="confirm-row-label">${escapeHtml(r.label)}</span>
                <span class="confirm-row-value ${cls}">${escapeHtml(r.value)}</span>
              </div>
            `;
          })
          .join("");
      }

      openModal("confirmModal");
      setTimeout(() => okBtn.focus(), 30);
    });
  }

  function finishConfirm(result) {
    closeModal("confirmModal");
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(result);
    }
  }

  // =========================================================================
  // 기본 초기 샘플 데이터 (일별 공장 작업 수량 포함)
  // =========================================================================
  function createInitialData() {
    const baseTs = Date.now() - 86400000 * 10;
    const today = getTodayLocal();
    const yesterday = getDateOffsetLocal(-1);

    return {
      version: 2,
      activeAuthor: "신인수",
      stores: [
        { id: "store-1", name: "홍콩 침사추이 플래그십", memo: "주 2회 정기 출고" },
        { id: "store-2", name: "대만 타이베이 신이점", memo: "VIP 주력 매장" },
        { id: "store-3", name: "동대문 디자인센터 본점", memo: "국내 본점" },
        { id: "store-4", name: "홍콩 센트럴 IFC몰점", memo: "신상 우선 배정" },
        { id: "store-5", name: "대만 가오슝 한신점", memo: "남부 거점 매장" },
      ],
      designs: [
        {
          id: "design-1",
          name: "20수 싱글 오버핏 반팔 티셔츠",
          code: "TS-2026-01",
          defaultColors: ["블랙", "화이트", "멜란지 그레이"],
        },
        {
          id: "design-2",
          name: "경량 덕다운 퀄팅 패딩 조끼",
          code: "VT-2026-02",
          defaultColors: ["블랙", "카키", "베이지"],
        },
        {
          id: "design-3",
          name: "테이퍼드 밴딩 슬랙스 바지",
          code: "PT-2026-03",
          defaultColors: ["차콜", "네이비", "블랙"],
        },
        {
          id: "design-4",
          name: "헤비웨이트 후드 윈드브레이커 잠바",
          code: "JK-2026-04",
          defaultColors: ["블랙", "베이지", "카키"],
        },
      ],
      orders: [
        // 디자인 1: 20수 싱글 오버핏 반팔 티셔츠
        { id: "ord-101", storeId: "store-1", designId: "design-1", orderDate: "2026-11-20", color: "블랙", quantity: 80, memo: "초도 발주", author: "신인수", createdAt: baseTs + 1000 },
        { id: "ord-102", storeId: "store-2", designId: "design-1", orderDate: "2026-11-22", color: "블랙", quantity: 60, memo: "매장 진열용", author: "김문철", createdAt: baseTs + 2000 },
        { id: "ord-103", storeId: "store-3", designId: "design-1", orderDate: "2026-11-25", color: "블랙", quantity: 50, memo: "리오더 1차", author: "김문철", createdAt: baseTs + 3000 },
        { id: "ord-104", storeId: "store-1", designId: "design-1", orderDate: "2026-11-20", color: "화이트", quantity: 100, memo: "초도 발주", author: "신인수", createdAt: baseTs + 4000 },
        { id: "ord-105", storeId: "store-4", designId: "design-1", orderDate: "2026-11-24", color: "화이트", quantity: 70, memo: "주말 행사 물량", author: "김문철", createdAt: baseTs + 5000 },
        { id: "ord-106", storeId: "store-5", designId: "design-1", orderDate: "2026-11-26", color: "멜란지 그레이", quantity: 45, memo: "신규 컬러 테스트", author: "김문철", createdAt: baseTs + 6000 },
        { id: "ord-107", storeId: "store-2", designId: "design-1", orderDate: "2026-11-28", color: "멜란지 그레이", quantity: 35, memo: "추가 주문", author: "신인수", createdAt: baseTs + 7000 },

        // 디자인 2: 경량 덕다운 퀄팅 패딩 조끼
        { id: "ord-201", storeId: "store-2", designId: "design-2", orderDate: "2026-11-21", color: "블랙", quantity: 60, memo: "겨울 초도", author: "신인수", createdAt: baseTs + 8000 },
        { id: "ord-202", storeId: "store-3", designId: "design-2", orderDate: "2026-11-23", color: "블랙", quantity: 40, memo: "본점 물량", author: "김문철", createdAt: baseTs + 9000 },
        { id: "ord-203", storeId: "store-1", designId: "design-2", orderDate: "2026-11-24", color: "카키", quantity: 50, memo: "홍콩 인기 컬러", author: "김문철", createdAt: baseTs + 10000 },
        { id: "ord-204", storeId: "store-5", designId: "design-2", orderDate: "2026-11-27", color: "카키", quantity: 30, memo: "매장 요청", author: "신인수", createdAt: baseTs + 11000 },

        // 디자인 3: 테이퍼드 밴딩 슬랙스 바지
        { id: "ord-301", storeId: "store-2", designId: "design-3", orderDate: "2026-11-22", color: "차콜", quantity: 70, memo: "기본 물량", author: "신인수", createdAt: baseTs + 12000 },
        { id: "ord-302", storeId: "store-4", designId: "design-3", orderDate: "2026-11-26", color: "차콜", quantity: 50, memo: "센트럴점 리오더", author: "김문철", createdAt: baseTs + 13000 },
        { id: "ord-303", storeId: "store-3", designId: "design-3", orderDate: "2026-11-25", color: "네이비", quantity: 55, memo: "오피스룩 수요", author: "김문철", createdAt: baseTs + 14000 },

        // 디자인 4: 헤비웨이트 후드 윈드브레이커 잠바
        { id: "ord-401", storeId: "store-3", designId: "design-4", orderDate: "2026-11-23", color: "베이지", quantity: 50, memo: "사전 예약 발주", author: "신인수", createdAt: baseTs + 15000 },
        { id: "ord-402", storeId: "store-1", designId: "design-4", orderDate: "2026-11-27", color: "베이지", quantity: 40, memo: "홍콩 추가분", author: "김문철", createdAt: baseTs + 16000 },
        { id: "ord-403", storeId: "store-4", designId: "design-4", orderDate: "2026-11-29", color: "블랙", quantity: 65, memo: "초도 배정", author: "김문철", createdAt: baseTs + 17000 },
      ],
      // ★ 일별 공장 작업 저장 기록 (단일 진실 공급원)
      dailyWorkLogs: [
        {
          id: "dwl-1",
          date: yesterday,
          designId: "design-1",
          color: "블랙",
          quantity: 100,
          memo: "1차 재단·봉제 투입",
          author: "신인수",
          createdAt: baseTs + 20000,
          updatedAt: baseTs + 20000,
        },
        {
          id: "dwl-2",
          date: yesterday,
          designId: "design-2",
          color: "블랙",
          quantity: 60,
          memo: "겨울 조끼 초도 작업",
          author: "김문철",
          createdAt: baseTs + 21000,
          updatedAt: baseTs + 21000,
        },
        {
          id: "dwl-3",
          date: today,
          designId: "design-1",
          color: "화이트",
          quantity: 80,
          memo: "오늘 공장 우선 투입",
          author: "김문철",
          createdAt: baseTs + 22000,
          updatedAt: baseTs + 22000,
        },
      ],
      workHistory: [
        {
          id: "hist-1",
          date: yesterday,
          time: "10:15",
          author: "신인수",
          designName: "20수 싱글 오버핏 반팔 티셔츠",
          color: "블랙",
          prevQty: 0,
          nextQty: 100,
          delta: 100,
          note: `${yesterday} 공장 작업 저장 (1차 재단·봉제 투입)`,
        },
        {
          id: "hist-2",
          date: yesterday,
          time: "11:00",
          author: "김문철",
          designName: "경량 덕다운 퀄팅 패딩 조끼",
          color: "블랙",
          prevQty: 0,
          nextQty: 60,
          delta: 60,
          note: `${yesterday} 공장 작업 저장 (겨울 조끼 초도 작업)`,
        },
        {
          id: "hist-3",
          date: today,
          time: "09:30",
          author: "김문철",
          designName: "20수 싱글 오버핏 반팔 티셔츠",
          color: "화이트",
          prevQty: 0,
          nextQty: 80,
          delta: 80,
          note: `${today} 공장 작업 저장 (오늘 공장 우선 투입)`,
        },
      ],
    };
  }

  // =========================================================================
  // 스토리지 로드 / 저장 (+ 기존 v1 데이터 자동 마이그레이션)
  // =========================================================================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.stores) && Array.isArray(parsed.designs) && Array.isArray(parsed.orders)) {
          let dailyWorkLogs = Array.isArray(parsed.dailyWorkLogs) ? parsed.dailyWorkLogs : null;

          // v1 → v2 자동 마이그레이션 (기존 workInstructions를 오늘 날짜 일별 작업으로 변환)
          if (!dailyWorkLogs) {
            dailyWorkLogs = [];
            const wi = parsed.workInstructions || {};
            const today = getTodayLocal();
            Object.entries(wi).forEach(([key, qty], idx) => {
              const num = Math.floor(Number(qty || 0));
              if (num <= 0) return;
              const [designId, ...rest] = key.split("::");
              const color = rest.join("::");
              if (!designId || !color) return;
              dailyWorkLogs.push({
                id: `dwl_mig_${idx}_${Date.now()}`,
                date: today,
                designId,
                color,
                quantity: num,
                memo: "기존 작업 지시 이관",
                author: parsed.activeAuthor || AUTHORS[0],
                createdAt: Date.now() - (100 - idx) * 1000,
                updatedAt: Date.now(),
              });
            });
          }

          return {
            version: 2,
            activeAuthor: AUTHORS.includes(parsed.activeAuthor) ? parsed.activeAuthor : AUTHORS[0],
            stores: parsed.stores,
            designs: parsed.designs,
            orders: parsed.orders,
            dailyWorkLogs,
            workHistory: Array.isArray(parsed.workHistory) ? parsed.workHistory : [],
          };
        }
      }
    } catch (e) {
      console.warn("상태 불러오기 실패, 초기 데이터 사용:", e);
    }
    if (window.LumieBridge && typeof window.LumieBridge.ensureFactoryState === "function") {
      return window.LumieBridge.ensureFactoryState();
    }
    const init = createInitialData();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
    } catch {}
    return init;
  }

  function isFactoryViewerMode() {
    return Boolean(
      window.LumieBridge &&
        typeof window.LumieBridge.isFactoryViewer === "function" &&
        window.LumieBridge.isFactoryViewer()
    );
  }

  function saveState() {
    if (isFactoryViewerMode()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      window.LumieBridge?.broadcast({ type: "lumie:factory-updated", reason: "factory-saved" });
    } catch (e) {
      console.error("로컬 저장 실패:", e);
    }
  }

  function getActiveAuthor() {
    if (window.LumieBridge && typeof window.LumieBridge.getActiveAuthor === "function") {
      return window.LumieBridge.getActiveAuthor();
    }
    return state.activeAuthor || AUTHORS[0];
  }

  // =========================================================================
  // 전역 상태 및 UI 상태
  // =========================================================================
  function getStoreRegion(name) {
    const cleaned = String(name || "").trim().replace(/^[\[\(\{【\s]+/, "");
    if (cleaned.startsWith("홍콩")) return "hk";
    if (cleaned.startsWith("대만")) return "tw";
    return null;
  }

  let state = loadState();
  const ui = {
    view: "design", // 'design' | 'store'
    selectedDesignId: state.designs[0]?.id || null,
    selectedStoreId: null,
    regionFilter: null, // null(전 매장) | 'hk'(홍콩) | 'tw'(대만)
    storeSearch: "",
    onlyPendingStores: false,
    storeSort: "ko-first",
    designSearch: "",
    filterColor: "ALL",
    filterStatus: "ALL",
    storeFilterDesign: "ALL",
    storeFilterStatus: "ALL",

    // ★ 일별 공장 작업 펼침 날짜 (클릭 시 날짜 바로 아래 작업 상세 표시)
    expandedDailyDate: null,

    // ★ 하단 작업 지시 입력(임시 드래프트 — 맨 아래 큰 저장 버튼으로 확정!)
    workEntryDate: getTodayLocal(),
    workEntryMemo: "",
    draftWorkMap: {}, // key = `${designId}::${color}`, value = 금일 추가 입력 수량(양수)
  };

  // =========================================================================
  // ★ 핵심 엔진: 일별 저장 기록 + 입력 중 드래프트 합산 & FIFO 자동 빨간 체크
  // =========================================================================
  function getSavedWorkMap() {
    const map = new Map();
    state.dailyWorkLogs.forEach((log) => {
      const key = makeWorkKey(log.designId, log.color);
      map.set(key, (map.get(key) || 0) + Math.max(0, Number(log.quantity || 0)));
    });
    return map;
  }

  function computeAllAllocations() {
    const savedWorkMap = getSavedWorkMap();

    // 1. 주문들을 designId::color 별로 그룹화
    const groupMap = new Map();
    state.orders.forEach((order, originalIdx) => {
      const key = makeWorkKey(order.designId, order.color);
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key).push({ order, originalIdx });
    });

    const allocationByOrderId = new Map();
    const colorSummaryByKey = new Map();

    // 2. 각 디자인×색상 그룹 내에서 선착순(주문날짜 오래된순 -> 먼저 등록한 순) 배정
    groupMap.forEach((items, key) => {
      items.sort((a, b) => {
        const cmpDate = String(a.order.orderDate || "").localeCompare(String(b.order.orderDate || ""));
        if (cmpDate !== 0) return cmpDate;
        const cmpCreated = (a.order.createdAt || 0) - (b.order.createdAt || 0);
        if (cmpCreated !== 0) return cmpCreated;
        return a.originalIdx - b.originalIdx;
      });

      const savedWorkQty = Math.max(0, Number(savedWorkMap.get(key) || 0));
      const draftQty = Math.max(0, Number(ui.draftWorkMap[key] || 0));
      const effectiveWorkQty = savedWorkQty + draftQty;

      let pool = effectiveWorkQty;
      let savedPool = savedWorkQty;
      let totalOrdered = 0;
      let doneOrderCount = 0;
      let partialOrderCount = 0;
      let pendingOrderCount = 0;

      items.forEach(({ order }, rankIdx) => {
        const qty = Math.max(0, Number(order.quantity || 0));
        totalOrdered += qty;

        const allocated = Math.min(qty, pool);
        pool = Math.max(0, pool - allocated);

        const savedAllocated = Math.min(qty, savedPool);
        savedPool = Math.max(0, savedPool - savedAllocated);

        const unworked = Math.max(0, qty - allocated);
        const includesDraft = allocated > savedAllocated;

        let status = "pending";
        if (qty > 0 && allocated >= qty) {
          status = "done";
          doneOrderCount += 1;
        } else if (allocated > 0) {
          status = "partial";
          partialOrderCount += 1;
        } else {
          pendingOrderCount += 1;
        }

        allocationByOrderId.set(order.id, {
          rankInColor: rankIdx + 1,
          allocated,
          savedAllocated,
          unworked,
          includesDraft,
          status,
        });
      });

      const remaining = totalOrdered - effectiveWorkQty;
      const savedRemaining = totalOrdered - savedWorkQty;
      const progressPct = totalOrdered > 0 ? Math.min(100, Math.round((effectiveWorkQty / totalOrdered) * 100)) : 0;

      colorSummaryByKey.set(key, {
        key,
        designId: items[0].order.designId,
        color: items[0].order.color,
        totalOrdered,
        savedWorkQty,
        draftQty,
        workQty: effectiveWorkQty,
        remaining,
        savedRemaining,
        progressPct,
        totalOrderCount: items.length,
        doneOrderCount,
        partialOrderCount,
        pendingOrderCount,
      });
    });

    // 3. 디자인별 집계
    const designStatsMap = new Map();
    state.designs.forEach((d) => {
      designStatsMap.set(d.id, {
        totalOrdered: 0,
        totalWorkQty: 0,
        totalRemain: 0,
        orderCount: 0,
        doneCount: 0,
        colorCount: 0,
      });
    });

    colorSummaryByKey.forEach((cs) => {
      const ds = designStatsMap.get(cs.designId);
      if (!ds) return;
      ds.totalOrdered += cs.totalOrdered;
      ds.totalWorkQty += cs.workQty;
      ds.totalRemain += Math.max(0, cs.remaining);
      ds.orderCount += cs.totalOrderCount;
      ds.doneCount += cs.doneOrderCount;
      ds.colorCount += 1;
    });

    // 4. 매장별 집계
    const storeStatsMap = new Map();
    state.stores.forEach((s) => {
      storeStatsMap.set(s.id, {
        totalOrdered: 0,
        allocatedQty: 0,
        pendingQty: 0,
        orderCount: 0,
        doneCount: 0,
      });
    });

    state.orders.forEach((o) => {
      const ss = storeStatsMap.get(o.storeId);
      if (!ss) return;
      const alloc = allocationByOrderId.get(o.id) || { allocated: 0, unworked: o.quantity, status: "pending" };
      ss.totalOrdered += Number(o.quantity || 0);
      ss.allocatedQty += alloc.allocated;
      ss.pendingQty += alloc.unworked;
      ss.orderCount += 1;
      if (alloc.status === "done") ss.doneCount += 1;
    });

    // 5. 일별 공장 작업 수량 집계 (최신 날짜순)
    const dailyMap = new Map();
    state.dailyWorkLogs.forEach((log) => {
      const dt = log.date || getTodayLocal();
      if (!dailyMap.has(dt)) {
        dailyMap.set(dt, { date: dt, totalQty: 0, items: [], designSet: new Set() });
      }
      const entry = dailyMap.get(dt);
      entry.totalQty += Number(log.quantity || 0);
      entry.items.push(log);
      entry.designSet.add(log.designId);
    });

    const dailySummaries = Array.from(dailyMap.values())
      .map((entry) => ({
        date: entry.date,
        totalQty: entry.totalQty,
        itemCount: entry.items.length,
        designCount: entry.designSet.size,
        items: entry.items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      allocationByOrderId,
      colorSummaryByKey,
      designStatsMap,
      storeStatsMap,
      dailySummaries,
    };
  }

  function getDesignColorSummaries(designId, calc) {
    const list = [];
    calc.colorSummaryByKey.forEach((cs) => {
      if (cs.designId === designId) list.push(cs);
    });
    list.sort((a, b) => {
      if (b.totalOrdered !== a.totalOrdered) return b.totalOrdered - a.totalOrdered;
      return a.color.localeCompare(b.color, "ko");
    });
    return list;
  }

  function getStoreName(storeId) {
    const found = state.stores.find((s) => s.id === storeId);
    return found ? found.name : "알 수 없는 매장";
  }

  function getDesign(designId) {
    return state.designs.find((d) => d.id === designId) || null;
  }

  function getDesignDraftSummary(designId) {
    const entries = [];
    let totalQty = 0;
    Object.entries(ui.draftWorkMap).forEach(([key, qty]) => {
      const n = Math.floor(Number(qty || 0));
      if (n <= 0) return;
      const [did, ...rest] = key.split("::");
      if (did !== designId) return;
      const color = rest.join("::");
      entries.push({ key, designId: did, color, quantity: n });
      totalQty += n;
    });
    return { entries, totalQty };
  }

  // =========================================================================
  // 렌더링 1: 좌측 매장 사이드바
  // =========================================================================
  function renderSidebar(calc) {
    let grandPending = 0;
    calc.designStatsMap.forEach((ds) => {
      grandPending += ds.totalRemain;
    });
    const navPill = $("navTotalRemainPill");
    if (navPill) {
      navPill.textContent = grandPending > 0 ? `미작업 ${formatNumber(grandPending)}` : "전체 완료";
    }

    const designBtn = $("designViewBtn");
    if (designBtn) {
      designBtn.classList.toggle("active", ui.view === "design");
    }

    const curAuthor = getActiveAuthor();
    document.querySelectorAll("#authorSwitcher .seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.author === curAuthor);
    });

    // 홍콩 / 대만 지역 필터 버튼 상태 및 자동 집계 카운트 갱신
    let hkCount = 0;
    let twCount = 0;
    state.stores.forEach((s) => {
      const r = getStoreRegion(s.name);
      if (r === "hk") hkCount += 1;
      else if (r === "tw") twCount += 1;
    });
    const hkBtn = $("regionFilterHkBtn");
    const twBtn = $("regionFilterTwBtn");
    const hkCountEl = $("regionCountHk");
    const twCountEl = $("regionCountTw");
    if (hkCountEl) hkCountEl.textContent = String(hkCount);
    if (twCountEl) twCountEl.textContent = String(twCount);
    if (hkBtn) {
      hkBtn.classList.toggle("active", ui.regionFilter === "hk");
      hkBtn.setAttribute("aria-pressed", String(ui.regionFilter === "hk"));
    }
    if (twBtn) {
      twBtn.classList.toggle("active", ui.regionFilter === "tw");
      twBtn.setAttribute("aria-pressed", String(ui.regionFilter === "tw"));
    }

    const q = ui.storeSearch.trim().toLowerCase();
    let list = state.stores.filter((s) => {
      if (ui.regionFilter && getStoreRegion(s.name) !== ui.regionFilter) {
        return false;
      }
      if (q && !s.name.toLowerCase().includes(q) && !String(s.memo || "").toLowerCase().includes(q)) {
        return false;
      }
      if (ui.onlyPendingStores) {
        const st = calc.storeStatsMap.get(s.id);
        if (!st || st.pendingQty <= 0) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      const sa = calc.storeStatsMap.get(a.id) || { totalOrdered: 0, pendingQty: 0 };
      const sb = calc.storeStatsMap.get(b.id) || { totalOrdered: 0, pendingQty: 0 };
      if (ui.storeSort === "pending-desc") {
        if (sb.pendingQty !== sa.pendingQty) return sb.pendingQty - sa.pendingQty;
        return a.name.localeCompare(b.name, "ko");
      }
      if (ui.storeSort === "qty-desc") {
        if (sb.totalOrdered !== sa.totalOrdered) return sb.totalOrdered - sa.totalOrdered;
        return a.name.localeCompare(b.name, "ko");
      }
      if (ui.storeSort === "en-first") {
        const aKo = isKoreanFirst(a.name);
        const bKo = isKoreanFirst(b.name);
        if (aKo !== bKo) return aKo ? 1 : -1;
        return a.name.localeCompare(b.name, "en");
      }
      const aKo = isKoreanFirst(a.name);
      const bKo = isKoreanFirst(b.name);
      if (aKo !== bKo) return aKo ? -1 : 1;
      return a.name.localeCompare(b.name, "ko");
    });

    const countLabel = $("storeCountLabel");
    if (countLabel) {
      countLabel.textContent = ui.regionFilter
        ? `${ui.regionFilter === "hk" ? "홍콩" : "대만"} ${list.length}개 / 전체 ${state.stores.length}개`
        : q || ui.onlyPendingStores
        ? `검색 ${list.length}개 / 전체 ${state.stores.length}개`
        : `전체 ${state.stores.length}개 매장`;
    }

    const container = $("sidebarStoreList");
    if (!container) return;

    if (list.length === 0) {
      const emptyMsg = q
        ? "일치하는 매장이 없습니다."
        : ui.regionFilter === "hk"
        ? "홍콩 매장이 없습니다."
        : ui.regionFilter === "tw"
        ? "대만 매장이 없습니다."
        : "표시할 매장이 없습니다.";
      container.innerHTML = `<div class="empty-state" style="padding:28px 10px;font-size:12.5px;">${emptyMsg}</div>`;
      return;
    }

    container.innerHTML = list
      .map((store) => {
        const st = calc.storeStatsMap.get(store.id) || {
          totalOrdered: 0,
          allocatedQty: 0,
          pendingQty: 0,
          orderCount: 0,
          doneCount: 0,
        };
        const isActive = ui.view === "store" && ui.selectedStoreId === store.id;
        const region = getStoreRegion(store.name);
        const regionCls = region === "hk" ? "region-hk" : region === "tw" ? "region-tw" : "";
        const dotHtml = region ? `<span class="store-region-dot ${region}" aria-hidden="true"></span>` : "";

        let pillClass = "no-orders";
        let pillText = "0장";
        if (st.orderCount > 0) {
          if (st.pendingQty > 0) {
            pillClass = "has-pending";
            pillText = `잔여 ${formatNumber(st.pendingQty)}`;
          } else {
            pillClass = "all-done";
            pillText = "✓ 완료";
          }
        }

        const subText =
          st.orderCount > 0
            ? `주문 ${formatNumber(st.totalOrdered)}장 · ${st.doneCount}/${st.orderCount}건 체크`
            : "주문 내역 없음";

        return `
          <div class="store-item-wrap" role="listitem">
            <button type="button" class="store-item ${regionCls} ${isActive ? "active" : ""}" data-select-store="${escapeHtml(store.id)}">
              <div class="store-item-info">
                <span class="store-item-name-wrap">
                  ${dotHtml}
                  <span class="store-item-name">${escapeHtml(store.name)}</span>
                </span>
                <span class="store-item-sub">${subText}</span>
              </div>
              <span class="store-qty-pill tabular-nums ${pillClass}">${pillText}</span>
            </button>
            <button type="button" class="store-del-btn" data-delete-store="${escapeHtml(store.id)}" title="매장 삭제">✕</button>
          </div>
        `;
      })
      .join("");
  }

  // =========================================================================
  // 렌더링 2: 상단 디자인 바 (디자인마다 가로로 쭉 표시)
  // =========================================================================
  function renderTopDesignBar(calc) {
    const viewerMode = isFactoryViewerMode();
    const titleEl = $("topDesignBarTitle");
    const hintEl = $("topDesignBarHint");
    if (titleEl) {
      titleEl.textContent = viewerMode ? "디자인 선택 (공장 작업내역 열람)" : "디자인별 공장 발주";
    }
    if (hintEl) {
      hintEl.textContent = viewerMode
        ? "상단에서 디자인을 누르면 아래에 해당 디자인의 공장 작업내역만 표시됩니다 (열람 전용 · 수정 불가)"
        : "상단 디자인 선택 → 중간 매장별 발주 확인 → 하단 작업 수량 입력 후 큰 저장 버튼";
    }

    const historyBadge = $("historyCountBadge");
    if (historyBadge) {
      historyBadge.textContent = String(state.workHistory.length);
    }

    const q = ui.designSearch.trim().toLowerCase();
    const filtered = state.designs.filter((d) => {
      if (!q) return true;
      return d.name.toLowerCase().includes(q) || String(d.code || "").toLowerCase().includes(q);
    });

    const container = $("designStripList");
    if (!container) return;

    if (filtered.length === 0) {
      container.innerHTML = `<div style="padding:10px 4px;font-size:12.5px;color:var(--text-muted);">
        ${viewerMode ? "표시할 디자인이 없습니다." : "등록된 디자인이 없습니다. 우측 <strong>+ 디자인 추가</strong> 버튼을 눌러 디자인을 등록해 주세요."}
      </div>`;
      return;
    }

    container.innerHTML = filtered
      .map((design) => {
        const isActive = ui.view === "design" && ui.selectedDesignId === design.id;
        const mainPhoto = getDesignMainPhoto(design);
        const thumbHtml = mainPhoto
          ? `<div class="design-tab-thumb"><img src="${mainPhoto.dataUrl}" alt="${escapeHtml(design.name)}" loading="lazy" decoding="async" /></div>`
          : `<div class="design-tab-thumb is-empty"><span>${getDesignIcon(design.name)}</span></div>`;

        if (viewerMode) {
          const designLogs = state.dailyWorkLogs.filter((l) => l.designId === design.id);
          const savedWorkTotal = designLogs.reduce((s, l) => s + Math.max(0, Number(l.quantity || 0)), 0);
          return `
            <div
              role="tab"
              tabindex="0"
              aria-selected="${isActive}"
              class="design-tab-card has-thumb ${isActive ? "active" : ""}"
              data-select-design="${escapeHtml(design.id)}"
            >
              ${thumbHtml}
              <div class="design-tab-body">
                <div class="design-tab-top">
                  <span class="design-tab-code">${escapeHtml(design.code || "DESIGN")}</span>
                </div>
                <div class="design-tab-name" title="${escapeHtml(design.name)}">${escapeHtml(design.name)}</div>
                <div class="design-tab-stats tabular-nums">
                  <span class="design-tab-total">공장 작업 ${formatNumber(savedWorkTotal)}장</span>
                  <span class="design-remain-badge done">${designLogs.length}건</span>
                </div>
              </div>
            </div>
          `;
        }

        const ds = calc.designStatsMap.get(design.id) || {
          totalOrdered: 0,
          totalWorkQty: 0,
          totalRemain: 0,
          orderCount: 0,
          doneCount: 0,
        };

        let badgeClass = "done";
        let badgeText = "주문 없음";
        if (ds.totalOrdered > 0) {
          if (ds.totalRemain > 0) {
            badgeClass = "pending";
            badgeText = `남은 ${formatNumber(ds.totalRemain)}장`;
          } else if (ds.totalWorkQty > ds.totalOrdered) {
            badgeClass = "extra";
            badgeText = `여유 +${formatNumber(ds.totalWorkQty - ds.totalOrdered)}`;
          } else {
            badgeClass = "done";
            badgeText = "✓ 지시완료";
          }
        }

        return `
          <div
            role="tab"
            tabindex="0"
            aria-selected="${isActive}"
            class="design-tab-card has-thumb ${isActive ? "active" : ""}"
            data-select-design="${escapeHtml(design.id)}"
          >
            ${thumbHtml}
            <div class="design-tab-body">
              <div class="design-tab-top">
                <span class="design-tab-code">${escapeHtml(design.code || "DESIGN")}</span>
              </div>
              <div class="design-tab-name" title="${escapeHtml(design.name)}">${escapeHtml(design.name)}</div>
              <div class="design-tab-stats tabular-nums">
                <span class="design-tab-total">총 ${formatNumber(ds.totalOrdered)}장</span>
                <span class="design-remain-badge ${badgeClass}">${badgeText}</span>
              </div>
            </div>
            <button
              type="button"
              class="design-tab-del"
              data-delete-design="${escapeHtml(design.id)}"
              title="디자인 삭제"
            >✕</button>
          </div>
        `;
      })
      .join("");
  }

  // =========================================================================
  // ★ 렌더링 2.5: 맨 위 디자인 바로 아래 — 일별 공장 작업 수량 바 & 펼침 패널
  // =========================================================================
  function buildDailyWorkSectionHtml(calc) {
    const today = getTodayLocal();
    const totalAllSaved = calc.dailySummaries.reduce((s, d) => s + d.totalQty, 0);

    // 펼쳐진 날짜가 삭제 등으로 사라졌으면 null 처리
    if (ui.expandedDailyDate && !calc.dailySummaries.some((d) => d.date === ui.expandedDailyDate)) {
      ui.expandedDailyDate = null;
    }

    const pillsHtml =
      calc.dailySummaries.length === 0
        ? `<div style="padding:8px 2px;font-size:12.5px;color:var(--text-muted);">
            아직 저장된 일별 공장 작업 내역이 없습니다. 아래쪽에서 작업 수량을 입력하고 <strong>큰 저장 버튼</strong>을 누르면 여기에 일별로 자동 기록됩니다.
          </div>`
        : calc.dailySummaries
            .map((ds) => {
              const isExpanded = ui.expandedDailyDate === ds.date;
              const isToday = ds.date === today;
              return `
                <button
                  type="button"
                  class="daily-date-pill ${isExpanded ? "active" : ""}"
                  data-toggle-daily-date="${escapeHtml(ds.date)}"
                  title="클릭하여 ${escapeHtml(ds.date)} 공장 작업 상세 보기"
                >
                  <div class="daily-pill-top">
                    <span class="tabular-nums">${formatKoreanDateShort(ds.date)}</span>
                    ${isToday ? `<span class="daily-today-tag">오늘</span>` : `<span>${isExpanded ? "▲" : "▼"}</span>`}
                  </div>
                  <div class="daily-pill-qty tabular-nums">${formatNumber(ds.totalQty)}장</div>
                  <div class="daily-pill-meta tabular-nums">
                    <span>${ds.designCount}디자인 · ${ds.itemCount}건</span>
                    <span>${isExpanded ? "열림" : "상세"}</span>
                  </div>
                </button>
              `;
            })
            .join("");

    // 선택한 날짜 바로 아래에 펼쳐지는 그날의 작업 상세 목록
    let drawerHtml = "";
    if (ui.expandedDailyDate) {
      const target = calc.dailySummaries.find((d) => d.date === ui.expandedDailyDate);
      if (target) {
        const rowsHtml = target.items
          .map((item) => {
            const design = getDesign(item.designId);
            const designName = design ? design.name : "삭제된 디자인";
            const theme = getColorTheme(item.color);
            return `
              <tr>
                <td>
                  <button
                    type="button"
                    class="design-link-btn"
                    data-select-design="${escapeHtml(item.designId)}"
                    title="클릭하여 해당 디자인 화면으로 이동"
                  >
                    ${getDesignIcon(designName)} ${escapeHtml(designName)}
                  </button>
                </td>
                <td>
                  <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                    <span class="color-dot" style="background:${theme.hex};"></span>
                    <span>${escapeHtml(item.color)}</span>
                  </span>
                </td>
                <td class="text-right qty-cell tabular-nums" style="color:var(--blue);font-size:14px;">
                  ${formatNumber(item.quantity)}장
                </td>
                <td style="font-size:12px;color:var(--text-secondary);">${escapeHtml(item.memo || "-")}</td>
                <td style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${escapeHtml(item.author || "-")}</td>
                <td class="text-center no-print" style="white-space:nowrap;">
                  <div class="row-actions">
                    <button type="button" class="btn btn-xs btn-soft" data-edit-daily-work="${escapeHtml(item.id)}">수정</button>
                    <button type="button" class="btn btn-xs btn-danger" data-delete-daily-work="${escapeHtml(item.id)}">삭제</button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join("");

        drawerHtml = `
          <div class="daily-detail-drawer">
            <div class="daily-drawer-top">
              <div class="daily-drawer-title">
                <span>📋 ${escapeHtml(target.date)} (${formatKoreanDateShort(target.date)}) 공장 작업 내역</span>
                <span class="page-tag">총 ${formatNumber(target.totalQty)}장 · ${target.itemCount}건</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;" class="no-print">
                <button type="button" class="btn btn-xs btn-soft" data-preview-specific-date="${escapeHtml(target.date)}" style="border-color:#c2410c;color:#9a3412;font-weight:800;">
                  👁️ 미리보기
                </button>
                <button type="button" class="btn btn-xs btn-primary" data-print-specific-date="${escapeHtml(target.date)}">
                  🖨️ 이 날짜 발주서 프린트
                </button>
                <button type="button" class="btn btn-xs btn-soft" data-copy-specific-date="${escapeHtml(target.date)}">
                  📋 카톡 복사
                </button>
                <button type="button" class="btn btn-xs btn-soft" data-close-daily-drawer="1">
                  접기 ▲
                </button>
              </div>
            </div>
            <div class="daily-drawer-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>디자인</th>
                    <th style="width:130px;">색상</th>
                    <th class="text-right" style="width:105px;">작업 수량</th>
                    <th>비고 / 작업 메모</th>
                    <th style="width:76px;">작업자</th>
                    <th class="text-center no-print" style="width:110px;">관리</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
        `;
      }
    }

    return `
      <section class="daily-work-card" aria-label="일별 공장 작업 수량">
        <div class="daily-work-header">
          <div class="daily-work-header-left">
            <span class="daily-eyebrow">DAILY WORK</span>
            <span class="card-title">📅 일별 공장 작업 수량</span>
            <span class="card-subtitle">날짜를 클릭하면 바로 아래에 그날 공장 작업 내역이 펼쳐집니다</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="sort-label tabular-nums">누적 저장 총 <strong>${formatNumber(totalAllSaved)}장</strong> (${calc.dailySummaries.length}일)</span>
          </div>
        </div>
        <div class="daily-date-strip">
          ${pillsHtml}
        </div>
        ${drawerHtml}
      </section>
    `;
  }

  // =========================================================================
  // 렌더링 3A: 디자인별 공장 발주 뷰 (중간: 발주 내역 / 하단: 색상별 합산 & 큰 저장 버튼)
  // =========================================================================
  function buildMiddleOrdersRowsHtml(design, calc) {
    let orders = state.orders
      .filter((o) => o.designId === design.id)
      .map((o, idx) => ({
        order: o,
        idx,
        alloc: calc.allocationByOrderId.get(o.id) || {
          rankInColor: 1,
          allocated: 0,
          savedAllocated: 0,
          unworked: o.quantity,
          includesDraft: false,
          status: "pending",
        },
      }));

    if (ui.filterColor !== "ALL") {
      orders = orders.filter((x) => x.order.color === ui.filterColor);
    }
    if (ui.filterStatus !== "ALL") {
      orders = orders.filter((x) => x.alloc.status === ui.filterStatus);
    }

    // 선착순(먼저 주문한 날짜 -> 먼저 등록한 순) 정렬
    orders.sort((a, b) => {
      const cmpDate = String(a.order.orderDate || "").localeCompare(String(b.order.orderDate || ""));
      if (cmpDate !== 0) return cmpDate;
      const cmpCreated = (a.order.createdAt || 0) - (b.order.createdAt || 0);
      if (cmpCreated !== 0) return cmpCreated;
      return a.idx - b.idx;
    });

    if (orders.length === 0) {
      return `
        <tr>
          <td colspan="8" class="empty-state">
            <strong>표시할 발주 내역이 없습니다.</strong>
            상단 <strong>+ 이 디자인 주문 추가</strong> 버튼으로 매장 발주를 등록해 보세요.
          </td>
        </tr>
      `;
    }

    return orders
      .map(({ order, alloc }, rowIdx) => {
        const storeName = getStoreName(order.storeId);
        const theme = getColorTheme(order.color);
        const rowClass =
          alloc.status === "done"
            ? "row-status-done"
            : alloc.status === "partial"
            ? "row-status-partial"
            : "";

        let checkBoxHtml = "";
        let statusTextHtml = "";
        const draftTag = alloc.includesDraft
          ? ` <span style="font-size:10px;padding:1px 5px;border-radius:4px;background:var(--amber-bg);color:var(--amber);font-weight:700;">저장대기</span>`
          : "";

        if (alloc.status === "done") {
          checkBoxHtml = `<span class="red-check-box is-done" title="선착순 작업 배정 완료">✓</span>`;
          statusTextHtml = `
            <span class="work-status-pill is-done">작업완료 (체크됨)${draftTag}</span>
            <span class="work-status-detail tabular-nums">${formatNumber(alloc.allocated)} / ${formatNumber(order.quantity)}장 배정</span>
          `;
        } else if (alloc.status === "partial") {
          checkBoxHtml = `<span class="red-check-box is-partial" title="일부 수량 배정됨">◐</span>`;
          statusTextHtml = `
            <span class="work-status-pill is-partial">부분 작업${draftTag}</span>
            <span class="work-status-detail tabular-nums">${formatNumber(alloc.allocated)}장 배정 · ${formatNumber(alloc.unworked)}장 남음</span>
          `;
        } else {
          checkBoxHtml = `<span class="red-check-box is-pending" title="미작업"></span>`;
          statusTextHtml = `
            <span class="work-status-pill is-pending">미작업</span>
            <span class="work-status-detail tabular-nums">대기 ${formatNumber(order.quantity)}장</span>
          `;
        }

        const storeRegion = getStoreRegion(storeName);
        const storeLinkRegionCls = storeRegion === "hk" ? "region-hk" : storeRegion === "tw" ? "region-tw" : "";
        const storeDotHtml = storeRegion
          ? `<span class="store-region-dot ${storeRegion}" style="margin-right:5px;vertical-align:middle;" aria-hidden="true"></span>`
          : "";

        return `
          <tr class="${rowClass}" data-order-row="${escapeHtml(order.id)}">
            <td class="text-center tabular-nums">
              <span class="order-rank-badge" title="${escapeHtml(order.color)} 색상 ${alloc.rankInColor}번째 주문">#${rowIdx + 1}</span>
            </td>
            <td>
              <button type="button" class="store-link-btn ${storeLinkRegionCls}" data-select-store="${escapeHtml(order.storeId)}" title="클릭하여 매장 주문 전체 보기">
                ${storeDotHtml}${escapeHtml(storeName)}
              </button>
              ${order.memo ? `<div style="font-size:11px;color:var(--text-muted);">${escapeHtml(order.memo)}</div>` : ""}
            </td>
            <td>
              <span style="font-weight:600;color:var(--text-secondary);">${escapeHtml(design.name)}</span>
            </td>
            <td class="tabular-nums" style="white-space:nowrap;font-weight:600;">
              ${escapeHtml(order.orderDate)}
            </td>
            <td>
              <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                <span class="color-dot" style="background:${theme.hex};"></span>
                <span>${escapeHtml(order.color)}</span>
              </span>
            </td>
            <td class="text-right qty-cell tabular-nums">
              ${formatNumber(order.quantity)}장
            </td>
            <td>
              <div class="work-status-cell">
                ${checkBoxHtml}
                <div class="work-status-text">${statusTextHtml}</div>
              </div>
            </td>
            <td class="text-center no-print">
              <div class="row-actions">
                <button type="button" class="btn btn-xs btn-soft" data-edit-order="${escapeHtml(order.id)}">수정</button>
                <button type="button" class="btn btn-xs btn-danger" data-delete-order="${escapeHtml(order.id)}">삭제</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function buildRemainBadgeHtml(remaining) {
    if (remaining > 0) {
      return `<span class="remain-display is-pending tabular-nums">${formatNumber(remaining)}장</span>`;
    }
    if (remaining === 0) {
      return `<span class="remain-display is-zero tabular-nums">0장 (완료)</span>`;
    }
    return `<span class="remain-display is-over tabular-nums">여유 +${formatNumber(Math.abs(remaining))}장</span>`;
  }

  function buildBigSaveButtonContent(designId) {
    const { entries, totalQty } = getDesignDraftSummary(designId);
    if (totalQty > 0) {
      return {
        hasDraft: true,
        label: `💾 ${ui.workEntryDate} 공장 작업 지시 저장하기 (총 ${formatNumber(totalQty)}장 · ${entries.length}색상)`,
        summary: entries.map((e) => `${e.color} ${formatNumber(e.quantity)}장`).join(" / "),
      };
    }
    return {
      hasDraft: false,
      label: `💾 ${ui.workEntryDate} 공장 작업 지시 저장하기 (위 칸에 작업 수량을 입력해 주세요)`,
      summary: "아직 새로 입력된 작업 수량이 없습니다.",
    };
  }

  // =========================================================================
  // 1번 신상 대시보드 부착 라벨 · 패치 사진 실시간 연동 (IndexedDB + localStorage)
  // =========================================================================
  let newArrivalsCache = [];

  function readNewArrivalsSync() {
    try {
      const raw = localStorage.getItem("lumie_new_arrivals_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async function refreshNewArrivalsMediaCache(rerenderAfter = false) {
    newArrivalsCache = readNewArrivalsSync();
    try {
      const bridge = window.LumieBridge || (window.parent && window.parent.LumieBridge);
      if (bridge && typeof bridge.loadNewArrivalsFull === "function") {
        const full = await bridge.loadNewArrivalsFull();
        if (Array.isArray(full)) {
          newArrivalsCache = full;
        }
      }
    } catch {}
    if (rerenderAfter) renderAll();
  }

  function findNewArrivalForDesign(design) {
    if (!design || !Array.isArray(newArrivalsCache) || newArrivalsCache.length === 0) return null;
    const normName = String(design.name || "").trim().toLowerCase();
    return (
      newArrivalsCache.find(
        (na) => na && (na.linkedGarmentId === design.id || na.id === design.id)
      ) ||
      newArrivalsCache.find(
        (na) => na && String(na.name || "").trim().toLowerCase() === normName
      ) ||
      null
    );
  }

  function getDesignMainPhoto(design) {
    const na = findNewArrivalForDesign(design);
    if (!na) return null;
    const colors = Array.isArray(na.colors) ? na.colors : [];
    const models = Array.isArray(na.modelImages) ? na.modelImages : [];
    const ref = na.mainPhotoRef;
    const norm = (s) => String(s || "").trim().toLowerCase();

    if (ref && ref.type === "color") {
      const c = colors.find((x) => norm(x?.name) === norm(ref.colorName));
      const img = c?.photos?.[ref.slot];
      if (img && img.dataUrl) {
        return { dataUrl: img.dataUrl, label: `${c.name} 메인` };
      }
    } else if (ref && ref.type === "model") {
      const m = models[Number(ref.index)];
      if (m && m.dataUrl) {
        return { dataUrl: m.dataUrl, label: "모델 메인" };
      }
    }
    for (const c of colors) {
      const p = (c && c.photos) || {};
      for (const slot of ["front", "back", "side"]) {
        if (p[slot] && p[slot].dataUrl) {
          return { dataUrl: p[slot].dataUrl, label: `${c.name} 대표` };
        }
      }
    }
    if (models[0] && models[0].dataUrl) {
      return { dataUrl: models[0].dataUrl, label: "모델 대표" };
    }
    return null;
  }

  function getDesignLabelSpec(design) {
    const na = findNewArrivalForDesign(design);
    const lp = (na && na.labelPhotos && typeof na.labelPhotos === "object") ? na.labelPhotos : {};
    const rawMain = Array.isArray(lp.main) ? lp.main.filter((x) => x && x.dataUrl) : [];
    const rawCare = Array.isArray(lp.care) ? lp.care.filter((x) => x && x.dataUrl) : [];
    const seenMain = new Set(rawMain.map((x) => x.dataUrl));
    const main = [...rawMain];
    for (const cImg of rawCare) {
      if (!seenMain.has(cImg.dataUrl)) {
        seenMain.add(cImg.dataUrl);
        main.push(cImg);
      }
    }
    const point = Array.isArray(lp.point) ? lp.point.filter((x) => x && x.dataUrl) : [];
    const swatch = Array.isArray(lp.swatch) ? lp.swatch.filter((x) => x && x.dataUrl) : [];
    const note = String((na && na.labelNote) || "").trim();
    const fabric = String((na && na.fabric) || "").trim();
    const totalCount = main.length + point.length + swatch.length;
    return { main, point, swatch, note, fabric, totalCount, hasAny: totalCount > 0 || Boolean(note) };
  }

  function buildFactoryLabelSpecCardHtml(design) {
    if (!design) return "";
    const spec = getDesignLabelSpec(design);
    if (!spec.hasAny) return "";

    const groups = [
      { key: "main", title: "메인 라벨 · 품질 라벨", sub: "목 속쪽 · 안쪽 케어라벨", items: spec.main },
      { key: "point", title: "포인트 라벨 · 패치", sub: `${spec.point.length}장`, items: spec.point },
      { key: "swatch", title: "원단 스와치", sub: `${spec.swatch.length}장`, items: spec.swatch },
    ];

    return `
      <section class="card factory-label-card" aria-label="라벨·패치·원단스와치 확인">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-step-badge" style="background:#9a3412;">🏷️ 라벨·패치·원단스와치</span>
            <span class="card-title">${escapeHtml(design.name)} 라벨 · 패치 · 원단스와치 가이드</span>
          </div>
          <span class="sort-label">총 ${spec.totalCount}장 · 사진 클릭 시 확대</span>
        </div>
        ${
          spec.note
            ? `<div class="factory-label-note-bar">📌 라벨 / 봉제 메모: ${escapeHtml(spec.note)}</div>`
            : ""
        }
        <div class="factory-label-grid">
          ${groups
            .map(
              (g) => `
            <div class="factory-label-group">
              <div class="factory-label-group-head">
                <span class="factory-label-group-title">${g.title} (${g.items.length})</span>
                <span class="factory-label-group-sub">${g.sub}</span>
              </div>
              <div class="factory-label-thumbs">
                ${
                  g.items.length === 0
                    ? `<span class="factory-label-empty-slot">등록된 사진 없음</span>`
                    : g.items
                        .map(
                          (img, idx) => `
                      <button
                        type="button"
                        class="factory-label-thumb-btn"
                        data-zoom-label-src="${escapeHtml(img.dataUrl)}"
                        data-zoom-label-title="${escapeHtml(`${design.name} · ${g.title} (${g.sub})`)}"
                        data-zoom-label-sub="${escapeHtml(img.name || `${g.title} #${idx + 1}`)}"
                        title="클릭하여 크게 보기"
                      >
                        <img src="${img.dataUrl}" alt="${escapeHtml(g.title)}" />
                        <span class="factory-label-zoom-tag">확대</span>
                      </button>`
                        )
                        .join("")
                }
              </div>
            </div>`
            )
            .join("")}
        </div>
      </section>
    `;
  }

  function buildPrintLabelSectionHtml(designs) {
    const blocks = (designs || [])
      .map((d) => {
        const spec = getDesignLabelSpec(d);
        const mainPhoto = getDesignMainPhoto(d);
        if (!spec.hasAny && !mainPhoto) return "";
        const groups = [
          { title: "메인 라벨 · 품질 라벨", items: spec.main },
          { title: "포인트 라벨 · 패치", items: spec.point },
          { title: "원단 스와치", items: spec.swatch },
        ];
        return `
          <div class="ps-label-wrap">
            <div class="ps-label-design-head">
              👕 ${escapeHtml(d.name)}${d.code ? ` (${escapeHtml(d.code)})` : ""}${spec.fabric ? ` · ${escapeHtml(spec.fabric)}` : ""} — 메인 사진 &amp; 라벨 · 패치 · 원단스와치 확인
            </div>
            <div class="ps-visual-body">
              <div class="ps-main-photo-box">
                ${
                  mainPhoto
                    ? `<img src="${mainPhoto.dataUrl}" alt="${escapeHtml(d.name)} 메인 사진" />
                       <div class="ps-main-photo-cap">★ ${escapeHtml(mainPhoto.label)}</div>`
                    : `<div class="ps-main-photo-empty">메인 사진<br/>미등록</div>`
                }
              </div>
              <div class="ps-visual-right">
                ${spec.note ? `<div class="ps-label-memo">📌 라벨 / 봉제 메모: ${escapeHtml(spec.note)}</div>` : ""}
                <div class="ps-label-grid">
                  ${groups
                    .map(
                      (g) => `
                    <div class="ps-label-col">
                      <div class="ps-label-col-title">${g.title} (${g.items.length})</div>
                      <div class="ps-label-imgs">
                        ${
                          g.items.length === 0
                            ? `<span style="font-size:10.5px;color:#94a3b8;">없음</span>`
                            : g.items.map((img) => `<img src="${img.dataUrl}" alt="${escapeHtml(g.title)}" />`).join("")
                        }
                      </div>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>
            </div>
          </div>`;
      })
      .filter(Boolean);

    if (blocks.length === 0) return "";
    return `<div class="ps-section-title">디자인 메인 사진 · 라벨 · 패치 · 원단스와치 확인 (1번 신상 자동연동)</div>${blocks.join("")}`;
  }

  function openFactoryLightbox(src, title, sub) {
    const imgEl = $("factoryLightboxImg");
    const titleEl = $("factoryLightboxTitle");
    const subEl = $("factoryLightboxSub");
    if (imgEl) imgEl.src = src || "";
    if (titleEl) titleEl.textContent = title || "라벨 · 패치 · 원단스와치 사진 확인";
    if (subEl) subEl.textContent = sub || "";
    openModal("factoryLightboxModal");
  }

  function renderDesignView(calc) {
    const main = $("mainContent");
    if (!main) return;

    const dailySectionHtml = buildDailyWorkSectionHtml(calc);
    const design = getDesign(ui.selectedDesignId) || state.designs[0] || null;

    if (!design) {
      main.innerHTML = `
        ${dailySectionHtml}
        <div class="card">
          <div class="empty-state">
            <strong>등록된 디자인이 없습니다.</strong>
            상단 <strong>+ 디자인 추가</strong> 버튼을 눌러 공장 발주할 디자인을 먼저 추가해 주세요.
          </div>
        </div>
      `;
      return;
    }

    ui.selectedDesignId = design.id;
    const mobileTitle = $("mobileTopTitle");
    if (mobileTitle) mobileTitle.textContent = design.name;

    const colorSummaries = getDesignColorSummaries(design.id, calc);
    const totalOrdered = colorSummaries.reduce((s, c) => s + c.totalOrdered, 0);
    const totalSavedWork = colorSummaries.reduce((s, c) => s + c.savedWorkQty, 0);
    const totalDraftWork = colorSummaries.reduce((s, c) => s + c.draftQty, 0);
    const totalWorkQty = totalSavedWork + totalDraftWork;
    const totalRemainNet = totalOrdered - totalWorkQty;
    const totalOrderCount = colorSummaries.reduce((s, c) => s + c.totalOrderCount, 0);
    const totalDoneCount = colorSummaries.reduce((s, c) => s + c.doneOrderCount, 0);

    if (ui.filterColor !== "ALL" && !colorSummaries.some((c) => c.color === ui.filterColor)) {
      ui.filterColor = "ALL";
    }

    const colorFilterChipsHtml = [
      `<button type="button" class="filter-chip ${ui.filterColor === "ALL" ? "active" : ""}" data-filter-color="ALL">전체 색상 (${colorSummaries.length})</button>`,
      ...colorSummaries.map((cs) => {
        const theme = getColorTheme(cs.color);
        return `
          <button type="button" class="filter-chip ${ui.filterColor === cs.color ? "active" : ""}" data-filter-color="${escapeHtml(cs.color)}">
            <span class="color-dot" style="background:${theme.hex};"></span>
            <span>${escapeHtml(cs.color)} (${formatNumber(cs.totalOrdered)})</span>
          </button>
        `;
      }),
    ].join("");

    const statusFiltersHtml = [
      { key: "ALL", label: "전체 상태" },
      { key: "done", label: "🔴 작업완료" },
      { key: "partial", label: "◐ 부분작업" },
      { key: "pending", label: "⬜ 미작업" },
    ]
      .map(
        (st) => `
        <button type="button" class="filter-chip ${ui.filterStatus === st.key ? "active" : ""}" data-filter-status="${st.key}">
          ${st.label}
        </button>
      `
      )
      .join("");

    const bottomRowsHtml =
      colorSummaries.length === 0
        ? `<tr><td colspan="7" class="empty-state">아직 이 디자인에 접수된 매장 주문이 없습니다.</td></tr>`
        : colorSummaries
            .map((cs) => {
              const theme = getColorTheme(cs.color);
              const encColor = encodeURIComponent(cs.color);
              const savedLogsForColor = state.dailyWorkLogs.filter(
                (l) => l.designId === design.id && l.color === cs.color
              );
              const fillRemainQty = Math.max(0, cs.savedRemaining);

              return `
                <tr data-color-summary-row="${encColor}">
                  <td>
                    <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                      <span class="color-dot" style="background:${theme.hex};"></span>
                      <span>${escapeHtml(cs.color)}</span>
                    </span>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">
                      주문 ${cs.totalOrderCount}건 중 <strong style="color:var(--red);">${cs.doneOrderCount}건 체크</strong>
                    </div>
                  </td>
                  <td class="text-right qty-cell tabular-nums" style="font-size:15px;">
                    ${formatNumber(cs.totalOrdered)}장
                  </td>
                  <td class="text-right tabular-nums">
                    <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;">
                      <span class="saved-qty-chip">${formatNumber(cs.savedWorkQty)}장</span>
                      ${
                        savedLogsForColor.length > 0
                          ? `<button type="button" class="btn btn-xs btn-soft no-print" data-edit-latest-color-work="${escapeHtml(
                              cs.color
                            )}" title="저장된 작업 수량 수정 (확인 후 수정)">수정</button>`
                          : ""
                      }
                    </div>
                  </td>
                  <td class="text-right">
                    <div class="work-input-group">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        class="work-qty-input tabular-nums"
                        data-draft-design="${escapeHtml(design.id)}"
                        data-draft-color="${escapeHtml(cs.color)}"
                        value="${cs.draftQty > 0 ? cs.draftQty : ""}"
                        aria-label="${escapeHtml(cs.color)} 오늘 작업 지시 수량"
                      />
                      <span style="font-size:12.5px;font-weight:700;color:var(--text-muted);">장</span>
                    </div>
                  </td>
                  <td class="no-print">
                    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                      <button
                        type="button"
                        class="btn btn-xs btn-soft"
                        data-fill-remain-color="${escapeHtml(cs.color)}"
                        data-remain-qty="${fillRemainQty}"
                        title="남은 미작업 수량 전체 입력"
                      >잔여전량(${formatNumber(fillRemainQty)})</button>
                      <button
                        type="button"
                        class="btn btn-xs btn-soft"
                        data-clear-draft-color="${escapeHtml(cs.color)}"
                        title="입력값 비우기"
                      >0</button>
                    </div>
                  </td>
                  <td class="text-right" data-remain-cell="${encColor}">
                    ${buildRemainBadgeHtml(cs.remaining)}
                  </td>
                  <td>
                    <div class="progress-wrap" data-progress-cell="${encColor}">
                      <div class="progress-track">
                        <div class="progress-fill ${cs.progressPct >= 100 ? "is-complete" : ""}" style="width:${cs.progressPct}%;"></div>
                      </div>
                      <div class="progress-meta tabular-nums">
                        <span>진행률 ${cs.progressPct}%</span>
                        <span>${cs.doneOrderCount}/${cs.totalOrderCount}건</span>
                      </div>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("");

    const bigBtn = buildBigSaveButtonContent(design.id);

    main.innerHTML = `
      <!-- ★ 맨 위 디자인 바로 아래: 일별 공장 작업 수량 바 & 펼침 패널 -->
      ${dailySectionHtml}

      <!-- 선택 디자인 타이틀 & 액션 -->
      <div class="section-header-bar">
        <div class="page-title-group">
          ${(() => {
            const mp = getDesignMainPhoto(design);
            return mp
              ? `<button type="button" class="design-header-thumb" data-zoom-label-src="${escapeHtml(mp.dataUrl)}" data-zoom-label-title="${escapeHtml(`${design.name} · 메인 사진`)}" data-zoom-label-sub="${escapeHtml(mp.label)}" title="메인 사진 크게 보기"><img src="${mp.dataUrl}" alt="${escapeHtml(design.name)}" /></button>`
              : `<span style="font-size:22px;">${getDesignIcon(design.name)}</span>`;
          })()}
          <h2 class="page-title">${escapeHtml(design.name)}</h2>
          ${design.code ? `<span class="page-tag">${escapeHtml(design.code)}</span>` : ""}
        </div>
        <div class="page-actions no-print">
          <button type="button" class="btn btn-sm btn-primary" data-action="open-order-modal-for-design" data-design-id="${escapeHtml(design.id)}">
            + 이 디자인 주문 추가
          </button>
          <button type="button" class="btn btn-sm btn-soft" data-action="copy-factory-sheet" title="카톡/메신저로 보낼 공장 작업지시서 복사">
            📋 지시서 복사
          </button>
        </div>
      </div>

      <!-- KPI 요약 4칸 -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">총 주문 수량 (전체 색상)</div>
          <div class="kpi-value tabular-nums" id="kpiDesignTotalOrdered">${formatNumber(totalOrdered)}<span class="kpi-unit">장</span></div>
          <div class="kpi-sub">총 ${colorSummaries.length}개 색상 · ${totalOrderCount}건 주문</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">공장 작업 지시 합계</div>
          <div class="kpi-value is-blue tabular-nums" id="kpiDesignWorkQty">${formatNumber(totalWorkQty)}<span class="kpi-unit">장</span></div>
          <div class="kpi-sub" id="kpiDesignWorkSub">저장 ${formatNumber(totalSavedWork)}장${totalDraftWork > 0 ? ` + 입력중 ${formatNumber(totalDraftWork)}장` : ""}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">남은 미작업 수량</div>
          <div class="kpi-value ${totalRemainNet > 0 ? "is-red" : totalRemainNet === 0 ? "is-green" : "is-indigo"} tabular-nums" id="kpiDesignRemain">
            ${totalRemainNet < 0 ? `여유 +${formatNumber(Math.abs(totalRemainNet))}` : formatNumber(totalRemainNet)}<span class="kpi-unit">장</span>
          </div>
          <div class="kpi-sub">총수량 − 작업지시 수량</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">🔴 선착순 자동 체크 완료</div>
          <div class="kpi-value is-red tabular-nums" id="kpiDesignDoneCount">${totalDoneCount} / ${totalOrderCount}<span class="kpi-unit">건</span></div>
          <div class="kpi-sub">먼저 주문한 매장부터 자동 체크</div>
        </div>
      </div>

      <!-- ★ 1번 신상 연동: 부착 라벨 · 패치 확인 (메인/품질/포인트 라벨 사진) -->
      ${buildFactoryLabelSpecCardHtml(design)}

      <!-- ★ 중간 부분: 선택 디자인의 매장별 발주 내역 + 선착순 자동 빨간 체크 -->
      <section class="card">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-step-badge is-red">중간 · 매장 발주 내역</span>
            <span class="card-title">먼저 주문한 매장부터 자동으로 빨간색 체크 표시</span>
          </div>
          <div class="filter-chips no-print">
            ${colorFilterChipsHtml}
          </div>
        </div>
        <div style="padding:8px 16px;border-bottom:1px solid var(--border);background:var(--surface-subtle);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;" class="no-print">
          <div class="filter-chips">${statusFiltersHtml}</div>
          <span style="font-size:11.5px;color:var(--text-muted);">정렬 기준: <strong>주문날짜 오래된순 (선착순 FIFO)</strong></span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="text-center" style="width:62px;">순서</th>
                <th>발주한 매장</th>
                <th>디자인</th>
                <th style="width:112px;">주문날짜</th>
                <th style="width:130px;">주문 색상</th>
                <th class="text-right" style="width:96px;">주문 수량</th>
                <th style="width:210px;">작업 여부 (자동 빨간 체크)</th>
                <th class="text-center no-print" style="width:110px;">관리</th>
              </tr>
            </thead>
            <tbody id="middleOrdersTbody">
              ${buildMiddleOrdersRowsHtml(design, calc)}
            </tbody>
          </table>
        </div>
      </section>

      <!-- ★ 아래 쪽: 색상별 총수량 합산 + 작업 지시 입력 + 맨 아래 큰 저장 버튼 -->
      <section class="card factory-calc-card">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-step-badge">하단 · 색상별 총수량 & 금일 작업 지시</span>
            <span class="card-title">작업 수량 입력 시 자동 마이너스 & 빨간 체크 미리보기 → 아래 큰 버튼으로 저장</span>
          </div>
          <span id="draftHeaderBadge" class="draft-indicator" ${totalDraftWork > 0 ? "" : "hidden"}>
            ⚡ 미저장 입력 ${formatNumber(totalDraftWork)}장 (아래 버튼으로 저장)
          </span>
        </div>

        <!-- 작업 날짜 & 메모 선택 바 -->
        <div class="work-entry-toolbar no-print">
          <div class="work-entry-toolbar-left">
            <label class="work-date-label">
              <span>📅 작업 날짜:</span>
              <input type="date" id="workEntryDateInput" class="work-date-input" value="${escapeHtml(ui.workEntryDate)}" />
            </label>
            <input
              type="text"
              id="workEntryMemoInput"
              class="work-memo-input"
              value="${escapeHtml(ui.workEntryMemo)}"
              placeholder="오늘 공장 작업 메모 (예: 급행 1차, 원단 확인)"
            />
          </div>
          <span style="font-size:12px;color:var(--text-muted);">저장 시 상단 <strong>일별 공장 작업 수량</strong>에 자동 기록됩니다</span>
        </div>

        <div class="table-wrap">
          <table class="data-table color-summary-table">
            <thead>
              <tr>
                <th style="width:165px;">색상</th>
                <th class="text-right" style="width:110px;">색상별 총수량</th>
                <th class="text-right" style="width:130px;">기저장 누적</th>
                <th class="text-right" style="width:150px;">금일 작업 수량 입력</th>
                <th class="no-print" style="width:155px;">빠른 입력</th>
                <th class="text-right" style="width:135px;">남은 수량 (자동 −)</th>
                <th style="width:145px;">진행 현황</th>
              </tr>
            </thead>
            <tbody>
              ${bottomRowsHtml}
            </tbody>
            ${
              colorSummaries.length > 0
                ? `
              <tfoot>
                <tr>
                  <td>전체 색상 합계 (${colorSummaries.length}색)</td>
                  <td class="text-right tabular-nums" id="tfootTotalOrdered">${formatNumber(totalOrdered)}장</td>
                  <td class="text-right tabular-nums" id="tfootSavedWork">${formatNumber(totalSavedWork)}장</td>
                  <td class="text-right tabular-nums" style="color:var(--blue);" id="tfootDraftWork">+${formatNumber(totalDraftWork)}장</td>
                  <td class="no-print" style="font-size:11.5px;font-weight:500;color:var(--text-muted);">총 지시 ${formatNumber(totalWorkQty)}장</td>
                  <td class="text-right" id="tfootTotalRemain">${buildRemainBadgeHtml(totalRemainNet)}</td>
                  <td class="tabular-nums" style="font-size:12px;color:var(--text-muted);" id="tfootDoneCount">
                    체크완료 ${totalDoneCount}/${totalOrderCount}건
                  </td>
                </tr>
              </tfoot>
            `
                : ""
            }
          </table>
        </div>

        <!-- ★ 맨 아래 큰 저장 버튼 (클릭 시 다시 한번 재확인 모달 후 저장!) -->
        ${
          colorSummaries.length > 0
            ? `
          <div class="big-save-footer no-print">
            <div class="big-save-summary-line">
              <span id="bigSaveSummaryText">입력 내역: <strong>${escapeHtml(bigBtn.summary)}</strong></span>
              <span>담당 작업자: <strong>${escapeHtml(getActiveAuthor())}</strong></span>
            </div>
            <button
              type="button"
              id="bigSaveWorkBtn"
              class="big-save-btn ${bigBtn.hasDraft ? "has-draft" : "is-empty"}"
              data-action="save-daily-work-draft"
            >
              ${escapeHtml(bigBtn.label)}
            </button>
          </div>
        `
            : ""
        }
      </section>
    `;

    // 작업 날짜/메모 입력 이벤트 연결
    const dateInp = $("workEntryDateInput");
    if (dateInp) {
      dateInp.addEventListener("change", () => {
        ui.workEntryDate = dateInp.value || getTodayLocal();
        updateBigSaveButtonLive(design.id);
      });
    }
    const memoInp = $("workEntryMemoInput");
    if (memoInp) {
      memoInp.addEventListener("input", () => {
        ui.workEntryMemo = memoInp.value;
      });
    }
  }

  function updateBigSaveButtonLive(designId) {
    const bigBtnInfo = buildBigSaveButtonContent(designId);
    const btn = $("bigSaveWorkBtn");
    if (btn) {
      btn.textContent = bigBtnInfo.label;
      btn.classList.toggle("has-draft", bigBtnInfo.hasDraft);
      btn.classList.toggle("is-empty", !bigBtnInfo.hasDraft);
    }
    const summaryEl = $("bigSaveSummaryText");
    if (summaryEl) {
      summaryEl.innerHTML = `입력 내역: <strong>${escapeHtml(bigBtnInfo.summary)}</strong>`;
    }
    const draftBadge = $("draftHeaderBadge");
    if (draftBadge) {
      const { totalQty } = getDesignDraftSummary(designId);
      draftBadge.hidden = totalQty <= 0;
      draftBadge.textContent = `⚡ 미저장 입력 ${formatNumber(totalQty)}장 (아래 버튼으로 저장)`;
    }
  }

  // =========================================================================
  // ★ 타이핑 중 포커스를 유지하는 실시간 부분 업데이트 엔진
  // =========================================================================
  function liveUpdateAfterDraftChange(designId, changedColor) {
    const calc = computeAllAllocations();
    const design = getDesign(designId);
    if (!design) return;

    renderSidebar(calc);
    renderTopDesignBar(calc);

    // 중간 발주 테이블 tbody만 즉시 갱신 (선착순 자동 빨간 체크 실시간 반영!)
    const tbody = $("middleOrdersTbody");
    if (tbody) {
      tbody.innerHTML = buildMiddleOrdersRowsHtml(design, calc);
    }

    // 하단 해당 색상 행의 남은 수량 & 진행률 갱신 (input은 건드리지 않아 포커스 유지!)
    const colorSummaries = getDesignColorSummaries(design.id, calc);
    const encColor = encodeURIComponent(changedColor);
    const cs = colorSummaries.find((c) => c.color === changedColor);
    if (cs) {
      const remainCell = document.querySelector(`[data-remain-cell="${encColor}"]`);
      if (remainCell) remainCell.innerHTML = buildRemainBadgeHtml(cs.remaining);

      const progCell = document.querySelector(`[data-progress-cell="${encColor}"]`);
      if (progCell) {
        progCell.innerHTML = `
          <div class="progress-track">
            <div class="progress-fill ${cs.progressPct >= 100 ? "is-complete" : ""}" style="width:${cs.progressPct}%;"></div>
          </div>
          <div class="progress-meta tabular-nums">
            <span>진행률 ${cs.progressPct}%</span>
            <span>${cs.doneOrderCount}/${cs.totalOrderCount}건</span>
          </div>
        `;
      }

      const row = document.querySelector(`[data-color-summary-row="${encColor}"]`);
      if (row) {
        const sub = row.querySelector("td:first-child div");
        if (sub) {
          sub.innerHTML = `주문 ${cs.totalOrderCount}건 중 <strong style="color:var(--red);">${cs.doneOrderCount}건 체크</strong>`;
        }
      }
    }

    const totalOrdered = colorSummaries.reduce((s, c) => s + c.totalOrdered, 0);
    const totalSavedWork = colorSummaries.reduce((s, c) => s + c.savedWorkQty, 0);
    const totalDraftWork = colorSummaries.reduce((s, c) => s + c.draftQty, 0);
    const totalWorkQty = totalSavedWork + totalDraftWork;
    const totalRemainNet = totalOrdered - totalWorkQty;
    const totalOrderCount = colorSummaries.reduce((s, c) => s + c.totalOrderCount, 0);
    const totalDoneCount = colorSummaries.reduce((s, c) => s + c.doneOrderCount, 0);

    const kpiWork = $("kpiDesignWorkQty");
    if (kpiWork) kpiWork.innerHTML = `${formatNumber(totalWorkQty)}<span class="kpi-unit">장</span>`;

    const kpiWorkSub = $("kpiDesignWorkSub");
    if (kpiWorkSub) {
      kpiWorkSub.textContent = `저장 ${formatNumber(totalSavedWork)}장${
        totalDraftWork > 0 ? ` + 입력중 ${formatNumber(totalDraftWork)}장` : ""
      }`;
    }

    const kpiRemain = $("kpiDesignRemain");
    if (kpiRemain) {
      kpiRemain.className = `kpi-value ${
        totalRemainNet > 0 ? "is-red" : totalRemainNet === 0 ? "is-green" : "is-indigo"
      } tabular-nums`;
      kpiRemain.innerHTML = `${
        totalRemainNet < 0 ? `여유 +${formatNumber(Math.abs(totalRemainNet))}` : formatNumber(totalRemainNet)
      }<span class="kpi-unit">장</span>`;
    }

    const kpiDone = $("kpiDesignDoneCount");
    if (kpiDone) kpiDone.innerHTML = `${totalDoneCount} / ${totalOrderCount}<span class="kpi-unit">건</span>`;

    const tfootDraft = $("tfootDraftWork");
    if (tfootDraft) tfootDraft.textContent = `+${formatNumber(totalDraftWork)}장`;

    const tfootRemain = $("tfootTotalRemain");
    if (tfootRemain) tfootRemain.innerHTML = buildRemainBadgeHtml(totalRemainNet);

    const tfootDone = $("tfootDoneCount");
    if (tfootDone) tfootDone.textContent = `체크완료 ${totalDoneCount}/${totalOrderCount}건`;

    updateBigSaveButtonLive(design.id);
  }

  // =========================================================================
  // 렌더링 3B: 매장별 주문 상세 뷰 (좌측 매장 클릭 시 해당 매장 주문 전체 보기)
  // =========================================================================
  function renderStoreView(calc) {
    const main = $("mainContent");
    if (!main) return;

    const store = state.stores.find((s) => s.id === ui.selectedStoreId);
    if (!store) {
      ui.view = "design";
      renderDesignView(calc);
      return;
    }

    const mobileTitle = $("mobileTopTitle");
    if (mobileTitle) mobileTitle.textContent = store.name;

    const dailySectionHtml = buildDailyWorkSectionHtml(calc);

    const allStoreOrders = state.orders
      .filter((o) => o.storeId === store.id)
      .map((o, idx) => ({
        order: o,
        idx,
        design: getDesign(o.designId),
        alloc: calc.allocationByOrderId.get(o.id) || {
          rankInColor: 1,
          allocated: 0,
          unworked: o.quantity,
          status: "pending",
        },
      }));

    const totalOrdered = allStoreOrders.reduce((s, x) => s + Number(x.order.quantity || 0), 0);
    const totalAllocated = allStoreOrders.reduce((s, x) => s + x.alloc.allocated, 0);
    const totalPending = allStoreOrders.reduce((s, x) => s + x.alloc.unworked, 0);
    const uniqueDesignIds = Array.from(new Set(allStoreOrders.map((x) => x.order.designId)));

    const comboMap = new Map();
    allStoreOrders.forEach(({ order, design, alloc }) => {
      const k = `${order.designId}::${order.color}`;
      const prev = comboMap.get(k) || {
        designId: order.designId,
        designName: design ? design.name : "삭제된 디자인",
        color: order.color,
        qty: 0,
        allocated: 0,
        unworked: 0,
        count: 0,
      };
      prev.qty += Number(order.quantity || 0);
      prev.allocated += alloc.allocated;
      prev.unworked += alloc.unworked;
      prev.count += 1;
      comboMap.set(k, prev);
    });
    const comboList = Array.from(comboMap.values()).sort((a, b) => b.unworked - a.unworked || b.qty - a.qty);

    let visibleOrders = allStoreOrders;
    if (ui.storeFilterDesign !== "ALL") {
      visibleOrders = visibleOrders.filter((x) => x.order.designId === ui.storeFilterDesign);
    }
    if (ui.storeFilterStatus !== "ALL") {
      visibleOrders = visibleOrders.filter((x) => x.alloc.status === ui.storeFilterStatus);
    }

    visibleOrders.sort((a, b) => {
      const cmp = String(a.order.orderDate || "").localeCompare(String(b.order.orderDate || ""));
      if (cmp !== 0) return cmp;
      return (a.order.createdAt || 0) - (b.order.createdAt || 0);
    });

    const rowsHtml =
      visibleOrders.length === 0
        ? `
          <tr>
            <td colspan="7" class="empty-state">
              <strong>이 매장의 주문 내역이 없습니다.</strong>
              우측 상단 <strong>+ 이 매장 주문 추가</strong> 버튼을 눌러 주문을 등록해 보세요.
            </td>
          </tr>
        `
        : visibleOrders
            .map(({ order, design, alloc }) => {
              const designName = design ? design.name : "삭제된 디자인";
              const theme = getColorTheme(order.color);
              const rowClass =
                alloc.status === "done"
                  ? "row-status-done"
                  : alloc.status === "partial"
                  ? "row-status-partial"
                  : "";

              let statusHtml = "";
              if (alloc.status === "done") {
                statusHtml = `
                  <div class="work-status-cell">
                    <span class="red-check-box is-done">✓</span>
                    <div class="work-status-text">
                      <span class="work-status-pill is-done">작업완료</span>
                      <span class="work-status-detail tabular-nums">${formatNumber(alloc.allocated)}/${formatNumber(order.quantity)}장 배정</span>
                    </div>
                  </div>
                `;
              } else if (alloc.status === "partial") {
                statusHtml = `
                  <div class="work-status-cell">
                    <span class="red-check-box is-partial">◐</span>
                    <div class="work-status-text">
                      <span class="work-status-pill is-partial">부분 작업</span>
                      <span class="work-status-detail tabular-nums">${formatNumber(alloc.allocated)}장 배정 · 잔여 ${formatNumber(alloc.unworked)}장</span>
                    </div>
                  </div>
                `;
              } else {
                statusHtml = `
                  <div class="work-status-cell">
                    <span class="red-check-box is-pending"></span>
                    <div class="work-status-text">
                      <span class="work-status-pill is-pending">미작업</span>
                      <span class="work-status-detail tabular-nums">대기 ${formatNumber(order.quantity)}장</span>
                    </div>
                  </div>
                `;
              }

              return `
                <tr class="${rowClass}">
                  <td>
                    <button
                      type="button"
                      class="design-link-btn"
                      data-select-design="${escapeHtml(order.designId)}"
                      title="클릭하여 이 디자인의 공장 발주 화면으로 이동"
                    >
                      ${getDesignIcon(designName)} ${escapeHtml(designName)} →
                    </button>
                  </td>
                  <td class="tabular-nums" style="white-space:nowrap;font-weight:600;">${escapeHtml(order.orderDate)}</td>
                  <td>
                    <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                      <span class="color-dot" style="background:${theme.hex};"></span>
                      <span>${escapeHtml(order.color)}</span>
                    </span>
                  </td>
                  <td class="text-right qty-cell tabular-nums">${formatNumber(order.quantity)}장</td>
                  <td>${statusHtml}</td>
                  <td style="font-size:12px;color:var(--text-muted);">${escapeHtml(order.memo || "-")}</td>
                  <td class="text-center no-print">
                    <div class="row-actions">
                      <button type="button" class="btn btn-xs btn-soft" data-edit-order="${escapeHtml(order.id)}">수정</button>
                      <button type="button" class="btn btn-xs btn-danger" data-delete-order="${escapeHtml(order.id)}">삭제</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("");

    const comboCardsHtml =
      comboList.length === 0
        ? ""
        : `
          <section class="card">
            <div class="card-header">
              <div class="card-header-left">
                <span class="card-title">디자인 · 색상별 주문 요약</span>
                <span class="card-subtitle">카드를 클릭하면 해당 디자인의 공장 작업 지시 화면으로 바로 이동합니다</span>
              </div>
            </div>
            <div class="store-summary-grid">
              ${comboList
                .map((c) => {
                  const theme = getColorTheme(c.color);
                  return `
                    <button type="button" class="store-summary-chip" data-select-design="${escapeHtml(c.designId)}">
                      <div class="store-summary-chip-top">
                        <span class="store-summary-chip-name">${getDesignIcon(c.designName)} ${escapeHtml(c.designName)}</span>
                      </div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                        <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};font-size:11px;padding:2px 7px;">
                          <span class="color-dot" style="background:${theme.hex};width:8px;height:8px;"></span>
                          <span>${escapeHtml(c.color)}</span>
                        </span>
                        <span class="tabular-nums" style="font-size:13px;font-weight:800;">총 ${formatNumber(c.qty)}장</span>
                      </div>
                      <div class="store-summary-chip-bottom tabular-nums">
                        <span style="color:var(--red);font-weight:700;">체크 ${formatNumber(c.allocated)}장</span>
                        <span style="color:${c.unworked > 0 ? "var(--text-secondary)" : "var(--green)"};font-weight:700;">
                          ${c.unworked > 0 ? `미작업 ${formatNumber(c.unworked)}장` : "✓ 전량 완료"}
                        </span>
                      </div>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </section>
        `;

    main.innerHTML = `
      ${dailySectionHtml}

      <div class="section-header-bar">
        <div class="page-title-group">
          <button type="button" class="btn btn-sm btn-soft no-print" data-action="view-design-board">← 디자인 발주로</button>
          <h2 class="page-title">🏪 ${escapeHtml(store.name)}</h2>
          <span class="page-tag store-tag">매장별 주문 전체 내역</span>
          ${store.memo ? `<span class="card-subtitle">${escapeHtml(store.memo)}</span>` : ""}
        </div>
        <div class="page-actions no-print">
          <button type="button" class="btn btn-sm btn-primary" data-action="open-order-modal-for-store" data-store-id="${escapeHtml(store.id)}">
            + 이 매장 주문 추가
          </button>
          <button type="button" class="btn btn-sm btn-soft" data-action="edit-store-modal" data-store-id="${escapeHtml(store.id)}">
            매장 정보 수정
          </button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">이 매장 총 주문 수량</div>
          <div class="kpi-value tabular-nums">${formatNumber(totalOrdered)}<span class="kpi-unit">장</span></div>
          <div class="kpi-sub">총 ${allStoreOrders.length}건 주문</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">🔴 작업 완료(배정) 수량</div>
          <div class="kpi-value is-red tabular-nums">${formatNumber(totalAllocated)}<span class="kpi-unit">장</span></div>
          <div class="kpi-sub">공장 지시 선착순 배정 기준</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">미작업 잔여 수량</div>
          <div class="kpi-value ${totalPending > 0 ? "is-blue" : "is-green"} tabular-nums">${formatNumber(totalPending)}<span class="kpi-unit">장</span></div>
          <div class="kpi-sub">${totalPending > 0 ? "추가 작업 지시 필요" : "모든 주문 배정 완료"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">주문 디자인 종류</div>
          <div class="kpi-value is-indigo tabular-nums">${uniqueDesignIds.length}<span class="kpi-unit">종</span></div>
          <div class="kpi-sub">상단 디자인 클릭 시 공장발주 전환</div>
        </div>
      </div>

      ${comboCardsHtml}

      <section class="card">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-title">${escapeHtml(store.name)} 전체 주문 리스트</span>
            <span class="card-subtitle">디자인을 클릭하면 해당 디자인의 공장 작업 지시 화면으로 이동합니다</span>
          </div>
          <div class="filter-chips no-print">
            <select id="storeFilterDesignSelect" class="sort-select" style="padding:5px 8px;font-size:12px;">
              <option value="ALL">전체 디자인 (${uniqueDesignIds.length})</option>
              ${uniqueDesignIds
                .map((did) => {
                  const d = getDesign(did);
                  return `<option value="${escapeHtml(did)}" ${ui.storeFilterDesign === did ? "selected" : ""}>${escapeHtml(
                    d ? d.name : "삭제된 디자인"
                  )}</option>`;
                })
                .join("")}
            </select>
            <select id="storeFilterStatusSelect" class="sort-select" style="padding:5px 8px;font-size:12px;">
              <option value="ALL" ${ui.storeFilterStatus === "ALL" ? "selected" : ""}>전체 작업상태</option>
              <option value="done" ${ui.storeFilterStatus === "done" ? "selected" : ""}>🔴 작업완료</option>
              <option value="partial" ${ui.storeFilterStatus === "partial" ? "selected" : ""}>◐ 부분작업</option>
              <option value="pending" ${ui.storeFilterStatus === "pending" ? "selected" : ""}>⬜ 미작업</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>디자인</th>
                <th style="width:112px;">주문날짜</th>
                <th style="width:130px;">주문 색상</th>
                <th class="text-right" style="width:96px;">주문 수량</th>
                <th style="width:200px;">작업 여부 (자동 빨간 체크)</th>
                <th>비고</th>
                <th class="text-center no-print" style="width:110px;">관리</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    `;

    const fdSel = $("storeFilterDesignSelect");
    if (fdSel) {
      fdSel.addEventListener("change", () => {
        ui.storeFilterDesign = fdSel.value;
        renderAll();
      });
    }
    const fsSel = $("storeFilterStatusSelect");
    if (fsSel) {
      fsSel.addEventListener("change", () => {
        ui.storeFilterStatus = fsSel.value;
        renderAll();
      });
    }
  }

  // =========================================================================
  // ★ 공장 전용(열람전용) 렌더링: 선택한 디자인의 '공장 작업내역'만 표시 (모든 수정/매장정보 숨김)
  // =========================================================================
  function renderFactoryViewerDesignView() {
    const main = $("mainContent");
    if (!main) return;

    const design = getDesign(ui.selectedDesignId) || state.designs[0] || null;
    if (!design) {
      main.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <strong>등록된 디자인이 없습니다.</strong>
            관리자가 디자인 및 공장 작업 지시를 등록하면 여기에서 확인할 수 있습니다.
          </div>
        </div>
      `;
      return;
    }

    ui.selectedDesignId = design.id;
    const mobileTitle = $("mobileTopTitle");
    if (mobileTitle) mobileTitle.textContent = `${design.name} · 공장 작업내역`;

    // 이 디자인에 대해 저장된 공장 작업 지시 내역만 추출 (최신 날짜순)
    const logs = state.dailyWorkLogs
      .filter((l) => l.designId === design.id && Number(l.quantity || 0) > 0)
      .slice()
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (b.createdAt || 0) - (a.createdAt || 0));

    const totalWorkQty = logs.reduce((s, l) => s + Math.max(0, Number(l.quantity || 0)), 0);

    // 색상별 공장 작업 지시 합계 집계
    const colorMap = new Map();
    logs.forEach((l) => {
      const c = String(l.color || "기본").trim();
      const prev = colorMap.get(c) || { color: c, totalQty: 0, count: 0, latestDate: l.date };
      prev.totalQty += Math.max(0, Number(l.quantity || 0));
      prev.count += 1;
      if (l.date > prev.latestDate) prev.latestDate = l.date;
      colorMap.set(c, prev);
    });
    const colorList = Array.from(colorMap.values()).sort((a, b) => b.totalQty - a.totalQty);

    const colorCardsHtml =
      colorList.length === 0
        ? `<div class="empty-state" style="padding:26px 16px;">아직 이 디자인에 지시된 공장 작업 내역이 없습니다.</div>`
        : `<div class="fv-color-grid">
            ${colorList
              .map((item) => {
                const theme = getColorTheme(item.color);
                return `
                  <div class="fv-color-card">
                    <div>
                      <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                        <span class="color-dot" style="background:${theme.hex};"></span>
                        <span>${escapeHtml(item.color)}</span>
                      </span>
                    </div>
                    <div class="fv-color-qty">${formatNumber(item.totalQty)}장</div>
                    <div class="fv-color-meta">총 ${item.count}회 지시 · 최근 ${escapeHtml(item.latestDate)}</div>
                  </div>
                `;
              })
              .join("")}
          </div>`;

    const logRowsHtml =
      logs.length === 0
        ? `<tr><td colspan="5" class="empty-state">등록된 공장 작업 내역이 없습니다.</td></tr>`
        : logs
            .map((l) => {
              const theme = getColorTheme(l.color);
              return `
                <tr>
                  <td style="white-space:nowrap;font-weight:700;" class="tabular-nums">${escapeHtml(l.date)} (${formatKoreanDateShort(l.date)})</td>
                  <td>
                    <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                      <span class="color-dot" style="background:${theme.hex};"></span>
                      <span>${escapeHtml(l.color)}</span>
                    </span>
                  </td>
                  <td class="text-right qty-cell tabular-nums" style="color:var(--blue);font-size:15px;">${formatNumber(l.quantity)}장</td>
                  <td style="color:var(--text-secondary);">${escapeHtml(l.memo || "-")}</td>
                  <td style="white-space:nowrap;color:var(--text-muted);">${escapeHtml(l.author || "-")}</td>
                </tr>
              `;
            })
            .join("");

    main.innerHTML = `
      <div class="fv-readonly-banner">
        <div class="page-title-group">
          ${(() => {
            const mp = getDesignMainPhoto(design);
            return mp
              ? `<button type="button" class="design-header-thumb" data-zoom-label-src="${escapeHtml(mp.dataUrl)}" data-zoom-label-title="${escapeHtml(`${design.name} · 메인 사진`)}" data-zoom-label-sub="${escapeHtml(mp.label)}" title="메인 사진 크게 보기"><img src="${mp.dataUrl}" alt="${escapeHtml(design.name)}" /></button>`
              : `<span style="font-size:24px;">${getDesignIcon(design.name)}</span>`;
          })()}
          <h2 class="page-title">${escapeHtml(design.name)}</h2>
          ${design.code ? `<span class="page-tag">${escapeHtml(design.code)}</span>` : ""}
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-size:14px;font-weight:800;color:var(--blue);" class="tabular-nums">공장 작업 합계: ${formatNumber(totalWorkQty)}장 (${logs.length}건)</span>
          <span class="fv-readonly-pill">🏭 공장 열람 전용 · 수정 불가</span>
        </div>
      </div>

      ${buildFactoryLabelSpecCardHtml(design)}

      <section class="card" style="margin-bottom:18px;">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-step-badge">색상별 요약</span>
            <span class="card-title">선택한 디자인 색상별 공장 작업 지시 수량</span>
          </div>
        </div>
        ${colorCardsHtml}
      </section>

      <section class="card">
        <div class="card-header">
          <div class="card-header-left">
            <span class="card-step-badge">공장 작업내역</span>
            <span class="card-title">날짜별 공장 작업 지시 상세 내역</span>
          </div>
          <span class="sort-label tabular-nums">총 ${logs.length}건 · ${formatNumber(totalWorkQty)}장</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:170px;">작업 날짜</th>
                <th style="width:140px;">색상</th>
                <th class="text-right" style="width:120px;">작업 수량</th>
                <th>작업 메모 / 지시사항</th>
                <th style="width:90px;">지시자</th>
              </tr>
            </thead>
            <tbody>
              ${logRowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 전체 렌더링
  // =========================================================================
  function renderAll() {
    const viewerMode = isFactoryViewerMode();
    document.body.classList.toggle("factory-viewer-mode", viewerMode);

    const unifiedNameEl = $("unifiedAuthorName");
    if (unifiedNameEl) {
      unifiedNameEl.textContent = getActiveAuthor();
    }

    const calc = computeAllAllocations();
    if (viewerMode) {
      ui.view = "design";
      renderTopDesignBar(calc);
      renderFactoryViewerDesignView();
      return;
    }

    renderSidebar(calc);
    renderTopDesignBar(calc);
    if (ui.view === "store" && ui.selectedStoreId) {
      renderStoreView(calc);
    } else {
      ui.view = "design";
      renderDesignView(calc);
    }
  }

  // =========================================================================
  // ★ 맨 아래 큰 저장 버튼 실행 (재확인 모달 → 일별 저장 + 이력 기록)
  // =========================================================================
  async function handleSaveDailyWorkDraft() {
    if (isFactoryViewerMode()) return;
    const design = getDesign(ui.selectedDesignId);
    if (!design) return;

    const { entries, totalQty } = getDesignDraftSummary(design.id);
    if (entries.length === 0 || totalQty <= 0) {
      showToast("저장할 작업 수량을 먼저 입력해 주세요.");
      return;
    }

    const workDate = ui.workEntryDate || getTodayLocal();
    const memo = String(ui.workEntryMemo || "").trim();
    const author = getActiveAuthor();
    const calc = computeAllAllocations();

    const rows = [
      { label: "작업 날짜", value: `${workDate} (${formatKoreanDateShort(workDate)})`, tone: "blue" },
      { label: "디자인", value: design.name },
      { label: "작업자", value: author },
    ];
    if (memo) rows.push({ label: "작업 메모", value: memo });

    entries.forEach((e) => {
      const cs = calc.colorSummaryByKey.get(e.key);
      const remainAfter = cs ? cs.remaining : 0;
      const remainText =
        remainAfter > 0
          ? `저장 후 잔여 ${formatNumber(remainAfter)}장`
          : remainAfter === 0
          ? `전량 완료 (0장)`
          : `여유 +${formatNumber(Math.abs(remainAfter))}장`;
      rows.push({
        label: `• ${e.color}`,
        value: `+${formatNumber(e.quantity)}장 (${remainText})`,
      });
    });

    rows.push({
      label: "금일 총 저장 수량",
      value: `${formatNumber(totalQty)}장 (${entries.length}색상)`,
      tone: "red",
    });

    const ok = await showConfirmModal({
      title: "공장 작업 지시 내용을 다시 한번 확인해 주세요",
      message: "확인 후 저장하면 상단 '일별 공장 작업 수량'에 기록되고, 총수량 차감 및 선착순 빨간 체크가 확정됩니다.",
      rows,
      confirmText: `확인하고 ${formatNumber(totalQty)}장 저장`,
      cancelText: "취소 (다시 수정)",
    });

    if (!ok) return;

    const nowTs = Date.now();
    const savedMapBefore = getSavedWorkMap();

    entries.forEach((e, idx) => {
      const prevTotal = savedMapBefore.get(e.key) || 0;
      state.dailyWorkLogs.push({
        id: generateId(`dwl_${idx}`),
        date: workDate,
        designId: design.id,
        color: e.color,
        quantity: e.quantity,
        memo,
        author,
        createdAt: nowTs + idx,
        updatedAt: nowTs + idx,
      });

      recordWorkHistory(
        design.id,
        e.color,
        prevTotal,
        prevTotal + e.quantity,
        `${workDate} 공장 작업 저장${memo ? ` (${memo})` : ""}`
      );

      delete ui.draftWorkMap[e.key];
    });

    ui.workEntryMemo = "";
    // 방금 저장한 날짜를 상단 일별 바에서 바로 펼쳐 보여줌!
    ui.expandedDailyDate = workDate;
    saveState();
    renderAll();
    showToast(`${workDate} 공장 작업 지시 ${formatNumber(totalQty)}장이 저장되었습니다!`);
  }

  // =========================================================================
  // ★ 저장된 일별 공장 작업 수정 / 삭제 (반드시 다시 한번 물어봐주기!)
  // =========================================================================
  async function requestEditDailyWork(logId) {
    const log = state.dailyWorkLogs.find((l) => l.id === logId);
    if (!log) return;
    const design = getDesign(log.designId);
    const designName = design ? design.name : "알 수 없는 디자인";

    // 1차 재확인: "저장후 수정누를때 다시 한번 물어봐주고"
    const ok = await showConfirmModal({
      title: "이미 저장된 공장 작업 내역을 수정할까요?",
      message: "저장된 공장 발주 수량을 수정하면 총 남은 수량과 매장별 빨간 체크도 함께 재계산됩니다.",
      rows: [
        { label: "작업 날짜", value: log.date },
        { label: "디자인", value: designName },
        { label: "색상", value: log.color },
        { label: "현재 저장 수량", value: `${formatNumber(log.quantity)}장`, tone: "blue" },
        { label: "메모", value: log.memo || "-" },
      ],
      confirmText: "네, 수정 화면 열기",
      cancelText: "취소",
    });

    if (!ok) return;

    $("editDailyWorkId").value = log.id;
    $("editDailyWorkDate").value = log.date;
    $("editDailyWorkQty").value = log.quantity;
    $("editDailyWorkDesign").value = designName;
    $("editDailyWorkColor").value = log.color;
    $("editDailyWorkMemo").value = log.memo || "";
    openModal("editDailyWorkModal");
    setTimeout(() => $("editDailyWorkQty")?.focus(), 40);
  }

  async function requestDeleteDailyWork(logId) {
    const log = state.dailyWorkLogs.find((l) => l.id === logId);
    if (!log) return;
    const design = getDesign(log.designId);
    const designName = design ? design.name : "알 수 없는 디자인";

    const ok = await showConfirmModal({
      title: "저장된 공장 작업 내역을 삭제할까요?",
      message: "삭제하면 해당 수량만큼 미작업 잔여 수량이 다시 늘어나고, 선착순 빨간 체크가 재계산됩니다.",
      rows: [
        { label: "작업 날짜", value: log.date },
        { label: "디자인", value: designName },
        { label: "색상", value: log.color },
        { label: "삭제할 수량", value: `${formatNumber(log.quantity)}장`, tone: "red" },
      ],
      confirmText: "확인하고 삭제",
      cancelText: "취소",
      danger: true,
    });

    if (!ok) return;

    const key = makeWorkKey(log.designId, log.color);
    const prevTotal = getSavedWorkMap().get(key) || 0;
    state.dailyWorkLogs = state.dailyWorkLogs.filter((l) => l.id !== logId);
    recordWorkHistory(
      log.designId,
      log.color,
      prevTotal,
      Math.max(0, prevTotal - Number(log.quantity || 0)),
      `${log.date} 저장 작업 삭제`
    );
    saveState();
    renderAll();
    showToast(`${log.date} ${log.color} ${formatNumber(log.quantity)}장 작업 내역을 삭제했습니다.`);
  }

  function recordWorkHistory(designId, color, prevQty, nextQty, note) {
    if (prevQty === nextQty) return;
    const design = getDesign(designId);
    const op = getActiveAuthor();
    state.workHistory.unshift({
      id: generateId("hist"),
      date: getTodayLocal(),
      time: getNowTimeShort(),
      author: op,
      designName: design ? design.name : "알 수 없는 디자인",
      color,
      prevQty,
      nextQty,
      delta: nextQty - prevQty,
      note: note || "작업 지시 변경",
    });
    if (state.workHistory.length > 300) state.workHistory.length = 300;
    window.LumieBridge?.logActivity(
      "factory",
      "공장 작업 지시",
      `${design ? design.name : "디자인"} · ${color} (${prevQty}→${nextQty}장) · ${note || ""}`,
      null,
      op
    );
  }

  // =========================================================================
  // ★ 매일매일 공장 발주서 정식 A4 프린트 기능
  // =========================================================================
  function openPrintModal(presetDate = null) {
    const calc = computeAllAllocations();
    const defaultDate =
      presetDate ||
      ui.expandedDailyDate ||
      (calc.dailySummaries[0] ? calc.dailySummaries[0].date : getTodayLocal());

    const dateInp = $("printDateSelect");
    const quickSel = $("printSavedDateQuick");
    if (dateInp) dateInp.value = defaultDate;

    if (quickSel) {
      quickSel.innerHTML = [
        `<option value="">저장된 날짜 빠른 선택 (${calc.dailySummaries.length}일)</option>`,
        ...calc.dailySummaries.map(
          (ds) =>
            `<option value="${escapeHtml(ds.date)}" ${ds.date === defaultDate ? "selected" : ""}>${escapeHtml(
              ds.date
            )} (${formatKoreanDateShort(ds.date)}) · 총 ${formatNumber(ds.totalQty)}장</option>`
        ),
      ].join("");
    }

    updatePrintDatePreview(defaultDate);
    openModal("printModal");
  }

  function updatePrintDatePreview(dateStr) {
    const box = $("printDatePreview");
    if (!box) return;
    const logs = state.dailyWorkLogs.filter((l) => l.date === dateStr);
    if (logs.length === 0) {
      box.innerHTML = `<div style="color:var(--text-muted);text-align:center;padding:12px;">
        <strong>${escapeHtml(dateStr)}</strong>에 저장된 공장 작업 지시 내역이 없습니다.<br/>
        다른 날짜를 선택하거나, 작업을 저장한 뒤 인쇄해 주세요.
      </div>`;
      return;
    }

    const totalQty = logs.reduce((s, l) => s + Number(l.quantity || 0), 0);
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-weight:800;">
        <span>📅 ${escapeHtml(dateStr)} 발주 내역 (${logs.length}건)</span>
        <span style="color:var(--red);">총 ${formatNumber(totalQty)}장</span>
      </div>
      ${logs
        .map((l) => {
          const d = getDesign(l.designId);
          return `<div style="display:flex;justify-content:space-between;padding:4px 0;border-top:1px dashed var(--border);">
            <span>${escapeHtml(d ? d.name : "디자인")} · <strong>${escapeHtml(l.color)}</strong>${
              l.memo ? ` <span style="color:var(--text-muted);">(${escapeHtml(l.memo)})</span>` : ""
            }</span>
            <strong class="tabular-nums">${formatNumber(l.quantity)}장</strong>
          </div>`;
        })
        .join("")}
    `;
  }

  function buildDailyPrintSheetHtml(dateStr) {
    const logs = state.dailyWorkLogs.filter((l) => l.date === dateStr);
    // 디자인 + 색상별로 합산하여 공장이 보기 가장 편하게 정리
    const mergedMap = new Map();
    logs.forEach((l) => {
      const k = `${l.designId}::${l.color}`;
      const d = getDesign(l.designId);
      const prev = mergedMap.get(k) || {
        designId: l.designId,
        designName: d ? d.name : "삭제된 디자인",
        designCode: d ? d.code || "" : "",
        color: l.color,
        quantity: 0,
        memos: [],
        authors: new Set(),
      };
      prev.quantity += Number(l.quantity || 0);
      if (l.memo) prev.memos.push(l.memo);
      if (l.author) prev.authors.add(l.author);
      mergedMap.set(k, prev);
    });

    const rows = Array.from(mergedMap.values());
    const totalQty = rows.reduce((s, r) => s + r.quantity, 0);
    const designCount = new Set(rows.map((r) => r.designName)).size;
    const uniqueDesignIds = Array.from(new Set(rows.map((r) => r.designId).filter(Boolean)));
    const uniqueDesigns = uniqueDesignIds.map((id) => getDesign(id)).filter(Boolean);

    return `
      <div class="ps-header">
        <div>
          <div class="ps-title">LUMIE 일별 공장 작업 지시서</div>
          <div class="ps-sub">매일 공장 발주·재단·봉제 작업 전달용 정식 양식</div>
        </div>
        <div class="ps-meta">
          <div><strong>발주 날짜:</strong> ${escapeHtml(dateStr)} (${formatKoreanDateShort(dateStr)})</div>
          <div><strong>담당 작업자:</strong> ${escapeHtml(getActiveAuthor())}</div>
          <div><strong>출력 일시:</strong> ${getTodayLocal()} ${getNowTimeShort()}</div>
        </div>
      </div>

      <div class="ps-summary-box">
        <div class="ps-summary-item">
          <div class="ps-summary-label">발주 디자인 수</div>
          <div class="ps-summary-val">${designCount} 종</div>
        </div>
        <div class="ps-summary-item">
          <div class="ps-summary-label">발주 색상(품목) 건수</div>
          <div class="ps-summary-val">${rows.length} 건</div>
        </div>
        <div class="ps-summary-item">
          <div class="ps-summary-label">금일 총 작업 지시 수량</div>
          <div class="ps-summary-val ps-check-red">${formatNumber(totalQty)} 장</div>
        </div>
      </div>

      <div class="ps-section-title">공장 작업 지시 상세 내역</div>
      <table class="ps-table">
        <thead>
          <tr>
            <th class="ctr" style="width:45px;">No</th>
            <th style="width:95px;">품번</th>
            <th>디자인명</th>
            <th style="width:110px;">색상</th>
            <th class="num" style="width:95px;">작업 수량</th>
            <th>비고 / 특이사항</th>
            <th class="ctr" style="width:65px;">확인</th>
          </tr>
        </thead>
        <tbody>
          ${
            rows.length === 0
              ? `<tr><td colspan="7" class="ctr" style="padding:24px;">해당 날짜에 저장된 작업 지시 내역이 없습니다.</td></tr>`
              : rows
                  .map((r, i) => {
                    const dObj = getDesign(r.designId);
                    const rowMainPhoto = dObj ? getDesignMainPhoto(dObj) : null;
                    return `
                <tr>
                  <td class="ctr">${i + 1}</td>
                  <td>${escapeHtml(r.designCode || "-")}</td>
                  <td>
                    <div class="ps-row-design-cell">
                      ${rowMainPhoto ? `<img class="ps-row-thumb" src="${rowMainPhoto.dataUrl}" alt="${escapeHtml(r.designName)}" />` : ""}
                      <strong>${escapeHtml(r.designName)}</strong>
                    </div>
                  </td>
                  <td><strong>${escapeHtml(r.color)}</strong></td>
                  <td class="num"><strong>${formatNumber(r.quantity)}장</strong></td>
                  <td>${escapeHtml(r.memos.join(", ") || "-")}</td>
                  <td class="ctr">☐</td>
                </tr>
              `;
                  })
                  .join("")
          }
        </tbody>
        <tfoot>
          <tr>
            <td colspan="4" class="ctr">합 계</td>
            <td class="num">${formatNumber(totalQty)}장</td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>

      ${buildPrintLabelSectionHtml(uniqueDesigns)}

      <div class="ps-sign-row">
        <div>발주처: <strong>LUMIE</strong> (신인수 · 김문철)</div>
        <div>공장 접수 확인: _____________________ (서명)</div>
      </div>
    `;
  }

  function buildDesignPrintSheetHtml(designId) {
    const design = getDesign(designId);
    if (!design) return "";
    const calc = computeAllAllocations();
    const colorSummaries = getDesignColorSummaries(design.id, calc);
    const totalOrdered = colorSummaries.reduce((s, c) => s + c.totalOrdered, 0);
    const totalWork = colorSummaries.reduce((s, c) => s + c.workQty, 0);
    const totalRemain = totalOrdered - totalWork;

    const orders = state.orders
      .filter((o) => o.designId === design.id)
      .sort((a, b) => String(a.orderDate || "").localeCompare(String(b.orderDate || "")) || (a.createdAt || 0) - (b.createdAt || 0));

    return `
      <div class="ps-header">
        <div>
          <div class="ps-title">LUMIE 디자인별 공장 발주 현황표</div>
          <div class="ps-sub">${escapeHtml(design.name)}${design.code ? ` (${escapeHtml(design.code)})` : ""}</div>
        </div>
        <div class="ps-meta">
          <div><strong>출력 일자:</strong> ${getTodayLocal()} ${getNowTimeShort()}</div>
          <div><strong>담당 작업자:</strong> ${escapeHtml(getActiveAuthor())}</div>
        </div>
      </div>

      <div class="ps-summary-box">
        <div class="ps-summary-item">
          <div class="ps-summary-label">총 주문 수량</div>
          <div class="ps-summary-val">${formatNumber(totalOrdered)} 장</div>
        </div>
        <div class="ps-summary-item">
          <div class="ps-summary-label">누적 공장 작업 지시</div>
          <div class="ps-summary-val">${formatNumber(totalWork)} 장</div>
        </div>
        <div class="ps-summary-item">
          <div class="ps-summary-label">남은 미작업 수량</div>
          <div class="ps-summary-val ps-check-red">${formatNumber(totalRemain)} 장</div>
        </div>
      </div>

      ${buildPrintLabelSectionHtml([design])}

      <div class="ps-section-title">1. 색상별 총수량 및 작업 지시 요약</div>
      <table class="ps-table">
        <thead>
          <tr>
            <th>색상</th>
            <th class="num">총 주문 수량</th>
            <th class="num">작업 지시 수량</th>
            <th class="num">남은 수량</th>
            <th class="ctr">진행률</th>
          </tr>
        </thead>
        <tbody>
          ${colorSummaries
            .map(
              (cs) => `
            <tr>
              <td><strong>${escapeHtml(cs.color)}</strong></td>
              <td class="num">${formatNumber(cs.totalOrdered)}장</td>
              <td class="num"><strong>${formatNumber(cs.workQty)}장</strong></td>
              <td class="num ${cs.remaining > 0 ? "ps-check-red" : ""}">${
                cs.remaining < 0 ? `여유 +${formatNumber(Math.abs(cs.remaining))}장` : `${formatNumber(cs.remaining)}장`
              }</td>
              <td class="ctr">${cs.progressPct}%</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
        <tfoot>
          <tr>
            <td>전체 합계</td>
            <td class="num">${formatNumber(totalOrdered)}장</td>
            <td class="num">${formatNumber(totalWork)}장</td>
            <td class="num">${formatNumber(totalRemain)}장</td>
            <td class="ctr">${totalOrdered > 0 ? Math.min(100, Math.round((totalWork / totalOrdered) * 100)) : 0}%</td>
          </tr>
        </tfoot>
      </table>

      <div class="ps-section-title">2. 매장별 발주 내역 (선착순 배정)</div>
      <table class="ps-table">
        <thead>
          <tr>
            <th class="ctr" style="width:45px;">순서</th>
            <th>발주 매장</th>
            <th style="width:95px;">주문날짜</th>
            <th style="width:95px;">색상</th>
            <th class="num" style="width:80px;">주문수량</th>
            <th class="ctr" style="width:120px;">작업 여부</th>
          </tr>
        </thead>
        <tbody>
          ${orders
            .map((o, i) => {
              const alloc = calc.allocationByOrderId.get(o.id) || { allocated: 0, status: "pending" };
              const statusText =
                alloc.status === "done"
                  ? `<span class="ps-check-red">✓ 작업완료</span>`
                  : alloc.status === "partial"
                  ? `<span class="ps-check-red">◐ 부분(${alloc.allocated}/${o.quantity})</span>`
                  : "미작업";
              return `
                <tr>
                  <td class="ctr">#${i + 1}</td>
                  <td>${escapeHtml(getStoreName(o.storeId))}</td>
                  <td>${escapeHtml(o.orderDate)}</td>
                  <td>${escapeHtml(o.color)}</td>
                  <td class="num">${formatNumber(o.quantity)}장</td>
                  <td class="ctr">${statusText}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;
  }

  function openPrintPreviewWithHtml(sheetHtml, titleText, subText) {
    const sheet = $("printSheet");
    const paper = $("printPreviewPaper");
    const titleEl = $("printPreviewTitle");
    const subEl = $("printPreviewSub");
    if (sheet) sheet.innerHTML = sheetHtml;
    if (paper) paper.innerHTML = sheetHtml;
    if (titleEl) titleEl.textContent = titleText || "👁️ 공장 작업지시서 미리보기";
    if (subEl) subEl.textContent = subText || "메인 사진과 부착 라벨·패치 사진을 확인한 뒤 바로 프린트할 수 있습니다.";
    closeModal("printModal");
    openModal("printPreviewModal");
  }

  function previewDailyOrderSheet(dateStr) {
    const logs = state.dailyWorkLogs.filter((l) => l.date === dateStr);
    if (logs.length === 0) {
      showToast(`${dateStr}에 저장된 공장 작업 내역이 없습니다.`);
      return;
    }
    const html = buildDailyPrintSheetHtml(dateStr);
    openPrintPreviewWithHtml(
      html,
      `👁️ 일별 공장 작업 지시서 미리보기 (${dateStr})`,
      "디자인 메인 사진과 부착 라벨·패치 사진을 확인한 뒤 [이대로 프린트]를 눌러 주세요."
    );
  }

  function previewCurrentDesignSheet() {
    const designId = ui.selectedDesignId || state.designs[0]?.id;
    const design = designId ? getDesign(designId) : null;
    if (!design) {
      showToast("미리보기할 디자인이 없습니다.");
      return;
    }
    const html = buildDesignPrintSheetHtml(design.id);
    openPrintPreviewWithHtml(
      html,
      `👁️ 디자인 공장 발주서 미리보기 (${design.name})`,
      "디자인 메인 사진·부착 라벨·색상별/매장별 발주 내역을 확인한 뒤 바로 인쇄할 수 있습니다."
    );
  }

  function executeCurrentPreviewPrint() {
    closeModal("printPreviewModal");
    setTimeout(() => window.print(), 90);
  }

  function printDailyOrderSheet(dateStr) {
    const logs = state.dailyWorkLogs.filter((l) => l.date === dateStr);
    if (logs.length === 0) {
      showToast(`${dateStr}에 저장된 공장 작업 내역이 없습니다.`);
      return;
    }
    const sheet = $("printSheet");
    if (!sheet) return;
    sheet.innerHTML = buildDailyPrintSheetHtml(dateStr);
    closeModal("printModal");
    setTimeout(() => window.print(), 80);
  }

  function printCurrentDesignSheet() {
    const designId = ui.selectedDesignId || state.designs[0]?.id;
    if (!designId) {
      showToast("인쇄할 디자인이 없습니다.");
      return;
    }
    const sheet = $("printSheet");
    if (!sheet) return;
    sheet.innerHTML = buildDesignPrintSheetHtml(designId);
    closeModal("printModal");
    setTimeout(() => window.print(), 80);
  }

  function copyDailyOrderText(dateStr) {
    const logs = state.dailyWorkLogs.filter((l) => l.date === dateStr);
    if (logs.length === 0) {
      showToast(`${dateStr}에 복사할 공장 작업 내역이 없습니다.`);
      return;
    }
    const lines = [
      `[LUMIE 일별 공장 작업 지시서]`,
      `발주일: ${dateStr} (${formatKoreanDateShort(dateStr)}) / 담당: ${getActiveAuthor()}`,
      `────────────────────────`,
    ];
    let sum = 0;
    logs.forEach((l) => {
      const d = getDesign(l.designId);
      sum += Number(l.quantity || 0);
      lines.push(`• ${d ? d.name : "디자인"} / ${l.color} : ${formatNumber(l.quantity)}장${l.memo ? ` (${l.memo})` : ""}`);
    });
    lines.push(`────────────────────────`);
    lines.push(`총 작업 지시 합계: ${formatNumber(sum)}장 (${logs.length}건)`);
    copyTextToClipboard(lines.join("\n"), `${dateStr} 공장 발주서가 복사되었습니다!`);
  }

  function copyFactoryOrderSheet() {
    const design = getDesign(ui.selectedDesignId);
    if (!design) return;
    const calc = computeAllAllocations();
    const colorSummaries = getDesignColorSummaries(design.id, calc);
    if (colorSummaries.length === 0) {
      showToast("복사할 주문 내역이 없습니다.");
      return;
    }

    const lines = [
      `[LUMIE 공장 작업 지시서]`,
      `날짜: ${ui.workEntryDate || getTodayLocal()} / 담당: ${getActiveAuthor()}`,
      `디자인: ${design.name}${design.code ? ` (${design.code})` : ""}`,
      `────────────────────────`,
    ];

    let sumOrder = 0;
    let sumWork = 0;
    colorSummaries.forEach((cs) => {
      sumOrder += cs.totalOrdered;
      sumWork += cs.workQty;
      const remainLabel =
        cs.remaining > 0 ? `잔여 ${cs.remaining}장` : cs.remaining === 0 ? `완료` : `여유 +${Math.abs(cs.remaining)}장`;
      lines.push(`• ${cs.color}: 작업지시 ${cs.workQty}장 (총주문 ${cs.totalOrdered}장 / ${remainLabel})`);
    });
    lines.push(`────────────────────────`);
    lines.push(`합계: 총주문 ${sumOrder}장 / 작업지시 ${sumWork}장 / 남은수량 ${sumOrder - sumWork}장`);

    copyTextToClipboard(lines.join("\n"), "공장 작업 지시서가 클립보드에 복사되었습니다!");
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast(successMsg);
  }

  // =========================================================================
  // 모달 열기 / 닫기 & CRUD
  // =========================================================================
  function openModal(id) {
    const el = $(id);
    if (el) el.classList.add("open");
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.remove("open");
  }

  function openStoreModal(storeId = null) {
    const store = storeId ? state.stores.find((s) => s.id === storeId) : null;
    $("editStoreId").value = store ? store.id : "";
    $("storeNameInput").value = store ? store.name : "";
    $("storeMemoInput").value = store ? store.memo || "" : "";
    $("storeModalTitle").textContent = store ? "매장 정보 수정" : "새 매장 추가";
    $("storeFormSubmitBtn").textContent = store ? "수정 저장" : "매장 추가";
    openModal("storeModal");
    setTimeout(() => $("storeNameInput")?.focus(), 40);
  }

  function openDesignModal() {
    $("designNameInput").value = "";
    $("designCodeInput").value = "";
    $("designColorsInput").value = "블랙, 화이트";
    openModal("designModal");
    setTimeout(() => $("designNameInput")?.focus(), 40);
  }

  function refreshOrderColorDatalist(designId) {
    const dl = $("orderColorDatalist");
    if (!dl) return;
    const design = getDesign(designId);
    const colors = new Set(design && Array.isArray(design.defaultColors) ? design.defaultColors : []);
    state.orders.filter((o) => o.designId === designId).forEach((o) => colors.add(o.color));
    ["블랙", "화이트", "아이보리", "네이비", "차콜", "그레이", "베이지", "카키"].forEach((c) => colors.add(c));
    dl.innerHTML = Array.from(colors)
      .map((c) => `<option value="${escapeHtml(c)}"></option>`)
      .join("");
  }

  async function openOrderModal({ orderId = null, presetStoreId = null, presetDesignId = null } = {}) {
    if (state.stores.length === 0) {
      showToast("먼저 매장을 1개 이상 추가해 주세요.");
      openStoreModal();
      return;
    }
    if (state.designs.length === 0) {
      showToast("먼저 디자인을 1개 이상 추가해 주세요.");
      openDesignModal();
      return;
    }

    const order = orderId ? state.orders.find((o) => o.id === orderId) : null;

    // 저장된 주문을 수정하려 할 때도 다시 한번 확인!
    if (order) {
      const d = getDesign(order.designId);
      const ok = await showConfirmModal({
        title: "저장된 매장 주문을 수정할까요?",
        message: "주문 수량이나 날짜를 수정하면 선착순 빨간 체크 순서와 총수량이 다시 계산됩니다.",
        rows: [
          { label: "매장", value: getStoreName(order.storeId) },
          { label: "디자인", value: d ? d.name : "-" },
          { label: "주문날짜 / 색상", value: `${order.orderDate} / ${order.color}` },
          { label: "현재 주문 수량", value: `${formatNumber(order.quantity)}장`, tone: "blue" },
        ],
        confirmText: "네, 수정하기",
        cancelText: "취소",
      });
      if (!ok) return;
    }

    $("orderStoreSelect").innerHTML = state.stores
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join("");
    $("orderDesignSelect").innerHTML = state.designs
      .map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`)
      .join("");

    $("editOrderId").value = order ? order.id : "";
    $("orderModalTitle").textContent = order ? "매장 발주 주문 수정" : "매장 발주 주문 추가";
    $("orderFormSubmitBtn").textContent = order ? "수정 내용 확인 후 저장" : "주문 확인 후 저장";

    const chosenStoreId =
      (order && order.storeId) ||
      presetStoreId ||
      (ui.view === "store" && ui.selectedStoreId) ||
      state.stores[0].id;
    const chosenDesignId =
      (order && order.designId) ||
      presetDesignId ||
      ui.selectedDesignId ||
      state.designs[0].id;

    $("orderStoreSelect").value = chosenStoreId;
    $("orderDesignSelect").value = chosenDesignId;
    $("orderDateInput").value = order ? order.orderDate : getTodayLocal();
    refreshOrderColorDatalist(chosenDesignId);

    const design = getDesign(chosenDesignId);
    $("orderColorInput").value = order ? order.color : design?.defaultColors?.[0] || "블랙";
    $("orderQtyInput").value = order ? order.quantity : 30;
    $("orderMemoInput").value = order ? order.memo || "" : "";

    openModal("orderModal");
    setTimeout(() => $("orderQtyInput")?.focus(), 40);
  }

  function openHistoryModal() {
    const box = $("historyListContainer");
    if (!box) return;
    if (state.workHistory.length === 0) {
      box.innerHTML = `<div class="empty-state" style="padding:28px;">아직 기록된 공장 작업 지시 이력이 없습니다.</div>`;
    } else {
      box.innerHTML = state.workHistory
        .map((h) => {
          const sign = h.delta > 0 ? `+${formatNumber(h.delta)}` : formatNumber(h.delta);
          const deltaColor = h.delta > 0 ? "var(--red)" : "var(--blue)";
          return `
            <div class="history-item">
              <div>
                <div><strong>${escapeHtml(h.designName)}</strong> · <span style="font-weight:700;">${escapeHtml(h.color)}</span></div>
                <div class="history-meta">${escapeHtml(h.date)} ${escapeHtml(h.time)} · 작업자: ${escapeHtml(h.author)} · ${escapeHtml(h.note || "")}</div>
              </div>
              <div class="tabular-nums" style="text-align:right;white-space:nowrap;">
                <div style="font-weight:800;color:${deltaColor};">${sign}장</div>
                <div class="history-meta">${formatNumber(h.prevQty)} → <strong>${formatNumber(h.nextQty)}장</strong></div>
              </div>
            </div>
          `;
        })
        .join("");
    }
    openModal("historyModal");
  }

  // =========================================================================
  // 백업 / 복원 / 엑셀(CSV) 내보내기
  // =========================================================================
  function exportBackupJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lumie_공장발주_백업_${getTodayLocal()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("JSON 백업 파일을 저장했습니다.");
  }

  function importBackupJson(file) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !Array.isArray(parsed.stores) || !Array.isArray(parsed.designs) || !Array.isArray(parsed.orders)) {
          showToast("올바른 공장 발주 대시보드 백업 파일이 아닙니다.");
          return;
        }
        const ok = await showConfirmModal({
          title: "백업 데이터로 복원할까요?",
          message: "현재 저장된 데이터 전체가 불러온 백업 파일 내용으로 교체됩니다.",
          rows: [
            { label: "매장 수", value: `${parsed.stores.length}개` },
            { label: "디자인 수", value: `${parsed.designs.length}종` },
            { label: "주문 건수", value: `${parsed.orders.length}건` },
            { label: "일별 작업 기록", value: `${(parsed.dailyWorkLogs || []).length}건` },
          ],
          confirmText: "확인하고 복원",
          danger: true,
        });
        if (!ok) return;

        state = {
          version: 2,
          activeAuthor: AUTHORS.includes(parsed.activeAuthor) ? parsed.activeAuthor : AUTHORS[0],
          stores: parsed.stores,
          designs: parsed.designs,
          orders: parsed.orders,
          dailyWorkLogs: Array.isArray(parsed.dailyWorkLogs) ? parsed.dailyWorkLogs : [],
          workHistory: Array.isArray(parsed.workHistory) ? parsed.workHistory : [],
        };
        ui.selectedDesignId = state.designs[0]?.id || null;
        ui.view = "design";
        ui.draftWorkMap = {};
        saveState();
        renderAll();
        showToast("백업 데이터를 복원했습니다.");
      } catch (e) {
        showToast("파일을 읽는 중 오류가 발생했습니다.");
      }
    };
    reader.readAsText(file);
  }

  function exportCsv() {
    const calc = computeAllAllocations();
    const header = ["디자인", "발주매장", "주문날짜", "주문색상", "주문수량", "배정수량", "미작업잔량", "작업상태", "비고"];
    const rows = state.orders.map((o) => {
      const d = getDesign(o.designId);
      const alloc = calc.allocationByOrderId.get(o.id) || { allocated: 0, unworked: o.quantity, status: "pending" };
      const statusKo = alloc.status === "done" ? "작업완료" : alloc.status === "partial" ? "부분작업" : "미작업";
      return [
        d ? d.name : "",
        getStoreName(o.storeId),
        o.orderDate,
        o.color,
        o.quantity,
        alloc.allocated,
        alloc.unworked,
        statusKo,
        o.memo || "",
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lumie_공장발주_현황_${getTodayLocal()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("엑셀(CSV) 파일을 내보냈습니다.");
  }

  // =========================================================================
  // 테마 & 모바일 사이드바
  // =========================================================================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    applyTheme(saved === "dark");
  }

  function applyTheme(isDark) {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    const icon = $("themeIcon");
    if (icon) icon.textContent = isDark ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  }

  function setMobileSidebar(open) {
    $("sidebar")?.classList.toggle("open", open);
    $("sidebarOverlay")?.classList.toggle("open", open);
  }

  // =========================================================================
  // 전역 이벤트 바인딩
  // =========================================================================
  function bindEvents() {
    // 공통 재확인 모달 버튼
    $("confirmOkBtn")?.addEventListener("click", () => finishConfirm(true));
    $("confirmCancelBtn")?.addEventListener("click", () => finishConfirm(false));
    $("confirmCloseBtn")?.addEventListener("click", () => finishConfirm(false));

    // 테마 토글
    $("themeToggleBtn")?.addEventListener("click", () => {
      const curDark = document.documentElement.getAttribute("data-theme") === "dark";
      applyTheme(!curDark);
    });

    // 모바일 사이드바
    $("openSidebarBtn")?.addEventListener("click", () => setMobileSidebar(true));
    $("closeSidebarBtn")?.addEventListener("click", () => setMobileSidebar(false));
    $("sidebarOverlay")?.addEventListener("click", () => setMobileSidebar(false));

    // 작업자 선택
    $("authorSwitcher")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-author]");
      if (!btn) return;
      const author = btn.dataset.author;
      if (!AUTHORS.includes(author)) return;
      state.activeAuthor = author;
      saveState();
      renderAll();
      showToast(`작업자가 '${author}'(으)로 전환되었습니다.`);
    });

    // 사이드바 검색/필터/정렬
    $("storeSearch")?.addEventListener("input", (e) => {
      ui.storeSearch = e.target.value;
      const clearBtn = $("clearSearchBtn");
      if (clearBtn) clearBtn.hidden = !ui.storeSearch;
      renderSidebar(computeAllAllocations());
    });

    $("clearSearchBtn")?.addEventListener("click", () => {
      ui.storeSearch = "";
      if ($("storeSearch")) $("storeSearch").value = "";
      $("clearSearchBtn").hidden = true;
      renderSidebar(computeAllAllocations());
    });

    $("onlyPendingToggle")?.addEventListener("change", (e) => {
      ui.onlyPendingStores = e.target.checked;
      renderSidebar(computeAllAllocations());
    });

    $("sortModeSelect")?.addEventListener("change", (e) => {
      ui.storeSort = e.target.value;
      renderSidebar(computeAllAllocations());
    });

    // 상단 디자인 검색
    $("designSearchInput")?.addEventListener("input", (e) => {
      ui.designSearch = e.target.value;
      renderTopDesignBar(computeAllAllocations());
    });

    // 주문 모달 디자인 변경 시 추천 색상 목록 갱신
    $("orderDesignSelect")?.addEventListener("change", (e) => {
      refreshOrderColorDatalist(e.target.value);
    });

    // 프린트 모달 날짜 변경 / 빠른 선택 / 실행
    $("printDateSelect")?.addEventListener("change", (e) => {
      updatePrintDatePreview(e.target.value);
    });

    $("printSavedDateQuick")?.addEventListener("change", (e) => {
      if (!e.target.value) return;
      if ($("printDateSelect")) $("printDateSelect").value = e.target.value;
      updatePrintDatePreview(e.target.value);
    });

    $("previewDailyPrintBtn")?.addEventListener("click", () => {
      const dt = $("printDateSelect")?.value || getTodayLocal();
      previewDailyOrderSheet(dt);
    });

    $("executeDailyPrintBtn")?.addEventListener("click", () => {
      const dt = $("printDateSelect")?.value || getTodayLocal();
      printDailyOrderSheet(dt);
    });

    $("copyDailyPrintTextBtn")?.addEventListener("click", () => {
      const dt = $("printDateSelect")?.value || getTodayLocal();
      copyDailyOrderText(dt);
    });

    $("previewDesignPrintBtn")?.addEventListener("click", () => {
      previewCurrentDesignSheet();
    });

    $("executeDesignPrintBtn")?.addEventListener("click", () => {
      printCurrentDesignSheet();
    });

    $("executePreviewPrintBtn")?.addEventListener("click", executeCurrentPreviewPrint);
    $("executePreviewPrintBtnBottom")?.addEventListener("click", executeCurrentPreviewPrint);

    // 백업 파일 선택
    $("importFile")?.addEventListener("change", (e) => {
      if (isFactoryViewerMode()) return;
      const file = e.target.files?.[0];
      if (file) importBackupJson(file);
      e.target.value = "";
    });

    // 이력 비우기
    $("clearHistoryBtn")?.addEventListener("click", async () => {
      if (isFactoryViewerMode()) return;
      const ok = await showConfirmModal({
        title: "작업 지시 변경 이력을 비울까요?",
        message: "이력 목록만 비워지며, 저장된 일별 작업 수량과 주문 내역은 그대로 유지됩니다.",
        confirmText: "이력 비우기",
        danger: true,
      });
      if (!ok) return;
      state.workHistory = [];
      saveState();
      openHistoryModal();
      renderTopDesignBar(computeAllAllocations());
      showToast("작업 지시 이력을 비웠습니다.");
    });

    // 폼 제출: 매장 추가/수정
    $("storeForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isFactoryViewerMode()) return;
      const id = $("editStoreId").value.trim();
      const name = $("storeNameInput").value.trim();
      const memo = $("storeMemoInput").value.trim();
      if (!name) return;

      if (id) {
        const target = state.stores.find((s) => s.id === id);
        if (target) {
          const ok = await showConfirmModal({
            title: "매장 정보를 수정할까요?",
            rows: [
              { label: "기존 매장명", value: target.name },
              { label: "변경 매장명", value: name, tone: "blue" },
            ],
            confirmText: "확인하고 수정",
          });
          if (!ok) return;
          target.name = name;
          target.memo = memo;
          showToast(`'${name}' 매장 정보를 수정했습니다.`);
        }
      } else {
        state.stores.push({ id: generateId("store"), name, memo });
        showToast(`'${name}' 매장을 추가했습니다.`);
      }
      saveState();
      closeModal("storeModal");
      renderAll();
    });

    // 폼 제출: 디자인 추가
    $("designForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (isFactoryViewerMode()) return;
      const name = $("designNameInput").value.trim();
      const code = $("designCodeInput").value.trim();
      const colorsRaw = $("designColorsInput").value.trim();
      if (!name) return;

      const defaultColors = colorsRaw
        ? colorsRaw
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        : ["블랙", "화이트"];

      const newDesign = { id: generateId("design"), name, code, defaultColors };
      state.designs.push(newDesign);
      ui.view = "design";
      ui.selectedDesignId = newDesign.id;
      ui.filterColor = "ALL";
      ui.filterStatus = "ALL";
      saveState();
      closeModal("designModal");
      renderAll();
      showToast(`'${name}' 디자인을 등록했습니다.`);
    });

    // 폼 제출: 주문 등록/수정 (재확인 모달 적용!)
    $("orderForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isFactoryViewerMode()) return;
      const editId = $("editOrderId").value.trim();
      const storeId = $("orderStoreSelect").value;
      const designId = $("orderDesignSelect").value;
      const orderDate = $("orderDateInput").value || getTodayLocal();
      const color = $("orderColorInput").value.trim();
      const quantity = Math.max(1, Math.floor(Number($("orderQtyInput").value || 0)));
      const memo = $("orderMemoInput").value.trim();

      if (!storeId || !designId || !color || quantity <= 0) {
        showToast("매장, 디자인, 색상, 수량을 모두 입력해 주세요.");
        return;
      }

      const d = getDesign(designId);
      const ok = await showConfirmModal({
        title: editId ? "수정한 주문 내용을 저장할까요?" : "새 매장 발주 주문을 저장할까요?",
        message: "입력하신 내용을 한 번 더 확인해 주세요.",
        rows: [
          { label: "발주 매장", value: getStoreName(storeId) },
          { label: "디자인", value: d ? d.name : "-" },
          { label: "주문 날짜", value: orderDate },
          { label: "주문 색상", value: color },
          { label: "주문 수량", value: `${formatNumber(quantity)}장`, tone: "blue" },
          ...(memo ? [{ label: "비고", value: memo }] : []),
        ],
        confirmText: editId ? "확인하고 수정 저장" : "확인하고 주문 저장",
      });
      if (!ok) return;

      if (editId) {
        const target = state.orders.find((o) => o.id === editId);
        if (target) {
          target.storeId = storeId;
          target.designId = designId;
          target.orderDate = orderDate;
          target.color = color;
          target.quantity = quantity;
          target.memo = memo;
          showToast("주문 내역을 수정했습니다.");
        }
      } else {
        state.orders.push({
          id: generateId("ord"),
          storeId,
          designId,
          orderDate,
          color,
          quantity,
          memo,
          author: getActiveAuthor(),
          createdAt: Date.now(),
        });
        showToast(`${getStoreName(storeId)} · ${color} ${formatNumber(quantity)}장 주문이 추가되었습니다.`);
      }

      saveState();
      closeModal("orderModal");
      renderAll();
    });

    // ★ 폼 제출: 저장된 일별 공장 작업 수정 저장 (2차 재확인 모달!)
    $("editDailyWorkForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isFactoryViewerMode()) return;
      const id = $("editDailyWorkId").value.trim();
      const nextDate = $("editDailyWorkDate").value || getTodayLocal();
      const nextQty = Math.max(1, Math.floor(Number($("editDailyWorkQty").value || 0)));
      const nextMemo = $("editDailyWorkMemo").value.trim();

      const log = state.dailyWorkLogs.find((l) => l.id === id);
      if (!log) return;

      const design = getDesign(log.designId);
      const ok = await showConfirmModal({
        title: "수정된 공장 작업 수량을 최종 저장할까요?",
        message: "변경 전·후 수량을 다시 한번 확인해 주세요.",
        rows: [
          { label: "디자인 / 색상", value: `${design ? design.name : "-"} · ${log.color}` },
          { label: "작업 날짜", value: log.date === nextDate ? nextDate : `${log.date} → ${nextDate}` },
          { label: "기존 작업 수량", value: `${formatNumber(log.quantity)}장` },
          { label: "변경 작업 수량", value: `${formatNumber(nextQty)}장`, tone: "red" },
          { label: "비고", value: nextMemo || "-" },
        ],
        confirmText: "확인하고 수정 저장",
      });
      if (!ok) return;

      const key = makeWorkKey(log.designId, log.color);
      const prevTotal = getSavedWorkMap().get(key) || 0;
      const diff = nextQty - Number(log.quantity || 0);

      log.date = nextDate;
      log.quantity = nextQty;
      log.memo = nextMemo;
      log.author = getActiveAuthor();
      log.updatedAt = Date.now();

      recordWorkHistory(
        log.designId,
        log.color,
        prevTotal,
        prevTotal + diff,
        `${nextDate} 저장 작업 수정${nextMemo ? ` (${nextMemo})` : ""}`
      );

      ui.expandedDailyDate = nextDate;
      saveState();
      closeModal("editDailyWorkModal");
      renderAll();
      showToast(`${nextDate} ${log.color} 작업 수량이 ${formatNumber(nextQty)}장으로 수정되었습니다.`);
    });

    // =========================================================================
    // ★ 실시간 금일 작업 수량 입력 (포커스 유지 + 자동 마이너스 + 선착순 빨간 체크 미리보기)
    // =========================================================================
    document.addEventListener("input", (e) => {
      if (isFactoryViewerMode()) return;
      const inp = e.target.closest("[data-draft-design]");
      if (!inp) return;
      const designId = inp.dataset.draftDesign;
      const color = inp.dataset.draftColor;
      const key = makeWorkKey(designId, color);
      const val = inp.value === "" ? 0 : Math.max(0, Math.floor(Number(inp.value) || 0));
      if (val > 0) {
        ui.draftWorkMap[key] = val;
      } else {
        delete ui.draftWorkMap[key];
      }
      liveUpdateAfterDraftChange(designId, color);
    });

    // ESC 키로 모달 닫기
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if ($("confirmModal")?.classList.contains("open")) {
          finishConfirm(false);
          return;
        }
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
      }
    });

    // =========================================================================
    // 전역 클릭 위임
    // =========================================================================
    document.addEventListener("click", async (e) => {
      // ★ 공장 열람전용 모드에서는 오직 상단 디자인 선택, 라벨 사진 확대 보기, 모달 닫기만 허용 (모든 수정/삭제/매장조회 차단)
      if (isFactoryViewerMode()) {
        const zoomBtnV = e.target.closest("[data-zoom-label-src]");
        if (zoomBtnV) {
          openFactoryLightbox(
            zoomBtnV.dataset.zoomLabelSrc,
            zoomBtnV.dataset.zoomLabelTitle,
            zoomBtnV.dataset.zoomLabelSub
          );
          return;
        }
        const closeBtnV = e.target.closest("[data-close-modal]");
        if (closeBtnV) {
          closeModal(closeBtnV.dataset.closeModal);
          return;
        }
        if (e.target.classList.contains("modal-backdrop")) {
          e.target.classList.remove("open");
          return;
        }
        const selectDesignBtnV = e.target.closest("[data-select-design]");
        if (selectDesignBtnV) {
          ui.view = "design";
          ui.selectedDesignId = selectDesignBtnV.dataset.selectDesign;
          renderAll();
          return;
        }
        return;
      }

      // 라벨 · 패치 사진 확대 보기
      const zoomBtn = e.target.closest("[data-zoom-label-src]");
      if (zoomBtn) {
        openFactoryLightbox(
          zoomBtn.dataset.zoomLabelSrc,
          zoomBtn.dataset.zoomLabelTitle,
          zoomBtn.dataset.zoomLabelSub
        );
        return;
      }

      // 모달 닫기
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }

      if (e.target.classList.contains("modal-backdrop")) {
        if (e.target.id === "confirmModal") {
          finishConfirm(false);
        } else {
          e.target.classList.remove("open");
        }
        return;
      }

      // ★ 일별 공장 작업 날짜 클릭 -> 날짜 바로 아래 상세 패널 토글
      const toggleDailyBtn = e.target.closest("[data-toggle-daily-date]");
      if (toggleDailyBtn) {
        const dt = toggleDailyBtn.dataset.toggleDailyDate;
        ui.expandedDailyDate = ui.expandedDailyDate === dt ? null : dt;
        renderAll();
        return;
      }

      if (e.target.closest("[data-close-daily-drawer]")) {
        ui.expandedDailyDate = null;
        renderAll();
        return;
      }

      // ★ 펼쳐진 일별 작업 내역에서 수정 / 삭제 / 이 날짜 프린트 / 복사
      const editDailyBtn = e.target.closest("[data-edit-daily-work]");
      if (editDailyBtn) {
        requestEditDailyWork(editDailyBtn.dataset.editDailyWork);
        return;
      }

      const delDailyBtn = e.target.closest("[data-delete-daily-work]");
      if (delDailyBtn) {
        requestDeleteDailyWork(delDailyBtn.dataset.deleteDailyWork);
        return;
      }

      const previewSpecificBtn = e.target.closest("[data-preview-specific-date]");
      if (previewSpecificBtn) {
        previewDailyOrderSheet(previewSpecificBtn.dataset.previewSpecificDate);
        return;
      }

      const printSpecificBtn = e.target.closest("[data-print-specific-date]");
      if (printSpecificBtn) {
        printDailyOrderSheet(printSpecificBtn.dataset.printSpecificDate);
        return;
      }

      const copySpecificBtn = e.target.closest("[data-copy-specific-date]");
      if (copySpecificBtn) {
        copyDailyOrderText(copySpecificBtn.dataset.copySpecificDate);
        return;
      }

      // 하단 기저장 누적 옆 '수정' 버튼 -> 해당 색상의 최근 저장 내역 수정(재확인 모달 포함!)
      const editLatestColorBtn = e.target.closest("[data-edit-latest-color-work]");
      if (editLatestColorBtn && ui.selectedDesignId) {
        const color = editLatestColorBtn.dataset.editLatestColorWork;
        const logs = state.dailyWorkLogs
          .filter((l) => l.designId === ui.selectedDesignId && l.color === color)
          .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
        if (logs.length === 1) {
          requestEditDailyWork(logs[0].id);
        } else if (logs.length > 1) {
          ui.expandedDailyDate = logs[0].date;
          renderAll();
          requestEditDailyWork(logs[0].id);
        }
        return;
      }

      // 하단 빠른 입력: 잔여전량 채우기 / 0 초기화
      const fillRemainBtn = e.target.closest("[data-fill-remain-color]");
      if (fillRemainBtn && ui.selectedDesignId) {
        const color = fillRemainBtn.dataset.fillRemainColor;
        const remainQty = Math.max(0, Number(fillRemainBtn.dataset.remainQty || 0));
        const key = makeWorkKey(ui.selectedDesignId, color);
        if (remainQty > 0) {
          ui.draftWorkMap[key] = remainQty;
        } else {
          delete ui.draftWorkMap[key];
        }
        renderAll();
        return;
      }

      const clearDraftBtn = e.target.closest("[data-clear-draft-color]");
      if (clearDraftBtn && ui.selectedDesignId) {
        const color = clearDraftBtn.dataset.clearDraftColor;
        delete ui.draftWorkMap[makeWorkKey(ui.selectedDesignId, color)];
        renderAll();
        return;
      }

      // 매장 삭제 (재확인 모달)
      const delStoreBtn = e.target.closest("[data-delete-store]");
      if (delStoreBtn) {
        e.stopPropagation();
        const sid = delStoreBtn.dataset.deleteStore;
        const st = state.stores.find((s) => s.id === sid);
        if (!st) return;
        const cnt = state.orders.filter((o) => o.storeId === sid).length;
        const ok = await showConfirmModal({
          title: `'${st.name}' 매장을 삭제할까요?`,
          message: cnt > 0 ? `이 매장에 등록된 주문 ${cnt}건도 함께 삭제됩니다.` : "매장 목록에서 삭제됩니다.",
          rows: [
            { label: "삭제할 매장", value: st.name, tone: "red" },
            { label: "연결된 주문", value: `${cnt}건` },
          ],
          confirmText: "확인하고 삭제",
          danger: true,
        });
        if (!ok) return;
        state.stores = state.stores.filter((s) => s.id !== sid);
        state.orders = state.orders.filter((o) => o.storeId !== sid);
        if (ui.selectedStoreId === sid) {
          ui.selectedStoreId = null;
          ui.view = "design";
        }
        saveState();
        renderAll();
        showToast(`'${st.name}' 매장을 삭제했습니다.`);
        return;
      }

      // 디자인 삭제 (재확인 모달)
      const delDesignBtn = e.target.closest("[data-delete-design]");
      if (delDesignBtn) {
        e.stopPropagation();
        const did = delDesignBtn.dataset.deleteDesign;
        const d = getDesign(did);
        if (!d) return;
        const cnt = state.orders.filter((o) => o.designId === did).length;
        const ok = await showConfirmModal({
          title: `'${d.name}' 디자인을 삭제할까요?`,
          message: "관련 주문과 일별 공장 작업 내역도 함께 삭제됩니다.",
          rows: [
            { label: "삭제할 디자인", value: d.name, tone: "red" },
            { label: "관련 발주 주문", value: `${cnt}건` },
          ],
          confirmText: "확인하고 삭제",
          danger: true,
        });
        if (!ok) return;
        state.designs = state.designs.filter((x) => x.id !== did);
        state.orders = state.orders.filter((o) => o.designId !== did);
        state.dailyWorkLogs = state.dailyWorkLogs.filter((l) => l.designId !== did);
        if (ui.selectedDesignId === did) {
          ui.selectedDesignId = state.designs[0]?.id || null;
        }
        saveState();
        renderAll();
        showToast(`'${d.name}' 디자인을 삭제했습니다.`);
        return;
      }

      // 좌측 매장 선택
      const selectStoreBtn = e.target.closest("[data-select-store]");
      if (selectStoreBtn) {
        ui.view = "store";
        ui.selectedStoreId = selectStoreBtn.dataset.selectStore;
        ui.storeFilterDesign = "ALL";
        ui.storeFilterStatus = "ALL";
        setMobileSidebar(false);
        renderAll();
        return;
      }

      // 상단 디자인 선택
      const selectDesignBtn = e.target.closest("[data-select-design]");
      if (selectDesignBtn) {
        ui.view = "design";
        ui.selectedDesignId = selectDesignBtn.dataset.selectDesign;
        ui.filterColor = "ALL";
        ui.filterStatus = "ALL";
        renderAll();
        return;
      }

      // 중간 필터 칩
      const filterColorBtn = e.target.closest("[data-filter-color]");
      if (filterColorBtn) {
        ui.filterColor = filterColorBtn.dataset.filterColor;
        renderAll();
        return;
      }

      const filterStatusBtn = e.target.closest("[data-filter-status]");
      if (filterStatusBtn) {
        ui.filterStatus = filterStatusBtn.dataset.filterStatus;
        renderAll();
        return;
      }

      // 주문 수정 / 삭제
      const editOrderBtn = e.target.closest("[data-edit-order]");
      if (editOrderBtn) {
        openOrderModal({ orderId: editOrderBtn.dataset.editOrder });
        return;
      }

      const delOrderBtn = e.target.closest("[data-delete-order]");
      if (delOrderBtn) {
        const oid = delOrderBtn.dataset.deleteOrder;
        const o = state.orders.find((x) => x.id === oid);
        if (!o) return;
        const ok = await showConfirmModal({
          title: "매장 발주 주문을 삭제할까요?",
          rows: [
            { label: "매장", value: getStoreName(o.storeId) },
            { label: "주문날짜 / 색상", value: `${o.orderDate} / ${o.color}` },
            { label: "주문 수량", value: `${formatNumber(o.quantity)}장`, tone: "red" },
          ],
          confirmText: "확인하고 삭제",
          danger: true,
        });
        if (!ok) return;
        state.orders = state.orders.filter((x) => x.id !== oid);
        saveState();
        renderAll();
        showToast("주문 내역을 삭제했습니다.");
        return;
      }

      // 공통 data-action 버튼들
      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn) return;
      const action = actionBtn.dataset.action;

      switch (action) {
        case "request-portal-switch":
          window.LumieBridge?.requestSwitchAuthor();
          break;
        case "view-design-board":
          ui.view = "design";
          if (!ui.selectedDesignId && state.designs[0]) ui.selectedDesignId = state.designs[0].id;
          setMobileSidebar(false);
          renderAll();
          break;
        case "toggle-region-filter": {
          const targetRegion = actionBtn.dataset.region;
          if (targetRegion === "hk" || targetRegion === "tw") {
            ui.regionFilter = ui.regionFilter === targetRegion ? null : targetRegion;
            renderSidebar(computeAllAllocations());
          }
          break;
        }
        case "open-store-modal":
          openStoreModal();
          break;
        case "edit-store-modal":
          openStoreModal(actionBtn.dataset.storeId);
          break;
        case "open-design-modal":
          openDesignModal();
          break;
        case "open-order-modal":
          openOrderModal();
          break;
        case "open-order-modal-for-design":
          openOrderModal({ presetDesignId: actionBtn.dataset.designId });
          break;
        case "open-order-modal-for-store":
          openOrderModal({ presetStoreId: actionBtn.dataset.storeId });
          break;
        case "open-history-modal":
          openHistoryModal();
          break;
        case "open-print-modal":
          openPrintModal();
          break;
        case "copy-factory-sheet":
          copyFactoryOrderSheet();
          break;
        case "save-daily-work-draft":
          handleSaveDailyWorkDraft();
          break;
        case "export-backup":
          exportBackupJson();
          break;
        case "trigger-import":
          $("importFile")?.click();
          break;
        case "export-csv":
          exportCsv();
          break;
      }
    });
  }

  // =========================================================================
  // 초기화 및 실시간 연동 수신 (1번 발주 대시보드 ↔ 4번 공장 발주 + 작업자 전환)
  // =========================================================================
  function reloadFactoryFromStorageAndRender() {
    state = loadState();
    if (!ui.selectedDesignId || !state.designs.some((d) => d.id === ui.selectedDesignId)) {
      ui.selectedDesignId = state.designs[0]?.id || null;
    }
    if (ui.view === "store" && (!ui.selectedStoreId || !state.stores.some((s) => s.id === ui.selectedStoreId))) {
      ui.view = "design";
      ui.selectedStoreId = null;
    }
    renderAll();
  }

  function init() {
    initTheme();
    if (window.LumieBridge) {
      const pill = $("authorSyncPill");
      if (pill) pill.textContent = "통합 인증됨";
    }
    bindEvents();
    newArrivalsCache = readNewArrivalsSync();
    reloadFactoryFromStorageAndRender();
    refreshNewArrivalsMediaCache(true);

    window.addEventListener("message", (e) => {
      const msg = e.data;
      if (!msg || !msg._lumie) return;
      if (msg.type === "lumie:author-changed" || msg.type === "lumie:module-activated") {
        // 다른 작업자 전환(특히 관리자 ↔ 공장 열람전용) 시 열려있는 모달 안전하게 닫고 즉시 재렌더
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
        reloadFactoryFromStorageAndRender();
        refreshNewArrivalsMediaCache(true);
      } else if (msg.type === "lumie:new-arrivals-updated" || msg.type === "lumie:cloud-pulled") {
        reloadFactoryFromStorageAndRender();
        refreshNewArrivalsMediaCache(true);
      } else if (msg.type === "lumie:factory-updated") {
        reloadFactoryFromStorageAndRender();
        refreshNewArrivalsMediaCache(true);
        if (!isFactoryViewerMode()) {
          if (msg.reason === "orders-synced") {
            showToast(`2번 발주에서 ${msg.storeName || "매장"} ${msg.syncedCount || 0}건 (${formatNumber(msg.totalQty || 0)}장)이 자동 반영되었습니다.`);
          } else if (msg.reason === "new-arrival-synced") {
            showToast(`1번 신상 대시보드에서 '${msg.designName}' 디자인·색상이 자동 반영되었습니다.`);
          } else if (msg.reason === "design-added") {
            showToast(`2번 발주에서 '${msg.designName}' 디자인이 자동 추가되었습니다.`);
          } else if (msg.reason === "design-updated") {
            showToast(`'${msg.designName}' 디자인·색상 정보가 업데이트되었습니다.`);
          } else if (msg.reason === "store-added") {
            showToast(`2번 발주에서 '${msg.storeName}' 매장이 자동 추가되었습니다.`);
          } else if (msg.reason === "store-renamed") {
            showToast(`2번 발주에서 '${msg.oldName}' → '${msg.storeName}'(으)로 상호가 변경되었습니다.`);
          } else if (msg.reason === "store-deleted") {
            showToast(`2번 발주에서 '${msg.storeName}' 매장이 연동 삭제되었습니다.`);
          }
        }
      }
    });

    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        reloadFactoryFromStorageAndRender();
      } else if (e.key === "lumie_new_arrivals_v1" || e.key === "lumie_new_arrivals_saved_at_v1") {
        refreshNewArrivalsMediaCache(true);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
