/**
 * LUMIE 통합 대시보드 브릿지
 * - 통합 PIN 인증 (신인수 · 김문철 · 김정섭 + 공장 열람전용)
 * - 1↔2↔3↔4↔5 실시간 자동 데이터 연동:
 *   ① 1번 신상 등록/원가·컬러 수정 → 2번 발주 대시보드(의류·정밀원가·공급가) + 5번 공장 발주 디자인·색상 즉시 자동 반영
 *   ② 2번 발주 매장 추가 → 3번 매장별 입출금 + 5번 공장 발주 자동 추가
 *   ③ 2번 발주 등록(색상별 수량) → 3번 출고 금액 + 5번 공장 발주 색상별 수량 자동 반영
 *   ④ 3번 매장별 총 입금금액 → 4번 자금관리 유보금 입금 내역 날짜별 자동 반영
 * - 1~7번 전체 통합 작업 이력(Activity Log)
 */
(function (global) {
  "use strict";

  const FACTORY_VIEWER = "공장";
  const ADMIN_AUTHORS = ["신인수", "김문철", "김정섭"];
  const AUTHORS = ["신인수", "김문철", "김정섭", FACTORY_VIEWER];
  const DEFAULT_PIN = "0000";

  const KEYS = {
    AUTH_PINS: "lumie_auth_pins_v1",
    SESSION_AUTHOR: "lumie_session_author_v1",
    LEGACY_SESSION_AUTHOR: "shin_kim_session_author_v1",
    LAST_AUTHOR: "lumie_last_author_v1",
    ACTIVITY_LOG: "lumie_activity_log_v1",
    NEW_ARRIVALS: "lumie_new_arrivals_v1",
    NEW_ARRIVALS_IDB_ONLY: "lumie_new_arrivals_idb_only_v1",
    NEW_ARRIVALS_SAVED_AT: "lumie_new_arrivals_saved_at_v1",
    NEW_ARRIVALS_META: "lumie_new_arrivals_meta_v1",
    LOCAL_BACKUPS: "lumie_local_backups_v1",
    ORDER_STORES: "app_stores",
    ORDER_RECENT_STORES: "app_recent_store_ids",
    ORDER_GARMENTS: "app_garments",
    ORDER_COSTS: "app_garment_costs_map_v4",
    ORDER_LIST: "app_store_orders",
    STORE_LEDGER: "shin_kim_store_ledger_v2",
    PARTNERSHIP: "partnership_ledger_v1",
    FACTORY: "lumie_factory_order_dashboard_v1",
    INVENTORY: "lumie_inventory_dashboard_v1",
  };

  const MODULE_META = {
    "new-arrivals": { num: 1, name: "신상 대시보드", color: "#A64D6D" },
    order: { num: 2, name: "발주 대시보드", color: "#B85D19" },
    "store-ledger": { num: 3, name: "매장별 입출금", color: "#2563EB" },
    partnership: { num: 4, name: "자금관리", color: "#059669" },
    factory: { num: 5, name: "공장 발주 대시보드", color: "#C2410C" },
    inventory: { num: 6, name: "재고 관리 대시보드", color: "#0F766E" },
    strategy: { num: 7, name: "사업전략 보고서", color: "#7C3AED" },
    checklist: { num: 8, name: "수출 체크리스트", color: "#D97706" },
    portal: { num: 0, name: "통합 메인", color: "#6E5548" },
  };

  // ──────────────────────────────
  // 공통 유틸리티
  // ──────────────────────────────
  const LEGACY_AUTHOR_MAP = {
    박문철: "김문철",
    김은순: "김정섭",
  };

  function mapLegacyAuthorName(name) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(LEGACY_AUTHOR_MAP, name)
      ? LEGACY_AUTHOR_MAP[name]
      : name;
  }

  function normalizeAuthor(name) {
    const mapped = mapLegacyAuthorName(name);
    return AUTHORS.includes(mapped) ? mapped : AUTHORS[0];
  }

  const AUTHOR_FIELD_KEYS = new Set([
    "author",
    "activeAuthor",
    "updatedBy",
    "createdBy",
    "checkedBy",
    "lastAuthor",
    "exportedBy",
  ]);

  function replaceLegacyAuthorInObject(node, replaceDetailText = false) {
    let changed = false;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        if (replaceLegacyAuthorInObject(node[i], replaceDetailText)) changed = true;
      }
      return changed;
    }
    if (!node || typeof node !== "object") return false;
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === "string") {
        if (AUTHOR_FIELD_KEYS.has(k) && v === "김은순") {
          node[k] = "김정섭";
          changed = true;
        } else if (replaceDetailText && k === "detail" && v.includes("김은순")) {
          node[k] = v.replace(/김은순/g, "김정섭");
          changed = true;
        }
      } else if (v && typeof v === "object") {
        if (replaceLegacyAuthorInObject(v, replaceDetailText)) changed = true;
      }
    }
    return changed;
  }

  // 기존 저장된 데이터(활동이력·입출금·자금·공장·재고·신상·체크리스트)의 '김은순' 작성자 표기를 '김정섭'으로 안전하게 자동 전환
  function migrateLegacyAuthorNames() {
    let anyChanged = false;
    try {
      for (const sKey of [KEYS.SESSION_AUTHOR, KEYS.LEGACY_SESSION_AUTHOR]) {
        const sv = sessionStorage.getItem(sKey);
        if (sv === "김은순") {
          sessionStorage.setItem(sKey, "김정섭");
          anyChanged = true;
        }
      }
    } catch {}
    try {
      if (localStorage.getItem(KEYS.LAST_AUTHOR) === "김은순") {
        localStorage.setItem(KEYS.LAST_AUTHOR, "김정섭");
        anyChanged = true;
      }
    } catch {}

    const jsonKeys = [
      { key: KEYS.ACTIVITY_LOG, detail: true },
      { key: KEYS.NEW_ARRIVALS, detail: false },
      { key: KEYS.ORDER_STORES, detail: false },
      { key: KEYS.ORDER_GARMENTS, detail: false },
      { key: KEYS.ORDER_LIST, detail: false },
      { key: KEYS.STORE_LEDGER, detail: false },
      { key: KEYS.PARTNERSHIP, detail: false },
      { key: KEYS.FACTORY, detail: false },
      { key: KEYS.INVENTORY, detail: false },
      { key: "china_sourcing_matrix_v2", detail: false },
      { key: "china_sourcing_vendors_v1", detail: false },
      { key: "lumie_sync_meta_v1", detail: false },
    ];

    for (const { key, detail } of jsonKeys) {
      const parsed = safeReadJson(key, null);
      if (parsed && typeof parsed === "object") {
        if (replaceLegacyAuthorInObject(parsed, detail)) {
          safeWriteJson(key, parsed);
          anyChanged = true;
        }
      }
    }
    return anyChanged;
  }

  function isFactoryViewer(author) {
    const target = author !== undefined && author !== null ? author : getActiveAuthor();
    return target === FACTORY_VIEWER;
  }

  function canAccessModule(moduleId, author) {
    if (isFactoryViewer(author)) {
      return moduleId === "factory";
    }
    return true;
  }

  function isValidPin(pin) {
    return /^[A-Za-z0-9]{4,20}$/.test(String(pin ?? ""));
  }

  // 결정론적 4자리 PIN 해시 (기존 저장된 비밀번호와 100% 호환)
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

  // ──────────────────────────────
  // 대용량 미디어·백업용 IndexedDB Vault (브라우저 5MB localStorage 한계 완전 해소)
  // ──────────────────────────────
  const VAULT_DB_NAME = "lumie_media_vault_v1";
  const VAULT_STORE = "kv";
  let vaultDbPromise = null;

  function openMediaVaultDb() {
    if (vaultDbPromise) return vaultDbPromise;
    vaultDbPromise = new Promise((resolve, reject) => {
      try {
        if (!global.indexedDB) {
          reject(new Error("IndexedDB not supported"));
          return;
        }
        const req = global.indexedDB.open(VAULT_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VAULT_STORE)) {
            db.createObjectStore(VAULT_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          vaultDbPromise = null;
          reject(req.error);
        };
      } catch (e) {
        vaultDbPromise = null;
        reject(e);
      }
    });
    return vaultDbPromise;
  }

  async function vaultGet(key) {
    try {
      const db = await openMediaVaultDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(VAULT_STORE, "readonly");
        const req = tx.objectStore(VAULT_STORE).get(key);
        req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function vaultSet(key, value) {
    try {
      const db = await openMediaVaultDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(VAULT_STORE, "readwrite");
        tx.objectStore(VAULT_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function vaultDelete(key) {
    try {
      const db = await openMediaVaultDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(VAULT_STORE, "readwrite");
        tx.objectStore(VAULT_STORE).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  function countPhotosInNewArrivals(list) {
    if (!Array.isArray(list)) return 0;
    let count = 0;
    for (const item of list) {
      if (!item) continue;
      for (const c of item.colors || []) {
        const p = (c && c.photos) || {};
        if (p.front && p.front.dataUrl) count++;
        if (p.back && p.back.dataUrl) count++;
        if (p.side && p.side.dataUrl) count++;
      }
      for (const m of item.modelImages || []) {
        if (m && m.dataUrl) count++;
      }
      const lp = item.labelPhotos || {};
      for (const k of ["main", "care", "point"]) {
        for (const img of Array.isArray(lp[k]) ? lp[k] : []) {
          if (img && img.dataUrl) count++;
        }
      }
    }
    return count;
  }

  function pickMainPhotoKeyForMirror(item) {
    const colors = Array.isArray(item?.colors) ? item.colors : [];
    const models = Array.isArray(item?.modelImages) ? item.modelImages : [];
    const ref = item?.mainPhotoRef;
    if (ref && ref.type === "color") {
      const ci = colors.findIndex(
        (c) => String(c?.name || "").trim().toLowerCase() === String(ref.colorName || "").trim().toLowerCase()
      );
      if (ci >= 0 && colors[ci]?.photos?.[ref.slot]?.dataUrl) {
        return { type: "color", colorIdx: ci, slot: ref.slot };
      }
    } else if (ref && ref.type === "model") {
      const mi = Number(ref.index);
      if (models[mi]?.dataUrl) {
        return { type: "model", index: mi };
      }
    }
    for (let i = 0; i < colors.length; i++) {
      const p = colors[i]?.photos;
      if (!p) continue;
      for (const slot of ["front", "back", "side"]) {
        if (p[slot]?.dataUrl) return { type: "color", colorIdx: i, slot };
      }
    }
    if (models[0]?.dataUrl) return { type: "model", index: 0 };
    return null;
  }

  // localStorage 5MB 초과 시에도 각 디자인의 '메인 사진'만 유지해 2번 발주 대시보드 즉시 표시 보장
  function buildCompactNewArrivalsMirror(list) {
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      if (!item) return item;
      const keep = pickMainPhotoKeyForMirror(item);
      const colors = (item.colors || []).map((c, ci) => {
        const p = c?.photos || {};
        return {
          ...c,
          photos: {
            front: keep && keep.type === "color" && keep.colorIdx === ci && keep.slot === "front" ? p.front : null,
            back: keep && keep.type === "color" && keep.colorIdx === ci && keep.slot === "back" ? p.back : null,
            side: keep && keep.type === "color" && keep.colorIdx === ci && keep.slot === "side" ? p.side : null,
          },
        };
      });
      const modelImages = (item.modelImages || []).map((m, mi) =>
        keep && keep.type === "model" && keep.index === mi ? m : { name: m?.name || "", dataUrl: "" }
      );
      return {
        ...item,
        colors,
        modelImages,
        labelPhotos: { main: [], care: [], point: [] },
      };
    });
  }

  function stripAllPhotosForTinyMirror(list) {
    if (!Array.isArray(list)) return [];
    return list.map((item) => ({
      ...item,
      colors: (item?.colors || []).map((c) => ({
        ...c,
        photos: { front: null, back: null, side: null },
      })),
      modelImages: [],
      labelPhotos: { main: [], care: [], point: [] },
    }));
  }

  async function saveNewArrivalsFull(list) {
    const cleanList = Array.isArray(list) ? list : [];
    const savedAt = Date.now();
    const photoCount = countPhotosInNewArrivals(cleanList);

    // 1) 무제한 용량 IndexedDB에 원본 사진 100% 영구 저장
    const idbOk = await vaultSet(KEYS.NEW_ARRIVALS, cleanList);
    await vaultSet(KEYS.NEW_ARRIVALS_META, { savedAt, photoCount });

    // 2) localStorage에도 빠른 동기 참조용으로 저장 (용량 부족 시 자동 정리 + 메인사진 미러)
    const fullStr = JSON.stringify(cleanList);
    let lsMode = "both";
    try {
      localStorage.setItem(KEYS.NEW_ARRIVALS, fullStr);
      localStorage.removeItem(KEYS.NEW_ARRIVALS_IDB_ONLY);
    } catch {
      // 기존 localStorage에 남아있던 대용량 로컬백업을 즉시 비워 공간 확보 후 재시도
      try {
        localStorage.removeItem(KEYS.LOCAL_BACKUPS);
      } catch {}
      try {
        localStorage.setItem(KEYS.NEW_ARRIVALS, fullStr);
        localStorage.removeItem(KEYS.NEW_ARRIVALS_IDB_ONLY);
      } catch {
        // 그래도 5MB를 넘는 대규모 사진일 경우: 전체 사진은 IndexedDB에 100% 보존, localStorage에는 각 디자인 메인 사진만 미러 저장
        try {
          localStorage.setItem(KEYS.NEW_ARRIVALS, JSON.stringify(buildCompactNewArrivalsMirror(cleanList)));
          localStorage.setItem(KEYS.NEW_ARRIVALS_IDB_ONLY, "1");
          lsMode = "idb-with-main-mirror";
        } catch {
          try {
            localStorage.setItem(KEYS.NEW_ARRIVALS, JSON.stringify(stripAllPhotosForTinyMirror(cleanList)));
            localStorage.setItem(KEYS.NEW_ARRIVALS_IDB_ONLY, "1");
            lsMode = "idb-with-meta-mirror";
          } catch {
            lsMode = "idb-only";
          }
        }
      }
    }

    try {
      localStorage.setItem(KEYS.NEW_ARRIVALS_SAVED_AT, String(savedAt));
    } catch {}

    return { ok: idbOk || lsMode === "both", idbOk, mode: lsMode, savedAt, photoCount };
  }

  async function loadNewArrivalsFull() {
    const idbOnly = (() => {
      try {
        return localStorage.getItem(KEYS.NEW_ARRIVALS_IDB_ONLY) === "1";
      } catch {
        return false;
      }
    })();
    const lsSavedAt = (() => {
      try {
        return Number(localStorage.getItem(KEYS.NEW_ARRIVALS_SAVED_AT) || 0);
      } catch {
        return 0;
      }
    })();

    const [idbList, idbMeta] = await Promise.all([
      vaultGet(KEYS.NEW_ARRIVALS),
      vaultGet(KEYS.NEW_ARRIVALS_META),
    ]);
    const lsList = safeReadJson(KEYS.NEW_ARRIVALS, null);
    const idbSavedAt = Number(idbMeta?.savedAt || 0);

    const finalizeLoaded = (arr) => {
      if (Array.isArray(arr) && replaceLegacyAuthorInObject(arr, false)) {
        vaultSet(KEYS.NEW_ARRIVALS, arr).catch(() => {});
      }
      return arr;
    };

    // localStorage가 축소 미러 모드라면 무조건 IndexedDB 원본 반환
    if (idbOnly && Array.isArray(idbList)) {
      return finalizeLoaded(idbList);
    }

    if (Array.isArray(idbList) && Array.isArray(lsList)) {
      if (idbSavedAt > lsSavedAt) return finalizeLoaded(idbList);
      if (lsSavedAt > idbSavedAt) {
        replaceLegacyAuthorInObject(lsList, false);
        vaultSet(KEYS.NEW_ARRIVALS, lsList).catch(() => {});
        vaultSet(KEYS.NEW_ARRIVALS_META, { savedAt: lsSavedAt, photoCount: countPhotosInNewArrivals(lsList) }).catch(() => {});
        return lsList;
      }
      return finalizeLoaded(
        countPhotosInNewArrivals(idbList) >= countPhotosInNewArrivals(lsList) ? idbList : lsList
      );
    }

    if (Array.isArray(idbList) && idbList.length > 0) {
      return finalizeLoaded(idbList);
    }

    if (Array.isArray(lsList) && lsList.length > 0) {
      // 최초 1회 IndexedDB로 자동 이관
      replaceLegacyAuthorInObject(lsList, false);
      vaultSet(KEYS.NEW_ARRIVALS, lsList).catch(() => {});
      vaultSet(KEYS.NEW_ARRIVALS_META, {
        savedAt: lsSavedAt || Date.now(),
        photoCount: countPhotosInNewArrivals(lsList),
      }).catch(() => {});
      return lsList;
    }

    const ensured = ensureNewArrivalsState();
    if (Array.isArray(ensured) && ensured.length > 0) {
      await saveNewArrivalsFull(ensured);
    }
    return finalizeLoaded(ensured);
  }

  function formatMoney(num) {
    return `${Math.round(Number(num || 0)).toLocaleString("ko-KR")}원`;
  }

  // ──────────────────────────────
  // 1. 통합 PIN 인증 및 작업자 세션
  // ──────────────────────────────
  const LEGACY_CUSTOM_PIN_MARKER = "__legacy_kimeunsun_pin__";

  function applyPinsWithLegacyCompat(source, defaults) {
    const merged = { ...defaults };
    let needsSave = false;
    for (const a of AUTHORS) {
      if (typeof source[a] === "string" && source[a].startsWith("pin1_")) {
        merged[a] = source[a];
      } else {
        needsSave = true;
      }
    }
    // 기존 '김은순' 계정의 비밀번호 호환: '김정섭' 해시가 아직 없을 때 기존 '김은순' 커스텀 PIN 보존
    const hasNewHash = typeof source["김정섭"] === "string" && source["김정섭"].startsWith("pin1_");
    const legacyHash =
      typeof source["김은순"] === "string" && source["김은순"].startsWith("pin1_")
        ? source["김은순"]
        : null;
    if (!hasNewHash && legacyHash) {
      if (legacyHash !== hashPin("김은순", DEFAULT_PIN)) {
        merged["김정섭"] = LEGACY_CUSTOM_PIN_MARKER;
        merged["김은순"] = legacyHash;
      }
    }
    return { merged, needsSave };
  }

  function getPins() {
    const defaults = createDefaultPins();
    const stored = safeReadJson(KEYS.AUTH_PINS, null);
    if (stored && typeof stored === "object") {
      const { merged, needsSave } = applyPinsWithLegacyCompat(stored, defaults);
      if (needsSave) safeWriteJson(KEYS.AUTH_PINS, merged);
      return merged;
    }

    const legacyLedger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (legacyLedger && legacyLedger.authorPins && typeof legacyLedger.authorPins === "object") {
      const { merged } = applyPinsWithLegacyCompat(legacyLedger.authorPins, defaults);
      safeWriteJson(KEYS.AUTH_PINS, merged);
      return merged;
    }

    safeWriteJson(KEYS.AUTH_PINS, defaults);
    return defaults;
  }

  function verifyPin(author, inputPin) {
    const norm = normalizeAuthor(author);
    if (!isValidPin(inputPin)) return false;
    const pins = getPins();
    if (pins[norm] === hashPin(norm, inputPin)) return true;
    // 기존 '김은순' 커스텀 비밀번호로 로그인 시 자동 일치 확인 후 '김정섭' 해시로 안전 이관
    if (norm === "김정섭") {
      const rawStored = safeReadJson(KEYS.AUTH_PINS, null);
      const legacyHash =
        (typeof pins["김은순"] === "string" && pins["김은순"].startsWith("pin1_") ? pins["김은순"] : null) ||
        (rawStored && typeof rawStored["김은순"] === "string" && rawStored["김은순"].startsWith("pin1_")
          ? rawStored["김은순"]
          : null);
      if (legacyHash && legacyHash === hashPin("김은순", inputPin)) {
        pins["김정섭"] = hashPin("김정섭", inputPin);
        delete pins["김은순"];
        safeWriteJson(KEYS.AUTH_PINS, pins);
        return true;
      }
    }
    return false;
  }

  function changePin(author, currentPin, newPin) {
    // 공장 열람전용 계정은 비밀번호 변경 불가
    if (isFactoryViewer(getSessionAuthor())) {
      return { ok: false, error: "공장 열람 전용 계정은 비밀번호를 변경할 수 없습니다." };
    }
    const norm = normalizeAuthor(author);
    if (!isValidPin(currentPin)) return { ok: false, error: "현재 비밀번호는 영문·숫자 4~20자리로 입력해 주세요." };
    if (!verifyPin(norm, currentPin)) return { ok: false, error: `'${norm}' 작업자의 현재 비밀번호가 맞지 않습니다.` };
    if (!isValidPin(newPin)) return { ok: false, error: "새 비밀번호는 영문·숫자 4~20자리로 입력해 주세요." };
    if (currentPin === newPin) return { ok: false, error: "현재 비밀번호와 다른 비밀번호를 입력해 주세요." };

    const pins = getPins();
    pins[norm] = hashPin(norm, newPin);
    if (norm === "김정섭") delete pins["김은순"];
    safeWriteJson(KEYS.AUTH_PINS, pins);

    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && typeof ledger === "object") {
      ledger.authorPins = { ...pins };
      safeWriteJson(KEYS.STORE_LEDGER, ledger);
    }

    logActivity("portal", "비밀번호 변경", `${norm} 작업자 비밀번호 변경`, null, getActiveAuthor());
    broadcast({ type: "lumie:pins-updated" });
    return { ok: true };
  }

  function getSessionAuthor() {
    try {
      const raw =
        sessionStorage.getItem(KEYS.SESSION_AUTHOR) ||
        sessionStorage.getItem(KEYS.LEGACY_SESSION_AUTHOR);
      const val = mapLegacyAuthorName(raw);
      return val && AUTHORS.includes(val) ? val : null;
    } catch {
      return null;
    }
  }

  function getActiveAuthor() {
    const session = getSessionAuthor();
    if (session) return session;
    try {
      const last = mapLegacyAuthorName(localStorage.getItem(KEYS.LAST_AUTHOR));
      if (last && AUTHORS.includes(last)) return last;
    } catch {}
    return AUTHORS[0];
  }

  function loginAuthor(author) {
    const norm = normalizeAuthor(author);
    try {
      sessionStorage.setItem(KEYS.SESSION_AUTHOR, norm);
      if (ADMIN_AUTHORS.includes(norm)) {
        sessionStorage.setItem(KEYS.LEGACY_SESSION_AUTHOR, norm);
      } else {
        sessionStorage.removeItem(KEYS.LEGACY_SESSION_AUTHOR);
      }
      localStorage.setItem(KEYS.LAST_AUTHOR, norm);
    } catch {}

    if (ADMIN_AUTHORS.includes(norm)) {
      const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
      if (ledger && typeof ledger === "object") {
        ledger.activeAuthor = norm;
        safeWriteJson(KEYS.STORE_LEDGER, ledger);
      }
    }

    logActivity(
      "portal",
      norm === FACTORY_VIEWER ? "공장 작업자 열람 로그인" : "작업자 로그인",
      norm === FACTORY_VIEWER
        ? "공장 전용(열람전용) 계정으로 공장 발주 대시보드 입장"
        : `${norm} 작업자로 통합 대시보드 인증`,
      null,
      norm
    );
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
  // 2. 통합 작업 이력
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
      amount:
        amount !== null && amount !== undefined && !Number.isNaN(Number(amount))
          ? Number(amount)
          : null,
    };
    const log = getActivityLog();
    log.unshift(entry);
    if (log.length > 500) log.length = 500;
    safeWriteJson(KEYS.ACTIVITY_LOG, log);
    broadcast({ type: "lumie:activity-updated", entry });
    return entry;
  }

  function clearActivityLog() {
    if (isFactoryViewer()) return;
    safeWriteJson(KEYS.ACTIVITY_LOG, []);
    broadcast({ type: "lumie:activity-updated" });
  }

  // ──────────────────────────────
  // 3. 크로스-프레임 메시지 브로드캐스트
  // ──────────────────────────────
  function broadcast(payload) {
    const msg = { ...payload, _lumie: true, ts: Date.now() };
    try {
      if (global.parent && global.parent !== global) {
        global.parent.postMessage(msg, "*");
      }
    } catch {}
    try {
      global.dispatchEvent(new CustomEvent("lumie:event", { detail: msg }));
    } catch {}
    try {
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
  // 4. 데이터 자동 연동 엔진 (1 ↔ 2 ↔ 3 & 1 ↔ 4)
  // ──────────────────────────────
  const DEFAULT_BASE_STORES = [
    { id: "store-1", name: "홍콩 침사추이 플래그십" },
    { id: "store-2", name: "대만 타이베이 신이점" },
    { id: "store-3", name: "동대문 디자인센터 본점" },
    { id: "store-4", name: "홍콩 센트럴 IFC몰점" },
    { id: "store-5", name: "대만 가오슝 한신점" },
  ];

  const DEFAULT_BASE_DESIGNS = [
    { id: "design-1", name: "20수 싱글 오버핏 반팔 티셔츠", code: "TS-2026-01", defaultColors: ["블랙", "화이트", "멜란지 그레이"] },
    { id: "design-2", name: "경량 덕다운 퀄팅 패딩 조끼", code: "VT-2026-02", defaultColors: ["블랙", "카키", "베이지"] },
    { id: "design-3", name: "테이퍼드 밴딩 슬랙스 바지", code: "PT-2026-03", defaultColors: ["차콜", "네이비", "블랙"] },
    { id: "design-4", name: "헤비웨이트 후드 윈드브레이커 잠바", code: "JK-2026-04", defaultColors: ["블랙", "베이지", "카키"] },
  ];

  function ensureStoreLedgerState() {
    let ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && typeof ledger === "object" && Array.isArray(ledger.stores)) {
      return ledger;
    }

    const orderStores = safeReadJson(KEYS.ORDER_STORES, []);
    const srcStores =
      Array.isArray(orderStores) && orderStores.length > 0 ? orderStores : DEFAULT_BASE_STORES;

    const baseStores = srcStores.map((os, idx) => ({
      id: `st_ord_${os.id}`,
      linkedOrderStoreId: os.id,
      name: os.name,
      contact: "",
      memo: "발주 대시보드 자동 연동",
      createdBy: os.createdBy || ADMIN_AUTHORS[0],
      createdAt: Date.now() - (srcStores.length - idx) * 1000,
      records: [],
    }));

    ledger = {
      version: 3,
      sortMode: "ko-first",
      onlyUnpaid: false,
      activeAuthor: ADMIN_AUTHORS.includes(getActiveAuthor()) ? getActiveAuthor() : ADMIN_AUTHORS[0],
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

  // ── 4번 공장 발주 대시보드 상태 보장 및 탐색 헬퍼 ──
  function ensureFactoryState() {
    let fState = safeReadJson(KEYS.FACTORY, null);
    if (
      fState &&
      typeof fState === "object" &&
      Array.isArray(fState.stores) &&
      Array.isArray(fState.designs) &&
      Array.isArray(fState.orders)
    ) {
      if (!Array.isArray(fState.dailyWorkLogs)) fState.dailyWorkLogs = [];
      if (!Array.isArray(fState.workHistory)) fState.workHistory = [];
      return fState;
    }

    // 최초 초기화: 1번 발주 대시보드에 저장된 매장/디자인/주문이 있다면 그대로 초기 반영
    const orderStores = safeReadJson(KEYS.ORDER_STORES, []);
    const orderGarments = safeReadJson(KEYS.ORDER_GARMENTS, []);
    const orderCosts = safeReadJson(KEYS.ORDER_COSTS, {});
    const orderList = safeReadJson(KEYS.ORDER_LIST, []);

    const stores =
      Array.isArray(orderStores) && orderStores.length > 0
        ? orderStores.map((os) => ({
            id: os.id,
            linkedOrderStoreId: os.id,
            name: os.name,
            memo: "2번 발주 대시보드 자동 연동",
          }))
        : DEFAULT_BASE_STORES.map((s) => ({
            id: s.id,
            linkedOrderStoreId: s.id,
            name: s.name,
            memo: "2번 발주 대시보드 자동 연동",
          }));

    const designs =
      Array.isArray(orderGarments) && orderGarments.length > 0
        ? orderGarments.map((g, idx) => {
            const cost = orderCosts && orderCosts[g.id];
            const colors = Array.isArray(cost?.colorVariants)
              ? Array.from(new Set(cost.colorVariants.map((cv) => String(cv.color || "").trim()).filter(Boolean)))
              : ["블랙", "화이트"];
            return {
              id: `design_${g.id}`,
              linkedGarmentId: g.id,
              name: g.name,
              code: cost?.styleNo || `ST-${new Date().getFullYear()}-${String(idx + 1).padStart(2, "0")}`,
              defaultColors: colors.length > 0 ? colors : ["블랙", "화이트"],
            };
          })
        : DEFAULT_BASE_DESIGNS.map((d) => ({ ...d, defaultColors: [...d.defaultColors] }));

    const orders = [];
    if (Array.isArray(orderList) && orderList.length > 0) {
      orderList.forEach((o, idx) => {
        const st =
          stores.find((s) => s.linkedOrderStoreId === o.storeId || s.id === o.storeId) || stores[0];
        let ds = designs.find(
          (d) => String(d.name || "").trim().toLowerCase() === String(o.garmentName || "").trim().toLowerCase()
        );
        if (!ds && o.garmentName) {
          ds = {
            id: `design_ord_${Date.now()}_${idx}`,
            name: String(o.garmentName).trim(),
            code: "",
            defaultColors: o.color ? [String(o.color).trim()] : ["블랙"],
          };
          designs.push(ds);
        }
        if (st && ds && Number(o.quantity || 0) > 0) {
          const colorStr = String(o.color || "기본").trim();
          if (colorStr && !ds.defaultColors.includes(colorStr)) {
            ds.defaultColors.push(colorStr);
          }
          orders.push({
            id: `ord_sync_${o.id}`,
            linkedOrderId: o.id,
            storeId: st.id,
            designId: ds.id,
            orderDate: o.orderDate || getTodayLocal(),
            color: colorStr,
            quantity: Math.max(1, Math.round(Number(o.quantity || 0))),
            memo: o.memo || "2번 발주 자동연동",
            author: o.author || ADMIN_AUTHORS[0],
            createdAt: Date.now() - (orderList.length - idx) * 1000,
          });
        }
      });
    }

    fState = {
      version: 2,
      activeAuthor: ADMIN_AUTHORS.includes(getActiveAuthor()) ? getActiveAuthor() : ADMIN_AUTHORS[0],
      stores,
      designs,
      orders,
      dailyWorkLogs: [],
      workHistory: [],
    };
    safeWriteJson(KEYS.FACTORY, fState);
    return fState;
  }

  function findFactoryStore(fState, orderStoreId, storeName) {
    const trimmed = String(storeName || "").trim();
    if (orderStoreId) {
      const byLinked = fState.stores.find(
        (s) => s.linkedOrderStoreId === orderStoreId || s.id === orderStoreId
      );
      if (byLinked) return byLinked;
    }
    if (trimmed) {
      const byName = fState.stores.find(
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

  function findFactoryDesign(fState, garmentId, designName) {
    const trimmed = String(designName || "").trim();
    if (garmentId) {
      const byLinked = fState.designs.find(
        (d) => d.linkedGarmentId === garmentId || d.id === garmentId || d.id === `design_${garmentId}`
      );
      if (byLinked) return byLinked;
    }
    if (trimmed) {
      const byName = fState.designs.find(
        (d) => String(d.name || "").trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (byName) {
        if (garmentId && !byName.linkedGarmentId) {
          byName.linkedGarmentId = garmentId;
        }
        return byName;
      }
    }
    return null;
  }

  /**
   * [자동연동 ①-A] 1번 매장 추가 → 4번 공장 발주 매장 자동 추가
   */
  function syncStoreToFactory({ id, name, author }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) return { created: false };

    const op = normalizeAuthor(author || getActiveAuthor());
    const fState = ensureFactoryState();
    const existing = findFactoryStore(fState, id, cleanName);

    if (existing) {
      if (id && !existing.linkedOrderStoreId) {
        existing.linkedOrderStoreId = id;
        safeWriteJson(KEYS.FACTORY, fState);
      }
      return { created: false, store: existing };
    }

    const newFactoryStore = {
      id: id ? `st_ord_${id}` : `st_ord_${Date.now()}`,
      linkedOrderStoreId: id || null,
      name: cleanName,
      memo: `2번 발주 대시보드 자동 연동 (${op})`,
    };
    fState.stores.push(newFactoryStore);
    safeWriteJson(KEYS.FACTORY, fState);
    broadcast({ type: "lumie:factory-updated", reason: "store-added", storeName: cleanName });
    return { created: true, store: newFactoryStore };
  }

  /**
   * [자동연동 ①-B] 디자인 추가/이름·코드·색상갱신 → 5번 공장 발주 디자인 자동 반영
   * - replaceColors가 true여도 이미 공장 주문(orders)에 사용된 색상은 절대 삭제하지 않고 보호
   */
  function syncDesignToFactory({
    id,
    name,
    oldName = "",
    code = "",
    colors = [],
    replaceColors = false,
    sourceModule = "order",
    author,
  }) {
    const cleanName = String(name || "").trim();
    const cleanOld = String(oldName || "").trim();
    const cleanCode = String(code || "").trim();
    if (!cleanName) return { created: false };

    const op = normalizeAuthor(author || getActiveAuthor());
    const fState = ensureFactoryState();
    const cleanColors = Array.from(
      new Set((Array.isArray(colors) ? colors : []).map((c) => String(c || "").trim()).filter(Boolean))
    );

    const existing =
      findFactoryDesign(fState, id, cleanName) ||
      (cleanOld ? findFactoryDesign(fState, null, cleanOld) : null);

    if (existing) {
      let changed = false;
      if (id && !existing.linkedGarmentId) {
        existing.linkedGarmentId = id;
        changed = true;
      }
      if (cleanName && existing.name !== cleanName) {
        existing.name = cleanName;
        changed = true;
      }
      if (cleanCode && existing.code !== cleanCode) {
        existing.code = cleanCode;
        changed = true;
      }
      if (!Array.isArray(existing.defaultColors)) existing.defaultColors = [];

      if (replaceColors && cleanColors.length > 0) {
        // 이미 공장 발주 주문이 들어간 색상은 유지하여 이력 깨짐 방지
        const usedColors = new Set(
          (Array.isArray(fState.orders) ? fState.orders : [])
            .filter((o) => o.designId === existing.id)
            .map((o) => String(o.color || "").trim())
            .filter(Boolean)
        );
        const nextColors = Array.from(new Set([...cleanColors, ...usedColors]));
        if (JSON.stringify(existing.defaultColors) !== JSON.stringify(nextColors)) {
          existing.defaultColors = nextColors;
          changed = true;
        }
      } else {
        for (const c of cleanColors) {
          if (!existing.defaultColors.includes(c)) {
            existing.defaultColors.push(c);
            changed = true;
          }
        }
      }

      if (changed) {
        safeWriteJson(KEYS.FACTORY, fState);
        broadcast({
          type: "lumie:factory-updated",
          reason: sourceModule === "new-arrivals" ? "new-arrival-synced" : "design-updated",
          designName: cleanName,
        });
      }
      return { created: false, design: existing };
    }

    const newDesign = {
      id: id ? `design_ord_${id}` : `design_ord_${Date.now()}`,
      linkedGarmentId: id || null,
      name: cleanName,
      code: cleanCode,
      defaultColors: cleanColors.length > 0 ? cleanColors : ["블랙", "화이트"],
    };
    fState.designs.push(newDesign);
    safeWriteJson(KEYS.FACTORY, fState);

    logActivity(
      sourceModule === "new-arrivals" ? "new-arrivals" : "order",
      sourceModule === "new-arrivals" ? "신상 등록 → 공장발주 자동연동" : "디자인 추가 → 공장발주 자동연동",
      `'${cleanName}' 디자인을 5번 공장 발주 대시보드에 자동 등록`,
      null,
      op
    );
    broadcast({
      type: "lumie:factory-updated",
      reason: sourceModule === "new-arrivals" ? "new-arrival-synced" : "design-added",
      designName: cleanName,
    });
    return { created: true, design: newDesign };
  }

  // ──────────────────────────────
  // 4-0. 정밀 원가 계산 공식 (order-src/utils/calculator.ts 와 100% 동일)
  // ──────────────────────────────
  function calcEffectiveQty(qty, lossPercent) {
    const q = Number(qty || 0);
    if (!q) return 0;
    return q * (1 + Number(lossPercent || 0) / 100);
  }

  function calcCostItemSubtotal(item) {
    if (!item) return 0;
    return Math.round(Number(item.price || 0) * calcEffectiveQty(item.qty, item.lossPercent));
  }

  function calcUnitTotalCost(items) {
    if (!Array.isArray(items)) return 0;
    return items.reduce((sum, it) => sum + calcCostItemSubtotal(it), 0);
  }

  function calcSellingPrice(unitCost, marginType, percent) {
    const u = Number(unitCost || 0);
    const p = Number(percent || 0);
    if (u <= 0) return { sellingPrice: 0, unitProfit: 0, error: false };
    if (marginType === "margin") {
      if (p >= 100) return { sellingPrice: 0, unitProfit: 0, error: true };
      const sp = Math.round(u / (1 - p / 100));
      return { sellingPrice: sp, unitProfit: sp - u, error: false };
    }
    const sp = Math.round(u * (1 + p / 100));
    return { sellingPrice: sp, unitProfit: sp - u, error: false };
  }

  const DEFAULT_COLOR_HEX = {
    블랙: "#262626",
    검정: "#262626",
    화이트: "#f9fafb",
    흰색: "#f9fafb",
    아이보리: "#f5f0e1",
    베이지: "#d6c3a5",
    차콜: "#4b5563",
    그레이: "#8f9499",
    "멜란지 그레이": "#9ca3af",
    네이비: "#1e2f4d",
    진곤색: "#1e2f4d",
    카키: "#6c7351",
    찐카키: "#4d5539",
    체리핑크: "#d64571",
    연핑크: "#f4b8c8",
    노랑: "#f0c84b",
    빨강: "#c83232",
    찐빨강: "#a61c24",
    청: "#4a6fa5",
    브라운: "#7a543e",
  };

  function guessCategoryFromName(name) {
    const n = String(name || "");
    if (/바지|팬츠|슬랙스|데님팬츠|배기/.test(n)) return "바지/하의";
    if (/조끼|베스트|vest/i.test(n)) return "조끼/상의";
    if (/자켓|재킷|코트|점퍼|잠바|패딩|윈드|후드/.test(n)) return "아우터/점퍼";
    if (/원피스|세트/.test(n)) return "원피스/세트";
    return "블라우스/상의";
  }

  function createDefaultCostItems() {
    return [
      { id: `ci_${Date.now()}_1`, name: "메인 원단", category: "fabric", unit: "야드(yd)", price: 6500, qty: 1.5, lossPercent: 5, notes: "원단 로스 5%" },
      { id: `ci_${Date.now()}_2`, name: "봉제 공임", category: "labor", unit: "건", price: 4500, qty: 1, lossPercent: 0, notes: "기본 공임" },
      { id: `ci_${Date.now()}_3`, name: "부자재 세트 (라벨/택)", category: "submaterial", unit: "세트", price: 500, qty: 1, lossPercent: 0, notes: "" },
      { id: `ci_${Date.now()}_4`, name: "개별 포장 폴리백", category: "packaging", unit: "개", price: 250, qty: 1, lossPercent: 0, notes: "" },
    ];
  }

  /**
   * 1번 신상 대시보드 상태 보장:
   * 기존 2번 발주 대시보드(app_garments + app_garment_costs_map_v4)에 이미 저장된 실데이터가 있으면
   * 100% 무손실로 1번 신상 대시보드에 자동 편입(마이그레이션)합니다.
   */
  function ensureNewArrivalsState() {
    const existingList = safeReadJson(KEYS.NEW_ARRIVALS, null);
    const orderGarments = safeReadJson(KEYS.ORDER_GARMENTS, []);
    const orderCosts = safeReadJson(KEYS.ORDER_COSTS, {});
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;

    const list = Array.isArray(existingList) ? [...existingList] : [];
    let changed = !Array.isArray(existingList);

    if (Array.isArray(orderGarments) && orderGarments.length > 0) {
      orderGarments.forEach((g, idx) => {
        if (!g || !g.id || !g.name) return;
        const already = list.find(
          (na) =>
            na.id === g.id ||
            na.linkedGarmentId === g.id ||
            String(na.name || "").trim().toLowerCase() === String(g.name || "").trim().toLowerCase()
        );
        if (already) {
          if (!already.linkedGarmentId) {
            already.linkedGarmentId = g.id;
            changed = true;
          }
          return;
        }

        const cData = (orderCosts && orderCosts[g.id]) || null;
        const colorList =
          Array.isArray(cData?.colorVariants) && cData.colorVariants.length > 0
            ? cData.colorVariants.map((cv) => {
                const cn = String(cv.color || "기본").trim();
                return {
                  name: cn,
                  hex: DEFAULT_COLOR_HEX[cn] || "#b86439",
                  confirmed: true,
                  qty: Number(cv.qty || 0),
                  photos: { front: null, back: null, side: null },
                };
              })
            : [
                { name: "블랙", hex: "#262626", confirmed: true, qty: 50, photos: { front: null, back: null, side: null } },
                { name: "화이트", hex: "#f9fafb", confirmed: true, qty: 50, photos: { front: null, back: null, side: null } },
              ];

        const costItems =
          Array.isArray(cData?.items) && cData.items.length > 0
            ? cData.items.map((it, iIdx) => ({
                id: it.id || `ci_${g.id}_${iIdx}`,
                name: String(it.name || "항목"),
                category: it.category || "other",
                unit: it.unit || "건",
                price: Number(it.price || 0),
                qty: Number(it.qty || 0),
                lossPercent: Number(it.lossPercent || 0),
                notes: it.notes || "",
              }))
            : createDefaultCostItems();

        list.push({
          id: g.id,
          linkedGarmentId: g.id,
          styleCode: cData?.styleNo || `LM-${String(curYear).slice(2)}${String(curMonth).padStart(2, "0")}-${String(idx + 1).padStart(2, "0")}`,
          name: g.name,
          year: curYear,
          month: curMonth,
          season: `${String(curYear).slice(2)} ${curMonth >= 2 && curMonth <= 7 ? "SS" : "FW"}`,
          category: guessCategoryFromName(g.name),
          stage: 6,
          colors: colorList,
          fabric: costItems.find((it) => it.category === "fabric")?.name || "",
          sizes: "FREE",
          labelNote: "",
          clientName: cData?.clientName || "",
          factoryName: cData?.clientName || "",
          orderQty: Number(cData?.orderQty || 100),
          marginType: cData?.marginType === "margin" ? "margin" : "markup",
          marginPercent: Number(cData?.marginPercent ?? 35),
          applyVat: cData ? cData.applyVat !== false : true,
          costItems,
          photoChecks: { hangerFrontBack: false, modelFront: false, modelSide: false, modelBack: false, detailLabel: false },
          modelImages: [],
          labelPhotos: { main: [], care: [], point: [] },
          syncedToOrder: true,
          syncedAt: getTodayLocal(),
          author: normalizeAuthor(g.createdBy || cData?.updatedBy || ADMIN_AUTHORS[0]),
          updatedAt: getTodayLocal(),
          notes: [
            {
              author: normalizeAuthor(g.createdBy || ADMIN_AUTHORS[0]),
              date: getTodayLocal(),
              text: "기존 발주 대시보드 등록 의류 및 정밀 원가 데이터 자동 편입",
            },
          ],
        });
        changed = true;
      });
    }

    if (changed) {
      const isIdbMirror = (() => {
        try {
          return localStorage.getItem(KEYS.NEW_ARRIVALS_IDB_ONLY) === "1";
        } catch {
          return false;
        }
      })();
      if (!isIdbMirror) {
        saveNewArrivalsFull(list).catch(() => {});
      }
    }
    return list;
  }

  /**
   * [자동연동 0] 1번 신상 등록/수정 → 2번 발주 대시보드(app_garments + app_garment_costs_map_v4) + 5번 공장 발주 즉시 자동 반영
   * - 이름 변경 시 기존 발주(app_store_orders)의 garmentName도 안전하게 함께 갱신하여 월별 손익/누적수량 누락 방지
   * - 숫자 정확성: costItems, marginType, marginPercent, applyVat를 Order 모듈과 100% 동일 스키마로 기록
   */
  function syncNewArrivalToOrderAndFactory(item, { oldName = "", author, isNew = false } = {}) {
    if (!item || !String(item.name || "").trim()) return { ok: false };

    const op = normalizeAuthor(author || item.author || getActiveAuthor());
    const cleanName = String(item.name).trim();
    const cleanOld = String(oldName || "").trim();
    const cleanCode = String(item.styleCode || "").trim();

    // 1) 2번 발주 대시보드 app_garments 동기화
    let garments = safeReadJson(KEYS.ORDER_GARMENTS, []);
    if (!Array.isArray(garments)) garments = [];

    const targetGarmentId = item.linkedGarmentId || item.id;
    let gMatch =
      garments.find((g) => g.id === targetGarmentId) ||
      (cleanOld && garments.find((g) => String(g.name || "").trim().toLowerCase() === cleanOld.toLowerCase())) ||
      garments.find((g) => String(g.name || "").trim().toLowerCase() === cleanName.toLowerCase()) ||
      null;

    let finalGarmentId = targetGarmentId;
    let prevGarmentName = cleanOld;
    let createdInOrder = false;

    if (gMatch) {
      finalGarmentId = gMatch.id;
      if (!prevGarmentName && gMatch.name !== cleanName) prevGarmentName = gMatch.name;
      gMatch.name = cleanName;
    } else {
      gMatch = { id: finalGarmentId, name: cleanName, createdBy: op };
      garments.push(gMatch);
      createdInOrder = true;
    }
    safeWriteJson(KEYS.ORDER_GARMENTS, garments);

    // 1-B) 이름 변경 시 기존 주문 내역(app_store_orders)의 garmentName도 안전하게 동기화
    if (prevGarmentName && prevGarmentName !== cleanName) {
      const orders = safeReadJson(KEYS.ORDER_LIST, null);
      if (Array.isArray(orders)) {
        let ordersChanged = false;
        orders.forEach((o) => {
          if (String(o.garmentName || "").trim() === prevGarmentName) {
            o.garmentName = cleanName;
            ordersChanged = true;
          }
        });
        if (ordersChanged) safeWriteJson(KEYS.ORDER_LIST, orders);
      }
    }

    // 2) 2번 발주 대시보드 app_garment_costs_map_v4 동기화 (정밀 원가 계산기 데이터)
    let costsMap = safeReadJson(KEYS.ORDER_COSTS, {});
    if (!costsMap || typeof costsMap !== "object") costsMap = {};
    const prevCost = costsMap[finalGarmentId] || {};
    const prevVariants = Array.isArray(prevCost.colorVariants) ? prevCost.colorVariants : [];

    const rawColors = Array.isArray(item.colors) && item.colors.length > 0
      ? item.colors
      : [{ name: "블랙" }, { name: "화이트" }];

    const orderQty = Math.max(1, Math.round(Number(item.orderQty || item.moq || prevCost.orderQty || 100)));
    const defaultPerColorQty = Math.max(1, Math.round(orderQty / rawColors.length));

    const colorVariants = rawColors.map((c, idx) => {
      const cName = String(typeof c === "string" ? c : c.name || "기본").trim();
      const matchedPrev = prevVariants.find((pv) => String(pv.color || "").trim() === cName);
      return {
        id: matchedPrev?.id || `cv_${finalGarmentId}_${idx}`,
        color: cName,
        qty: Number(c?.qty || matchedPrev?.qty || defaultPerColorQty),
      };
    });

    const cleanItems =
      Array.isArray(item.costItems) && item.costItems.length > 0
        ? item.costItems.map((ci, idx) => ({
            id: ci.id || `ci_${finalGarmentId}_${idx}`,
            name: String(ci.name || "항목"),
            category: ci.category || "other",
            unit: String(ci.unit || "건"),
            price: Math.max(0, Number(ci.price || 0)),
            qty: Math.max(0, Number(ci.qty || 0)),
            lossPercent: Math.max(0, Number(ci.lossPercent || 0)),
            notes: String(ci.notes || ""),
          }))
        : Array.isArray(prevCost.items) && prevCost.items.length > 0
          ? prevCost.items
          : createDefaultCostItems();

    const marginType = item.marginType === "margin" ? "margin" : "markup";
    const marginPercent = Math.max(0, Number(item.marginPercent ?? prevCost.marginPercent ?? 35));
    const applyVat = item.applyVat !== false;

    costsMap[finalGarmentId] = {
      productName: cleanName,
      styleNo: cleanCode || prevCost.styleNo || `LM-${finalGarmentId.slice(-4)}`,
      clientName: String(item.clientName || item.factoryName || prevCost.clientName || "").trim(),
      colorVariants,
      orderQty,
      marginType,
      marginPercent,
      applyVat,
      items: cleanItems,
      updatedBy: op,
    };
    safeWriteJson(KEYS.ORDER_COSTS, costsMap);

    // 3) 5번 공장 발주 대시보드(lumie_factory_order_dashboard_v1) 즉시 자동 반영
    const factoryRes = syncDesignToFactory({
      id: finalGarmentId,
      name: cleanName,
      oldName: prevGarmentName,
      code: cleanCode,
      colors: colorVariants.map((cv) => cv.color),
      replaceColors: true,
      sourceModule: "new-arrivals",
      author: op,
    });

    // 4) 활동 이력 기록 및 전 모듈 브로드캐스트
    const unitCost = calcUnitTotalCost(cleanItems);
    const sp = calcSellingPrice(unitCost, marginType, marginPercent).sellingPrice;
    if (isNew || createdInOrder) {
      logActivity(
        "new-arrivals",
        "신상 등록 → 발주·공장 자동연동",
        `'${cleanName}' (${colorVariants.length}컬러 · 원가 ${formatMoney(unitCost)} · 공급가 ${formatMoney(sp)}) → 2번 발주 · 5번 공장 즉시 반영`,
        sp,
        op
      );
    } else {
      logActivity(
        "new-arrivals",
        "신상·원가 수정 → 발주·공장 반영",
        `'${cleanName}' (원가 ${formatMoney(unitCost)} · 공급가 ${formatMoney(sp)} · ${colorVariants.length}컬러)`,
        sp,
        op
      );
    }

    broadcast({
      type: "lumie:new-arrivals-updated",
      reason: isNew ? "new-arrival-added" : "new-arrival-updated",
      garmentId: finalGarmentId,
      designName: cleanName,
    });
    broadcast({
      type: "lumie:order-updated",
      reason: isNew ? "new-arrival-added" : "new-arrival-updated",
      garmentId: finalGarmentId,
      designName: cleanName,
    });

    return {
      ok: true,
      garmentId: finalGarmentId,
      createdInOrder,
      createdInFactory: Boolean(factoryRes?.created),
      unitCost,
      sellingPrice: sp,
    };
  }

  /**
   * 1번 신상 삭제 전 2번 발주 · 5번 공장 발주의 기존 주문 영향도 조회 (장부·주문 보호)
   */
  function getLinkedDesignImpact({ id, name }) {
    const trimmed = String(name || "").trim().toLowerCase();
    const result = {
      orderExists: false,
      orderCount: 0,
      orderTotalQty: 0,
      factoryExists: false,
      factoryOrderCount: 0,
      factoryTotalQty: 0,
      hasOrders: false,
    };

    const garments = safeReadJson(KEYS.ORDER_GARMENTS, []);
    if (Array.isArray(garments)) {
      result.orderExists = garments.some(
        (g) => g.id === id || (trimmed && String(g.name || "").trim().toLowerCase() === trimmed)
      );
    }

    const orderList = safeReadJson(KEYS.ORDER_LIST, []);
    if (Array.isArray(orderList) && trimmed) {
      const matchedOrders = orderList.filter(
        (o) => String(o.garmentName || "").trim().toLowerCase() === trimmed
      );
      result.orderCount = matchedOrders.length;
      result.orderTotalQty = matchedOrders.reduce((s, o) => s + Math.max(0, Number(o.quantity || 0)), 0);
    }

    const fState = safeReadJson(KEYS.FACTORY, null);
    if (fState && Array.isArray(fState.designs)) {
      const fDesign = findFactoryDesign(fState, id, name);
      if (fDesign) {
        result.factoryExists = true;
        const fOrders = Array.isArray(fState.orders)
          ? fState.orders.filter((o) => o.designId === fDesign.id)
          : [];
        result.factoryOrderCount = fOrders.length;
        result.factoryTotalQty = fOrders.reduce((s, o) => s + Math.max(0, Number(o.quantity || 0)), 0);
      }
    }

    result.hasOrders = result.orderCount > 0 || result.factoryOrderCount > 0;
    return result;
  }

  /**
   * 1번 신상 삭제 시 2번 발주 · 5번 공장 발주 연동 정리 (기존 주문 내역·입출금 장부는 절대 훼손하지 않음)
   */
  function removeNewArrivalFromLinkedModules({ id, name, removeFromOrder = true, removeFromFactory = true, author }) {
    const cleanName = String(name || "").trim();
    const trimmed = cleanName.toLowerCase();
    const op = normalizeAuthor(author || getActiveAuthor());
    let removedOrder = false;
    let removedFactory = false;

    if (removeFromOrder) {
      const garments = safeReadJson(KEYS.ORDER_GARMENTS, null);
      if (Array.isArray(garments)) {
        const matched = garments.find(
          (g) => g.id === id || (trimmed && String(g.name || "").trim().toLowerCase() === trimmed)
        );
        if (matched) {
          const nextGarments = garments.filter((g) => g.id !== matched.id);
          safeWriteJson(KEYS.ORDER_GARMENTS, nextGarments);
          const costsMap = safeReadJson(KEYS.ORDER_COSTS, null);
          if (costsMap && typeof costsMap === "object" && costsMap[matched.id]) {
            delete costsMap[matched.id];
            safeWriteJson(KEYS.ORDER_COSTS, costsMap);
          }
          removedOrder = true;
          broadcast({ type: "lumie:order-updated", reason: "new-arrival-deleted", designName: cleanName });
        }
      }
    }

    if (removeFromFactory) {
      const fState = safeReadJson(KEYS.FACTORY, null);
      if (fState && Array.isArray(fState.designs)) {
        const matched = findFactoryDesign(fState, id, cleanName);
        if (matched) {
          const hasFactoryOrders =
            Array.isArray(fState.orders) && fState.orders.some((o) => o.designId === matched.id);
          // 공장 주문 내역이 없는 디자인만 깔끔하게 제거 (주문이 있으면 공장 이력 보호)
          if (!hasFactoryOrders) {
            fState.designs = fState.designs.filter((d) => d.id !== matched.id);
            safeWriteJson(KEYS.FACTORY, fState);
            removedFactory = true;
            broadcast({ type: "lumie:factory-updated", reason: "design-deleted", designName: cleanName });
          }
        }
      }
    }

    logActivity(
      "new-arrivals",
      "신상 디자인 삭제",
      `'${cleanName}' 삭제 (${[
        removedOrder ? "2번 발주 목록 제외" : null,
        removedFactory ? "5번 공장 디자인 제외" : null,
      ]
        .filter(Boolean)
        .join(" · ") || "기존 발주/공장 이력 유지"})`,
      null,
      op
    );
    broadcast({ type: "lumie:new-arrivals-updated", reason: "new-arrival-deleted", designName: cleanName });
    return { removedOrder, removedFactory };
  }

  /**
   * [자동연동 ②-B] 1번 매장에 발주 등록(색상별 수량 전부) → 4번 공장 발주 주문 자동 추가
   */
  function syncOrdersToFactory({ orders, storeName, designId = null, designCode = "", designColors = [], author }) {
    if (!Array.isArray(orders) || orders.length === 0) return { syncedCount: 0, totalQty: 0 };

    const op = normalizeAuthor(author || getActiveAuthor());
    const fState = ensureFactoryState();
    let syncedCount = 0;
    let totalQty = 0;

    for (const order of orders) {
      const qty = Math.round(Number(order.quantity || 0));
      if (qty <= 0) continue;

      // 1) 매장 자동 보장
      let targetStore = findFactoryStore(fState, order.storeId, storeName);
      if (!targetStore) {
        targetStore = {
          id: order.storeId ? `st_ord_${order.storeId}` : `st_ord_${Date.now()}_${syncedCount}`,
          linkedOrderStoreId: order.storeId || null,
          name: String(storeName || "연동 매장").trim(),
          memo: `2번 발주 대시보드 자동 연동 (${op})`,
        };
        fState.stores.push(targetStore);
      }

      // 2) 디자인 자동 보장 (+ 색상 자동 포함)
      const gName = String(order.garmentName || "의류 디자인").trim();
      const colorStr = String(order.color || "기본").trim();
      let targetDesign = findFactoryDesign(fState, designId, gName);
      if (!targetDesign) {
        const initColors = Array.from(
          new Set([...(Array.isArray(designColors) ? designColors : []), colorStr].filter(Boolean))
        );
        targetDesign = {
          id: designId ? `design_ord_${designId}` : `design_ord_${Date.now()}_${syncedCount}`,
          linkedGarmentId: designId || null,
          name: gName,
          code: String(designCode || "").trim(),
          defaultColors: initColors.length > 0 ? initColors : ["블랙"],
        };
        fState.designs.push(targetDesign);
      } else {
        if (!Array.isArray(targetDesign.defaultColors)) targetDesign.defaultColors = [];
        if (colorStr && !targetDesign.defaultColors.includes(colorStr)) {
          targetDesign.defaultColors.push(colorStr);
        }
      }

      // 3) 동일 발주 ID 중복 방지
      if (order.id && fState.orders.some((o) => o.linkedOrderId === order.id)) {
        continue;
      }

      fState.orders.push({
        id: `ord_sync_${order.id || Date.now() + "_" + syncedCount}`,
        linkedOrderId: order.id || null,
        storeId: targetStore.id,
        designId: targetDesign.id,
        orderDate: order.orderDate || getTodayLocal(),
        color: colorStr,
        quantity: qty,
        memo: order.memo || "2번 발주 자동연동",
        author: op,
        createdAt: Date.now() + syncedCount,
      });

      syncedCount += 1;
      totalQty += qty;
    }

    if (syncedCount > 0) {
      safeWriteJson(KEYS.FACTORY, fState);
      logActivity(
        "factory",
        "발주 자동연동 수신",
        `${storeName || "매장"} · ${orders[0]?.garmentName || ""} ${syncedCount}개 색상 총 ${totalQty.toLocaleString("ko-KR")}장 자동 반영`,
        null,
        op
      );
      broadcast({
        type: "lumie:factory-updated",
        reason: "orders-synced",
        storeName,
        syncedCount,
        totalQty,
      });
    }

    return { syncedCount, totalQty };
  }

  /**
   * 1번 발주 삭제 시 4번 공장 발주의 연동 주문도 함께 삭제
   */
  function removeLinkedOrderFromFactory(orderId, author) {
    if (!orderId) return false;
    const fState = safeReadJson(KEYS.FACTORY, null);
    if (!fState || !Array.isArray(fState.orders)) return false;

    const beforeLen = fState.orders.length;
    fState.orders = fState.orders.filter((o) => o.linkedOrderId !== orderId);
    if (fState.orders.length !== beforeLen) {
      safeWriteJson(KEYS.FACTORY, fState);
      broadcast({ type: "lumie:factory-updated", reason: "order-deleted" });
      return true;
    }
    return false;
  }

  /**
   * [자동연동 ①] 1번 발주 대시보드 매장 추가 → 2번 매장별 입출금 + 4번 공장 발주 매장 동시 자동 추가
   */
  function syncStoreFromOrder({ id, name, author }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) return { created: false };

    const op = normalizeAuthor(author || getActiveAuthor());
    const ledger = ensureStoreLedgerState();
    let existing = findLedgerStore(ledger, id, cleanName);
    let createdInLedger = false;

    if (existing) {
      if (id && !existing.linkedOrderStoreId) {
        existing.linkedOrderStoreId = id;
        ledger.updatedAt = new Date().toISOString();
        safeWriteJson(KEYS.STORE_LEDGER, ledger);
      }
    } else {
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
      createdInLedger = true;
      existing = newLedgerStore;
    }

    // 4번 공장 발주 대시보드에도 매장 자동 추가!
    const factoryRes = syncStoreToFactory({ id, name: cleanName, author: op });

    if (createdInLedger || factoryRes.created) {
      logActivity(
        "order",
        "매장 추가 → 입출금·공장발주 자동연동",
        `'${cleanName}' 매장을 2번 발주 · 3번 입출금 · 5번 공장발주에 자동 추가`,
        null,
        op
      );
      broadcast({ type: "lumie:store-ledger-updated", reason: "store-added", storeName: cleanName });
    }

    return { created: createdInLedger || factoryRes.created, store: existing, factoryCreated: factoryRes.created };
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
        "발주 등록 → 출고·공장 자동반영",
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
   * 1번 발주 삭제 시 2번 출고 + 4번 공장발주 연동 내역 동시 정리
   */
  function removeLinkedOrderFromStoreLedger(orderId, author) {
    if (!orderId) return false;
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    let removed = false;
    let removedStoreName = "";
    let removedShip = 0;

    if (ledger && Array.isArray(ledger.stores)) {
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
          "발주 삭제 → 출고·공장 연동취소",
          `${removedStoreName} 발주 연동 출고 ${formatMoney(removedShip)} 취소`,
          -removedShip,
          author || getActiveAuthor()
        );
        broadcast({ type: "lumie:store-ledger-updated", reason: "order-deleted" });
      }
    }

    // 4번 공장 발주 연동 주문도 함께 제거
    removeLinkedOrderFromFactory(orderId, author);
    return removed;
  }

  /**
   * 1번 발주에서 매장 삭제 전 2번 입출금 · 4번 공장 발주 영향도(거래 건수/미수금/주문 건수) 조회
   */
  function getLinkedStoreImpact({ id, name }) {
    const trimmed = String(name || "").trim().toLowerCase();
    const result = {
      ledgerExists: false,
      ledgerRecordCount: 0,
      ledgerShip: 0,
      ledgerPay: 0,
      ledgerBalance: 0,
      factoryExists: false,
      factoryOrderCount: 0,
      factoryTotalQty: 0,
      hasLinkedHistory: false,
    };

    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && Array.isArray(ledger.stores)) {
      const matched =
        (id && ledger.stores.find((s) => s.linkedOrderStoreId === id)) ||
        (trimmed && ledger.stores.find((s) => String(s.name || "").trim().toLowerCase() === trimmed)) ||
        null;
      if (matched) {
        result.ledgerExists = true;
        const recs = Array.isArray(matched.records) ? matched.records : [];
        result.ledgerRecordCount = recs.length;
        for (const r of recs) {
          result.ledgerShip += Number(r.ship || 0);
          result.ledgerPay += Number(r.pay || 0);
        }
        result.ledgerBalance = result.ledgerShip - result.ledgerPay;
      }
    }

    const fState = safeReadJson(KEYS.FACTORY, null);
    if (fState && Array.isArray(fState.stores)) {
      const matched =
        (id && fState.stores.find((s) => s.linkedOrderStoreId === id || s.id === id)) ||
        (trimmed && fState.stores.find((s) => String(s.name || "").trim().toLowerCase() === trimmed)) ||
        null;
      if (matched) {
        result.factoryExists = true;
        const orders = Array.isArray(fState.orders)
          ? fState.orders.filter((o) => o.storeId === matched.id)
          : [];
        result.factoryOrderCount = orders.length;
        result.factoryTotalQty = orders.reduce((s, o) => s + Math.max(0, Number(o.quantity || 0)), 0);
      }
    }

    result.hasLinkedHistory = result.ledgerRecordCount > 0 || result.factoryOrderCount > 0;
    return result;
  }

  /**
   * 1번 발주 매장 삭제 시 2번 매장별 입출금 · 4번 공장 발주 연동 삭제 (사용자 선택/조건부)
   */
  function removeStoreFromLinkedModules({
    id,
    name,
    removeLedger = true,
    removeFactory = true,
    author,
  }) {
    const cleanName = String(name || "").trim();
    const op = normalizeAuthor(author || getActiveAuthor());
    let removedLedger = false;
    let removedFactory = false;
    let removedFactoryOrders = 0;

    if (removeLedger) {
      const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
      if (ledger && Array.isArray(ledger.stores)) {
        const matched = findLedgerStore(ledger, id, cleanName);
        if (matched) {
          ledger.stores = ledger.stores.filter((s) => s.id !== matched.id);
          ledger.updatedAt = new Date().toISOString();
          safeWriteJson(KEYS.STORE_LEDGER, ledger);
          removedLedger = true;
          syncStorePaymentsToPartnership();
          broadcast({
            type: "lumie:store-ledger-updated",
            reason: "store-deleted",
            storeName: matched.name || cleanName,
          });
        }
      }
    }

    if (removeFactory) {
      const fState = safeReadJson(KEYS.FACTORY, null);
      if (fState && Array.isArray(fState.stores)) {
        const matched = findFactoryStore(fState, id, cleanName);
        if (matched) {
          fState.stores = fState.stores.filter((s) => s.id !== matched.id);
          if (Array.isArray(fState.orders)) {
            const before = fState.orders.length;
            fState.orders = fState.orders.filter((o) => o.storeId !== matched.id);
            removedFactoryOrders = before - fState.orders.length;
          }
          safeWriteJson(KEYS.FACTORY, fState);
          removedFactory = true;
          broadcast({
            type: "lumie:factory-updated",
            reason: "store-deleted",
            storeName: matched.name || cleanName,
          });
        }
      }
    }

    if (removedLedger || removedFactory) {
      const targets = [
        removedLedger ? "3번 입출금" : null,
        removedFactory ? `5번 공장 발주${removedFactoryOrders > 0 ? `(주문 ${removedFactoryOrders}건)` : ""}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      logActivity(
        "order",
        "매장 연동 삭제",
        `'${cleanName}' 매장 → ${targets} 동시 삭제`,
        null,
        op
      );
    }

    return { removedLedger, removedFactory, removedFactoryOrders };
  }

  /**
   * 1번 발주에서 매장 상호명 변경 시 2번 입출금 · 3번 자금관리 · 4번 공장 발주 동시 자동 변경
   */
  function syncRenamedStoreFromOrder({ id, oldName, newName, author }) {
    const cleanOld = String(oldName || "").trim();
    const cleanNew = String(newName || "").trim();
    if (!cleanNew || cleanOld === cleanNew) {
      return { updatedLedger: false, updatedFactory: false };
    }

    const op = normalizeAuthor(author || getActiveAuthor());
    let updatedLedger = false;
    let updatedFactory = false;

    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    if (ledger && Array.isArray(ledger.stores)) {
      const matched = findLedgerStore(ledger, id, cleanOld);
      if (matched) {
        matched.name = cleanNew;
        if (id && !matched.linkedOrderStoreId) matched.linkedOrderStoreId = id;
        ledger.updatedAt = new Date().toISOString();
        safeWriteJson(KEYS.STORE_LEDGER, ledger);
        updatedLedger = true;
        syncStorePaymentsToPartnership();
        broadcast({
          type: "lumie:store-ledger-updated",
          reason: "store-renamed",
          oldName: cleanOld,
          storeName: cleanNew,
        });
      }
    }

    const fState = safeReadJson(KEYS.FACTORY, null);
    if (fState && Array.isArray(fState.stores)) {
      const matched = findFactoryStore(fState, id, cleanOld);
      if (matched) {
        matched.name = cleanNew;
        if (id && !matched.linkedOrderStoreId) matched.linkedOrderStoreId = id;
        safeWriteJson(KEYS.FACTORY, fState);
        updatedFactory = true;
        broadcast({
          type: "lumie:factory-updated",
          reason: "store-renamed",
          oldName: cleanOld,
          storeName: cleanNew,
        });
      }
    }

    if (updatedLedger || updatedFactory) {
      logActivity(
        "order",
        "매장 상호 연동 변경",
        `'${cleanOld}' → '${cleanNew}' (3번 입출금·5번 공장 발주 자동 반영)`,
        null,
        op
      );
    }

    return { updatedLedger, updatedFactory };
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
        bucket.authors.size > 0 ? Array.from(bucket.authors).join(", ") : ADMIN_AUTHORS[0];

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
    const newArrivals = safeReadJson(KEYS.NEW_ARRIVALS, []);
    const orderStores = safeReadJson(KEYS.ORDER_STORES, []);
    const orderList = safeReadJson(KEYS.ORDER_LIST, []);
    const ledger = safeReadJson(KEYS.STORE_LEDGER, null);
    const partnership = safeReadJson(KEYS.PARTNERSHIP, null);
    const factory = safeReadJson(KEYS.FACTORY, null);
    const inventory = safeReadJson(KEYS.INVENTORY, null);

    const newArrivalCount = Array.isArray(newArrivals) ? newArrivals.length : 0;
    const newArrivalColorCount = Array.isArray(newArrivals)
      ? newArrivals.reduce((s, na) => s + (Array.isArray(na.colors) ? na.colors.length : 0), 0)
      : 0;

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

    let factoryDesignCount = 0;
    let factoryTotalOrdered = 0;
    let factorySavedWork = 0;
    if (factory && typeof factory === "object") {
      factoryDesignCount = Array.isArray(factory.designs) ? factory.designs.length : 0;
      factoryTotalOrdered = Array.isArray(factory.orders)
        ? factory.orders.reduce((s, o) => s + Math.max(0, Number(o.quantity || 0)), 0)
        : 0;
      factorySavedWork = Array.isArray(factory.dailyWorkLogs)
        ? factory.dailyWorkLogs.reduce((s, l) => s + Math.max(0, Number(l.quantity || 0)), 0)
        : 0;
    }

    // 6번 재고 관리 요약 집계 (공장 생산 - 매장 발주 = 자동 남는 수량 + 수동 재고 변동)
    let inventoryTotalStock = 0;
    let inventoryLeftover = 0;
    {
      const skuMap = new Map(); // designKey::color -> { ord, prod, extra, inQ, outQ, adj }
      const dIdToKey = new Map();
      const nameToKey = new Map();
      const normKey = (s) => String(s || "").trim().toLowerCase();
      if (Array.isArray(newArrivals)) {
        for (const na of newArrivals) {
          if (!na || !na.name) continue;
          const k = na.linkedGarmentId || na.id;
          dIdToKey.set(na.id, k);
          if (na.linkedGarmentId) dIdToKey.set(na.linkedGarmentId, k);
          nameToKey.set(normKey(na.name), k);
        }
      }
      if (factory && Array.isArray(factory.designs)) {
        for (const fd of factory.designs) {
          if (!fd) continue;
          const k =
            (fd.linkedGarmentId && dIdToKey.get(fd.linkedGarmentId)) ||
            nameToKey.get(normKey(fd.name)) ||
            fd.linkedGarmentId ||
            fd.id;
          dIdToKey.set(fd.id, k);
          if (fd.name) nameToKey.set(normKey(fd.name), k);
        }
      }
      const ensureSku = (dKey, color) => {
        if (!dKey) return null;
        const c = String(color || "기본").trim();
        const sk = `${dKey}::${c}`;
        if (!skuMap.has(sk)) skuMap.set(sk, { ord: 0, prod: 0, extra: 0, inQ: 0, outQ: 0, adj: 0 });
        return skuMap.get(sk);
      };
      if (factory && Array.isArray(factory.orders)) {
        for (const o of factory.orders) {
          const dKey = dIdToKey.get(o.designId) || nameToKey.get(normKey(o.designName)) || o.designId;
          const b = ensureSku(dKey, o.color);
          if (b) b.ord += Math.max(0, Number(o.quantity || 0));
        }
      }
      if (factory && Array.isArray(factory.dailyWorkLogs)) {
        for (const l of factory.dailyWorkLogs) {
          const dKey = dIdToKey.get(l.designId) || nameToKey.get(normKey(l.designName)) || l.designId;
          const b = ensureSku(dKey, l.color);
          if (b) b.prod += Math.max(0, Number(l.quantity || 0));
        }
      }
      if (inventory && Array.isArray(inventory.movements)) {
        for (const mv of inventory.movements) {
          const dKey = dIdToKey.get(mv.designKey) || nameToKey.get(normKey(mv.designName)) || mv.designKey;
          const b = ensureSku(dKey, mv.color);
          if (!b) continue;
          const q = Math.abs(Number(mv.qty || 0));
          if (mv.type === "surplus_in") b.extra += q;
          else if (mv.type === "stock_in") b.inQ += q;
          else if (mv.type === "stock_out" || mv.type === "defect_out") b.outQ += q;
          else if (mv.type === "adjust") b.adj += Number(mv.delta || 0);
        }
      }
      skuMap.forEach((b) => {
        const leftover = Math.max(0, b.prod - b.ord) + b.extra;
        const cur = Math.max(0, leftover + b.inQ - b.outQ + b.adj);
        inventoryLeftover += leftover;
        inventoryTotalStock += cur;
      });
    }

    return {
      newArrivalCount,
      newArrivalColorCount,
      orderStoreCount,
      orderCount: Array.isArray(orderList) ? orderList.length : 0,
      totalOrderAmount,
      ledgerStoreCount,
      totalShip,
      totalPay,
      totalUnpaid: totalShip - totalPay,
      totalReserveDeposits,
      remainingReserve,
      factoryDesignCount,
      factoryTotalOrdered,
      factorySavedWork,
      factoryRemainQty: Math.max(0, factoryTotalOrdered - factorySavedWork),
      inventoryTotalStock,
      inventoryLeftover,
      activityCount: getActivityLog().length,
    };
  }

  // 포털 내 iframe 간 메시지 중계
  if (global === global.top) {
    global.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || !data._lumie) return;

      if (data.type === "lumie:open-new-arrival-cost" && data.garmentId) {
        try {
          sessionStorage.setItem(
            "lumie_pending_open_cost",
            JSON.stringify({ garmentId: data.garmentId, tab: data.tab || "cost" })
          );
        } catch {}
      }

      const frames = global.document ? global.document.querySelectorAll("iframe") : [];
      frames.forEach((f) => {
        try {
          if (f.contentWindow && f.contentWindow !== event.source) {
            f.contentWindow.postMessage(data, "*");
          }
        } catch {}
      });

      try {
        global.dispatchEvent(new CustomEvent("lumie:event", { detail: data }));
      } catch {}
    });
  }

  try {
    migrateLegacyAuthorNames();
  } catch {}

  global.LumieBridge = {
    FACTORY_VIEWER,
    ADMIN_AUTHORS,
    AUTHORS,
    DEFAULT_PIN,
    KEYS,
    MODULE_META,
    mapLegacyAuthorName,
    normalizeAuthor,
    migrateLegacyAuthorNames,
    isFactoryViewer,
    canAccessModule,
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
    ensureNewArrivalsState,
    saveNewArrivalsFull,
    loadNewArrivalsFull,
    countPhotosInNewArrivals,
    vaultGet,
    vaultSet,
    vaultDelete,
    syncNewArrivalToOrderAndFactory,
    getLinkedDesignImpact,
    removeNewArrivalFromLinkedModules,
    calcEffectiveQty,
    calcCostItemSubtotal,
    calcUnitTotalCost,
    calcSellingPrice,
    ensureStoreLedgerState,
    ensureFactoryState,
    syncStoreFromOrder,
    syncStoreToFactory,
    syncDesignToFactory,
    syncOrdersToStoreLedger,
    syncOrdersToFactory,
    removeLinkedOrderFromStoreLedger,
    removeLinkedOrderFromFactory,
    getLinkedStoreImpact,
    removeStoreFromLinkedModules,
    syncRenamedStoreFromOrder,
    syncStorePaymentsToPartnership,
    getPortalSummary,
    formatMoney,
    getTodayLocal,
  };
})(window);
