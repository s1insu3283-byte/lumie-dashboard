/**
 * LUMIE 통합 실시간 클라우드 동기화 & 4중 안전 백업 엔진 (V2 대용량 아키텍처)
 * - 1~8번 전체 대시보드 실시간 양방향 동기화 (한국·홍콩·대만·중국 공장 · Safari/Chrome/iPhone)
 * - V2 대용량 모드 (수천 개 이상 신상 무제한 확장):
 *   ① 사진 파일 분리: base64 사진(신상·라벨·위챗 QR)을 Supabase Storage(lumie-photos)에 1회 업로드 → DB에는 100B URL만 저장 (99.5% 경량화)
 *   ② 디자인 행 단위 동기화: lumie_designs 테이블에 디자인 1건 = 1행으로 변경분만 0.1초 증분 동기화
 *   ③ 운영 데이터 초경량화: lumie_sync_state는 발주·입출금·자금·공장·재고·체크리스트(~140KB)만 유지
 * - 1단계 안전장치 (SQL 미실행 상태에서도 즉시 작동):
 *   ① Prefer: return=minimal 적용 (불필요한 6MB 응답 왕복 제거)
 *   ② 업로드 성공 후에만 revision 갱신 + 실패 시 미동기화(dirty) 유지 및 자동 재시도 (초록불 위장 버그 원천 차단)
 *   ③ Storage 미설정 상태에서 4.3MB 초과 시 자동 경량 재압축으로 즉시 업로드 보장
 */
