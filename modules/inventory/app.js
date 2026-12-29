(() => {
  "use strict";

  // =========================================================================
  // 1. 실행 환경 자동 감지 (독립 확인 모드 vs 통합 대시보드 연결 모드)
  //    - 현재는 통합 대시보드 미연결 상태이므로, 통합 대시보드 실데이터를
  //      절대 건드리지 않는 독립 프리뷰 키를 사용합니다.
  //    - 추후 0.통합 대시보드 iframe 안에 연결하면 자동으로 실시간 브릿지 키로 전환됩니다.
  // =========================================================================
  const BRIDGE =
    window.LumieBridge ||
    (window.parent && window.parent !== window && window.parent.LumieBridge) ||
    null;
  const IS_PORTAL_EMBEDDED = Boolean(
    window.parent && window.parent !== window && BRIDGE
  );

  const KEYS = IS_PORTAL_EMBEDDED
    ? {
        NEW_ARRIVALS: (BRIDGE.KEYS && BRIDGE.KEYS.NEW_ARRIVALS) || "lumie_new_arrivals_v1",
        FACTORY: (BRIDGE.KEYS && BRIDGE.KEYS.FACTORY) || "lumie_factory_order_dashboard_v1",
        INVENTORY: "lumie_inventory_dashboard_v1",
      }
    : {
        NEW_ARRIVALS: "lumie_inv_preview_new_arrivals_v1",
        FACTORY: "lumie_inv_preview_factory_v1",
        INVENTORY: "lumie_inv_preview_state_v1",
      };

  const AUTHORS = ["신인수", "김문철"];

  // LUMIE 공통 색상 팔레트 (1번 신상 · 2번 발주 · 5번 공장 발주와 동일)
  const COLOR_MAP = {
    블랙: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    검정: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    black: { hex: "#111827", text: "#0F172A", bg: "#F1F5F9", border: "#475569" },
    화이트: { hex: "#FFFFFF", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    흰색: { hex: "#FFFFFF", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    아이보리: { hex: "#FEFCE8", text: "#854D0E", bg: "#FEFCE8", border: "#D97706" },
    백아이: { hex: "#FAF9F6", text: "#1E293B", bg: "#F8FAFC", border: "#94A3B8" },
    네이비: { hex: "#1E3A8A", text: "#1E3A8A", bg: "#EFF6FF", border: "#2563EB" },
    곤색: { hex: "#172554", text: "#172554", bg: "#EFF6FF", border: "#1D4ED8" },
    블루: { hex: "#2563EB", text: "#1D4ED8", bg: "#EFF6FF", border: "#3B82F6" },
    소라: { hex: "#38BDF8", text: "#0284C7", bg: "#F0F9FF", border: "#38BDF8" },
    청: { hex: "#4A6FA5", text: "#1E3A8A", bg: "#EFF6FF", border: "#3B82F6" },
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
    핑크: { hex: "#DB2777", text: "#BE185D", bg: "#FDF2F8", border: "#EC4899" },
    체리핑크: { hex: "#D64571", text: "#9D174D", bg: "#FDF2F8", border: "#EC4899" },
    연핑크: { hex: "#F4B8C8", text: "#9D174D", bg: "#FDF2F8", border: "#F472B6" },
    그린: { hex: "#059669", text: "#047857", bg: "#ECFDF5", border: "#10B981" },
    민트: { hex: "#0D9488", text: "#0F766E", bg: "#F0FDFA", border: "#14B8A6" },
    노랑: { hex: "#CA8A04", text: "#854D0E", bg: "#FEFCE8", border: "#EAB308" },
    옐로우: { hex: "#CA8A04", text: "#854D0E", bg: "#FEFCE8", border: "#EAB308" },
    퍼플: { hex: "#7C3AED", text: "#6D28D9", bg: "#F5F3FF", border: "#8B5CF6" },
    오렌지: { hex: "#EA580C", text: "#C2410C", bg: "#FFF7ED", border: "#F97316" },
  };

  const MOVE_TYPE_META = {
    surplus_in: { label: "공장 잔여 카운트(+)", sign: 1, short: "공장잔여 +" },
    stock_in: { label: "반품·기타 입고(+)", sign: 1, short: "입고 +" },
    stock_out: { label: "재고 출고·판매(-)", sign: -1, short: "출고 -" },
    defect_out: { label: "불량·샘플 차감(-)", sign: -1, short: "불량/샘플 -" },
    adjust: { label: "창고 실사 보정(=)", sign: 0, short: "실사보정" },
  };

  // =========================================================================
  // 2. 유틸리티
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

  function formatMoney(n) {
    return `${Math.round(Number(n || 0)).toLocaleString("ko-KR")}원`;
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

  function getNowTimeShort() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }

  function diffDaysFromToday(ymd) {
    if (!ymd) return null;
    const parts = String(ymd).split("-");
    if (parts.length !== 3) return null;
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dt.setHours(0, 0, 0, 0);
    return Math.round((today - dt) / 86400000);
  }

  function formatAgeBadge(ymd) {
    const d = diffDaysFromToday(ymd);
    if (d === null) return "";
    if (d <= 0) return `<span class="age-tag">오늘 생산</span>`;
    if (d === 1) return `<span class="age-tag">어제</span>`;
    if (d >= 30) return `<span class="age-tag is-old">D+${d} 장기</span>`;
    return `<span class="age-tag">D+${d}일</span>`;
  }

  function formatDateWithDow(ymd) {
    if (!ymd) return "-";
    const parts = String(ymd).split("-");
    if (parts.length !== 3) return ymd;
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const dow = Number.isNaN(dt.getDay()) ? "" : `(${days[dt.getDay()]})`;
    return `${ymd} ${dow}`;
  }

  function getColorTheme(colorName, customHex = "") {
    const clean = String(colorName || "").trim().toLowerCase();
    if (COLOR_MAP[clean]) return COLOR_MAP[clean];
    for (const [k, v] of Object.entries(COLOR_MAP)) {
      if (clean.includes(k)) return v;
    }
    const hex = customHex || "#4F46E5";
    return { hex, text: "#374151", bg: "#F8FAFC", border: "#94A3B8" };
  }

  function getDesignIcon(name) {
    const s = String(name || "");
    if (/조끼|베스트|vest/i.test(s)) return "🦺";
    if (/바지|슬랙스|팬츠|데님|청바지|pants/i.test(s)) return "👖";
    if (/잠바|자켓|재킷|코트|패딩|윈드|점퍼|아우터|jacket/i.test(s)) return "🧥";
    if (/원피스|드레스|스커트|치마/i.test(s)) return "👗";
    if (/셔츠|남방|블라우스/i.test(s)) return "👔";
    if (/가디건|니트|후드|맨투맨|티셔츠|반팔|긴팔/i.test(s)) return "👕";
    return "🏷️";
  }

  function normName(str) {
    return String(str || "").trim().toLowerCase();
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function safeWriteJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.error("[Inventory] 저장 실패:", key, e);
      return false;
    }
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
    }, 3400);
  }

  function calcUnitCostFromNewArrival(na) {
    if (!na) return 0;
    if (Number(na.unitCost || 0) > 0 && (!Array.isArray(na.costItems) || na.costItems.length === 0)) {
      return Math.round(Number(na.unitCost));
    }
    if (!Array.isArray(na.costItems)) return 0;
    return na.costItems.reduce((sum, it) => {
      const effQty = Number(it.qty || 0) * (1 + Number(it.lossPercent || 0) / 100);
      return sum + Math.round(Number(it.price || 0) * effQty);
    }, 0);
  }

  function pickMainPhotoFromNewArrival(na) {
    if (!na) return null;
    const colors = Array.isArray(na.colors) ? na.colors : [];
    const models = Array.isArray(na.modelImages) ? na.modelImages : [];
    const ref = na.mainPhotoRef;
    if (ref && ref.type === "color") {
      const c = colors.find((x) => normName(x?.name) === normName(ref.colorName));
      if (c?.photos?.[ref.slot]?.dataUrl) return c.photos[ref.slot].dataUrl;
    } else if (ref && ref.type === "model") {
      if (models[Number(ref.index)]?.dataUrl) return models[Number(ref.index)].dataUrl;
    }
    for (const c of colors) {
      for (const slot of ["front", "back", "side"]) {
        if (c?.photos?.[slot]?.dataUrl) return c.photos[slot].dataUrl;
      }
    }
    if (models[0]?.dataUrl) return models[0].dataUrl;
    return null;
  }

  // =========================================================================
  // 3. 독립 확인용 초기 샘플 데이터 (신상 + 공장 발주 + 재고 변동)
  //    실제 LUMIE 1번 신상 / 5번 공장 발주 스키마와 100% 동일한 구조!
  // =========================================================================
  function createStandaloneSampleBundle() {
    const today = getTodayLocal();
    const d2 = getDateOffsetLocal(-2);
    const d5 = getDateOffsetLocal(-5);
    const d11 = getDateOffsetLocal(-11);
    const d34 = getDateOffsetLocal(-34);
    const now = Date.now();

    const newArrivals = [
      {
        id: "na_2612_01",
        linkedGarmentId: "na_2612_01",
        styleCode: "LM-2612-01",
        name: "20수 싱글 오버핏 반팔 티셔츠",
        year: 2026,
        month: 12,
        season: "26 FW",
        category: "블라우스/상의",
        stage: 6,
        fabric: "코튼 100% (덤블워싱)",
        sizes: "FREE",
        author: "신인수",
        updatedAt: d2,
        createdAt: now - 86400000 * 20,
        unitCost: 11800,
        costItems: [
          { name: "면 20수 원단", category: "fabric", unit: "yd", price: 5800, qty: 1.35, lossPercent: 5 },
          { name: "봉제 공임", category: "labor", unit: "건", price: 3600, qty: 1, lossPercent: 0 },
        ],
        colors: [
          { name: "블랙", hex: "#111827", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "화이트", hex: "#FFFFFF", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "멜란지 그레이", hex: "#64748B", confirmed: true, photos: { front: null, back: null, side: null } },
        ],
      },
      {
        id: "na_2612_02",
        linkedGarmentId: "na_2612_02",
        styleCode: "LM-2612-02",
        name: "경량 덕다운 퀄팅 패딩 조끼",
        year: 2026,
        month: 12,
        season: "26 FW",
        category: "아우터/점퍼",
        stage: 6,
        fabric: "나일론 립스탑 · 덕다운 80/20",
        sizes: "FREE",
        author: "김문철",
        updatedAt: d5,
        createdAt: now - 86400000 * 18,
        unitCost: 24500,
        colors: [
          { name: "블랙", hex: "#111827", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "카키", hex: "#4D7C0F", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "베이지", hex: "#D97706", confirmed: true, photos: { front: null, back: null, side: null } },
        ],
      },
      {
        id: "na_2612_03",
        linkedGarmentId: "na_2612_03",
        styleCode: "LM-2612-03",
        name: "테이퍼드 밴딩 슬랙스 바지",
        year: 2026,
        month: 12,
        season: "26 FW",
        category: "바지/하의",
        stage: 6,
        fabric: "TR 스판 기모",
        sizes: "S / M / L",
        author: "김문철",
        updatedAt: d11,
        createdAt: now - 86400000 * 15,
        unitCost: 16200,
        colors: [
          { name: "차콜", hex: "#334155", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "네이비", hex: "#1E3A8A", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "블랙", hex: "#111827", confirmed: true, photos: { front: null, back: null, side: null } },
        ],
      },
      {
        id: "na_2612_04",
        linkedGarmentId: "na_2612_04",
        styleCode: "LM-2612-04",
        name: "헤비웨이트 후드 윈드브레이커 잠바",
        year: 2026,
        month: 12,
        season: "26 FW",
        category: "아우터/점퍼",
        stage: 6,
        fabric: "고밀도 코튼나일론 혼방",
        sizes: "FREE",
        author: "신인수",
        updatedAt: today,
        createdAt: now - 86400000 * 10,
        unitCost: 28900,
        colors: [
          { name: "베이지", hex: "#D97706", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "블랙", hex: "#111827", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "카키", hex: "#4D7C0F", confirmed: true, photos: { front: null, back: null, side: null } },
        ],
      },
      {
        id: "na_2612_05",
        linkedGarmentId: "na_2612_05",
        styleCode: "LM-2612-05",
        name: "3단 패치 코튼 루즈핏 블라우스",
        year: 2026,
        month: 12,
        season: "27 SS",
        category: "블라우스/상의",
        stage: 5,
        fabric: "바이오워싱 60수 코튼",
        sizes: "FREE",
        author: "김문철",
        updatedAt: today,
        createdAt: now - 86400000 * 2,
        unitCost: 14900,
        colors: [
          { name: "아이보리", hex: "#FEFCE8", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "체리핑크", hex: "#D64571", confirmed: true, photos: { front: null, back: null, side: null } },
          { name: "소라", hex: "#38BDF8", confirmed: true, photos: { front: null, back: null, side: null } },
        ],
      },
    ];

    const factoryState = {
      version: 2,
      activeAuthor: "신인수",
      stores: [
        { id: "store-1", name: "홍콩 침사추이 플래그십" },
        { id: "store-2", name: "대만 타이베이 신이점" },
        { id: "store-3", name: "동대문 디자인센터 본점" },
        { id: "store-4", name: "홍콩 센트럴 IFC몰점" },
      ],
      designs: newArrivals.map((na) => ({
        id: `design_${na.id}`,
        linkedGarmentId: na.id,
        name: na.name,
        code: na.styleCode,
        defaultColors: na.colors.map((c) => c.name),
      })),
      // 매장 발주 수량
      orders: [
        // 1) 반팔 티셔츠: 블랙 140장 발주, 화이트 120장 발주, 그레이 80장 발주
        { id: "fo_1", storeId: "store-1", designId: "design_na_2612_01", orderDate: d11, color: "블랙", quantity: 80, author: "신인수" },
        { id: "fo_2", storeId: "store-2", designId: "design_na_2612_01", orderDate: d5, color: "블랙", quantity: 60, author: "김문철" },
        { id: "fo_3", storeId: "store-1", designId: "design_na_2612_01", orderDate: d11, color: "화이트", quantity: 120, author: "신인수" },
        { id: "fo_4", storeId: "store-3", designId: "design_na_2612_01", orderDate: d5, color: "멜란지 그레이", quantity: 80, author: "김문철" },

        // 2) 패딩 조끼: 블랙 90장, 카키 60장, 베이지 40장
        { id: "fo_5", storeId: "store-2", designId: "design_na_2612_02", orderDate: d11, color: "블랙", quantity: 90, author: "신인수" },
        { id: "fo_6", storeId: "store-4", designId: "design_na_2612_02", orderDate: d5, color: "카키", quantity: 60, author: "김문철" },
        { id: "fo_7", storeId: "store-3", designId: "design_na_2612_02", orderDate: d2, color: "베이지", quantity: 40, author: "김문철" },

        // 3) 슬랙스 바지: 차콜 70장, 네이비 50장
        { id: "fo_8", storeId: "store-1", designId: "design_na_2612_03", orderDate: d34, color: "차콜", quantity: 70, author: "신인수" },
        { id: "fo_9", storeId: "store-3", designId: "design_na_2612_03", orderDate: d11, color: "네이비", quantity: 50, author: "김문철" },

        // 4) 윈드브레이커 잠바: 베이지 80장, 블랙 60장
        { id: "fo_10", storeId: "store-1", designId: "design_na_2612_04", orderDate: d5, color: "베이지", quantity: 80, author: "신인수" },
        { id: "fo_11", storeId: "store-4", designId: "design_na_2612_04", orderDate: d2, color: "블랙", quantity: 60, author: "김문철" },
      ],
      // 공장 일별 생산 기록 (생산일자 + 수량) → 발주보다 많이 만들면 남는 수량 자동 카운트!
      dailyWorkLogs: [
        // 반팔 티셔츠 블랙: 총 185장 생산 (발주 140장 → 남는 수량 45장!)
        { id: "dwl_1", date: d5, designId: "design_na_2612_01", color: "블랙", quantity: 100, memo: "1차 재단·봉제 완료", author: "신인수", createdAt: now - 86400000 * 5 },
        { id: "dwl_2", date: today, designId: "design_na_2612_01", color: "블랙", quantity: 85, memo: "2차 추가생산 + 여유분 확보", author: "김문철", createdAt: now - 3600000 * 3 },

        // 반팔 티셔츠 화이트: 총 150장 생산 (발주 120장 → 남는 수량 30장!)
        { id: "dwl_3", date: d2, designId: "design_na_2612_01", color: "화이트", quantity: 150, memo: "1차 대량생산 (여분 30장 포함)", author: "김문철", createdAt: now - 86400000 * 2 },

        // 반팔 티셔츠 멜란지 그레이: 50장 생산 (발주 80장 → 30장 부족 / 남는 수량 0장)
        { id: "dwl_4", date: d2, designId: "design_na_2612_01", color: "멜란지 그레이", quantity: 50, memo: "1차 부분 생산 (잔여 30장 작업중)", author: "신인수", createdAt: now - 86400000 * 2 + 1000 },

        // 패딩 조끼 블랙: 115장 생산 (발주 90장 → 남는 수량 25장)
        { id: "dwl_5", date: d5, designId: "design_na_2612_02", color: "블랙", quantity: 115, memo: "겨울 초도 완납 + 창고 여유 25장", author: "김문철", createdAt: now - 86400000 * 5 + 2000 },

        // 패딩 조끼 카키: 68장 생산 (발주 60장 → 남는 수량 8장, 부족 주의 구간!)
        { id: "dwl_6", date: d2, designId: "design_na_2612_02", color: "카키", quantity: 68, memo: "원단 롤 끝단 여분 8장 포함", author: "신인수", createdAt: now - 86400000 * 2 + 3000 },

        // 슬랙스 바지 차콜: 34일 전 95장 생산 (발주 70장 → 남는 수량 25장, 장기재고 예시)
        { id: "dwl_7", date: d34, designId: "design_na_2612_03", color: "차콜", quantity: 95, memo: "초도 1차 생산 완료", author: "김문철", createdAt: now - 86400000 * 34 },

        // 슬랙스 바지 블랙: 발주 0장인데 공장 선생산 40장 → 전량 40장 남는 수량!
        { id: "dwl_8", date: d11, designId: "design_na_2612_03", color: "블랙", quantity: 40, memo: "인기 컬러 선생산 (본사 재고)", author: "신인수", createdAt: now - 86400000 * 11 },

        // 윈드브레이커 잠바 베이지: 100장 생산 (발주 80장 → 남는 수량 20장)
        { id: "dwl_9", date: today, designId: "design_na_2612_04", color: "베이지", quantity: 100, memo: "금일 공장 출고 완료", author: "김문철", createdAt: now - 3600000 * 2 },
      ],
      workHistory: [],
    };

    const inventoryState = {
      version: 1,
      activeAuthor: "신인수",
      movements: [
        {
          id: "mv_init_1",
          designKey: "na_2612_01",
          designName: "20수 싱글 오버핏 반팔 티셔츠",
          color: "블랙",
          type: "stock_out",
          qty: 12,
          delta: -12,
          date: today,
          productionDate: null,
          memo: "동대문 본점 긴급 현장 출고",
          author: "신인수",
          createdAt: now - 3600000,
        },
        {
          id: "mv_init_2",
          designKey: "na_2612_02",
          designName: "경량 덕다운 퀄팅 패딩 조끼",
          color: "블랙",
          type: "surplus_in",
          qty: 5,
          delta: 5,
          date: d2,
          productionDate: d2,
          memo: "공장 검수 완료 여분 5장 추가 카운트",
          author: "김문철",
          createdAt: now - 86400000 * 2 + 5000,
        },
        {
          id: "mv_init_3",
          designKey: "na_2612_03",
          designName: "테이퍼드 밴딩 슬랙스 바지",
          color: "차콜",
          type: "stock_out",
          qty: 7,
          delta: -7,
          date: d5,
          productionDate: null,
          memo: "홍콩 매장 추가 주문분 재고 발송",
          author: "김문철",
          createdAt: now - 86400000 * 5 + 8000,
        },
      ],
    };

    return { newArrivals, factoryState, inventoryState };
  }

  // =========================================================================
  // 4. 상태 로드 & 저장
  // =========================================================================
  let newArrivalsCache = [];
  let factoryStateCache = { designs: [], orders: [], dailyWorkLogs: [], stores: [] };
  let inventoryState = { version: 1, activeAuthor: "신인수", movements: [] };

  function loadAllSources() {
    let na = safeReadJson(KEYS.NEW_ARRIVALS, null);
    let fac = safeReadJson(KEYS.FACTORY, null);
    let inv = safeReadJson(KEYS.INVENTORY, null);

    if (!IS_PORTAL_EMBEDDED && (!Array.isArray(na) || !fac || !inv)) {
      const sample = createStandaloneSampleBundle();
      if (!Array.isArray(na)) {
        na = sample.newArrivals;
        safeWriteJson(KEYS.NEW_ARRIVALS, na);
      }
      if (!fac || typeof fac !== "object") {
        fac = sample.factoryState;
        safeWriteJson(KEYS.FACTORY, fac);
      }
      if (!inv || typeof inv !== "object") {
        inv = sample.inventoryState;
        safeWriteJson(KEYS.INVENTORY, inv);
      }
    }

    newArrivalsCache = Array.isArray(na) ? na : [];
    factoryStateCache =
      fac && typeof fac === "object"
        ? {
            version: fac.version || 2,
            activeAuthor: fac.activeAuthor || AUTHORS[0],
            stores: Array.isArray(fac.stores) ? fac.stores : [],
            designs: Array.isArray(fac.designs) ? fac.designs : [],
            orders: Array.isArray(fac.orders) ? fac.orders : [],
            dailyWorkLogs: Array.isArray(fac.dailyWorkLogs) ? fac.dailyWorkLogs : [],
            workHistory: Array.isArray(fac.workHistory) ? fac.workHistory : [],
          }
        : { version: 2, activeAuthor: AUTHORS[0], stores: [], designs: [], orders: [], dailyWorkLogs: [], workHistory: [] };

    inventoryState =
      inv && typeof inv === "object"
        ? {
            version: 1,
            activeAuthor: AUTHORS.includes(inv.activeAuthor) ? inv.activeAuthor : AUTHORS[0],
            movements: Array.isArray(inv.movements) ? inv.movements : [],
          }
        : { version: 1, activeAuthor: AUTHORS[0], movements: [] };

    // 통합 대시보드 모드일 경우 IndexedDB 원본 사진도 비동기로 반영
    if (IS_PORTAL_EMBEDDED && BRIDGE && typeof BRIDGE.loadNewArrivalsFull === "function") {
      BRIDGE.loadNewArrivalsFull()
        .then((full) => {
          if (Array.isArray(full)) {
            newArrivalsCache = full;
            renderAll();
          }
        })
        .catch(() => {});
    }
  }

  function saveInventoryState() {
    safeWriteJson(KEYS.INVENTORY, inventoryState);
    if (IS_PORTAL_EMBEDDED && BRIDGE && typeof BRIDGE.broadcast === "function") {
      BRIDGE.broadcast({ type: "lumie:inventory-updated", reason: "inventory-saved" });
    }
  }

  function savePreviewNewArrivals() {
    safeWriteJson(KEYS.NEW_ARRIVALS, newArrivalsCache);
  }

  function saveFactoryState() {
    safeWriteJson(KEYS.FACTORY, factoryStateCache);
    if (IS_PORTAL_EMBEDDED && BRIDGE && typeof BRIDGE.broadcast === "function") {
      BRIDGE.broadcast({ type: "lumie:factory-updated", reason: "inventory-production-added" });
    }
  }

  function getActiveAuthor() {
    if (IS_PORTAL_EMBEDDED && BRIDGE && typeof BRIDGE.getActiveAuthor === "function") {
      return BRIDGE.getActiveAuthor();
    }
    return inventoryState.activeAuthor || AUTHORS[0];
  }

  // =========================================================================
  // 5. 핵심 재고 통합 엔진
  //    ① 신상 디자인 자동 편입 (디자인 + 컬러 + 원가 + 사진)
  //    ② 공장 발주 대시보드 자동 매칭 (매장 발주량 + 일자별 공장 생산량)
  //    ③ 공장 남는 수량 자동 계산 (max(0, 공장 생산 - 매장 발주) + 직접 잔여 카운트)
  //    ④ 생산일자 (최근 생산일 / 총 생산차수 / 일자별 Lot) + 현재 재고 실시간 집계
  // =========================================================================
  function computeInventorySnapshot() {
    const designMap = new Map(); // canonicalKey -> designRecord
    const factoryIdToKey = new Map(); // factoryDesign.id -> canonicalKey

    // 1) 신상 대시보드 디자인 자동 등록 (최우선 단일 진실 공급원)
    newArrivalsCache.forEach((na, idx) => {
      if (!na || !String(na.name || "").trim()) return;
      const key = na.linkedGarmentId || na.id || `na_${idx}`;
      const colorHexMap = new Map();
      const orderedColorNames = [];
      (Array.isArray(na.colors) ? na.colors : []).forEach((c) => {
        const cn = String(typeof c === "string" ? c : c?.name || "").trim();
        if (!cn) return;
        if (!orderedColorNames.includes(cn)) orderedColorNames.push(cn);
        if (c && c.hex) colorHexMap.set(cn, c.hex);
      });

      designMap.set(key, {
        key,
        name: String(na.name).trim(),
        styleCode: String(na.styleCode || "").trim(),
        category: (na.category === "자켓/데님" ? "아우터/점퍼" : na.category) || "블라우스/상의",
        season: na.season || (na.year && na.month ? `${String(na.year).slice(2)}.${String(na.month).padStart(2, "0")}` : ""),
        year: na.year || null,
        month: na.month || null,
        fabric: na.fabric || "",
        author: na.author || AUTHORS[0],
        unitCost: calcUnitCostFromNewArrival(na),
        mainPhoto: pickMainPhotoFromNewArrival(na),
        fromNewArrival: true,
        newArrivalId: na.id,
        factoryDesignId: null,
        createdAt: Number(na.createdAt || 0) || idx,
        colorNames: orderedColorNames,
        colorHexMap,
        isRecentlySynced: Boolean(ui.recentAutoSyncedKeys.has(key)),
      });
    });

    // 2) 공장 발주 대시보드 디자인 매칭 (없는 디자인은 공장 기준으로 보완 편입)
    (factoryStateCache.designs || []).forEach((fd, idx) => {
      if (!fd || !String(fd.name || "").trim()) return;
      let matched = null;
      if (fd.linkedGarmentId && designMap.has(fd.linkedGarmentId)) {
        matched = designMap.get(fd.linkedGarmentId);
      }
      if (!matched) {
        for (const rec of designMap.values()) {
          if (
            rec.newArrivalId === fd.linkedGarmentId ||
            rec.key === fd.id ||
            `design_${rec.key}` === fd.id ||
            normName(rec.name) === normName(fd.name)
          ) {
            matched = rec;
            break;
          }
        }
      }

      if (matched) {
        matched.factoryDesignId = fd.id;
        if (!matched.styleCode && fd.code) matched.styleCode = fd.code;
        (Array.isArray(fd.defaultColors) ? fd.defaultColors : []).forEach((c) => {
          const cn = String(c || "").trim();
          if (cn && !matched.colorNames.includes(cn)) matched.colorNames.push(cn);
        });
        factoryIdToKey.set(fd.id, matched.key);
      } else {
        const key = fd.linkedGarmentId || fd.id;
        const colors = Array.isArray(fd.defaultColors)
          ? fd.defaultColors.map((c) => String(c || "").trim()).filter(Boolean)
          : [];
        designMap.set(key, {
          key,
          name: String(fd.name).trim(),
          styleCode: String(fd.code || "").trim(),
          category: "기타",
          season: "",
          year: null,
          month: null,
          fabric: "",
          author: AUTHORS[0],
          unitCost: 0,
          mainPhoto: null,
          fromNewArrival: false,
          newArrivalId: null,
          factoryDesignId: fd.id,
          createdAt: idx,
          colorNames: colors,
          colorHexMap: new Map(),
          isRecentlySynced: false,
        });
        factoryIdToKey.set(fd.id, key);
      }
    });

    // Helper to resolve canonical key from factoryDesignId or designKey/designName
    function resolveDesignKey(designKeyOrFactoryId, fallbackName = "") {
      if (designKeyOrFactoryId && designMap.has(designKeyOrFactoryId)) return designKeyOrFactoryId;
      if (designKeyOrFactoryId && factoryIdToKey.has(designKeyOrFactoryId)) {
        return factoryIdToKey.get(designKeyOrFactoryId);
      }
      if (fallbackName) {
        const target = normName(fallbackName);
        for (const rec of designMap.values()) {
          if (normName(rec.name) === target) return rec.key;
        }
      }
      return null;
    }

    // 3) 색상별 집계 버킷 준비
    const colorBuckets = new Map(); // `${designKey}::${color}` -> bucket
    function ensureBucket(designKey, colorName) {
      const rec = designMap.get(designKey);
      if (!rec) return null;
      const cn = String(colorName || "기본").trim();
      if (!rec.colorNames.includes(cn)) rec.colorNames.push(cn);
      const bKey = `${designKey}::${cn}`;
      if (!colorBuckets.has(bKey)) {
        colorBuckets.set(bKey, {
          bKey,
          designKey,
          designName: rec.name,
          styleCode: rec.styleCode,
          category: rec.category,
          unitCost: rec.unitCost,
          color: cn,
          customHex: rec.colorHexMap.get(cn) || "",
          totalOrdered: 0,
          orderCount: 0,
          factoryProduced: 0,
          factoryProductionLogs: [], // from dailyWorkLogs
          extraSurplusManual: 0, // from movements type='surplus_in'
          stockInManual: 0, // from movements type='stock_in'
          stockOutTotal: 0, // from movements type='stock_out' | 'defect_out'
          adjustDelta: 0, // from movements type='adjust'
          movements: [],
        });
      }
      return colorBuckets.get(bKey);
    }

    // 모든 등록 디자인의 기본 색상 버킷 생성 (신상 추가 즉시 0장 상태라도 재고 보드에 자동 노출!)
    designMap.forEach((rec) => {
      const cols = rec.colorNames.length > 0 ? rec.colorNames : ["기본"];
      cols.forEach((cn) => ensureBucket(rec.key, cn));
    });

    // 4) 공장 발주 대시보드: 매장 발주(orders) 합산
    (factoryStateCache.orders || []).forEach((ord) => {
      const qty = Math.max(0, Number(ord.quantity || 0));
      if (qty <= 0) return;
      const dKey = resolveDesignKey(ord.designId, ord.designName);
      if (!dKey) return;
      const b = ensureBucket(dKey, ord.color);
      if (!b) return;
      b.totalOrdered += qty;
      b.orderCount += 1;
    });

    // 5) 공장 발주 대시보드: 일별 공장 생산 기록(dailyWorkLogs) 합산 + 생산일자 수집
    const allProductionEvents = [];
    (factoryStateCache.dailyWorkLogs || []).forEach((log) => {
      const qty = Math.max(0, Number(log.quantity || 0));
      if (qty <= 0) return;
      const dKey = resolveDesignKey(log.designId, log.designName);
      if (!dKey) return;
      const b = ensureBucket(dKey, log.color);
      if (!b) return;
      b.factoryProduced += qty;
      const prodEvent = {
        id: log.id,
        source: "factory",
        sourceLabel: "공장 생산",
        designKey: dKey,
        designName: b.designName,
        styleCode: b.styleCode,
        color: b.color,
        date: log.date || getTodayLocal(),
        quantity: qty,
        memo: log.memo || "",
        author: log.author || AUTHORS[0],
        createdAt: Number(log.createdAt || 0),
      };
      b.factoryProductionLogs.push(prodEvent);
      allProductionEvents.push(prodEvent);
    });

    // 6) 재고 보드 변동 이력(movements) 합산 (직접 남는 수량 카운트, 출고, 반품입고, 실사보정)
    (inventoryState.movements || []).forEach((mv) => {
      const dKey = resolveDesignKey(mv.designKey, mv.designName);
      if (!dKey) return;
      const b = ensureBucket(dKey, mv.color);
      if (!b) return;
      b.movements.push(mv);

      const q = Math.abs(Number(mv.qty || 0));
      if (mv.type === "surplus_in") {
        b.extraSurplusManual += q;
        allProductionEvents.push({
          id: mv.id,
          source: "manual_surplus",
          sourceLabel: "공장 잔여 직접카운트",
          designKey: dKey,
          designName: b.designName,
          styleCode: b.styleCode,
          color: b.color,
          date: mv.productionDate || mv.date || getTodayLocal(),
          quantity: q,
          memo: mv.memo || "공장 제작 후 남는 수량 직접 카운트",
          author: mv.author || AUTHORS[0],
          createdAt: Number(mv.createdAt || 0),
        });
      } else if (mv.type === "stock_in") {
        b.stockInManual += q;
      } else if (mv.type === "stock_out" || mv.type === "defect_out") {
        b.stockOutTotal += q;
      } else if (mv.type === "adjust") {
        b.adjustDelta += Number(mv.delta || 0);
      }
    });

    // 7) 색상별 최종 계산 (공장 남는 수량, 현재 재고 수량, 최근 생산일자, 생산 차수)
    const colorRows = [];
    const colorsByDesignKey = new Map();

    colorBuckets.forEach((b) => {
      // 공장 발주 대시보드 생산 - 매장 발주 = 자동 남는 수량
      const factorySurplusAuto = Math.max(0, b.factoryProduced - b.totalOrdered);
      const factoryShortage = Math.max(0, b.totalOrdered - b.factoryProduced);
      const totalFactoryLeftover = factorySurplusAuto + b.extraSurplusManual;

      const netManualChange = b.stockInManual - b.stockOutTotal + b.adjustDelta;
      const rawStock = totalFactoryLeftover + netManualChange;
      const currentStock = Math.max(0, rawStock);

      // 생산일자 리스트 (공장 일별 생산 + 공장 잔여 직접카운트)
      const manualSurplusEvents = b.movements
        .filter((m) => m.type === "surplus_in")
        .map((m) => ({
          id: m.id,
          source: "manual_surplus",
          sourceLabel: "공장 잔여 카운트",
          date: m.productionDate || m.date || getTodayLocal(),
          quantity: Math.abs(Number(m.qty || 0)),
          memo: m.memo || "",
          author: m.author || AUTHORS[0],
          createdAt: Number(m.createdAt || 0),
        }));

      const productionBatches = [...b.factoryProductionLogs, ...manualSurplusEvents].sort((a, b2) => {
        const c = String(b2.date || "").localeCompare(String(a.date || ""));
        return c !== 0 ? c : (b2.createdAt || 0) - (a.createdAt || 0);
      });

      const latestProductionDate = productionBatches.length > 0 ? productionBatches[0].date : null;
      const firstProductionDate =
        productionBatches.length > 0 ? productionBatches[productionBatches.length - 1].date : null;

      let status = "zero"; // 'in_stock' | 'low_stock' | 'zero'
      if (currentStock > 10) status = "in_stock";
      else if (currentStock > 0) status = "low_stock";

      const row = {
        ...b,
        factorySurplusAuto,
        factoryShortage,
        totalFactoryLeftover,
        netManualChange,
        currentStock,
        stockValue: currentStock * Number(b.unitCost || 0),
        productionBatches,
        productionCount: productionBatches.length,
        latestProductionDate,
        firstProductionDate,
        status,
      };

      colorRows.push(row);
      if (!colorsByDesignKey.has(b.designKey)) colorsByDesignKey.set(b.designKey, []);
      colorsByDesignKey.get(b.designKey).push(row);
    });

    // 8) 디자인별 집계 요약
    const designs = Array.from(designMap.values()).map((rec) => {
      const cols = colorsByDesignKey.get(rec.key) || [];
      const totalProduced = cols.reduce((s, c) => s + c.factoryProduced, 0);
      const totalOrdered = cols.reduce((s, c) => s + c.totalOrdered, 0);
      const totalFactorySurplusAuto = cols.reduce((s, c) => s + c.factorySurplusAuto, 0);
      const totalExtraSurplusManual = cols.reduce((s, c) => s + c.extraSurplusManual, 0);
      const totalFactoryLeftover = cols.reduce((s, c) => s + c.totalFactoryLeftover, 0);
      const totalFactoryShortage = cols.reduce((s, c) => s + c.factoryShortage, 0);
      const totalStockOut = cols.reduce((s, c) => s + c.stockOutTotal, 0);
      const currentStock = cols.reduce((s, c) => s + c.currentStock, 0);
      const stockValue = cols.reduce((s, c) => s + c.stockValue, 0);
      const productionCount = cols.reduce((s, c) => s + c.productionCount, 0);

      const allDates = cols.map((c) => c.latestProductionDate).filter(Boolean).sort((a, b) => b.localeCompare(a));
      const latestProductionDate = allDates[0] || null;

      const designBatches = cols
        .flatMap((c) => c.productionBatches.map((pb) => ({ ...pb, color: c.color })))
        .sort((a, b) => {
          const cmp = String(b.date || "").localeCompare(String(a.date || ""));
          return cmp !== 0 ? cmp : (b.createdAt || 0) - (a.createdAt || 0);
        });

      return {
        ...rec,
        colors: cols,
        colorCount: cols.length,
        totalProduced,
        totalOrdered,
        totalFactorySurplusAuto,
        totalExtraSurplusManual,
        totalFactoryLeftover,
        totalFactoryShortage,
        totalStockOut,
        currentStock,
        stockValue,
        productionCount,
        latestProductionDate,
        designBatches,
      };
    });

    // 9) 전체 KPI 집계
    const kpi = {
      designCount: designs.length,
      newArrivalSyncedCount: designs.filter((d) => d.fromNewArrival).length,
      colorSkuCount: colorRows.length,
      totalCurrentStock: designs.reduce((s, d) => s + d.currentStock, 0),
      inStockDesignCount: designs.filter((d) => d.currentStock > 0).length,
      totalStockValue: designs.reduce((s, d) => s + d.stockValue, 0),
      totalFactoryProduced: designs.reduce((s, d) => s + d.totalProduced, 0),
      totalOrdered: designs.reduce((s, d) => s + d.totalOrdered, 0),
      totalFactoryLeftover: designs.reduce((s, d) => s + d.totalFactoryLeftover, 0),
      totalFactorySurplusAuto: designs.reduce((s, d) => s + d.totalFactorySurplusAuto, 0),
      totalExtraSurplusManual: designs.reduce((s, d) => s + d.totalExtraSurplusManual, 0),
      totalProductionBatches: allProductionEvents.length,
      latestProductionDate:
        allProductionEvents
          .map((e) => e.date)
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a))[0] || null,
      lowStockSkuCount: colorRows.filter((c) => c.status === "low_stock").length,
      zeroStockSkuCount: colorRows.filter((c) => c.status === "zero").length,
      shortageSkuCount: colorRows.filter((c) => c.factoryShortage > 0).length,
    };

    allProductionEvents.sort((a, b) => {
      const cmp = String(b.date || "").localeCompare(String(a.date || ""));
      return cmp !== 0 ? cmp : (b.createdAt || 0) - (a.createdAt || 0);
    });

    return {
      designs,
      designByKey: new Map(designs.map((d) => [d.key, d])),
      colorRows,
      allProductionEvents,
      kpi,
    };
  }

  // =========================================================================
  // 6. UI 상태
  // =========================================================================
  const ui = {
    view: "design", // 'design' | 'table' | 'production'
    selectedDesignKey: null,
    search: "",
    category: "ALL",
    stockStatus: "ALL",
    sort: "recent-prod",
    recentAutoSyncedKeys: new Set(),
    flashDesignKey: null,
  };

  function getFilteredAndSortedDesigns(snap) {
    const q = ui.search.trim().toLowerCase();
    let list = snap.designs.filter((d) => {
      if (ui.category !== "ALL" && d.category !== ui.category) return false;

      if (ui.stockStatus === "in_stock" && d.currentStock <= 0) return false;
      if (ui.stockStatus === "surplus" && d.totalFactoryLeftover <= 0) return false;
      if (ui.stockStatus === "low_stock" && !d.colors.some((c) => c.status === "low_stock")) return false;
      if (ui.stockStatus === "zero" && d.currentStock > 0) return false;
      if (ui.stockStatus === "shortage" && d.totalFactoryShortage <= 0) return false;

      if (q) {
        const hay = [
          d.name,
          d.styleCode,
          d.category,
          d.fabric,
          ...d.colors.map((c) => c.color),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (ui.sort === "stock-desc") {
        if (b.currentStock !== a.currentStock) return b.currentStock - a.currentStock;
        return a.name.localeCompare(b.name, "ko");
      }
      if (ui.sort === "surplus-desc") {
        if (b.totalFactoryLeftover !== a.totalFactoryLeftover)
          return b.totalFactoryLeftover - a.totalFactoryLeftover;
        return b.currentStock - a.currentStock;
      }
      if (ui.sort === "newest") {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      if (ui.sort === "name-asc") {
        return a.name.localeCompare(b.name, "ko");
      }
      // default: recent-prod
      const da = a.latestProductionDate || "";
      const db = b.latestProductionDate || "";
      if (db !== da) return db.localeCompare(da);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return list;
  }

  // =========================================================================
  // 7. 렌더링
  // =========================================================================
  function renderHeaderState() {
    const modePill = $("modeStatusPill");
    if (modePill) {
      if (IS_PORTAL_EMBEDDED) {
        modePill.textContent = "통합 대시보드 실시간 연결됨";
        modePill.className = "pill pill-green";
      } else {
        modePill.textContent = "독립 확인 모드 · 통합대시보드 미연결";
        modePill.className = "pill pill-amber";
      }
    }

    const syncPill = $("lastSyncPill");
    if (syncPill) {
      syncPill.textContent = `신상·공장 자동연동 (${getNowTimeShort()})`;
    }

    const curAuthor = getActiveAuthor();
    document.querySelectorAll("#authorSeg .seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.author === curAuthor);
    });

    const resetBtn = $("resetSampleBtn");
    if (resetBtn) resetBtn.hidden = IS_PORTAL_EMBEDDED;

    const authorSeg = $("authorSeg");
    if (authorSeg) authorSeg.hidden = IS_PORTAL_EMBEDDED;

    const simBtn = $("openSimNewArrivalBtn");
    if (simBtn && IS_PORTAL_EMBEDDED) {
      simBtn.textContent = "✨ 1번 신상에서 등록 →";
      simBtn.title = "1번 신상 대시보드에서 디자인을 등록하면 재고 보드에 자동 생성됩니다";
    }

    const storeOrderOpt = document.querySelector('#fpModeSelect option[value="store_order_add"]');
    if (storeOrderOpt && IS_PORTAL_EMBEDDED) {
      storeOrderOpt.hidden = true;
      storeOrderOpt.disabled = true;
    }
  }

  function renderKpis(snap) {
    const { kpi } = snap;
    $("kpiGrid").innerHTML = `
      <div class="card kpi-card accent-teal">
        <div class="kpi-top">
          <span>현재 총 재고 수량</span>
          <span>📦</span>
        </div>
        <div class="kpi-val is-teal tabular-nums">${formatNumber(kpi.totalCurrentStock)}장</div>
        <span class="kpi-sub">재고 보유 ${kpi.inStockDesignCount}/${kpi.designCount} 디자인 · 평가액 ${formatMoney(kpi.totalStockValue)}</span>
      </div>

      <div class="card kpi-card accent-terra">
        <div class="kpi-top">
          <span>공장 생산 남는 수량</span>
          <span>🏭</span>
        </div>
        <div class="kpi-val is-terra tabular-nums">+${formatNumber(kpi.totalFactoryLeftover)}장</div>
        <span class="kpi-sub">공장생산 ${formatNumber(kpi.totalFactoryProduced)} − 발주 ${formatNumber(kpi.totalOrdered)} (자동 ${formatNumber(kpi.totalFactorySurplusAuto)} · 직접 ${formatNumber(kpi.totalExtraSurplusManual)})</span>
      </div>

      <div class="card kpi-card accent-rose">
        <div class="kpi-top">
          <span>신상 자동연동 디자인</span>
          <span>✨</span>
        </div>
        <div class="kpi-val is-rose tabular-nums">${formatNumber(kpi.designCount)}종</div>
        <span class="kpi-sub">신상 연동 ${kpi.newArrivalSyncedCount}종 · 전체 ${kpi.colorSkuCount}개 컬러 SKU</span>
      </div>

      <div class="card kpi-card accent-green">
        <div class="kpi-top">
          <span>최근 생산일자</span>
          <span>📅</span>
        </div>
        <div class="kpi-val is-green tabular-nums" style="font-size:19px;">${kpi.latestProductionDate || "미생산"}</div>
        <span class="kpi-sub">누적 생산 기록 ${kpi.totalProductionBatches}회 ${kpi.latestProductionDate ? `· ${diffDaysFromToday(kpi.latestProductionDate) === 0 ? "오늘 생산됨" : `${diffDaysFromToday(kpi.latestProductionDate)}일 전`}` : ""}</span>
      </div>

      <div class="card kpi-card accent-amber">
        <div class="kpi-top">
          <span>재고 · 생산 알림</span>
          <span>🔔</span>
        </div>
        <div class="kpi-val tabular-nums" style="font-size:18px;">
          부족주의 <span style="color:var(--amber);">${kpi.lowStockSkuCount}</span> · 품절 <span style="color:var(--tx-muted);">${kpi.zeroStockSkuCount}</span>
        </div>
        <span class="kpi-sub">공장 생산부족(미완료) ${kpi.shortageSkuCount}개 컬러</span>
      </div>
    `;
  }

  function renderDesignView(snap, filteredDesigns) {
    if (filteredDesigns.length === 0) {
      return `
        <div class="card empty-state">
          <strong>조건에 맞는 디자인이 없습니다.</strong>
          검색어나 필터를 초기화하거나, 상단 <strong>[✨ 신상 추가 테스트]</strong>로 새 디자인을 등록해 보세요.
        </div>
      `;
    }

    if (!ui.selectedDesignKey || !filteredDesigns.some((d) => d.key === ui.selectedDesignKey)) {
      ui.selectedDesignKey = filteredDesigns[0].key;
    }

    const selected = filteredDesigns.find((d) => d.key === ui.selectedDesignKey) || filteredDesigns[0];

    const stripHtml = filteredDesigns
      .map((d) => {
        const isActive = d.key === selected.key;
        const isFlash = ui.flashDesignKey === d.key;
        const stockPillCls =
          d.currentStock > 10 ? "has-stock" : d.currentStock > 0 ? "low-stock" : "zero-stock";

        const cardThumbHtml = d.mainPhoto
          ? `<div class="dt-thumb"><img src="${d.mainPhoto}" alt="${escapeHtml(d.name)}" loading="lazy" decoding="async" /></div>`
          : `<div class="dt-thumb is-empty"><span>${getDesignIcon(d.name)}</span></div>`;

        return `
          <div
            class="design-tab-card has-thumb ${isActive ? "active" : ""} ${isFlash ? "is-new-flash" : ""}"
            role="tab"
            tabindex="0"
            aria-selected="${isActive}"
            data-select-design="${escapeHtml(d.key)}"
          >
            ${cardThumbHtml}
            <div class="dt-body">
              <div class="dt-top">
                <div class="dt-code-group">
                  <span class="dt-code mono">${escapeHtml(d.styleCode || "DESIGN")}</span>
                </div>
                ${
                  d.isRecentlySynced
                    ? `<span class="new-sync-tag">✨ 신상 자동반영</span>`
                    : d.fromNewArrival
                    ? `<span class="pill pill-rose" style="font-size:10px;padding:1px 6px;">신상연동</span>`
                    : ""
                }
              </div>
              <div class="dt-name" title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</div>
              <div class="dt-meta-row">
                <span>${d.colorCount}컬러 · 생산 ${d.productionCount}회</span>
                <span class="mono">${d.latestProductionDate ? `📅 ${d.latestProductionDate.slice(5)}` : "미생산"}</span>
              </div>
              <div class="dt-bottom">
                <span class="stock-pill tabular-nums ${stockPillCls}">재고 ${formatNumber(d.currentStock)}장</span>
                ${
                  d.totalFactoryLeftover > 0
                    ? `<span class="surplus-mini-tag tabular-nums">남는 +${formatNumber(d.totalFactoryLeftover)}</span>`
                    : d.totalFactoryShortage > 0
                    ? `<span style="font-size:11px;font-weight:800;color:var(--red);">생산부족 -${formatNumber(d.totalFactoryShortage)}</span>`
                    : `<span style="font-size:11px;color:var(--tx-muted);">잔여 0</span>`
                }
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const thumbHtml = selected.mainPhoto
      ? `<img src="${selected.mainPhoto}" alt="${escapeHtml(selected.name)}" />`
      : `<span>${getDesignIcon(selected.name)}</span>`;

    const colorRowsHtml = selected.colors
      .map((c) => {
        const theme = getColorTheme(c.color, c.customHex);
        const stockCls = c.status === "in_stock" ? "ok" : c.status === "low_stock" ? "low" : "zero";

        let surplusHtml = `<span class="surplus-badge is-zero tabular-nums">0장</span>`;
        if (c.totalFactoryLeftover > 0) {
          const detailParts = [];
          if (c.factorySurplusAuto > 0) detailParts.push(`자동 ${formatNumber(c.factorySurplusAuto)}`);
          if (c.extraSurplusManual > 0) detailParts.push(`직접 ${formatNumber(c.extraSurplusManual)}`);
          surplusHtml = `
            <span class="surplus-badge is-plus tabular-nums">+${formatNumber(c.totalFactoryLeftover)}장</span>
            ${detailParts.length > 1 ? `<div style="font-size:10.5px;color:var(--tx-muted);margin-top:2px;">${detailParts.join(" + ")}</div>` : ""}
          `;
        } else if (c.factoryShortage > 0) {
          surplusHtml = `
            <span class="surplus-badge is-shortage tabular-nums">부족 -${formatNumber(c.factoryShortage)}장</span>
            <div style="font-size:10.5px;color:var(--tx-muted);margin-top:2px;">공장 작업중</div>
          `;
        }

        const manualText =
          c.netManualChange === 0
            ? `<span style="color:var(--tx-muted);">-</span>`
            : `<span class="tabular-nums" style="font-weight:800;color:${c.netManualChange > 0 ? "var(--green)" : "var(--blue)"};">
                 ${c.netManualChange > 0 ? "+" : ""}${formatNumber(c.netManualChange)}장
               </span>`;

        const prodDateHtml = c.latestProductionDate
          ? `
            <div class="prod-date-cell">
              <span class="prod-date-main mono">${escapeHtml(c.latestProductionDate)}</span>
              <div class="prod-date-sub">
                ${formatAgeBadge(c.latestProductionDate)}
                <span>총 ${c.productionCount}회</span>
              </div>
            </div>
          `
          : `<span style="color:var(--tx-muted);font-size:12px;">생산 기록 없음</span>`;

        return `
          <tr class="${c.currentStock === 0 ? "row-zero" : ""}">
            <td>
              <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                <span class="color-dot" style="background:${theme.hex};"></span>
                <span>${escapeHtml(c.color)}</span>
              </span>
            </td>
            <td>${prodDateHtml}</td>
            <td class="text-right tabular-nums" style="font-weight:800;">
              ${formatNumber(c.factoryProduced)}장
            </td>
            <td class="text-right tabular-nums" style="color:var(--tx-sub);font-weight:700;">
              ${formatNumber(c.totalOrdered)}장
              ${c.orderCount > 0 ? `<div style="font-size:10.5px;color:var(--tx-muted);">${c.orderCount}건 발주</div>` : ""}
            </td>
            <td class="text-right">${surplusHtml}</td>
            <td class="text-right">${manualText}</td>
            <td class="text-right">
              <span class="current-stock-display tabular-nums ${stockCls}">
                ${formatNumber(c.currentStock)}<span style="font-size:11.5px;font-weight:700;">장</span>
              </span>
            </td>
            <td>
              <div class="quick-counter-wrap">
                <button
                  type="button"
                  class="cnt-btn plus"
                  data-quick-surplus="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  data-qty="1"
                  title="공장 남는 수량 +1장 카운트"
                >+1</button>
                <button
                  type="button"
                  class="cnt-btn plus"
                  data-quick-surplus="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  data-qty="5"
                  title="공장 남는 수량 +5장 카운트"
                >+5</button>
                <button
                  type="button"
                  class="cnt-btn plus"
                  data-quick-surplus="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  data-qty="10"
                  title="공장 남는 수량 +10장 카운트"
                >+10</button>
                <button
                  type="button"
                  class="cnt-btn minus"
                  data-open-move="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  data-type="stock_out"
                  title="재고 출고 / 차감 입력"
                >출고</button>
                <button
                  type="button"
                  class="cnt-btn adjust"
                  data-open-move="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  data-type="adjust"
                  title="창고 실사 수량으로 바로 맞추기"
                >실사</button>
                <button
                  type="button"
                  class="cnt-btn"
                  data-open-detail="${escapeHtml(selected.key)}"
                  data-color="${escapeHtml(c.color)}"
                  title="생산일자별 상세 및 입출고 이력 보기"
                >📅 상세</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    const lotCardsHtml =
      selected.designBatches.length === 0
        ? `<div style="padding:14px 4px;font-size:12.5px;color:var(--tx-muted);">
             아직 등록된 공장 생산일자 기록이 없습니다. 우측 상단 <strong>[🏭 이 디자인 공장 생산 입력]</strong>을 눌러 생산일자와 생산/남는 수량을 기록해 보세요.
           </div>`
        : `<div class="lot-list">
            ${selected.designBatches
              .slice(0, 8)
              .map((pb) => {
                const theme = getColorTheme(pb.color);
                return `
                  <div class="lot-item">
                    <div class="lot-item-top">
                      <span class="lot-date mono">📅 ${escapeHtml(formatDateWithDow(pb.date))}</span>
                      <span class="lot-qty tabular-nums">+${formatNumber(pb.quantity)}장</span>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                      <span class="color-badge" style="padding:1px 8px;font-size:11px;background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                        <span class="color-dot" style="width:8px;height:8px;background:${theme.hex};"></span>
                        <span>${escapeHtml(pb.color)}</span>
                      </span>
                      <span class="pill ${pb.source === "factory" ? "pill-terra" : "pill-teal"}" style="font-size:10px;padding:1px 7px;">
                        ${escapeHtml(pb.sourceLabel)}
                      </span>
                    </div>
                    <div class="lot-memo">${escapeHtml(pb.memo || "메모 없음")} · 작업자: ${escapeHtml(pb.author)}</div>
                  </div>
                `;
              })
              .join("")}
          </div>`;

    return `
      <!-- 상단 가로 디자인 선택 바 -->
      <section class="card design-strip-card">
        <div class="design-strip-head">
          <div class="design-strip-title">
            <span>👕 디자인별 재고 리스트 (${filteredDesigns.length}종)</span>
            <span class="design-strip-sub">신상에 디자인을 추가하면 여기 자동으로 들어옵니다 · 클릭하여 색상별 생산일자·재고 확인</span>
          </div>
        </div>
        <div class="design-strip-list" role="tablist">
          ${stripHtml}
        </div>
      </section>

      <!-- 선택 디자인 상세 보드 -->
      <section class="detail-panel">
        <div class="card detail-header-card">
          <div class="dh-top">
            <div class="dh-identity">
              <div class="dh-thumb">${thumbHtml}</div>
              <div>
                <div class="dh-title-row">
                  <span class="pill pill-teal mono">${escapeHtml(selected.styleCode || "STYLE")}</span>
                  <span class="pill">${escapeHtml(selected.category)}</span>
                  ${selected.fromNewArrival ? `<span class="pill pill-rose">✨ 1번 신상 자동연동</span>` : ""}
                  <span class="pill pill-green">📅 최근 생산일: ${selected.latestProductionDate || "미생산"}</span>
                </div>
                <h2 class="dh-name">${escapeHtml(selected.name)}</h2>
                <div class="dh-sub">
                  <span>원단: <strong>${escapeHtml(selected.fabric || "미입력")}</strong></span>
                  <span>·</span>
                  <span>컬러: <strong>${selected.colorCount}색</strong></span>
                  <span>·</span>
                  <span>1벌 원가: <strong class="mono">${selected.unitCost > 0 ? formatMoney(selected.unitCost) : "-"}</strong></span>
                  <span>·</span>
                  <span>현재 재고 평가액: <strong class="mono" style="color:var(--teal);">${formatMoney(selected.stockValue)}</strong></span>
                </div>
              </div>
            </div>

            <div class="dh-actions">
              <button
                type="button"
                class="btn btn-terra btn-sm"
                data-open-factory-for="${escapeHtml(selected.key)}"
              >🏭 이 디자인 공장 생산·잔여 입력</button>
              <button
                type="button"
                class="btn btn-teal btn-sm"
                data-open-move="${escapeHtml(selected.key)}"
                data-color="${escapeHtml(selected.colors[0]?.color || "기본")}"
                data-type="stock_out"
              >📦 재고 입출고·실사</button>
            </div>
          </div>

          <!-- 4단 핵심 수량 수식 요약 -->
          <div class="formula-grid">
            <div class="formula-box">
              <div class="formula-label">
                <span>① 공장 누적 생산량</span>
                <span>🏭</span>
              </div>
              <div class="formula-value tabular-nums">${formatNumber(selected.totalProduced)}장</div>
              <div class="formula-desc">총 ${selected.productionCount}회 생산 · 최근 ${selected.latestProductionDate || "-"}</div>
            </div>

            <div class="formula-box">
              <div class="formula-label">
                <span>② 매장 총 발주량</span>
                <span>📋</span>
              </div>
              <div class="formula-value tabular-nums">${formatNumber(selected.totalOrdered)}장</div>
              <div class="formula-desc">${selected.totalFactoryShortage > 0 ? `아직 미작업 부족 ${formatNumber(selected.totalFactoryShortage)}장` : "매장 발주량 전량 생산 완료"}</div>
            </div>

            <div class="formula-box highlight-terra">
              <div class="formula-label">
                <span>③ 공장 남는 수량 (①−②+직접)</span>
                <span>➕</span>
              </div>
              <div class="formula-value tabular-nums">+${formatNumber(selected.totalFactoryLeftover)}장</div>
              <div class="formula-desc">자동 초과분 ${formatNumber(selected.totalFactorySurplusAuto)}장 + 직접 카운트 ${formatNumber(selected.totalExtraSurplusManual)}장</div>
            </div>

            <div class="formula-box highlight-teal">
              <div class="formula-label">
                <span>④ 현재 재고 수량</span>
                <span>📦</span>
              </div>
              <div class="formula-value tabular-nums">${formatNumber(selected.currentStock)}장</div>
              <div class="formula-desc">누적 출고/차감 ${formatNumber(selected.totalStockOut)}장 반영 완료</div>
            </div>
          </div>
        </div>

        <!-- 색상별 재고 & 남는 수량 카운트 테이블 -->
        <div class="card table-card">
          <div class="table-card-head">
            <div class="table-card-title">
              <span>🎨 색상별 생산일자 · 공장 남는 수량 · 현재 재고 현황</span>
              <span class="pill pill-soft">${selected.colorCount}개 색상</span>
            </div>
            <span style="font-size:11.5px;color:var(--tx-muted);">
              <strong>+1 / +5 / +10</strong> 버튼으로 공장에서 만들고 남은 여분을 바로 카운트할 수 있습니다
            </span>
          </div>
          <div class="tbl-wrap">
            <table class="inv-table">
              <thead>
                <tr>
                  <th>색상</th>
                  <th>최근 생산일자 (차수)</th>
                  <th class="text-right">공장 생산량</th>
                  <th class="text-right">매장 발주량</th>
                  <th class="text-right">공장 남는 수량</th>
                  <th class="text-right">입출고·보정</th>
                  <th class="text-right">현재 재고 수량</th>
                  <th class="text-right">남는 수량 빠른 카운트 / 관리</th>
                </tr>
              </thead>
              <tbody>
                ${colorRowsHtml}
              </tbody>
            </table>
          </div>
        </div>

        <!-- 이 디자인의 생산일자(Lot) 기록 -->
        <div class="card lot-strip-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13.5px;">📅 이 디자인의 생산일자별 생산·잔여 기록 (최신순)</strong>
            <span style="font-size:11.5px;color:var(--tx-muted);">공장 발주 대시보드 작업 기록 + 잔여 직접 카운트 통합</span>
          </div>
          ${lotCardsHtml}
        </div>
      </section>
    `;
  }

  function renderFullTableView(snap, filteredDesigns) {
    const allowedKeys = new Set(filteredDesigns.map((d) => d.key));
    let rows = snap.colorRows.filter((r) => allowedKeys.has(r.designKey));

    if (ui.stockStatus === "in_stock") rows = rows.filter((r) => r.currentStock > 0);
    if (ui.stockStatus === "surplus") rows = rows.filter((r) => r.totalFactoryLeftover > 0);
    if (ui.stockStatus === "low_stock") rows = rows.filter((r) => r.status === "low_stock");
    if (ui.stockStatus === "zero") rows = rows.filter((r) => r.currentStock === 0);
    if (ui.stockStatus === "shortage") rows = rows.filter((r) => r.factoryShortage > 0);

    rows = [...rows].sort((a, b) => {
      if (ui.sort === "stock-desc") return b.currentStock - a.currentStock;
      if (ui.sort === "surplus-desc") return b.totalFactoryLeftover - a.totalFactoryLeftover;
      if (ui.sort === "name-asc") return a.designName.localeCompare(b.designName, "ko");
      const da = a.latestProductionDate || "";
      const db = b.latestProductionDate || "";
      if (db !== da) return db.localeCompare(da);
      return b.currentStock - a.currentStock;
    });

    if (rows.length === 0) {
      return `<div class="card empty-state"><strong>조건에 맞는 재고 항목이 없습니다.</strong>필터를 변경해 확인해 주세요.</div>`;
    }

    const totalStock = rows.reduce((s, r) => s + r.currentStock, 0);
    const totalLeftover = rows.reduce((s, r) => s + r.totalFactoryLeftover, 0);

    return `
      <section class="card table-card">
        <div class="table-card-head">
          <div class="table-card-title">
            <span>📊 전체 디자인 × 색상 재고 리스트 (${rows.length}개 SKU)</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="pill pill-terra tabular-nums">공장 남는 수량 합계 +${formatNumber(totalLeftover)}장</span>
            <span class="pill pill-teal tabular-nums">현재 재고 합계 ${formatNumber(totalStock)}장</span>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="inv-table">
            <thead>
              <tr>
                <th>스타일코드</th>
                <th>디자인명</th>
                <th>색상</th>
                <th>최근 생산일자</th>
                <th class="text-right">공장 생산</th>
                <th class="text-right">매장 발주</th>
                <th class="text-right">공장 남는 수량</th>
                <th class="text-right">현재 재고 수량</th>
                <th class="text-right">빠른 카운트</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map((r) => {
                  const theme = getColorTheme(r.color, r.customHex);
                  const stockCls = r.status === "in_stock" ? "ok" : r.status === "low_stock" ? "low" : "zero";
                  return `
                    <tr class="${r.currentStock === 0 ? "row-zero" : ""}">
                      <td class="mono" style="font-weight:800;color:var(--tx-muted);white-space:nowrap;">${escapeHtml(r.styleCode || "-")}</td>
                      <td>
                        <button
                          type="button"
                          class="mini-link-btn"
                          style="border:none;padding:0;font-size:13px;font-weight:800;color:var(--tx-main);text-align:left;"
                          data-jump-design="${escapeHtml(r.designKey)}"
                        >
                          ${getDesignIcon(r.designName)} ${escapeHtml(r.designName)}
                        </button>
                      </td>
                      <td>
                        <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                          <span class="color-dot" style="background:${theme.hex};"></span>
                          <span>${escapeHtml(r.color)}</span>
                        </span>
                      </td>
                      <td class="mono" style="white-space:nowrap;">
                        ${
                          r.latestProductionDate
                            ? `<strong>${escapeHtml(r.latestProductionDate)}</strong> ${formatAgeBadge(r.latestProductionDate)}`
                            : `<span style="color:var(--tx-muted);">미생산</span>`
                        }
                      </td>
                      <td class="text-right tabular-nums">${formatNumber(r.factoryProduced)}장</td>
                      <td class="text-right tabular-nums" style="color:var(--tx-sub);">${formatNumber(r.totalOrdered)}장</td>
                      <td class="text-right tabular-nums">
                        ${
                          r.totalFactoryLeftover > 0
                            ? `<span class="surplus-badge is-plus">+${formatNumber(r.totalFactoryLeftover)}장</span>`
                            : r.factoryShortage > 0
                            ? `<span class="surplus-badge is-shortage">-${formatNumber(r.factoryShortage)}장</span>`
                            : `<span style="color:var(--tx-muted);">0장</span>`
                        }
                      </td>
                      <td class="text-right">
                        <span class="current-stock-display tabular-nums ${stockCls}">${formatNumber(r.currentStock)}장</span>
                      </td>
                      <td>
                        <div class="quick-counter-wrap">
                          <button type="button" class="cnt-btn plus" data-quick-surplus="${escapeHtml(r.designKey)}" data-color="${escapeHtml(r.color)}" data-qty="1">+1</button>
                          <button type="button" class="cnt-btn plus" data-quick-surplus="${escapeHtml(r.designKey)}" data-color="${escapeHtml(r.color)}" data-qty="5">+5</button>
                          <button type="button" class="cnt-btn minus" data-open-move="${escapeHtml(r.designKey)}" data-color="${escapeHtml(r.color)}" data-type="stock_out">출고</button>
                          <button type="button" class="cnt-btn" data-open-detail="${escapeHtml(r.designKey)}" data-color="${escapeHtml(r.color)}">상세</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderProductionHistoryView(snap) {
    // 좌측: 생산일자별 그룹핑
    const prodByDate = new Map();
    snap.allProductionEvents.forEach((ev) => {
      const dt = ev.date || "날짜미상";
      if (!prodByDate.has(dt)) prodByDate.set(dt, { date: dt, totalQty: 0, items: [] });
      const g = prodByDate.get(dt);
      g.totalQty += Number(ev.quantity || 0);
      g.items.push(ev);
    });
    const prodGroups = Array.from(prodByDate.values()).sort((a, b) => b.date.localeCompare(a.date));

    const prodHtml =
      prodGroups.length === 0
        ? `<div class="empty-state"><strong>생산일자 기록이 없습니다.</strong>공장 생산을 입력하면 날짜별로 자동 정리됩니다.</div>`
        : prodGroups
            .map(
              (g) => `
          <div class="timeline-date-group">
            <div class="tdg-head">
              <span class="tdg-date mono">📅 ${escapeHtml(formatDateWithDow(g.date))} ${formatAgeBadge(g.date)}</span>
              <span class="pill pill-terra tabular-nums">총 ${formatNumber(g.totalQty)}장 · ${g.items.length}건</span>
            </div>
            <div class="tdg-rows">
              ${g.items
                .map((it) => {
                  const theme = getColorTheme(it.color);
                  return `
                    <div class="tdg-row">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <strong style="font-size:12.5px;">${getDesignIcon(it.designName)} ${escapeHtml(it.designName)}</strong>
                        <span class="color-badge" style="padding:1px 8px;font-size:11px;background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                          <span class="color-dot" style="width:8px;height:8px;background:${theme.hex};"></span>
                          <span>${escapeHtml(it.color)}</span>
                        </span>
                        <span class="pill ${it.source === "factory" ? "pill-terra" : "pill-teal"}" style="font-size:10px;padding:1px 6px;">${escapeHtml(it.sourceLabel)}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-size:11.5px;color:var(--tx-muted);">${escapeHtml(it.memo || "-")} · ${escapeHtml(it.author)}</span>
                        <strong class="tabular-nums" style="color:var(--terra);font-size:13.5px;">+${formatNumber(it.quantity)}장</strong>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
            )
            .join("");

    // 우측: 재고 입출고 · 남는 수량 카운트 · 실사 로그
    const moves = [...(inventoryState.movements || [])].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );

    const movesHtml =
      moves.length === 0
        ? `<div class="empty-state"><strong>재고 입출고/카운트 기록이 없습니다.</strong>+1/+5 버튼이나 출고·실사 기능을 사용하면 여기에 기록됩니다.</div>`
        : moves
            .map((mv) => {
              const meta = MOVE_TYPE_META[mv.type] || { label: mv.type, short: mv.type };
              const deltaNum = Number(mv.delta ?? (meta.sign * Number(mv.qty || 0)));
              const theme = getColorTheme(mv.color);
              return `
                <div class="timeline-date-group" style="padding:10px 14px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <span class="move-badge ${escapeHtml(mv.type)}">${escapeHtml(meta.short)}</span>
                      <strong style="font-size:12.5px;">${escapeHtml(mv.designName)}</strong>
                      <span class="color-badge" style="padding:1px 7px;font-size:11px;background:${theme.bg};color:${theme.text};border-color:${theme.border};">
                        <span class="color-dot" style="width:7px;height:7px;background:${theme.hex};"></span>
                        <span>${escapeHtml(mv.color)}</span>
                      </span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <strong class="tabular-nums" style="font-size:13.5px;color:${deltaNum >= 0 ? "var(--teal)" : "var(--blue)"};">
                        ${deltaNum >= 0 ? "+" : ""}${formatNumber(deltaNum)}장
                      </strong>
                      <button type="button" class="btn btn-xs btn-danger-soft" data-delete-movement="${escapeHtml(mv.id)}" title="이 기록 취소">취소</button>
                    </div>
                  </div>
                  <div style="margin-top:4px;font-size:11.5px;color:var(--tx-muted);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <span>${escapeHtml(mv.memo || "-")}</span>
                    <span class="mono">${escapeHtml(mv.productionDate ? `생산일 ${mv.productionDate}` : mv.date || "-")} · ${escapeHtml(mv.author || "-")}</span>
                  </div>
                </div>
              `;
            })
            .join("");

    return `
      <section class="history-split">
        <div class="card table-card">
          <div class="table-card-head">
            <div class="table-card-title">📅 생산일자별 공장 생산 · 잔여 기록 (${snap.allProductionEvents.length}건)</div>
          </div>
          <div>${prodHtml}</div>
        </div>

        <div class="card table-card">
          <div class="table-card-head">
            <div class="table-card-title">📦 재고 입출고 · 잔여 카운트 · 실사 이력 (${moves.length}건)</div>
          </div>
          <div>${movesHtml}</div>
        </div>
      </section>
    `;
  }

  function renderAll() {
    const snap = computeInventorySnapshot();
    const filteredDesigns = getFilteredAndSortedDesigns(snap);

    renderHeaderState();
    renderKpis(snap);

    document.querySelectorAll(".view-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === ui.view);
    });

    const clearBtn = $("clearSearchBtn");
    if (clearBtn) clearBtn.hidden = !ui.search.trim();

    const container = $("viewContainer");
    if (ui.view === "design") {
      container.innerHTML = renderDesignView(snap, filteredDesigns);
    } else if (ui.view === "table") {
      container.innerHTML = renderFullTableView(snap, filteredDesigns);
    } else {
      container.innerHTML = renderProductionHistoryView(snap);
    }

    // 1회성 플래시 클래스 해제 타이머
    if (ui.flashDesignKey) {
      setTimeout(() => {
        ui.flashDesignKey = null;
      }, 1800);
    }
  }

  // =========================================================================
  // 8. 인터랙션 핸들러 (신상 자동반영 테스트 / 공장 생산·남는 수량 / 빠른 카운트 / 모달)
  // =========================================================================
  function openModal(id) {
    const el = $(id);
    if (el) el.hidden = false;
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.hidden = true;
  }

  // 빠른 공장 남는 수량 카운트 (+1 / +5 / +10)
  function addQuickSurplus(designKey, color, qty) {
    const snap = computeInventorySnapshot();
    const d = snap.designByKey.get(designKey);
    if (!d) return;
    const today = getTodayLocal();
    const author = getActiveAuthor();

    inventoryState.movements.unshift({
      id: generateId("mv"),
      designKey: d.key,
      designName: d.name,
      color,
      type: "surplus_in",
      qty: Number(qty),
      delta: Number(qty),
      date: today,
      productionDate: today,
      memo: `공장 제작 후 남는 수량 빠른 카운트 (+${qty}장)`,
      author,
      createdAt: Date.now(),
    });
    saveInventoryState();
    renderAll();
    showToast(`➕ [${d.name} · ${color}] 공장 남는 수량 +${qty}장 카운트 완료! (생산일 ${today})`);
  }

  // 모달 1: 신상 추가 테스트
  function openSimNewArrivalModal() {
    const form = $("simNewArrivalForm");
    form.reset();
    const nextIdx = newArrivalsCache.length + 1;
    const now = new Date();
    const code = `LM-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}-${String(nextIdx).padStart(2, "0")}`;
    $("naStyleCodeInput").placeholder = `예: ${code} (비우면 자동생성)`;
    openModal("simNewArrivalModal");
    setTimeout(() => $("naNameInput").focus(), 40);
  }

  function handleSimNewArrivalSubmit(e) {
    e.preventDefault();
    const name = String($("naNameInput").value || "").trim();
    if (!name) return;

    const now = new Date();
    const nextIdx = newArrivalsCache.length + 1;
    const styleCode =
      String($("naStyleCodeInput").value || "").trim() ||
      `LM-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}-${String(nextIdx).padStart(2, "0")}`;
    const category = $("naCategorySelect").value || "블라우스/상의";
    const colorRaw = String($("naColorsInput").value || "").trim();
    const colorNames = Array.from(
      new Set(
        colorRaw
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
      )
    );
    const finalColors = colorNames.length > 0 ? colorNames : ["블랙", "화이트"];
    const fabric = String($("naFabricInput").value || "").trim();
    const unitCost = Math.max(0, Number($("naUnitCostInput").value || 0));
    const author = getActiveAuthor();

    const newId = generateId("na");
    const newItem = {
      id: newId,
      linkedGarmentId: newId,
      styleCode,
      name,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      season: `${String(now.getFullYear()).slice(2)} ${now.getMonth() + 1 >= 2 && now.getMonth() + 1 <= 7 ? "SS" : "FW"}`,
      category,
      stage: 1,
      fabric,
      sizes: "FREE",
      unitCost,
      author,
      updatedAt: getTodayLocal(),
      createdAt: Date.now(),
      colors: finalColors.map((cn) => ({
        name: cn,
        hex: getColorTheme(cn).hex,
        confirmed: true,
        photos: { front: null, back: null, side: null },
      })),
    };

    newArrivalsCache.unshift(newItem);
    savePreviewNewArrivals();

    // 공장 발주 대시보드 디자인 목록에도 자동 동기화 (통합 브릿지와 동일 동작)
    factoryStateCache.designs.unshift({
      id: `design_${newId}`,
      linkedGarmentId: newId,
      name,
      code: styleCode,
      defaultColors: [...finalColors],
    });
    saveFactoryState();

    ui.recentAutoSyncedKeys.add(newId);
    ui.flashDesignKey = newId;
    ui.selectedDesignKey = newId;
    ui.view = "design";

    closeModal("simNewArrivalModal");
    renderAll();
    showToast(`✨ 신상 '${name}' (${finalColors.length}컬러) 추가 → 재고 보드에 자동 등록되었습니다!`);
  }

  // 모달 2: 공장 생산 & 남는 수량 입력
  function populateFactoryModalColors(designKey) {
    const snap = computeInventorySnapshot();
    const d = snap.designByKey.get(designKey);
    const colorSel = $("fpColorSelect");
    if (!d || !colorSel) return;
    colorSel.innerHTML = d.colors
      .map((c) => `<option value="${escapeHtml(c.color)}">${escapeHtml(c.color)} (현재재고 ${c.currentStock}장)</option>`)
      .join("");
    updateFactoryModalLiveCalc();
  }

  function updateFactoryModalLiveCalc() {
    const snap = computeInventorySnapshot();
    const dKey = $("fpDesignSelect").value;
    const color = $("fpColorSelect").value;
    const mode = $("fpModeSelect").value;
    const qty = Math.max(0, Math.floor(Number($("fpQtyInput").value || 0)));

    const d = snap.designByKey.get(dKey);
    const c = d ? d.colors.find((x) => x.color === color) : null;
    if (!c) return;

    const labelEl = $("fpQtyLabel");
    if (mode === "factory_production") {
      labelEl.innerHTML = `이번 공장 생산 수량 (장) <span class="req">*</span>`;
    } else if (mode === "direct_surplus") {
      labelEl.innerHTML = `공장 제작 후 남는 수량 (장) <span class="req">*</span>`;
    } else {
      labelEl.innerHTML = `매장 발주 추가 수량 (장) <span class="req">*</span>`;
    }

    $("fpLiveSummary").innerHTML = `
      <div class="lcb-item">
        <span class="lcb-label">기존 공장 생산량</span>
        <span class="lcb-val tabular-nums">${formatNumber(c.factoryProduced)}장</span>
      </div>
      <div class="lcb-item">
        <span class="lcb-label">기존 매장 발주량</span>
        <span class="lcb-val tabular-nums">${formatNumber(c.totalOrdered)}장</span>
      </div>
      <div class="lcb-item">
        <span class="lcb-label">현재 공장 남는 수량</span>
        <span class="lcb-val tabular-nums" style="color:var(--terra);">+${formatNumber(c.totalFactoryLeftover)}장</span>
      </div>
      <div class="lcb-item">
        <span class="lcb-label">현재 재고 수량</span>
        <span class="lcb-val tabular-nums" style="color:var(--teal);">${formatNumber(c.currentStock)}장</span>
      </div>
    `;

    let nextProduced = c.factoryProduced;
    let nextOrdered = c.totalOrdered;
    let nextExtra = c.extraSurplusManual;

    if (mode === "factory_production") nextProduced += qty;
    else if (mode === "direct_surplus") nextExtra += qty;
    else if (mode === "store_order_add") nextOrdered += qty;

    const nextAutoSurplus = Math.max(0, nextProduced - nextOrdered);
    const nextTotalLeftover = nextAutoSurplus + nextExtra;
    const nextStock = Math.max(0, nextTotalLeftover + c.netManualChange);
    const deltaStock = nextStock - c.currentStock;

    $("fpPreviewAfter").innerHTML = `
      반영 후 예상 → 공장 생산 <strong>${formatNumber(nextProduced)}장</strong> · 매장 발주 <strong>${formatNumber(nextOrdered)}장</strong>
      → 공장 남는 수량 <strong>+${formatNumber(nextTotalLeftover)}장</strong>
      · 현재 재고 <strong>${formatNumber(nextStock)}장</strong> (${deltaStock >= 0 ? "+" : ""}${formatNumber(deltaStock)}장)
    `;
  }

  function openFactoryProdModal(preselectDesignKey = null) {
    const snap = computeInventorySnapshot();
    if (snap.designs.length === 0) {
      showToast("먼저 신상 디자인을 등록해 주세요.");
      return;
    }
    const designSel = $("fpDesignSelect");
    designSel.innerHTML = snap.designs
      .map((d) => `<option value="${escapeHtml(d.key)}">${escapeHtml(d.name)} (${escapeHtml(d.styleCode || "-")})</option>`)
      .join("");

    const targetKey = preselectDesignKey || ui.selectedDesignKey || snap.designs[0].key;
    if (snap.designByKey.has(targetKey)) designSel.value = targetKey;

    $("fpDateInput").value = getTodayLocal();
    $("fpModeSelect").value = "factory_production";
    $("fpQtyInput").value = "50";
    $("fpMemoInput").value = "";
    $("fpAuthorText").textContent = getActiveAuthor();

    populateFactoryModalColors(designSel.value);
    openModal("factoryProdModal");
  }

  function ensureFactoryDesignRecord(d) {
    let fd =
      factoryStateCache.designs.find(
        (x) => x.id === d.factoryDesignId || x.linkedGarmentId === d.key || normName(x.name) === normName(d.name)
      ) || null;
    if (!fd) {
      fd = {
        id: `design_${d.key}`,
        linkedGarmentId: d.key,
        name: d.name,
        code: d.styleCode || "",
        defaultColors: d.colors.map((c) => c.color),
      };
      factoryStateCache.designs.push(fd);
    }
    return fd;
  }

  function handleFactoryProdSubmit(e) {
    e.preventDefault();
    const snap = computeInventorySnapshot();
    const dKey = $("fpDesignSelect").value;
    const color = $("fpColorSelect").value;
    const date = $("fpDateInput").value || getTodayLocal();
    const mode = $("fpModeSelect").value;
    const qty = Math.max(1, Math.floor(Number($("fpQtyInput").value || 0)));
    const memo = String($("fpMemoInput").value || "").trim();
    const author = getActiveAuthor();

    const d = snap.designByKey.get(dKey);
    if (!d) return;

    if (mode === "factory_production") {
      const fd = ensureFactoryDesignRecord(d);
      if (!fd.defaultColors.includes(color)) fd.defaultColors.push(color);
      factoryStateCache.dailyWorkLogs.push({
        id: generateId("dwl"),
        date,
        designId: fd.id,
        color,
        quantity: qty,
        memo: memo || `${date} 공장 생산 완료`,
        author,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      saveFactoryState();
      showToast(`🏭 [${d.name} · ${color}] ${date} 공장 생산 +${formatNumber(qty)}장 반영 완료!`);
    } else if (mode === "direct_surplus") {
      inventoryState.movements.unshift({
        id: generateId("mv"),
        designKey: d.key,
        designName: d.name,
        color,
        type: "surplus_in",
        qty,
        delta: qty,
        date,
        productionDate: date,
        memo: memo || `${date} 공장 제작 후 남는 수량 직접 카운트`,
        author,
        createdAt: Date.now(),
      });
      saveInventoryState();
      showToast(`➕ [${d.name} · ${color}] 생산일 ${date} · 남는 수량 +${formatNumber(qty)}장 카운트 완료!`);
    } else if (mode === "store_order_add") {
      const fd = ensureFactoryDesignRecord(d);
      const storeId = factoryStateCache.stores[0]?.id || "store-1";
      factoryStateCache.orders.push({
        id: generateId("fo"),
        storeId,
        designId: fd.id,
        orderDate: date,
        color,
        quantity: qty,
        memo: memo || "매장 발주 추가 테스트",
        author,
        createdAt: Date.now(),
      });
      saveFactoryState();
      showToast(`📋 [${d.name} · ${color}] 매장 발주 +${formatNumber(qty)}장 반영 (남는 수량 자동 재계산)`);
    }

    ui.selectedDesignKey = d.key;
    closeModal("factoryProdModal");
    renderAll();
  }

  // 모달 3: 재고 입출고 / 실사 보정
  function openStockMoveModal(designKey, colorName, defaultType = "stock_out") {
    const snap = computeInventorySnapshot();
    const d = snap.designByKey.get(designKey);
    if (!d) return;
    const c = d.colors.find((x) => x.color === colorName) || d.colors[0];
    if (!c) return;

    $("smDesignKey").value = d.key;
    $("smColorName").value = c.color;
    $("smTypeSelect").value = defaultType;
    $("smDateInput").value = getTodayLocal();
    $("smQtyInput").value = defaultType === "adjust" ? String(c.currentStock) : "5";
    $("smMemoInput").value = "";
    $("smAuthorText").textContent = getActiveAuthor();

    const theme = getColorTheme(c.color, c.customHex);
    $("smTargetHeader").innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>${getDesignIcon(d.name)} ${escapeHtml(d.name)}</strong>
        <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
          <span class="color-dot" style="background:${theme.hex};"></span>
          <span>${escapeHtml(c.color)}</span>
        </span>
      </div>
      <span class="pill pill-teal tabular-nums">현재 재고 ${formatNumber(c.currentStock)}장</span>
    `;

    updateStockMovePreview();
    openModal("stockMoveModal");
    setTimeout(() => $("smQtyInput").focus(), 40);
  }

  function updateStockMovePreview() {
    const snap = computeInventorySnapshot();
    const dKey = $("smDesignKey").value;
    const color = $("smColorName").value;
    const type = $("smTypeSelect").value;
    const qty = Math.max(0, Math.floor(Number($("smQtyInput").value || 0)));

    const d = snap.designByKey.get(dKey);
    const c = d ? d.colors.find((x) => x.color === color) : null;
    if (!c) return;

    $("smDateLabel").innerHTML =
      type === "surplus_in"
        ? `생산일자 <span class="req">*</span>`
        : `변동일자 <span class="req">*</span>`;
    $("smQtyLabel").innerHTML =
      type === "adjust"
        ? `실제 창고 재고 수량 (장) <span class="req">*</span>`
        : `변동 수량 (장) <span class="req">*</span>`;

    let nextStock = c.currentStock;
    let delta = 0;
    if (type === "surplus_in" || type === "stock_in") {
      delta = qty;
      nextStock = c.currentStock + qty;
    } else if (type === "stock_out" || type === "defect_out") {
      delta = -qty;
      nextStock = Math.max(0, c.currentStock - qty);
    } else if (type === "adjust") {
      delta = qty - c.currentStock;
      nextStock = qty;
    }

    $("smAfterPreview").innerHTML = `
      현재 재고 <strong>${formatNumber(c.currentStock)}장</strong>
      → 반영 후 <strong>${formatNumber(nextStock)}장</strong>
      (${delta >= 0 ? "+" : ""}${formatNumber(delta)}장)
    `;
  }

  function handleStockMoveSubmit(e) {
    e.preventDefault();
    const snap = computeInventorySnapshot();
    const dKey = $("smDesignKey").value;
    const color = $("smColorName").value;
    const type = $("smTypeSelect").value;
    const date = $("smDateInput").value || getTodayLocal();
    const qty = Math.max(0, Math.floor(Number($("smQtyInput").value || 0)));
    const memo = String($("smMemoInput").value || "").trim();
    const author = getActiveAuthor();

    const d = snap.designByKey.get(dKey);
    const c = d ? d.colors.find((x) => x.color === color) : null;
    if (!d || !c) return;

    if (type !== "adjust" && qty <= 0) {
      showToast("수량은 1장 이상 입력해 주세요.");
      return;
    }

    let delta = 0;
    if (type === "surplus_in" || type === "stock_in") delta = qty;
    else if (type === "stock_out" || type === "defect_out") delta = -qty;
    else if (type === "adjust") delta = qty - c.currentStock;

    inventoryState.movements.unshift({
      id: generateId("mv"),
      designKey: d.key,
      designName: d.name,
      color: c.color,
      type,
      qty: type === "adjust" ? Math.abs(delta) : qty,
      delta,
      date,
      productionDate: type === "surplus_in" ? date : null,
      memo:
        memo ||
        (type === "adjust"
          ? `창고 실사 수량 맞춤 (${c.currentStock}장 → ${qty}장)`
          : MOVE_TYPE_META[type]?.label || "재고 변동"),
      author,
      createdAt: Date.now(),
    });

    saveInventoryState();
    closeModal("stockMoveModal");
    renderAll();
    showToast(`✓ [${d.name} · ${c.color}] 재고 반영 완료 (${delta >= 0 ? "+" : ""}${formatNumber(delta)}장)`);
  }

  // 모달 4: 색상별 생산일자(Lot) · 입출고 상세 모달
  function openColorDetailModal(designKey, colorName) {
    const snap = computeInventorySnapshot();
    const d = snap.designByKey.get(designKey);
    if (!d) return;
    const c = d.colors.find((x) => x.color === colorName);
    if (!c) return;

    const theme = getColorTheme(c.color, c.customHex);
    $("cdTitle").textContent = `${d.name} · ${c.color} 생산일자 및 재고 상세`;

    const prodRows =
      c.productionBatches.length === 0
        ? `<div class="empty-state" style="padding:18px;">등록된 생산일자 기록이 없습니다.</div>`
        : `<table class="inv-table">
            <thead>
              <tr>
                <th>생산일자</th>
                <th>구분</th>
                <th class="text-right">생산/잔여 수량</th>
                <th>메모</th>
                <th>작업자</th>
              </tr>
            </thead>
            <tbody>
              ${c.productionBatches
                .map(
                  (pb) => `
                <tr>
                  <td class="mono"><strong>${escapeHtml(pb.date)}</strong> ${formatAgeBadge(pb.date)}</td>
                  <td><span class="pill ${pb.source === "factory" ? "pill-terra" : "pill-teal"}">${escapeHtml(pb.sourceLabel)}</span></td>
                  <td class="text-right tabular-nums" style="font-weight:800;color:var(--terra);">+${formatNumber(pb.quantity)}장</td>
                  <td>${escapeHtml(pb.memo || "-")}</td>
                  <td>${escapeHtml(pb.author || "-")}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>`;

    const mvRows =
      c.movements.length === 0
        ? `<div class="empty-state" style="padding:18px;">별도 재고 입출고/실사 기록이 없습니다.</div>`
        : `<table class="inv-table">
            <thead>
              <tr>
                <th>일자</th>
                <th>유형</th>
                <th class="text-right">변동 수량</th>
                <th>사유 / 메모</th>
                <th>작업자</th>
              </tr>
            </thead>
            <tbody>
              ${c.movements
                .slice()
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                .map((mv) => {
                  const meta = MOVE_TYPE_META[mv.type] || { short: mv.type };
                  const delta = Number(mv.delta || 0);
                  return `
                    <tr>
                      <td class="mono">${escapeHtml(mv.productionDate || mv.date || "-")}</td>
                      <td><span class="move-badge ${escapeHtml(mv.type)}">${escapeHtml(meta.short)}</span></td>
                      <td class="text-right tabular-nums" style="font-weight:800;color:${delta >= 0 ? "var(--teal)" : "var(--blue)"};">
                        ${delta >= 0 ? "+" : ""}${formatNumber(delta)}장
                      </td>
                      <td>${escapeHtml(mv.memo || "-")}</td>
                      <td>${escapeHtml(mv.author || "-")}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>`;

    $("cdBody").innerHTML = `
      <div class="target-summary-bar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="color-badge" style="background:${theme.bg};color:${theme.text};border-color:${theme.border};">
            <span class="color-dot" style="background:${theme.hex};"></span>
            <span>${escapeHtml(c.color)}</span>
          </span>
          <span class="pill">최근 생산일: <strong class="mono">${c.latestProductionDate || "미생산"}</strong></span>
          <span class="pill">최초 생산일: <strong class="mono">${c.firstProductionDate || "-"}</strong></span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="pill pill-terra tabular-nums">공장 남는 수량 +${formatNumber(c.totalFactoryLeftover)}장</span>
          <span class="pill pill-teal tabular-nums">현재 재고 ${formatNumber(c.currentStock)}장</span>
        </div>
      </div>

      <div class="live-calc-box">
        <div class="lcb-item">
          <span class="lcb-label">공장 총 생산량</span>
          <span class="lcb-val tabular-nums">${formatNumber(c.factoryProduced)}장</span>
        </div>
        <div class="lcb-item">
          <span class="lcb-label">매장 발주량</span>
          <span class="lcb-val tabular-nums">${formatNumber(c.totalOrdered)}장</span>
        </div>
        <div class="lcb-item">
          <span class="lcb-label">공장 남는 수량 (자동+직접)</span>
          <span class="lcb-val tabular-nums" style="color:var(--terra);">+${formatNumber(c.totalFactoryLeftover)}장</span>
        </div>
        <div class="lcb-item">
          <span class="lcb-label">현재 창고 재고</span>
          <span class="lcb-val tabular-nums" style="color:var(--teal);">${formatNumber(c.currentStock)}장</span>
        </div>
      </div>

      <div>
        <h3 style="font-size:13px;font-weight:800;margin-bottom:6px;">📅 생산일자별 생산·잔여 배치 (${c.productionBatches.length}건)</h3>
        <div class="card tbl-wrap">${prodRows}</div>
      </div>

      <div>
        <h3 style="font-size:13px;font-weight:800;margin-bottom:6px;">📦 재고 입출고 · 카운트 · 실사 기록 (${c.movements.length}건)</h3>
        <div class="card tbl-wrap">${mvRows}</div>
      </div>
    `;

    openModal("colorDetailModal");
  }

  // 엑셀(CSV) 내보내기
  function exportInventoryCsv() {
    const snap = computeInventorySnapshot();
    const header = [
      "스타일코드",
      "디자인명",
      "카테고리",
      "색상",
      "최근생산일자",
      "생산차수",
      "공장생산량",
      "매장발주량",
      "공장남는수량(자동)",
      "공장잔여직접카운트",
      "기타입고",
      "출고/차감",
      "실사보정",
      "현재재고수량",
      "1벌원가",
      "현재재고평가액",
    ];
    const lines = [header.join(",")];

    snap.colorRows.forEach((r) => {
      const cols = [
        r.styleCode || "",
        r.designName,
        r.category,
        r.color,
        r.latestProductionDate || "미생산",
        r.productionCount,
        r.factoryProduced,
        r.totalOrdered,
        r.factorySurplusAuto,
        r.extraSurplusManual,
        r.stockInManual,
        r.stockOutTotal,
        r.adjustDelta,
        r.currentStock,
        r.unitCost,
        r.stockValue,
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
      lines.push(cols.join(","));
    });

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LUMIE_재고현황_${getTodayLocal()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("📥 엑셀(CSV) 재고 현황표가 다운로드되었습니다.");
  }

  // A4 인쇄
  function printInventorySheet() {
    const snap = computeInventorySnapshot();
    $("printSheet").innerHTML = `
      <div class="ps-header">
        <div>
          <div class="ps-title">LUMIE 디자인별 재고 · 공장 잔여 현황표</div>
          <div class="ps-meta">출력일시: ${getTodayLocal()} ${getNowTimeShort()} · 작업자: ${escapeHtml(getActiveAuthor())}</div>
        </div>
        <div class="ps-meta" style="text-align:right;">
          전체 ${snap.kpi.designCount}디자인 (${snap.kpi.colorSkuCount}색상) · 총 현재재고 <strong>${formatNumber(snap.kpi.totalCurrentStock)}장</strong> · 공장 남는수량 <strong>+${formatNumber(snap.kpi.totalFactoryLeftover)}장</strong>
        </div>
      </div>
      <table class="ps-table">
        <thead>
          <tr>
            <th>스타일코드</th>
            <th>디자인명</th>
            <th>색상</th>
            <th>최근 생산일자</th>
            <th class="text-right">공장 생산</th>
            <th class="text-right">매장 발주</th>
            <th class="text-right">공장 남는 수량</th>
            <th class="text-right">현재 재고</th>
          </tr>
        </thead>
        <tbody>
          ${snap.colorRows
            .map(
              (r) => `
            <tr>
              <td class="mono">${escapeHtml(r.styleCode || "-")}</td>
              <td>${escapeHtml(r.designName)}</td>
              <td>${escapeHtml(r.color)}</td>
              <td class="mono">${escapeHtml(r.latestProductionDate || "미생산")}</td>
              <td class="text-right mono">${formatNumber(r.factoryProduced)}장</td>
              <td class="text-right mono">${formatNumber(r.totalOrdered)}장</td>
              <td class="text-right mono">${r.totalFactoryLeftover > 0 ? `+${formatNumber(r.totalFactoryLeftover)}장` : "0장"}</td>
              <td class="text-right mono"><strong>${formatNumber(r.currentStock)}장</strong></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
    window.print();
  }

  // =========================================================================
  // 9. 이벤트 바인딩 & 실시간 크로스-모듈 리스너
  // =========================================================================
  function bindEvents() {
    // 작업자 전환
    $("authorSeg")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-author]");
      if (!btn) return;
      inventoryState.activeAuthor = btn.dataset.author;
      saveInventoryState();
      renderHeaderState();
      showToast(`👤 작업자가 '${inventoryState.activeAuthor}'(으)로 전환되었습니다.`);
    });

    // 상단 액션 버튼
    $("openSimNewArrivalBtn")?.addEventListener("click", () => {
      if (IS_PORTAL_EMBEDDED && BRIDGE && typeof BRIDGE.requestOpenModule === "function") {
        BRIDGE.requestOpenModule("new-arrivals");
        return;
      }
      openSimNewArrivalModal();
    });
    $("openFactoryProdBtn")?.addEventListener("click", () => openFactoryProdModal());
    $("exportCsvBtn")?.addEventListener("click", exportInventoryCsv);
    $("printBtn")?.addEventListener("click", printInventorySheet);

    $("resetSampleBtn")?.addEventListener("click", () => {
      if (IS_PORTAL_EMBEDDED) return;
      if (!confirm("독립 확인용 샘플 데이터를 처음 상태로 초기화할까요?")) return;
      localStorage.removeItem(KEYS.NEW_ARRIVALS);
      localStorage.removeItem(KEYS.FACTORY);
      localStorage.removeItem(KEYS.INVENTORY);
      ui.recentAutoSyncedKeys.clear();
      ui.selectedDesignKey = null;
      loadAllSources();
      renderAll();
      showToast("🔄 샘플 데이터가 초기화되었습니다.");
    });

    // 뷰 전환 탭
    document.querySelectorAll(".view-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        ui.view = tab.dataset.view;
        renderAll();
      });
    });

    // 검색 / 필터 / 정렬
    $("globalSearchInput")?.addEventListener("input", (e) => {
      ui.search = e.target.value;
      renderAll();
    });
    $("clearSearchBtn")?.addEventListener("click", () => {
      ui.search = "";
      $("globalSearchInput").value = "";
      renderAll();
    });
    $("categoryFilter")?.addEventListener("change", (e) => {
      ui.category = e.target.value;
      renderAll();
    });
    $("stockStatusFilter")?.addEventListener("change", (e) => {
      ui.stockStatus = e.target.value;
      renderAll();
    });
    $("sortSelect")?.addEventListener("change", (e) => {
      ui.sort = e.target.value;
      renderAll();
    });

    // 동적 콘텐츠 이벤트 위임
    $("viewContainer")?.addEventListener("click", (e) => {
      const selDesign = e.target.closest("[data-select-design]");
      if (selDesign) {
        ui.selectedDesignKey = selDesign.dataset.selectDesign;
        renderAll();
        return;
      }

      const jumpDesign = e.target.closest("[data-jump-design]");
      if (jumpDesign) {
        ui.selectedDesignKey = jumpDesign.dataset.jumpDesign;
        ui.view = "design";
        renderAll();
        return;
      }

      const quickBtn = e.target.closest("[data-quick-surplus]");
      if (quickBtn) {
        addQuickSurplus(
          quickBtn.dataset.quickSurplus,
          quickBtn.dataset.color,
          Number(quickBtn.dataset.qty || 1)
        );
        return;
      }

      const moveBtn = e.target.closest("[data-open-move]");
      if (moveBtn) {
        openStockMoveModal(
          moveBtn.dataset.openMove,
          moveBtn.dataset.color,
          moveBtn.dataset.type || "stock_out"
        );
        return;
      }

      const detailBtn = e.target.closest("[data-open-detail]");
      if (detailBtn) {
        openColorDetailModal(detailBtn.dataset.openDetail, detailBtn.dataset.color);
        return;
      }

      const factoryForBtn = e.target.closest("[data-open-factory-for]");
      if (factoryForBtn) {
        openFactoryProdModal(factoryForBtn.dataset.openFactoryFor);
        return;
      }

      const delMvBtn = e.target.closest("[data-delete-movement]");
      if (delMvBtn) {
        const mvId = delMvBtn.dataset.deleteMovement;
        inventoryState.movements = inventoryState.movements.filter((m) => m.id !== mvId);
        saveInventoryState();
        renderAll();
        showToast("해당 재고 변동 기록이 취소되었습니다.");
      }
    });

    // 모달 닫기
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bg) => {
      bg.addEventListener("click", (e) => {
        if (e.target === bg) bg.hidden = true;
      });
    });

    // 모달 폼 제출 및 실시간 계산
    $("simNewArrivalForm")?.addEventListener("submit", handleSimNewArrivalSubmit);

    $("fpDesignSelect")?.addEventListener("change", (e) => populateFactoryModalColors(e.target.value));
    $("fpColorSelect")?.addEventListener("change", updateFactoryModalLiveCalc);
    $("fpModeSelect")?.addEventListener("change", updateFactoryModalLiveCalc);
    $("fpQtyInput")?.addEventListener("input", updateFactoryModalLiveCalc);
    $("factoryProdForm")?.addEventListener("submit", handleFactoryProdSubmit);

    $("smTypeSelect")?.addEventListener("change", updateStockMovePreview);
    $("smQtyInput")?.addEventListener("input", updateStockMovePreview);
    $("stockMoveForm")?.addEventListener("submit", handleStockMoveSubmit);

    // 크로스 탭 / 통합 대시보드 브릿지 실시간 수신 (향후 통합 연결 시 무수정 자동작동!)
    window.addEventListener("storage", (e) => {
      if (
        e.key === KEYS.NEW_ARRIVALS ||
        e.key === "lumie_new_arrivals_saved_at_v1" ||
        e.key === KEYS.FACTORY ||
        e.key === KEYS.INVENTORY
      ) {
        loadAllSources();
        renderAll();
      }
    });

    const handleBridgeEvent = (detail) => {
      if (!detail || !detail._lumie) return;
      if (
        detail.type === "lumie:module-activated" ||
        detail.type === "lumie:cloud-pulled" ||
        detail.type === "lumie:new-arrivals-updated" ||
        detail.type === "lumie:factory-updated" ||
        detail.type === "lumie:inventory-updated" ||
        detail.type === "lumie:order-updated" ||
        detail.type === "lumie:author-changed"
      ) {
        if (detail.type === "lumie:new-arrivals-updated" && detail.garmentId) {
          ui.recentAutoSyncedKeys.add(detail.garmentId);
          ui.flashDesignKey = detail.garmentId;
        }
        loadAllSources();
        renderAll();
      }
    };

    window.addEventListener("lumie:event", (e) => handleBridgeEvent(e.detail));
    window.addEventListener("message", (e) => handleBridgeEvent(e.data));
  }

  // =========================================================================
  // 10. 초기화
  // =========================================================================
  loadAllSources();
  bindEvents();
  renderAll();
})();
