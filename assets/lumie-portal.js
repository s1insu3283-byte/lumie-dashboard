(() => {
  "use strict";

  const B = window.LumieBridge;
  if (!B) return;

  const MODULE_PATHS = {
    order: "modules/order/index.html",
    "store-ledger": "modules/store-ledger/index.html",
    partnership: "modules/partnership/index.html",
    factory: "modules/factory/index.html",
    strategy: "modules/strategy/index.html",
    checklist: "modules/checklist/index.html",
  };

  const MODULE_TITLES = {
    order: "1. 발주 대시보드",
    "store-ledger": "2. 매장별 입출금",
    partnership: "3. 자금관리",
    factory: "4. 공장 발주 대시보드",
    strategy: "5. 사업전략 보고서",
    checklist: "6. 수출 체크리스트",
  };

  let activeModule = null;
  let pendingModuleAfterLogin = null;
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
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
        ? "공장 전용(열람 전용) 모드 · 4번 공장 발주 대시보드의 디자인별 공장 작업내역만 확인할 수 있습니다."
        : "발주 · 매장 입출금 · 자금관리 · 공장 발주 · 사업전략 · 수출 체크리스트를 하나로";
    }

    const factoryDesc = $("desc-factory");
    if (factoryDesc) {
      factoryDesc.textContent = isFactoryOnly
        ? "디자인을 클릭하면 해당 디자인의 공장 작업내역만 깔끔하게 확인할 수 있습니다 (열람 전용)"
        : "1번 발주 매장·디자인·색상별 수량 자동 연동, 선착순 작업 체크 및 일별 공장 발주서 관리";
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
      $("stat-order").textContent = `매장 ${s.orderStoreCount}개 · 발주 ${s.orderCount}건`;
      $("stat-ledger").textContent = `매장 ${s.ledgerStoreCount}개 · 미수금 ${B.formatMoney(s.totalUnpaid)}`;
      $("stat-fund").textContent = `잔여 유보금 ${B.formatMoney(s.remainingReserve)}`;
      $("homeActivityCount").textContent = String(s.activityCount);
      $("stat-factory").textContent = `디자인 ${s.factoryDesignCount}개 · 미작업 ${s.factoryRemainQty.toLocaleString("ko-KR")}장`;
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
      showToast("'공장' 작업자는 4번 공장 발주 대시보드(열람 전용)만 이용할 수 있습니다.");
      moduleId = "factory";
    }

    if (moduleId === "partnership") {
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
      showToast("'공장' 작업자는 4번 공장 발주 대시보드(열람 전용)만 이용할 수 있습니다.");
      openModuleDirect("factory");
      return;
    }
    openModuleDirect(moduleId);
  }

  // ──────────────────────────────
  // 통합 PIN 로그인 모달 (작업자 4명)
  // ──────────────────────────────
  function updatePinDots() {
    const len = $("pinLoginInput").value.length;
    document.querySelectorAll("#pinDots .pin-dot").forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < len);
    });
  }

  function updatePinAuthorBtns() {
    document.querySelectorAll("#pinAuthorGrid .pin-author-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pinAuthor === pinTargetAuthor);
    });
  }

  function showPinError(elId, msg, shake = false) {
    const err = $(elId);
    err.textContent = msg;
    err.hidden = false;
    if (shake) {
      const dots = $("pinDots");
      dots.classList.remove("shake");
      void dots.offsetWidth;
      dots.classList.add("shake");
    }
  }

  function openPinLoginModal({ targetAuthor = B.getActiveAuthor(), moduleId = null } = {}) {
    pinTargetAuthor = B.normalizeAuthor(targetAuthor);
    const modTitle = moduleId ? MODULE_TITLES[moduleId] : null;

    $("pinTargetModuleBadge").textContent = modTitle
      ? `${modTitle} 입장 인증`
      : "LUMIE 통합 작업자 인증";
    $("pinLoginTitle").textContent = modTitle
      ? `${modTitle} · 작업자 로그인`
      : "작업자 선택 및 비밀번호 입력";
    $("pinLoginDesc").textContent =
      pinTargetAuthor === B.FACTORY_VIEWER
        ? "'공장' 계정은 4번 공장 발주 대시보드의 디자인별 공장 작업내역만 열람할 수 있습니다 (수정 불가)."
        : "본인 이름을 선택하고 4자리 비밀번호를 입력하면, 1~6번 모든 작업 행위에 작업자 이름이 자동으로 표시됩니다.";

    $("pinLoginInput").value = "";
    $("pinLoginError").hidden = true;
    updatePinAuthorBtns();
    updatePinDots();
    $("pinLoginModal").hidden = false;
    setTimeout(() => $("pinLoginInput").focus(), 40);
  }

  function closePinLoginModal() {
    $("pinLoginModal").hidden = true;
    pendingModuleAfterLogin = null;
  }

  function handlePinLoginSubmit(e) {
    e.preventDefault();
    const input = $("pinLoginInput");
    const pin = input.value.trim();

    if (!B.isValidPin(pin)) {
      showPinError("pinLoginError", "비밀번호는 숫자 4자리로 입력해 주세요.", true);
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
    const nextMod = pendingModuleAfterLogin;
    closePinLoginModal();
    refreshAuthUI();
    refreshHomeSummary();

    if (B.isFactoryViewer(loggedInAuthor)) {
      // 공장 전용 계정 로그인 시: 다른 대시보드는 차단하고 즉시 4번 공장 발주(열람전용)로 이동
      if (nextMod && nextMod !== "factory") {
        showToast("'공장' 계정은 4번 공장 발주 대시보드(열람 전용)만 접근할 수 있어 바로 이동합니다.");
      } else {
        showToast("'공장(열람전용)'으로 로그인되었습니다.");
      }
      openModuleDirect("factory");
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
    $("pinCurrentInput").value = "";
    $("pinNewInput").value = "";
    $("pinConfirmInput").value = "";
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
      container.innerHTML = `<div class="activity-empty">조건에 맞는 작업 이력이 아직 없습니다.<br />1~6번 대시보드에서 작업하면 작업자 이름과 함께 자동 기록됩니다.</div>`;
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
      showToast("작업자 화면이 잠겼습니다. 1~6번 입장 시 비밀번호가 필요합니다.");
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

    $("pinLoginCloseBtn").addEventListener("click", closePinLoginModal);
    $("pinLoginCancelBtn").addEventListener("click", closePinLoginModal);
    $("pinLoginForm").addEventListener("submit", handlePinLoginSubmit);

    document.querySelectorAll("#pinAuthorGrid .pin-author-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        pinTargetAuthor = btn.dataset.pinAuthor;
        updatePinAuthorBtns();
        $("pinLoginDesc").textContent =
          pinTargetAuthor === B.FACTORY_VIEWER
            ? "'공장' 계정은 4번 공장 발주 대시보드의 디자인별 공장 작업내역만 열람할 수 있습니다 (수정 불가)."
            : "본인 이름을 선택하고 4자리 비밀번호를 입력하면, 1~6번 모든 작업 행위에 작업자 이름이 자동으로 표시됩니다.";
        $("pinLoginError").hidden = true;
        $("pinLoginInput").value = "";
        updatePinDots();
        $("pinLoginInput").focus();
      });
    });

    $("pinLoginInput").addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 4);
      $("pinLoginError").hidden = true;
      updatePinDots();
    });

    $("pinKeypad").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-key]");
      if (!btn) return;
      const key = btn.dataset.key;
      const input = $("pinLoginInput");
      $("pinLoginError").hidden = true;
      if (key === "clear") {
        input.value = "";
      } else if (key === "back") {
        input.value = input.value.slice(0, -1);
      } else if (input.value.length < 4) {
        input.value += key;
      }
      updatePinDots();
      if (input.value.length === 4) {
        setTimeout(() => {
          if ($("pinLoginInput").value.length === 4 && !$("pinLoginModal").hidden) {
            $("pinLoginForm").requestSubmit();
          }
        }, 90);
      }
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
      }
    });

    window.addEventListener("lumie:event", (e) => {
      const msg = e.detail;
      if (!msg) return;
      if (msg.type === "lumie:navigate" && msg.moduleId) {
        requestOpenModule(msg.moduleId);
      } else if (msg.type === "lumie:request-author-switch") {
        openPinLoginModal({ targetAuthor: B.getActiveAuthor() });
      } else if (
        msg.type === "lumie:store-ledger-updated" ||
        msg.type === "lumie:partnership-updated" ||
        msg.type === "lumie:factory-updated" ||
        msg.type === "lumie:activity-updated" ||
        msg.type === "lumie:author-changed"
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
  B.ensureStoreLedgerState();
  B.ensureFactoryState();
  B.syncStorePaymentsToPartnership();
  bindEvents();
  refreshAuthUI();
  refreshHomeSummary();
})();