(function (global) {
  "use strict";

  const CLOUD_CONFIG_KEY = "lumie_cloud_config_v1";
  const SYNC_META_KEY = "lumie_sync_meta_v1";
  const SYNC_DIRTY_KEY = "lumie_sync_dirty_v1";
  const DESIGNS_SYNC_MAP_KEY = "lumie_designs_sync_map_v1";
  const DESIGNS_LAST_PULL_KEY = "lumie_designs_last_pull_v1";
  const LOCAL_BACKUPS_KEY = "lumie_local_backups_v1";
  const DAILY_BACKUP_DATE_KEY = "lumie_last_daily_backup_date_v1";

  const STORAGE_BUCKET = "lumie-photos";
  const DESIGNS_TABLE = "lumie_designs";

  // 1~8번 통합 대시보드 전체 데이터 키 (15개)
  const SYNC_DATA_KEYS = [
    "lumie_auth_pins_v1",
    "lumie_activity_log_v1",
    "lumie_new_arrivals_v1",
    "app_stores",
    "app_recent_store_ids",
    "app_garments",
    "app_store_orders",
    "app_garment_costs_map_v4",
    "shin_kim_store_ledger_v2",
    "partnership_ledger_v1",
    "lumie_factory_order_dashboard_v1",
    "lumie_inventory_dashboard_v1",
    "china_sourcing_matrix_v2",
    "china_sourcing_vendors_v1",
    "china_sourcing_fx_v1",
  ];

  const POLL_INTERVAL_MS = 5000;
  const AUTO_PUSH_DEBOUNCE_MS = 900;
  const MAX_LOCAL_BACKUPS = 15;
  const LEGACY_SOFT_LIMIT_BYTES = 4.3 * 1024 * 1024; // Storage 미활성 시 4.3MB 초과하면 자동 경량화

  let pollTimer = null;
  let pushTimer = null;
  let isSyncing = false;
  let retryAttempt = 0;
  let nextRetryAt = 0;
  let v2CapCache = {
    checkedAt: 0,
    url: "",
    hasStorage: false,
    hasDesignsTable: false,
  };
  let lastSyncStatus = {
    state: "local", // 'local' | 'connected' | 'syncing' | 'error'
    message: "로컬 저장 중 (클라우드 미연결)",
    lastSyncedAt: null,
    lastUpdatedBy: null,
    revision: 0,
    v2Mode: false,
    dirty: false,
  };

  function getBridge() {
    try {
      if (global.LumieBridge) return global.LumieBridge;
      if (global.parent && global.parent.LumieBridge) return global.parent.LumieBridge;
    } catch {}
    return null;
  }

  const BACKUP_OWNER = "신인수";

  function isFactoryViewer() {
    const b = getBridge();
    return Boolean(b && typeof b.isFactoryViewer === "function" && b.isFactoryViewer());
  }

  function isBackupOwner() {
    const b = getBridge();
    return Boolean(b && typeof b.getSessionAuthor === "function" && b.getSessionAuthor() === BACKUP_OWNER);
  }

  function getActiveAuthor() {
    const b = getBridge();
    return b ? b.getActiveAuthor() : "신인수";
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
      console.error("[LumieCloud] localStorage write error:", key, e);
      return false;
    }
  }

  function getTodayLocal() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function getNowLabel() {
    const d = new Date();
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${y}-${mo}-${da} ${hh}:${mm}:${ss}`;
  }

  function formatTimeShort(isoOrMs) {
    if (!isoOrMs) return "";
    try {
      const d = new Date(isoOrMs);
      if (Number.isNaN(d.getTime())) return "";
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      return `${hh}:${mm}:${ss}`;
    } catch {
      return "";
    }
  }

  // 결정론적 64비트 해시 (이미지 중복 업로드 방지 및 디자인 변경분 감지용)
  function hashString64(str) {
    const s = String(str || "");
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function sanitizePathSegment(str) {
    return String(str || "lumie-main-workspace").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "lumie";
  }

  // ──────────────────────────────
  // 미동기화(Dirty) 플래그 관리 — 실패 시 로컬 변경사항 절대 유실 방지
  // ──────────────────────────────
  function isDirty() {
    const d = safeReadJson(SYNC_DIRTY_KEY, null);
    return Boolean(d && d.dirty === true);
  }

  function markDirty(dirty, reason = "") {
    if (dirty) {
      safeWriteJson(SYNC_DIRTY_KEY, { dirty: true, since: Date.now(), reason });
    } else {
      try {
        localStorage.removeItem(SYNC_DIRTY_KEY);
      } catch {}
      retryAttempt = 0;
      nextRetryAt = 0;
    }
  }

  // ──────────────────────────────
  // 설정 관리 & 원클릭 초대 링크 (기본 LUMIE 클라우드 자동 내장)
  // ──────────────────────────────
  const DEFAULT_CLOUD_CONFIG = {
    url: "https://vtwtehetmxebcdaprtwa.supabase.co",
    anonKey: "sb_publishable_dABPhPZQ6ebKNLcBAMqb4w_ayKHgChn",
    roomId: "lumie-main-workspace",
    autoSync: true,
  };

  function getConfig() {
    const raw = safeReadJson(CLOUD_CONFIG_KEY, null);
    if (!raw || typeof raw !== "object") {
      return { ...DEFAULT_CLOUD_CONFIG };
    }
    if (raw.disconnected === true) {
      return { url: "", anonKey: "", roomId: "lumie-main-workspace", autoSync: true };
    }
    return {
      url: String(raw.url || DEFAULT_CLOUD_CONFIG.url).trim().replace(/\/+$/, ""),
      anonKey: String(raw.anonKey || DEFAULT_CLOUD_CONFIG.anonKey).trim(),
      roomId: String(raw.roomId || DEFAULT_CLOUD_CONFIG.roomId).trim() || DEFAULT_CLOUD_CONFIG.roomId,
      autoSync: raw.autoSync !== false,
    };
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey && cfg.roomId);
  }

  function saveConfig(next) {
    if (isFactoryViewer()) return getConfig();
    const cleaned = {
      url: String(next?.url || "").trim().replace(/\/+$/, ""),
      anonKey: String(next?.anonKey || "").trim(),
      roomId: String(next?.roomId || "lumie-main-workspace").trim() || "lumie-main-workspace",
      autoSync: next?.autoSync !== false,
      disconnected: false,
    };
    safeWriteJson(CLOUD_CONFIG_KEY, cleaned);
    v2CapCache.checkedAt = 0;
    emitStatus({
      state: isConfigured() ? "connected" : "local",
      message: isConfigured() ? "실시간 클라우드 연결됨" : "로컬 저장 중 (클라우드 미연결)",
    });
    return cleaned;
  }

  function disconnect() {
    if (isFactoryViewer()) return;
    stopPolling();
    safeWriteJson(CLOUD_CONFIG_KEY, { disconnected: true });
    v2CapCache.checkedAt = 0;
    emitStatus({
      state: "local",
      message: "클라우드 연결 해제됨 (로컬 저장)",
    });
  }

  function buildInviteUrl() {
    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey || !cfg.roomId) return "";
    const payload = JSON.stringify({
      u: cfg.url,
      k: cfg.anonKey,
      r: cfg.roomId,
    });
    const encoded = btoa(unescape(encodeURIComponent(payload)));
    const base = `${global.location.origin}${global.location.pathname}`;
    return `${base}?lumie_cloud=${encodeURIComponent(encoded)}`;
  }

  function applyInviteFromUrl() {
    try {
      const params = new URLSearchParams(global.location.search);
      const token = params.get("lumie_cloud");
      if (!token) return false;
      const decoded = JSON.parse(decodeURIComponent(escape(atob(token))));
      if (decoded && decoded.u && decoded.k && decoded.r) {
        const cleaned = {
          url: String(decoded.u).trim().replace(/\/+$/, ""),
          anonKey: String(decoded.k).trim(),
          roomId: String(decoded.r).trim(),
          autoSync: true,
        };
        safeWriteJson(CLOUD_CONFIG_KEY, cleaned);
        const cleanUrl = `${global.location.origin}${global.location.pathname}${global.location.hash || ""}`;
        global.history.replaceState({}, "", cleanUrl);
        return true;
      }
    } catch (e) {
      console.warn("[LumieCloud] 초대 링크 파싱 실패:", e);
    }
    return false;
  }

  // ──────────────────────────────
  // 메타 및 상태 알림
  // ──────────────────────────────
  function getSyncMeta() {
    const m = safeReadJson(SYNC_META_KEY, null);
    return {
      revision: Number(m?.revision || 0),
      updatedAt: m?.updatedAt || null,
      updatedBy: m?.updatedBy || null,
    };
  }

  function setSyncMeta(meta) {
    const b = getBridge();
    const rawBy = meta?.updatedBy || getActiveAuthor();
    const mappedBy = b && typeof b.mapLegacyAuthorName === "function" ? b.mapLegacyAuthorName(rawBy) : rawBy;
    safeWriteJson(SYNC_META_KEY, {
      revision: Number(meta?.revision || 0),
      updatedAt: meta?.updatedAt || new Date().toISOString(),
      updatedBy: mappedBy,
    });
  }

  function emitStatus(patch) {
    lastSyncStatus = {
      ...lastSyncStatus,
      ...patch,
      dirty: isDirty(),
      v2Mode: Boolean(v2CapCache.hasStorage && v2CapCache.hasDesignsTable),
    };
    const b = getBridge();
    if (b) {
      b.broadcast({ type: "lumie:cloud-status", status: lastSyncStatus });
    } else {
      try {
        global.dispatchEvent(
          new CustomEvent("lumie:event", { detail: { type: "lumie:cloud-status", status: lastSyncStatus } })
        );
      } catch {}
    }
  }

  function getStatus() {
    return {
      ...lastSyncStatus,
      dirty: isDirty(),
      v2Mode: Boolean(v2CapCache.hasStorage && v2CapCache.hasDesignsTable),
      hasStorage: Boolean(v2CapCache.hasStorage),
      hasDesignsTable: Boolean(v2CapCache.hasDesignsTable),
    };
  }

  // ──────────────────────────────
  // Supabase REST / Storage API 헬퍼 & V2 기능 자동 감지
  // ──────────────────────────────
  function getHeaders(cfg, extra = {}) {
    const headers = {
      apikey: cfg.anonKey,
      "Content-Type": "application/json",
      ...extra,
    };
    if (!String(cfg.anonKey || "").startsWith("sb_publishable_")) {
      headers.Authorization = `Bearer ${cfg.anonKey}`;
    }
    return headers;
  }

  function getStorageHeaders(cfg, contentType, extra = {}) {
    const headers = {
      apikey: cfg.anonKey,
      ...extra,
    };
    if (contentType) headers["Content-Type"] = contentType;
    if (!String(cfg.anonKey || "").startsWith("sb_publishable_")) {
      headers.Authorization = `Bearer ${cfg.anonKey}`;
    }
    return headers;
  }

  async function detectV2Capabilities(cfg, { force = false } = {}) {
    if (!cfg || !cfg.url || !cfg.anonKey) {
      return { hasStorage: false, hasDesignsTable: false };
    }
    const now = Date.now();
    // 이미 양쪽 다 활성이면 5분 캐시, 미활성이면 30초마다 재확인 (SQL 실행 즉시 자동 인식!)
    const ttl = v2CapCache.hasStorage && v2CapCache.hasDesignsTable ? 300000 : 30000;
    if (!force && v2CapCache.url === cfg.url && now - v2CapCache.checkedAt < ttl) {
      return { hasStorage: v2CapCache.hasStorage, hasDesignsTable: v2CapCache.hasDesignsTable };
    }

    let hasDesignsTable = false;
    let hasStorage = false;
    try {
      const [rDesigns, rBucket] = await Promise.all([
        fetch(`${cfg.url}/rest/v1/${DESIGNS_TABLE}?select=id&limit=1`, { headers: getHeaders(cfg) }).catch(() => null),
        fetch(`${cfg.url}/storage/v1/bucket/${STORAGE_BUCKET}`, { headers: getStorageHeaders(cfg, null) }).catch(() => null),
      ]);
      hasDesignsTable = Boolean(rDesigns && rDesigns.ok);
      hasStorage = Boolean(rBucket && rBucket.ok);
    } catch {}

    v2CapCache = {
      checkedAt: now,
      url: cfg.url,
      hasStorage,
      hasDesignsTable,
    };
    return { hasStorage, hasDesignsTable };
  }

  // ──────────────────────────────
  // V2 사진 파일 분리 업로드 (base64 → Supabase Storage CDN URL)
  // ──────────────────────────────
  function isInlineDataUrl(val) {
    return typeof val === "string" && val.startsWith("data:image/");
  }

  function dataUrlToBlobInfo(dataUrl) {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    const mime = match[1].toLowerCase();
    const b64 = match[2];
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("gif") ? "gif" : "jpg";
    return { blob: new Blob([bytes], { type: mime }), mime, ext };
  }

  async function uploadDataUrlToStorage(cfg, dataUrl) {
    const info = dataUrlToBlobInfo(dataUrl);
    if (!info) return null;
    const hash = hashString64(dataUrl);
    const roomPrefix = sanitizePathSegment(cfg.roomId);
    const objectPath = `${roomPrefix}/img_${hash}.${info.ext}`;
    const publicUrl = `${cfg.url}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;

    const res = await fetch(`${cfg.url}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`, {
      method: "POST",
      headers: getStorageHeaders(cfg, info.mime, {
        "x-upsert": "true",
        "cache-control": "31536000",
      }),
      body: info.blob,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Storage HTTP ${res.status} ${txt.slice(0, 60)}`);
    }
    return publicUrl;
  }

  function collectInlineImageRefs(snapshot) {
    const refs = [];
    const data = snapshot && snapshot.data;
    if (!data || typeof data !== "object") return refs;

    // 1. 신상 사진 (컬러 앞/뒤/옆 + 모델컷 + 라벨/패치 사진)
    const naList = Array.isArray(data.lumie_new_arrivals_v1) ? data.lumie_new_arrivals_v1 : [];
    for (const item of naList) {
      if (!item || typeof item !== "object") continue;
      for (const c of item.colors || []) {
        const p = c && c.photos;
        if (!p || typeof p !== "object") continue;
        for (const slot of ["front", "back", "side"]) {
          if (p[slot] && isInlineDataUrl(p[slot].dataUrl)) {
            refs.push({ obj: p[slot], key: "dataUrl", source: "new_arrivals" });
          }
        }
      }
      for (const m of item.modelImages || []) {
        if (m && isInlineDataUrl(m.dataUrl)) {
          refs.push({ obj: m, key: "dataUrl", source: "new_arrivals" });
        }
      }
      const lp = item.labelPhotos;
      if (lp && typeof lp === "object") {
        for (const k of ["main", "care", "point", "swatch"]) {
          for (const img of Array.isArray(lp[k]) ? lp[k] : []) {
            if (img && isInlineDataUrl(img.dataUrl)) {
              refs.push({ obj: img, key: "dataUrl", source: "new_arrivals" });
            }
          }
        }
      }
    }

    // 2. 수출 체크리스트 위챗 QR 이미지도 함께 Storage 분리
    const walkGeneric = (node, source) => {
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) walkGeneric(node[i], source);
        return;
      }
      if (!node || typeof node !== "object") return;
      for (const k of Object.keys(node)) {
        const v = node[k];
        if (isInlineDataUrl(v)) {
          refs.push({ obj: node, key: k, source });
        } else if (v && typeof v === "object") {
          walkGeneric(v, source);
        }
      }
    };
    if (data.china_sourcing_matrix_v2) walkGeneric(data.china_sourcing_matrix_v2, "checklist_matrix");
    if (data.china_sourcing_vendors_v1) walkGeneric(data.china_sourcing_vendors_v1, "checklist_vendors");

    return refs;
  }

  async function offloadInlineImagesToStorage(cfg, snapshot, { silent = false } = {}) {
    const refs = collectInlineImageRefs(snapshot);
    if (refs.length === 0) return { uploaded: 0, touchedSources: new Set() };

    // 동일 base64 중복 업로드 방지 맵
    const urlByHash = new Map();
    const uniqueEntries = [];
    for (const r of refs) {
      const val = r.obj[r.key];
      const h = hashString64(val);
      if (!urlByHash.has(h)) {
        urlByHash.set(h, null);
        uniqueEntries.push({ hash: h, dataUrl: val });
      }
    }

    const total = uniqueEntries.length;
    let done = 0;
    const BATCH = 6;

    for (let i = 0; i < uniqueEntries.length; i += BATCH) {
      const chunk = uniqueEntries.slice(i, i + BATCH);
      await Promise.all(
        chunk.map(async (entry) => {
          const publicUrl = await uploadDataUrlToStorage(cfg, entry.dataUrl);
          if (publicUrl) {
            urlByHash.set(entry.hash, publicUrl);
            done++;
          }
        })
      );
      if (!silent || total >= 8) {
        emitStatus({
          state: "syncing",
          message: `사진 클라우드 스토리지 업로드 중 (${done}/${total}장)...`,
        });
      }
    }

    const touchedSources = new Set();
    for (const r of refs) {
      const h = hashString64(r.obj[r.key]);
      const publicUrl = urlByHash.get(h);
      if (publicUrl) {
        r.obj[r.key] = publicUrl;
        touchedSources.add(r.source);
      }
    }

    // URL로 경량화된 데이터를 로컬(IndexedDB + localStorage)에도 즉시 반영해 재업로드 영구 방지
    const b = getBridge();
    if (touchedSources.has("new_arrivals") && Array.isArray(snapshot.data.lumie_new_arrivals_v1)) {
      if (b && typeof b.saveNewArrivalsFull === "function") {
        await b.saveNewArrivalsFull(snapshot.data.lumie_new_arrivals_v1);
      } else {
        safeWriteJson("lumie_new_arrivals_v1", snapshot.data.lumie_new_arrivals_v1);
      }
    }
    if (touchedSources.has("checklist_matrix") && snapshot.data.china_sourcing_matrix_v2) {
      safeWriteJson("china_sourcing_matrix_v2", snapshot.data.china_sourcing_matrix_v2);
    }
    if (touchedSources.has("checklist_vendors") && snapshot.data.china_sourcing_vendors_v1) {
      safeWriteJson("china_sourcing_vendors_v1", snapshot.data.china_sourcing_vendors_v1);
    }

    return { uploaded: done, touchedSources };
  }

  // 1단계 안전 폴백: Storage 미활성 상태에서 전체 스냅샷이 4.3MB 초과 시
  // 인라인 base64 사진을 선명도 유지 선에서 자동 경량화하여 3초 타임아웃 즉시 해소
  function recompressDataUrlInBrowser(dataUrl, maxW = 300, maxH = 390, quality = 0.5) {
    return new Promise((resolve) => {
      if (typeof document === "undefined" || typeof Image === "undefined") {
        resolve(dataUrl);
        return;
      }
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, maxW / img.width, maxH / img.height);
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const next = canvas.toDataURL("image/jpeg", quality);
            resolve(next && next.length < dataUrl.length ? next : dataUrl);
          } catch {
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      } catch {
        resolve(dataUrl);
      }
    });
  }

  async function shrinkInlineImagesForLegacyLimit(snapshot) {
    const refs = collectInlineImageRefs(snapshot).filter((r) => String(r.obj[r.key] || "").length > 22000);
    if (refs.length === 0) return false;
    let changed = false;
    const BATCH = 6;
    for (let i = 0; i < refs.length; i += BATCH) {
      const chunk = refs.slice(i, i + BATCH);
      await Promise.all(
        chunk.map(async (r) => {
          const orig = r.obj[r.key];
          const smaller = await recompressDataUrlInBrowser(orig, 300, 390, 0.5);
          if (smaller && smaller.length < orig.length) {
            r.obj[r.key] = smaller;
            changed = true;
          }
        })
      );
    }
    if (changed) {
      const b = getBridge();
      if (b && typeof b.saveNewArrivalsFull === "function" && Array.isArray(snapshot.data.lumie_new_arrivals_v1)) {
        await b.saveNewArrivalsFull(snapshot.data.lumie_new_arrivals_v1);
      }
    }
    return changed;
  }

  // ──────────────────────────────
  // V2 디자인 행(Row) 단위 증분 동기화 (lumie_designs 테이블 · 수천 개 대응)
  // ──────────────────────────────
  function getDesignsSyncMap() {
    const m = safeReadJson(DESIGNS_SYNC_MAP_KEY, null);
    return m && typeof m === "object" ? m : {};
  }

  function setDesignsSyncMap(map) {
    safeWriteJson(DESIGNS_SYNC_MAP_KEY, map || {});
  }

  function getDesignsLastPullAt() {
    try {
      return localStorage.getItem(DESIGNS_LAST_PULL_KEY) || "";
    } catch {
      return "";
    }
  }

  function setDesignsLastPullAt(iso) {
    try {
      if (iso) localStorage.setItem(DESIGNS_LAST_PULL_KEY, String(iso));
      else localStorage.removeItem(DESIGNS_LAST_PULL_KEY);
    } catch {}
  }

  async function pushDesignsTable(cfg, items, op, { forceAll = false } = {}) {
    const list = Array.isArray(items) ? items : [];
    const prevMap = forceAll ? {} : getDesignsSyncMap();
    const nextMap = {};
    const changedRows = [];
    const nowIso = new Date().toISOString();

    for (const item of list) {
      if (!item || !item.id) continue;
      const fp = hashString64(JSON.stringify(item));
      nextMap[item.id] = fp;
      if (prevMap[item.id] !== fp) {
        changedRows.push({
          room_id: cfg.roomId,
          id: String(item.id),
          year: Number(item.year) || new Date().getFullYear(),
          month: Number(item.month) || 1,
          style_code: String(item.styleCode || ""),
          name: String(item.name || ""),
          category: String(item.category || ""),
          stage: Number(item.stage) || 1,
          data: item,
          updated_by: op,
          updated_at: nowIso,
          deleted: false,
        });
      }
    }

    const currentIds = new Set(Object.keys(nextMap));
    const deletedIds = Object.keys(prevMap).filter((id) => !currentIds.has(id));

    // 변경된 디자인만 25건씩 묶어 초고속 업서트 (평소 1건 수정 시 2KB · 0.1초!)
    const CHUNK = 25;
    for (let i = 0; i < changedRows.length; i += CHUNK) {
      const batch = changedRows.slice(i, i + CHUNK);
      const res = await fetch(`${cfg.url}/rest/v1/${DESIGNS_TABLE}`, {
        method: "POST",
        headers: getHeaders(cfg, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`Designs upsert HTTP ${res.status} ${txt.slice(0, 80)}`);
      }
    }

    // 삭제된 디자인 소프트 삭제 표시 (다른 기기에서도 즉시 제거)
    for (let i = 0; i < deletedIds.length; i += 25) {
      const idChunk = deletedIds.slice(i, i + 25);
      const inClause = idChunk.map((id) => `"${String(id).replace(/"/g, '\\"')}"`).join(",");
      const res = await fetch(
        `${cfg.url}/rest/v1/${DESIGNS_TABLE}?room_id=eq.${encodeURIComponent(cfg.roomId)}&id=in.(${encodeURIComponent(inClause)})`,
        {
          method: "PATCH",
          headers: getHeaders(cfg, { Prefer: "return=minimal" }),
          body: JSON.stringify({ deleted: true, updated_by: op, updated_at: nowIso }),
        }
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`Designs delete HTTP ${res.status} ${txt.slice(0, 80)}`);
      }
    }

    setDesignsSyncMap(nextMap);
    if (changedRows.length > 0 || deletedIds.length > 0) {
      setDesignsLastPullAt(nowIso);
    }
    return { upserted: changedRows.length, deleted: deletedIds.length };
  }

  async function pullDesignsTable(cfg, { full = false } = {}) {
    const b = getBridge();
    const lastPullAt = full ? "" : getDesignsLastPullAt();
    const currentLocal =
      b && typeof b.loadNewArrivalsFull === "function"
        ? await b.loadNewArrivalsFull()
        : safeReadJson("lumie_new_arrivals_v1", []);
    const hasLocal = Array.isArray(currentLocal) && currentLocal.length > 0;

    let maxUpdatedAt = lastPullAt || "";

    if (!full && lastPullAt && hasLocal) {
      // 증분 풀: 마지막 수신 이후 변경된 행만 다운로드 (수천 개여도 바뀐 1~2건만!)
      const res = await fetch(
        `${cfg.url}/rest/v1/${DESIGNS_TABLE}?select=id,data,deleted,updated_at&room_id=eq.${encodeURIComponent(cfg.roomId)}&updated_at=gt.${encodeURIComponent(lastPullAt)}&order=updated_at.asc&limit=500`,
        { headers: getHeaders(cfg) }
      );
      if (!res.ok) throw new Error(`Designs pull HTTP ${res.status}`);
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return { updated: false, count: currentLocal.length };
      }

      const byId = new Map();
      const orderIds = [];
      for (const it of currentLocal) {
        if (it && it.id) {
          byId.set(it.id, it);
          orderIds.push(it.id);
        }
      }

      for (const r of rows) {
        if (r.updated_at && r.updated_at > maxUpdatedAt) maxUpdatedAt = r.updated_at;
        if (r.deleted) {
          byId.delete(r.id);
        } else if (r.data && typeof r.data === "object") {
          if (!byId.has(r.id)) orderIds.unshift(r.id);
          byId.set(r.id, r.data);
        }
      }

      const merged = [];
      const seen = new Set();
      for (const id of orderIds) {
        if (seen.has(id)) continue;
        seen.add(id);
        const item = byId.get(id);
        if (item) merged.push(item);
      }

      const nextMap = {};
      for (const item of merged) {
        if (item && item.id) nextMap[item.id] = hashString64(JSON.stringify(item));
      }
      setDesignsSyncMap(nextMap);
      if (maxUpdatedAt) setDesignsLastPullAt(maxUpdatedAt);

      if (b && typeof b.saveNewArrivalsFull === "function") {
        await b.saveNewArrivalsFull(merged);
      } else {
        safeWriteJson("lumie_new_arrivals_v1", merged);
      }
      return { updated: true, count: merged.length };
    }

    // 전체 페이지네이션 풀 (500건씩 분할 수신 → 5,000개 이상도 PostgREST 1,000행 제한 완벽 돌파!)
    const allItems = [];
    const PAGE_SIZE = 500;
    let offset = 0;
    while (true) {
      const res = await fetch(
        `${cfg.url}/rest/v1/${DESIGNS_TABLE}?select=id,data,updated_at&room_id=eq.${encodeURIComponent(cfg.roomId)}&deleted=eq.false&order=year.desc,month.desc,updated_at.desc&limit=${PAGE_SIZE}&offset=${offset}`,
        { headers: getHeaders(cfg) }
      );
      if (!res.ok) throw new Error(`Designs full pull HTTP ${res.status}`);
      const pageRows = await res.json();
      if (!Array.isArray(pageRows) || pageRows.length === 0) break;
      for (const r of pageRows) {
        if (r.updated_at && r.updated_at > maxUpdatedAt) maxUpdatedAt = r.updated_at;
        if (r.data && typeof r.data === "object") allItems.push(r.data);
      }
      if (pageRows.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }

    // 서버 테이블이 아직 완전히 비어있고 로컬에는 데이터가 있으면 로컬 유지 (최초 이관 직전 보호)
    if (allItems.length === 0 && hasLocal) {
      return { updated: false, count: currentLocal.length, emptyRemoteTable: true };
    }

    const nextMap = {};
    for (const item of allItems) {
      if (item && item.id) nextMap[item.id] = hashString64(JSON.stringify(item));
    }
    setDesignsSyncMap(nextMap);
    setDesignsLastPullAt(maxUpdatedAt || new Date().toISOString());

    if (b && typeof b.saveNewArrivalsFull === "function") {
      await b.saveNewArrivalsFull(allItems);
    } else {
      safeWriteJson("lumie_new_arrivals_v1", allItems);
    }
    return { updated: true, count: allItems.length };
  }

  // ──────────────────────────────
  // 통합 스냅샷 수집 / 적용 (IndexedDB 원본 포함)
  // ──────────────────────────────
  function collectSnapshot() {
    const data = {};
    for (const key of SYNC_DATA_KEYS) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          data[key] = JSON.parse(raw);
        } catch {
          data[key] = raw;
        }
      }
    }
    const meta = getSyncMeta();
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      exportedBy: getActiveAuthor(),
      revision: meta.revision,
      data,
    };
  }

  async function collectSnapshotAsync() {
    const snapshot = collectSnapshot();
    const b = getBridge();
    if (b && typeof b.loadNewArrivalsFull === "function") {
      try {
        const fullNA = await b.loadNewArrivalsFull();
        if (Array.isArray(fullNA)) {
          snapshot.data.lumie_new_arrivals_v1 = fullNA;
        }
      } catch (e) {
        console.warn("[LumieCloud] loadNewArrivalsFull fallback:", e);
      }
    }
    return snapshot;
  }

  async function applySnapshot(
    snapshot,
    { reason = "cloud-pulled", author = null, revision = null, updatedAt = null, skipDesignsKey = false } = {}
  ) {
    if (!snapshot || typeof snapshot !== "object" || !snapshot.data || typeof snapshot.data !== "object") {
      return false;
    }

    const b = getBridge();
    const data = snapshot.data;
    const isTableV2 = snapshot.designsMode === "table_v2";

    try {
      localStorage.removeItem(LOCAL_BACKUPS_KEY);
    } catch {}

    for (const key of SYNC_DATA_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(data, key) || data[key] === undefined) continue;
      if (key === "lumie_new_arrivals_v1") {
        // V2 테이블 모드 스냅샷(메타만 포함)에서는 designs 테이블 풀이 별도로 처리하므로 덮어쓰지 않음
        if (skipDesignsKey || isTableV2) continue;
        if (b && typeof b.saveNewArrivalsFull === "function") {
          const parsedList =
            typeof data[key] === "string"
              ? (() => {
                  try {
                    return JSON.parse(data[key]);
                  } catch {
                    return [];
                  }
                })()
              : data[key];
          await b.saveNewArrivalsFull(Array.isArray(parsedList) ? parsedList : []);
          continue;
        }
      }
      const val = typeof data[key] === "string" ? data[key] : JSON.stringify(data[key]);
      try {
        localStorage.setItem(key, val);
      } catch (e) {
        console.error("[LumieCloud] applySnapshot key error:", key, e);
      }
    }

    try {
      b?.migrateLegacyAuthorNames?.();
    } catch {}

    try {
      b?.syncStorePaymentsToPartnership?.();
    } catch {}

    const rawUpdatedBy = author || snapshot.exportedBy || getActiveAuthor();
    const cleanUpdatedBy =
      b && typeof b.mapLegacyAuthorName === "function" ? b.mapLegacyAuthorName(rawUpdatedBy) : rawUpdatedBy;

    setSyncMeta({
      revision: revision !== null ? Number(revision) : Number(snapshot.revision || getSyncMeta().revision),
      updatedAt: updatedAt || snapshot.exportedAt || new Date().toISOString(),
      updatedBy: cleanUpdatedBy,
    });

    if (b) {
      b.broadcast({
        type: "lumie:cloud-pulled",
        reason,
        author: cleanUpdatedBy || "다른 기기",
        revision: revision !== null ? Number(revision) : Number(snapshot.revision || 0),
      });
      b.broadcast({ type: "lumie:new-arrivals-updated", reason });
      b.broadcast({ type: "lumie:store-ledger-updated", reason });
      b.broadcast({ type: "lumie:partnership-updated", reason });
      b.broadcast({ type: "lumie:factory-updated", reason });
      b.broadcast({ type: "lumie:inventory-updated", reason });
    }
    return true;
  }

  // ──────────────────────────────
  // 연결 테스트 & 메타 조회
  // ──────────────────────────────
  async function testConnection(testCfg) {
    const cfg = {
      url: String(testCfg?.url || "").trim().replace(/\/+$/, ""),
      anonKey: String(testCfg?.anonKey || "").trim(),
      roomId: String(testCfg?.roomId || "lumie-main-workspace").trim(),
    };
    if (!cfg.url || !cfg.anonKey || !cfg.roomId) {
      return { ok: false, error: "Supabase URL, Anon Key, 공유 방 ID를 모두 입력해 주세요." };
    }
    try {
      const res1 = await fetch(
        `${cfg.url}/rest/v1/lumie_sync_state?select=room_id,revision,updated_by,updated_at&room_id=eq.${encodeURIComponent(cfg.roomId)}`,
        { headers: getHeaders(cfg) }
      );
      if (!res1.ok) {
        const txt = await res1.text();
        return {
          ok: false,
          error: `lumie_sync_state 테이블 연결 실패 (HTTP ${res1.status}). 아래 1회 SQL을 Supabase SQL Editor에서 실행해 주세요. (${txt.slice(0, 120)})`,
        };
      }
      const res2 = await fetch(`${cfg.url}/rest/v1/lumie_backups?select=id&limit=1`, { headers: getHeaders(cfg) });
      if (!res2.ok) {
        return {
          ok: false,
          error: `lumie_backups 백업 테이블이 아직 없습니다 (HTTP ${res2.status}). 아래 SQL 전체를 실행해 주세요.`,
        };
      }
      const caps = await detectV2Capabilities(cfg, { force: true });
      const rows = await res1.json();
      return {
        ok: true,
        hasRemoteData: Array.isArray(rows) && rows.length > 0,
        remoteRow: Array.isArray(rows) && rows.length > 0 ? rows[0] : null,
        hasStorage: caps.hasStorage,
        hasDesignsTable: caps.hasDesignsTable,
      };
    } catch (e) {
      return { ok: false, error: `네트워크 연결 오류: ${e.message}` };
    }
  }

  async function fetchRemoteMeta(cfg) {
    const res = await fetch(
      `${cfg.url}/rest/v1/lumie_sync_state?select=room_id,revision,updated_by,updated_at&room_id=eq.${encodeURIComponent(cfg.roomId)}`,
      { headers: getHeaders(cfg) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }

  // ──────────────────────────────
  // 서버 → 로컬 최신 데이터 가져오기 (V2 증분 풀 + 미동기화 로컬 데이터 보호!)
  // ──────────────────────────────
  async function pullNow({ silent = false, onlyIfNewer = false } = {}) {
    if (!isConfigured()) return { ok: false, reason: "not-configured" };
    if (isSyncing) return { ok: false, reason: "busy" };
    const cfg = getConfig();

    // 미동기화(dirty) 로컬 변경사항이 있는 상태에서 자동 폴링이 오면 덮어쓰지 않고 업로드 재시도!
    if (onlyIfNewer && isDirty() && !isFactoryViewer()) {
      if (Date.now() >= nextRetryAt) {
        return pushNow({ silent: true });
      }
      return { ok: false, reason: "dirty-pending" };
    }

    isSyncing = true;
    if (!silent) emitStatus({ state: "syncing", message: "클라우드에서 최신 데이터 확인 중..." });

    try {
      const localMeta = getSyncMeta();
      const remoteMeta = await fetchRemoteMeta(cfg);
      const caps = await detectV2Capabilities(cfg);

      if (!remoteMeta) {
        isSyncing = false;
        emitStatus({
          state: "connected",
          message: `실시간 동기화 중 (서버 데이터 없음 · 저장 시 업로드)`,
          lastSyncedAt: new Date().toISOString(),
        });
        return { ok: true, updated: false, empty: true };
      }

      const remoteRev = Number(remoteMeta.revision || 0);

      // 구버전 버그로 인해 로컬 revision이 서버보다 앞선(미업로드 작업본이 로컬에 남아있는) 경우 자동 보호 및 푸시!
      if (onlyIfNewer && !isFactoryViewer() && localMeta.revision > remoteRev) {
        isSyncing = false;
        markDirty(true, "local-ahead-of-remote");
        emitStatus({
          state: "syncing",
          message: "이 기기에 아직 올라가지 않은 작업 내역을 자동 업로드 중...",
        });
        return pushNow({ silent: false });
      }

      const isRemoteNewer =
        remoteRev > localMeta.revision ||
        (!localMeta.updatedAt && Boolean(remoteMeta.updated_at)) ||
        (remoteRev === localMeta.revision &&
          remoteMeta.updated_at &&
          localMeta.updatedAt &&
          new Date(remoteMeta.updated_at).getTime() > new Date(localMeta.updatedAt).getTime() + 1500);

      if (onlyIfNewer && !isRemoteNewer) {
        isSyncing = false;
        // 실패 상태(dirty)가 아닐 때만 정상 초록불 표시 (절대 실패를 초록불로 숨기지 않음!)
        if (!isDirty()) {
          emitStatus({
            state: "connected",
            message: `${caps.hasStorage && caps.hasDesignsTable ? "🚀 대용량 " : ""}실시간 동기화 중 (${formatTimeShort(Date.now())})`,
            lastSyncedAt: new Date().toISOString(),
            lastUpdatedBy: remoteMeta.updated_by || localMeta.updatedBy,
            revision: Math.max(localMeta.revision, remoteRev),
          });
        }
        return { ok: true, updated: false };
      }

      // 전체(또는 V2 경량) 스냅샷 다운로드
      const fullRes = await fetch(
        `${cfg.url}/rest/v1/lumie_sync_state?select=room_id,payload,revision,updated_by,updated_at&room_id=eq.${encodeURIComponent(cfg.roomId)}`,
        { headers: getHeaders(cfg) }
      );
      if (!fullRes.ok) throw new Error(`HTTP ${fullRes.status}`);
      const rows = await fullRes.json();
      const row = Array.isArray(rows) && rows[0];
      if (!row || !row.payload) {
        isSyncing = false;
        return { ok: true, updated: false };
      }

      const isTableV2 = row.payload.designsMode === "table_v2";
      if (isTableV2 && caps.hasDesignsTable) {
        await pullDesignsTable(cfg, { full: !onlyIfNewer });
      }

      await applySnapshot(row.payload, {
        reason: "cloud-pulled",
        author: row.updated_by || "다른 기기",
        revision: Number(row.revision || 0),
        updatedAt: row.updated_at,
        skipDesignsKey: isTableV2 && caps.hasDesignsTable,
      });

      // 수동 강제 불러오기 시 dirty 해제
      if (!onlyIfNewer) markDirty(false);

      isSyncing = false;
      emitStatus({
        state: "connected",
        message: `최신 반영 완료 (${row.updated_by || "팀원"} · ${formatTimeShort(row.updated_at || Date.now())})`,
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedBy: row.updated_by || null,
        revision: Number(row.revision || 0),
      });

      return {
        ok: true,
        updated: true,
        updatedBy: row.updated_by || "다른 기기",
        revision: Number(row.revision || 0),
      };
    } catch (e) {
      isSyncing = false;
      emitStatus({
        state: "error",
        message: `동기화 일시 오류 (${e.message})`,
      });
      return { ok: false, error: e.message };
    }
  }

  // ──────────────────────────────
  // 로컬 → 서버 전체 저장 및 푸시 (V2: Storage 사진 분리 + 디자인 행 단위 증분 푸시!)
  // ──────────────────────────────
  async function pushNow({ silent = false, createLocalCheckpoint = false, label = "", forceFullDesigns = false } = {}) {
    if (isFactoryViewer()) {
      return { ok: false, error: "공장 열람 전용 계정은 저장/수정을 할 수 없습니다." };
    }

    const b = getBridge();
    try {
      b?.syncStorePaymentsToPartnership?.();
    } catch {}

    const saveDateStamp = formatDateBackupFilename(new Date(), false).replace(".json", "").replace("_", " ");
    const saveCheckpointLabel = label || `${saveDateStamp} 전체 저장 (${getActiveAuthor()})`;

    if (createLocalCheckpoint) {
      createLocalBackup(saveCheckpointLabel);
    }

    if (!isConfigured()) {
      emitStatus({
        state: "local",
        message: `로컬 저장 완료 (${formatTimeShort(Date.now())}) · 클라우드 미연결`,
        lastSyncedAt: new Date().toISOString(),
      });
      return { ok: true, localOnly: true };
    }

    if (isSyncing) {
      markDirty(true, "queued-while-syncing");
      scheduleAutoPush("retry");
      return { ok: true, queued: true };
    }

    const cfg = getConfig();
    isSyncing = true;
    if (!silent) emitStatus({ state: "syncing", message: "클라우드에 저장 및 동기화 중..." });

    try {
      const [localMeta, remoteMeta, caps] = await Promise.all([
        Promise.resolve(getSyncMeta()),
        fetchRemoteMeta(cfg),
        detectV2Capabilities(cfg),
      ]);
      const remoteRev = Number(remoteMeta?.revision || 0);
      const nextRev = Math.max(localMeta.revision, remoteRev) + 1;
      const nowIso = new Date().toISOString();
      const op = getActiveAuthor();

      const snapshot = await collectSnapshotAsync();
      snapshot.revision = nextRev;

      // ① V2 Storage 활성 시: 인라인 base64 사진을 Supabase Storage CDN으로 자동 분리 업로드!
      let migratedPhotos = 0;
      if (caps.hasStorage) {
        const offloadRes = await offloadInlineImagesToStorage(cfg, snapshot, { silent });
        migratedPhotos = offloadRes.uploaded || 0;
      }

      // ② V2 디자인 테이블 활성 시: 디자인은 lumie_designs에 변경분만 행 단위로 초고속 업서트!
      let statePayload = snapshot;
      if (caps.hasDesignsTable) {
        const naList = Array.isArray(snapshot.data.lumie_new_arrivals_v1) ? snapshot.data.lumie_new_arrivals_v1 : [];
        await pushDesignsTable(cfg, naList, op, { forceAll: forceFullDesigns });

        // lumie_sync_state에는 신상 배열을 빼고 초경량 운영 데이터(~140KB)만 저장!
        const lightData = { ...snapshot.data };
        delete lightData.lumie_new_arrivals_v1;
        statePayload = {
          ...snapshot,
          schemaVersion: 2,
          designsMode: "table_v2",
          designsCount: naList.length,
          data: lightData,
        };
      } else {
        // 1단계 안전 폴백 (SQL 실행 전): Storage 미활성 + 4.3MB 초과 시 자동 경량화로 즉시 업로드 성공 보장
        const roughBytes = JSON.stringify(snapshot).length;
        if (roughBytes > LEGACY_SOFT_LIMIT_BYTES) {
          emitStatus({
            state: "syncing",
            message: "사진 용량 자동 최적화 후 클라우드 업로드 중...",
          });
          await shrinkInlineImagesForLegacyLimit(snapshot);
        }
      }

      // ③ lumie_sync_state 업서트 (Prefer: return=minimal → 불필요한 대용량 응답 왕복 제거!)
      const res = await fetch(`${cfg.url}/rest/v1/lumie_sync_state`, {
        method: "POST",
        headers: getHeaders(cfg, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify({
          room_id: cfg.roomId,
          payload: statePayload,
          revision: nextRev,
          updated_by: op,
          updated_at: nowIso,
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${txt.slice(0, 100)}`);
      }

      // ✅ 핵심 수정: 서버 업로드가 실제로 성공한 뒤에만 revision 갱신 & dirty 해제!
      setSyncMeta({ revision: nextRev, updatedAt: nowIso, updatedBy: op });
      markDirty(false);

      isSyncing = false;
      const modePrefix = caps.hasStorage && caps.hasDesignsTable ? "🚀 " : "";
      const photoNote = migratedPhotos > 0 ? ` · 사진 ${migratedPhotos}장 분리` : "";
      emitStatus({
        state: "connected",
        message: `${modePrefix}클라우드 저장 완료 (${op} · ${formatTimeShort(nowIso)}${photoNote})`,
        lastSyncedAt: nowIso,
        lastUpdatedBy: op,
        revision: nextRev,
      });

      // 백업 자동 기록 (V2 모드에서는 URL 기반 초경량 스냅샷으로 0.3초 만에 성공!)
      const today = getTodayLocal();
      if (createLocalCheckpoint) {
        localStorage.setItem(DAILY_BACKUP_DATE_KEY, today);
        await createCloudBackup(saveCheckpointLabel, { silent: true, prebuiltSnapshot: snapshot }).catch(() => {});
      } else if (localStorage.getItem(DAILY_BACKUP_DATE_KEY) !== today) {
        localStorage.setItem(DAILY_BACKUP_DATE_KEY, today);
        createCloudBackup(`${today} 자동 일일 백업`, { silent: true, prebuiltSnapshot: snapshot }).catch(() => {});
      }

      return {
        ok: true,
        localOnly: false,
        revision: nextRev,
        updatedBy: op,
        v2Mode: Boolean(caps.hasStorage && caps.hasDesignsTable),
        migratedPhotos,
      };
    } catch (e) {
      isSyncing = false;
      // ❌ 실패 시 dirty 유지 + 지수 백오프 자동 재시도 (절대 초록불로 덮지 않음!)
      markDirty(true, e.message);
      retryAttempt = Math.min(retryAttempt + 1, 5);
      const backoffMs = Math.min(30000, 5000 * retryAttempt);
      nextRetryAt = Date.now() + backoffMs;
      emitStatus({
        state: "error",
        message: `미동기화 (${Math.round(backoffMs / 1000)}초 후 재시도 · ${e.message})`,
      });
      return { ok: false, error: e.message };
    }
  }

  // 기존 사진·디자인을 V2 대용량 모드(Storage + lumie_designs)로 강제 일괄 이관
  async function migrateToV2Now() {
    if (isFactoryViewer()) return { ok: false, error: "공장 열람 전용 계정은 실행할 수 없습니다." };
    if (!isConfigured()) return { ok: false, error: "클라우드가 연결되어 있지 않습니다." };
    const cfg = getConfig();
    const caps = await detectV2Capabilities(cfg, { force: true });
    if (!caps.hasStorage || !caps.hasDesignsTable) {
      return {
        ok: false,
        needsSql: true,
        hasStorage: caps.hasStorage,
        hasDesignsTable: caps.hasDesignsTable,
        error: "Supabase에 대용량 업그레이드 SQL이 아직 적용되지 않았습니다. 아래 SQL을 복사해 Supabase SQL Editor에서 1회 실행해 주세요.",
      };
    }
    return pushNow({ silent: false, createLocalCheckpoint: true, forceFullDesigns: true, label: "V2 대용량 구조 전환 완료 백업" });
  }

  function scheduleAutoPush(reason = "change") {
    if (isFactoryViewer()) return;
    markDirty(true, reason);
    if (!isConfigured()) return;
    const cfg = getConfig();
    if (!cfg.autoSync) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushNow({ silent: true });
    }, AUTO_PUSH_DEBOUNCE_MS);
  }

  function startPolling() {
    stopPolling();
    if (!isConfigured()) return;
    const cfg = getConfig();
    if (!cfg.autoSync) return;
    pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        pullNow({ silent: true, onlyIfNewer: true });
      }
    }, POLL_INTERVAL_MS);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  // ──────────────────────────────
  // 백업 공간 ①: 클라우드 백업 스냅샷 (서버 영구 보관 · return=minimal)
  // ──────────────────────────────
  async function createCloudBackup(label = "", { silent = false, prebuiltSnapshot = null } = {}) {
    if (isFactoryViewer()) return { ok: false, error: "공장 계정은 백업을 생성할 수 없습니다." };
    if (!isConfigured()) return { ok: false, error: "클라우드가 연결되어 있지 않습니다." };
    const cfg = getConfig();
    const op = getActiveAuthor();
    const snapshot = prebuiltSnapshot || (await collectSnapshotAsync());
    const finalLabel = String(label || "").trim() || `${getNowLabel()} 백업`;

    try {
      const res = await fetch(`${cfg.url}/rest/v1/lumie_backups`, {
        method: "POST",
        headers: getHeaders(cfg, { Prefer: "return=minimal" }),
        body: JSON.stringify({
          room_id: cfg.roomId,
          label: finalLabel,
          created_by: op,
          payload: snapshot,
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${txt.slice(0, 80)}`);
      }
      if (!silent) {
        getBridge()?.logActivity?.("portal", "클라우드 백업 생성", finalLabel, null, op);
      }
      return { ok: true, label: finalLabel };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async function listCloudBackups() {
    if (!isConfigured()) return { ok: false, items: [], error: "클라우드 미연결" };
    const cfg = getConfig();
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/lumie_backups?select=id,label,created_by,created_at&room_id=eq.${encodeURIComponent(cfg.roomId)}&order=created_at.desc&limit=60`,
        { headers: getHeaders(cfg) }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = await res.json();
      return { ok: true, items: Array.isArray(items) ? items : [] };
    } catch (e) {
      return { ok: false, items: [], error: e.message };
    }
  }

  async function restoreCloudBackup(backupId) {
    if (!isBackupOwner()) return { ok: false, error: "백업 복원은 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    if (!isConfigured()) return { ok: false, error: "클라우드 미연결" };
    const cfg = getConfig();
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/lumie_backups?select=id,label,created_by,created_at,payload&id=eq.${encodeURIComponent(backupId)}`,
        { headers: getHeaders(cfg) }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      const row = Array.isArray(rows) && rows[0];
      if (!row || !row.payload) return { ok: false, error: "백업 데이터를 찾을 수 없습니다." };

      createLocalBackup(`복원 직전 자동 안전백업 (${getNowLabel()})`);

      await applySnapshot(row.payload, { reason: "backup-restored", author: getActiveAuthor(), skipDesignsKey: false });
      getBridge()?.logActivity?.("portal", "클라우드 백업 복원", `'${row.label}' 시점으로 전체 데이터 복원`, null, getActiveAuthor());

      await pushNow({ silent: false, forceFullDesigns: true });
      return { ok: true, label: row.label };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async function deleteCloudBackup(backupId) {
    if (!isBackupOwner() || !isConfigured()) return { ok: false, error: "백업 삭제는 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    const cfg = getConfig();
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/lumie_backups?id=eq.${encodeURIComponent(backupId)}`,
        { method: "DELETE", headers: getHeaders(cfg) }
      );
      return { ok: res.ok };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  // ──────────────────────────────
  // 백업 공간 ②: 브라우저 내장 안전 백업 (IndexedDB 영구 보관)
  // ──────────────────────────────
  let localBackupsCache = [];
  let localBackupsHydrated = false;

  async function hydrateLocalBackupsFromVault() {
    const b = getBridge();
    const legacyLs = safeReadJson(LOCAL_BACKUPS_KEY, null);
    if (b && typeof b.vaultGet === "function") {
      const idbArr = await b.vaultGet(LOCAL_BACKUPS_KEY);
      if (Array.isArray(idbArr) && idbArr.length > 0) {
        localBackupsCache = idbArr;
      } else if (Array.isArray(legacyLs) && legacyLs.length > 0) {
        localBackupsCache = legacyLs.slice(0, MAX_LOCAL_BACKUPS);
        await b.vaultSet(LOCAL_BACKUPS_KEY, localBackupsCache);
      }
      if (legacyLs !== null) {
        try {
          localStorage.removeItem(LOCAL_BACKUPS_KEY);
        } catch {}
      }
    } else if (Array.isArray(legacyLs)) {
      localBackupsCache = legacyLs;
    }
    localBackupsHydrated = true;
    return localBackupsCache;
  }

  hydrateLocalBackupsFromVault().catch(() => {});

  function listLocalBackups() {
    if (!localBackupsHydrated && localBackupsCache.length === 0) {
      const legacy = safeReadJson(LOCAL_BACKUPS_KEY, []);
      if (Array.isArray(legacy) && legacy.length > 0) return legacy;
    }
    return Array.isArray(localBackupsCache) ? [...localBackupsCache] : [];
  }

  function createLocalBackup(label = "") {
    if (isFactoryViewer()) return null;
    const item = {
      id: `lb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: String(label || "").trim() || `${getNowLabel()} 안전백업`,
      createdAt: new Date().toISOString(),
      createdBy: getActiveAuthor(),
      payload: collectSnapshot(),
    };
    const b = getBridge();
    collectSnapshotAsync()
      .then((fullSnap) => {
        item.payload = fullSnap;
        const list = listLocalBackups().filter((x) => x.id !== item.id);
        list.unshift(item);
        if (list.length > MAX_LOCAL_BACKUPS) list.length = MAX_LOCAL_BACKUPS;
        localBackupsCache = list;
        localBackupsHydrated = true;
        if (b && typeof b.vaultSet === "function") {
          return b.vaultSet(LOCAL_BACKUPS_KEY, list);
        }
        return false;
      })
      .catch(() => {});
    return item;
  }

  async function restoreLocalBackup(backupId) {
    if (!isBackupOwner()) return { ok: false, error: "백업 복원은 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    await hydrateLocalBackupsFromVault();
    const list = listLocalBackups();
    const target = list.find((x) => x.id === backupId);
    if (!target || !target.payload) return { ok: false, error: "해당 로컬 백업을 찾을 수 없습니다." };

    await applySnapshot(target.payload, { reason: "local-backup-restored", author: getActiveAuthor(), skipDesignsKey: false });
    getBridge()?.logActivity?.("portal", "로컬 백업 복원", `'${target.label}' 시점으로 전체 데이터 복원`, null, getActiveAuthor());

    if (isConfigured()) {
      await pushNow({ silent: false, forceFullDesigns: true });
    }
    return { ok: true, label: target.label };
  }

  function deleteLocalBackup(backupId) {
    if (!isBackupOwner()) return;
    const next = listLocalBackups().filter((x) => x.id !== backupId);
    localBackupsCache = next;
    const b = getBridge();
    if (b && typeof b.vaultSet === "function") {
      b.vaultSet(LOCAL_BACKUPS_KEY, next).catch(() => {});
    }
    try {
      localStorage.removeItem(LOCAL_BACKUPS_KEY);
    } catch {}
  }

  // ──────────────────────────────
  // 백업 공간 ③: JSON 파일 다운로드 & 파일에서 복원
  // ──────────────────────────────
  function formatDateBackupFilename(d = new Date(), includeSeconds = false) {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return includeSeconds
      ? `${y}-${mo}-${da}_${hh}시${mm}분${ss}초.json`
      : `${y}-${mo}-${da}_${hh}시${mm}분.json`;
  }

  function downloadJsonBackup() {
    if (!isBackupOwner()) return false;
    const filename = formatDateBackupFilename(new Date(), false);
    collectSnapshotAsync()
      .then((snapshot) => {
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        getBridge()?.logActivity?.("portal", "파일 백업 다운로드", filename, null, getActiveAuthor());
      })
      .catch(() => {});
    return filename;
  }

  function restoreFromJsonFile(file) {
    return new Promise((resolve) => {
      if (!isBackupOwner()) {
        resolve({ ok: false, error: "백업 복원은 '신인수' 비밀번호 로그인 후에만 가능합니다." });
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || !parsed.data || typeof parsed.data !== "object") {
            resolve({ ok: false, error: "올바른 LUMIE 전체 백업 파일(.json)이 아닙니다." });
            return;
          }
          createLocalBackup(`파일 복원 직전 자동 안전백업 (${getNowLabel()})`);
          await applySnapshot(parsed, { reason: "file-backup-restored", author: getActiveAuthor(), skipDesignsKey: false });
          getBridge()?.logActivity?.("portal", "백업 파일 복원", `${file.name} 파일에서 전체 데이터 복원`, null, getActiveAuthor());
          if (isConfigured()) {
            await pushNow({ silent: false, forceFullDesigns: true });
          }
          resolve({ ok: true, filename: file.name });
        } catch (e) {
          resolve({ ok: false, error: `파일 읽기 실패: ${e.message}` });
        }
      };
      reader.onerror = () => resolve({ ok: false, error: "파일을 읽는 중 오류가 발생했습니다." });
      reader.readAsText(file);
    });
  }

  // ──────────────────────────────
  // 백업 공간 ④:  아이클라우드(iCloud Drive) 폴더 직접 연결 & 저장/복원
  // ──────────────────────────────
  const ICLOUD_IDB_NAME = "lumie_icloud_vault_v1";
  const ICLOUD_STORE = "handles";
  const ICLOUD_KEY = "icloud_backup_dir";

  function isDirectoryPickerSupported() {
    return typeof global.showDirectoryPicker === "function";
  }

  function openICloudIdb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB 미지원"));
        return;
      }
      const req = global.indexedDB.open(ICLOUD_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ICLOUD_STORE)) {
          db.createObjectStore(ICLOUD_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getSavedICloudHandle() {
    try {
      const db = await openICloudIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(ICLOUD_STORE, "readonly");
        const req = tx.objectStore(ICLOUD_STORE).get(ICLOUD_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function setSavedICloudHandle(handle) {
    try {
      const db = await openICloudIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(ICLOUD_STORE, "readwrite");
        if (handle) {
          tx.objectStore(ICLOUD_STORE).put(handle, ICLOUD_KEY);
        } else {
          tx.objectStore(ICLOUD_STORE).delete(ICLOUD_KEY);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function getICloudFolderInfo() {
    if (!isDirectoryPickerSupported()) {
      return { supported: false, connected: false, name: "", permission: "none" };
    }
    const handle = await getSavedICloudHandle();
    if (!handle) {
      return { supported: true, connected: false, name: "", permission: "none" };
    }
    let perm = "prompt";
    try {
      perm = await handle.queryPermission({ mode: "readwrite" });
    } catch {}
    return { supported: true, connected: true, name: handle.name || "LUMIE_아이클라우드_백업", permission: perm };
  }

  async function connectICloudFolder() {
    if (!isBackupOwner()) return { ok: false, error: "아이클라우드 백업 설정은 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    if (!isDirectoryPickerSupported()) {
      return {
        ok: false,
        unsupported: true,
        error: "현재 브라우저(Safari 등)에서는 폴더 직접 선택을 지원하지 않습니다. Chrome에서 사용하시거나 바탕화면 [루미 →  아이클라우드 백업] 앱을 실행해 주세요.",
      };
    }
    try {
      const handle = await global.showDirectoryPicker({
        id: "lumie-icloud-backup",
        mode: "readwrite",
        startIn: "documents",
      });
      await setSavedICloudHandle(handle);
      return { ok: true, name: handle.name };
    } catch (e) {
      if (e && e.name === "AbortError") return { ok: false, cancelled: true };
      return { ok: false, error: e.message || "폴더 선택 실패" };
    }
  }

  async function disconnectICloudFolder() {
    if (isFactoryViewer()) return;
    await setSavedICloudHandle(null);
  }

  async function writeSnapshotToHandle(handle, label = "") {
    const snapshot = await collectSnapshotAsync();
    snapshot.backupLabel = String(label || "").trim() || `${getNowLabel()} 아이클라우드 백업`;
    const jsonText = JSON.stringify(snapshot, null, 2);

    const now = new Date();
    let filename = formatDateBackupFilename(now, false);
    try {
      await handle.getFileHandle(filename, { create: false });
      filename = formatDateBackupFilename(now, true);
    } catch {}

    const fh = await handle.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    await writable.write(jsonText);
    await writable.close();

    try {
      const latestFh = await handle.getFileHandle("LUMIE_최신백업.json", { create: true });
      const lw = await latestFh.createWritable();
      await lw.write(jsonText);
      await lw.close();
    } catch {}

    return filename;
  }

  async function saveBackupToICloudFolder(label = "") {
    if (!isBackupOwner()) return { ok: false, error: "아이클라우드 백업 저장은 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    if (!isDirectoryPickerSupported()) {
      const fn = downloadJsonBackup();
      return {
        ok: Boolean(fn),
        fallbackDownload: true,
        filename: fn,
        message: "Safari에서는 파일로 다운로드되었습니다. [iCloud Drive → LUMIE_아이클라우드_백업] 폴더에 저장하거나 Chrome에서 폴더를 연결해 주세요.",
      };
    }

    let handle = await getSavedICloudHandle();
    if (!handle) {
      const conn = await connectICloudFolder();
      if (!conn.ok) return conn;
      handle = await getSavedICloudHandle();
    }
    if (!handle) return { ok: false, error: "아이클라우드 폴더를 찾을 수 없습니다." };

    try {
      let perm = await handle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") perm = await handle.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") return { ok: false, error: "폴더 쓰기 권한이 허용되지 않았습니다." };

      const filename = await writeSnapshotToHandle(handle, label);
      getBridge()?.logActivity?.("portal", "아이클라우드 백업 저장", `${handle.name}/${filename}`, null, getActiveAuthor());
      return { ok: true, filename, folderName: handle.name };
    } catch (e) {
      return { ok: false, error: `아이클라우드 저장 실패: ${e.message}` };
    }
  }

  async function listICloudBackups({ requestPermission = false } = {}) {
    if (!isDirectoryPickerSupported()) {
      return { ok: false, supported: false, connected: false, items: [] };
    }
    const handle = await getSavedICloudHandle();
    if (!handle) {
      return { ok: true, supported: true, connected: false, items: [] };
    }
    try {
      let perm = await handle.queryPermission({ mode: "read" });
      if (perm !== "granted" && requestPermission) perm = await handle.requestPermission({ mode: "read" });
      if (perm !== "granted") {
        return { ok: true, supported: true, connected: true, needsPermission: true, folderName: handle.name, items: [] };
      }

      const items = [];
      for await (const entry of handle.values()) {
        if (entry.kind === "file" && !entry.name.startsWith(".") && entry.name.endsWith(".json")) {
          try {
            const file = await entry.getFile();
            items.push({
              name: entry.name,
              size: file.size,
              lastModified: new Date(file.lastModified).toISOString(),
            });
          } catch {}
        }
      }
      items.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
      return { ok: true, supported: true, connected: true, folderName: handle.name, items: items.slice(0, 30) };
    } catch (e) {
      return { ok: false, supported: true, connected: true, folderName: handle.name, items: [], error: e.message };
    }
  }

  async function restoreFromICloudFile(filename) {
    if (!isBackupOwner()) return { ok: false, error: "아이클라우드 복원은 '신인수' 비밀번호 로그인 후에만 가능합니다." };
    const handle = await getSavedICloudHandle();
    if (!handle) return { ok: false, error: "연결된 아이클라우드 폴더가 없습니다." };
    try {
      let perm = await handle.queryPermission({ mode: "read" });
      if (perm !== "granted") perm = await handle.requestPermission({ mode: "read" });
      if (perm !== "granted") return { ok: false, error: "폴더 읽기 권한이 필요합니다." };

      const fh = await handle.getFileHandle(filename);
      const file = await fh.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !parsed.data || typeof parsed.data !== "object") {
        return { ok: false, error: "올바른 LUMIE 백업 파일이 아닙니다." };
      }
      createLocalBackup(`아이클라우드 복원 직전 자동 안전백업 (${getNowLabel()})`);
      await applySnapshot(parsed, { reason: "icloud-backup-restored", author: getActiveAuthor(), skipDesignsKey: false });
      getBridge()?.logActivity?.("portal", "아이클라우드 백업 복원", `${handle.name}/${filename} 시점으로 전체 복원`, null, getActiveAuthor());
      if (isConfigured()) {
        await pushNow({ silent: false, forceFullDesigns: true });
      }
      return { ok: true, filename };
    } catch (e) {
      return { ok: false, error: `아이클라우드 복원 실패: ${e.message}` };
    }
  }

  function getSetupSql() {
    return `-- LUMIE 통합 대시보드 V2 대용량 실시간 동기화 SQL (수천 개 신상 대응 · 1회만 실행)
-- ① 기본 동기화 + 백업 테이블
CREATE TABLE IF NOT EXISTS public.lumie_sync_state (
  room_id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lumie_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL,
  label TEXT NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lumie_backups_room_created
  ON public.lumie_backups (room_id, created_at DESC);

-- ② 신상 디자인 행(Row) 단위 분리 테이블 (디자인 1건 = 1행, 수천 개도 0.1초 증분 동기화)
CREATE TABLE IF NOT EXISTS public.lumie_designs (
  room_id TEXT NOT NULL,
  id TEXT NOT NULL,
  year INT NOT NULL DEFAULT 2026,
  month INT NOT NULL DEFAULT 1,
  style_code TEXT,
  name TEXT,
  category TEXT,
  stage INT DEFAULT 1,
  data JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (room_id, id)
);

CREATE INDEX IF NOT EXISTS idx_lumie_designs_room_updated
  ON public.lumie_designs (room_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_lumie_designs_room_ym
  ON public.lumie_designs (room_id, year DESC, month DESC);

ALTER TABLE public.lumie_sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lumie_backups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lumie_designs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow lumie sync all" ON public.lumie_sync_state;
CREATE POLICY "Allow lumie sync all"
  ON public.lumie_sync_state FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow lumie backups all" ON public.lumie_backups;
CREATE POLICY "Allow lumie backups all"
  ON public.lumie_backups FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow lumie designs all" ON public.lumie_designs;
CREATE POLICY "Allow lumie designs all"
  ON public.lumie_designs FOR ALL USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lumie_sync_state TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lumie_backups TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lumie_designs TO anon, authenticated;

-- ③ 신상·라벨·위챗 QR 사진 전용 Storage 버킷 (DB에서 사진 완전 분리 · 99.5% 경량화)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('lumie-photos', 'lumie-photos', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 10485760;

DROP POLICY IF EXISTS "Allow lumie bucket read" ON storage.buckets;
CREATE POLICY "Allow lumie bucket read"
  ON storage.buckets FOR SELECT
  TO anon, authenticated
  USING (id = 'lumie-photos');

DROP POLICY IF EXISTS "Allow lumie photos read" ON storage.objects;
CREATE POLICY "Allow lumie photos read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'lumie-photos');

DROP POLICY IF EXISTS "Allow lumie photos insert" ON storage.objects;
CREATE POLICY "Allow lumie photos insert"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'lumie-photos');

DROP POLICY IF EXISTS "Allow lumie photos update" ON storage.objects;
CREATE POLICY "Allow lumie photos update"
  ON storage.objects FOR UPDATE
  TO anon, authenticated
  USING (bucket_id = 'lumie-photos')
  WITH CHECK (bucket_id = 'lumie-photos');

DROP POLICY IF EXISTS "Allow lumie photos delete" ON storage.objects;
CREATE POLICY "Allow lumie photos delete"
  ON storage.objects FOR DELETE
  TO anon, authenticated
  USING (bucket_id = 'lumie-photos');`;
  }

  // 최상위 포털에서 자동 동기화 수명주기 관리
  if (global === global.top) {
    const invited = applyInviteFromUrl();

    global.addEventListener("lumie:event", (e) => {
      const msg = e.detail;
      if (!msg || !msg.type) return;
      if (
        msg.type === "lumie:new-arrivals-updated" ||
        msg.type === "lumie:store-ledger-updated" ||
        msg.type === "lumie:partnership-updated" ||
        msg.type === "lumie:factory-updated" ||
        msg.type === "lumie:inventory-updated" ||
        msg.type === "lumie:pins-updated" ||
        msg.type === "lumie:order-updated" ||
        msg.type === "lumie:checklist-updated"
      ) {
        if (
          msg.reason === "cloud-pulled" ||
          msg.reason === "backup-restored" ||
          msg.reason === "local-backup-restored" ||
          msg.reason === "file-backup-restored" ||
          msg.reason === "icloud-backup-restored"
        ) {
          return;
        }
        scheduleAutoPush(msg.type);
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && isConfigured()) {
        pullNow({ silent: true, onlyIfNewer: true });
      }
    });

    global.addEventListener("focus", () => {
      if (isConfigured()) {
        pullNow({ silent: true, onlyIfNewer: true });
      }
    });

    if (isConfigured()) {
      emitStatus({
        state: "connected",
        message: invited ? "초대 링크로 클라우드 자동 연결됨! 불러오는 중..." : "실시간 클라우드 동기화 연결됨",
      });
      startPolling();
      setTimeout(() => {
        pullNow({ silent: false, onlyIfNewer: !invited });
      }, 250);
    }
  }

  global.LumieCloud = {
    SYNC_DATA_KEYS,
    getConfig,
    saveConfig,
    disconnect,
    isConfigured,
    buildInviteUrl,
    getStatus,
    getSyncMeta,
    isDirty,
    detectV2Capabilities,
    migrateToV2Now,
    collectSnapshot,
    collectSnapshotAsync,
    applySnapshot,
    testConnection,
    pullNow,
    pushNow,
    scheduleAutoPush,
    startPolling,
    stopPolling,
    createCloudBackup,
    listCloudBackups,
    restoreCloudBackup,
    deleteCloudBackup,
    createLocalBackup,
    listLocalBackups,
    restoreLocalBackup,
    deleteLocalBackup,
    downloadJsonBackup,
    restoreFromJsonFile,
    isDirectoryPickerSupported,
    getICloudFolderInfo,
    connectICloudFolder,
    disconnectICloudFolder,
    saveBackupToICloudFolder,
    listICloudBackups,
    restoreFromICloudFile,
    getSetupSql,
  };
})(window);
