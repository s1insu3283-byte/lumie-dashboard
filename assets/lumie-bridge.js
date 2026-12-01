/**
 * LUMIE 통합 대시보드 브릿지 (인증 · 작업자 세션 · 1↔2↔3 자동 데이터 연동 · 통합 작업이력)
 * 모든 모듈(메인 포털 + 1~5번 하위 대시보드)이 동일 오리진에서 공유합니다.
 */
(function (global) {
  "use strict";

  const AUTHORS = ["신인수", "김문철", "김은순"];
  const DEFAULT_PIN = "0000";

  const KEYS = {
    AUTH_PINS: "lumie_auth_pins_v1",
    SESSION_AUTHOR: "lumie_session_author_v1",
    LEGACY_SESSION_AUTHOR: "shin_kim_session_author_v1",
    LAST_AUTHOR: "lumie_last_author_v1",
    ACTIVITY_LOG: "lumie_activity_log_v1",
    ORDER_STORES: "app_stores",
    ORDER_RECENT_STORES: "app_recent_store_ids",
    ORDER_LIST: "app_store_orders",
    STORE_LEDGER: "shin_kim_store_ledger_v2",
    PARTNERSHIP: "partnership_ledger_v1",
  };

  const MODULE_META = {
    order: { num: 1, name: "발주 대시보드", color: "#B85D19" },
    "store-ledger": { num: 2, name: "매장별 입출금", color: "#2563EB" },
    partnership: { num: 3, name: "자금관리", color: "#059669" },
    strategy: { num: 4, name: "사업전략 보고서", color: "#7C3AED" },
    checklist: { num: 5, name: "수출 체크리스트", color: "#D97706" },
    portal: { num: 0, name: "통합 메인", color: "#6E5548" },
  };

  // ──────────────────────────────
  // 공통 유틸리티
  // ──────────────────────────────
  function normalizeAuthor(name) {
    if (name === "박문철") return "김문철";
    return AUTHORS.includes(name) ? name : AUTHORS[0];
  }

  function isValidPin(pin) {
    return /^\d{4}$/.test(String(pin ?? ""));
  }

  // store-ledger와 완전히 동일한 결정론적 PIN 해시 (기존 비밀번호 호환)
  function hashPin(author, pin) {
    const input = `ledger_pin_salt_v1::${author}::${pin}`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (
      "pin1_" +
      (h2 >>> 0).toString(16).padStart(8, "0") +
      (h1 >>> 0).toString(16).padStart(8, "0")
    );
  }

  function createDefaultPins() {
    const pins = {};
    for (const a of AUTHORS) {
      pins[a] = hashPin(a, DEFAULT_PIN);
    }
    return pins;
  }

  function getTodayLocal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getNowTimeLocal() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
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

  function safeWriteJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error("[LumieBridge] localStorage write failed:", key, e);
      return false;
    }
  }

  function formatMoney(num) {
    return `${Math.round(Number(num || 0)).toLocaleString("ko-KR")}원`;
  }

  // ──────────────────────────────
  // 1. 통합 PIN 인증 및 작업자 세션
  // ──────────────────────────────
  function getPins() {
    const defaults = createDefaultPins();
    const stored = safeReadJson(KEYS.AUTH_PINS, null);
    if (stored && typeof stored === "object") {
      const merged = { ...defaults };
      for (const a of AUTHORS) {
        if (typeof stored[a] === "string" && stored[a].startsWith("pin1_")) {
          merged[a] = stored[a];
        }
      }
      return merged;
    }

    // 기존 store-ledger에 저장된 PIN이 있다면 자동 마이그레이션
    const legacyLedger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (legacyLedger && legacyLedger.authorPins && typeof legacyLedger.authorPins === "object") {
      const migrated = { ...defaults };
      for (const a of AUTHORS) {
        if (typeof legacyLedger.authorPins[a] === "string" && legacyLedger.authorPins[a].startsWith("pin1_")) {
          migrated[a] = legacyLedger.authorPins[a];
        }
      }
      safeWriteJson(KEYS.AUTH_PINS, migrated);
      return migrated;
    }

    safeWriteJson(KEYS.AUTH_PINS, defaults);
    return defaults;
  }

  function verifyPin(author, inputPin) {
    const norm = normalizeAuthor(author);
    if (!isValidPin(inputPin)) return false;
    const pins = getPins();
    return pins[norm] === hashPin(norm, inputPin);
  }

  function changePin(author, currentPin, newPin) {
    const norm = normalizeAuthor(author);
    if (!isValidPin(currentPin)) return { ok: false, error: "현재 비밀번호를 숫자 4자리로 입력해 주세요." };
    if (!verifyPin(norm, currentPin)) return { ok: false, error: `'${norm}' 작업자의 현재 비밀번호가 맞지 않습니다.` };
    if (!isValidPin(newPin)) return { ok: false, error: "새 비밀번호는 숫자 4자리여야 합니다." };
    if (currentPin === newPin) return { ok: false, error: "현재 비밀번호와 다른 4자리 숫자를 입력해 주세요." };

    const pins = getPins();
    pins[norm] = hashPin(norm, newPin);
    safeWriteJson(KEYS.AUTH_PINS, pins);

    // store-ledger 상태에도 미러링
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && typeof ledger === "object") {
      ledger.authorPins = { ...pins };
      safeWriteJson(KEYS.STORE_LEDGER, ledger);
    }

    logActivity("portal", "비밀번호 변경", `${norm} 작업자 4자리 PIN 변경`, null, norm);
    broadcast({ type: "lumie:pins-updated" });
    return { ok: true };
  }

  function getSessionAuthor() {
    try {
      const val =
        sessionStorage.getItem(KEYS.SESSION_AUTHOR) ||
        sessionStorage.getItem(KEYS.LEGACY_SESSION_AUTHOR);
      return val && AUTHORS.includes(val) ? val : null;
    } catch {
      return null;
    }
  }

  function getActiveAuthor() {
    const session = getSessionAuthor();
    if (session) return session;
    try {
      const last = localStorage.getItem(KEYS.LAST_AUTHOR);
      if (last && AUTHORS.includes(last)) return last;
    } catch {}
    return AUTHORS[0];
  }

  function loginAuthor(author) {
    const norm = normalizeAuthor(author);
    try {
      sessionStorage.setItem(KEYS.SESSION_AUTHOR, norm);
      sessionStorage.setItem(KEYS.LEGACY_SESSION_AUTHOR, norm);
      localStorage.setItem(KEYS.LAST_AUTHOR, norm);
    } catch {}

    // store-ledger의 activeAuthor도 동기화
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && typeof ledger === "object") {
      ledger.activeAuthor = norm;
      safeWriteJson(KEYS.STORE_LEDGER, ledger);
    }

    logActivity("portal", "작업자 로그인", `${norm} 작업자로 통합 대시보드 인증`, null, norm);
    broadcast({ type: "lumie:author-changed", author: norm });
    return norm;
  }

  function logoutAuthor() {
    const prev = getSessionAuthor();
    try {
      sessionStorage.removeItem(KEYS.SESSION_AUTHOR);
      sessionStorage.removeItem(KEYS.LEGACY_SESSION_AUTHOR);
    } catch {}
    if (prev) {
      logActivity("portal", "화면 잠금", `${prev} 작업자 세션 잠금`, null, prev);
    }
    broadcast({ type: "lumie:author-locked" });
  }

  // ──────────────────────────────
  // 2. 통합 작업 이력 (모든 행위 작업자 기록)
  // ──────────────────────────────
  function getActivityLog() {
    const list = safeReadJson(KEYS.ACTIVITY_LOG, []);
    return Array.isArray(list) ? list : [];
  }

  function logActivity(moduleId, action, detail, amount = null, explicitAuthor = null) {
    const author = normalizeAuthor(explicitAuthor || getActiveAuthor());
    const meta = MODULE_META[moduleId] || MODULE_META.portal;
    const entry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      date: getTodayLocal(),
      time: getNowTimeLocal(),
      author,
      moduleId,
      moduleName: meta.name,
      action: String(action || "작업"),
      detail: String(detail || ""),
      amount: amount !== null && amount !== undefined && !Number.isNaN(Number(amount)) ? Number(amount) : null,
    };
    const log = getActivityLog();
    log.unshift(entry);
    if (log.length > 500) log.length = 500;
    safeWriteJson(KEYS.ACTIVITY_LOG, log);
    broadcast({ type: "lumie:activity-updated", entry });
    return entry;
  }

  function clearActivityLog() {
    safeWriteJson(KEYS.ACTIVITY_LOG, []);
    broadcast({ type: "lumie:activity-updated" });
  }

  // ──────────────────────────────
  // 3. 크로스-프레임 메시지 브로드캐스트
  // ──────────────────────────────
  function broadcast(payload) {
    const msg = { ...payload, _lumie: true, ts: Date.now() };
    try {
      // 상위 포털로 전송
      if (global.parent && global.parent !== global) {
        global.parent.postMessage(msg, "*");
      }
    } catch {}
    try {
      // 현재 윈도우 커스텀 이벤트 발생
      global.dispatchEvent(new CustomEvent("lumie:event", { detail: msg }));
    } catch {}
    try {
      // 현재 윈도우에 iframe들이 있다면 모두에게 브로드캐스트
      const frames = global.document ? global.document.querySelectorAll("iframe") : [];
      frames.forEach((f) => {
        try {
          if (f.contentWindow) f.contentWindow.postMessage(msg, "*");
        } catch {}
      });
    } catch {}
  }

  function requestOpenModule(moduleId, options = {}) {
    broadcast({ type: "lumie:navigate", moduleId, options });
  }

  function requestSwitchAuthor() {
    broadcast({ type: "lumie:request-author-switch" });
  }

  // ──────────────────────────────
  // 4. 데이터 자동 연동 엔진 (1 ↔ 2 ↔ 3)
  // ──────────────────────────────
  function ensureStoreLedgerState() {
    let ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && typeof ledger === "object" && Array.isArray(ledger.stores)) {
      return ledger;
    }

    // 최초 초기화: 1번 발주 대시보드의 매장 목록이 있다면 자동으로 가져와서 일관성 유지
    const orderStores = safeReadJson(KEYS.ORDER_STORES, []);
    const baseStores =
      Array.isArray(orderStores) && orderStores.length > 0
        ? orderStores.map((os, idx) => ({
            id: `st_ord_${os.id}`,
            linkedOrderStoreId: os.id,
            name: os.name,
            contact: "",
            memo: "발주 대시보드 자동 연동",
            createdBy: os.createdBy || getActiveAuthor(),
            createdAt: Date.now() - (orderStores.length - idx) * 1000,
            records: [],
          }))
        : [
            {
              id: "st_ord_store-1",
              linkedOrderStoreId: "store-1",
              name: "홍콩 침사추이 플래그십",
              contact: "",
              memo: "발주 대시보드 자동 연동",
              createdBy: "신인수",
              createdAt: Date.now() - 5000,
              records: [],
            },
            {
              id: "st_ord_store-2",
              linkedOrderStoreId: "store-2",
              name: "대만 타이베이 신이점",
              contact: "",
              memo: "발주 대시보드 자동 연동",
              createdBy: "신인수",
              createdAt: Date.now() - 4000,
              records: [],
            },
            {
              id: "st_ord_store-3",
              linkedOrderStoreId: "store-3",
              name: "동대문 디자인센터 본점",
              contact: "",
              memo: "발주 대시보드 자동 연동",
              createdBy: "신인수",
              createdAt: Date.now() - 3000,
              records: [],
            },
            {
              id: "st_ord_store-4",
              linkedOrderStoreId: "store-4",
              name: "홍콩 센트럴 IFC몰점",
              contact: "",
              memo: "발주 대시보드 자동 연동",
              createdBy: "신인수",
              createdAt: Date.now() - 2000,
              records: [],
            },
            {
              id: "st_ord_store-5",
              linkedOrderStoreId: "store-5",
              name: "대만 가오슝 한신점",
              contact: "",
              memo: "발주 대시보드 자동 연동",
              createdBy: "신인수",
              createdAt: Date.now() - 1000,
              records: [],
            },
          ];

    ledger = {
      version: 3,
      sortMode: "ko-first",
      onlyUnpaid: false,
      activeAuthor: getActiveAuthor(),
      authorPins: getPins(),
      theme: "light",
      updatedAt: new Date().toISOString(),
      stores: baseStores,
    };
    safeWriteJson(KEYS.STORE_LEDGER, ledger);
    return ledger;
  }

  function findLedgerStore(ledger, orderStoreId, storeName) {
    const trimmed = String(storeName || "").trim();
    if (orderStoreId) {
      const byLinked = ledger.stores.find((s) => s.linkedOrderStoreId === orderStoreId);
      if (byLinked) return byLinked;
    }
    if (trimmed) {
      const byName = ledger.stores.find(
        (s) => String(s.name || "").trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (byName) {
        if (orderStoreId && !byName.linkedOrderStoreId) {
          byName.linkedOrderStoreId = orderStoreId;
        }
        return byName;
      }
    }
    return null;
  }

  /**
   * [자동연동 ①] 1번 발주 대시보드 매장 추가 → 2번 매장별 입출금 매장 자동 추가
   */
  function syncStoreFromOrder({ id, name, author }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) return { created: false };

    const op = normalizeAuthor(author || getActiveAuthor());
    const ledger = ensureStoreLedgerState();
    let existing = findLedgerStore(ledger, id, cleanName);

    if (existing) {
      if (id && !existing.linkedOrderStoreId) {
        existing.linkedOrderStoreId = id;
        ledger.updatedAt = new Date().toISOString();
        safeWriteJson(KEYS.STORE_LEDGER, ledger);
      }
      return { created: false, store: existing };
    }

    const newLedgerStore = {
      id: `st_ord_${id || Date.now()}`,
      linkedOrderStoreId: id || null,
      name: cleanName,
      contact: "",
      memo: `발주 대시보드에서 자동 추가 (${op})`,
      createdBy: op,
      createdAt: Date.now(),
      records: [],
    };
    ledger.stores.push(newLedgerStore);
    ledger.updatedAt = new Date().toISOString();
    safeWriteJson(KEYS.STORE_LEDGER, ledger);

    logActivity("order", "매장 추가 → 입출금 자동연동", `'${cleanName}' 매장을 발주 대시보드 및 매장별 입출금에 추가`, null, op);
    broadcast({ type: "lumie:store-ledger-updated", reason: "store-added", storeName: cleanName });
    return { created: true, store: newLedgerStore };
  }

  /**
   * [자동연동 ②] 1번 매장에 발주 등록 → 2번 매장별 입출금 '출고 금액' 자동 반영
   */
  function syncOrdersToStoreLedger({ orders, storeName, author }) {
    if (!Array.isArray(orders) || orders.length === 0) return { syncedCount: 0, totalShip: 0 };

    const op = normalizeAuthor(author || getActiveAuthor());
    const ledger = ensureStoreLedgerState();
    let syncedCount = 0;
    let totalShip = 0;

    for (const order of orders) {
      const qty = Number(order.quantity || 0);
      const unitPrice = Number(order.unitPrice || 0);
      const shipAmount = Math.round(qty * unitPrice);
      if (shipAmount <= 0) continue;

      let targetStore = findLedgerStore(ledger, order.storeId, storeName);
      if (!targetStore) {
        targetStore = {
          id: `st_ord_${order.storeId || Date.now()}`,
          linkedOrderStoreId: order.storeId || null,
          name: String(storeName || "연동 매장").trim(),
          contact: "",
          memo: `발주 대시보드에서 자동 추가 (${op})`,
          createdBy: op,
          createdAt: Date.now(),
          records: [],
        };
        ledger.stores.push(targetStore);
      }

      if (!Array.isArray(targetStore.records)) targetStore.records = [];

      // 동일 발주 ID 중복 방지
      if (order.id && targetStore.records.some((r) => r.linkedOrderId === order.id)) {
        continue;
      }

      const memoParts = [
        `[발주연동] ${order.garmentName || "의류"}`,
        `${order.color || "기본"} ${qty.toLocaleString("ko-KR")}벌`,
        `단가 ${unitPrice.toLocaleString("ko-KR")}원`,
      ];
      if (order.memo && !String(order.memo).startsWith("정상 발주 접수")) {
        memoParts.push(String(order.memo));
      }

      targetStore.records.push({
        id: `r_ord_${order.id || Date.now() + "_" + syncedCount}`,
        linkedOrderId: order.id || null,
        date: order.orderDate || getTodayLocal(),
        type: "normal",
        ship: shipAmount,
        pay: 0,
        method: "발주연동",
        author: op,
        memo: memoParts.join(" · "),
        createdAt: Date.now() + syncedCount,
      });

      syncedCount += 1;
      totalShip += shipAmount;
    }

    if (syncedCount > 0) {
      ledger.updatedAt = new Date().toISOString();
      safeWriteJson(KEYS.STORE_LEDGER, ledger);
      logActivity(
        "order",
        "발주 등록 → 출고 자동반영",
        `${storeName || "매장"} ${syncedCount}건 발주 (${formatMoney(totalShip)} 출고 자동반영)`,
        totalShip,
        op
      );
      broadcast({
        type: "lumie:store-ledger-updated",
        reason: "order-shipped",
        storeName,
        syncedCount,
        totalShip,
      });
    }

    return { syncedCount, totalShip };
  }

  /**
   * 1번 발주 삭제 시 2번의 연동 출고 내역도 함께 정리
   */
  function removeLinkedOrderFromStoreLedger(orderId, author) {
    if (!orderId) return false;
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (!ledger || !Array.isArray(ledger.stores)) return false;

    let removed = false;
    let removedStoreName = "";
    let removedShip = 0;

    for (const st of ledger.stores) {
      if (!Array.isArray(st.records)) continue;
      const idx = st.records.findIndex((r) => r.linkedOrderId === orderId);
      if (idx !== -1) {
        removedShip = Number(st.records[idx].ship || 0);
        removedStoreName = st.name;
        st.records.splice(idx, 1);
        removed = true;
      }
    }

    if (removed) {
      ledger.updatedAt = new Date().toISOString();
      safeWriteJson(KEYS.STORE_LEDGER, ledger);
      logActivity(
        "order",
        "발주 삭제 → 출고 연동취소",
        `${removedStoreName} 발주 연동 출고 ${formatMoney(removedShip)} 취소`,
        -removedShip,
        author || getActiveAuthor()
      );
      broadcast({ type: "lumie:store-ledger-updated", reason: "order-deleted" });
    }
    return removed;
  }

  /**
   * [자동연동 ③] 2번 매장별 총 입금금액 → 3번 동업자금 관리 '유보금 입금 내역' 날짜별 자동 반영
   */
  function syncStorePaymentsToPartnership() {
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    let pState = safeReadJson(KEYS.PARTNERSHIP, null);
    if (!pState || typeof pState !== "object") {
      pState = {
        baseReserve: 0,
        reserveDeposits: [],
        dividends: [],
        expenses: [],
        reimbursements: [],
        personalRecords: [],
      };
    }
    if (!Array.isArray(pState.reserveDeposits)) pState.reserveDeposits = [];

    // 2번 매장별 입출금의 모든 입금(pay != 0) 내역을 날짜별(YYYY-MM-DD)로 집계
    const byDate = new Map();
    if (ledger && Array.isArray(ledger.stores)) {
      for (const store of ledger.stores) {
        const records = Array.isArray(store.records) ? store.records : [];
        for (const r of records) {
          const pay = Number(r.pay || 0);
          if (pay === 0) continue;
          const date = String(r.date || getTodayLocal()).slice(0, 10);
          if (!byDate.has(date)) {
            byDate.set(date, {
              totalPay: 0,
              byStore: new Map(),
              authors: new Set(),
              count: 0,
            });
          }
          const bucket = byDate.get(date);
          bucket.totalPay += pay;
          bucket.count += 1;
          bucket.byStore.set(store.name, (bucket.byStore.get(store.name) || 0) + pay);
          if (r.author) bucket.authors.add(normalizeAuthor(r.author));
        }
      }
    }

    const autoDeposits = [];
    const sortedDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));

    for (const date of sortedDates) {
      const bucket = byDate.get(date);
      if (bucket.totalPay === 0) continue;

      const storeEntries = Array.from(bucket.byStore.entries()).filter(([, amt]) => amt !== 0);
      const breakdown = storeEntries.map(([storeName, amount]) => ({ storeName, amount }));
      const summaryParts = storeEntries.map(
        ([storeName, amount]) => `${storeName} ${formatMoney(amount)}`
      );
      const authorsStr =
        bucket.authors.size > 0 ? Array.from(bucket.authors).join(", ") : getActiveAuthor();

      autoDeposits.push({
        id: `auto_store_pay_${date}`,
        date,
        memo: `매장 총 입금 (${summaryParts.join(" · ")})`,
        amount: bucket.totalPay,
        author: authorsStr,
        autoSynced: true,
        source: "store-ledger",
        storeCount: storeEntries.length,
        recordCount: bucket.count,
        breakdown,
      });
    }

    // 기존 수동 유보금 입금 내역은 그대로 보존하고, 자동연동 항목만 최신 날짜별 집계로 교체
    const manualDeposits = pState.reserveDeposits.filter(
      (d) => !d.autoSynced && !String(d.id || "").startsWith("auto_store_pay_")
    );

    const nextDeposits = [...autoDeposits, ...manualDeposits].sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || ""))
    );

    const prevSerialized = JSON.stringify(pState.reserveDeposits);
    const nextSerialized = JSON.stringify(nextDeposits);

    if (prevSerialized !== nextSerialized) {
      pState.reserveDeposits = nextDeposits;
      safeWriteJson(KEYS.PARTNERSHIP, pState);
      broadcast({
        type: "lumie:partnership-updated",
        reason: "store-payments-synced",
        autoDepositDates: autoDeposits.length,
      });
      return { changed: true, autoDeposits };
    }

    return { changed: false, autoDeposits };
  }

  // ──────────────────────────────
  // 5. 홈 화면용 실시간 요약 KPI
  // ──────────────────────────────
  function getPortalSummary() {
    const orderStores = safeReadJson(KEYS.ORDER_STORES, []);
    const orderList = safeReadJson(KEYS.ORDER_LIST, []);
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    const partnership = safeReadJson(KEYS.PARTNERSHIP, null);

    const orderStoreCount = Array.isArray(orderStores) ? orderStores.length : 0;
    const totalOrderAmount = Array.isArray(orderList)
      ? orderList.reduce((s, o) => s + Number(o.quantity || 0) * Number(o.unitPrice || 0), 0)
      : 0;

    let ledgerStoreCount = 0;
    let totalShip = 0;
    let totalPay = 0;
    if (ledger && Array.isArray(ledger.stores)) {
      ledgerStoreCount = ledger.stores.length;
      for (const st of ledger.stores) {
        for (const r of st.records || []) {
          totalShip += Number(r.ship || 0);
          totalPay += Number(r.pay || 0);
        }
      }
    }

    let remainingReserve = 0;
    let totalReserveDeposits = 0;
    if (partnership && typeof partnership === "object") {
      const base = Number(partnership.baseReserve || 0);
      totalReserveDeposits = (partnership.reserveDeposits || []).reduce(
        (s, d) => s + Number(d.amount || 0),
        0
      );
      const totalExpenses = (partnership.expenses || []).reduce(
        (s, e) => s + Number(e.amount || 0),
        0
      );
      const totalDividends = (partnership.dividends || []).reduce(
        (s, d) => s + Number(d.totalAmount || 0),
        0
      );
      remainingReserve = base + totalReserveDeposits - totalExpenses - totalDividends;
    }

    return {
      orderStoreCount,
      orderCount: Array.isArray(orderList) ? orderList.length : 0,
      totalOrderAmount,
      ledgerStoreCount,
      totalShip,
      totalPay,
      totalUnpaid: totalShip - totalPay,
      totalReserveDeposits,
      remainingReserve,
      activityCount: getActivityLog().length,
    };
  }

  // 포털 내 iframe 간 메시지 중계 (최상위 윈도우에서만 실행)
  if (global === global.top) {
    global.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || !data._lumie) return;

      // 다른 iframe들에도 전파
      const frames = global.document ? global.document.querySelectorAll("iframe") : [];
      frames.forEach((f) => {
        try {
          if (f.contentWindow && f.contentWindow !== event.source) {
            f.contentWindow.postMessage(data, "*");
          }
        } catch {}
      });

      // 최상위 윈도우 리스너에도 전달
      try {
        global.dispatchEvent(new CustomEvent("lumie:event", { detail: data }));
      } catch {}
    });
  }

  global.LumieBridge = {
    AUTHORS,
    DEFAULT_PIN,
    KEYS,
    MODULE_META,
    normalizeAuthor,
    isValidPin,
    hashPin,
    getPins,
    verifyPin,
    changePin,
    getSessionAuthor,
    getActiveAuthor,
    loginAuthor,
    logoutAuthor,
    getActivityLog,
    logActivity,
    clearActivityLog,
    broadcast,
    requestOpenModule,
    requestSwitchAuthor,
    ensureStoreLedgerState,
    syncStoreFromOrder,
    syncOrdersToStoreLedger,
    removeLinkedOrderFromStoreLedger,
    syncStorePaymentsToPartnership,
    getPortalSummary,
    formatMoney,
    getTodayLocal,
  };
})(window);
