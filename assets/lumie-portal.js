(() => {
  "use strict";

  const B = window.LumieBridge;
  const C = window.LumieCloud;
  if (!B) return;

  const MODULE_PATHS = {
    "new-arrivals": "modules/new-arrivals/index.html?v=20261231a",
    order: "modules/order/index.html?v=20261228a",
    "store-ledger": "modules/store-ledger/index.html?v=20261228a",
    partnership: "modules/partnership/index.html?v=20261228a",
    factory: "modules/factory/index.html?v=20261231a",
    inventory: "modules/inventory/index.html?v=20261230a",
    strategy: "modules/strategy/index.html",
    checklist: "modules/checklist/index.html?v=20261228a",
  };

  const MODULE_TITLES = {
    "new-arrivals": "1. 신상 대시보드",
    order: "2. 발주 대시보드",
    "store-ledger": "3. 매장별 입출금",
    partnership: "4. 자금관리",
    factory: "5. 공장 발주 대시보드",
    inventory: "6. 재고 관리",
    strategy: "7. 사업전략 보고서",
    checklist: "8. 수출 체크리스트",
  };

  const BACKUP_OWNER = "신인수";

  let activeModule = null;
  let pendingModuleAfterLogin = null;
  let pendingActionAfterLogin = null;
  let pinModalLockedAuthor = null;
  let pinTargetAuthor = B.getActiveAuthor();
  let toastTimer = null;
  const loadedFrames = {};

  // ──────────────────────────────
  // DOM 헬퍼
  // ──────────────────────────────
  const $ = (id) => document.getElementById(id);

  function showToast(message) {
    const el = $("portalToast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3600);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBackupDate(iso) {
    if (!iso) return "-";
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      const y = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      const da = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      return `${y}-${mo}-${da} ${hh}:${mm}:${ss}`;
    } catch {
      return String(iso);
    }
  }

  // ──────────────────────────────
  // UI 갱신 (인증 상태 + 공장 열람전용 접근제어 + 홈 요약 KPI)
  // ──────────────────────────────
  function refreshAuthUI() {
    const sessionAuthor = B.getSessionAuthor();
    const isFactoryOnly = Boolean(sessionAuthor && B.isFactoryViewer(sessionAuthor));

    document.body.classList.toggle("factory-viewer-portal", isFactoryOnly);

    const chip = $("homeAuthorChip");
    const homeLabel = $("homeAuthorLabel");
    const homeLockBtn = $("homeLockBtn");

    if (sessionAuthor) {
      chip.classList.remove("locked");
      homeLabel.textContent = isFactoryOnly
        ? "작업자: 공장 (열람전용 · 전환)"
        : `작업자: ${sessionAuthor} (전환)`;
      homeLockBtn.hidden = false;
      $("wsAuthorName").textContent = isFactoryOnly ? "공장 (열람전용)" : sessionAuthor;
      $("wsAuthorAvatar").textContent = isFactoryOnly ? "🏭" : sessionAuthor.slice(0, 1);
    } else {
      chip.classList.add("locked");
      homeLabel.textContent = "작업자 로그인 (비밀번호)";
      homeLockBtn.hidden = true;
    }

    // 공장 열람전용 계정일 때 4번 외 모든 카드/탭/관리자 버튼 엄격히 숨김
    document.querySelectorAll(".admin-only-el").forEach((el) => {
      el.hidden = isFactoryOnly;
    });

    const factoryLiveBar = $("factoryLiveBar");
    if (factoryLiveBar) {
      factoryLiveBar.hidden = !(isFactoryOnly && C && C.isConfigured());
    }

    // 백업 공간 버튼은 로그인해서 들어간 뒤 '신인수'일 때만 표시 및 열람/복원 허용
    const isBackupOwnerLoggedIn = sessionAuthor === BACKUP_OWNER;
    const backupModalEl = $("backupModal");
    if (backupModalEl && !backupModalEl.hidden && !isBackupOwnerLoggedIn) {
      backupModalEl.hidden = true;
    }
    const wsBackupBtn = $("wsBackupBtn");
    if (wsBackupBtn) {
      wsBackupBtn.hidden = !isBackupOwnerLoggedIn;
      wsBackupBtn.title = "신인수 전용 · 안전 백업 공간 및 복원";
    }

    document.querySelectorAll(".menu-card[data-module]").forEach((card) => {
      const mod = card.dataset.module;
      card.hidden = isFactoryOnly && mod !== "factory";
    });

    const topGrid = $("homeMenuGridTop");
    if (topGrid) topGrid.hidden = isFactoryOnly;

    document.querySelectorAll(".ws-tab[data-nav]").forEach((tab) => {
      const mod = tab.dataset.nav;
      tab.hidden = isFactoryOnly && mod !== "factory";
    });

    const tagline = $("homeHeroTagline");
    if (tagline) {
      tagline.textContent = isFactoryOnly
        ? "공장 전용(열람 전용) 모드 · 5번 공장 발주 대시보드의 디자인별 공장 작업내역만 확인할 수 있습니다."
        : "신상 · 발주 · 매장 입출금 · 자금관리 · 공장 발주 · 재고 관리 · 사업전략 · 수출 체크리스트를 하나로";
    }

    const factoryDesc = $("desc-factory");
    if (factoryDesc) {
      factoryDesc.textContent = isFactoryOnly
        ? "디자인을 클릭하면 해당 디자인의 공장 작업내역만 깔끔하게 확인할 수 있습니다 (열람 전용)"
        : "1번 신상·2번 발주 디자인·색상별 수량 자동 연동, 선착순 작업 체크 및 일별 공장 발주서 관리";
    }

    document.querySelectorAll("[data-cta]").forEach((el) => {
      if (!sessionAuthor) {
        el.textContent = "🔒 비밀번호 입력 →";
      } else if (isFactoryOnly) {
        el.textContent = "작업내역 열람 →";
      } else {
        el.textContent = "들어가기 →";
      }
    });
  }

  function refreshHomeSummary() {
    B.syncStorePaymentsToPartnership();
    const s = B.getPortalSummary();
    const isFactoryOnly = Boolean(B.getSessionAuthor() && B.isFactoryViewer(B.getSessionAuthor()));

    if (!isFactoryOnly) {
      const naEl = $("stat-newarrival");
      if (naEl) naEl.textContent = `신상 ${s.newArrivalCount}종 · 컬러 ${s.newArrivalColorCount}색`;
      $("stat-order").textContent = `매장 ${s.orderStoreCount}개 · 발주 ${s.orderCount}건`;
      $("stat-ledger").textContent = `매장 ${s.ledgerStoreCount}개 · 미수금 ${B.formatMoney(s.totalUnpaid)}`;
      $("stat-fund").textContent = `잔여 유보금 ${B.formatMoney(s.remainingReserve)}`;
      $("homeActivityCount").textContent = String(s.activityCount);
      $("stat-factory").textContent = `디자인 ${s.factoryDesignCount}개 · 미작업 ${s.factoryRemainQty.toLocaleString("ko-KR")}장`;
      const invEl = $("stat-inventory");
      if (invEl) {
        invEl.textContent = `현재 재고 ${Number(s.inventoryTotalStock || 0).toLocaleString("ko-KR")}장 · 남는수량 +${Number(s.inventoryLeftover || 0).toLocaleString("ko-KR")}장`;
      }
    } else {
      $("stat-factory").textContent = `디자인 ${s.factoryDesignCount}개 · 작업지시 ${s.factorySavedWork.toLocaleString("ko-KR")}장`;
    }
  }

  // ──────────────────────────────
  // 홈 ↔ 모듈 워크스페이스 전환
  // ──────────────────────────────
  function showHome() {
    activeModule = null;
    $("portalWorkspace").hidden = true;
    $("portalHome").hidden = false;
    refreshAuthUI();
    refreshHomeSummary();
  }

  function ensureFrame(moduleId) {
    if (loadedFrames[moduleId]) return loadedFrames[moduleId];
    const iframe = document.createElement("iframe");
    iframe.className = "ws-module-frame";
    iframe.dataset.module = moduleId;
    iframe.src = MODULE_PATHS[moduleId];
    iframe.title = MODULE_TITLES[moduleId] || moduleId;
    iframe.hidden = true;
    $("iframeHost").appendChild(iframe);
    loadedFrames[moduleId] = iframe;
    return iframe;
  }

  function openModuleDirect(moduleId) {
    if (!MODULE_PATHS[moduleId]) return;

    const sessionAuthor = B.getSessionAuthor();
    if (sessionAuthor && !B.canAccessModule(moduleId, sessionAuthor)) {
      showToast("'공장' 작업자는 5번 공장 발주 대시보드(열람 전용)만 이용할 수 있습니다.");
      moduleId = "factory";
    }

    if (moduleId === "new-arrivals") {
      if (typeof B.ensureNewArrivalsState === "function") B.ensureNewArrivalsState();
    } else if (moduleId === "partnership") {
      B.syncStorePaymentsToPartnership();
    } else if (moduleId === "store-ledger") {
      B.ensureStoreLedgerState();
    } else if (moduleId === "factory") {
      B.ensureFactoryState();
    }

    activeModule = moduleId;
    $("portalHome").hidden = true;
    $("portalWorkspace").hidden = false;

    const targetFrame = ensureFrame(moduleId);
    Object.entries(loadedFrames).forEach(([id, frame]) => {
      frame.hidden = id !== moduleId;
    });

    document.querySelectorAll(".ws-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === moduleId);
    });

    try {
      if (targetFrame.contentWindow) {
        targetFrame.contentWindow.postMessage(
          {
            _lumie: true,
            type: "lumie:module-activated",
            moduleId,
            author: B.getActiveAuthor(),
          },
          "*"
        );
      }
    } catch {}

    refreshAuthUI();
  }

  function requestOpenModule(moduleId) {
    if (!MODULE_PATHS[moduleId]) return;
    const sessionAuthor = B.getSessionAuthor();
    if (!sessionAuthor) {
      pendingModuleAfterLogin = moduleId;
      openPinLoginModal({
        targetAuthor: B.getActiveAuthor(),
        moduleId,
      });
      return;
    }
    if (!B.canAccessModule(moduleId, sessionAuthor)) {
      showToast("'공장' 작업자는 5번 공장 발주 대시보드(열람 전용)만 이용할 수 있습니다.");
      openModuleDirect("factory");
      return;
    }
    openModuleDirect(moduleId);
  }

  // ──────────────────────────────
  // 통합 비밀번호 로그인 모달 (작업자 3명 · 영문/숫자 4~20자)
  // ──────────────────────────────
  function updatePinDots() {
    // 영문·숫자 가변 길이(4~20자) 비밀번호 전환으로 4자리 고정 점 미사용
  }

  function updatePinAuthorBtns() {
    document.querySelectorAll("#pinAuthorGrid .pin-author-btn").forEach((btn) => {
      const isLockedOut = Boolean(pinModalLockedAuthor && btn.dataset.pinAuthor !== pinModalLockedAuthor);
      btn.disabled = isLockedOut;
      btn.classList.toggle("active", btn.dataset.pinAuthor === pinTargetAuthor);
    });
  }

  function showPinError(elId, msg, shake = false) {
    const err = $(elId);
    err.textContent = msg;
    err.hidden = false;
    if (shake) {
      const wrap = $("pinInputWrap");
      if (wrap) {
        wrap.classList.remove("shake");
        void wrap.offsetWidth;
        wrap.classList.add("shake");
      }
    }
  }

  function openPinLoginModal({
    targetAuthor = B.getActiveAuthor(),
    moduleId = null,
    lockedAuthor = null,
    customBadge = null,
    customTitle = null,
    customDesc = null,
  } = {}) {
    pinModalLockedAuthor = lockedAuthor || null;
    pinTargetAuthor = B.normalizeAuthor(lockedAuthor || targetAuthor);
    const modTitle = moduleId ? MODULE_TITLES[moduleId] : null;

    $("pinTargetModuleBadge").textContent =
      customBadge || (modTitle ? `${modTitle} 입장 인증` : "LUMIE 통합 작업자 인증");
    $("pinLoginTitle").textContent =
      customTitle || (modTitle ? `${modTitle} · 작업자 로그인` : "작업자 선택 및 비밀번호 입력");
    $("pinLoginDesc").textContent =
      customDesc ||
      (pinTargetAuthor === B.FACTORY_VIEWER
        ? "'공장' 계정은 5번 공장 발주 대시보드의 디자인별 공장 작업내역만 열람할 수 있습니다 (수정 불가)."
        : "본인 이름을 선택하고 비밀번호(영문·숫자 4~20자)를 입력하면, 1~8번 모든 작업 행위에 작업자 이름이 자동으로 표시됩니다.");

    const loginInput = $("pinLoginInput");
    const usernameInput = $("pinLoginUsername");
    if (usernameInput) {
      usernameInput.value = pinTargetAuthor;
    }
    loginInput.value = "";
    loginInput.type = "password";
    const visBtn = $("pinLoginToggleVisBtn");
    if (visBtn) visBtn.textContent = "👁️";
    $("pinLoginError").hidden = true;
    updatePinAuthorBtns();
    updatePinDots();
    $("pinLoginModal").hidden = false;
    setTimeout(() => loginInput.focus(), 40);
  }

  function closePinLoginModal() {
    $("pinLoginModal").hidden = true;
    pendingModuleAfterLogin = null;
    pendingActionAfterLogin = null;
    pinModalLockedAuthor = null;
    updatePinAuthorBtns();
  }

  function handlePinLoginSubmit(e) {
    e.preventDefault();
    const input = $("pinLoginInput");
    const pin = input.value.trim();

    if (!B.isValidPin(pin)) {
      showPinError("pinLoginError", "비밀번호는 영문·숫자 4~20자리로 입력해 주세요.", true);
      input.focus();
      return;
    }

    if (!B.verifyPin(pinTargetAuthor, pin)) {
      showPinError("pinLoginError", `'${pinTargetAuthor}' 작업자의 비밀번호가 일치하지 않습니다.`, true);
      input.value = "";
      updatePinDots();
      input.focus();
      return;
    }

    const loggedInAuthor = B.loginAuthor(pinTargetAuthor);
    // 브라우저/iCloud 암호 관리자에 현재 로그인 계정·비밀번호 저장 제안
    try {
      if (window.PasswordCredential && navigator.credentials && typeof navigator.credentials.store === "function") {
        const cred = new window.PasswordCredential({
          id: loggedInAuthor,
          name: loggedInAuthor,
          password: pin,
        });
        navigator.credentials.store(cred).catch(() => {});
      }
    } catch {}
    const nextMod = pendingModuleAfterLogin;
    const nextAction = pendingActionAfterLogin;
    closePinLoginModal();
    refreshAuthUI();
    refreshHomeSummary();

    if (B.isFactoryViewer(loggedInAuthor)) {
      // 공장 전용 계정 로그인 시: 다른 대시보드는 차단하고 즉시 5번 공장 발주(열람전용)로 이동
      if (nextMod && nextMod !== "factory") {
        showToast("'공장' 계정은 5번 공장 발주 대시보드(열람 전용)만 접근할 수 있어 바로 이동합니다.");
      } else {
        showToast("'공장(열람전용)'으로 로그인되었습니다.");
      }
      openModuleDirect("factory");
      return;
    }

    if (nextAction === "backup") {
      if (loggedInAuthor === BACKUP_OWNER) {
        showToast(`'${loggedInAuthor}' 대표자 인증 완료! 백업 공간을 엽니다.`);
        openBackupModal();
      } else {
        showToast("🛡️ 백업 공간은 '신인수' 비밀번호 로그인 후에만 이용할 수 있습니다.");
      }
      return;
    }

    showToast(`'${loggedInAuthor}' 작업자로 로그인되었습니다.`);
    if (nextMod) {
      openModuleDirect(nextMod);
    } else if (activeModule) {
      openModuleDirect(activeModule);
    }
  }

  // ──────────────────────────────
  // 비밀번호 변경 모달 (관리자 전용)
  // ──────────────────────────────
  function openPinChangeModal() {
    if (B.isFactoryViewer(B.getSessionAuthor())) {
      showToast("공장 열람 전용 계정은 비밀번호를 변경할 수 없습니다.");
      return;
    }
    $("pinChangeAuthor").value = B.getActiveAuthor();
    const changeUser = $("pinChangeUsername");
    if (changeUser) changeUser.value = $("pinChangeAuthor").value;
    $("pinCurrentInput").value = "";
    $("pinNewInput").value = "";
    $("pinConfirmInput").value = "";
    $("pinCurrentInput").type = "password";
    $("pinNewInput").type = "password";
    $("pinConfirmInput").type = "password";
    const showToggle = $("pinChangeShowToggle");
    if (showToggle) showToggle.checked = false;
    $("pinChangeError").hidden = true;
    $("pinChangeModal").hidden = false;
    setTimeout(() => $("pinCurrentInput").focus(), 40);
  }

  function handlePinChangeSubmit(e) {
    e.preventDefault();
    const author = $("pinChangeAuthor").value;
    const currentPin = $("pinCurrentInput").value.trim();
    const newPin = $("pinNewInput").value.trim();
    const confirmPin = $("pinConfirmInput").value.trim();
    $("pinChangeError").hidden = true;

    if (newPin !== confirmPin) {
      showPinError("pinChangeError", "새 비밀번호와 확인 번호가 서로 다릅니다.");
      return;
    }

    const res = B.changePin(author, currentPin, newPin);
    if (!res.ok) {
      showPinError("pinChangeError", res.error);
      return;
    }

    $("pinChangeModal").hidden = true;
    showToast(`'${author}' 작업자의 비밀번호가 변경되었습니다.`);
    refreshHomeSummary();
  }

  // ──────────────────────────────
  // 통합 작업 이력 모달 (관리자 전용)
  // ──────────────────────────────
  function renderActivityList() {
    const authorFilter = $("activityFilterAuthor").value;
    const moduleFilter = $("activityFilterModule").value;
    const all = B.getActivityLog();

    const filtered = all.filter((item) => {
      if (authorFilter !== "ALL" && item.author !== authorFilter) return false;
      if (moduleFilter !== "ALL" && item.moduleId !== moduleFilter) return false;
      return true;
    });

    $("activityCountSummary").textContent = `총 ${filtered.length}건`;
    const container = $("activityListContainer");

    if (filtered.length === 0) {
      container.innerHTML = `<div class="activity-empty">조건에 맞는 작업 이력이 아직 없습니다.<br />1~8번 대시보드에서 작업하면 작업자 이름과 함께 자동 기록됩니다.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((item) => {
        const amtHtml =
          item.amount !== null && item.amount !== undefined && item.amount !== 0
            ? `<div class="act-amount">${item.amount > 0 ? "+" : ""}${B.formatMoney(item.amount)}</div>`
            : "";
        return `
          <div class="activity-item">
            <div>
              <div class="activity-meta">
                <span class="act-author">👤 ${escapeHtml(item.author)}</span>
                <span class="act-module">${escapeHtml(item.moduleName)}</span>
                <span class="act-action">${escapeHtml(item.action)}</span>
              </div>
              <div class="act-detail">${escapeHtml(item.detail)}</div>
            </div>
            <div class="act-right">
              ${amtHtml}
              <div class="act-time">${escapeHtml(item.date)} ${escapeHtml(item.time)}</div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function openActivityModal() {
    if (B.isFactoryViewer(B.getSessionAuthor())) return;
    renderActivityList();
    $("activityModal").hidden = false;
  }

  // ──────────────────────────────
  // 실시간 클라우드 동기화 상태 & 저장/불러오기
  // ──────────────────────────────
  function refreshCloudStatusUI(statusObj) {
    const st = statusObj || (C ? C.getStatus() : { state: "local", message: "로컬 저장 중 · 클라우드 연결" });
    const state = st.state || "local";
    const msg = st.message || "로컬 저장 중 · 클라우드 연결";

    const homeBtn = $("homeCloudStatusBtn");
    const homeDot = $("homeCloudDot");
    const homeText = $("homeCloudStatusText");
    if (homeBtn) homeBtn.dataset.state = state;
    if (homeDot) homeDot.className = `cloud-dot dot-${state}`;
    if (homeText) {
      homeText.textContent =
        state === "local" && C && !C.isConfigured()
          ? "로컬 전용 · 클라우드 연결하기"
          : msg;
    }

    const wsBtn = $("wsCloudStatusBtn");
    const wsDot = $("wsCloudDot");
    const wsLabel = $("wsCloudLabel");
    if (wsBtn) wsBtn.dataset.state = state;
    if (wsDot) wsDot.className = `cloud-dot cloud-dot-sm dot-${state}`;
    if (wsLabel) {
      wsLabel.textContent =
        state === "connected"
          ? "실시간"
          : state === "syncing"
            ? "동기화중"
            : state === "error"
              ? "오류"
              : "클라우드";
    }

    const factoryBar = $("factoryLiveBar");
    const factoryDot = $("factoryCloudDot");
    const factoryText = $("factoryCloudText");
    const isFactoryOnly = Boolean(B.getSessionAuthor() && B.isFactoryViewer(B.getSessionAuthor()));
    if (factoryBar) {
      factoryBar.hidden = !(isFactoryOnly && C && C.isConfigured());
    }
    if (factoryDot) factoryDot.className = `cloud-dot dot-${state}`;
    if (factoryText) {
      factoryText.textContent =
        state === "connected"
          ? `실시간 자동 수신 중 · ${msg}`
          : state === "syncing"
            ? "최신 작업지시 확인 중..."
            : msg;
    }

    const modalBanner = $("cloudModalStatusBanner");
    const modalDot = $("cloudModalDot");
    const modalText = $("cloudModalStatusText");
    if (modalBanner) modalBanner.dataset.state = state;
    if (modalDot) modalDot.className = `cloud-dot dot-${state}`;
    if (modalText) modalText.textContent = msg;

    const v2Title = $("cloudV2Title");
    const v2Desc = $("cloudV2Desc");
    const v2Btn = $("btnCloudMigrateV2");
    if (v2Title && v2Desc && C) {
      if (st.v2Mode) {
        v2Title.textContent = "✅ V2 대용량 동기화 모드 활성 (수천 개 신상 대응 중)";
        v2Desc.innerHTML =
          "사진은 <strong>Supabase Storage(파일 저장소)</strong>에 분리 저장되고 디자인은 <strong>1건씩 증분 동기화</strong>되고 있습니다. 기존 사진이 남아 있으면 아래 버튼으로 일괄 분리할 수 있습니다.";
        if (v2Btn) v2Btn.textContent = "🔄 기존 사진 일괄 분리 & 동기화";
      } else {
        v2Title.textContent = "⚡ V2 대용량 모드 업그레이드 대기 (신상 수천 개 대비)";
        v2Desc.innerHTML =
          "아래 <strong>[📋 V2 SQL 복사]</strong>를 눌러 Supabase SQL Editor에서 <strong>1회만 Run</strong> 하시면, 즉시 사진이 Storage로 분리되어 수천 개 신상도 0.2초 만에 동기화됩니다.";
        if (v2Btn) v2Btn.textContent = "🚀 사진 Storage 분리 & 대용량 전환 실행";
      }
    }
  }

  async function handleManualSaveSync() {
    if (!C) return;
    if (B.isFactoryViewer(B.getSessionAuthor())) {
      showToast("공장 열람 전용 계정은 저장/수정을 할 수 없습니다.");
      return;
    }
    const res = await C.pushNow({ silent: false, createLocalCheckpoint: true });
    refreshHomeSummary();
    if (!$("backupModal").hidden) {
      renderLocalBackupsList();
      renderCloudBackupsList();
    }
    if (res.ok && !res.localOnly) {
      showToast("💾 전체 저장 · 실시간 동기화 & 백업 공간 자동 기록 완료!");
    } else if (res.ok && res.localOnly) {
      showToast("💾 이 컴퓨터에 안전 저장 완료! 다른 컴퓨터와 공유하려면 [클라우드 연결하기]를 눌러주세요.");
    } else {
      showToast(`⚠️ 저장 중 오류: ${res.error || "네트워크 상태를 확인해 주세요."}`);
    }
  }

  async function handleManualPullSync() {
    if (!C) return;
    if (!C.isConfigured()) {
      openCloudModal();
      showToast("먼저 클라우드를 1회 연결하면 다른 컴퓨터의 변경사항을 즉시 불러올 수 있습니다.");
      return;
    }
    const res = await C.pullNow({ silent: false, onlyIfNewer: false });
    refreshHomeSummary();
    if (res.ok && res.updated) {
      showToast(`🔄 '${res.updatedBy || "팀원"}'님이 저장한 최신 데이터를 불러왔습니다!`);
    } else if (res.ok && res.empty) {
      showToast("클라우드에 아직 저장된 데이터가 없습니다. [전체 저장]을 눌러 먼저 올려주세요.");
    } else if (res.ok) {
      showToast("✅ 이미 가장 최신 데이터 상태입니다.");
    } else {
      showToast(`⚠️ 최신 불러오기 실패: ${res.error || "네트워크 확인"}`);
    }
  }

  // ──────────────────────────────
  // 🛡️ 3중 안전 백업 공간 모달 (관리자 전용)
  // ──────────────────────────────
  function renderLocalBackupsList() {
    const container = $("localBackupList");
    if (!container || !C) return;
    const items = C.listLocalBackups();
    if (items.length === 0) {
      container.innerHTML = `<div class="backup-empty">저장된 브라우저 안전 백업이 아직 없습니다.<br />위 [브라우저 안전백업 저장] 또는 [전체 저장]을 누르면 자동 보관됩니다.</div>`;
      return;
    }
    container.innerHTML = items
      .map(
        (item) => `
          <div class="backup-row">
            <div class="backup-row-info">
              <div class="backup-row-label">${escapeHtml(item.label)}</div>
              <div class="backup-row-meta">
                <span>👤 ${escapeHtml(item.createdBy || "-")}</span>
                <span>🕒 ${escapeHtml(formatBackupDate(item.createdAt))}</span>
              </div>
            </div>
            <div class="backup-row-actions">
              <button type="button" class="btn-mini btn-mini-primary" data-restore-local="${escapeHtml(item.id)}">복원</button>
              <button type="button" class="btn-mini btn-mini-danger" data-delete-local="${escapeHtml(item.id)}">삭제</button>
            </div>
          </div>
        `
      )
      .join("");
  }

  async function renderCloudBackupsList() {
    const container = $("cloudBackupList");
    if (!container || !C) return;
    if (!C.isConfigured()) {
      container.innerHTML = `
        <div class="backup-empty">
          클라우드가 아직 연결되지 않았습니다.<br />
          클라우드를 연결하면 컴퓨터가 고장나도 안전하게 복원할 수 있는 <strong>영구 클라우드 백업 공간</strong>이 열립니다.<br />
          <button type="button" class="btn-primary btn-sm" style="margin-top:10px;" data-open-cloud-from-backup="1">☁️ 클라우드 연결하러 가기</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `<div class="backup-empty">클라우드 백업 목록 불러오는 중...</div>`;
    const res = await C.listCloudBackups();
    if (!res.ok) {
      container.innerHTML = `<div class="backup-empty">클라우드 백업 목록을 불러오지 못했습니다. (${escapeHtml(res.error || "네트워크 확인")})</div>`;
      return;
    }
    if (res.items.length === 0) {
      container.innerHTML = `<div class="backup-empty">클라우드 백업 공간이 비어 있습니다.<br />위 <strong>[☁️ 클라우드 백업 저장]</strong> 버튼을 눌러 첫 안전 백업을 만들어 두세요!</div>`;
      return;
    }
    container.innerHTML = res.items
      .map(
        (item) => `
          <div class="backup-row">
            <div class="backup-row-info">
              <div class="backup-row-label">${escapeHtml(item.label)}</div>
              <div class="backup-row-meta">
                <span>👤 ${escapeHtml(item.created_by || "-")}</span>
                <span>🕒 ${escapeHtml(formatBackupDate(item.created_at))}</span>
              </div>
            </div>
            <div class="backup-row-actions">
              <button type="button" class="btn-mini btn-mini-primary" data-restore-cloud="${escapeHtml(item.id)}" data-backup-label="${escapeHtml(item.label)}">복원</button>
              <button type="button" class="btn-mini btn-mini-danger" data-delete-cloud="${escapeHtml(item.id)}">삭제</button>
            </div>
          </div>
        `
      )
      .join("");
  }

  async function renderICloudBackupsList({ requestPermission = false } = {}) {
    const container = $("icloudBackupList");
    const tag = $("icloudFolderTag");
    if (!container || !C || typeof C.listICloudBackups !== "function") return;

    const res = await C.listICloudBackups({ requestPermission });
    if (!res.supported) {
      if (tag) tag.textContent = "Mac 자동 백업 & 파일 저장 지원";
      container.innerHTML = `
        <div class="backup-empty">
          현재 브라우저(Safari 등)에서는 보안상 폴더 직접 연결이 제한됩니다.<br />
          <strong>Chrome</strong>에서 열면 아이클라우드 폴더를 직접 연결할 수 있으며,<br />
          Mac에서는 <strong>30분마다 자동 + 바탕화면 [루미 →  아이클라우드 백업] 앱</strong>으로 아이클라우드(<code>LUMIE_아이클라우드_백업</code>)에 자동 저장됩니다!
        </div>
      `;
      return;
    }

    if (!res.connected) {
      if (tag) tag.textContent = "미연결 · 폴더 선택 1회로 연결";
      container.innerHTML = `
        <div class="backup-empty">
          아이클라우드 백업 폴더가 아직 브라우저에 연결되지 않았습니다.<br />
          오른쪽 위 <strong>[📁 아이클라우드 폴더 선택]</strong>을 눌러 <strong>iCloud Drive → LUMIE_아이클라우드_백업</strong> 폴더를 선택하시면<br />
          앞으로 클릭 한 번에 내 아이클라우드로 바로 저장·복원됩니다!
        </div>
      `;
      return;
    }

    if (tag) tag.textContent = `연결됨: ${res.folderName || "LUMIE_아이클라우드_백업"}`;

    if (res.needsPermission) {
      container.innerHTML = `
        <div class="backup-empty">
          <strong>${escapeHtml(res.folderName)}</strong> 폴더가 연결되어 있습니다.<br />
          보안 확인을 위해 아래 버튼을 한 번 누르면 아이클라우드 백업 목록이 열립니다.<br />
          <button type="button" class="btn-icloud btn-sm" style="margin-top:8px;" data-icloud-grant="1">🔓 아이클라우드 백업 목록 열기</button>
        </div>
      `;
      return;
    }

    if (!res.items || res.items.length === 0) {
      container.innerHTML = `
        <div class="backup-empty">
          <strong>${escapeHtml(res.folderName)}</strong> 폴더가 연결되었습니다!<br />
          위 <strong>[ 아이클라우드 저장]</strong> 버튼을 누르면 바로 아이클라우드에 백업 파일이 저장됩니다.
        </div>
      `;
      return;
    }

    container.innerHTML = res.items
      .map(
        (item) => `
          <div class="backup-row">
            <div class="backup-row-info">
              <div class="backup-row-label"> ${escapeHtml(item.name)}</div>
              <div class="backup-row-meta">
                <span>🕒 ${escapeHtml(formatBackupDate(item.lastModified))}</span>
                <span>📦 ${Math.max(1, Math.round((item.size || 0) / 1024))} KB</span>
              </div>
            </div>
            <div class="backup-row-actions">
              <button type="button" class="btn-mini btn-mini-primary" data-restore-icloud="${escapeHtml(item.name)}">복원</button>
            </div>
          </div>
        `
      )
      .join("");
  }

  function openBackupModal() {
    const sessionAuthor = B.getSessionAuthor();
    if (B.isFactoryViewer(sessionAuthor)) {
      showToast("공장 열람 전용 계정은 백업 공간에 접근할 수 없습니다.");
      return;
    }
    if (sessionAuthor !== BACKUP_OWNER) {
      pendingModuleAfterLogin = null;
      pendingActionAfterLogin = "backup";
      openPinLoginModal({
        targetAuthor: BACKUP_OWNER,
        lockedAuthor: BACKUP_OWNER,
        customBadge: "🛡️ 백업 공간 · 신인수 전용 인증",
        customTitle: "신인수 비밀번호 입력",
        customDesc:
          "'백업 공간' 조회 및 데이터 되돌리기(복원)는 '신인수' 비밀번호로 로그인해야 이용할 수 있습니다.",
      });
      return;
    }
    $("backupMemoInput").value = "";
    $("backupModal").hidden = false;
    renderICloudBackupsList();
    renderLocalBackupsList();
    renderCloudBackupsList();
  }

  // ──────────────────────────────
  // ☁️ 실시간 클라우드 동기화 연결 모달 (관리자 전용)
  // ──────────────────────────────
  function setCloudModalMsg(text, isOk = true) {
    const el = $("cloudConfigMessage");
    if (!el) return;
    if (!text) {
      el.hidden = true;
      return;
    }
    el.textContent = text;
    el.className = `cloud-msg-box ${isOk ? "ok" : "err"}`;
    el.hidden = false;
  }

  function refreshCloudInviteBox() {
    if (!C) return;
    const box = $("cloudInviteBox");
    const input = $("cloudInviteUrlInput");
    const guide = $("cloudGuideDetails");
    const configured = C.isConfigured();
    if (box) box.hidden = !configured;
    if (configured && input) {
      input.value = C.buildInviteUrl();
    }
    if (guide) {
      guide.open = !configured;
    }
  }

  function openCloudModal() {
    if (B.isFactoryViewer(B.getSessionAuthor())) {
      showToast("공장 열람 전용 계정은 클라우드 설정을 변경할 수 없습니다.");
      return;
    }
    if (!C) return;
    const cfg = C.getConfig();
    $("cloudUrlInput").value = cfg.url || "";
    $("cloudKeyInput").value = cfg.anonKey || "";
    $("cloudRoomInput").value = cfg.roomId || "lumie-main-workspace";
    $("cloudAutoSyncCheck").checked = cfg.autoSync !== false;
    $("cloudSetupSqlBlock").textContent = C.getSetupSql();
    setCloudModalMsg("");
    refreshCloudStatusUI();
    refreshCloudInviteBox();
    $("cloudModal").hidden = false;
    if (C && C.isConfigured() && typeof C.detectV2Capabilities === "function") {
      C.detectV2Capabilities(C.getConfig(), { force: true }).then(() => {
        refreshCloudStatusUI();
      });
    }
  }

  async function handleCloudConfigSubmit(e) {
    e.preventDefault();
    if (!C || B.isFactoryViewer(B.getSessionAuthor())) return;

    const nextCfg = {
      url: $("cloudUrlInput").value.trim(),
      anonKey: $("cloudKeyInput").value.trim(),
      roomId: $("cloudRoomInput").value.trim() || "lumie-main-workspace",
      autoSync: $("cloudAutoSyncCheck").checked,
    };

    const btn = $("btnCloudTestSave");
    btn.disabled = true;
    btn.textContent = "연결 확인 중...";
    setCloudModalMsg("");

    const test = await C.testConnection(nextCfg);
    btn.disabled = false;
    btn.textContent = "✅ 연결 테스트 및 저장";

    if (!test.ok) {
      setCloudModalMsg(test.error, false);
      return;
    }

    C.saveConfig(nextCfg);
    C.startPolling();
    refreshCloudInviteBox();

    if (test.hasRemoteData) {
      const pullFirst = window.confirm(
        "클라우드에 이미 저장된 팀 데이터가 있습니다!\n\n" +
          "[확인] 클라우드의 최신 데이터를 이 컴퓨터로 불러오기 (추천)\n" +
          "[취소] 현재 이 컴퓨터의 데이터를 클라우드에 덮어쓰기"
      );
      if (pullFirst) {
        const pr = await C.pullNow({ silent: false, onlyIfNewer: false });
        setCloudModalMsg(
          pr.ok
            ? "✅ 클라우드 연결 완료! 팀의 최신 데이터를 이 컴퓨터에 반영했습니다."
            : `연결은 되었으나 불러오기 실패: ${pr.error}`,
          pr.ok
        );
      } else {
        const sr = await C.pushNow({ silent: false, createLocalCheckpoint: true });
        setCloudModalMsg(
          sr.ok
            ? "✅ 클라우드 연결 완료! 현재 데이터를 클라우드에 업로드했습니다."
            : `연결은 되었으나 업로드 실패: ${sr.error}`,
          sr.ok
        );
      }
    } else {
      const sr = await C.pushNow({ silent: false, createLocalCheckpoint: true });
      setCloudModalMsg(
        sr.ok
          ? "✅ 클라우드 연결 및 첫 데이터 업로드 완료! 위 [원클릭 연결 링크]를 팀원·공장에 보내면 즉시 동기화됩니다."
          : `연결은 되었으나 업로드 실패: ${sr.error}`,
        sr.ok
      );
    }

    refreshCloudStatusUI();
    refreshHomeSummary();
  }

  // ──────────────────────────────
  // 이벤트 바인딩
  // ──────────────────────────────
  function bindEvents() {
    document.querySelectorAll(".menu-card[data-module]").forEach((btn) => {
      btn.addEventListener("click", () => {
        requestOpenModule(btn.dataset.module);
      });
    });

    $("wsHomeBtn").addEventListener("click", showHome);
    document.querySelectorAll(".ws-tab[data-nav]").forEach((tab) => {
      tab.addEventListener("click", () => {
        requestOpenModule(tab.dataset.nav);
      });
    });

    $("homeAuthorChip").addEventListener("click", () => {
      openPinLoginModal({ targetAuthor: B.getActiveAuthor() });
    });
    $("wsAuthorBtn").addEventListener("click", () => {
      openPinLoginModal({ targetAuthor: B.getActiveAuthor() });
    });

    const doLock = () => {
      B.logoutAuthor();
      showHome();
      showToast("작업자 화면이 잠겼습니다. 1~8번 입장 시 비밀번호가 필요합니다.");
    };
    $("homeLockBtn").addEventListener("click", doLock);
    $("wsLockBtn").addEventListener("click", doLock);

    $("homePinChangeBtn").addEventListener("click", openPinChangeModal);
    $("wsPinChangeBtn").addEventListener("click", openPinChangeModal);
    $("pinChangeForm").addEventListener("submit", handlePinChangeSubmit);

    $("homeActivityBtn").addEventListener("click", openActivityModal);
    $("wsActivityBtn").addEventListener("click", openActivityModal);
    $("activityFilterAuthor").addEventListener("change", renderActivityList);
    $("activityFilterModule").addEventListener("change", renderActivityList);

    // 저장 · 최신 불러오기 · 백업 공간 · 클라우드 연결 버튼 (메인 홈 + 워크스페이스 상단 바)
    $("homeSaveSyncBtn")?.addEventListener("click", handleManualSaveSync);
    $("wsSaveSyncBtn")?.addEventListener("click", handleManualSaveSync);
    $("homePullSyncBtn")?.addEventListener("click", handleManualPullSync);
    $("wsPullSyncBtn")?.addEventListener("click", handleManualPullSync);
    $("homeBackupBtn")?.addEventListener("click", openBackupModal);
    $("wsBackupBtn")?.addEventListener("click", openBackupModal);
    $("homeCloudStatusBtn")?.addEventListener("click", openCloudModal);
    $("wsCloudStatusBtn")?.addEventListener("click", openCloudModal);

    // 백업 공간 모달 내부 이벤트
    $("btnSaveICloudBackup")?.addEventListener("click", async () => {
      if (!C || typeof C.saveBackupToICloudFolder !== "function") return;
      const memo = $("backupMemoInput").value.trim();
      const res = await C.saveBackupToICloudFolder(memo);
      if (res.ok) {
        $("backupMemoInput").value = "";
        if (res.fallbackDownload) {
          showToast(` ${res.message}`);
        } else {
          showToast(` 아이클라우드 저장 완료: ${res.folderName}/${res.filename}`);
          renderICloudBackupsList();
        }
      } else if (!res.cancelled) {
        showToast(`⚠️ ${res.error || "아이클라우드 저장 실패"}`);
      }
    });

    $("btnConnectICloudFolder")?.addEventListener("click", async () => {
      if (!C || typeof C.connectICloudFolder !== "function") return;
      const res = await C.connectICloudFolder();
      if (res.ok) {
        showToast(` 아이클라우드 폴더(${res.name}) 연결 완료! 이제 클릭 한 번에 바로 저장됩니다.`);
        renderICloudBackupsList({ requestPermission: true });
      } else if (!res.cancelled) {
        showToast(`⚠️ ${res.error || "폴더 연결 실패"}`);
      }
    });

    $("btnRefreshICloudBackups")?.addEventListener("click", () => {
      renderICloudBackupsList({ requestPermission: true });
    });

    $("icloudBackupList")?.addEventListener("click", async (e) => {
      if (e.target.closest("[data-icloud-grant]")) {
        renderICloudBackupsList({ requestPermission: true });
        return;
      }
      const restoreBtn = e.target.closest("[data-restore-icloud]");
      if (restoreBtn && C) {
        const filename = restoreBtn.dataset.restoreIcloud;
        if (
          !window.confirm(
            `내 아이클라우드 백업 파일 '${filename}' 시점으로 1~8번 대시보드 전체를 복원할까요?\n(복원 직전 현재 상태는 브라우저 안전 백업에 자동 저장되며, 복원된 데이터는 다른 컴퓨터에도 즉시 반영됩니다)`
          )
        ) {
          return;
        }
        const res = await C.restoreFromICloudFile(filename);
        if (res.ok) {
          showToast(`✅ 아이클라우드 백업 '${res.filename}' 시점으로 전체 복원 완료!`);
          refreshHomeSummary();
          renderLocalBackupsList();
        } else {
          showToast(`⚠️ 복원 실패: ${res.error}`);
        }
      }
    });

    $("btnCreateCloudBackup")?.addEventListener("click", async () => {
      if (!C) return;
      if (!C.isConfigured()) {
        $("backupModal").hidden = true;
        openCloudModal();
        showToast("클라우드 백업 공간을 쓰려면 먼저 클라우드를 1회 연결해 주세요.");
        return;
      }
      const memo = $("backupMemoInput").value.trim();
      const res = await C.createCloudBackup(memo);
      if (res.ok) {
        $("backupMemoInput").value = "";
        showToast(`☁️ 클라우드 백업 저장 완료: ${res.label}`);
        renderCloudBackupsList();
      } else {
        showToast(`⚠️ 클라우드 백업 실패: ${res.error || "오류"}`);
      }
    });

    $("btnCreateLocalBackup")?.addEventListener("click", () => {
      if (!C) return;
      const memo = $("backupMemoInput").value.trim();
      const item = C.createLocalBackup(memo);
      if (item) {
        $("backupMemoInput").value = "";
        showToast(`💽 브라우저 안전 백업 저장 완료: ${item.label}`);
        renderLocalBackupsList();
      }
    });

    $("btnDownloadJsonBackup")?.addEventListener("click", () => {
      if (!C) return;
      const filename = C.downloadJsonBackup();
      if (filename) showToast(`📥 전체 백업 파일 다운로드 완료: ${filename}`);
    });

    $("btnTriggerJsonRestore")?.addEventListener("click", () => {
      $("jsonRestoreFileInput")?.click();
    });

    $("jsonRestoreFileInput")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !C) return;
      if (
        !window.confirm(
          `'${file.name}' 백업 파일로 1~8번 대시보드 전체 데이터를 복원할까요?\n(복원 직전 현재 상태는 자동으로 브라우저 안전 백업에 저장됩니다)`
        )
      ) {
        return;
      }
      const res = await C.restoreFromJsonFile(file);
      if (res.ok) {
        showToast(`✅ '${file.name}'에서 전체 데이터를 복원했습니다!`);
        refreshHomeSummary();
        renderLocalBackupsList();
      } else {
        showToast(`⚠️ 파일 복원 실패: ${res.error}`);
      }
    });

    $("btnRefreshCloudBackups")?.addEventListener("click", renderCloudBackupsList);

    $("cloudBackupList")?.addEventListener("click", async (e) => {
      if (e.target.closest("[data-open-cloud-from-backup]")) {
        $("backupModal").hidden = true;
        openCloudModal();
        return;
      }
      const restoreBtn = e.target.closest("[data-restore-cloud]");
      if (restoreBtn && C) {
        const id = restoreBtn.dataset.restoreCloud;
        const label = restoreBtn.dataset.backupLabel || "선택한 백업";
        if (
          !window.confirm(
            `클라우드 백업 '${label}' 시점으로 1~8번 대시보드 전체를 복원할까요?\n(복원 직전 현재 상태는 브라우저 안전 백업에 자동 저장되며, 복원된 데이터는 다른 컴퓨터에도 즉시 반영됩니다)`
          )
        ) {
          return;
        }
        const res = await C.restoreCloudBackup(id);
        if (res.ok) {
          showToast(`✅ 클라우드 백업 '${res.label}' 시점으로 복원 완료!`);
          refreshHomeSummary();
          renderLocalBackupsList();
        } else {
          showToast(`⚠️ 클라우드 백업 복원 실패: ${res.error}`);
        }
        return;
      }
      const delBtn = e.target.closest("[data-delete-cloud]");
      if (delBtn && C) {
        if (!window.confirm("이 클라우드 백업 스냅샷을 삭제할까요?")) return;
        const res = await C.deleteCloudBackup(delBtn.dataset.deleteCloud);
        if (res.ok) {
          showToast("클라우드 백업을 삭제했습니다.");
          renderCloudBackupsList();
        } else {
          showToast("클라우드 백업 삭제에 실패했습니다.");
        }
      }
    });

    $("localBackupList")?.addEventListener("click", async (e) => {
      const restoreBtn = e.target.closest("[data-restore-local]");
      if (restoreBtn && C) {
        if (
          !window.confirm(
            "선택한 브라우저 안전 백업 시점으로 1~8번 대시보드 전체를 복원할까요?\n(클라우드가 연결되어 있으면 다른 컴퓨터에도 함께 반영됩니다)"
          )
        ) {
          return;
        }
        const res = await C.restoreLocalBackup(restoreBtn.dataset.restoreLocal);
        if (res.ok) {
          showToast(`✅ 안전 백업 '${res.label}' 시점으로 복원 완료!`);
          refreshHomeSummary();
        } else {
          showToast(`⚠️ 복원 실패: ${res.error}`);
        }
        return;
      }
      const delBtn = e.target.closest("[data-delete-local]");
      if (delBtn && C) {
        if (!window.confirm("이 브라우저 안전 백업을 삭제할까요?")) return;
        C.deleteLocalBackup(delBtn.dataset.deleteLocal);
        renderLocalBackupsList();
        showToast("로컬 백업을 삭제했습니다.");
      }
    });

    // 클라우드 연결 모달 내부 이벤트
    $("cloudConfigForm")?.addEventListener("submit", handleCloudConfigSubmit);
    $("btnCloudPushNow")?.addEventListener("click", async () => {
      await handleManualSaveSync();
      refreshCloudStatusUI();
    });
    $("btnCloudPullNow")?.addEventListener("click", async () => {
      await handleManualPullSync();
      refreshCloudStatusUI();
    });
    $("btnCloudDisconnect")?.addEventListener("click", () => {
      if (!C) return;
      if (!window.confirm("이 기기의 클라우드 연결을 해제할까요? (클라우드에 보관된 데이터와 백업은 삭제되지 않습니다)")) return;
      C.disconnect();
      refreshCloudInviteBox();
      refreshCloudStatusUI();
      setCloudModalMsg("클라우드 연결이 해제되었습니다. (로컬 저장 모드)", true);
      showToast("클라우드 연결이 해제되었습니다.");
    });

    $("btnCopyInviteUrl")?.addEventListener("click", async () => {
      const val = $("cloudInviteUrlInput")?.value;
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast("🔗 원클릭 연결 링크 복사 완료! 카카오톡·위챗으로 팀원·공장에 보내주세요.");
      } catch {
        $("cloudInviteUrlInput").select();
        document.execCommand("copy");
        showToast("🔗 원클릭 연결 링크가 복사되었습니다.");
      }
    });

    const copyV2SqlHandler = async () => {
      if (!C) return;
      const sql = C.getSetupSql();
      try {
        await navigator.clipboard.writeText(sql);
        showToast("📋 V2 대용량 SQL이 복사되었습니다! Supabase SQL Editor에 붙여넣고 Run을 1회 눌러주세요.");
      } catch {
        showToast("복사에 실패했습니다. 아래 SQL 박스를 직접 드래그해 복사해 주세요.");
      }
    };
    $("btnCopySetupSql")?.addEventListener("click", copyV2SqlHandler);
    $("btnCopyV2SqlTop")?.addEventListener("click", copyV2SqlHandler);

    $("btnCloudMigrateV2")?.addEventListener("click", async () => {
      if (!C || typeof C.migrateToV2Now !== "function") return;
      const btn = $("btnCloudMigrateV2");
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "⏳ 사진 분리 및 대용량 전환 중...";
      setCloudModalMsg("");
      const res = await C.migrateToV2Now();
      btn.disabled = false;
      btn.textContent = origText;
      refreshCloudStatusUI();
      refreshHomeSummary();
      if (res.ok) {
        const note = res.migratedPhotos > 0 ? ` (사진 ${res.migratedPhotos}장 Storage 분리 완료!)` : "";
        setCloudModalMsg(`✅ V2 대용량 모드 전환 및 동기화 완료!${note}`, true);
        showToast(`🚀 V2 대용량 전환 완료!${note}`);
      } else {
        setCloudModalMsg(res.error || "전환에 실패했습니다.", false);
        showToast(`⚠️ ${res.error || "전환 실패"}`);
      }
    });

    $("pinLoginCloseBtn").addEventListener("click", closePinLoginModal);
    $("pinLoginCancelBtn").addEventListener("click", closePinLoginModal);
    $("pinLoginForm").addEventListener("submit", handlePinLoginSubmit);

    document.querySelectorAll("#pinAuthorGrid .pin-author-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (pinModalLockedAuthor && btn.dataset.pinAuthor !== pinModalLockedAuthor) {
          showToast(`이 기능은 '${pinModalLockedAuthor}' 계정 비밀번호로만 입장할 수 있습니다.`);
          return;
        }
        pinTargetAuthor = btn.dataset.pinAuthor;
        const usernameInput = $("pinLoginUsername");
        if (usernameInput) usernameInput.value = pinTargetAuthor;
        updatePinAuthorBtns();
        $("pinLoginDesc").textContent =
          pinTargetAuthor === B.FACTORY_VIEWER
            ? "'공장' 계정은 5번 공장 발주 대시보드의 디자인별 공장 작업내역만 열람할 수 있습니다 (수정 불가)."
            : "본인 이름을 선택하고 비밀번호(영문·숫자 4~20자)를 입력하면, 1~8번 모든 작업 행위에 작업자 이름이 자동으로 표시됩니다.";
        $("pinLoginError").hidden = true;
        $("pinLoginInput").value = "";
        updatePinDots();
        $("pinLoginInput").focus();
      });
    });

    // iCloud 암호 자동완성으로 계정 이름이 채워지면 해당 작업자 버튼을 자동 선택
    const syncAuthorFromUsernameInput = (e) => {
      const val = String(e.target.value || "").trim();
      if (!val) return;
      const matched = B.AUTHORS.find((a) => val === a || val.includes(a));
      if (matched && (!pinModalLockedAuthor || matched === pinModalLockedAuthor)) {
        pinTargetAuthor = matched;
        updatePinAuthorBtns();
      }
    };
    $("pinLoginUsername")?.addEventListener("input", syncAuthorFromUsernameInput);
    $("pinLoginUsername")?.addEventListener("change", syncAuthorFromUsernameInput);

    $("pinChangeAuthor")?.addEventListener("change", (e) => {
      const changeUser = $("pinChangeUsername");
      if (changeUser) changeUser.value = e.target.value;
    });

    $("pinLoginInput").addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
      $("pinLoginError").hidden = true;
      updatePinDots();
    });

    $("pinLoginToggleVisBtn")?.addEventListener("click", () => {
      const input = $("pinLoginInput");
      const btn = $("pinLoginToggleVisBtn");
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "🙈" : "👁️";
      input.focus();
    });

    ["pinCurrentInput", "pinNewInput", "pinConfirmInput"].forEach((id) => {
      $(id)?.addEventListener("input", (e) => {
        e.target.value = e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
        $("pinChangeError").hidden = true;
      });
    });

    $("pinChangeShowToggle")?.addEventListener("change", (e) => {
      const nextType = e.target.checked ? "text" : "password";
      ["pinCurrentInput", "pinNewInput", "pinConfirmInput"].forEach((id) => {
        const el = $(id);
        if (el) el.type = nextType;
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.closeModal;
        if ($(id)) $(id).hidden = true;
      });
    });

    document.querySelectorAll(".lumie-modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          if (backdrop.id === "pinLoginModal") closePinLoginModal();
          else backdrop.hidden = true;
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closePinLoginModal();
        $("pinChangeModal").hidden = true;
        $("activityModal").hidden = true;
        if ($("backupModal")) $("backupModal").hidden = true;
        if ($("cloudModal")) $("cloudModal").hidden = true;
      }
    });

    window.addEventListener("lumie:event", (e) => {
      const msg = e.detail;
      if (!msg) return;
      if (msg.type === "lumie:navigate" && msg.moduleId) {
        requestOpenModule(msg.moduleId);
      } else if (msg.type === "lumie:request-author-switch") {
        openPinLoginModal({ targetAuthor: B.getActiveAuthor() });
      } else if (msg.type === "lumie:cloud-status") {
        refreshCloudStatusUI(msg.status);
      } else if (msg.type === "lumie:cloud-pulled") {
        refreshAuthUI();
        refreshHomeSummary();
        if (!$("activityModal").hidden) renderActivityList();
        if (msg.reason === "cloud-pulled") {
          showToast(`🔄 '${msg.author || "다른 기기"}'님이 저장한 최신 변경사항이 실시간 반영되었습니다!`);
        }
      } else if (
        msg.type === "lumie:new-arrivals-updated" ||
        msg.type === "lumie:store-ledger-updated" ||
        msg.type === "lumie:partnership-updated" ||
        msg.type === "lumie:factory-updated" ||
        msg.type === "lumie:inventory-updated" ||
        msg.type === "lumie:activity-updated" ||
        msg.type === "lumie:author-changed" ||
        msg.type === "lumie:order-updated"
      ) {
        refreshAuthUI();
        refreshHomeSummary();
        if (!$("activityModal").hidden) renderActivityList();
      }
    });

    window.addEventListener("storage", () => {
      refreshHomeSummary();
    });
  }

  // 초기화
  if (typeof B.ensureNewArrivalsState === "function") B.ensureNewArrivalsState();
  B.ensureStoreLedgerState();
  B.ensureFactoryState();
  B.syncStorePaymentsToPartnership();
  bindEvents();
  refreshAuthUI();
  refreshHomeSummary();
  refreshCloudStatusUI();
})();
