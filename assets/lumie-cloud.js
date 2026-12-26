/**
 * LUMIE 통합 실시간 클라우드 동기화 & 3중 안전 백업 엔진
 * - 1~6번 전체 대시보드 데이터를 1개의 통합 스냅샷으로 실시간 양방향 동기화 (한국·홍콩·대만·중국 공장 모두 지원)
 * - 5초 자동 폴링 + 작업/저장 즉시 푸시 + 창 포커스 즉시 갱신
 * - 3중 백업 공간: ① 클라우드 백업 공간(최대 50개) ② 브라우저 내장 안전 백업(최대 15개) ③ JSON 파일 다운로드/복원
 * - 팀원/공장용 원클릭 자동 연결 링크 생성 (?lumie_cloud=...)
 */
(function (global) {
  "use strict";

  const CLOUD_CONFIG_KEY = "lumie_cloud_config_v1";
  const SYNC_META_KEY = "lumie_sync_meta_v1";
  const LOCAL_BACKUPS_KEY = "lumie_local_backups_v1";
  const DAILY_BACKUP_DATE_KEY = "lumie_last_daily_backup_date_v1";

  // 1~7번 통합 대시보드 전체 데이터 키 (14개)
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

  let pollTimer = null;
  let pushTimer = null;
  let isSyncing = false;
  let lastSyncStatus = {
    state: "local", // 'local' | 'connected' | 'syncing' | 'error'
    message: "로컬 저장 중 (클라우드 미연결)",
    lastSyncedAt: null,
    lastUpdatedBy: null,
    revision: 0,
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
        // 주소창에서 ?lumie_cloud=... 파라미터를 깔끔하게 제거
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
    lastSyncStatus = { ...lastSyncStatus, ...patch };
    const b = getBridge();
    if (b) {
      b.broadcast({ type: "lumie:cloud-status", status: lastSyncStatus });
    } else {
      try {
        global.dispatchEvent(new CustomEvent("lumie:event", { detail: { type: "lumie:cloud-status", status: lastSyncStatus } }));
      } catch {}
    }
  }

  function getStatus() {
    return { ...lastSyncStatus };
  }

  // ──────────────────────────────
  // 통합 스냅샷 수집 / 적용 (IndexedDB 원본 신상 사진 포함)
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
      schemaVersion: 1,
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

  async function applySnapshot(snapshot, { reason = "cloud-pulled", author = null, revision = null, updatedAt = null } = {}) {
    if (!snapshot || typeof snapshot !== "object" || !snapshot.data || typeof snapshot.data !== "object") {
      return false;
    }

    const b = getBridge();
    const data = snapshot.data;

    // 레거시 대용량 로컬백업이 localStorage를 점유하고 있으면 먼저 비워 용량 확보
    try {
      localStorage.removeItem(LOCAL_BACKUPS_KEY);
    } catch {}

    for (const key of SYNC_DATA_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(data, key) || data[key] === undefined) continue;
      if (key === "lumie_new_arrivals_v1" && b && typeof b.saveNewArrivalsFull === "function") {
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
    const cleanUpdatedBy = b && typeof b.mapLegacyAuthorName === "function" ? b.mapLegacyAuthorName(rawUpdatedBy) : rawUpdatedBy;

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
  // Supabase REST API 헬퍼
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
          error: `lumie_sync_state 테이블 연결 실패 (HTTP ${res1.status}). 아래 1회 초기 SQL을 Supabase SQL Editor에서 실행했는지 확인해 주세요. (${txt.slice(0, 120)})`,
        };
      }
      const res2 = await fetch(
        `${cfg.url}/rest/v1/lumie_backups?select=id&limit=1`,
        { headers: getHeaders(cfg) }
      );
      if (!res2.ok) {
        return {
          ok: false,
          error: `lumie_backups 백업 테이블이 아직 없습니다 (HTTP ${res2.status}). 아래 SQL 전체를 실행해 주세요.`,
        };
      }
      const rows = await res1.json();
      return {
        ok: true,
        hasRemoteData: Array.isArray(rows) && rows.length > 0,
        remoteRow: Array.isArray(rows) && rows.length > 0 ? rows[0] : null,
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

  /**
   * 서버 → 로컬 최신 데이터 가져오기
   */
  async function pullNow({ silent = false, onlyIfNewer = false } = {}) {
    if (!isConfigured()) return { ok: false, reason: "not-configured" };
    if (isSyncing) return { ok: false, reason: "busy" };
    const cfg = getConfig();

    isSyncing = true;
    if (!silent) emitStatus({ state: "syncing", message: "클라우드에서 최신 데이터 확인 중..." });

    try {
      const localMeta = getSyncMeta();
      const remoteMeta = await fetchRemoteMeta(cfg);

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
      const isRemoteNewer =
        remoteRev > localMeta.revision ||
        (!localMeta.updatedAt && Boolean(remoteMeta.updated_at)) ||
        (remoteRev === localMeta.revision &&
          remoteMeta.updated_at &&
          localMeta.updatedAt &&
          new Date(remoteMeta.updated_at).getTime() > new Date(localMeta.updatedAt).getTime() + 1500);

      if (onlyIfNewer && !isRemoteNewer) {
        isSyncing = false;
        emitStatus({
          state: "connected",
          message: `실시간 동기화 중 (${formatTimeShort(Date.now())})`,
          lastSyncedAt: new Date().toISOString(),
          lastUpdatedBy: remoteMeta.updated_by || localMeta.updatedBy,
          revision: Math.max(localMeta.revision, remoteRev),
        });
        return { ok: true, updated: false };
      }

      // 전체 스냅샷 다운로드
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

      await applySnapshot(row.payload, {
        reason: "cloud-pulled",
        author: row.updated_by || "다른 기기",
        revision: Number(row.revision || 0),
        updatedAt: row.updated_at,
      });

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

  /**
   * 로컬 → 서버 전체 저장 및 푸시 (다른 컴퓨터에 즉시 반영!)
   */
  async function pushNow({ silent = false, createLocalCheckpoint = false, label = "" } = {}) {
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
      // 진행 중이면 잠시 후 다시 시도
      scheduleAutoPush("retry");
      return { ok: true, queued: true };
    }

    const cfg = getConfig();
    isSyncing = true;
    if (!silent) emitStatus({ state: "syncing", message: "클라우드에 전체 저장 및 동기화 중..." });

    try {
      const localMeta = getSyncMeta();
      const remoteMeta = await fetchRemoteMeta(cfg);
      const remoteRev = Number(remoteMeta?.revision || 0);
      const nextRev = Math.max(localMeta.revision, remoteRev) + 1;
      const nowIso = new Date().toISOString();
      const op = getActiveAuthor();

      setSyncMeta({ revision: nextRev, updatedAt: nowIso, updatedBy: op });
      const snapshot = await collectSnapshotAsync();
      snapshot.revision = nextRev;

      const res = await fetch(`${cfg.url}/rest/v1/lumie_sync_state`, {
        method: "POST",
        headers: getHeaders(cfg, { Prefer: "resolution=merge-duplicates,return=representation" }),
        body: JSON.stringify({
          room_id: cfg.roomId,
          payload: snapshot,
          revision: nextRev,
          updated_by: op,
          updated_at: nowIso,
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`HTTP ${res.status} ${txt.slice(0, 80)}`);
      }

      isSyncing = false;
      emitStatus({
        state: "connected",
        message: `클라우드 저장 완료 (${op} · ${formatTimeShort(nowIso)})`,
        lastSyncedAt: nowIso,
        lastUpdatedBy: op,
        revision: nextRev,
      });

      // 수동 [전체 저장 & 동기화] 클릭 시 클라우드 백업 공간에도 시점별 백업 자동 기록!
      const today = getTodayLocal();
      if (createLocalCheckpoint) {
        localStorage.setItem(DAILY_BACKUP_DATE_KEY, today);
        await createCloudBackup(saveCheckpointLabel, { silent: true }).catch(() => {});
      } else if (localStorage.getItem(DAILY_BACKUP_DATE_KEY) !== today) {
        // 자동 동기화만 일어날 때는 하루 첫 저장 시 1회 자동 일일 백업 보관
        localStorage.setItem(DAILY_BACKUP_DATE_KEY, today);
        createCloudBackup(`${today} 자동 일일 백업`, { silent: true }).catch(() => {});
      }

      return { ok: true, localOnly: false, revision: nextRev, updatedBy: op };
    } catch (e) {
      isSyncing = false;
      emitStatus({
        state: "error",
        message: `클라우드 저장 실패 (${e.message})`,
      });
      return { ok: false, error: e.message };
    }
  }

  function scheduleAutoPush() {
    if (isFactoryViewer()) return;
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
  // 백업 공간 ①: 클라우드 백업 스냅샷 (서버 영구 보관)
  // ──────────────────────────────
  async function createCloudBackup(label = "", { silent = false } = {}) {
    if (isFactoryViewer()) return { ok: false, error: "공장 계정은 백업을 생성할 수 없습니다." };
    if (!isConfigured()) return { ok: false, error: "클라우드가 연결되어 있지 않습니다." };
    const cfg = getConfig();
    const op = getActiveAuthor();
    const snapshot = await collectSnapshotAsync();
    const finalLabel = String(label || "").trim() || `${getNowLabel()} 백업`;

    try {
      const res = await fetch(`${cfg.url}/rest/v1/lumie_backups`, {
        method: "POST",
        headers: getHeaders(cfg, { Prefer: "return=representation" }),
        body: JSON.stringify({
          room_id: cfg.roomId,
          label: finalLabel,
          created_by: op,
          payload: snapshot,
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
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

      // 복원 직전 현재 상태를 로컬 안전백업에 먼저 저장 (실수 방지)
      createLocalBackup(`복원 직전 자동 안전백업 (${getNowLabel()})`);

      await applySnapshot(row.payload, { reason: "backup-restored", author: getActiveAuthor() });
      getBridge()?.logActivity?.("portal", "클라우드 백업 복원", `'${row.label}' 시점으로 전체 데이터 복원`, null, getActiveAuthor());

      // 복원된 상태를 클라우드 최신본으로 즉시 푸시하여 다른 컴퓨터도 함께 복원
      await pushNow({ silent: false });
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
  // 백업 공간 ②: 브라우저 내장 안전 백업 (IndexedDB 영구 보관 — localStorage 5MB 용량 절약)
  // ──────────────────────────────
  let localBackupsCache = [];
  let localBackupsHydrated = false;

  async function hydrateLocalBackupsFromVault() {
    const b = getBridge();
    // 기존 localStorage에 쌓여있던 대용량 로컬백업을 IndexedDB로 이관하고 localStorage 즉시 해제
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

  // 포털 부팅 시 즉시 이관 실행하여 localStorage 공간 확보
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
    // 비동기로 IndexedDB 원본 사진 포함 전체 스냅샷을 안전하게 보관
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

    await applySnapshot(target.payload, { reason: "local-backup-restored", author: getActiveAuthor() });
    getBridge()?.logActivity?.("portal", "로컬 백업 복원", `'${target.label}' 시점으로 전체 데이터 복원`, null, getActiveAuthor());

    if (isConfigured()) {
      await pushNow({ silent: false });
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
          await applySnapshot(parsed, { reason: "file-backup-restored", author: getActiveAuthor() });
          getBridge()?.logActivity?.("portal", "백업 파일 복원", `${file.name} 파일에서 전체 데이터 복원`, null, getActiveAuthor());
          if (isConfigured()) {
            await pushNow({ silent: false });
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
    } catch {
      // 같은 분에 기존 파일 없으면 YYYY-MM-DD_HH시MM분.json 그대로 사용
    }

    const fh = await handle.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    await writable.write(jsonText);
    await writable.close();

    // 항상 최신본 파일도 함께 갱신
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
      // Safari 등 폴백: 일반 JSON 다운로드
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
      if (perm !== "granted") {
        perm = await handle.requestPermission({ mode: "readwrite" });
      }
      if (perm !== "granted") {
        return { ok: false, error: "폴더 쓰기 권한이 허용되지 않았습니다." };
      }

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
      if (perm !== "granted" && requestPermission) {
        perm = await handle.requestPermission({ mode: "read" });
      }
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
      await applySnapshot(parsed, { reason: "icloud-backup-restored", author: getActiveAuthor() });
      getBridge()?.logActivity?.("portal", "아이클라우드 백업 복원", `${handle.name}/${filename} 시점으로 전체 복원`, null, getActiveAuthor());
      if (isConfigured()) {
        await pushNow({ silent: false });
      }
      return { ok: true, filename };
    } catch (e) {
      return { ok: false, error: `아이클라우드 복원 실패: ${e.message}` };
    }
  }

  function getSetupSql() {
    return `-- LUMIE 통합 대시보드 실시간 동기화 & 클라우드 백업 공간 테이블 (최초 1회만 실행)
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

ALTER TABLE public.lumie_sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lumie_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow lumie sync all" ON public.lumie_sync_state;
CREATE POLICY "Allow lumie sync all"
  ON public.lumie_sync_state
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow lumie backups all" ON public.lumie_backups;
CREATE POLICY "Allow lumie backups all"
  ON public.lumie_backups
  FOR ALL USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lumie_sync_state TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lumie_backups TO anon, authenticated;`;
  }

  // 최상위 포털에서 자동 동기화 수명주기 관리
  if (global === global.top) {
    const invited = applyInviteFromUrl();

    // 하위 모듈 데이터 변경 감지 시 자동 클라우드 푸시 예약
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
        scheduleAutoPush();
      }
    });

    // 창 복귀 시 다른 기기의 최신 변경사항 즉시 확인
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
    collectSnapshot,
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
