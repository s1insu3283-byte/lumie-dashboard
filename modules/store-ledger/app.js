(() => {
  "use strict";

  const STORAGE_KEY = "shin_kim_store_ledger_v2";
  const LEGACY_STORAGE_KEY = "shin_kim_store_ledger_v1";
  const CLOUD_CONFIG_KEY = "shin_kim_cloud_config_v1";
  const SESSION_AUTH_KEY = "shin_kim_session_author_v1";

  const AUTHORS = ["신인수", "김문철", "김정섭"];
  const DEFAULT_PIN = "0000";

  // ──────────────────────────────
  // 기본 유틸리티
  // ──────────────────────────────
  function generateId(prefix) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeAuthor(name) {
    if (name === "박문철") return "김문철";
    if (name === "김은순") return "김정섭";
    return AUTHORS.includes(name) ? name : AUTHORS[0];
  }

  function isValidPin(pin) {
    return /^\d{4}$/.test(String(pin ?? ""));
  }

  // file:// 환경에서도 동일하게 동작하는 결정론적 4자리 PIN 해시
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
    return "pin1_" + (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function createDefaultPins() {
    const pins = {};
    for (const a of AUTHORS) {
      pins[a] = hashPin(a, DEFAULT_PIN);
    }
    return pins;
  }

  function sanitizePins(rawPins) {
    const defaults = createDefaultPins();
    if (!rawPins || typeof rawPins !== "object") return defaults;
    const out = { ...defaults };
    for (const a of AUTHORS) {
      if (typeof rawPins[a] === "string" && rawPins[a].startsWith("pin1_")) {
        out[a] = rawPins[a];
      }
    }
    return out;
  }

  function verifyPin(author, inputPin) {
    const norm = normalizeAuthor(author);
    if (!isValidPin(inputPin)) return false;
    const stored = state.authorPins?.[norm] || hashPin(norm, DEFAULT_PIN);
    return stored === hashPin(norm, inputPin);
  }

  // KST(로컬 타임존) 기준 오늘 날짜 (YYYY-MM-DD)
  function getTodayLocal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDateLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getMonthRange(monthOffset = 0) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const end = new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0);
    return { start: formatDateLocal(start), end: formatDateLocal(end) };
  }

  function getLastNDaysRange(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days + 1);
    return { start: formatDateLocal(start), end: formatDateLocal(end) };
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(num) {
    const n = Number(num || 0);
    return n.toLocaleString("ko-KR") + "원";
  }

  function formatNumber(num) {
    return Number(num || 0).toLocaleString("ko-KR");
  }

  // 금액 오입력 방지용 한글 단위 힌트 (예: 1,250,000 -> "125만원")
  function formatMoneyKoreanHint(num) {
    const n = Math.trunc(Number(num || 0));
    if (n === 0) return "0원";
    const neg = n < 0;
    let abs = Math.abs(n);

    const eok = Math.floor(abs / 100000000);
    abs %= 100000000;
    const man = Math.floor(abs / 10000);
    const rest = abs % 10000;

    const parts = [];
    if (eok > 0) parts.push(`${eok.toLocaleString("ko-KR")}억`);
    if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
    if (rest > 0) parts.push(`${rest.toLocaleString("ko-KR")}`);

    return `${neg ? "마이너스 " : ""}${parts.join(" ")}원`;
  }

  // 음수(-) 포함 금액 파싱
  function parseMoney(str) {
    const raw = String(str ?? "").trim();
    if (!raw) return 0;
    const isNeg = raw.startsWith("-");
    const digits = raw.replace(/[^0-9]/g, "");
    if (!digits) return 0;
    const val = parseInt(digits, 10);
    if (Number.isNaN(val)) return 0;
    return isNeg ? -val : val;
  }

  // 입력 중 음수 부호와 천 단위 콤마를 안전하게 포맷
  function formatMoneyInputElement(el) {
    const prevVal = el.value;
    const prevPos = el.selectionStart ?? prevVal.length;
    const fromEnd = prevVal.length - prevPos;

    const trimmed = prevVal.trim();
    const isNeg = trimmed.startsWith("-");
    const digits = trimmed.replace(/[^0-9]/g, "");

    let formatted = "";
    if (digits) {
      formatted = (isNeg ? "-" : "") + Number(digits).toLocaleString("ko-KR");
    } else if (isNeg) {
      formatted = "-";
    }

    el.value = formatted;
    const nextPos = Math.max(0, formatted.length - fromEnd);
    try {
      el.setSelectionRange(nextPos, nextPos);
    } catch {
      // 일부 input 타입은 setSelectionRange 미지원
    }
  }

  function deepClone(obj) {
    if (typeof structuredClone === "function") return structuredClone(obj);
    return JSON.parse(JSON.stringify(obj));
  }

  // CSV 안전 이스케이프 (수식 인젝션 방어 포함)
  function csvCell(val, isNumeric = false) {
    if (isNumeric) {
      return String(Number(val || 0));
    }
    let s = String(val ?? "");
    if (/^[=+\-@]/.test(s)) {
      s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ──────────────────────────────
  // 데이터 정규화 및 마이그레이션
  // ──────────────────────────────
  function createDefaultData() {
    const today = getTodayLocal();
    return {
      version: 3,
      sortMode: "ko-first",
      onlyUnpaid: false,
      activeAuthor: AUTHORS[0],
      authorPins: createDefaultPins(),
      theme: "light",
      updatedAt: new Date().toISOString(),
      stores: [
        {
          id: "st_1",
          name: "강남점",
          contact: "김담당 010-2345-6789",
          memo: "매주 화/금 출고",
          createdAt: Date.now() - 4000,
          records: [
            {
              id: "r_1",
              date: today,
              type: "normal",
              ship: 1200000,
              pay: 800000,
              method: "계좌이체",
              author: "신인수",
              memo: "1차 출고 / 계좌입금",
              createdAt: Date.now() - 3000
            }
          ]
        },
        {
          id: "st_2",
          name: "명동점",
          contact: "",
          memo: "월말 정산",
          createdAt: Date.now() - 3000,
          records: [
            {
              id: "r_2",
              date: today,
              type: "normal",
              ship: 950000,
              pay: 950000,
              method: "계좌이체",
              author: "김문철",
              memo: "전액 입금",
              createdAt: Date.now() - 2000
            }
          ]
        },
        {
          id: "st_3",
          name: "A-Boutique",
          contact: "",
          memo: "",
          createdAt: Date.now() - 2000,
          records: []
        },
        {
          id: "st_4",
          name: "B-Studio",
          contact: "",
          memo: "",
          createdAt: Date.now() - 1000,
          records: []
        }
      ]
    };
  }

  function sanitizeRecord(r, idx = 0) {
    const ship = Number(r?.ship || 0);
    const pay = Number(r?.pay || 0);
    return {
      id: typeof r?.id === "string" && r.id ? r.id : generateId("r"),
      linkedOrderId: typeof r?.linkedOrderId === "string" ? r.linkedOrderId : null,
      date: typeof r?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : getTodayLocal(),
      type: r?.type === "return" || ship < 0 ? "return" : "normal",
      ship: Number.isFinite(ship) ? ship : 0,
      pay: Number.isFinite(pay) ? pay : 0,
      method: typeof r?.method === "string" ? r.method : "",
      author: normalizeAuthor(r?.author),
      memo: typeof r?.memo === "string" ? r.memo : "",
      createdAt: Number.isFinite(Number(r?.createdAt)) ? Number(r.createdAt) : Date.now() + idx
    };
  }

  function sanitizeStore(s, idx = 0) {
    return {
      id: typeof s?.id === "string" && s.id ? s.id : generateId("st"),
      linkedOrderStoreId: typeof s?.linkedOrderStoreId === "string" ? s.linkedOrderStoreId : null,
      name: String(s?.name ?? "이름 없는 매장").trim() || "이름 없는 매장",
      contact: typeof s?.contact === "string" ? s.contact : "",
      memo: typeof s?.memo === "string" ? s.memo : "",
      createdBy: s?.createdBy ? normalizeAuthor(s.createdBy) : undefined,
      createdAt: Number.isFinite(Number(s?.createdAt)) ? Number(s.createdAt) : Date.now() + idx,
      records: Array.isArray(s?.records) ? s.records.map((r, rIdx) => sanitizeRecord(r, rIdx)) : []
    };
  }

  function sanitizeState(raw) {
    const validSort = ["ko-first", "en-first", "balance-desc", "recent"];
    return {
      version: 3,
      sortMode: validSort.includes(raw?.sortMode) ? raw.sortMode : "ko-first",
      onlyUnpaid: Boolean(raw?.onlyUnpaid),
      activeAuthor: normalizeAuthor(window.LumieBridge?.getActiveAuthor?.() || raw?.activeAuthor),
      authorPins: sanitizePins(raw?.authorPins),
      theme: raw?.theme === "dark" ? "dark" : "light",
      updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
      stores: Array.isArray(raw?.stores) ? raw.stores.map((s, i) => sanitizeStore(s, i)) : []
    };
  }

  function loadState() {
    try {
      const v2Raw = localStorage.getItem(STORAGE_KEY);
      if (v2Raw) {
        const parsed = JSON.parse(v2Raw);
        if (Array.isArray(parsed.stores)) return sanitizeState(parsed);
      }
      if (window.LumieBridge && typeof window.LumieBridge.ensureStoreLedgerState === "function") {
        return sanitizeState(window.LumieBridge.ensureStoreLedgerState());
      }
      const v1Raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (v1Raw) {
        const parsed = JSON.parse(v1Raw);
        if (Array.isArray(parsed.stores)) {
          const migrated = sanitizeState(parsed);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch {
      // 손상된 스토리지는 기본값으로 복구
    }
    return createDefaultData();
  }

  function loadCloudConfig() {
    try {
      const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
      if (!raw) return { url: "", anonKey: "", roomId: "shin-kim-ledger", autoSync: true };
      const parsed = JSON.parse(raw);
      return {
        url: String(parsed.url || "").trim().replace(/\/+$/, ""),
        anonKey: String(parsed.anonKey || "").trim(),
        roomId: String(parsed.roomId || "shin-kim-ledger").trim(),
        autoSync: parsed.autoSync !== false
      };
    } catch {
      return { url: "", anonKey: "", roomId: "shin-kim-ledger", autoSync: true };
    }
  }

  // ──────────────────────────────
  // 앱 상태
  // ──────────────────────────────
  let state = loadState();
  let cloudConfig = loadCloudConfig();
  let currentView = "overview";
  let activeTab = "list";
  let entryMode = "normal";
  let regionFilter = null; // null(전 매장) | 'hk'(홍콩) | 'tw'(대만)

  function getStoreRegion(name) {
    const cleaned = String(name || "").trim().replace(/^[\[\(\{【\s]+/, "");
    if (cleaned.startsWith("홍콩")) return "hk";
    if (cleaned.startsWith("대만")) return "tw";
    return null;
  }
  let pendingImportState = null;
  let lastSnapshotForUndo = null;
  let syncTimer = null;
  let autoPushTimer = null;
  let syncStatus = isCloudConfigured() ? "connected" : "local";

  // PIN 인증 상태 (통합 포털에서 관리)
  let pinModalRequired = false;
  let pinTargetAuthor = state.activeAuthor;

  // 확인 모달 Promise resolver
  let confirmResolver = null;

  // 필터 상태
  const filterState = {
    preset: "all",
    startDate: "",
    endDate: "",
    author: "all",
    keyword: ""
  };

  function isCloudConfigured() {
    return Boolean(cloudConfig.url && cloudConfig.anonKey && cloudConfig.roomId);
  }

  function saveState({ skipCloudPush = false } = {}) {
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // [자동연동 ③] 매장별 입금금액을 3번 동업자금 관리 유보금 입금 내역에 날짜별로 즉시 자동 반영
    try {
      if (window.LumieBridge) {
        window.LumieBridge.syncStorePaymentsToPartnership();
        window.LumieBridge.broadcast({ type: "lumie:store-ledger-updated", reason: "ledger-saved" });
      }
    } catch {}
    if (!skipCloudPush && isCloudConfigured() && cloudConfig.autoSync) {
      scheduleAutoPush();
    }
  }

  function saveCloudConfig() {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cloudConfig));
  }

  // ──────────────────────────────
  // 중요 작업 / 금액 재확인 모달 (Promise 기반)
  // ──────────────────────────────
  function askConfirm({
    title = "내용을 다시 한 번 확인해 주세요",
    message = "",
    rows = [],
    danger = false,
    confirmText = "확인하고 진행",
    cancelText = "취소 (다시 입력)"
  }) {
    return new Promise(resolve => {
      confirmResolver = resolve;

      document.getElementById("confirmModalTitle").textContent = title;
      document.getElementById("confirmModalMessage").textContent = message;

      const summaryBox = document.getElementById("confirmSummaryBox");
      summaryBox.className = `confirm-summary${danger ? " danger" : ""}`;
      if (rows.length > 0) {
        summaryBox.hidden = false;
        summaryBox.innerHTML = rows
          .map(row => {
            if (row.divider) return `<hr class="confirm-divider" />`;
            const valCls = [
              "confirm-val",
              row.large ? "confirm-val-lg" : "",
              row.valueClass || ""
            ]
              .filter(Boolean)
              .join(" ");
            return `
              <div class="confirm-row">
                <span class="confirm-key">${escapeHtml(row.label)}</span>
                <span class="${valCls}">
                  ${escapeHtml(row.value)}
                  ${row.sub ? `<span class="confirm-val-sub">${escapeHtml(row.sub)}</span>` : ""}
                </span>
              </div>
            `;
          })
          .join("");
      } else {
        summaryBox.hidden = true;
        summaryBox.innerHTML = "";
      }

      const okBtn = document.getElementById("confirmOkBtn");
      const cancelBtn = document.getElementById("confirmCancelBtn");
      okBtn.textContent = confirmText;
      cancelBtn.textContent = cancelText;
      okBtn.className = danger ? "btn btn-danger-solid" : "btn btn-primary";

      openModal("confirmModal");
      // 오작동 방지: Enter 실수로 바로 승인되지 않게 취소 버튼에 초기 포커스
      setTimeout(() => cancelBtn.focus(), 30);
    });
  }

  function resolveConfirm(result) {
    closeModal("confirmModal");
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(Boolean(result));
    }
  }

  // ──────────────────────────────
  // 작업자 4자리 비밀번호 인증 & 변경
  // ──────────────────────────────
  function updatePinDotsDisplay() {
    const input = document.getElementById("pinLoginInput");
    const len = input.value.length;
    document.querySelectorAll("#pinDots .pin-dot").forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < len);
    });
  }

  function updatePinAuthorButtons() {
    document.querySelectorAll("#pinAuthorGrid .pin-author-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.pinAuthor === pinTargetAuthor);
    });
  }

  function openPinLoginModal({ targetAuthor = state.activeAuthor, required = false } = {}) {
    pinModalRequired = required;
    pinTargetAuthor = normalizeAuthor(targetAuthor);

    document.getElementById("pinLoginTitle").textContent = required
      ? "작업자 선택 및 비밀번호 입력"
      : `${pinTargetAuthor} 작업자 전환`;
    document.getElementById("pinLoginDesc").textContent = required
      ? "작업을 시작하려면 본인 이름을 선택하고 4자리 비밀번호를 입력해 주세요."
      : `'${pinTargetAuthor}' 작업자로 전환하려면 4자리 비밀번호를 입력해 주세요.`;

    document.getElementById("pinLoginCloseBtn").hidden = required;
    document.getElementById("pinLoginCancelBtn").hidden = required;

    const input = document.getElementById("pinLoginInput");
    const errEl = document.getElementById("pinLoginError");
    input.value = "";
    errEl.hidden = true;
    errEl.textContent = "";

    updatePinAuthorButtons();
    updatePinDotsDisplay();
    openModal("pinLoginModal");
    setTimeout(() => input.focus(), 40);
  }

  function showPinError(errId, message, shakeDots = false) {
    const errEl = document.getElementById(errId);
    errEl.textContent = message;
    errEl.hidden = false;
    if (shakeDots) {
      const dots = document.getElementById("pinDots");
      dots.classList.remove("shake");
      void dots.offsetWidth;
      dots.classList.add("shake");
    }
  }

  function handlePinLoginSubmit(e) {
    e.preventDefault();
    const input = document.getElementById("pinLoginInput");
    const pin = input.value.trim();

    if (!isValidPin(pin)) {
      showPinError("pinLoginError", "비밀번호는 숫자 4자리로 입력해 주세요.", true);
      input.focus();
      return;
    }

    if (!verifyPin(pinTargetAuthor, pin)) {
      showPinError("pinLoginError", `'${pinTargetAuthor}' 작업자의 비밀번호가 일치하지 않습니다.`, true);
      input.value = "";
      updatePinDotsDisplay();
      input.focus();
      return;
    }

    state.activeAuthor = pinTargetAuthor;
    sessionStorage.setItem(SESSION_AUTH_KEY, pinTargetAuthor);
    saveState({ skipCloudPush: true });
    pinModalRequired = false;
    closeModal("pinLoginModal");
    renderAll();
    showToast(`'${pinTargetAuthor}' 작업자로 로그인되었습니다.`);
  }

  function lockCurrentSession() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    closeMobileSidebar();
    openPinLoginModal({ targetAuthor: state.activeAuthor, required: true });
    showToast("작업자 화면이 잠겼습니다.");
  }

  function openPinChangeModal() {
    document.getElementById("pinChangeAuthor").value = state.activeAuthor;
    document.getElementById("pinCurrentInput").value = "";
    document.getElementById("pinNewInput").value = "";
    document.getElementById("pinConfirmInput").value = "";
    const errEl = document.getElementById("pinChangeError");
    errEl.hidden = true;
    errEl.textContent = "";
    openModal("pinChangeModal");
    setTimeout(() => document.getElementById("pinCurrentInput").focus(), 40);
  }

  async function handlePinChangeSubmit(e) {
    e.preventDefault();
    const author = normalizeAuthor(document.getElementById("pinChangeAuthor").value);
    const currentPin = document.getElementById("pinCurrentInput").value.trim();
    const newPin = document.getElementById("pinNewInput").value.trim();
    const confirmPin = document.getElementById("pinConfirmInput").value.trim();
    const errEl = document.getElementById("pinChangeError");
    errEl.hidden = true;

    if (!isValidPin(currentPin)) {
      showPinError("pinChangeError", "현재 비밀번호를 숫자 4자리로 입력해 주세요.");
      return;
    }
    if (!verifyPin(author, currentPin)) {
      showPinError("pinChangeError", `'${author}' 작업자의 현재 비밀번호가 맞지 않습니다.`);
      return;
    }
    if (!isValidPin(newPin)) {
      showPinError("pinChangeError", "새 비밀번호는 숫자 4자리여야 합니다.");
      return;
    }
    if (newPin !== confirmPin) {
      showPinError("pinChangeError", "새 비밀번호와 확인 번호가 서로 다릅니다.");
      return;
    }
    if (currentPin === newPin) {
      showPinError("pinChangeError", "현재 비밀번호와 다른 4자리 숫자를 입력해 주세요.");
      return;
    }

    const ok = await askConfirm({
      title: "비밀번호 변경 확인",
      message: "변경 후에는 새 4자리 비밀번호로만 해당 작업자로 전환할 수 있습니다.",
      rows: [
        { label: "대상 작업자", value: author, large: true },
        { label: "변경 내용", value: "4자리 PIN 비밀번호 변경" }
      ],
      confirmText: "비밀번호 변경 확정"
    });
    if (!ok) return;

    state.authorPins[author] = hashPin(author, newPin);
    saveState();
    closeModal("pinChangeModal");
    showToast(`'${author}' 작업자의 비밀번호가 변경되었습니다.`);
  }

  // ──────────────────────────────
  // 정렬 및 회계 계산
  // ──────────────────────────────
  function getCharGroup(str, mode) {
    const first = (str || "").trim().charAt(0);
    const isKo = /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(first);
    const isEn = /[a-zA-Z]/.test(first);
    if (mode === "ko-first") {
      if (isKo) return 0;
      if (isEn) return 1;
      return 2;
    }
    if (isEn) return 0;
    if (isKo) return 1;
    return 2;
  }

  function compareRecordsChronologically(a, b) {
    const d = a.date.localeCompare(b.date);
    if (d !== 0) return d;
    const c = (a.createdAt || 0) - (b.createdAt || 0);
    if (c !== 0) return c;
    return String(a.id).localeCompare(String(b.id));
  }

  function computeStoreChronology(store) {
    const sorted = [...store.records].sort(compareRecordsChronologically);
    let running = 0;
    return sorted.map(r => {
      running += Number(r.ship || 0) - Number(r.pay || 0);
      return { ...r, runningBalance: running };
    });
  }

  function calcStoreTotals(store, recordsOverride = null) {
    const list = recordsOverride ?? store.records;
    let ship = 0;
    let pay = 0;
    let latestDate = "";
    for (const r of list) {
      ship += Number(r.ship || 0);
      pay += Number(r.pay || 0);
      if (r.date && r.date > latestDate) latestDate = r.date;
    }
    return { ship, pay, balance: ship - pay, count: list.length, latestDate };
  }

  function matchesFilter(record) {
    if (filterState.startDate && record.date < filterState.startDate) return false;
    if (filterState.endDate && record.date > filterState.endDate) return false;
    if (filterState.author !== "all" && record.author !== filterState.author) return false;
    if (filterState.keyword.trim()) {
      const q = filterState.keyword.trim().toLowerCase();
      const hay = `${record.memo || ""} ${record.method || ""} ${record.author || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function isAnyFilterActive() {
    return Boolean(
      filterState.startDate ||
      filterState.endDate ||
      filterState.author !== "all" ||
      filterState.keyword.trim()
    );
  }

  function getSortedStores(filterText = "", onlyUnpaid = false) {
    const q = filterText.trim().toLowerCase();
    return [...state.stores]
      .filter(s => {
        if (regionFilter && getStoreRegion(s.name) !== regionFilter) return false;
        if (onlyUnpaid && calcStoreTotals(s).balance <= 0) return false;
        if (!q) return true;
        const hay = `${s.name} ${s.memo || ""} ${s.contact || ""}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (state.sortMode === "balance-desc") {
          const diff = calcStoreTotals(b).balance - calcStoreTotals(a).balance;
          if (diff !== 0) return diff;
        } else if (state.sortMode === "recent") {
          const da = calcStoreTotals(a).latestDate || "";
          const db = calcStoreTotals(b).latestDate || "";
          if (da !== db) return db.localeCompare(da);
        }
        const mode = state.sortMode === "en-first" ? "en-first" : "ko-first";
        const ga = getCharGroup(a.name, mode);
        const gb = getCharGroup(b.name, mode);
        if (ga !== gb) return ga - gb;
        return a.name.localeCompare(b.name, "ko", { numeric: true, sensitivity: "base" });
      });
  }

  function computeMonthlySummary(records) {
    const map = new Map();
    const sorted = [...records].sort(compareRecordsChronologically);
    let running = 0;

    for (const r of sorted) {
      const ym = (r.date || "").slice(0, 7) || "미분류";
      running += Number(r.ship || 0) - Number(r.pay || 0);
      if (!map.has(ym)) {
        map.set(ym, { month: ym, ship: 0, pay: 0, net: 0, endBalance: 0, count: 0 });
      }
      const item = map.get(ym);
      item.ship += Number(r.ship || 0);
      item.pay += Number(r.pay || 0);
      item.net = item.ship - item.pay;
      item.endBalance = running;
      item.count += 1;
    }

    return [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
  }

  function getBalanceClass(bal) {
    if (bal > 0) return "num-bal-pos";
    if (bal < 0) return "num-bal-neg";
    return "num-bal-zero";
  }

  function getBalancePillClass(bal) {
    if (bal > 0) return "pos";
    if (bal < 0) return "neg";
    return "zero";
  }

  function getBalanceLabel(bal) {
    if (bal > 0) return "미수금";
    if (bal < 0) return "선수금(초과입금)";
    return "완납";
  }

  // ──────────────────────────────
  // 토스트 알림 (실행 취소 포함)
  // ──────────────────────────────
  function showToast(message, { undoable = false, duration = 3400 } = {}) {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast";

    const span = document.createElement("span");
    span.textContent = message;
    toast.appendChild(span);

    if (undoable && lastSnapshotForUndo) {
      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.className = "toast-undo";
      undoBtn.textContent = "실행 취소";
      undoBtn.addEventListener("click", () => {
        if (!lastSnapshotForUndo) return;
        state = lastSnapshotForUndo;
        lastSnapshotForUndo = null;
        saveState();
        renderAll();
        toast.remove();
        showToast("이전 상태로 복구되었습니다.");
      });
      toast.appendChild(undoBtn);
      duration = 6000;
    }

    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  // ──────────────────────────────
  // 테마 및 동기화 UI
  // ──────────────────────────────
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = document.getElementById("themeIcon");
    if (icon) icon.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function updateSyncBadge(status, customText = "") {
    syncStatus = status;
    const badge = document.getElementById("syncStatusBadge");
    const textEl = document.getElementById("syncStatusText");
    if (!badge || !textEl) return;

    badge.className = "sync-badge";
    if (status === "connected") {
      badge.classList.add("connected");
      textEl.textContent = customText || "클라우드 연동";
    } else if (status === "syncing") {
      badge.classList.add("syncing");
      textEl.textContent = customText || "동기화 중...";
    } else if (status === "error") {
      badge.classList.add("error");
      textEl.textContent = customText || "동기화 오류";
    } else {
      textEl.textContent = customText || "로컬 저장";
    }
  }

  // ──────────────────────────────
  // 모바일 사이드바 제어
  // ──────────────────────────────
  function openMobileSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebarOverlay").classList.add("open");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarOverlay").classList.remove("open");
  }

  // ──────────────────────────────
  // 렌더링: 사이드바
  // ──────────────────────────────
  function renderSidebar() {
    const searchInput = document.getElementById("storeSearch");
    const clearBtn = document.getElementById("clearSearchBtn");
    const unpaidCheckbox = document.getElementById("onlyUnpaidToggle");
    const sortSelect = document.getElementById("sortModeSelect");

    const searchVal = searchInput.value;
    clearBtn.hidden = !searchVal;
    unpaidCheckbox.checked = state.onlyUnpaid;
    sortSelect.value = state.sortMode;

    const unifiedNameEl = document.getElementById("unifiedAuthorName");
    if (unifiedNameEl) {
      unifiedNameEl.textContent = state.activeAuthor;
    }

    document.getElementById("homeBtn").classList.toggle("active", currentView === "overview");

    // 홍콩 / 대만 지역 필터 버튼 상태 및 자동 집계 카운트 갱신
    let hkCount = 0;
    let twCount = 0;
    for (const s of state.stores) {
      const r = getStoreRegion(s.name);
      if (r === "hk") hkCount += 1;
      else if (r === "tw") twCount += 1;
    }
    const hkBtn = document.getElementById("regionFilterHkBtn");
    const twBtn = document.getElementById("regionFilterTwBtn");
    const hkCountEl = document.getElementById("regionCountHk");
    const twCountEl = document.getElementById("regionCountTw");
    if (hkCountEl) hkCountEl.textContent = String(hkCount);
    if (twCountEl) twCountEl.textContent = String(twCount);
    if (hkBtn) {
      hkBtn.classList.toggle("active", regionFilter === "hk");
      hkBtn.setAttribute("aria-pressed", String(regionFilter === "hk"));
    }
    if (twBtn) {
      twBtn.classList.toggle("active", regionFilter === "tw");
      twBtn.setAttribute("aria-pressed", String(regionFilter === "tw"));
    }

    const sorted = getSortedStores(searchVal, state.onlyUnpaid);
    const unpaidCount = state.stores.filter(s => calcStoreTotals(s).balance > 0).length;
    document.getElementById("storeCountLabel").textContent = regionFilter
      ? `${regionFilter === "hk" ? "홍콩" : "대만"} ${sorted.length}개 / 전체 ${state.stores.length}개`
      : `전체 ${state.stores.length}개 · 미수 ${unpaidCount}개`;

    const listEl = document.getElementById("sidebarStoreList");
    if (sorted.length === 0) {
      const emptyMsg = searchVal
        ? "조건에 맞는 매장이 없습니다."
        : regionFilter === "hk"
        ? "홍콩 매장이 없습니다."
        : regionFilter === "tw"
        ? "대만 매장이 없습니다."
        : "조건에 맞는 매장이 없습니다.";
      listEl.innerHTML = `<div class="empty-state" style="padding:24px 10px;">${emptyMsg}</div>`;
      return;
    }

    listEl.innerHTML = sorted
      .map(store => {
        const { balance, count } = calcStoreTotals(store);
        const isActive = currentView === store.id;
        const pillCls = getBalancePillClass(balance);
        const balDisplay = balance === 0 ? "0" : formatNumber(balance);
        const region = getStoreRegion(store.name);
        const regionCls = region === "hk" ? "region-hk" : region === "tw" ? "region-tw" : "";
        const dotHtml = region ? `<span class="store-region-dot ${region}" aria-hidden="true"></span>` : "";
        return `
          <button
            type="button"
            class="store-item-btn ${regionCls} ${isActive ? "active" : ""}"
            data-action="select-store"
            data-store-id="${escapeHtml(store.id)}"
            role="listitem"
          >
            <span class="store-item-left">
              <span class="store-item-name-wrap">
                ${dotHtml}
                <span class="store-item-name">${escapeHtml(store.name)}</span>
              </span>
              <span class="store-item-sub">${escapeHtml(store.memo || `거래 ${count}건`)}</span>
            </span>
            <span class="store-item-bal ${pillCls}">${balDisplay}</span>
          </button>
        `;
      })
      .join("");
  }

  // ──────────────────────────────
  // 렌더링: 공통 필터 바 & 월별 차트
  // ──────────────────────────────
  function renderFilterBarHtml({ showKeyword = true } = {}) {
    const presets = [
      { id: "all", label: "전체 기간" },
      { id: "this-month", label: "이번 달" },
      { id: "last-month", label: "지난 달" },
      { id: "last-90", label: "최근 90일" }
    ];

    const authorOptions = AUTHORS.map(
      a => `<option value="${escapeHtml(a)}" ${filterState.author === a ? "selected" : ""}>${escapeHtml(a)}</option>`
    ).join("");

    return `
      <div class="filter-bar">
        <div class="filter-presets">
          ${presets
            .map(
              p => `
            <button
              type="button"
              class="preset-btn ${filterState.preset === p.id ? "active" : ""}"
              data-action="set-date-preset"
              data-preset="${p.id}"
            >${p.label}</button>`
            )
            .join("")}
        </div>

        <div class="filter-date-range">
          <input type="date" id="filterStartDate" value="${escapeHtml(filterState.startDate)}" aria-label="시작일" />
          <span style="color:var(--text-muted);">~</span>
          <input type="date" id="filterEndDate" value="${escapeHtml(filterState.endDate)}" aria-label="종료일" />
        </div>

        <select id="filterAuthorSelect" class="filter-select" aria-label="작성자 필터">
          <option value="all" ${filterState.author === "all" ? "selected" : ""}>전체 작업자</option>
          ${authorOptions}
        </select>

        ${
          showKeyword
            ? `<input type="text" id="filterKeywordInput" class="filter-input" placeholder="비고·결제수단 검색..." value="${escapeHtml(filterState.keyword)}" />`
            : ""
        }

        ${
          isAnyFilterActive()
            ? `<button type="button" class="btn btn-sm" data-action="reset-filters">초기화</button>`
            : ""
        }
      </div>
    `;
  }

  function renderMonthlySectionHtml(records, title) {
    const monthly = computeMonthlySummary(records);
    if (monthly.length === 0) {
      return `<div class="table-wrap"><div class="empty-state">정산할 거래 내역이 없습니다.</div></div>`;
    }

    const maxVal = Math.max(
      1,
      ...monthly.map(m => Math.max(Math.abs(m.ship), Math.abs(m.pay)))
    );

    const chartRows = monthly
      .slice(0, 12)
      .map(m => {
        const shipW = Math.min(100, Math.round((Math.max(0, m.ship) / maxVal) * 100));
        const payW = Math.min(100, Math.round((Math.max(0, m.pay) / maxVal) * 100));
        return `
          <div class="month-bar-row">
            <div class="month-bar-label">${escapeHtml(m.month)}</div>
            <div class="bar-tracks">
              <div class="bar-track" title="출고 ${formatMoney(m.ship)}">
                <div class="bar-fill-ship" style="width:${shipW}%"></div>
              </div>
              <div class="bar-track" title="입금 ${formatMoney(m.pay)}">
                <div class="bar-fill-pay" style="width:${payW}%"></div>
              </div>
            </div>
            <div class="month-bar-nums">
              출고 ${formatNumber(m.ship)} / 입금 ${formatNumber(m.pay)}
            </div>
          </div>
        `;
      })
      .join("");

    const totalShip = monthly.reduce((s, m) => s + m.ship, 0);
    const totalPay = monthly.reduce((s, m) => s + m.pay, 0);
    const totalNet = totalShip - totalPay;

    const tableRows = monthly
      .map(m => {
        const netCls = getBalanceClass(m.net);
        const balCls = getBalanceClass(m.endBalance);
        return `
          <tr>
            <td style="font-weight:700;">${escapeHtml(m.month)}</td>
            <td class="text-center">${m.count}건</td>
            <td class="text-right num-ship">${formatMoney(m.ship)}</td>
            <td class="text-right num-pay">${formatMoney(m.pay)}</td>
            <td class="text-right ${netCls}">${m.net > 0 ? "+" : ""}${formatMoney(m.net)}</td>
            <td class="text-right ${balCls}" style="font-weight:700;">${formatMoney(m.endBalance)}</td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="chart-card">
        <div class="chart-header">
          <div class="chart-title">${escapeHtml(title)} (최근 최대 12개월)</div>
          <div class="chart-legend">
            <span><span class="legend-dot" style="background:var(--accent);"></span>출고</span>
            <span><span class="legend-dot" style="background:var(--pay-color);"></span>입금</span>
          </div>
        </div>
        <div class="monthly-bars">${chartRows}</div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>월</th>
              <th class="text-center">거래 건수</th>
              <th class="text-right">월 출고 합계</th>
              <th class="text-right">월 입금 합계</th>
              <th class="text-right">월 순증감</th>
              <th class="text-right">월말 누적 잔액</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
          <tfoot>
            <tr>
              <td>합계</td>
              <td class="text-center">${records.length}건</td>
              <td class="text-right num-ship">${formatMoney(totalShip)}</td>
              <td class="text-right num-pay">${formatMoney(totalPay)}</td>
              <td class="text-right ${getBalanceClass(totalNet)}">${totalNet > 0 ? "+" : ""}${formatMoney(totalNet)}</td>
              <td class="text-right ${getBalanceClass(totalNet)}">${formatMoney(totalNet)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  // ──────────────────────────────
  // 렌더링: 전체 현황 대시보드
  // ──────────────────────────────
  function renderOverview() {
    document.getElementById("mobileTopTitle").textContent = "전체 매장 현황";

    const sortedStores = getSortedStores("", state.onlyUnpaid);
    const filteredActive = isAnyFilterActive();

    let grandShip = 0;
    let grandPay = 0;
    let unpaidStoresCount = 0;
    const allRecords = [];
    for (const store of state.stores) {
      const t = calcStoreTotals(store);
      grandShip += t.ship;
      grandPay += t.pay;
      if (t.balance > 0) unpaidStoresCount += 1;
      allRecords.push(...store.records);
    }
    const grandBalance = grandShip - grandPay;
    const collectionRate = grandShip > 0 ? Math.round((grandPay / grandShip) * 1000) / 10 : 0;

    let visibleShip = 0;
    let visiblePay = 0;
    const filteredRecordsVisible = [];

    const storeRowsData = sortedStores.map(store => {
      const total = calcStoreTotals(store);
      const filteredRecs = store.records.filter(matchesFilter);
      const period = calcStoreTotals(store, filteredRecs);

      visibleShip += total.ship;
      visiblePay += total.pay;
      filteredRecordsVisible.push(...filteredRecs);

      return { store, total, period };
    });

    const visibleBalance = visibleShip - visiblePay;
    const periodShip = filteredRecordsVisible.reduce((s, r) => s + Number(r.ship || 0), 0);
    const periodPay = filteredRecordsVisible.reduce((s, r) => s + Number(r.pay || 0), 0);
    const periodNet = periodShip - periodPay;

    const rowsHtml = storeRowsData
      .map(({ store, total, period }) => {
        const displayShip = filteredActive ? period.ship : total.ship;
        const displayPay = filteredActive ? period.pay : total.pay;
        const balCls = getBalanceClass(total.balance);
        const region = getStoreRegion(store.name);
        const nameRegionCls = region === "hk" ? "store-name-hk" : region === "tw" ? "store-name-tw" : "";
        const dotHtml = region ? `<span class="store-region-dot ${region}" aria-hidden="true"></span>` : "";
        return `
          <tr class="clickable" data-action="select-store" data-store-id="${escapeHtml(store.id)}">
            <td>
              <div class="${nameRegionCls}" style="font-weight:700;display:inline-flex;align-items:center;gap:6px;">${dotHtml}<span>${escapeHtml(store.name)}</span></div>
              ${store.contact ? `<div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(store.contact)}</div>` : ""}
            </td>
            <td style="color:var(--text-muted);">${escapeHtml(store.memo || "-")}</td>
            <td class="text-center" style="color:var(--text-muted);font-size:12px;">${escapeHtml(total.latestDate || "-")}</td>
            <td class="text-right num-ship">${formatMoney(displayShip)}</td>
            <td class="text-right num-pay">${formatMoney(displayPay)}</td>
            <td class="text-right ${balCls}" style="font-weight:700;">${formatMoney(total.balance)}</td>
          </tr>
        `;
      })
      .join("");

    const tabContent =
      activeTab === "monthly"
        ? renderMonthlySectionHtml(allRecords, "전체 매장 월별 출고 · 입금 추이")
        : `
          ${renderFilterBarHtml({ showKeyword: false })}
          ${
            filteredActive || state.onlyUnpaid || regionFilter
              ? `
                <div class="period-banner">
                  <strong>
                    ${regionFilter ? `${regionFilter === "hk" ? "홍콩" : "대만"} 매장만 표시 중 · ` : ""}
                    ${state.onlyUnpaid ? "미수금 보유 매장만 표시 중 · " : ""}
                    ${filteredActive ? `선택 기간 거래 ${filteredRecordsVisible.length}건` : `표시 매장 ${storeRowsData.length}개`}
                  </strong>
                  <div class="period-metrics">
                    <span>${filteredActive ? "기간 출고" : "표시 출고"}: <strong class="num-ship">${formatMoney(filteredActive ? periodShip : visibleShip)}</strong></span>
                    <span>${filteredActive ? "기간 입금" : "표시 입금"}: <strong class="num-pay">${formatMoney(filteredActive ? periodPay : visiblePay)}</strong></span>
                    <span>${filteredActive ? "기간 순증감" : "표시 잔액"}: <strong class="${getBalanceClass(filteredActive ? periodNet : visibleBalance)}">${filteredActive && periodNet > 0 ? "+" : ""}${formatMoney(filteredActive ? periodNet : visibleBalance)}</strong></span>
                  </div>
                </div>
              `
              : ""
          }
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>매장명</th>
                  <th>메모</th>
                  <th class="text-center">최근 거래일</th>
                  <th class="text-right">${filteredActive ? "기간 출고" : "총 출고 금액"}</th>
                  <th class="text-right">${filteredActive ? "기간 입금" : "총 입금 금액"}</th>
                  <th class="text-right">현재 잔액 (미수금)</th>
                </tr>
              </thead>
              <tbody>
                ${
                  rowsHtml ||
                  `<tr><td colspan="6" class="empty-state">표시할 매장이 없습니다. 우측 상단에서 새 매장을 추가해 주세요.</td></tr>`
                }
              </tbody>
              ${
                storeRowsData.length > 0
                  ? `
                    <tfoot>
                      <tr>
                        <td colspan="3">합계 (${storeRowsData.length}개 매장)</td>
                        <td class="text-right num-ship">${formatMoney(filteredActive ? periodShip : visibleShip)}</td>
                        <td class="text-right num-pay">${formatMoney(filteredActive ? periodPay : visiblePay)}</td>
                        <td class="text-right ${getBalanceClass(visibleBalance)}">${formatMoney(visibleBalance)}</td>
                      </tr>
                    </tfoot>
                  `
                  : ""
              }
            </table>
          </div>
        `;

    document.getElementById("mainContent").innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title-row">
            <h1 class="page-title">전체 매장 현황</h1>
            <span class="meta-chip">현재 작업자: ${escapeHtml(state.activeAuthor)}</span>
          </div>
          <div class="page-subtitle">매장을 클릭하면 해당 매장의 출고·입금 대시보드로 이동합니다.</div>
        </div>
        <div class="header-actions">
          <button type="button" class="btn" data-action="export-overview-csv">엑셀(CSV)</button>
          <button type="button" class="btn" data-action="print-page">인쇄 / PDF</button>
          <button type="button" class="btn btn-primary" data-action="open-store-modal">+ 새 매장 추가</button>
        </div>
      </div>

      <div class="summary-grid summary-grid-4">
        <div class="card">
          <div class="card-label">전체 총 출고 금액</div>
          <div class="card-value num-ship">${formatMoney(grandShip)}</div>
          <div class="card-sub">총 ${allRecords.length}건 거래</div>
        </div>
        <div class="card">
          <div class="card-label">전체 총 입금 금액</div>
          <div class="card-value num-pay">${formatMoney(grandPay)}</div>
          <div class="card-sub">수금률 ${collectionRate}%</div>
        </div>
        <div class="card">
          <div class="card-label">전체 미수금 (잔액)</div>
          <div class="card-value ${getBalanceClass(grandBalance)}">${formatMoney(grandBalance)}</div>
          <div class="card-sub">${getBalanceLabel(grandBalance)}</div>
        </div>
        <div class="card">
          <div class="card-label">미수금 보유 매장</div>
          <div class="card-value">${unpaidStoresCount} <span style="font-size:14px;font-weight:500;color:var(--text-muted);">/ ${state.stores.length}개</span></div>
          <div class="card-sub">완납 ${state.stores.length - unpaidStoresCount}개 매장</div>
        </div>
      </div>

      <div class="tabs-bar">
        <div class="tabs">
          <button type="button" class="tab-btn ${activeTab !== "monthly" ? "active" : ""}" data-action="set-tab" data-tab="list">매장별 현황</button>
          <button type="button" class="tab-btn ${activeTab === "monthly" ? "active" : ""}" data-action="set-tab" data-tab="monthly">월별 전체 정산</button>
        </div>
      </div>

      ${tabContent}
    `;
  }

  // ──────────────────────────────
  // 렌더링: 개별 매장 대시보드
  // ──────────────────────────────
  function renderStoreDashboard(storeId) {
    const store = state.stores.find(s => s.id === storeId);
    if (!store) {
      currentView = "overview";
      activeTab = "list";
      renderOverview();
      return;
    }

    document.getElementById("mobileTopTitle").textContent = store.name;

    const totals = calcStoreTotals(store);
    const today = getTodayLocal();
    const withBalance = computeStoreChronology(store);
    const filteredActive = isAnyFilterActive();
    const filteredList = withBalance.filter(matchesFilter);
    const displayRows = [...filteredList].reverse();

    const periodTotals = calcStoreTotals(store, filteredList);

    const rowsHtml = displayRows
      .map(r => {
        const balCls = getBalanceClass(r.runningBalance);
        const isReturn = r.type === "return" || r.ship < 0;
        return `
          <tr>
            <td style="white-space:nowrap;">${escapeHtml(r.date)}</td>
            <td>
              ${r.method ? `<span class="badge ${isReturn ? "badge-return" : ""}">${escapeHtml(r.method)}</span>` : `<span style="color:var(--text-muted);">-</span>`}
            </td>
            <td class="text-right ${r.ship < 0 ? "num-bal-pos" : "num-ship"}">${r.ship !== 0 ? formatMoney(r.ship) : "-"}</td>
            <td class="text-right num-pay">${r.pay !== 0 ? formatMoney(r.pay) : "-"}</td>
            <td class="text-right ${balCls}" style="font-weight:700;">${formatMoney(r.runningBalance)}</td>
            <td style="color:var(--text-secondary);">${escapeHtml(r.memo || "-")}</td>
            <td class="text-center"><span class="badge badge-author">${escapeHtml(r.author || AUTHORS[0])}</span></td>
            <td class="text-center no-print">
              <div class="row-actions">
                <button type="button" class="btn btn-xs" data-action="edit-record" data-store-id="${escapeHtml(store.id)}" data-record-id="${escapeHtml(r.id)}">수정</button>
                <button type="button" class="btn btn-xs btn-danger" data-action="delete-record" data-store-id="${escapeHtml(store.id)}" data-record-id="${escapeHtml(r.id)}">삭제</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    const isReturnMode = entryMode === "return";

    const tabContent =
      activeTab === "monthly"
        ? renderMonthlySectionHtml(store.records, `${store.name} 월별 출고 · 입금 정산`)
        : `
          <div class="entry-box">
            <div class="entry-header">
              <div class="entry-title">
                ${isReturnMode ? "반품 / 출고 차감 등록" : "출고 / 입금 등록"}
                <span class="badge badge-author" style="margin-left:6px;">작성자: ${escapeHtml(state.activeAuthor)}</span>
              </div>
              <div class="entry-mode-tabs">
                <button type="button" class="mode-btn ${!isReturnMode ? "active" : ""}" data-action="set-entry-mode" data-mode="normal">일반 출고·입금</button>
                <button type="button" class="mode-btn ${isReturnMode ? "active return-mode" : ""}" data-action="set-entry-mode" data-mode="return">반품·차감(-)</button>
              </div>
            </div>

            <form id="addRecordForm" class="entry-form" data-store-id="${escapeHtml(store.id)}">
              <div class="field">
                <label for="recDate">날짜</label>
                <input type="date" id="recDate" value="${today}" required />
              </div>
              <div class="field">
                <label for="recShip">${isReturnMode ? "반품 차감액 (원)" : "출고 금액 (원)"}</label>
                <input
                  type="text"
                  inputmode="text"
                  id="recShip"
                  class="money-input"
                  placeholder="${isReturnMode ? "양수 입력 시 자동 차감" : "0 (음수 가능)"}"
                />
              </div>
              <div class="field">
                <label for="recPay">입금 금액 (원)</label>
                <input type="text" inputmode="text" id="recPay" class="money-input" placeholder="0" />
              </div>
              <div class="field">
                <label for="recMethod">구분/수단</label>
                <select id="recMethod">
                  <option value="">선택</option>
                  <option value="발주연동">발주연동</option>
                  <option value="계좌이체">계좌이체</option>
                  <option value="현금">현금</option>
                  <option value="카드">카드</option>
                  <option value="반품차감" ${isReturnMode ? "selected" : ""}>반품차감</option>
                  <option value="잔액조정">잔액조정</option>
                  <option value="기타">기타</option>
                </select>
              </div>
              <div class="field">
                <label for="recMemo">비고</label>
                <input type="text" id="recMemo" placeholder="${isReturnMode ? "예: 불량 반품, 단가 조정" : "예: 1차 출고, 계좌입금"}" />
              </div>
              <button type="submit" class="btn btn-primary" style="height:36px;">등록</button>
            </form>

            <div class="quick-chips">
              <span class="quick-label">출고 빠른 입력:</span>
              <button type="button" class="btn btn-xs btn-soft" data-action="quick-ship" data-amount="100000">+10만</button>
              <button type="button" class="btn btn-xs btn-soft" data-action="quick-ship" data-amount="500000">+50만</button>
              <button type="button" class="btn btn-xs btn-soft" data-action="quick-ship" data-amount="1000000">+100만</button>
              ${
                totals.balance > 0
                  ? `<button type="button" class="btn btn-xs" style="margin-left:auto;color:var(--pay-color);border-color:var(--pay-color);" data-action="fill-full-pay" data-amount="${totals.balance}">미수금 전액 입금 채우기 (${formatMoney(totals.balance)})</button>`
                  : ""
              }
            </div>
          </div>

          ${renderFilterBarHtml({ showKeyword: true })}

          ${
            filteredActive
              ? `
                <div class="period-banner">
                  <strong>필터된 거래 ${filteredList.length}건 (전체 ${store.records.length}건 중)</strong>
                  <div class="period-metrics">
                    <span>기간 출고: <strong class="num-ship">${formatMoney(periodTotals.ship)}</strong></span>
                    <span>기간 입금: <strong class="num-pay">${formatMoney(periodTotals.pay)}</strong></span>
                    <span>기간 순증감: <strong class="${getBalanceClass(periodTotals.balance)}">${periodTotals.balance > 0 ? "+" : ""}${formatMoney(periodTotals.balance)}</strong></span>
                  </div>
                </div>
              `
              : ""
          }

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:110px;">날짜</th>
                  <th style="width:92px;">구분</th>
                  <th class="text-right">출고 금액</th>
                  <th class="text-right">입금 금액</th>
                  <th class="text-right">누적 잔액</th>
                  <th>비고</th>
                  <th class="text-center" style="width:76px;">작성자</th>
                  <th class="text-center no-print" style="width:104px;">관리</th>
                </tr>
              </thead>
              <tbody>
                ${
                  rowsHtml ||
                  `<tr><td colspan="8" class="empty-state">${filteredActive ? "조건에 맞는 거래 내역이 없습니다." : "등록된 출고·입금 내역이 없습니다."}</td></tr>`
                }
              </tbody>
              ${
                filteredList.length > 0
                  ? `
                    <tfoot>
                      <tr>
                        <td colspan="2">${filteredActive ? "선택 기간 소계" : "전체 합계"} (${filteredList.length}건)</td>
                        <td class="text-right num-ship">${formatMoney(periodTotals.ship)}</td>
                        <td class="text-right num-pay">${formatMoney(periodTotals.pay)}</td>
                        <td class="text-right ${getBalanceClass(totals.balance)}">${formatMoney(totals.balance)}</td>
                        <td colspan="3" style="font-weight:500;color:var(--text-muted);font-size:12px;">※ 누적 잔액은 전체 거래 기준입니다.</td>
                      </tr>
                    </tfoot>
                  `
                  : ""
              }
            </table>
          </div>
        `;

    document.getElementById("mainContent").innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title-row">
            <h1 class="page-title">${escapeHtml(store.name)}</h1>
            ${store.contact ? `<span class="meta-chip">${escapeHtml(store.contact)}</span>` : ""}
          </div>
          <div class="page-subtitle">${escapeHtml(store.memo || "출고 및 입금 내역 관리")}</div>
        </div>
        <div class="header-actions">
          <button type="button" class="btn" data-action="view-overview">← 전체 현황</button>
          <button type="button" class="btn" data-action="edit-store" data-store-id="${escapeHtml(store.id)}">매장 수정</button>
          <button type="button" class="btn" data-action="export-store-csv" data-store-id="${escapeHtml(store.id)}">엑셀(CSV)</button>
          <button type="button" class="btn" data-action="print-page">인쇄 / PDF</button>
          <button type="button" class="btn btn-danger" data-action="delete-store" data-store-id="${escapeHtml(store.id)}">매장 삭제</button>
        </div>
      </div>

      <div class="summary-grid">
        <div class="card">
          <div class="card-label">누적 출고 금액</div>
          <div class="card-value num-ship">${formatMoney(totals.ship)}</div>
          <div class="card-sub">전체 ${store.records.length}건</div>
        </div>
        <div class="card">
          <div class="card-label">누적 입금 금액</div>
          <div class="card-value num-pay">${formatMoney(totals.pay)}</div>
          <div class="card-sub">수금률 ${totals.ship > 0 ? Math.round((totals.pay / totals.ship) * 1000) / 10 : 0}%</div>
        </div>
        <div class="card">
          <div class="card-label">현재 잔액 (${getBalanceLabel(totals.balance)})</div>
          <div class="card-value ${getBalanceClass(totals.balance)}">${formatMoney(totals.balance)}</div>
          <div class="card-sub">최근 거래: ${escapeHtml(totals.latestDate || "없음")}</div>
        </div>
      </div>

      <div class="tabs-bar">
        <div class="tabs">
          <button type="button" class="tab-btn ${activeTab !== "monthly" ? "active" : ""}" data-action="set-tab" data-tab="records">거래 내역</button>
          <button type="button" class="tab-btn ${activeTab === "monthly" ? "active" : ""}" data-action="set-tab" data-tab="monthly">월별 정산</button>
        </div>
      </div>

      ${tabContent}
    `;
  }

  function renderAll() {
    applyTheme();
    renderSidebar();
    if (currentView === "overview") {
      renderOverview();
    } else {
      renderStoreDashboard(currentView);
    }
  }

  // ──────────────────────────────
  // 모달 열기 / 닫기
  // ──────────────────────────────
  function openModal(id) {
    document.getElementById(id)?.classList.add("open");
  }

  function closeModal(id) {
    if (id === "pinLoginModal" && pinModalRequired) return;
    document.getElementById(id)?.classList.remove("open");
  }

  function closeAllModals() {
    if (confirmResolver) {
      resolveConfirm(false);
      return;
    }
    document.querySelectorAll(".modal-backdrop.open").forEach(m => {
      if (m.id === "pinLoginModal" && pinModalRequired) return;
      m.classList.remove("open");
    });
  }

  // ──────────────────────────────
  // 매장 CRUD (중요 작업 재확인 포함)
  // ──────────────────────────────
  function openStoreModal(storeId = null) {
    const titleEl = document.getElementById("storeModalTitle");
    const submitBtn = document.getElementById("storeFormSubmitBtn");
    const idInput = document.getElementById("editStoreId");
    const nameInput = document.getElementById("storeNameInput");
    const contactInput = document.getElementById("storeContactInput");
    const memoInput = document.getElementById("storeMemoInput");

    if (storeId) {
      const store = state.stores.find(s => s.id === storeId);
      if (!store) return;
      titleEl.textContent = "매장 정보 수정";
      submitBtn.textContent = "저장";
      idInput.value = store.id;
      nameInput.value = store.name;
      contactInput.value = store.contact || "";
      memoInput.value = store.memo || "";
    } else {
      titleEl.textContent = "새 매장 추가";
      submitBtn.textContent = "추가";
      idInput.value = "";
      nameInput.value = "";
      contactInput.value = "";
      memoInput.value = "";
    }

    openModal("storeModal");
    setTimeout(() => nameInput.focus(), 40);
  }

  async function handleStoreFormSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById("editStoreId").value;
    const name = document.getElementById("storeNameInput").value.trim();
    const contact = document.getElementById("storeContactInput").value.trim();
    const memo = document.getElementById("storeMemoInput").value.trim();

    if (!name) {
      showToast("매장명을 입력해 주세요.");
      return;
    }

    const duplicate = state.stores.find(
      s => s.name.toLowerCase() === name.toLowerCase() && s.id !== editId
    );

    if (editId) {
      const store = state.stores.find(s => s.id === editId);
      if (!store) return;

      const ok = await askConfirm({
        title: "매장 정보 수정 확인",
        message: duplicate
          ? `주의: '${name}' 이름의 매장이 이미 존재합니다. 그래도 수정할까요?`
          : "아래 내용으로 매장 정보를 수정할까요?",
        danger: Boolean(duplicate),
        rows: [
          { label: "기존 매장명", value: store.name },
          { label: "변경 매장명", value: name, large: true },
          { label: "담당자/연락처", value: contact || "-" },
          { label: "메모", value: memo || "-" },
          { label: "작업자", value: state.activeAuthor }
        ],
        confirmText: "수정 확정"
      });
      if (!ok) return;

      store.name = name;
      store.contact = contact;
      store.memo = memo;
      saveState();
      window.LumieBridge?.logActivity("store-ledger", "매장 정보 수정", `'${name}' 정보 수정`, null, state.activeAuthor);
      closeModal("storeModal");
      renderAll();
      showToast(`'${name}' 매장 정보가 수정되었습니다.`);
    } else {
      const ok = await askConfirm({
        title: "새 매장 등록 확인",
        message: duplicate
          ? `주의: '${name}' 이름의 매장이 이미 존재합니다. 그래도 새로 추가할까요?`
          : "아래 정보로 새 매장을 등록할까요?",
        danger: Boolean(duplicate),
        rows: [
          { label: "매장명", value: name, large: true },
          { label: "담당자/연락처", value: contact || "-" },
          { label: "메모", value: memo || "-" },
          { label: "작업자", value: state.activeAuthor }
        ],
        confirmText: "매장 등록 확정"
      });
      if (!ok) return;

      const newStore = {
        id: generateId("st"),
        name,
        contact,
        memo,
        createdBy: state.activeAuthor,
        createdAt: Date.now(),
        records: []
      };
      state.stores.push(newStore);
      saveState();
      window.LumieBridge?.logActivity("store-ledger", "매장 추가", `'${name}' 신규 매장 등록`, null, state.activeAuthor);
      closeModal("storeModal");
      currentView = newStore.id;
      activeTab = "records";
      closeMobileSidebar();
      renderAll();
      showToast(`'${name}' 매장이 추가되었습니다.`);
    }
  }

  async function deleteStore(storeId) {
    const store = state.stores.find(s => s.id === storeId);
    if (!store) return;
    const totals = calcStoreTotals(store);

    const ok = await askConfirm({
      title: "매장 삭제 최종 확인",
      message: "매장을 삭제하면 해당 매장의 모든 출고·입금 내역이 함께 삭제됩니다. 정말 삭제할까요?",
      danger: true,
      rows: [
        { label: "삭제 대상 매장", value: store.name, large: true, valueClass: "num-bal-pos" },
        { label: "포함된 거래 내역", value: `${store.records.length}건` },
        {
          label: "현재 잔액",
          value: formatMoney(totals.balance),
          sub: formatMoneyKoreanHint(totals.balance),
          valueClass: getBalanceClass(totals.balance)
        },
        { label: "작업자", value: state.activeAuthor }
      ],
      confirmText: "매장 영구 삭제"
    });
    if (!ok) return;

    lastSnapshotForUndo = deepClone(state);
    state.stores = state.stores.filter(s => s.id !== storeId);
    saveState();
    window.LumieBridge?.logActivity("store-ledger", "매장 삭제", `'${store.name}' 매장 삭제 (내역 ${store.records.length}건)`, null, state.activeAuthor);
    currentView = "overview";
    activeTab = "list";
    renderAll();
    showToast(`'${store.name}' 매장이 삭제되었습니다.`, { undoable: true });
  }

  // ──────────────────────────────
  // 거래 내역 CRUD (숫자/금액 재확인 포함)
  // ──────────────────────────────
  async function handleAddRecordSubmit(form) {
    const storeId = form.dataset.storeId;
    const store = state.stores.find(s => s.id === storeId);
    if (!store) return;

    if (window.LumieBridge) {
      state.activeAuthor = normalizeAuthor(window.LumieBridge.getActiveAuthor());
    }

    const date = document.getElementById("recDate").value;
    let ship = parseMoney(document.getElementById("recShip").value);
    const pay = parseMoney(document.getElementById("recPay").value);
    let method = document.getElementById("recMethod").value;
    const memo = document.getElementById("recMemo").value.trim();

    if (!date) {
      showToast("날짜를 선택해 주세요.");
      return;
    }

    if (entryMode === "return" && ship > 0) {
      ship = -ship;
      if (!method) method = "반품차감";
    }

    if (ship === 0 && pay === 0) {
      showToast("출고 금액 또는 입금 금액 중 하나 이상을 입력해 주세요.");
      return;
    }

    const prevTotals = calcStoreTotals(store);
    const expectedBalance = prevTotals.balance + ship - pay;
    const isReturn = entryMode === "return" || ship < 0;

    const rows = [
      { label: "매장 / 날짜", value: `${store.name} · ${date}` },
      { label: "작성자 / 구분", value: `${state.activeAuthor}${method ? ` · ${method}` : ""}` },
      { divider: true }
    ];

    if (ship !== 0) {
      rows.push({
        label: isReturn ? "반품·차감 금액" : "출고 금액",
        value: formatMoney(ship),
        sub: formatMoneyKoreanHint(ship),
        large: true,
        valueClass: ship < 0 ? "num-bal-pos" : "num-ship"
      });
    }
    if (pay !== 0) {
      rows.push({
        label: "입금 금액 (4번 유보금 자동반영)",
        value: formatMoney(pay),
        sub: formatMoneyKoreanHint(pay),
        large: true,
        valueClass: "num-pay"
      });
    }

    rows.push(
      { divider: true },
      {
        label: "등록 후 예상 잔액",
        value: formatMoney(expectedBalance),
        sub: formatMoneyKoreanHint(expectedBalance),
        valueClass: getBalanceClass(expectedBalance)
      },
      { label: "비고", value: memo || "-" }
    );

    const ok = await askConfirm({
      title: isReturn ? "반품·차감 금액을 다시 확인해 주세요" : "출고·입금 금액을 다시 확인해 주세요",
      message: pay !== 0
        ? "입금 금액은 4번 자금관리의 유보금 입금 내역에도 날짜별로 자동 반영됩니다."
        : "입력하신 금액(자릿수)과 날짜가 정확한지 확인 후 등록해 주세요.",
      rows,
      confirmText: "금액 확인 · 등록"
    });
    if (!ok) return;

    store.records.push({
      id: generateId("r"),
      date,
      type: isReturn ? "return" : "normal",
      ship,
      pay,
      method,
      author: state.activeAuthor,
      memo,
      createdAt: Date.now()
    });

    saveState();
    const detailParts = [];
    if (ship !== 0) detailParts.push(`출고 ${formatMoney(ship)}`);
    if (pay !== 0) detailParts.push(`입금 ${formatMoney(pay)} (4번 유보금 자동반영)`);
    window.LumieBridge?.logActivity(
      "store-ledger",
      pay !== 0 ? "매장 입금 등록" : "매장 출고 등록",
      `${store.name} (${date}) · ${detailParts.join(" / ")}${memo ? " · " + memo : ""}`,
      pay !== 0 ? pay : ship,
      state.activeAuthor
    );
    entryMode = "normal";
    renderAll();
    showToast(
      pay !== 0
        ? `거래 등록 완료 · 4번 자금관리 유보금 입금 내역(${date})에 자동 반영되었습니다!`
        : "거래 내역이 등록되었습니다."
    );
  }

  function openEditRecordModal(storeId, recordId) {
    const store = state.stores.find(s => s.id === storeId);
    const rec = store?.records.find(r => r.id === recordId);
    if (!rec) return;

    document.getElementById("editRecStoreId").value = storeId;
    document.getElementById("editRecId").value = recordId;
    document.getElementById("editRecDate").value = rec.date;
    document.getElementById("editRecAuthor").value = normalizeAuthor(rec.author);
    document.getElementById("editRecShip").value = rec.ship !== 0 ? formatNumber(rec.ship) : "";
    document.getElementById("editRecPay").value = rec.pay !== 0 ? formatNumber(rec.pay) : "";
    document.getElementById("editRecMethod").value = rec.method || "";
    document.getElementById("editRecMemo").value = rec.memo || "";

    openModal("recordModal");
  }

  async function handleEditRecordSubmit(e) {
    e.preventDefault();
    const storeId = document.getElementById("editRecStoreId").value;
    const recordId = document.getElementById("editRecId").value;
    const store = state.stores.find(s => s.id === storeId);
    const rec = store?.records.find(r => r.id === recordId);
    if (!rec) return;

    const date = document.getElementById("editRecDate").value;
    const author = normalizeAuthor(document.getElementById("editRecAuthor").value);
    const ship = parseMoney(document.getElementById("editRecShip").value);
    const pay = parseMoney(document.getElementById("editRecPay").value);
    const method = document.getElementById("editRecMethod").value;
    const memo = document.getElementById("editRecMemo").value.trim();

    if (ship === 0 && pay === 0) {
      showToast("출고 금액 또는 입금 금액 중 하나 이상이 필요합니다.");
      return;
    }

    const ok = await askConfirm({
      title: "거래 내역 수정 확인",
      message: "변경 전/후 금액과 내용을 다시 한 번 확인해 주세요.",
      rows: [
        { label: "매장 / 날짜", value: `${store.name} · ${rec.date} → ${date}` },
        { label: "작성자 / 수정자", value: `${author} (수정: ${state.activeAuthor})` },
        { divider: true },
        {
          label: "출고 금액",
          value: `${formatMoney(rec.ship)} → ${formatMoney(ship)}`,
          sub: `변경 후: ${formatMoneyKoreanHint(ship)}`,
          large: true,
          valueClass: ship < 0 ? "num-bal-pos" : "num-ship"
        },
        {
          label: "입금 금액",
          value: `${formatMoney(rec.pay)} → ${formatMoney(pay)}`,
          sub: `변경 후: ${formatMoneyKoreanHint(pay)}`,
          large: true,
          valueClass: "num-pay"
        },
        { label: "비고", value: memo || "-" }
      ],
      confirmText: "수정 내용 저장"
    });
    if (!ok) return;

    rec.date = date;
    rec.author = state.activeAuthor;
    rec.ship = ship;
    rec.pay = pay;
    rec.type = ship < 0 || method === "반품차감" ? "return" : "normal";
    rec.method = method;
    rec.memo = memo;

    saveState();
    window.LumieBridge?.logActivity(
      "store-ledger",
      "거래 내역 수정",
      `${store.name} (${date}) 출고 ${formatMoney(ship)} / 입금 ${formatMoney(pay)}`,
      pay || ship,
      state.activeAuthor
    );
    closeModal("recordModal");
    renderAll();
    showToast("거래 내역이 수정되었습니다.");
  }

  async function deleteRecord(storeId, recordId) {
    const store = state.stores.find(s => s.id === storeId);
    const rec = store?.records.find(r => r.id === recordId);
    if (!store || !rec) return;

    const ok = await askConfirm({
      title: "거래 내역 삭제 확인",
      message: "아래 거래 내역을 삭제하시겠습니까? (삭제 직후 6초간 실행 취소가 가능합니다)",
      danger: true,
      rows: [
        { label: "매장 / 날짜", value: `${store.name} · ${rec.date}` },
        {
          label: "출고 금액",
          value: formatMoney(rec.ship),
          sub: rec.ship !== 0 ? formatMoneyKoreanHint(rec.ship) : "",
          valueClass: rec.ship < 0 ? "num-bal-pos" : "num-ship"
        },
        {
          label: "입금 금액",
          value: formatMoney(rec.pay),
          sub: rec.pay !== 0 ? formatMoneyKoreanHint(rec.pay) : "",
          valueClass: "num-pay"
        },
        { label: "비고 / 작성자", value: `${rec.memo || "-"} (${rec.author || AUTHORS[0]})` }
      ],
      confirmText: "내역 삭제"
    });
    if (!ok) return;

    lastSnapshotForUndo = deepClone(state);
    store.records = store.records.filter(r => r.id !== recordId);
    saveState();
    window.LumieBridge?.logActivity(
      "store-ledger",
      "거래 내역 삭제",
      `${store.name} (${rec.date}) 출고 ${formatMoney(rec.ship)} / 입금 ${formatMoney(rec.pay)} 삭제`,
      null,
      state.activeAuthor
    );
    renderAll();
    showToast("거래 내역이 삭제되었습니다.", { undoable: true });
  }

  // ──────────────────────────────
  // 엑셀(CSV) 내보내기 & 백업/복원
  // ──────────────────────────────
  function exportOverviewCsv() {
    const header = ["매장명", "담당자/연락처", "메모", "최근 거래일", "총 출고 금액", "총 입금 금액", "현재 잔액(미수금)"];
    const rows = getSortedStores("", state.onlyUnpaid).map(store => {
      const t = calcStoreTotals(store);
      return [
        csvCell(store.name),
        csvCell(store.contact),
        csvCell(store.memo),
        csvCell(t.latestDate || ""),
        csvCell(t.ship, true),
        csvCell(t.pay, true),
        csvCell(t.balance, true)
      ].join(",");
    });

    const csv = "\uFEFF" + [header.join(","), ...rows].join("\r\n");
    downloadFile(csv, `전체매장현황_${getTodayLocal()}.csv`, "text/csv;charset=utf-8;");
    showToast("전체 현황 CSV 파일이 다운로드되었습니다.");
  }

  function exportStoreCsv(storeId) {
    const store = state.stores.find(s => s.id === storeId);
    if (!store) return;

    const withBalance = computeStoreChronology(store).filter(matchesFilter);
    const header = ["매장명", "날짜", "구분/수단", "출고 금액", "입금 금액", "누적 잔액", "비고", "작성자"];
    const rows = withBalance.map(r =>
      [
        csvCell(store.name),
        csvCell(r.date),
        csvCell(r.method),
        csvCell(r.ship, true),
        csvCell(r.pay, true),
        csvCell(r.runningBalance, true),
        csvCell(r.memo),
        csvCell(r.author)
      ].join(",")
    );

    const safeName = store.name.replace(/[\\/:*?"<>|]/g, "_");
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\r\n");
    downloadFile(csv, `${safeName}_거래명세서_${getTodayLocal()}.csv`, "text/csv;charset=utf-8;");
    showToast(`'${store.name}' 거래명세서 CSV가 다운로드되었습니다.`);
  }

  function exportBackup() {
    const content = JSON.stringify(state, null, 2);
    downloadFile(content, `입출금관리_백업_${getTodayLocal()}.json`, "application/json;charset=utf-8;");
    showToast("백업 JSON 파일이 저장되었습니다.");
  }

  function handleImportFileSelected(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = JSON.parse(String(ev.target.result));
        if (!Array.isArray(parsed.stores)) throw new Error("유효하지 않은 백업 형식");
        pendingImportState = sanitizeState(parsed);
        const recCount = pendingImportState.stores.reduce((acc, s) => acc + s.records.length, 0);
        document.getElementById("importSummaryText").textContent =
          `파일에서 매장 ${pendingImportState.stores.length}개, 거래 내역 총 ${recCount}건을 확인했습니다. 적용 방식을 선택해 주세요.`;
        openModal("importModal");
      } catch {
        showToast("올바른 JSON 백업 파일이 아닙니다.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function mergeImportedState() {
    if (!pendingImportState) return;
    const incomingRecs = pendingImportState.stores.reduce((acc, s) => acc + s.records.length, 0);

    const ok = await askConfirm({
      title: "백업 데이터 병합 확인",
      message: "기존 장부에 백업 파일의 매장 및 거래 내역을 합칩니다. 진행할까요?",
      rows: [
        { label: "백업 매장 수", value: `${pendingImportState.stores.length}개` },
        { label: "백업 거래 건수", value: `${incomingRecs}건` },
        { label: "방식", value: "중복 제외 안전 병합" }
      ],
      confirmText: "병합 실행"
    });
    if (!ok) return;

    lastSnapshotForUndo = deepClone(state);

    for (const incomingStore of pendingImportState.stores) {
      const existing = state.stores.find(
        s => s.id === incomingStore.id || s.name.toLowerCase() === incomingStore.name.toLowerCase()
      );
      if (!existing) {
        state.stores.push(incomingStore);
      } else {
        if (!existing.contact && incomingStore.contact) existing.contact = incomingStore.contact;
        if (!existing.memo && incomingStore.memo) existing.memo = incomingStore.memo;
        const existingRecIds = new Set(existing.records.map(r => r.id));
        for (const rec of incomingStore.records) {
          if (!existingRecIds.has(rec.id)) {
            existing.records.push(rec);
          }
        }
      }
    }

    pendingImportState = null;
    saveState();
    closeModal("importModal");
    renderAll();
    showToast("백업 데이터가 기존 장부와 안전하게 병합되었습니다.", { undoable: true });
  }

  async function replaceWithImportedState() {
    if (!pendingImportState) return;
    const incomingRecs = pendingImportState.stores.reduce((acc, s) => acc + s.records.length, 0);
    const currentRecs = state.stores.reduce((acc, s) => acc + s.records.length, 0);

    const ok = await askConfirm({
      title: "현재 데이터 덮어쓰기 경고",
      message: "현재 장부의 모든 데이터가 백업 파일 내용으로 교체됩니다. 정말 덮어쓸까요?",
      danger: true,
      rows: [
        { label: "현재 장부", value: `매장 ${state.stores.length}개 · 거래 ${currentRecs}건` },
        { label: "백업 파일", value: `매장 ${pendingImportState.stores.length}개 · 거래 ${incomingRecs}건`, large: true }
      ],
      confirmText: "덮어쓰기 확정"
    });
    if (!ok) return;

    lastSnapshotForUndo = deepClone(state);
    const currentAuthor = state.activeAuthor;
    const currentTheme = state.theme;
    state = pendingImportState;
    state.activeAuthor = currentAuthor;
    state.theme = currentTheme;
    pendingImportState = null;
    saveState();
    closeModal("importModal");
    currentView = "overview";
    activeTab = "list";
    renderAll();
    showToast("백업 데이터로 복원되었습니다.", { undoable: true });
  }

  // ──────────────────────────────
  // 클라우드 공유 (Supabase REST API)
  // ──────────────────────────────
  function openCloudModal() {
    document.getElementById("cloudUrl").value = cloudConfig.url;
    document.getElementById("cloudAnonKey").value = cloudConfig.anonKey;
    document.getElementById("cloudRoomId").value = cloudConfig.roomId || "shin-kim-ledger";
    document.getElementById("cloudAutoSync").checked = cloudConfig.autoSync;
    openModal("cloudModal");
  }

  function getSupabaseHeaders() {
    return {
      apikey: cloudConfig.anonKey,
      Authorization: `Bearer ${cloudConfig.anonKey}`,
      "Content-Type": "application/json"
    };
  }

  async function pushToCloud({ silent = false, requireConfirm = false } = {}) {
    if (!isCloudConfigured()) {
      if (!silent) showToast("먼저 Supabase URL, 키, 공유 장부 ID를 입력해 주세요.");
      return false;
    }

    if (requireConfirm) {
      const ok = await askConfirm({
        title: "클라우드 업로드 확인 (Push)",
        message: "현재 화면의 장부 내용으로 클라우드 데이터를 업데이트합니다. 진행할까요?",
        rows: [
          { label: "공유 장부 ID", value: cloudConfig.roomId },
          { label: "매장 수", value: `${state.stores.length}개` },
          { label: "작업자", value: state.activeAuthor }
        ],
        confirmText: "클라우드로 올리기"
      });
      if (!ok) return false;
    }

    updateSyncBadge("syncing", "저장 중...");
    try {
      const endpoint = `${cloudConfig.url}/rest/v1/ledger_snapshots?on_conflict=room_id`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          ...getSupabaseHeaders(),
          Prefer: "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify({
          room_id: cloudConfig.roomId,
          payload: state,
          updated_by: state.activeAuthor,
          updated_at: state.updatedAt
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      updateSyncBadge("connected", "클라우드 동기화됨");
      if (!silent) showToast("클라우드에 최신 장부를 업로드했습니다.");
      return true;
    } catch (err) {
      updateSyncBadge("error", "업로드 실패");
      if (!silent) showToast(`클라우드 업로드 실패: ${err.message}`);
      return false;
    }
  }

  async function pullFromCloud({ silent = false, onlyIfNewer = false, requireConfirm = false } = {}) {
    if (!isCloudConfigured()) {
      if (!silent) showToast("먼저 Supabase 연결 정보를 입력해 주세요.");
      return false;
    }

    if (requireConfirm) {
      const ok = await askConfirm({
        title: "클라우드 불러오기 확인 (Pull)",
        message: "클라우드에 저장된 최신 장부로 현재 화면을 덮어씁니다. 진행할까요?",
        rows: [
          { label: "공유 장부 ID", value: cloudConfig.roomId },
          { label: "작업자", value: state.activeAuthor }
        ],
        confirmText: "클라우드에서 가져오기"
      });
      if (!ok) return false;
    }

    if (!silent) updateSyncBadge("syncing", "불러오는 중...");
    try {
      const endpoint = `${cloudConfig.url}/rest/v1/ledger_snapshots?room_id=eq.${encodeURIComponent(cloudConfig.roomId)}&select=payload,updated_at,updated_by`;
      const res = await fetch(endpoint, {
        method: "GET",
        headers: getSupabaseHeaders()
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        updateSyncBadge("connected", "클라우드 대기");
        if (!silent) showToast("클라우드에 저장된 장부가 아직 없습니다. 먼저 Push해 주세요.");
        return false;
      }

      const remote = rows[0];
      const remoteUpdated = remote.updated_at || remote.payload?.updatedAt || "";
      if (onlyIfNewer && remoteUpdated && remoteUpdated <= (state.updatedAt || "")) {
        updateSyncBadge("connected", "최신 상태");
        return true;
      }

      const nextState = sanitizeState(remote.payload);
      nextState.activeAuthor = state.activeAuthor;
      nextState.theme = state.theme;
      nextState.updatedAt = remoteUpdated || new Date().toISOString();

      state = nextState;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateSyncBadge("connected", "동기화 완료");
      renderAll();
      showToast(`${remote.updated_by || "상대방"}이 수정한 최신 장부를 불러왔습니다.`);
      return true;
    } catch (err) {
      updateSyncBadge("error", "불러오기 실패");
      if (!silent) showToast(`클라우드 불러오기 실패: ${err.message}`);
      return false;
    }
  }

  function scheduleAutoPush() {
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => {
      pushToCloud({ silent: true });
    }, 1200);
  }

  function startAutoSyncPolling() {
    clearInterval(syncTimer);
    if (!isCloudConfigured() || !cloudConfig.autoSync) return;
    syncTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        pullFromCloud({ silent: true, onlyIfNewer: true });
      }
    }, 30000);
  }

  async function handleCloudFormSubmit(e) {
    e.preventDefault();
    cloudConfig = {
      url: document.getElementById("cloudUrl").value.trim().replace(/\/+$/, ""),
      anonKey: document.getElementById("cloudAnonKey").value.trim(),
      roomId: document.getElementById("cloudRoomId").value.trim() || "shin-kim-ledger",
      autoSync: document.getElementById("cloudAutoSync").checked
    };
    saveCloudConfig();

    if (!isCloudConfigured()) {
      updateSyncBadge("local", "로컬 저장");
      clearInterval(syncTimer);
      closeModal("cloudModal");
      showToast("로컬 저장 모드로 전환되었습니다.");
      return;
    }

    const ok = await pullFromCloud({ silent: false, onlyIfNewer: false });
    if (!ok) {
      await pushToCloud({ silent: false });
    }
    startAutoSyncPolling();
    closeModal("cloudModal");
  }

  async function disconnectCloud() {
    const ok = await askConfirm({
      title: "클라우드 연결 해제 확인",
      message: "실시간 동기화 연결을 해제하고 이 기기의 로컬 저장 모드로 전환할까요?",
      danger: true,
      rows: [{ label: "공유 장부 ID", value: cloudConfig.roomId || "-" }],
      confirmText: "연결 해제"
    });
    if (!ok) return;

    cloudConfig = { url: "", anonKey: "", roomId: "shin-kim-ledger", autoSync: false };
    saveCloudConfig();
    clearInterval(syncTimer);
    updateSyncBadge("local", "로컬 저장");
    closeModal("cloudModal");
    showToast("클라우드 연결이 해제되었습니다. 로컬 저장 모드로 동작합니다.");
  }

  // ──────────────────────────────
  // 필터 제어
  // ──────────────────────────────
  function applyDatePreset(preset) {
    filterState.preset = preset;
    if (preset === "all") {
      filterState.startDate = "";
      filterState.endDate = "";
    } else if (preset === "this-month") {
      const r = getMonthRange(0);
      filterState.startDate = r.start;
      filterState.endDate = r.end;
    } else if (preset === "last-month") {
      const r = getMonthRange(-1);
      filterState.startDate = r.start;
      filterState.endDate = r.end;
    } else if (preset === "last-90") {
      const r = getLastNDaysRange(90);
      filterState.startDate = r.start;
      filterState.endDate = r.end;
    }
    renderAll();
  }

  function resetFilters() {
    filterState.preset = "all";
    filterState.startDate = "";
    filterState.endDate = "";
    filterState.author = "all";
    filterState.keyword = "";
    renderAll();
  }

  // ──────────────────────────────
  // 이벤트 바인딩 (이벤트 위임)
  // ──────────────────────────────
  function bindEvents() {
    document.addEventListener("click", e => {
      // 확인 모달 닫기
      if (e.target.id === "confirmModal") {
        resolveConfirm(false);
        return;
      }

      const closeModalBtn = e.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        closeModal(closeModalBtn.dataset.closeModal);
        return;
      }

      if (e.target.classList.contains("modal-backdrop")) {
        if (e.target.id === "pinLoginModal" && pinModalRequired) return;
        e.target.classList.remove("open");
        return;
      }

      // PIN 모달 내 작업자 선택 버튼
      const pinAuthorBtn = e.target.closest("[data-pin-author]");
      if (pinAuthorBtn) {
        pinTargetAuthor = normalizeAuthor(pinAuthorBtn.dataset.pinAuthor);
        updatePinAuthorButtons();
        const input = document.getElementById("pinLoginInput");
        input.value = "";
        updatePinDotsDisplay();
        document.getElementById("pinLoginError").hidden = true;
        if (!pinModalRequired) {
          document.getElementById("pinLoginTitle").textContent = `${pinTargetAuthor} 작업자 전환`;
          document.getElementById("pinLoginDesc").textContent =
            `'${pinTargetAuthor}' 작업자로 전환하려면 4자리 비밀번호를 입력해 주세요.`;
        }
        input.focus();
        return;
      }

      // PIN 키패드 버튼
      const keyBtn = e.target.closest("#pinKeypad [data-key]");
      if (keyBtn) {
        const key = keyBtn.dataset.key;
        const input = document.getElementById("pinLoginInput");
        document.getElementById("pinLoginError").hidden = true;
        if (key === "clear") {
          input.value = "";
        } else if (key === "back") {
          input.value = input.value.slice(0, -1);
        } else if (/^\d$/.test(key) && input.value.length < 4) {
          input.value += key;
        }
        updatePinDotsDisplay();
        input.focus();
        return;
      }

      // 좌측 사이드바 작업자 전환 버튼 -> 4자리 PIN 확인 모달 호출
      const authorBtn = e.target.closest("#authorSegmented .seg-btn");
      if (authorBtn) {
        const nextAuthor = normalizeAuthor(authorBtn.dataset.author);
        if (nextAuthor === state.activeAuthor) return;
        openPinLoginModal({ targetAuthor: nextAuthor, required: false });
        return;
      }

      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;

      const action = actionEl.dataset.action;
      switch (action) {
        case "view-overview":
          currentView = "overview";
          activeTab = "list";
          closeMobileSidebar();
          renderAll();
          break;
        case "toggle-region-filter": {
          const targetRegion = actionEl.dataset.region;
          if (targetRegion === "hk" || targetRegion === "tw") {
            regionFilter = regionFilter === targetRegion ? null : targetRegion;
            renderAll();
          }
          break;
        }
        case "select-store":
          currentView = actionEl.dataset.storeId;
          activeTab = "records";
          entryMode = "normal";
          closeMobileSidebar();
          renderAll();
          break;
        case "open-store-modal":
          openStoreModal(null);
          break;
        case "edit-store":
          openStoreModal(actionEl.dataset.storeId);
          break;
        case "delete-store":
          deleteStore(actionEl.dataset.storeId);
          break;
        case "edit-record":
          openEditRecordModal(actionEl.dataset.storeId, actionEl.dataset.recordId);
          break;
        case "delete-record":
          deleteRecord(actionEl.dataset.storeId, actionEl.dataset.recordId);
          break;
        case "set-tab":
          activeTab = actionEl.dataset.tab;
          renderAll();
          break;
        case "set-entry-mode":
          entryMode = actionEl.dataset.mode;
          renderAll();
          break;
        case "quick-ship": {
          const shipInput = document.getElementById("recShip");
          if (!shipInput) break;
          const addAmt = Number(actionEl.dataset.amount || 0);
          const next = parseMoney(shipInput.value) + addAmt;
          shipInput.value = formatNumber(next);
          shipInput.focus();
          break;
        }
        case "fill-full-pay": {
          const payInput = document.getElementById("recPay");
          if (!payInput) break;
          payInput.value = formatNumber(Number(actionEl.dataset.amount || 0));
          const methodEl = document.getElementById("recMethod");
          if (methodEl && !methodEl.value) methodEl.value = "계좌이체";
          payInput.focus();
          break;
        }
        case "set-date-preset":
          applyDatePreset(actionEl.dataset.preset);
          break;
        case "reset-filters":
          resetFilters();
          break;
        case "export-overview-csv":
          exportOverviewCsv();
          break;
        case "export-store-csv":
          exportStoreCsv(actionEl.dataset.storeId);
          break;
        case "print-page":
          window.print();
          break;
        case "export-backup":
          exportBackup();
          break;
        case "trigger-import":
          document.getElementById("importFile").click();
          break;
        case "open-cloud-modal":
          openCloudModal();
          break;
        case "request-portal-switch":
          window.LumieBridge?.requestSwitchAuthor();
          break;
        case "open-pin-change":
          window.LumieBridge?.requestSwitchAuthor();
          break;
        case "lock-session":
          window.LumieBridge?.logoutAuthor();
          break;
      }
    });

    // 입력 이벤트 위임
    document.addEventListener("input", e => {
      if (e.target.classList.contains("money-input")) {
        formatMoneyInputElement(e.target);
        return;
      }

      if (e.target.id === "storeSearch") {
        renderSidebar();
        return;
      }

      if (e.target.id === "filterKeywordInput") {
        filterState.keyword = e.target.value;
        const pos = e.target.selectionStart;
        renderAll();
        const reInput = document.getElementById("filterKeywordInput");
        if (reInput) {
          reInput.focus();
          try {
            reInput.setSelectionRange(pos, pos);
          } catch {}
        }
      }
    });

    // 변경 이벤트 위임
    document.addEventListener("change", e => {
      if (e.target.id === "onlyUnpaidToggle") {
        state.onlyUnpaid = e.target.checked;
        saveState({ skipCloudPush: true });
        renderAll();
      } else if (e.target.id === "sortModeSelect") {
        state.sortMode = e.target.value;
        saveState({ skipCloudPush: true });
        renderAll();
      } else if (e.target.id === "filterStartDate") {
        filterState.startDate = e.target.value;
        filterState.preset = "custom";
        renderAll();
      } else if (e.target.id === "filterEndDate") {
        filterState.endDate = e.target.value;
        filterState.preset = "custom";
        renderAll();
      } else if (e.target.id === "filterAuthorSelect") {
        filterState.author = e.target.value;
        renderAll();
      } else if (e.target.id === "importFile") {
        handleImportFileSelected(e);
      }
    });

    // 폼 제출 위임
    document.addEventListener("submit", e => {
      if (e.target.id === "storeForm") {
        handleStoreFormSubmit(e);
      } else if (e.target.id === "editRecordForm") {
        handleEditRecordSubmit(e);
      } else if (e.target.id === "addRecordForm") {
        e.preventDefault();
        handleAddRecordSubmit(e.target);
      } else if (e.target.id === "cloudForm") {
        handleCloudFormSubmit(e);
      }
    });

    // 정적 요소 이벤트
    document.getElementById("confirmOkBtn").addEventListener("click", () => resolveConfirm(true));
    document.getElementById("confirmCancelBtn").addEventListener("click", () => resolveConfirm(false));
    document.getElementById("confirmCloseBtn").addEventListener("click", () => resolveConfirm(false));

    document.getElementById("clearSearchBtn").addEventListener("click", () => {
      document.getElementById("storeSearch").value = "";
      renderSidebar();
    });

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState({ skipCloudPush: true });
      applyTheme();
    });

    document.getElementById("openSidebarBtn").addEventListener("click", openMobileSidebar);
    document.getElementById("closeSidebarBtn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebarOverlay").addEventListener("click", closeMobileSidebar);

    document.getElementById("syncStatusBadge").addEventListener("click", openCloudModal);
    document.getElementById("syncStatusBadge").addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCloudModal();
      }
    });

    document.getElementById("importMergeBtn").addEventListener("click", mergeImportedState);
    document.getElementById("importReplaceBtn").addEventListener("click", replaceWithImportedState);

    document.getElementById("cloudPushBtn").addEventListener("click", () =>
      pushToCloud({ silent: false, requireConfirm: true })
    );
    document.getElementById("cloudPullBtn").addEventListener("click", () =>
      pullFromCloud({ silent: false, requireConfirm: true })
    );
    document.getElementById("cloudDisconnectBtn").addEventListener("click", disconnectCloud);

    document.getElementById("copySqlBtn").addEventListener("click", async () => {
      const sql = document.getElementById("supabaseSqlBlock").textContent;
      try {
        await navigator.clipboard.writeText(sql);
        showToast("SQL이 클립보드에 복사되었습니다.");
      } catch {
        showToast("복사에 실패했습니다. 직접 드래그해 복사해 주세요.");
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        closeAllModals();
        closeMobileSidebar();
      }
    });
  }

  // ──────────────────────────────
  // 초기화 (내부 비밀번호 없이 통합 로그인 세션 자동 연동 + 1번 발주 실시간 수신)
  // ──────────────────────────────
  function reloadFromStorageAndRender() {
    const prevView = currentView;
    state = loadState();
    if (window.LumieBridge) {
      state.activeAuthor = normalizeAuthor(window.LumieBridge.getActiveAuthor());
    }
    if (prevView !== "overview" && !state.stores.some(s => s.id === prevView)) {
      currentView = "overview";
    }
    renderAll();
  }

  window.addEventListener("message", e => {
    const msg = e.data;
    if (!msg || !msg._lumie) return;
    if (msg.type === "lumie:author-changed") {
      state.activeAuthor = normalizeAuthor(msg.author);
      renderAll();
    } else if (msg.type === "lumie:store-ledger-updated" || msg.type === "lumie:module-activated") {
      reloadFromStorageAndRender();
      if (msg.type === "lumie:store-ledger-updated" && msg.reason === "order-shipped") {
        showToast(`2번 발주 대시보드에서 ${msg.storeName || "매장"} 출고 ${formatMoney(msg.totalShip || 0)}이 자동 반영되었습니다.`);
      } else if (msg.type === "lumie:store-ledger-updated" && msg.reason === "store-added") {
        showToast(`2번 발주 대시보드에서 '${msg.storeName}' 매장이 자동 추가되었습니다.`);
      } else if (msg.type === "lumie:store-ledger-updated" && msg.reason === "store-renamed") {
        showToast(`2번 발주 대시보드에서 '${msg.oldName}' → '${msg.storeName}'(으)로 상호가 변경되었습니다.`);
      } else if (msg.type === "lumie:store-ledger-updated" && msg.reason === "store-deleted") {
        showToast(`2번 발주 대시보드에서 '${msg.storeName}' 매장이 연동 삭제되었습니다.`);
      }
    }
  });

  window.addEventListener("storage", e => {
    if (e.key === STORAGE_KEY) {
      reloadFromStorageAndRender();
    }
  });

  bindEvents();
  updateSyncBadge(syncStatus);

  if (window.LumieBridge) {
    state.activeAuthor = normalizeAuthor(window.LumieBridge.getActiveAuthor());
    window.LumieBridge.syncStorePaymentsToPartnership();
  }
  renderAll();

  if (isCloudConfigured()) {
    startAutoSyncPolling();
    pullFromCloud({ silent: true, onlyIfNewer: true });
  }
})();
