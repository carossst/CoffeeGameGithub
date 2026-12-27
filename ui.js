// ui.js v2.0 - Quiz UI
// UI-only: rendering, accessibility, interactions (V2 RUN)

void function () {
  "use strict";


  const ENUMS = window.WT_ENUMS;
  if (!ENUMS || !ENUMS.UI_STATES || !ENUMS.GAME_MODES) {
    throw new Error("WT_ENUMS missing or invalid (UI_STATES / GAME_MODES)");
  }

  const STATES = ENUMS.UI_STATES;
  const MODES = ENUMS.GAME_MODES;

  if (!window.WT_CONFIG || !window.WT_WORDING) {
    throw new Error("WT_CONFIG or WT_WORDING missing");
  }

  // Module-scoped guard: prevents ReferenceError if any code path references `premium` without a local declaration.
  // Refreshed at the start of each render() from StorageManager (single source of truth).
  let premium = false;


  // ============================================
  // Helpers
  // ============================================
  function el(id) {
    const node = document.getElementById(id);
    if (!node) {
      throw new Error("UI element missing: #" + id);
    }
    return node;
  }
  // Contract:
  // - Device-only UI flags are persisted through StorageManager helpers.
  // - UI must not read/write localStorage directly for these flags.
  // - All other persistence (runs, stats, economy, post-completion, etc.) is owned by StorageManager.

  // Decode HTML entities (for obfuscated emails like "bonjour&#64;...")
  function decodeHtmlEntities(str) {
    const s = String(str || "").trim();
    if (!s) return "";
    try {
      const el = document.createElement("textarea");
      el.innerHTML = s;
      return String(el.value || "").trim();
    } catch (_) {
      throw new Error("decodeHtmlEntities failed");
    }
  }


  function hasSolvedSecretChestHint(storage) {
    if (!storage || typeof storage.hasSolvedSecretChestHint !== "function") return false;
    try { return storage.hasSolvedSecretChestHint() === true; } catch (_) { return false; }
  }

  function markSolvedSecretChestHint(storage) {
    if (!storage || typeof storage.markSolvedSecretChestHint !== "function") return;
    try { storage.markSolvedSecretChestHint(); } catch (_) { }
  }

  function hasShownSecretChestWelcome(storage) {
    if (!storage || typeof storage.hasShownSecretChestWelcome !== "function") return false;
    try { return storage.hasShownSecretChestWelcome() === true; } catch (_) { return false; }
  }

  function markShownSecretChestWelcome(storage) {
    if (!storage || typeof storage.markShownSecretChestWelcome !== "function") return;
    try { storage.markShownSecretChestWelcome(); } catch (_) { }
  }

  function hasSeenFirstRunFraming(storage) {
    if (!storage || typeof storage.hasSeenFirstRunFraming !== "function") return false;
    try { return storage.hasSeenFirstRunFraming() === true; } catch (_) { return false; }
  }

  function markSeenFirstRunFraming(storage) {
    if (!storage || typeof storage.markSeenFirstRunFraming !== "function") return;
    try { storage.markSeenFirstRunFraming(); } catch (_) { }
  }

  // Stats sharing prompt stage:
  // UI must NOT write localStorage directly (StorageManager owns persistence).
  function getStatsSharingPromptStage(storage) {
    if (!storage || typeof storage.getStatsSharingPromptStage !== "function") {
      throw new Error("StorageManager.getStatsSharingPromptStage missing");
    }
    try { return storage.getStatsSharingPromptStage(); } catch (_) { return -1; }
  }

  function setStatsSharingPromptStage(storage, stageIndex) {
    if (!storage || typeof storage.setStatsSharingPromptStage !== "function") return;
    try { storage.setStatsSharingPromptStage(stageIndex); } catch (_) { }
  }

  function getStatsSharingPromptFlags(storage) {
    if (!storage || typeof storage.getStatsSharingPromptFlags !== "function") {
      throw new Error("StorageManager.getStatsSharingPromptFlags missing");
    }
    try { return storage.getStatsSharingPromptFlags(); } catch (_) { return 0; }
  }

  function setStatsSharingPromptFlags(storage, flags) {
    if (!storage || typeof storage.setStatsSharingPromptFlags !== "function") return;
    try { storage.setStatsSharingPromptFlags(flags); } catch (_) { }
  }

  function markStatsSharingPromptFlag(storage, flagBit) {
    if (!storage || typeof storage.markStatsSharingPromptFlag !== "function") return;
    try { storage.markStatsSharingPromptFlag(flagBit); } catch (_) { }
  }

  function getStatsSharingSnoozeUntilRunCompletes(storage) {
    if (!storage || typeof storage.getStatsSharingSnoozeUntilRunCompletes !== "function") {
      throw new Error("StorageManager.getStatsSharingSnoozeUntilRunCompletes missing");
    }
    try { return storage.getStatsSharingSnoozeUntilRunCompletes(); } catch (_) { return 0; }
  }

  function snoozeStatsSharingPromptNextEnd(storage) {
    if (!storage || typeof storage.snoozeStatsSharingPromptNextEnd !== "function") return;
    try { storage.snoozeStatsSharingPromptNextEnd(); } catch (_) { }
  }



  const escapeHtml = window.WT_UTILS.escapeHtml;

  function clampInt(n, min, max) {
    const x = Number(n);
    if (!Number.isFinite(x)) return min;
    const v = Math.floor(x);
    return Math.min(max, Math.max(min, v));
  }

  function clampNonNegativeInt(n) {
    const x = Number(n);
    if (!Number.isFinite(x)) return 0;
    return Math.max(0, Math.floor(x));
  }

  function formatCents(cents, currency) {
    const n = Number(cents);
    if (!Number.isFinite(n)) return "";
    const dollars = (n / 100).toFixed(2);
    if (currency === "USD") return `$${dollars}`;
    return `${dollars} ${currency}`;
  }

  function mmss(ms) {
    const t = Math.max(0, Math.floor(Number(ms || 0) / 1000));
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function isOnline() {
    return navigator.onLine !== false;
  }
  function fillTemplate(str, vars) {
    let out = String(str || "");
    const v = (vars && typeof vars === "object") ? vars : {};
    for (const k in v) {
      out = out.replaceAll(`{${k}}`, String(v[k]));
    }
    return out;
  }

  function generateRunUuid() {
    try {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return String(crypto.randomUUID());
      }
    } catch (_) {
      /* fall through */
    }
    const rand = Math.random().toString(36).slice(2, 10);
    return `run-${Date.now().toString(36)}-${rand}`;
  }

  // Leaderboard content version: what POST /score is validated against.
  // Must match leaderboard-worker/src/content-key.js (LEADERBOARD_CONTENT_VERSION)
  // — enforced by tests/leaderboard-content-contract.test.js.
  function getLeaderboardContentVersion(cfg) {
    const contentVersion = String(
      cfg?.leaderboard?.contentVersion || ""
    ).trim();
    if (contentVersion) return contentVersion;
    const version = String(cfg?.version || "").trim();
    return version || "unknown";
  }

  function getMomentumMeterState(cfg, streak, modeNow, currentLevel) {
    const mm = (cfg?.ui?.momentumMeter && typeof cfg.ui.momentumMeter === "object")
      ? cfg.ui.momentumMeter
      : null;

    if (!mm || mm.enabled !== true) return null;
    if (String(mm.mode || "").trim() !== String(modeNow || "").trim()) return null;

    const segments = Number(mm.segments);
    if (!Number.isFinite(segments) || Math.floor(segments) !== 4) return null;

    const th = (mm.thresholds && typeof mm.thresholds === "object") ? mm.thresholds : null;
    if (!th) return null;

    const s1 = Number(th.s1);
    const s2 = Number(th.s2);
    const s3 = Number(th.s3);
    const s4 = Number(th.s4);

    const ok =
      Number.isFinite(s1) &&
      Number.isFinite(s2) &&
      Number.isFinite(s3) &&
      Number.isFinite(s4);

    if (!ok) return null;

    const safeStreak = clampInt(streak, 0, 9999);
    const safeLevel = clampInt(currentLevel, 0, 4);

    let target = 0;
    if (safeStreak >= s1) target = 1;
    if (safeStreak >= s2) target = 2;
    if (safeStreak >= s3) target = 3;
    if (safeStreak >= s4) target = 4;


    return {
      target,
      filled: Math.max(target, safeLevel),
      segments: 4,
      streak: safeStreak,
      overflow: Math.max(0, safeStreak - 4)
    };
  }


  function getRunVerdictKeyFromScore(cfg, scoreFP) {
    const n = Number(scoreFP);
    if (!Number.isFinite(n)) return "none";

    const th = (cfg && cfg.routing && typeof cfg.routing.runScoreThresholds === "object")
      ? cfg.routing.runScoreThresholds
      : null;

    if (!th) return "none";

    const start = Number(th.start);
    const building = Number(th.building);
    const strong = Number(th.strong);
    const elite = Number(th.elite);
    const legendary = Number(th.legendary);

    if (Number.isFinite(legendary) && n >= legendary) return "legendary";
    if (Number.isFinite(elite) && n >= elite) return "elite";
    if (Number.isFinite(strong) && n >= strong) return "strong";
    if (Number.isFinite(building) && n >= building) return "building";
    if (Number.isFinite(start) && n >= start) return "start";

    return "none";
  }

  function extractTermsFromItem(item) {
    const it = item && typeof item === "object" ? item : {};
    return {
      termEn: String(it.termEn || "").trim(),
      correctAnswer: (it.correctAnswer === true || it.correctAnswer === false) ? it.correctAnswer : null,
      explanationShort: String(it.explanationShort || it.explanation || "").trim()
    };
  }

  function extractTagsFromItem(item) {
    const it = item && typeof item === "object" ? item : {};

    if (Array.isArray(it.tags)) {
      return it.tags
        .map(x => String(x || "").trim())
        .filter(Boolean);
    }

    const singleTag = String(it.tag || "").trim();
    return singleTag ? [singleTag] : [];
  }

  function formatExplanationForDisplay(raw, cfg, termEn) {
    const s = String(raw || "").trim();
    if (!s) return "";

    const ed = (cfg?.ui?.explanationDisplay && typeof cfg.ui.explanationDisplay === "object")
      ? cfg.ui.explanationDisplay
      : null;

    if (!ed || ed.enabled !== true) return escapeHtml(s);

    const maxLines = clampInt(Number(ed.maxLines), 1, 4);
    const src = String(ed.splitRegex || "").trim();
    if (!src) return escapeHtml(s);

    let r = null;
    try { r = new RegExp(src); } catch (_) { r = null; }
    if (!r) return escapeHtml(s);

    const lines = [];
    let rest = s;

    while (lines.length < (maxLines - 1)) {
      r.lastIndex = 0;
      const m = r.exec(rest);
      if (!m || typeof m.index !== "number") break;

      const cutAt = m.index + String(m[0] || "").length;
      const a = rest.slice(0, cutAt).trim();
      const b = rest.slice(cutAt).trim();

      if (!a || !b) break;

      lines.push(a);
      rest = b;
    }

    lines.push(rest);

    let out = lines.map(x => escapeHtml(String(x || "").trim())).join("<br>");

    const en = String(termEn || "").trim();

    if (en) {
      const enEsc = escapeHtml(en);
      out = out.replaceAll(enEsc, `<strong>${enEsc}</strong>`);
    }

    return out;
  }


  function renderBrandingRow(config, showText, forceNoLink) {
    const logoUrl = String(config?.identity?.uiLogoUrl || "").trim();
    const appName = String(config?.identity?.appName || "").trim();

    if (!logoUrl) return "";

    const modifier = showText ? "" : " wt-branding--logo-only";
    const nameHtml = showText
      ? `<span class="wt-branding-name">${escapeHtml(appName)}</span>`
      : "";

    const inner = `
      <img src="${escapeHtml(logoUrl)}" alt="" class="wt-branding-logo" />
      ${nameHtml}
    `;

    // Option A (product): branding always routes to LANDING (internal), never to an external URL.
    // Uses existing delegated action: data-action="go-home".
    if (forceNoLink !== true) {
      return `
        <a class="wt-branding${modifier}" href="#home" data-action="go-home" aria-label="${escapeHtml(appName)}">
          ${inner}
        </a>
      `;
    }

    return `
      <div class="wt-branding${modifier}">
        ${inner}
      </div>
    `;
  }

  function renderIcon(name, options) {
    if (!window.WT_ICONS || typeof window.WT_ICONS.renderIcon !== "function") return "";
    return window.WT_ICONS.renderIcon(name, options);
  }

  function renderTextWithStrong(value) {
    const text = String(value || "");
    if (!text) return "";

    return text
      .split(/(\*\*[^*]+\*\*)/g)
      .filter(Boolean)
      .map((part) => {
        if (/^\*\*[^*]+\*\*$/.test(part)) {
          return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
        }
        return escapeHtml(part);
      })
      .join("");
  }




  // Mobile-first: tap-to-continue only on touch-like devices (coarse pointer)
  function shouldTapToContinue() {
    try {
      return window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    } catch (_) {
      return false;
    }
  }
  // ============================================
  // Toast
  // ============================================

  const UI_TIMING_LIMITS = Object.freeze({
    delayMsMax: 4000,
    durationMsMin: 200,
    durationMsMax: 5000,
    pulseMsMax: 4000
  });

  let toastShowTimer = null;
  let toastHideTimer = null;

  // Gameplay overlay scheduling (centered, like chance-lost / run-start)
  // Dedicated timer to avoid collisions with normal toasts.
  let gameplayOverlayShowTimer = null;

  function applyToastVariantClass(node, variant) {
    if (!node) return;
    node.classList.remove("wt-toast--info", "wt-toast--success", "wt-toast--danger");

    const v = String(variant || "").trim();
    if (v === "info") node.classList.add("wt-toast--info");
    else if (v === "success") node.classList.add("wt-toast--success");
    else if (v === "danger") node.classList.add("wt-toast--danger");
  }

  function showToast(message, opts) {
    const node = el("toast");
    if (!node) return;

    const text = String(message || "").trim();
    if (!text) return;

    // Nettoie un éventuel "show" en attente pour éviter des toasts fantômes
    if (toastShowTimer) clearTimeout(toastShowTimer);
    toastShowTimer = null;

    const o = (opts && typeof opts === "object") ? opts : null;
    const durationMs = o ? Number(o.durationMs) : NaN;

    // No silent fallback: if duration isn't valid, we don't show a toast.
    if (!Number.isFinite(durationMs) || durationMs < UI_TIMING_LIMITS.durationMsMin || durationMs > UI_TIMING_LIMITS.durationMsMax) return;
    node.textContent = text;
    applyToastVariantClass(node, o ? o.variant : "");

    // Contract: CSS owns visibility via .wt-toast--visible
    node.classList.add("wt-toast--visible");

    if (toastHideTimer) clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => {
      node.classList.remove("wt-toast--visible");
    }, Math.floor(durationMs));
  }




  function cancelScheduledToast(opts) {
    const o = (opts && typeof opts === "object") ? opts : null;
    const keepChanceOverlayVisible = !!(o && o.keepChanceOverlayVisible === true);

    if (toastShowTimer) clearTimeout(toastShowTimer);
    toastShowTimer = null;

    if (toastHideTimer) clearTimeout(toastHideTimer);
    toastHideTimer = null;

    if (gameplayOverlayShowTimer) clearTimeout(gameplayOverlayShowTimer);
    gameplayOverlayShowTimer = null;

    // Prevent transient overlays from surviving a state change.
    hideGameplayOverlay();
    hideRunStartOverlay();

    if (!keepChanceOverlayVisible) {
      hideChanceLostOverlay();
    }
  }

  function cleanupPlayingExit(ui, opts) {
    const o = (opts && typeof opts === "object") ? opts : null;
    const keepChanceOverlayVisible = !!(o && o.keepChanceOverlayVisible === true);

    cancelScheduledToast({ keepChanceOverlayVisible });

    if (keepChanceOverlayVisible) {
      if (chanceLostOverlayTimer) {
        clearTimeout(chanceLostOverlayTimer);
        chanceLostOverlayTimer = null;
      }
    } else {
      hideChanceLostOverlay();
    }

    if (ui && ui._beforeUnloadHandler) {
      window.removeEventListener("beforeunload", ui._beforeUnloadHandler);
      ui._beforeUnloadHandler = null;
    }

    try {
      if (ui && typeof ui._secretBonusFallCleanup === "function") {
        ui._secretBonusFallCleanup();
      }
    } catch (_) { /* silent */ }

    if (ui && ui._runtime) {
      clearFeedbackAutoAdvance(ui);
      if (ui._runtime.feedbackRevealTimerId) {
        try { window.clearTimeout(ui._runtime.feedbackRevealTimerId); } catch (_) { }
        ui._runtime.feedbackRevealTimerId = null;
      }

      if (ui._runtime.bonusAnswerFeedbackTimerId) {
        try { window.clearTimeout(ui._runtime.bonusAnswerFeedbackTimerId); } catch (_) { }
        ui._runtime.bonusAnswerFeedbackTimerId = null;
      }

      if (ui._runtime.bonusEndTimerId) {
        try { window.clearTimeout(ui._runtime.bonusEndTimerId); } catch (_) { }
        ui._runtime.bonusEndTimerId = null;
      }

      if (ui._runtime.hudPulseCleanupTimerId) {
        try { window.clearTimeout(ui._runtime.hudPulseCleanupTimerId); } catch (_) { }
        ui._runtime.hudPulseCleanupTimerId = null;
      }

      if (ui._runtime.choiceFlashCleanupTimerId) {
        try { window.clearTimeout(ui._runtime.choiceFlashCleanupTimerId); } catch (_) { }
        ui._runtime.choiceFlashCleanupTimerId = null;
      }

      if (ui._runtime.endRecordMomentTimer) {
        try { window.clearTimeout(ui._runtime.endRecordMomentTimer); } catch (_) { }
        ui._runtime.endRecordMomentTimer = null;
      }

      if (ui._runtime.finishFadeOutTimerId) {
        try { window.clearTimeout(ui._runtime.finishFadeOutTimerId); } catch (_) { }
        ui._runtime.finishFadeOutTimerId = null;
      }

      if (ui._runtime.finishFadeInStartTimerId) {
        try { window.clearTimeout(ui._runtime.finishFadeInStartTimerId); } catch (_) { }
        ui._runtime.finishFadeInStartTimerId = null;
      }

      if (ui._runtime.finishFadeCleanupTimerId) {
        try { window.clearTimeout(ui._runtime.finishFadeCleanupTimerId); } catch (_) { }
        ui._runtime.finishFadeCleanupTimerId = null;
      }

      if (ui._runtime.gameOverAfterFeedbackTimerId) {
        try { window.clearTimeout(ui._runtime.gameOverAfterFeedbackTimerId); } catch (_) { }
        ui._runtime.gameOverAfterFeedbackTimerId = null;
      }

      ui._runtime.answerLocked = false;
      ui._runtime.feedbackPending = false;
      ui._runtime.finishAfterFeedback = false;
      ui._runtime.autoGameOverAfterFeedback = false;
      ui._runtime.frozenItem = null;
      ui._runtime.poolExhaustedToastKey = null;
      ui._runtime.gameOverPending = false;
      ui._runtime.secretBonusPending = false;
      ui._runtime.poolCompleteCelebrationPending = false;
      ui._runtime.endRecordMomentUntil = 0;
    }

    try {
      const app = document.getElementById("app");
      if (app) {
        if (app.getAttribute("data-wt-runstart-lock") === "1") {
          app.style.pointerEvents = app.getAttribute("data-wt-runstart-prev-pe") || "";
          try { app.inert = (app.getAttribute("data-wt-runstart-prev-inert") === "1"); } catch (_) { }
          app.removeAttribute("data-wt-runstart-lock");
          app.removeAttribute("data-wt-runstart-prev-pe");
          app.removeAttribute("data-wt-runstart-prev-inert");
        }
        if (app.inert === true) { try { app.inert = false; } catch (_) { } }
        if (app.style.pointerEvents === "none") app.style.pointerEvents = "";
      }
    } catch (_) { /* silent */ }
  }

  function getToastTiming(cfg, timingKey) {
    const c = (cfg && typeof cfg === "object") ? cfg : {};
    // Single source of truth for toast timing: WT_CONFIG.ui.toast (schema plat)
    const toastRoot = (c.ui && typeof c.ui === "object" && c.ui.toast && typeof c.ui.toast === "object")
      ? c.ui.toast
      : null;

    if (!toastRoot || typeof toastRoot !== "object") return null;

    const key = String(timingKey || "").trim();

    // Default bucket is mandatory
    const def = (toastRoot.default && typeof toastRoot.default === "object") ? toastRoot.default : null;
    if (!def) return null;

    const t = key
      ? ((toastRoot[key] && typeof toastRoot[key] === "object") ? toastRoot[key] : null)
      : def;

    // No silent fallback: if a timingKey is requested but missing, do nothing.
    if (key && !t) return null;

    const delayMs = Number(t.delayMs);
    const durationMs = Number(t.durationMs);

    if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > UI_TIMING_LIMITS.delayMsMax) return null;
    if (!Number.isFinite(durationMs) || durationMs < UI_TIMING_LIMITS.durationMsMin || durationMs > UI_TIMING_LIMITS.durationMsMax) return null;

    return { delayMs: Math.floor(delayMs), durationMs: Math.floor(durationMs) };
  }

  function trackUiFunnelEvent(ui, name, extras) {
    try {
      if (
        window.WT_Analytics &&
        typeof window.WT_Analytics.trackFunnel === "function" &&
        typeof window.WT_Analytics.inferUiContext === "function"
      ) {
        window.WT_Analytics.trackFunnel(name, window.WT_Analytics.inferUiContext(ui, extras || {}));
      }
    } catch (_) { /* analytics must never interrupt gameplay */ }
  }

  // Anonymous referral token: short non-reversible hash of the device UUID.
  function getReferralToken(value) {
    const input = String(value || "");
    let hash = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36).slice(0, 10);
  }

  function getChallengeIdsFromUrl() {
    try {
      const value = new URLSearchParams(window.location.search).get("challenge") || "";
      return value.split(".").filter(Boolean).map((item) => Number(item)).filter((id) => Number.isInteger(id) && id >= 0).slice(0, 50);
    } catch (_) {
      return [];
    }
  }

  function clearFeedbackAutoAdvance(ui) {
    if (ui && ui._runtime && ui._runtime.feedbackAutoAdvanceTimerId) {
      try { window.clearTimeout(ui._runtime.feedbackAutoAdvanceTimerId); } catch (_) { }
      ui._runtime.feedbackAutoAdvanceTimerId = null;
    }
  }

  // Feedback stays readable, then advances without a second tap (Next stays available).
  function scheduleFeedbackAutoAdvance(ui) {
    if (!ui || !ui._runtime || ui._runtime.feedbackPending !== true) return;
    if (ui._runtime.autoGameOverAfterFeedback === true) return;
    clearFeedbackAutoAdvance(ui);

    const uiCfg = ui.config?.ui || {};
    const introRaw = Number(uiCfg.feedbackAutoAdvanceIntroCount);
    const introCount = (Number.isFinite(introRaw) && introRaw >= 1 && introRaw <= 99) ? Math.floor(introRaw) : 3;
    const answered = Array.isArray(ui._runtime.runItemIds) ? ui._runtime.runItemIds.length : 0;
    const msRaw = Number(answered <= introCount ? uiCfg.feedbackAutoAdvanceMs : uiCfg.feedbackAutoAdvanceAfterIntroMs);
    // Fail-closed: no valid config => no auto-advance.
    if (!Number.isFinite(msRaw) || msRaw < 1800 || msRaw > 10000) return;

    ui._runtime.feedbackAutoAdvanceTimerId = window.setTimeout(() => {
      if (!ui._runtime) return;
      ui._runtime.feedbackAutoAdvanceTimerId = null;
      if (ui._runtime.feedbackPending !== true) return;
      ui.continueAfterFeedback();
    }, Math.floor(msRaw));
  }

  function toastNow(cfg, message, opts) {
    const o = (opts && typeof opts === "object") ? opts : null;
    const timingKey = o ? o.timingKey : "";
    const variant = o ? o.variant : "";

    const timing = getToastTiming(cfg, timingKey);
    if (!timing) return;
    showToast(message, { durationMs: timing.durationMs, variant });
  }

  // Chance-loss toast (RUN / PRACTICE / BONUS)


  // Start-of-run overlay (education)
  // Copy contract: WT_WORDING.ui.startRunChancesOverlay must be provided.
  // Template recommended: "{maxChances} chances"
  function getRunStartOverlayText(uiWording, maxChances) {
    const tpl = String(uiWording?.startRunChancesOverlay || "").trim();
    if (!tpl) return "";

    const mc = Number(maxChances);
    if (!Number.isFinite(mc)) return "";

    // Backward compatible: if tpl has no placeholders, use as-is
    if (!tpl.includes("{maxChances}")) return tpl;

    return fillTemplate(tpl, { maxChances: clampInt(mc, 1, 99) });
  }

  function getChanceStateOverlayText(uiWording, chancesLeft) {
    const left = clampInt(chancesLeft, 0, 99);

    if (left === 0) return String(uiWording?.gameOverOverlay || "").trim();
    if (left === 1) return String(uiWording?.lastChanceOverlay || "").trim();

    return "";
  }



  // Overlay timers (separate to avoid cross-cancel between start-of-run and -1 chance)
  let chanceLostOverlayTimer = null;
  let runStartOverlayTimer = null;

  // Chance-lost: ignore taps while visible (recommended)
  let chanceLostOverlayBlocker = null;

  // Start overlay: block interactions + dismiss without click-through
  // Root cause: pointerdown can hide the overlay, then the subsequent click lands on the underlying element.
  let runStartOverlayConsumeNextClick = false;
  let runStartOverlayPointerBlocker = null;
  let runStartOverlayClickBlocker = null;
  let runStartOverlayKeyBlocker = null;

  // Gameplay overlay (centered, for micro-interactions during PLAYING)
  // Separate element + timer so it never overwrites chance-lost / run-start overlays.
  let gameplayOverlayTimer = null;
  let gameplayOverlayTapHandler = null;

  function scheduleGameplayOverlay(message, opts) {
    const text = String(message || "").trim();
    if (!text) return;

    const o = (opts && typeof opts === "object") ? opts : null;
    const delayMs = o ? Number(o.delayMs) : NaN;
    const durationMs = o ? Number(o.durationMs) : NaN;
    const variant = o ? String(o.variant || "").trim() : "";
    const cfg = (o && o.cfg && typeof o.cfg === "object") ? o.cfg : null;

    if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > UI_TIMING_LIMITS.delayMsMax) return;
    if (!Number.isFinite(durationMs) || durationMs < UI_TIMING_LIMITS.durationMsMin || durationMs > UI_TIMING_LIMITS.durationMsMax) return;

    if (gameplayOverlayShowTimer) {
      clearTimeout(gameplayOverlayShowTimer);
      gameplayOverlayShowTimer = null;
    }

    if (Math.floor(delayMs) <= 0) {
      showGameplayOverlay(text, {
        durationMs: Math.floor(durationMs),
        variant,
        cfg
      });
      return;
    }

    gameplayOverlayShowTimer = setTimeout(() => {
      gameplayOverlayShowTimer = null;
      showGameplayOverlay(text, {
        durationMs: Math.floor(durationMs),
        variant,
        cfg
      });
    }, Math.floor(delayMs));
  }

  function isOverlayVisible(id) {
    const el = document.getElementById(String(id || ""));
    return !!(el && el.classList && el.classList.contains("wt-chance-overlay--visible"));
  }

  function hideChanceLostOverlay() {
    if (chanceLostOverlayTimer) {
      clearTimeout(chanceLostOverlayTimer);
      chanceLostOverlayTimer = null;
    }

    if (chanceLostOverlayBlocker) {
      document.removeEventListener("pointerdown", chanceLostOverlayBlocker, true);
      chanceLostOverlayBlocker = null;
    }

    const overlay = document.getElementById("wt-chance-lost-overlay");
    if (overlay) {
      overlay.classList.remove("wt-chance-overlay--visible");
      overlay.setAttribute("aria-hidden", "true");
    }
  }

  function hideRunStartOverlay() {
    if (runStartOverlayTimer) {
      clearTimeout(runStartOverlayTimer);
      runStartOverlayTimer = null;
    }

    // Remove run-start blockers (anti click-through)
    if (runStartOverlayPointerBlocker) {
      document.removeEventListener("pointerdown", runStartOverlayPointerBlocker, true);
      runStartOverlayPointerBlocker = null;
    }
    if (runStartOverlayClickBlocker) {
      document.removeEventListener("click", runStartOverlayClickBlocker, true);
      runStartOverlayClickBlocker = null;
    }
    if (runStartOverlayKeyBlocker) {
      document.removeEventListener("keydown", runStartOverlayKeyBlocker, true);
      runStartOverlayKeyBlocker = null;
    }
    runStartOverlayConsumeNextClick = false;

    const overlay = document.getElementById("wt-run-start-overlay");
    if (overlay) {
      overlay.classList.remove("wt-chance-overlay--visible");
      overlay.setAttribute("aria-hidden", "true");
      overlay.removeAttribute("data-runstart-dismiss");
      overlay.removeAttribute("data-runstart-mode");
    }

    // Unlock underlying UI if we locked it for run-start overlay
    const app = document.getElementById("app");
    if (app && app.getAttribute("data-wt-runstart-lock") === "1") {
      const prevPe = app.getAttribute("data-wt-runstart-prev-pe");
      const prevInert = app.getAttribute("data-wt-runstart-prev-inert") === "1";

      app.style.pointerEvents = (prevPe == null) ? "" : prevPe;
      try { app.inert = prevInert === true; } catch (_) { /* silent */ }

      app.removeAttribute("data-wt-runstart-lock");
      app.removeAttribute("data-wt-runstart-prev-pe");
      app.removeAttribute("data-wt-runstart-prev-inert");
    }
  }




  function showGameplayOverlay(message, opts) {
    const o = (opts && typeof opts === "object") ? opts : null;
    const durationMs = o ? Number(o.durationMs) : NaN;
    const variant = o ? String(o.variant || "").trim() : "";
    const cfg = (o && o.cfg && typeof o.cfg === "object") ? o.cfg : null;

    // Validation bounds: same contract as WT_CONFIG.ui.toast.*.durationMs
    if (!Number.isFinite(durationMs) || durationMs < UI_TIMING_LIMITS.durationMsMin || durationMs > UI_TIMING_LIMITS.durationMsMax) return;
    const msg = String(message || "").trim();
    if (!msg) return;

    // Priority: do not override chance-lost overlay
    if (isOverlayVisible("wt-chance-lost-overlay")) return;

    // Gameplay overlay wins over the standard toast shell.
    // Otherwise positive micro-pics get silently dropped whenever #toast is still visible.
    const toast = el("toast");
    if (toast && toast.classList.contains("wt-toast--visible")) {
      toast.classList.remove("wt-toast--visible");
    }

    hideRunStartOverlay();

    if (gameplayOverlayTimer) {
      clearTimeout(gameplayOverlayTimer);
      gameplayOverlayTimer = null;
    }

    if (gameplayOverlayTapHandler) {
      document.removeEventListener("pointerdown", gameplayOverlayTapHandler, true);
      gameplayOverlayTapHandler = null;
    }

    let overlay = document.getElementById("wt-gameplay-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "wt-gameplay-overlay";
      overlay.className = "wt-chance-overlay";
      overlay.setAttribute("role", "alert");
      overlay.setAttribute("aria-live", "polite");
      document.body.appendChild(overlay);
    }

    overlay.classList.remove(
      "wt-chance-overlay--info",
      "wt-chance-overlay--danger",
      "wt-chance-overlay--success",
      "wt-chance-overlay--dismissible",
      "wt-chance-overlay--blocking"
    );
    if (variant === "info") overlay.classList.add("wt-chance-overlay--info");
    else if (variant === "danger") overlay.classList.add("wt-chance-overlay--danger");
    else if (variant === "success") overlay.classList.add("wt-chance-overlay--success");

    // Gameplay overlays: block taps by default (avoid "looks modal but click-through")
    overlay.classList.add("wt-chance-overlay--blocking");

    overlay.innerHTML = `
      <div class="wt-chance-overlay__content">
        <span class="wt-chance-overlay__text">
          ${msg.split("\n").filter(Boolean).map(l => `<span>${escapeHtml(l)}</span>`).join("<br>")}
        </span>
      </div>
    `;

    // Tap-to-dismiss (faster): only if enabled in config
    const dismissEnabled = (cfg?.ui?.toastDismissOnTap === true);
    if (dismissEnabled) {
      overlay.classList.add("wt-chance-overlay--dismissible");
      gameplayOverlayTapHandler = (e) => {
        const el = document.getElementById("wt-gameplay-overlay");
        if (!el) return;
        if (!el.classList.contains("wt-chance-overlay--visible")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        hideGameplayOverlay();
      };
      document.addEventListener("pointerdown", gameplayOverlayTapHandler, true);
    }

    overlay.classList.add("wt-chance-overlay--visible");
    overlay.setAttribute("aria-hidden", "false");

    gameplayOverlayTimer = setTimeout(() => {
      hideGameplayOverlay();
    }, Math.floor(durationMs));
  }


  function hideGameplayOverlay() {
    if (gameplayOverlayTimer) {
      clearTimeout(gameplayOverlayTimer);
      gameplayOverlayTimer = null;
    }

    if (gameplayOverlayTapHandler) {
      document.removeEventListener("pointerdown", gameplayOverlayTapHandler, true);
      gameplayOverlayTapHandler = null;
    }

    const overlay = document.getElementById("wt-gameplay-overlay");
    if (overlay) {
      overlay.classList.remove(
        "wt-chance-overlay--visible",
        "wt-chance-overlay--dismissible",
        "wt-chance-overlay--blocking"
      );
      overlay.setAttribute("aria-hidden", "true");
    }
  }


  // Backward-compatible alias:
  // Some call sites still call showChanceLostToast(...).
  // KISS: route to the overlay system (single visual treatment).
  function showChanceLostToast(cfg, wording, chancesLeft) {
    showChanceLostOverlay(cfg, wording, chancesLeft);
  }

  function showChanceLostOverlay(cfg, wording, chancesLeft) {
    // Config gate (no fallback): WT_CONFIG.ui.chanceLostOverlayMs must be valid.
    const baseDurationMs = Number(cfg?.ui?.chanceLostOverlayMs);
    if (!Number.isFinite(baseDurationMs) || baseDurationMs < UI_TIMING_LIMITS.durationMsMin || baseDurationMs > UI_TIMING_LIMITS.durationMsMax) return;
    const left = clampInt(chancesLeft, 0, 99);

    // Product rule: no "-1 chance" overlay. Only show state overlays (Last chance / Game over).
    if (left > 1) return;

    const msg = getChanceStateOverlayText(wording?.ui, left);
    if (!msg) return;

    // Overlay priority (PLAYING)
    hideRunStartOverlay();
    hideGameplayOverlay();

    // Duration: allow a little extra on game over using gameplayPulseMs (no fallback).
    let durationMs = baseDurationMs;
    if (left === 0) {
      const extraMs = Number(cfg?.ui?.gameplayPulseMs);
      if (Number.isFinite(extraMs) && extraMs >= 0 && extraMs <= UI_TIMING_LIMITS.pulseMsMax) {
        durationMs = baseDurationMs + Math.floor(extraMs);
      }
    }
    if (durationMs > UI_TIMING_LIMITS.durationMsMax) durationMs = UI_TIMING_LIMITS.durationMsMax;
    if (chanceLostOverlayTimer) {
      clearTimeout(chanceLostOverlayTimer);
      chanceLostOverlayTimer = null;
    }

    if (chanceLostOverlayBlocker) {
      document.removeEventListener("pointerdown", chanceLostOverlayBlocker, true);
      chanceLostOverlayBlocker = null;
    }

    let overlay = document.getElementById("wt-chance-lost-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "wt-chance-lost-overlay";
      overlay.className = "wt-chance-overlay";
      overlay.setAttribute("role", "alert");
      overlay.setAttribute("aria-live", "polite");
      document.body.appendChild(overlay);
    }

    overlay.classList.remove("wt-chance-overlay--info");
    overlay.classList.add("wt-chance-overlay--danger");

    overlay.innerHTML = `
      <div class="wt-chance-overlay__content">
        <span class="wt-chance-overlay__text">
          <span>${escapeHtml(msg)}</span>
        </span>
      </div>
    `;
    overlay.classList.add("wt-chance-overlay--visible");
    overlay.setAttribute("aria-hidden", "false");

    // Block click-through always; dismiss on tap if enabled
    const dismissEnabled = (cfg?.ui?.toastDismissOnTap === true);
    if (dismissEnabled) {
      overlay.classList.add("wt-chance-overlay--dismissible");
    } else {
      overlay.classList.remove("wt-chance-overlay--dismissible");
    }

    chanceLostOverlayBlocker = (e) => {
      const o = document.getElementById("wt-chance-lost-overlay");
      if (!o) return;
      if (!o.classList.contains("wt-chance-overlay--visible")) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      // Game over: tap should always skip to END (even if toastDismissOnTap is false),
      // otherwise the overlay can trap the user on a blank background.
      if (left === 0 && typeof window.__wtGameOverSkipToEnd === "function") {
        hideChanceLostOverlay();
        try { window.__wtGameOverSkipToEnd(); } catch (_) { /* silent */ }
        return;
      }

      // Last chance: only dismiss if explicitly enabled
      if (dismissEnabled) hideChanceLostOverlay();
    };

    document.addEventListener("pointerdown", chanceLostOverlayBlocker, true);
    chanceLostOverlayTimer = setTimeout(() => {
      hideChanceLostOverlay();
    }, Math.floor(durationMs));
  }



  function getRunStartTypeText(uiWording, runType) {
    const rt = String(runType || "").trim();
    if (!rt) return "";

    if (rt === "UNLIMITED") return String(uiWording?.startRunTypeUnlimited || "").trim();
    if (rt === "LAST_FREE") return String(uiWording?.startRunTypeLastFree || "").trim();
    if (rt === "FREE") return String(uiWording?.startRunTypeFree || "").trim();
    if (rt === "PRACTICE") return String(uiWording?.startRunTypePractice || "").trim();
    return "";
  }


  function showRunStartOverlay(cfg, wording, game, runType, extra, onDismissStart) {
    // Product rule: no start-of-run overlay for UNLIMITED runs
    if (String(runType || "").trim() === "UNLIMITED") return;

    // Do not override chance-lost overlay
    if (isOverlayVisible("wt-chance-lost-overlay")) return;

    // Config gate (no fallback): feature enabled only if config is valid (even though we don't auto-hide).
    const runStartMs = Number(cfg?.ui?.runStartOverlayMs);
    if (!Number.isFinite(runStartMs) || runStartMs < UI_TIMING_LIMITS.durationMsMin || runStartMs > UI_TIMING_LIMITS.durationMsMax) return;
    hideGameplayOverlay();

    const gs = (game && typeof game.getState === "function") ? (game.getState() || {}) : {};
    const maxChances = Number(gs.maxChances);

    // PRACTICE has no chances (maxChances === null) → use dedicated wording
    const isPractice = (String(runType || "").trim() === "PRACTICE");
    const msg = isPractice
      ? String(wording?.practice?.startRunChancesOverlayPractice || "").trim()
      : (Number.isFinite(maxChances) ? getRunStartOverlayText(wording?.ui, clampInt(maxChances, 1, 99)) : "");
    if (!msg) return;

    // Defensive cleanup (legacy safety): run-start must never auto-hide.
    if (runStartOverlayTimer) {
      clearTimeout(runStartOverlayTimer);
      runStartOverlayTimer = null;
    }

    if (runStartOverlayPointerBlocker) {
      document.removeEventListener("pointerdown", runStartOverlayPointerBlocker, true);
      runStartOverlayPointerBlocker = null;
    }
    if (runStartOverlayClickBlocker) {
      document.removeEventListener("click", runStartOverlayClickBlocker, true);
      runStartOverlayClickBlocker = null;
    }
    if (runStartOverlayKeyBlocker) {
      document.removeEventListener("keydown", runStartOverlayKeyBlocker, true);
      runStartOverlayKeyBlocker = null;
    }
    runStartOverlayConsumeNextClick = false;

    let overlay = document.getElementById("wt-run-start-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "wt-run-start-overlay";
      overlay.className = "wt-chance-overlay";
      overlay.setAttribute("role", "alert");
      overlay.setAttribute("aria-live", "polite");
      document.body.appendChild(overlay);
    }

    overlay.classList.remove("wt-chance-overlay--danger");
    overlay.classList.add("wt-chance-overlay--info");

    const rt = String(runType || "").trim();
    overlay.setAttribute("data-runstart-mode", rt);

    function dispatchRunStartDismissed() {
      const mode = String(overlay.getAttribute("data-runstart-mode") || "").trim();
      try {
        document.dispatchEvent(new CustomEvent("wt-runstart-dismissed", { detail: { mode } }));
      } catch (_) { /* silent */ }
    }

    const isBonus = (rt === "BONUS");
    const typeLine = isBonus ? "" : getRunStartTypeText(wording?.ui, rt);

    const bonusLine1 = String(wording?.secretBonus?.startOverlayLine1 || "").trim();
    const bonusLine2 = String(wording?.secretBonus?.startOverlayLine2 || "").trim();
    const bonusLine3 = String(wording?.secretBonus?.startOverlayLine3 || "").trim();
    const bonusLimitLine = String(extra?.bonusLimitLine || "").trim();
    const bonusTapHint = String(wording?.secretBonus?.startOverlayTapAnywhere || "").trim();
    const messageLines = msg.split("\n").map((line) => String(line || "").trim()).filter(Boolean);
    const bonusLines = [
      bonusLine1,
      bonusLine2,
      bonusLine3,
      bonusLimitLine,
      ...messageLines,
      bonusTapHint
    ].filter(Boolean);

    const goalLine1 = String(extra?.goalLine1 || "").trim();
    const goalLine2 = String(extra?.goalLine2 || "").trim();
    const defaultTapHint = (!isBonus && !isPractice) ? String(wording?.ui?.startOverlayTapAnywhere || "").trim() : "";
    const practiceTapHint = isPractice ? String(wording?.practice?.startOverlayTapAnywhere || "").trim() : "";

    overlay.innerHTML = `
      <div class="wt-chance-overlay__content">
        <span class="wt-chance-overlay__text">
          ${isBonus
        ? bonusLines.map((line, index) => `<span${index === 0 ? ` class="wt-chance-overlay__title"` : ``}>${escapeHtml(line)}</span>`).join("<br>")
        : `
                ${typeLine ? `<span class="wt-chance-overlay__title">${escapeHtml(typeLine)}</span><br>` : ``}
                ${goalLine1 ? `<span class="wt-muted">${escapeHtml(goalLine1)}</span><br>` : ``}
                ${goalLine2 ? `<span class="wt-muted">${escapeHtml(goalLine2)}</span><br>` : ``}
             ${messageLines.map((line, index) => `<span${isPractice && index === 0 ? ` class="wt-chance-overlay__lead"` : ``}>${escapeHtml(line)}</span>`).join("<br>")}
                ${(practiceTapHint || defaultTapHint) ? `<br><span class="wt-chance-overlay__hint">${escapeHtml(practiceTapHint || defaultTapHint)}</span>` : ``}
              `
      }
        </span>
      </div>
    `;

    overlay.classList.add("wt-chance-overlay--visible");
    overlay.setAttribute("aria-hidden", "false");

    // Hard lock underlying UI while run-start overlay is visible (prevents click/keyboard activation under it)
    const app = document.getElementById("app");
    if (app && app.getAttribute("data-wt-runstart-lock") !== "1") {
      app.setAttribute("data-wt-runstart-lock", "1");
      app.setAttribute("data-wt-runstart-prev-pe", String(app.style.pointerEvents || ""));
      try { app.setAttribute("data-wt-runstart-prev-inert", (app.inert === true) ? "1" : "0"); } catch (_) { app.setAttribute("data-wt-runstart-prev-inert", "0"); }

      app.style.pointerEvents = "none";
      try { app.inert = true; } catch (_) { /* silent */ }
    }

    // Run-start dismiss contract
    overlay.setAttribute("data-runstart-dismiss", "1");

    // 1) pointerdown: block immediately and arm "consumeNextClick"
    runStartOverlayPointerBlocker = (e) => {
      const o = document.getElementById("wt-run-start-overlay");
      if (!o) return;
      if (!o.classList.contains("wt-chance-overlay--visible")) return;
      if (o.getAttribute("data-runstart-dismiss") !== "1") return;

      runStartOverlayConsumeNextClick = true;
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    // 2) click: always consume (even if overlay would be hidden before click fires)
    runStartOverlayClickBlocker = (e) => {
      const o = document.getElementById("wt-run-start-overlay");

      // If pointerdown armed the flag, we must consume this click no matter what.
      if (runStartOverlayConsumeNextClick === true) {
        runStartOverlayConsumeNextClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
        hideRunStartOverlay();
        if (typeof onDismissStart === "function") onDismissStart();
        dispatchRunStartDismissed();
        return;
      }

      if (!o) return;
      if (!o.classList.contains("wt-chance-overlay--visible")) return;
      if (o.getAttribute("data-runstart-dismiss") !== "1") return;

      e.preventDefault();
      e.stopImmediatePropagation();
      hideRunStartOverlay();
      if (typeof onDismissStart === "function") onDismissStart();
      dispatchRunStartDismissed();
    };

    // 3) keyboard: Enter/Space dismiss, without activating underlying controls
    runStartOverlayKeyBlocker = (e) => {
      const o = document.getElementById("wt-run-start-overlay");
      if (!o) return;
      if (!o.classList.contains("wt-chance-overlay--visible")) return;
      if (o.getAttribute("data-runstart-dismiss") !== "1") return;

      const k = String(e.key || "").toLowerCase();
      if (k !== "enter" && k !== " " && k !== "spacebar") return;

      runStartOverlayConsumeNextClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
      hideRunStartOverlay();
      if (typeof onDismissStart === "function") onDismissStart();
      dispatchRunStartDismissed();
    };

    document.addEventListener("pointerdown", runStartOverlayPointerBlocker, true);
    document.addEventListener("keydown", runStartOverlayKeyBlocker, true);

    // Defer click listener by one frame: the CTA's pointerup creates the overlay synchronously,
    // but the browser then synthesizes a click event from the same interaction.
    // Without deferral, that click immediately dismisses the overlay.
    requestAnimationFrame(() => {
      document.addEventListener("click", runStartOverlayClickBlocker, true);
    });
  }



  // ============================================
  // UI
  // ============================================
  function UI({ storage, game, config, wording }) {
    this.storage = storage;
    this.game = game;
    this.config = config || {};
    this.wording = wording || {};
    this.state = STATES.LANDING;

    // Shared helpers handed to the leaderboard module (leaderboard.js) so it
    // does not have to reach into UI internals for toasts / content version.
    this._leaderboardHelpers = {
      escapeHtml,
      toastNow,
      fillTemplate,
      clampInt,
      getLeaderboardContentVersion
    };

    this.appEl = el("app");
    this.modalEl = el("modal");
    this.modalContentEl = el("modal-content");

    // Footer preservation (KISS):
    // If the footer lives inside #app in index.html, render() would wipe it via innerHTML.
    // We detach and re-attach the same node to keep all footer content intact.
    this._footerNode = null;

    // Paywall ticker (UI-only)
    this._paywallTickerId = null;

    this._runtime = {
      contentItems: [],
      contentById: {},
      contentTotal: 0,

      // input safety (mobile double tap)
      answerLocked: false,

      // HUD delta cleanup (UI-only): forces a render after gameplayPulseMs
      hudPulseCleanupTimerId: null,
      choiceFlashCleanupTimerId: null,

      // timers / transition guards
      bonusAnswerFeedbackTimerId: null,
      bonusEndTimerId: null,
      endRecordMomentTimer: null,
      endAutoModalTimerId: null,
      finishFadeOutTimerId: null,
      finishFadeInStartTimerId: null,
      finishFadeCleanupTimerId: null,
      newBestScoreToastShown: false,

      // transition flags / one-shot states
      gameOverPending: false,
      secretBonusPending: false,
      endRecordMomentUntil: 0,
      poolCompleteCelebrationPending: false,

      // micro-pics (run-only; UI-only)
      microPics: {
        correctStreak: 0,
        maxCorrectStreak: 0,
        momentumLevel: 0,

        // #3/#4 runtime flags (UI-only)
        justRecoveredFromMistake: false,
        maxCorrectStreakDisplayed: 0,

        flowTierShown: 0,
        survivalShown: false,
        twoChancesShown: false,
        lastToastAtCount: -999,
        lastDangerAtCount: -999,
        lastDangerAtMs: 0,
        prevChancesLeft: null,

        // Per-run memory: if a tier was reached before in this run, show "...Again" copy.
        tierShownOnce: {
          start: false,
          building: false,
          strong: false,
          elite: false,
          legendary: false
        }
      },

      // current run
      // current run
      runItemIds: [],
      runMistakeIds: [],
      runMode: "",

      // leaderboard: per-RUN answer capture for POST /score (see leaderboard.js)
      currentRunId: "",
      runStartedAt: 0,
      currentQuestionShownAt: 0,
      runAnswerLog: [],

      lastAnswer: null,
      feedbackPending: false,
      feedbackReveal: true,
      feedbackRevealTimerId: null,
      gameOverAfterFeedbackTimerId: null,
      frozenItem: null,
      finishAfterFeedback: false,
      autoGameOverAfterFeedback: false,

      // end-of-run guard (prevents double finish during transitions)
      finishingRun: false,

      lastRun: {

        scoreFP: 0,
        maxChances: 0,
        chancesLeft: 0,
        newBest: false,
        bestScoreFP: 0,
        mistakeIds: []
      },

      // deterministic share anchor

      shareAnchorId: null,

      // Pool reshuffle toast guard (UI-only, once per RUN)
      poolReshuffleToastShown: false,

      // Secret chest (END/LANDING): tap window + one-shot hint
      secretChest: {
        tapCount: 0,
        lastTapAt: 0
      },

      // Pool exhausted toast de-dup (RUN / PRACTICE / BONUS)
      // Keyed by screen+mode, reset when leaving PLAYING.
      poolExhaustedToastKey: null,

      // Secret bonus fall runtime (UI-only)
      // - No fallback values: requires cfg.secretBonus.fall to be valid.
      // - Drives requestAnimationFrame loop without re-rendering every frame.
      secretBonusFall: {

        rafId: 0,
        laneEl: null,
        chipEl: null,
        failLineEl: null,
        lastTs: 0,

        // Progress expressed as ratios of lane height (01), not pixels
        y01: 0,
        speed01PerSec: 0,

        xSide: "left",     // "left" | "right" (placeholder for later; no gameplay coupling)
        itemKey: "",       // to detect new item and reset
        running: false,

        // UI-only micro-juice flags
        wasInWarning: false
      }


    };

    // Navigation state (stable, not runtime)
    this._nav = {
      paywallFromState: null,
      landingVariant: null
    };



    this._bindEvents();
  }



  UI.prototype._bindEvents = function () {
    const self = this;

    if (!this.appEl) return;

    const pointerEvt = ("PointerEvent" in window) ? "pointerup" : "click";


    const trackedEndActions = new Set([
      "start-run", "play-again", "start-practice", "open-paywall",
      "copy-share", "share-native", "share-score-card", "send-share-email",
      "open-leaderboard-profile", "start-secret-bonus", "open-newsletter"
    ]);

    function trackEndActionClick(action) {
      if (self.state !== STATES.END) return;
      if (!trackedEndActions.has(String(action || ""))) return;
      const lastRun = self._runtime?.lastRun || {};
      trackUiFunnelEvent(self, "end_action_click", {
        action,
        mode: String(lastRun.mode || self._runtime?.runMode || "").trim(),
        mistakes_count: Array.isArray(lastRun.mistakeIds) ? clampInt(lastRun.mistakeIds.length, 0, 999) : 0,
        score: clampInt(lastRun.scoreFP, 0, 99999)
      });
    }

    function dispatchAction(action, event) {
      trackEndActionClick(action);

      switch (action) {
        case "review-feedback":
          self.reviewLastFeedback();
          break;

        case "continue":
          self.continueAfterFeedback();
          break;

        case "how-to-play":
        case "open-howto":
          self.openHowToModal();
          break;

        case "open-level-progress":
          self.openLevelProgressModal();
          break;

        case "open-leaderboard":
          if (typeof self.openLeaderboardModal === "function") self.openLeaderboardModal();
          break;

        case "open-leaderboard-profile":
          if (typeof self.openLeaderboardProfileModal === "function") self.openLeaderboardProfileModal();
          break;

        case "switch-leaderboard-tab": {
          const t = event && event.target ? event.target : null;
          const btn = (t && t.closest) ? t.closest("[data-wt-leaderboard-tab]") : null;
          const tabKey = btn ? String(btn.getAttribute("data-wt-leaderboard-tab") || "").trim() : "";
          if (tabKey && typeof self.switchLeaderboardTab === "function") self.switchLeaderboardTab(tabKey);
          break;
        }

        case "save-leaderboard-profile":
          if (typeof self.saveLeaderboardProfileFromModal === "function") self.saveLeaderboardProfileFromModal();
          break;

        case "leave-leaderboard":
          if (typeof self.leaveLeaderboard === "function") self.leaveLeaderboard();
          break;

        case "close-modal":
          self.closeModal();
          break;

        case "enter-secret-bonus":
          self.closeModal();
          if (self._runtime) self._runtime.secretBonusPending = false;
          if (typeof self.startSecretBonusRun === "function") self.startSecretBonusRun();
          break;

        case "start-secret-bonus":
          self.closeModal();
          if (self._runtime) self._runtime.secretBonusPending = false;
          if (typeof self.startSecretBonusRun === "function") self.startSecretBonusRun();
          break;

        case "open-levels": {
          // Lessons, exams, today's 5, friend challenge and badges live on /levels/.
          const levelsUrl = String(self.config?.levelsPath?.pageUrl || "").trim();
          if (!levelsUrl) break;
          // The tapped home button says which lesson or screen to open.
          const source = self._lastActionEl;
          const query = source ? String(source.getAttribute("data-levels-query") || "").trim() : "";
          window.location.href = /^[a-z0-9=&-]+$/i.test(query) ? `${levelsUrl}?${query}` : levelsUrl;
          break;
        }

        case "start-run": {
          const ready = !!(self._runtime && Number(self._runtime.contentTotal) > 0);
          if (!ready) {
            const msg = String(self.wording?.ui?.contentLoadingToast || "").trim();
            if (msg) toastNow(self.config, msg, { variant: "info" });
            break;
          }

          const startedFromModal =
            !!(self.modalEl && !self.modalEl.classList.contains("wt-hidden"));

          // Track the first LANDING play intent before any optional framing modal.
          // This separates CTA interest from an actual run_start and exposes modal friction.
          if (self.state === STATES.LANDING && !startedFromModal) {
            if (self.storage && typeof self.storage.markLandingPlayClicked === "function") {
              self.storage.markLandingPlayClicked();
            }
            try {
              if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
                window.WT_Analytics.trackFunnel(
                  "landing_play_click",
                  window.WT_Analytics.inferUiContext(self, {})
                );
              }
            } catch (_) { /* silent */ }
          }

          // First-run framing must open only from the LANDING screen itself.
          // If the click already comes from the first-run modal CTA, we must start the run.
          // Mobile-first safeguard: on touch devices, start directly instead of routing through
          // an extra modal step that can feel broken or be missed.
          const bypassFirstRunFraming = !!(
            window.matchMedia && (
              window.matchMedia("(pointer: coarse)").matches ||
              window.matchMedia("(max-width: 768px)").matches
            )
          );
          if (!startedFromModal && self.state === STATES.LANDING && self._canShowFirstRunFraming() && !bypassFirstRunFraming) {
            self._openFirstRunFraming();
            break;
          }

          // CTA inside modal: close first to avoid overlay sticking.
          self.closeModal();
          self.startRun(false);
          break;
        }



        case "start-practice":
          if (self.state === STATES.LANDING) {
            if (self.storage && typeof self.storage.markLandingPracticeClicked === "function") {
              self.storage.markLandingPracticeClicked();
            }
            try {
              if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
                window.WT_Analytics.trackFunnel(
                  "landing_practice_click",
                  window.WT_Analytics.inferUiContext(self, {})
                );
              }
            } catch (_) { /* silent */ }
          }
          self.closeModal();
          self.startRun(true);
          break;



        case "answer-true": {
          // Choice-button micro-feedback for RUN/PRACTICE only.
          // In BONUS, feedback must live on the card, not on the choice buttons.
          try {
            const pulseMs = Number(self?.config?.ui?.gameplayPulseMs);
            const btn = event && event.target && event.target.closest ? event.target.closest(".wt-choice") : null;
            const runMode = String(self?._runtime?.runMode || "").trim();
            if (!runMode) return;
            const isBonus = (runMode === MODES.BONUS);

            const cur = (self.game && typeof self.game.getCurrent === "function") ? self.game.getCurrent() : null;
            const correct = (cur && (cur.correctAnswer === true || cur.correctAnswer === false)) ? (cur.correctAnswer === true) : null;

            if (!isBonus && btn && Number.isFinite(pulseMs) && pulseMs > 0 && pulseMs <= UI_TIMING_LIMITS.pulseMsMax && correct != null) {
              btn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
              btn.style.animationDuration = `${Math.floor(pulseMs)}ms`;
              btn.classList.add("wt-choice--flash", correct ? "wt-choice--flash-ok" : "wt-choice--flash-bad");

              let correctBtn = null;

              /* If incorrect, highlight the correct choice as well */
              if (!correct) {
                correctBtn = document.querySelector(
                  cur.correctAnswer === true
                    ? '[data-action="answer-true"]'
                    : '[data-action="answer-false"]'
                );

                if (correctBtn) {
                  correctBtn.classList.remove("wt-choice--flash", "wt-choice--flash-bad");
                  correctBtn.style.animationDuration = `${Math.floor(pulseMs)}ms`;
                  correctBtn.classList.add("wt-choice--flash", "wt-choice--flash-ok");
                }
              }

              if (self._runtime?.choiceFlashCleanupTimerId) { try { window.clearTimeout(self._runtime.choiceFlashCleanupTimerId); } catch (_) { } }
              self._runtime.choiceFlashCleanupTimerId = window.setTimeout(() => {
                btn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
                btn.style.animationDuration = "";

                if (correctBtn) {
                  correctBtn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
                  correctBtn.style.animationDuration = "";
                }
                if (self._runtime) self._runtime.choiceFlashCleanupTimerId = null;
              }, Math.floor(pulseMs));
            }
          } catch (_) { }

          // BONUS: stop fall tick to prevent race (tick could fail item before rAF fires)
          try { if (self._runtime?.secretBonusFall?.running) self._secretBonusFallStop(); } catch (_) { }

          // Let the browser paint the flash before we swap to the feedback screen.
          window.requestAnimationFrame(() => self.answer(true));
          break;
        }

        case "answer-false": {
          // Choice-button micro-feedback for RUN/PRACTICE only.
          // In BONUS, feedback must live on the card, not on the choice buttons.
          try {
            const pulseMs = Number(self?.config?.ui?.gameplayPulseMs);
            const btn = event && event.target && event.target.closest ? event.target.closest(".wt-choice") : null;
            const runMode = String(self?._runtime?.runMode || "").trim();
            if (!runMode) return;
            const isBonus = (runMode === MODES.BONUS);

            const cur = (self.game && typeof self.game.getCurrent === "function") ? self.game.getCurrent() : null;
            const correct = (cur && (cur.correctAnswer === true || cur.correctAnswer === false)) ? (cur.correctAnswer === false) : null;

            if (!isBonus && btn && Number.isFinite(pulseMs) && pulseMs > 0 && pulseMs <= UI_TIMING_LIMITS.pulseMsMax && correct != null) {
              btn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
              btn.style.animationDuration = `${Math.floor(pulseMs)}ms`;
              btn.classList.add("wt-choice--flash", correct ? "wt-choice--flash-ok" : "wt-choice--flash-bad");

              let correctBtn = null;

              /* If incorrect, highlight the correct choice as well */
              if (!correct) {
                correctBtn = document.querySelector(
                  cur.correctAnswer === true
                    ? '[data-action="answer-true"]'
                    : '[data-action="answer-false"]'
                );

                if (correctBtn) {
                  correctBtn.classList.remove("wt-choice--flash", "wt-choice--flash-bad");
                  correctBtn.style.animationDuration = `${Math.floor(pulseMs)}ms`;
                  correctBtn.classList.add("wt-choice--flash", "wt-choice--flash-ok");
                }
              }
              if (self._runtime?.choiceFlashCleanupTimerId) { try { window.clearTimeout(self._runtime.choiceFlashCleanupTimerId); } catch (_) { } }
              self._runtime.choiceFlashCleanupTimerId = window.setTimeout(() => {
                btn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
                btn.style.animationDuration = "";

                if (correctBtn) {
                  correctBtn.classList.remove("wt-choice--flash", "wt-choice--flash-ok", "wt-choice--flash-bad");
                  correctBtn.style.animationDuration = "";
                }
                if (self._runtime) self._runtime.choiceFlashCleanupTimerId = null;
              }, Math.floor(pulseMs));
            }
          } catch (_) { }

          // BONUS: stop fall tick to prevent race (tick could fail item before rAF fires)
          try { if (self._runtime?.secretBonusFall?.running) self._secretBonusFallStop(); } catch (_) { }

          // Let the browser paint the flash before we swap to the feedback screen.
          window.requestAnimationFrame(() => self.answer(false));
          break;
        }

        case "play-again": {
          const ready = !!(self._runtime && Number(self._runtime.contentTotal) > 0);
          if (!ready) {
            const msg = String(self.wording?.ui?.contentLoadingToast || "").trim();
            if (msg) toastNow(self.config, msg, { variant: "info" });
            break;
          }

          self.startRun(false);
          break;
        }

        case "open-paywall":
          // Hard capture origin for "Not now" routing
          if (self._nav) self._nav.paywallFromState = self.state;

          // If opened from a modal (e.g., How to play), close it first
          // to prevent backdrop/inert/focus-trap from blocking PAYWALL.
          self.closeModal();

          self.setState(STATES.PAYWALL);
          break;


        case "checkout-early":
          self.checkout("EARLY");
          break;

        case "checkout-standard":
          self.checkout("STANDARD");
          break;

        case "redeem-code":
          // If launched from the "How to play" modal, close it first
          // to prevent modal stacking/backdrop issues.
          self.closeModal();
          self.openRedeemModal();
          break;

        case "confirm-redeem":
          self._confirmRedeemCode();
          break;

        case "auto-redeem-now":
          self._redeemVanityCodeNow();
          break;

        case "auto-redeem-later":
          self.closeModal();
          break;

        case "copy-share":
          self.copyShareText();
          break;

        case "share-native":
          void self.shareNative();
          break;

        case "share-score-card":
          void self.shareScoreCard();
          break;

        case "send-share-email":
          self.sendShareViaEmail();
          break;

        case "toggle-mistakes-only":
          self.toggleMistakesOnly();
          break;

        case "open-support":
          self.openSupportModal();
          break;

        case "send-stats-email":
          self.sendStatsViaEmail();
          break;

        case "snooze-stats":
          try {
            const pendingBit = self._runtime ? Number(self._runtime._statsSharingLastPromptFlagBit) : 0;
            if (Number.isFinite(pendingBit) && pendingBit > 0) {
              const cur = getStatsSharingPromptFlags(self.storage);
              setStatsSharingPromptFlags(self.storage, (cur & ~Math.floor(pendingBit)));
            }
          } catch (_) { /* silent */ }

          snoozeStatsSharingPromptNextEnd(self.storage);
          self.closeModal();
          break;


        case "open-waitlist":
          self.openWaitlistModal();
          break;

        case "claim-share-bonus":
          self.claimShareBonus();
          break;

        case "dismiss-share-bonus":
          self._runtime = self._runtime || {};
          self._runtime.shareBonusDismissed = true;
          self.appEl?.querySelector(".wt-share-bonus-offer")?.remove();
          break;

        case "open-newsletter":
          if (window.WT_UI_Newsletter) window.WT_UI_Newsletter.open(self);
          break;

        case "confirm-newsletter":
          if (window.WT_UI_Newsletter) void window.WT_UI_Newsletter.submit(self);
          break;

        case "send-waitlist-email":
          self.sendWaitlistViaEmail();
          break;


        case "copy-stats":
          self.copyStatsToClipboard();
          break;

        case "copy-support-email":
          self.copySupportEmail();
          break;

        case "open-support-email":
          self.openSupportEmailApp();
          break;

        case "install-app":
          self.promptInstall();
          break;

        case "install-app-now":
          self.closeModal();
          self.promptInstall();
          break;

        case "dismiss-install-prompt":
          self.closeModal();
          break;

        case "apply-update":
          self.applyUpdateToast();
          break;

        case "remind-house-ad":
          self.remindHouseAdLater();
          break;

        case "open-house-ad":
          self.openHouseAd();
          break;


        case "back":
        case "go-home": {
          if (self.state === STATES.PLAYING) {
            const msg = String(self.wording?.system?.confirmLeaveRun || "").trim();
            if (msg && !confirm(msg)) return;
          }

          self.closeModal();

          if (self.state === STATES.PLAYING) {
            cleanupPlayingExit(self, { keepChanceOverlayVisible: false });
          }

          if (self.state === STATES.PAYWALL) {
            trackUiFunnelEvent(self, "paywall_dismiss", {
              from_state: String(self._nav?.paywallFromState || "").trim().toLowerCase() || "other"
            });
            if (self._nav) self._nav.landingVariant = "POST_PAYWALL";
            self.setState(STATES.LANDING);
            break;
          }

          self.setState(STATES.LANDING);
          break;
        }
        default:
          break;
      }
    }

    if (this.modalEl && !this._wtBoundModalActions) {
      this._wtBoundModalActions = true;

      const modalActionHandler = (e) => {
        const t = e.target;
        if (!t) return;

        // Backdrop click: close modal even if overlay has no data-action
        if (t === self.modalEl) {
          e.preventDefault();
          self.closeModal();
          return;
        }

        // Only trigger actions from explicit buttons/links inside the modal
        const btn = t.closest("button[data-action], a[data-action]");
        if (!btn) return;

        const action = String(btn.getAttribute("data-action") || "").trim();
        if (!action) return;

        e.preventDefault();
        dispatchAction(action, e);
      };

      if (pointerEvt !== "click") {
        let lastHandledTs = 0;
        const dedupHandler = (e) => {
          const now = e.timeStamp || Date.now();
          if (now - lastHandledTs < 400) return;
          modalActionHandler(e);
        };

        this.modalEl.addEventListener(pointerEvt, (e) => {
          const before = e.timeStamp || Date.now();
          modalActionHandler(e);
          const t = e && e.target ? e.target : null;
          const btn = (t && t.closest) ? t.closest("button[data-action], a[data-action]") : null;
          if (t === self.modalEl || btn) lastHandledTs = before;
        });
        this.modalEl.addEventListener("click", dedupHandler);
      } else {
        this.modalEl.addEventListener("click", modalActionHandler);
      }
    }

    // Main app event delegation (LANDING / PLAYING / END / PAYWALL)
    // Without this, buttons like data-action="start-run" never fire.
    if (!this._wtBoundAppActions) {
      this._wtBoundAppActions = true;

      const appActionHandler = (e) => {
        const t = e && e.target ? e.target : null;
        if (!t) return false;

        // KISS: if user toggles the Share <details> near the bottom of the viewport,
        // keep the summary visible to avoid the "opens upward" feel caused by layout jump.
        const shareSummary = (t.closest && t.closest("summary.wt-share-toggle")) ? t.closest("summary.wt-share-toggle") : null;
        if (shareSummary) {
          // Let native <details>/<summary> toggle happen (no preventDefault).
          setTimeout(() => {
            try {
              shareSummary.scrollIntoView({ block: "nearest", inline: "nearest" });
            } catch (_) { /* ignore */ }
          }, 0);
          return false;
        }

        // If a modal is open and the click is inside it, let modal handler own it
        if (self.modalEl && !self.modalEl.classList.contains("wt-hidden")) {
          try {
            if (self.modalEl.contains(t)) return false;
          } catch (_) { /* ignore */ }
        }

        const btn = (t.closest && t.closest("[data-action]")) ? t.closest("[data-action]") : null;
        if (!btn) return false;

        const action = String(btn.getAttribute("data-action") || "").trim();
        if (!action) return false;
        e.preventDefault();
        self._lastActionEl = btn;
        dispatchAction(action);
        return true;
      };

      this.appEl.addEventListener(pointerEvt, appActionHandler);

      // Mobile safety: also listen on "click" when primary is a pointer event.
      // Some mobile Safari/PWA combos behave unreliably on button release events.
      // The dedup guard (same timestamp check) prevents double-fire.
      if (pointerEvt !== "click") {
        let lastHandledTs = 0;
        const origHandler = appActionHandler;
        const dedupHandler = (e) => {
          const now = e.timeStamp || Date.now();
          if (now - lastHandledTs < 400) return; // already handled by pointer event
          origHandler(e);
        };
        // Patch original to track timestamp
        this.appEl.removeEventListener(pointerEvt, appActionHandler);
        this.appEl.addEventListener(pointerEvt, (e) => {
          const handled = appActionHandler(e);
          if (handled) lastHandledTs = e.timeStamp || Date.now();
        });
        this.appEl.addEventListener("click", dedupHandler);
      }

    }

    if (!this._wtBoundUpdateToastActions) {
      this._wtBoundUpdateToastActions = true;

      const updateToast = document.getElementById("update-toast");
      if (updateToast) {
        updateToast.addEventListener(pointerEvt, (e) => {
          const t = e && e.target ? e.target : null;
          if (!t) return;

          const btn = (t.closest && t.closest("[data-action]")) ? t.closest("[data-action]") : null;
          if (!btn) return;

          const action = String(btn.getAttribute("data-action") || "").trim();
          if (!action) return;

          e.preventDefault();
          dispatchAction(action, e);
        });

        if (pointerEvt !== "click") {
          updateToast.addEventListener("click", (e) => {
            const t = e && e.target ? e.target : null;
            if (!t) return;

            const btn = (t.closest && t.closest("[data-action]")) ? t.closest("[data-action]") : null;
            if (!btn) return;

            const action = String(btn.getAttribute("data-action") || "").trim();
            if (!action) return;

            e.preventDefault();
            dispatchAction(action, e);
          });
        }
      }
    }

    // Prevent duplicate bindings if UI init runs more than once
    if (this._wtBoundSecretChestEvents) return;
    this._wtBoundSecretChestEvents = true;




    // Secret chest tease styles are defined in style.css (single source of truth for UI look).


    // Global listeners: bind once (never inside pointer/click handlers)
    if (!this._wtBoundGlobalEvents) {
      this._wtBoundGlobalEvents = true;

      // Esc closes modal
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") self.closeModal();
      });


      // When run-start overlay is dismissed, BONUS must be allowed to start falling immediately.
      document.addEventListener("wt-runstart-dismissed", () => {
        try {
          // Let DOM update (overlay class removal) settle first
          window.setTimeout(() => {
            const modeNow = String(self._runtime?.runMode || "").trim();
            if (self.state !== STATES.PLAYING) return;
            if (!modeNow) return;
            if (modeNow !== MODES.BONUS) return;

            if (isOverlayVisible("wt-run-start-overlay")) return;
            self._secretBonusFallStartOrSync();
          }, 0);
        } catch (_) { /* silent */ }
      });

      // Browser Back => prefer returning to Home (LANDING) for in-app history entries.
      // Robustness: some mobile/PWA contexts emit popstate with a null/partial state,
      // so we also fall back to the internal hashes we control (#home / #app).
      window.addEventListener("popstate", (e) => {
        const st = e && e.state ? e.state : null;
        const hash = String(window.location.hash || "").trim();
        const hasInternalState = !!(st && st.wt === true);
        const hasInternalHash = (hash === "#home" || hash === "#app");

        // If the browser navigated outside our internal history model, let it proceed.
        if (!hasInternalState && !hasInternalHash) return;

        self.closeModal();

        if (self.state === STATES.PLAYING) {
          cleanupPlayingExit(self, { keepChanceOverlayVisible: false });
        }

        if (self.state !== STATES.LANDING) {
          self.setState(STATES.LANDING);
          return;
        }

        // Keep URL/state coherent even when popstate arrived with a degraded state payload.
        if (hash !== "#home") {
          try {
            const baseUrl = location.pathname + location.search;
            history.replaceState({ wt: true, screen: STATES.LANDING }, "", baseUrl + "#home");
          } catch (_) { /* silent */ }
        }
      });

      // Secret Bonus: resize/rotation => recalibrate fall lane (never fail the item)
      function onViewportChange() {
        const modeNow = String(self._runtime?.runMode || "").trim();
        if (self.state !== STATES.PLAYING) return;
        if (!modeNow) return;
        if (modeNow !== MODES.BONUS) return;

        // Recalibrate track height only (layout may have changed)
        const sbf = self._runtime?.secretBonusFall;
        if (sbf && sbf.running && sbf.laneEl && sbf.chipEl) {
          try {
            const laneH = sbf.laneEl.getBoundingClientRect().height || 0;
            const chipH = sbf.chipEl.getBoundingClientRect().height || 0;
            sbf.trackPxMax = Math.max(0, laneH - (Number.isFinite(chipH) ? chipH : 0));
          } catch (_) { /* silent */ }
        }
      }

      window.addEventListener("resize", onViewportChange);
    }


    // Secret chest tap xN (END + LANDING)
    this.appEl.addEventListener(pointerEvt, (e) => {
      const t = e && e.target ? e.target : null;
      if (!t) return;

      const chest = t.closest ? t.closest('[data-wt-secret="chest"]') : null;
      if (!chest) return;

      // Only on END or LANDING
      if (self.state !== STATES.END && self.state !== STATES.LANDING) return;

      const cfg = self.config || {};
      const windowMs = Number(cfg?.secretBonus?.tapWindowMs);
      const tapsRequired = Number(cfg?.secretBonus?.tapsRequired);
      // No fallback: invalid config => feature off
      if (!Number.isFinite(windowMs) || windowMs <= 0) return;
      if (!Number.isFinite(tapsRequired) || tapsRequired < 0) return;

      e.preventDefault();

      // Once unlocked (persisted), 1 tap starts BONUS directly (no modal).
      if (hasSolvedSecretChestHint(self.storage)) {
        try { chest.classList.remove("wt-btn-icon--tease"); } catch (_) { /* ignore */ }
        if (typeof self.startSecretBonusRun === "function") self.startSecretBonusRun();
        return;
      }

      const sb = self.wording?.secretBonus || {};
      const title = String(sb.modalTitle || "").trim();
      const body = String(sb.modalBody || "").trim();
      const cta = String(sb.modalCta || "").trim();
      const notNow = String(self.wording?.system?.notNow || "").trim() || String(self.wording?.system?.close || "").trim();

      function enterSecretBonusFlow() {
        // If the welcome modal was already shown earlier, avoid a second modal here.
        if (hasShownSecretChestWelcome(self.storage)) {
          markSolvedSecretChestHint(self.storage);
          try { chest.classList.remove("wt-btn-icon--tease"); } catch (_) { /* ignore */ }
          if (typeof self.startSecretBonusRun === "function") self.startSecretBonusRun();
          return;
        }

        // Mark solved NOW so the confirmation modal is shown only once per device.
        markSolvedSecretChestHint(self.storage);
        try { chest.classList.remove("wt-btn-icon--tease"); } catch (_) { /* ignore */ }

        // No fallback copy: only show the confirmation modal if wording exists.
        if (title && body && cta && typeof self.openModal === "function") {
          // Mark shown before opening (one-shot per device) and to prevent render loops from re-opening.
          markShownSecretChestWelcome(self.storage);

          if (self._runtime) self._runtime.secretBonusPending = true;
          const html = `
              <p class="wt-text-preline">${escapeHtml(body)}</p>
              <div class="wt-actions">
                <button class="wt-btn wt-btn--primary" data-action="enter-secret-bonus">${escapeHtml(cta)}</button>
                ${notNow ? `<button class="wt-btn wt-btn--secondary" data-action="close-modal">${escapeHtml(notNow)}</button>` : ``}
              </div>
            `;

          self.openModal(html, title);
          return;
        }

        if (typeof self.startSecretBonusRun === "function") self.startSecretBonusRun();
      }



      // Simple mode: 1 tap triggers immediately.
      if (Math.floor(tapsRequired) === 1) {
        enterSecretBonusFlow();
        return;
      }

      const sc = self._runtime?.secretChest;
      if (!sc) return;

      const now = Date.now();
      const last = Number(sc.lastTapAt || 0);

      // Reset window if too late
      if (!last || (now - last) > windowMs) {
        sc.tapCount = 0;
      }

      sc.lastTapAt = now;
      sc.tapCount = clampInt(Number(sc.tapCount || 0) + 1, 0, 99);

      if (sc.tapCount >= Math.floor(tapsRequired)) {
        sc.tapCount = 0;
        sc.lastTapAt = 0;
        enterSecretBonusFlow();
      }
    });


  };



  UI.prototype.updateFooter = function () {
    let root = this._footerNode || null;

    if (!root) {
      try {
        root =
          (this.appEl && this.appEl.querySelector && (
            this.appEl.querySelector("[data-wt-footer]") ||
            this.appEl.querySelector(".wt-footer") ||
            this.appEl.querySelector("footer")
          )) ||
          document.getElementById("wt-footer-root") ||
          null;
      } catch (_) {
        root = document.getElementById("wt-footer-root") || null;
      }
    }

    if (!root) return;

    // Cache only.
    // Footer content + hydration are owned by footer.js / email.js.
    this._footerNode = root;
  };


  // ============================================
  // Public API (called by main.js)
  // ============================================
  UI.prototype.setContent = function (items) {
    const list = Array.isArray(items) ? items : [];
    this._runtime.contentItems = list;
    this._runtime.contentById = Object.create(null);
    for (const it of list) {
      const id = String(it && it.id != null ? it.id : "").trim();
      if (!id) continue;
      this._runtime.contentById[id] = it;
    }
    this._runtime.contentTotal = list.length;
  };

  UI.prototype.setContentLoading = function (isLoading) {
    if (!this._runtime) return;
    this._runtime.contentLoading = (isLoading === true);
  };

  UI.prototype.init = function () {
    // Browser Back support:
    // Make LANDING the base history entry so Back from any in-app screen can return here.
    try {
      const baseUrl = location.pathname + location.search;
      history.replaceState({ wt: true, screen: STATES.LANDING }, "", baseUrl + "#home");
    } catch (_) { }

    // Populate footer with config values
    this.updateFooter();

    if (this._nav) this._nav.landingVariant = null;
    this.setState(STATES.LANDING);

    // Boot case: constructor already starts on LANDING, so the "Entering LANDING"
    // hook inside setState does not run on first load.
    let ep = null;
    if (this.storage && typeof this.storage.getEarlyPriceState === "function") {
      try { ep = this.storage.getEarlyPriceState() || null; } catch (_) { ep = null; }
    }

    const isEarly =
      !!(ep && String(ep.phase || "").toUpperCase() === "EARLY" && Number(ep.remainingMs || 0) > 0);

    if (isEarly) {
      this._stopPaywallTicker();
      this._startPaywallTicker();
    } else {
      this._stopPaywallTicker();
    }
  };

  UI.prototype.onStorageUpdated = function () {
    const rt = this._runtime || null;
    if (!rt) {
      this.render();
      return;
    }

    if (rt.gameOverPending === true) return;
    if (rt.finishingRun === true) return;
    if (rt.feedbackPending === true) return;
    if (rt.finishAfterFeedback === true) return;

    // Skip full re-render during active gameplay (avoids overlay/animation destruction).
    // The existing guards above cover transitions; this covers the stable PLAYING state.
    if (this.state === STATES.PLAYING) return;

    this.render();
  };

  UI.prototype.onStorageSaveFailed = function () {
    const msg = String(this.wording?.system?.storageSaveFailedToast || "").trim();
    if (!msg) return;

    // Non-blocking warning. Timing is config-driven (default bucket).
    toastNow(this.config, msg, { variant: "danger" });
  };


  UI.prototype.getStatsByItem = function () {
    return (this.storage && typeof this.storage.getStatsByItem === "function")
      ? this.storage.getStatsByItem()
      : {};
  };

  // Pool exhausted toast (RUN / PRACTICE / BONUS)
  // Contract: WT_WORDING.ui.poolExhausted{Mode} must be provided (no fallback).
  UI.prototype._maybeShowPoolExhaustedToast = function () {
    const exhausted =
      !!(this.storage &&
        typeof this.storage.hasSeenAllWordTraps === "function" &&
        this.storage.hasSeenAllWordTraps() === true);

    if (!exhausted) return;

    const mode = String(this._runtime?.runMode || "").trim();
    if (!mode) return;
    const key = `PLAYING:${mode}`;

    if (this._runtime && this._runtime.poolExhaustedToastKey === key) return;
    if (this._runtime) this._runtime.poolExhaustedToastKey = key;

    const uiWording = this.wording?.ui;
    if (!uiWording) return;

    let msgKey = "";
    switch (mode) {
      case "PRACTICE":
        msgKey = "poolExhaustedPractice";
        break;
      case "BONUS":
        msgKey = "poolExhaustedBonus";
        break;
      case "RUN":
      default:
        msgKey = "poolExhaustedRun";
        break;
    }

    const msg = String(uiWording[msgKey] || "").trim();
    if (!msg) return;

    const timing = getToastTiming(this.config, "");
    if (!timing) return;

    scheduleGameplayOverlay(msg, { delayMs: 0, durationMs: timing.durationMs, variant: "info" });
  };


  // Pool reshuffled toast (RUN only; one-shot from game.js state.poolReshuffled)
  // UX decision: show a single discreet info toast once per RUN (no spam).
  UI.prototype._maybeShowPoolReshuffledToast = function () {
    if (this.state !== STATES.PLAYING) return;

    const mode = String(this._runtime?.runMode || "").trim();
    if (mode !== "RUN") return;

    if (!this._runtime || this._runtime.poolReshuffleToastShown === true) return;

    let poolReshuffled = false;
    try {
      const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      poolReshuffled = (gs.poolReshuffled === true);
    } catch (_) {
      poolReshuffled = false;
    }

    if (poolReshuffled !== true) return;

    const msg = String(this.wording?.ui?.poolReshuffledToast || "").trim();
    if (!msg) return;

    const timing = getToastTiming(this.config, "");
    if (!timing) return;

    this._runtime.poolReshuffleToastShown = true;
    scheduleGameplayOverlay(msg, { delayMs: 0, durationMs: timing.durationMs, variant: "info" });
  };


  UI.prototype.setState = function (next) {
    const prev = this.state;

    // A waiting service-worker update must never cover an active run: hide the
    // toast outside LANDING and surface a deferred one when coming back.
    try {
      window.__WT_UI_STATE__ = next;
      if (next !== STATES.LANDING) {
        const updateToast = document.getElementById("update-toast");
        if (updateToast) updateToast.classList.remove("wt-toast--visible");
      } else if (typeof window.__WT_SHOW_PENDING_UPDATE__ === "function") {
        window.setTimeout(() => {
          try { window.__WT_SHOW_PENDING_UPDATE__(); } catch (_) { /* silent */ }
        }, 0);
      }
    } catch (_) { /* silent */ }

    try {
      if (this.config?.debug?.enabled && (prev === STATES.PLAYING || next === STATES.END || prev === STATES.END)) {
        console.warn("[WT_UI][END_DEBUG] setState", {
          prev,
          next,
          finishingRun: !!this._runtime?.finishingRun,
          hasGame: !!this.game
        });
      }
    } catch (_) { /* silent */ }

    // Fail-closed: never let PLAYING runtime leak into another screen.
    if (prev === STATES.PLAYING && next !== STATES.PLAYING && this._runtime) {
      const keepChanceOverlayVisible = (this._runtime.finishingRun === true);
      cleanupPlayingExit(this, { keepChanceOverlayVisible });
      this._runtime.finishingRun = false;
    }

    // END-only timers/flags must not leak outside END.
    if (prev === STATES.END && next !== STATES.END) {
      if (this._runtime?.endRecordMomentTimer) {
        try { window.clearTimeout(this._runtime.endRecordMomentTimer); } catch (_) { /* silent */ }
        this._runtime.endRecordMomentTimer = null;
      }
      if (this._runtime?.endAutoModalTimerId) {
        try { window.clearTimeout(this._runtime.endAutoModalTimerId); } catch (_) { /* silent */ }
        this._runtime.endAutoModalTimerId = null;
      }
      if (this._runtime?.finishFadeOutTimerId) {
        try { window.clearTimeout(this._runtime.finishFadeOutTimerId); } catch (_) { /* silent */ }
        this._runtime.finishFadeOutTimerId = null;
      }
      if (this._runtime?.finishFadeInStartTimerId) {
        try { window.clearTimeout(this._runtime.finishFadeInStartTimerId); } catch (_) { /* silent */ }
        this._runtime.finishFadeInStartTimerId = null;
      }
      if (this._runtime?.finishFadeCleanupTimerId) {
        try { window.clearTimeout(this._runtime.finishFadeCleanupTimerId); } catch (_) { /* silent */ }
        this._runtime.finishFadeCleanupTimerId = null;
      }
      if (this._runtime) this._runtime.endRecordMomentUntil = 0;
    }
    // Secret chest gesture must be per-END-screen attempt (never carry across screens)
    if (this._runtime && this._runtime.secretChest) {
      if (prev === STATES.END && next !== STATES.END) {
        this._runtime.secretChest.tapCount = 0;
        this._runtime.secretChest.lastTapAt = 0;
      }
      if (next === STATES.END && prev !== STATES.END) {
        this._runtime.secretChest.tapCount = 0;
        this._runtime.secretChest.lastTapAt = 0;
      }
    }

    // Price ticker (EARLY window) can be visible on PAYWALL and on LANDING (after PAYWALL).
    // Keep a single interval, and stop it when leaving both screens.
    if (prev === STATES.PAYWALL && next !== STATES.PAYWALL && next !== STATES.LANDING) {
      this._stopPaywallTicker();
    }
    if (prev === STATES.LANDING && next !== STATES.LANDING && next !== STATES.PAYWALL) {
      this._stopPaywallTicker();
    }
    if (prev === STATES.LANDING && next !== STATES.LANDING) {
      const enteredAt = Number(this._runtime?.landingEnteredAt || 0);
      if (enteredAt > 0 && this.storage && typeof this.storage.recordLandingTime === "function") {
        try { this.storage.recordLandingTime(Date.now() - enteredAt); } catch (_) { /* silent */ }
      }
      if (this._runtime) this._runtime.landingEnteredAt = 0;
    }

    // The levels wording of the paywall only holds for the visit that came from the levels page.
    if (prev === STATES.PAYWALL && next !== STATES.PAYWALL && this._runtime) this._runtime.paywallFromLevels = false;

    // Remember where PAYWALL was opened from (for "Not now" routing)
    if (next === STATES.PAYWALL && prev !== STATES.PAYWALL) {
      if (this._nav) this._nav.paywallFromState = prev; // END | LANDING | PLAYING (rare)
    }

    // Browser Back support (single step):
    // - LANDING is the base entry
    // - Any non-landing screen lives in ONE history entry (replaceState),
    //   so Back always returns to LANDING.
    try {
      const baseUrl = location.pathname + location.search;
      const hash = (next === STATES.LANDING) ? "#home" : "#app";

      if (next !== STATES.LANDING && prev === STATES.LANDING) {
        history.pushState({ wt: true, screen: next }, "", baseUrl + hash);
      } else {
        history.replaceState({ wt: true, screen: next }, "", baseUrl + hash);
      }
    } catch (_) { }

    this.state = next;

    // Pool exhausted toast: show once per entry into PLAYING (all modes)
    if (next === STATES.PLAYING && prev !== STATES.PLAYING) {
      this._maybeShowPoolExhaustedToast();
    }

    // Entering PAYWALL: ensure clean single ticker
    if (next === STATES.PAYWALL && prev !== STATES.PAYWALL) {
      if (this.storage && typeof this.storage.markPaywallShown === "function") {
        this.storage.markPaywallShown(prev); // Storage owns startedAt persistence
      }
      try {
        if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
          window.WT_Analytics.trackFunnel(
            "paywall_view",
            window.WT_Analytics.inferUiContext(this, {
              from_state: String(prev || "").trim().toLowerCase() || "other"
            })
          );
        }
      } catch (_) { /* silent */ }
      this._stopPaywallTicker();
      this._startPaywallTicker(); // UI-only: re-render to show ticking mm:ss (PAYWALL/LANDING)
    }

    // Entering LANDING: show the EARLY timer only if the window is active (after PAYWALL)
    if (next === STATES.LANDING && prev !== STATES.LANDING) {
      if (this._runtime) {
        this._runtime.landingEnteredAt = Date.now();
      }
      let ep = null;
      if (this.storage && typeof this.storage.getEarlyPriceState === "function") {
        try { ep = this.storage.getEarlyPriceState() || null; } catch (_) { ep = null; }
      }

      const isEarly =
        !!(ep && String(ep.phase || "").toUpperCase() === "EARLY" && Number(ep.remainingMs || 0) > 0);

      if (isEarly) {
        this._stopPaywallTicker();
        this._startPaywallTicker();
      } else {
        this._stopPaywallTicker();
      }
    }

    this.render();

    // BONUS start is owned by the run-start overlay dismissal flow.

    // END entry hooks(no gameplay interruptions)
    if (next === STATES.END && prev !== STATES.END) {

      // Micro-pics highlight (END-only)
      // Keep the computed END highlight so the END screen can actually use it.
      // We only avoid late toasts; we do NOT wipe the message here.
      try {
        const mp = this._runtime && this._runtime.microPics ? this._runtime.microPics : null;
        if (mp) {
          // Intentionally preserved.
        }
      } catch (_) { /* silent */ }

      // Anonymous stats sharing prompt (END-only, one-shot, post-completion only)
      try {
        if (typeof this._maybePromptStatsSharingMilestone === "function") {
          this._maybePromptStatsSharingMilestone();
        }
      } catch (_) { /* silent */ }

      // END celebration moment: new best, all mistakes cleared, or perfect bonus run.
      try {
        const cfg = this.config || {};
        const w = this.wording || {};
        const endW = w.end || {};
        const practiceW = w.practice || {};
        const bonusW = w.secretBonus || {};

        const lastRun = this._runtime?.lastRun || {};

        // One-shot: mastered celebration persistence (no modal required)
        try {
          const mastered =
            !!(this.storage && typeof this.storage.isMastered === "function" && this.storage.isMastered() === true);

          const already =
            !!(this.storage && typeof this.storage.hasMasteredCelebrated === "function" && this.storage.hasMasteredCelebrated() === true);

          if (mastered && !already && this.storage && typeof this.storage.markMasteredCelebrated === "function") {
            this.storage.markMasteredCelebrated();
          }
        } catch (_) { /* silent */ }

        const mode = String(lastRun.mode || "").trim();
        const isRun = (mode === "RUN");
        const isBonus = (mode === "BONUS");
        const isPractice = (mode === "PRACTICE");
        const newBest = (isRun || isBonus) && (lastRun.newBest === true);
        let practiceAllCleared = false;
        if (isPractice && this.storage && typeof this.storage.getActiveMistakesCount === "function") {
          try { practiceAllCleared = clampInt(this.storage.getActiveMistakesCount(), 0, 99999) === 0; } catch (_) { practiceAllCleared = false; }
        }

        let bonusPerfect = false;
        if (isBonus) {
          const shown = Array.isArray(lastRun.runItemIds) ? lastRun.runItemIds.length : 0;
          const score = clampInt(Number(lastRun.scoreFP || 0), 0, 99999);
          const accuracy = shown > 0 ? (score / shown) : -1;
          const tiers = Array.isArray(cfg?.secretBonus?.endTiers) ? cfg.secretBonus.endTiers : [];
          let bonusLevel = "";
          for (const t of tiers) {
            const key = String(t?.key || "").trim();
            const min = Number(t?.minAccuracy);
            if (!key || !Number.isFinite(min)) continue;
            if (accuracy >= min) {
              bonusLevel = key;
              break;
            }
          }
          bonusPerfect = (bonusLevel === "perfect");
        }

        const ms = Number(cfg?.ui?.endRecordMomentMs);

        const newBestTpl = isBonus
          ? String((w && w.secretBonus && w.secretBonus.newBest) || endW.newBest || "").trim()
          : String(endW.newBest || "").trim();
        const practiceCelebrateTpl = String(practiceW.celebrationAllCleared || practiceW.endLineAllFixed || "").trim();
        const bonusCelebrateTpl = String(bonusW.celebrationPerfect || "").trim();
        const celebrationLabel =
          newBest ? newBestTpl
            : practiceAllCleared ? practiceCelebrateTpl
              : bonusPerfect ? bonusCelebrateTpl
                : "";

        const enabled = (!!celebrationLabel && Number.isFinite(ms) && ms > 0);
        if (enabled) {
          if (!this._runtime) this._runtime = {};
          if (this._runtime.endRecordMomentTimer) {
            try { clearTimeout(this._runtime.endRecordMomentTimer); } catch (_) { /* silent */ }
            this._runtime.endRecordMomentTimer = null;
          }

          this._runtime.endRecordMomentUntil = Date.now() + ms;

          this._runtime.endRecordMomentTimer = setTimeout(() => {
            try {
              if (this._runtime) {
                this._runtime.endRecordMomentTimer = null;
                this._runtime.endRecordMomentUntil = 0;
              }
              this.render();
            } catch (_) { /* silent */ }
          }, ms);
        } else {
          if (this._runtime) this._runtime.endRecordMomentUntil = 0;
        }
      } catch (_) { /* silent */ }

      // END score victory animation (UI-only; no count-up; respects reduced motion)
      try {
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const scoreEl = document.querySelector(".wt-end-score");
        if (!scoreEl) return;

        // Restart animation cleanly on each END entry
        scoreEl.classList.remove("wt-end-score--celebrate");
        void scoreEl.offsetWidth; // force reflow (Safari-safe)
        scoreEl.classList.add("wt-end-score--celebrate");
      } catch (_) { /* silent */ }

    }




  };


  // ============================================
  // Modal helpers
  // ============================================

  UI.prototype.openModal = function (html, title, opts) {
    if (!this.modalEl || !this.modalContentEl) {
      if (window.WT_CONFIG?.debug?.enabled) console.error("[WT Debug] openModal ABORT: modalEl=", !!this.modalEl, "modalContentEl=", !!this.modalContentEl);
      return;
    }
    if (window.WT_CONFIG?.debug?.enabled) console.log("[WT Debug] openModal called, title=", title);
    // The home sheet sits above everything: close it so the dialog shows.
    try {
      document.querySelector("#wt-more:popover-open")?.hidePopover();
    } catch (_) { /* silent */ }
    // A11Y: store last focused element to restore on close
    try {
      if (this._runtime) this._runtime._lastFocusBeforeModal = document.activeElement || null;
    } catch (_) { /* silent */ }

    // A11Y: inert the main content so Tab cannot reach behind the modal
    try {
      const mainEl = document.querySelector(".wt-main");
      if (mainEl) mainEl.inert = true;
    } catch (_) { /* silent */ }

    this.modalEl.classList.remove("wt-hidden");
    this.modalEl.setAttribute("aria-hidden", "false");

    const modalClass = String(opts?.modalClass || "").trim();
    if (this._runtime) this._runtime._modalExtraClass = modalClass;
    if (this._runtime) this._runtime._modalKey = String(opts?.modalKey || "").trim();
    this.modalContentEl.classList.remove("wt-modal--sheet", "wt-modal--levelsheet");
    if (modalClass) {
      modalClass.split(/\s+/).filter(Boolean).forEach((cls) => {
        this.modalContentEl.classList.add(cls);
      });
    }

    const t = escapeHtml(String(title || "").trim());
    const closeLabel = escapeHtml(String(this.wording?.system?.close || "").trim());

    this.modalContentEl.innerHTML = `
  <div class="wt-modal-header">
    <div class="wt-row wt-row--spaced">
      <h2 id="wt-modal-title" class="wt-h2">${t}</h2>
      <button class="wt-btn wt-btn--ghost" data-action="close-modal" aria-label="${closeLabel}">&times;</button>
    </div>
  </div>
  ${html}
`;

    // UX: always start at top (content is scrollable and scroll position can persist)
    // Safari/reflow edge cases: reset now + on next frame.
    try {
      this.modalContentEl.scrollTop = 0;
      this.modalEl.scrollTop = 0;
      window.requestAnimationFrame(() => {
        try {
          this.modalContentEl.scrollTop = 0;
          this.modalEl.scrollTop = 0;
        } catch (_) { /* silent */ }
      });
    } catch (_) { /* silent */ }


    // A11Y: focus the first actionable element in the modal (close button)
    try {
      const first = this.modalContentEl.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (first && typeof first.focus === "function") first.focus();
    } catch (_) { /* silent */ }

    // A11Y: minimal focus trap (Tab/Shift+Tab loops inside modal)
    try {
      const self = this;
      const trap = function (e) {
        if (!e) return;
        if (!self.modalEl || self.modalEl.classList.contains("wt-hidden")) return;

        // A11Y: Escape closes the modal
        if (e.key === "Escape") {
          e.preventDefault();
          if (typeof self.closeModal === "function") self.closeModal();
          return;
        }

        if (e.key !== "Tab") return;
        const focusables = self.modalEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!focusables || focusables.length === 0) return;
        if (!focusables || focusables.length === 0) return;

        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === firstEl || active === self.modalEl) {
            e.preventDefault();
            if (lastEl && typeof lastEl.focus === "function") lastEl.focus();
          }
        } else {
          if (active === lastEl) {
            e.preventDefault();
            if (firstEl && typeof firstEl.focus === "function") firstEl.focus();
          }
        }
      };

      if (this._runtime) this._runtime._modalTrapHandler = trap;
      this.modalEl.addEventListener("keydown", trap);
    } catch (_) { /* silent */ }
  };


  UI.prototype.closeModal = function () {
    if (!this.modalEl || !this.modalContentEl) return;

    // A11Y: remove focus trap listener
    try {
      const h = this._runtime ? this._runtime._modalTrapHandler : null;
      if (h) this.modalEl.removeEventListener("keydown", h);
      if (this._runtime) this._runtime._modalTrapHandler = null;
    } catch (_) { /* silent */ }

    if (this._runtime) {
      this._runtime.secretBonusPending = false;
    }

    this.modalEl.classList.add("wt-hidden");
    this.modalEl.setAttribute("aria-hidden", "true");
    this.modalContentEl.classList.remove("wt-modal--sheet", "wt-modal--levelsheet");
    this.modalContentEl.innerHTML = "";
    if (this._runtime) this._runtime._modalExtraClass = "";
    if (this._runtime) this._runtime._modalKey = "";

    // A11Y: re-enable main content
    try {
      const mainEl = document.querySelector(".wt-main");
      if (mainEl) mainEl.inert = false;
    } catch (_) { /* silent */ }

    // A11Y: restore focus to the element that opened the modal (if still present)
    try {
      const prev = this._runtime ? this._runtime._lastFocusBeforeModal : null;
      if (this._runtime) this._runtime._lastFocusBeforeModal = null;

      if (prev && typeof prev.focus === "function" && document.contains(prev)) {
        prev.focus();
      }
    } catch (_) { /* silent */ }
  };

  // ---------------------------------------------------------------------------
  // Public leaderboard (module: leaderboard.js -> window.WT_UI_Leaderboard)
  // ---------------------------------------------------------------------------
  UI.prototype._leaderboardModule = function () {
    return (window.WT_UI_Leaderboard && typeof window.WT_UI_Leaderboard === "object")
      ? window.WT_UI_Leaderboard
      : null;
  };

  UI.prototype.openLeaderboardModal = function (opts) {
    const mod = this._leaderboardModule();
    if (!mod || typeof mod.openModal !== "function") return;
    return mod.openModal(this, {
      escapeHtml,
      toastNow,
      fillTemplate,
      clampInt,
      getLeaderboardContentVersion,
      initialTab: String(opts?.initialTab || "").trim()
    });
  };

  UI.prototype.openLeaderboardProfileModal = function () {
    return this.openLeaderboardModal({ initialTab: "profile" });
  };

  UI.prototype.switchLeaderboardTab = function (tabKey) {
    const mod = this._leaderboardModule();
    if (!mod || typeof mod.switchModalTab !== "function") return;
    return mod.switchModalTab(this, String(tabKey || "").trim());
  };

  UI.prototype.saveLeaderboardProfileFromModal = function () {
    const mod = this._leaderboardModule();
    if (!mod || typeof mod.saveProfileFromModal !== "function") return;
    return mod.saveProfileFromModal(this, {
      escapeHtml,
      toastNow,
      fillTemplate,
      clampInt,
      getLeaderboardContentVersion
    });
  };

  UI.prototype.leaveLeaderboard = function () {
    const mod = this._leaderboardModule();
    if (!mod || typeof mod.leaveFromModal !== "function") return;
    return mod.leaveFromModal(this);
  };

  UI.prototype.openHowToModal = function () {
    const w = this.wording || {};
    const how = w.howto || {};
    const ui = w.ui || {};
    const cfg = this.config || {};
    const poolSize = Number(cfg?.game?.poolSize);
    const maxChances = Number(cfg?.game?.maxChances);

    const isPrem = (this.storage && typeof this.storage.isPremium === "function")
      ? (this.storage.isPremium() === true)
      : false;

    // Pull live values from the engine (single source of truth)
    const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
    const scoreFP = Number(gs.scoreFP);
    const chancesLeft = Number(gs.chancesLeft);

    // No hardcoded fallback: if runtime values are missing, keep placeholders empty.
    const vars = {
      score: Number.isFinite(scoreFP) ? scoreFP : "",
      fpLong: String(ui.fpLong || "").trim(),
      maxChances: Number.isFinite(maxChances) ? maxChances : "",
      chancesLeft: Number.isFinite(chancesLeft) ? chancesLeft : (Number.isFinite(maxChances) ? maxChances : "")
    };

    const line = (s) => `<p>${escapeHtml(fillTemplate(String(s || "").trim(), vars))}</p>`;

    // Business section (Premium + Activate) is ONLY for non-premium users.
    let premiumHtml = "";
    if (!isPrem) {
      const premiumOnlyHint = String(how.premiumOnlyHint || "").trim();

      const paywallBullets = Array.isArray(w.paywall?.valueBullets) ? w.paywall.valueBullets : [];
      const premiumBulletsHtml = paywallBullets
        .map((b) => String(b || "").trim())
        .filter(Boolean)
        .map((b) => `<p class="wt-muted">&bull; ${escapeHtml(b)}</p>`)
        .join("");

      const upgradeCta = String(w.paywall?.cta || "").trim();
      const redeemLabel = String(w.paywall?.alreadyHaveCode || "").trim();

      premiumHtml = `
        <div class="wt-divider"></div>
        <div class="wt-actions wt-actions--compact">
          ${redeemLabel ? `<button class="wt-btn wt-btn--ghost" data-action="redeem-code">${escapeHtml(redeemLabel)}</button>` : ``}
          ${upgradeCta ? `<button class="wt-btn wt-btn--ghost" data-action="open-paywall">${escapeHtml(upgradeCta)}</button>` : ``}
        </div>
      `;
    }
    const html = `
     <p class="wt-how-line">${escapeHtml(String(how.howToPlayLine1 || "").trim())}</p>
<p class="wt-how-line">${escapeHtml(String(how.howToPlayLine2 || "").trim())}</p>
<p class="wt-how-line">${escapeHtml(String(how.howToPlayLine3 || "").trim())}</p>

<div class="wt-divider"></div>

      <div class="wt-stack wt-stack--sm">
        <p class="wt-question-title">
          ${escapeHtml(String(how.ruleTitle || "").trim())}
        </p>
        <p class="wt-muted">
          ${escapeHtml(fillTemplate(String(how.ruleSentence || "").trim(), vars))}
        </p>
      </div>

      ${premiumHtml}
    `;


    this.openModal(html, String(how.title || "").trim());
  };

  UI.prototype.openLevelProgressModal = function () {
    const w = this.wording || {};
    const cfg = this.config || {};
    const levelsW = (w.levels && typeof w.levels === "object") ? w.levels : {};
    const model = getCoffeeLevelModel(this.storage, cfg, w);
    const currentLevel = clampInt(model.state?.currentLevel, 0, 4);
    const current = model.current;
    const next = model.next;

    const currentLabel = String(levelsW.currentLabel || "").trim();
    const unlockedByLabel = String(levelsW.unlockedByLabel || "").trim();
    const nextLabel = String(levelsW.nextLabel || "").trim();
    const reachItLabel = String(levelsW.reachItLabel || "").trim();
    const progressionLabel = String(levelsW.progressionLabel || "").trim();
    const noLevelTitle = String(levelsW.noLevelTitle || "").trim();
    const noLevelBody = String(levelsW.noLevelBody || "").trim();
    const maxLevelBody = String(levelsW.maxLevelBody || "").trim();
    const currentPill = String(levelsW.currentPill || "").trim();
    const unlockedPill = String(levelsW.unlockedPill || "").trim();
    const lockedPill = String(levelsW.lockedPill || "").trim();

    const currentBlockHtml = (() => {
      if (!current) {
        return `
          <div class="wt-level-sheet__section">
            ${noLevelTitle ? `<p class="wt-level-sheet__eyebrow">${escapeHtml(noLevelTitle)}</p>` : ``}
            ${noLevelBody ? `<p class="wt-level-sheet__body">${escapeHtml(noLevelBody)}</p>` : ``}
          </div>
        `;
      }

      return `
        <div class="wt-level-sheet__section">
          ${currentLabel ? `<p class="wt-level-sheet__eyebrow">${escapeHtml(currentLabel)}</p>` : ``}
          <div class="wt-level-chip wt-level-chip--static">
            <span class="wt-level-chip__dot" aria-hidden="true"></span>
            <span>${escapeHtml(current.label)}</span>
          </div>
          ${unlockedByLabel ? `<p class="wt-level-sheet__eyebrow wt-level-sheet__eyebrow--tight">${escapeHtml(unlockedByLabel)}</p>` : ``}
          ${current.unlock ? `<p class="wt-level-sheet__body">${escapeHtml(current.unlock)}</p>` : ``}
        </div>
      `;
    })();

    const nextBlockHtml = (() => {
      if (currentLevel >= 4) {
        return `
          <div class="wt-level-sheet__section wt-level-sheet__section--soft">
            ${maxLevelBody ? `<p class="wt-level-sheet__body">${escapeHtml(maxLevelBody)}</p>` : ``}
          </div>
        `;
      }
      if (!next) return ``;

      return `
        <div class="wt-level-sheet__section wt-level-sheet__section--soft">
          ${nextLabel ? `<p class="wt-level-sheet__eyebrow">${escapeHtml(nextLabel)}</p>` : ``}
          <div class="wt-level-chip wt-level-chip--static wt-level-chip--muted">
            <span class="wt-level-chip__dot" aria-hidden="true"></span>
            <span>${escapeHtml(next.label)}</span>
          </div>
          ${reachItLabel ? `<p class="wt-level-sheet__eyebrow wt-level-sheet__eyebrow--tight">${escapeHtml(reachItLabel)}</p>` : ``}
          <p class="wt-level-sheet__body">${escapeHtml(next.unlock || "")}</p>
        </div>
      `;
    })();

    const progressionHtml = model.defs.map((item) => {
      const pill = item.current ? currentPill : (item.unlocked ? unlockedPill : lockedPill);
      const stateClass = item.current ? " wt-level-strip__item--current" : (item.unlocked ? " wt-level-strip__item--done" : "");
      return `
        <li class="wt-level-strip__item${stateClass}">
          <div class="wt-level-strip__main">
            <span class="wt-level-strip__dot" aria-hidden="true"></span>
            <div class="wt-level-strip__copy">
              <strong class="wt-level-strip__label">${escapeHtml(item.label)}</strong>
              <span class="wt-level-strip__meta">${escapeHtml(item.unlock)}</span>
            </div>
          </div>
          ${pill ? `<span class="wt-level-strip__pill">${escapeHtml(pill)}</span>` : ``}
        </li>
      `;
    }).join("");

    const html = `
      ${currentBlockHtml}
      ${nextBlockHtml}
      <div class="wt-level-sheet__section wt-level-sheet__section--progress">
        ${progressionLabel ? `<p class="wt-level-sheet__eyebrow">${escapeHtml(progressionLabel)}</p>` : ``}
        <ul class="wt-level-strip" role="list">
          ${progressionHtml}
        </ul>
      </div>
    `;

    this.openModal(html, String(levelsW.modalTitle || "").trim(), { modalClass: "wt-modal--sheet wt-modal--levelsheet" });
  };




  UI.prototype.openRedeemModal = function () {
    const w = this.wording || {};
    const how = w.howto || {};

    const placeholder = String(how.activationCodePlaceholder || "").trim();
    const phAttr = placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : "";

    // Prefill from storage single source of truth (no raw data access)
    let existingCode = "";
    if (this.storage && typeof this.storage.getStoredPremiumCode === "function") {
      try {
        existingCode = String(this.storage.getStoredPremiumCode() || "").trim();
      } catch (_) {
        existingCode = "";
      }
    }

    const valAttr = existingCode ? ` value="${escapeHtml(existingCode)}"` : "";

    const html = `
      <label class="wt-label" for="wt-code">${escapeHtml(String(how.activationCodeLabel || "").trim())}</label>
      <input id="wt-code" class="wt-input" autocomplete="off" inputmode="text"${phAttr}${valAttr} />
      <p class="wt-muted">${escapeHtml(String(how.activateLine2 || "").trim())}</p>

      <div class="wt-actions">
        <button class="wt-btn wt-btn--primary" data-action="confirm-redeem">${escapeHtml(String(how.activateCta || "").trim())}</button>
      </div>

      <p id="wt-code-msg" class="wt-muted" aria-live="polite"></p>
    `;

    this.openModal(html, String(how.activateTitle || "").trim());

    // UX: focus input (optional, safe)
    try {
      const input = this.modalContentEl ? this.modalContentEl.querySelector("#wt-code") : null;
      if (input && typeof input.focus === "function") input.focus();
      if (input && typeof input.setSelectionRange === "function" && existingCode) {
        input.setSelectionRange(existingCode.length, existingCode.length);
      }
    } catch (_) { /* silent */ }
  };


  UI.prototype.promptAutoRedeemIfReady = function () {
    // Guardrails: StorageManager is the source of truth, and prompt only once per page-load.
    if (this._runtime && this._runtime._autoRedeemPromptShown === true) return;

    const isPrem = (this.storage && typeof this.storage.isPremium === "function")
      ? (this.storage.isPremium() === true)
      : false;
    if (isPrem) return;

    if (!this.storage || typeof this.storage.getVanityCode !== "function") return;

    let code = "";
    try { code = String(this.storage.getVanityCode() || "").trim(); } catch (_) { code = ""; }
    if (!code) return;

    if (this._runtime) this._runtime._autoRedeemPromptShown = true;
    this.openAutoRedeemModal();
  };


  UI.prototype.openAutoRedeemModal = function () {
    const w = this.wording || {};
    const how = w.howto || {};

    const title = String(how.autoActivateTitle || "").trim();
    const l1 = String(how.autoActivateLine1 || "").trim();
    const l2 = String(how.autoActivateLine2 || "").trim();

    const cta = String(how.autoActivateCta || "").trim();
    const later = String(how.autoActivateLater || "").trim();

    const html = `
      ${l1 ? `<p>${escapeHtml(l1)}</p>` : ``}
      ${l2 ? `<p class="wt-muted">${escapeHtml(l2)}</p>` : ``}

      <div class="wt-actions">
        ${cta ? `<button class="wt-btn wt-btn--primary" data-action="auto-redeem-now">${escapeHtml(cta)}</button>` : ``}
        ${later ? `<button class="wt-btn wt-btn--secondary" data-action="auto-redeem-later">${escapeHtml(later)}</button>` : ``}
      </div>

      <p id="wt-auto-redeem-msg" class="wt-muted" aria-live="polite"></p>
    `;

    this.openModal(html, title);
  };


  UI.prototype._redeemVanityCodeNow = function () {
    const w = this.wording || {};
    const how = w.howto || {};

    const msg = this.modalContentEl ? this.modalContentEl.querySelector("#wt-auto-redeem-msg") : null;

    if (!this.storage || typeof this.storage.tryRedeemPremiumCode !== "function" || typeof this.storage.getVanityCode !== "function") {
      if (msg) msg.textContent = String(how.codeRejected || "").trim();
      return;
    }

    let code = "";
    try { code = String(this.storage.getVanityCode() || "").trim(); } catch (_) { code = ""; }
    if (!code) {
      if (msg) msg.textContent = String(how.codeRejected || "").trim();
      return;
    }

    const res = this.storage.tryRedeemPremiumCode(code);
    if (!res || res.ok !== true) {
      if (msg) msg.textContent = String(how.codeRejected || "").trim();
      return;
    }

    // Success: clear vanity key to prevent re-prompting
    if (typeof this.storage.clearVanityCode === "function") {
      try { this.storage.clearVanityCode(); } catch (_) { /* silent */ }
    }

    toastNow(this.config, String(how.codeOk || "").trim());
    this.closeModal();
    this.render();
  };


  UI.prototype._confirmRedeemCode = async function () {
    const w = this.wording || {};
    const how = w.howto || {};

    const input = this.modalContentEl ? this.modalContentEl.querySelector("#wt-code") : null;
    const msg = this.modalContentEl ? this.modalContentEl.querySelector("#wt-code-msg") : null;
    const confirmBtn = this.modalContentEl ? this.modalContentEl.querySelector('[data-action="confirm-redeem"]') : null;

    const code = String(input && input.value ? input.value : "").trim();
    if (!code) {
      if (msg) msg.textContent = String(how.enterCode || "").trim();
      return;
    }

    if (this.storage && typeof this.storage.tryRedeemPremiumCodeRemote === "function") {
      if (confirmBtn) confirmBtn.disabled = true;
      if (msg) msg.textContent = String(how.codeChecking || "").trim();

      let res = null;
      try {
        res = await this.storage.tryRedeemPremiumCodeRemote(code);
      } catch (_) {
        res = null;
      }

      if (confirmBtn) confirmBtn.disabled = false;

      const shouldTryLocalFallback =
        !res || (res.ok !== true && (res.reason === "REMOTE_UNAVAILABLE" || res.reason === "NOT_FOUND"));

      if (!shouldTryLocalFallback) {
        if (!res || res.ok !== true) {
          if (msg) msg.textContent = String(how.codeRejected || "").trim();
          return;
        }

        toastNow(this.config, String(how.codeOk || "").trim());
        this.closeModal();
        this.render();
        return;
      }
    }

    const cfg = this.config || {};
    const reRaw = String(cfg.premiumCodeRegex || "").trim();
    if (reRaw) {
      try {
        const re = new RegExp(reRaw);
        if (!re.test(code)) {
          if (msg) msg.textContent = String(how.codeInvalid || "").trim();
          return;
        }
      } catch (_) {
        // ignore (soft)
      }
    }

    if (!this.storage || typeof this.storage.tryRedeemPremiumCode !== "function") {
      if (msg) msg.textContent = String(how.codeRejected || "").trim();
      return;
    }

    const res = this.storage.tryRedeemPremiumCode(code);

    if (!res || res.ok !== true) {
      if (msg) msg.textContent = String(how.codeRejected || "").trim();
      return;
    }

    /// Success
    toastNow(this.config, String(how.codeOk || "").trim());
    this.closeModal();
    this.render();
  };


  // ============================================
  // Game flow
  // ============================================

  // V2 first-run framing:
  // - free users: shown during free runs only
  // - premium users: shown once on the first premium run
  // Persistence is owned by StorageManager.

  UI.prototype._canShowFirstRunFraming = function () {
    // Only from landing
    if (this.state !== STATES.LANDING) return false;

    if (!this.storage) return false;

    const runsUsed = Number(this.storage.getRunsUsed?.() || 0);

    // Free users: framing only during free runs
    const freeRuns = clampInt(this.config?.limits?.freeRuns, 0, 99);

    if (this.storage.isPremium && this.storage.isPremium()) {
      if (typeof this.storage.hasSeenPremiumFirstRunFraming !== "function") return false;
      return this.storage.hasSeenPremiumFirstRunFraming() !== true;
    }

    return runsUsed < freeRuns;
  };


  UI.prototype._openFirstRunFraming = function () {
    const w = this.wording || {};
    const fr = w.firstRun || {};
    const cfg = this.config || {};

    const poolSize = clampInt(cfg?.game?.poolSize, 1, 9999);
    const maxChances = clampInt(cfg?.game?.maxChances, 1, 99);
    const freeRuns = clampInt(cfg?.limits?.freeRuns, 0, 99);

    const vars = { poolSize, maxChances, freeRuns };

    let runsUsed = 0;
    if (this.storage && typeof this.storage.getRunsUsed === "function") {
      runsUsed = Number(this.storage.getRunsUsed() || 0);
    }

    const run1Lines = Array.isArray(fr.run1Lines) ? fr.run1Lines : [];
    const run2Lines = Array.isArray(fr.run2Lines) ? fr.run2Lines : [];
    const run3Lines = Array.isArray(fr.run3Lines) ? fr.run3Lines : [];
    const lines =
      runsUsed === 1
        ? run2Lines
        : runsUsed === 2
          ? run3Lines
          : run1Lines;

    const renderLines = (arr) => {
      return arr
        .map(s => String(s || "").trim())
        .filter(Boolean)
        .map((s, idx) => {
          const cls = idx === 0 ? "wt-meta wt-meta--strong" : "wt-meta";
          return `<p class="${cls}">${escapeHtml(fillTemplate(s, vars))}</p>`;
        })
        .join("");
    };

    const html = `
      ${renderLines(lines)}
          <div class="wt-actions">
                     <button class="wt-btn wt-btn--primary" data-action="start-run" aria-label="${escapeHtml(String(fr.ctaLabel || "").trim())}">
           ${escapeHtml(String(fr.ctaLabel || "").trim())}
         </button>

      </div>

    `;

    let modalTitle = String(fr.titleRun1 || "").trim() || String(w.system?.more || "").trim();
    if (runsUsed === 1 && String(fr.titleRun2 || "").trim()) {
      modalTitle = String(fr.titleRun2 || "").trim();
    } else if (runsUsed === 2 && String(fr.titleRun3 || "").trim()) {
      modalTitle = String(fr.titleRun3 || "").trim();
    }
    if (!modalTitle && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy for first-run framing modal title");
    }

    try { markSeenFirstRunFraming(this.storage); } catch (_) { }

    try {
      if (
        this.storage &&
        typeof this.storage.isPremium === "function" &&
        this.storage.isPremium() === true &&
        typeof this.storage.markSeenPremiumFirstRunFraming === "function"
      ) {
        this.storage.markSeenPremiumFirstRunFraming();
      }
    } catch (_) { }

    this.openModal(html, modalTitle);
  };


  UI.prototype._maybeTriggerMicroPic = function (res) {
    // Spec: only in RUN (never in practice)
    // Product rule (updated): micro-pics can surface during RUN via gameplay overlay, with cooldown.
    if (!this._runtime) return;
    const runMode = String(this._runtime?.runMode || "").trim();
    if (!runMode) return;
    if (runMode !== MODES.RUN) return;

    const mp = this._runtime.microPics;
    if (!mp) return;

    const w = this.wording || {};
    const mpc = (w.micropics && typeof w.micropics === "object") ? w.micropics : {};
    const cfg = this.config || {};

    const mpCfg = (cfg && cfg.microPics) ? cfg.microPics : null;
    if (!mpCfg) return;

    let answeredCount = 0;
    try {
      const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      const idx = Number(gs.idx);
      if (Number.isFinite(idx)) answeredCount = idx + 1;
    } catch (_) { /* keep 0 */ }

    const isCorrect = (res && res.isCorrect === true);

    // Live state after engine answer
    let chancesLeft = mp.prevChancesLeft;
    try {
      const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      if (gs.chancesLeft != null) chancesLeft = clampInt(gs.chancesLeft, 0, 99);
    } catch (_) { /* keep prev */ }

    // Detect chance loss strictly (observable state change)
    const prev = (mp.prevChancesLeft == null) ? chancesLeft : mp.prevChancesLeft;
    const chanceLost = (!isCorrect && Number.isFinite(prev) && Number.isFinite(chancesLeft) && chancesLeft < prev);

    // Update prev snapshot ASAP
    mp.prevChancesLeft = chancesLeft;

    // Maintain streak + momentum meter
    if (isCorrect) {
      mp.correctStreak = clampInt(mp.correctStreak + 1, 0, 9999);
      mp.maxCorrectStreak = Math.max(clampInt(mp.maxCorrectStreak, 0, 9999), mp.correctStreak);

      const momentumState = getMomentumMeterState(cfg, mp.correctStreak, runMode, mp.momentumLevel);
      if (momentumState) {
        const current = clampInt(mp.momentumLevel, 0, 4);
        const target = clampInt(momentumState.target, 0, 4);

        // Recovery must feel immediate:
        // after a loss, each correct answer rebuilds +1 visible segment
        // instead of waiting for the new streak to "catch up".
        mp.momentumLevel = Math.min(4, Math.max(target, current + 1));
      }
    } else {
      mp.correctStreak = 0;
      mp.flowTierShown = 0;

      // Any mistake loses the double-points charge.
      mp.momentumLevel = 0;
    }

    // Danger overlays are handled centrally (no micro-pic overlay on chance loss)
    // But we do want to mark the "post-mistake" window for recovery logic.
    if (chanceLost) {
      mp.justRecoveredFromMistake = true;
      mp.lastDangerAtCount = answeredCount;
      mp.lastDangerAtMs = Date.now();
    }

    // Timing bucket (no fallback): required for in-run micro-pics
    const timing = getToastTiming(cfg, "positive");
    if (!timing) return;

    const cooldownItems = Number(mpCfg.cooldownItems);
    if (!Number.isFinite(cooldownItems) || cooldownItems < 0 || cooldownItems > 99) return;

    function tryShowRunOverlay(msg, variant) {
      const m = String(msg || "").trim();
      if (!m) return false;

      // 1 message per answer (even if cooldownItems=0)
      if (answeredCount === clampInt(mp.lastToastAtCount, -9999, 9999)) return false;

      // Do not show a positive overlay on the exact same answer as a danger event.
      // Once the next valid answer lands, positives may resume normally.
      const lastDangerAtCount = clampInt(mp.lastDangerAtCount, -9999, 9999);
      if (answeredCount === lastDangerAtCount) return false;

      const canShowNow = (answeredCount - clampInt(mp.lastToastAtCount, -9999, 9999)) >= Math.floor(cooldownItems);
      if (!canShowNow) return false;

      scheduleGameplayOverlay(m, {
        delayMs: timing.delayMs,
        durationMs: timing.durationMs,
        variant: String(variant || "info"),
        cfg
      });
      mp.lastToastAtCount = answeredCount;
      return true;
    }

    function setEndHighlight(msg, variant, priority) {
      const m = String(msg || "").trim();
      if (!m) return;

      const p = Number(priority);
      if (!Number.isFinite(p)) return;

      const currentP = Number(mp.endHighlightPriority);
      const hasCurrent = Number.isFinite(currentP);

      if (!hasCurrent || p > currentP) {
        mp.endHighlight = m;
        mp.endHighlightVariant = String(variant || "").trim();
        mp.endHighlightPriority = Math.floor(p);
      }
    }


    // Chance loss handler: no gameplay micro-pic on this answer.
    // We can still set END-only highlights (no interruptions).
    if (chanceLost) {
      // Near-miss (one-shot per RUN): error that brings you down to 1 chance left.
      if (cfg?.microPics?.nearMissEnabled === true && chancesLeft === 1 && mp.nearMissShown !== true) {
        const msg = String(mpc.nearMiss || "").trim();
        setEndHighlight(msg, "info", 55);
        mp.nearMissShown = true;
      }

      // Repeated mistakes qualitative feedback (one-shot per RUN)
      const minWrong = Number(cfg?.microPics?.repeatMistakeWrongCountMin);
      if (Number.isFinite(minWrong) && minWrong > 0 && mp.repeatMistakeShown !== true) {
        const idNum = Number(res?.itemId);
        if (Number.isFinite(idNum) && this.storage && typeof this.storage.getItemStats === "function") {
          const st = this.storage.getItemStats(idNum) || null;
          const wc = Number(st?.wrongCount || 0);
          if (Number.isFinite(wc) && wc >= Math.floor(minWrong)) {
            const msg = String(mpc.repeatMistake || "").trim();
            setEndHighlight(msg, "info", 50);
            mp.repeatMistakeShown = true;
          }
        }
      }

      return;
    }


    // Survival highlight: reached 1 chance remaining at least once (RUN)
    // Rule: 1 message per answer max -> if survival shows, skip tier streak on this answer.
    if (isCorrect && chancesLeft === 1 && mp.survivalShown !== true) {
      const msg = String(mpc.runContinues || "").trim();
      if (tryShowRunOverlay(msg, "info")) {
        mp.survivalShown = true;
      }
      setEndHighlight(msg, "info", 40);
      return;
    }

    // Flow highlight (highest tier wins)
    const s = clampInt(mp.correctStreak, 0, 9999);




    // No fallback: thresholds must exist in WT_CONFIG.microPics.streakThresholds.
    const th = cfg?.microPics?.streakThresholds;
    const tLegendary = Number(th?.legendary);
    const tElite = Number(th?.elite);
    const tStrong = Number(th?.strong);
    const tBuilding = Number(th?.building);
    const tStart = Number(th?.start);

    const ok =
      Number.isFinite(tLegendary) &&
      Number.isFinite(tElite) &&
      Number.isFinite(tStrong) &&
      Number.isFinite(tBuilding) &&
      Number.isFinite(tStart);

    if (!ok) return;

    // Show at most one tier per answer (priority: highest)
    const tierOnce = (mp.tierShownOnce && typeof mp.tierShownOnce === "object") ? mp.tierShownOnce : null;

    const againTpl = String(mpc.streakAgainTemplate || "").trim();
    function againMsgFor(threshold) {
      if (!againTpl) return "";
      return String(fillTemplate(againTpl, { n: Math.floor(Number(threshold)), streak: s }) || "").trim();
    }

    // #3 Recovery non-chiffré (one-shot), même sans record
    if (mp.justRecoveredFromMistake === true && s >= tBuilding && mp.flowTierShown < tBuilding) {
      const msg = String(mpc.recovery || "").trim();
      if (tryShowRunOverlay(msg, "info")) {
        mp.flowTierShown = tBuilding;
        mp.justRecoveredFromMistake = false;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
        if (tierOnce) tierOnce.building = true;
        setEndHighlight(msg, "success", 70);
      }
      return;
    }

    if (s >= tLegendary && mp.flowTierShown < tLegendary) {
      const already = !!(tierOnce && tierOnce.legendary === true);
      const baseMsg = String(mpc.streakLegendary || "").trim();
      const msg = (already ? againMsgFor(tLegendary) : "") || baseMsg;

      if (tryShowRunOverlay(msg, "info")) {
        mp.flowTierShown = tLegendary;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
      }
      if (tierOnce) tierOnce.legendary = true;
      setEndHighlight(msg, "success", 100);
      mp.justRecoveredFromMistake = false;
      return;
    }
    if (s >= tElite && mp.flowTierShown < tElite) {
      const already = !!(tierOnce && tierOnce.elite === true);
      const baseMsg = String(mpc.streakElite || "").trim();
      const msg = (already ? againMsgFor(tElite) : "") || baseMsg;

      if (tryShowRunOverlay(msg, "info")) {
        mp.flowTierShown = tElite;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
      }
      if (tierOnce) tierOnce.elite = true;
      setEndHighlight(msg, "success", 90);
      mp.justRecoveredFromMistake = false;
      return;
    }
    if (s >= tStrong && mp.flowTierShown < tStrong) {
      const already = !!(tierOnce && tierOnce.strong === true);
      const baseMsg = String(mpc.streakStrong || "").trim();
      const msg = (already ? againMsgFor(tStrong) : "") || baseMsg;

      if (tryShowRunOverlay(msg, "success")) {
        mp.flowTierShown = tStrong;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
      }
      if (tierOnce) tierOnce.strong = true;
      setEndHighlight(msg, "success", 80);
      mp.justRecoveredFromMistake = false;
      return;
    }
    if (s >= tBuilding && mp.flowTierShown < tBuilding) {
      const already = !!(tierOnce && tierOnce.building === true);
      const baseMsg = String(mpc.streakBuilding || "").trim();
      const msg = (already ? againMsgFor(tBuilding) : "") || baseMsg;

      if (tryShowRunOverlay(msg, "info")) {
        mp.flowTierShown = tBuilding;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
      }
      if (tierOnce) tierOnce.building = true;
      setEndHighlight(msg, "success", 70);
      mp.justRecoveredFromMistake = false;
      return;
    }

    if (s >= tStart && mp.flowTierShown < tStart) {
      const already = !!(tierOnce && tierOnce.start === true);
      const baseMsg = String(mpc.streakStart || "").trim();
      const msg = (already ? againMsgFor(tStart) : "") || baseMsg;

      if (tryShowRunOverlay(msg, "info")) {
        mp.flowTierShown = tStart;
        mp.maxCorrectStreakDisplayed = Math.max(clampInt(mp.maxCorrectStreakDisplayed, 0, 9999), s);
      }
      if (tierOnce) tierOnce.start = true;
      setEndHighlight(msg, "success", 65);
      mp.justRecoveredFromMistake = false;
      return;
    }

    // End-of-run highlight (only meaningful if the run ended)
    const done = (res && res.done === true);
    if (done === true) {
      if (chancesLeft === 0 && answeredCount >= 6) {
        setEndHighlight(String(mpc.runEndedAllChancesUsed || "").trim(), "success", 60);
        return;
      }
    }


    return;

  };




  UI.prototype.startRun = function (mistakesOnly) {
    const cfg = this.config || {};
    const moCfg = cfg.mistakesOnly || {};
    const premium = (this.storage && typeof this.storage.isPremium === "function") ? this.storage.isPremium() : false;
    const startedFromLanding = (this.state === STATES.LANDING);
    let curatedFreeRunStartNumber = null;

    // Hook for live stats refresh during run (deck rebuild)
    // Exposed on the UI instance to avoid scope-related ReferenceError.
    this.getStatsByItem = () => {
      return (this.storage && typeof this.storage.getStatsByItem === "function")
        ? this.storage.getStatsByItem()
        : {};
    };

    // Snapshot at run start (anti-repetition seed)
    const statsByItem = this.getStatsByItem();

    // Snapshot PRACTICE backlog at run start (for END stats)
    let practiceBacklogAtStart = null;
    try {
      if (mistakesOnly === true && this.storage && typeof this.storage.getActiveMistakesCount === "function") {
        practiceBacklogAtStart = clampInt(this.storage.getActiveMistakesCount(), 0, 99999);
      }
    } catch (_) { practiceBacklogAtStart = null; }

    if (mistakesOnly === true && practiceBacklogAtStart === 0) {
      return;
    }

    if (mistakesOnly === true && moCfg.premiumOnly === true && !premium) {
      if (this._nav) this._nav.paywallFromState = this.state;
      this.setState(STATES.PAYWALL);
      return;
    }

    // PRACTICE gate (free users can start a limited number of practice runs)
    if (mistakesOnly === true && !premium) {
      if (!this.storage || typeof this.storage.consumePracticeOrBlock !== "function") {
        this.setState(STATES.PAYWALL);
        return;
      }

      const gate = this.storage.consumePracticeOrBlock();
      if (!gate || gate.ok !== true) {
        const limit = clampInt(this.config?.mistakesOnly?.freeRunsLimit, 0, 99);
        if (this.openFreeLimitReachedModal(this.wording?.practice, { limit })) return;
        if (this._nav) this._nav.paywallFromState = this.state;
        this.setState(STATES.PAYWALL);
        return;
      }
    }

    // RUN economy gate (free runs) is enforced at run start.
    if (mistakesOnly !== true && !premium) {
      if (!this.storage || typeof this.storage.consumeRunOrBlock !== "function") {
        this.setState(STATES.PAYWALL);
        return;
      }

      const gate = this.storage.consumeRunOrBlock();
      if (!gate || gate.ok !== true) {
        const limit = clampInt(this.config?.limits?.freeRuns, 0, 99);
        if (this.openFreeLimitReachedModal(this.wording?.end, { limit })) return;
        if (this._nav) this._nav.paywallFromState = this.state;
        this.setState(STATES.PAYWALL);
        return;
      }

      if (this.storage && typeof this.storage.getRunsUsed === "function") {
        const n = Number(this.storage.getRunsUsed());
        curatedFreeRunStartNumber = (Number.isFinite(n) && Math.floor(n) === n && n >= 1) ? n : null;
      }
    }

    this._runtime.practiceBacklogAtStart = practiceBacklogAtStart;
    if (startedFromLanding) {
      if (this.storage && typeof this.storage.markLandingNextRunStarted === "function") {
        this.storage.markLandingNextRunStarted();
      }
      this._runtime.landingRunCompletionPending = true;
    } else {
      this._runtime.landingRunCompletionPending = false;
    }

    // Provide a stable function reference to the engine (no free variable)
    const getStatsByItem = this.getStatsByItem;

    // Start engine after gate succeeded
    // Eligible pool for normal RUN / PRACTICE = full content set.
    const srcItems = Array.isArray(this._runtime?.contentItems) ? this._runtime.contentItems : [];
    const eligible = srcItems.slice();

    // Friend challenge (?challenge=1.2.3): first RUN of this visit replays the shared cards.
    const challengeIds = (mistakesOnly === true || this._runtime.challengeConsumed === true)
      ? []
      : getChallengeIdsFromUrl();
    const fixedIds = challengeIds.length >= 2 ? challengeIds : [];
    if (fixedIds.length) {
      this._runtime.challengeConsumed = true;
      trackUiFunnelEvent(this, "challenge_start", { challenge_size: fixedIds.length });
    }

    const state = this.game.start({
      items: eligible,
      statsByItem,
      getStatsByItem,
      config: cfg,
      fixedIds,

      // game.js contract: "RUN" | "PRACTICE" | "BONUS"
      mode: (mistakesOnly === true) ? MODES.PRACTICE : MODES.RUN,

      // RUN only: pass free-run number so game.js can prepend curated openings.
      runStartNumber: (mistakesOnly === true) ? null : curatedFreeRunStartNumber
    });


    this._runtime.runItemIds = [];
    this._runtime.runMistakeIds = [];
    this._runtime.runMode = (mistakesOnly === true) ? MODES.PRACTICE : MODES.RUN;

    // Leaderboard: fresh answer capture for this run (RUN only is submitted).
    this._runtime.currentRunId = generateRunUuid();
    this._runtime.runStartedAt = Date.now();
    this._runtime.currentQuestionShownAt = this._runtime.runStartedAt;
    this._runtime.runAnswerLog = [];
    this._runtime.lastFeedbackReview = null;
    this._runtime.reviewingFeedback = false;

    this._runtime.lastAnswer = null;
    this._runtime.feedbackPending = false;
    this._runtime.feedbackReveal = true;
    this._runtime.autoGameOverAfterFeedback = false;
    this._runtime.gameOverPending = false;
    this._runtime.secretBonusPending = false;
    this._runtime.poolCompleteCelebrationPending = false;

    if (this._runtime.feedbackRevealTimerId) {
      try { window.clearTimeout(this._runtime.feedbackRevealTimerId); } catch (_) { }
      this._runtime.feedbackRevealTimerId = null;
    }
    if (this._runtime.gameOverAfterFeedbackTimerId) {
      try { window.clearTimeout(this._runtime.gameOverAfterFeedbackTimerId); } catch (_) { }
      this._runtime.gameOverAfterFeedbackTimerId = null;
    }

    if (this._runtime.bonusAnswerFeedbackTimerId) {
      try { window.clearTimeout(this._runtime.bonusAnswerFeedbackTimerId); } catch (_) { }
      this._runtime.bonusAnswerFeedbackTimerId = null;
    }

    if (this._runtime.bonusEndTimerId) {
      try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
      this._runtime.bonusEndTimerId = null;
    }

    if (this._runtime.endRecordMomentTimer) {
      try { window.clearTimeout(this._runtime.endRecordMomentTimer); } catch (_) { }
      this._runtime.endRecordMomentTimer = null;
    }
    this._runtime.endRecordMomentUntil = 0;

    this._runtime.frozenItem = null;
    this._runtime.shareAnchorId = null;

    // Pool reshuffle toast guard (once per RUN)
    this._runtime.poolReshuffleToastShown = false;

    // One-shot per run: "New best score" toast (PLAYING)
    this._runtime.newBestScoreToastShown = false;

    // micro-pics reset (run-only)
    if (this._runtime.microPics) {
      this._runtime.microPics.correctStreak = 0;
      this._runtime.microPics.maxCorrectStreak = 0;
      this._runtime.microPics.momentumLevel = 0;
      this._runtime.microPics.flowTierShown = 0;
      this._runtime.microPics.twoChancesShown = false;
      this._runtime.microPics.survivalShown = false;
      this._runtime.microPics.lastToastAtCount = -999;
      this._runtime.microPics.lastDangerAtCount = -999;

      // #2/#3/#4 runtime flags (UI-only)
      this._runtime.microPics.justRecoveredFromMistake = false;
      this._runtime.microPics.maxCorrectStreakDisplayed = 0;

      // Near-miss + repeated mistakes (one-shot per RUN)
      this._runtime.microPics.nearMissShown = false;
      this._runtime.microPics.repeatMistakeShown = false;

      // Per-run memory: reset only at run start (not on chance loss)
      this._runtime.microPics.tierShownOnce = {
        start: false,
        building: false,
        strong: false,
        elite: false,
        legendary: false
      };

      // END-only highlight (no gameplay interruptions)
      this._runtime.microPics.endHighlight = "";
      this._runtime.microPics.endHighlightVariant = "";
      this._runtime.microPics.endHighlightPriority = -1;

      // snapshot chances at run start
      let startChances = clampInt(cfg?.game?.maxChances, 1, 99);
      try {

        const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
        if (gs.chancesLeft != null) startChances = clampInt(gs.chancesLeft, 0, 99);
      } catch (_) { /* keep cfg */ }

      this._runtime.microPics.prevChancesLeft = startChances;
    }

    // input safety
    this._runtime.answerLocked = false;

    // Option A: finish only after Continue
    this._runtime.finishAfterFeedback = false;

    const first = this.game.getCurrent();
    const firstId = Number(first?.id);
    this._runtime.shareAnchorId = Number.isFinite(firstId) ? firstId : null;

    if (state && state.done) {
      this._finishRun();
      return;
    }

    // Determine overlay run type (no fallback):
    // - Premium RUN => UNLIMITED
    // - PRACTICE => PRACTICE
    // - Free users => FREE or LAST_FREE based on runs balance after consuming
    let runType = "";
    try {
      const isPrem = (this.storage && typeof this.storage.isPremium === "function") ? (this.storage.isPremium() === true) : false;

      if (mistakesOnly === true) {
        runType = "PRACTICE";
      } else if (isPrem) {
        runType = "UNLIMITED";
      } else if (this.storage && typeof this.storage.getRunsBalance === "function") {
        const after = Number(this.storage.getRunsBalance());
        if (Number.isFinite(after)) {
          runType = (after === 0) ? "LAST_FREE" : "FREE";
        }
      }
    } catch (_) { runType = ""; }

    // Persist runType for PAYWALL rendering (e.g., headlineLastFree).
    this._runtime.runType = runType;

    try {
      if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
        window.WT_Analytics.trackFunnel(
          "run_start",
          window.WT_Analytics.inferUiContext(this, {
            mode: this._runtime.runMode,
            run_type: runType || ""
          })
        );
      }
    } catch (_) { /* silent */ }

    // PRACTICE: setState(PLAYING) first so the game screen renders underneath,
    // then overlay appears on top of it (not on top of END/LANDING).
    if (mistakesOnly === true) {
      if (!this._beforeUnloadHandler) {
        this._beforeUnloadHandler = (e) => {
          if (this.state !== STATES.PLAYING) return;
          e.preventDefault();
        };
        window.addEventListener("beforeunload", this._beforeUnloadHandler);
      }

      showRunStartOverlay(cfg, this.wording, this.game, "PRACTICE", null, () => {
        // overlay dismissed — game already visible, nothing else needed
      });

      this.setState(STATES.PLAYING);
      return;
    }
    // RUN normal: overlay only for LAST_FREE.
    if (!this._beforeUnloadHandler) {
      this._beforeUnloadHandler = (e) => {
        if (this.state !== STATES.PLAYING) return;
        e.preventDefault();
      };
      window.addEventListener("beforeunload", this._beforeUnloadHandler);
    }

    this.setState(STATES.PLAYING);

    if (runType === "LAST_FREE") {
      showRunStartOverlay(cfg, this.wording, this.game, "LAST_FREE", null, () => {
        // overlay dismissed — game already visible, nothing else needed
      });
    }
  };


  UI.prototype.openFreeLimitReachedModal = function (wordingBlock, vars) {
    const block = wordingBlock || {};
    const title = fillTemplate(String(block.freeLimitReachedTitle || "").trim(), vars || {});
    const body = fillTemplate(String(block.freeLimitReachedBody || "").trim(), vars || {});
    const cta = String(block.freeLimitReachedCta || "").trim();
    const close = String(block.freeLimitReachedClose || "").trim();

    if (!title || !body || typeof this.openModal !== "function") return false;

    const html = `
      <p class="wt-text-preline">${escapeHtml(body)}</p>
      <div class="wt-actions">
        ${cta ? `<button class="wt-btn wt-btn--primary" data-action="open-paywall">${escapeHtml(cta)}</button>` : ``}
        ${close ? `<button class="wt-btn wt-btn--secondary" data-action="close-modal">${escapeHtml(close)}</button>` : ``}
      </div>
    `;

    this.openModal(html, title);
    return true;
  };

  // Secret bonus: seen-only bonus run (seenCount > 0).
  // Does NOT consume run economy.
  // IMPORTANT: deck is consumed once (no reshuffle, no loop). BONUS ends when the deck is exhausted.

  UI.prototype.startSecretBonusRun = function () {
    const cfg = this.config || {};
    const premium = (this.storage && typeof this.storage.isPremium === "function") ? this.storage.isPremium() : false;

    // Bonus free runs gate (teaser premium)
    if (!premium) {
      const limit = clampInt(cfg?.secretBonus?.freeRunsLimit, 0, 99);
      const used = (this.storage && typeof this.storage.getSecretBonusFreeRunsUsed === "function")
        ? Number(this.storage.getSecretBonusFreeRunsUsed())
        : 0;

      if (Number.isFinite(limit) && limit > 0 && used >= limit) {
        this.openFreeLimitReachedModal(this.wording?.secretBonus, { limit });
        return;
      }

      // Free user increment: deferred AFTER deck check (avoid burning a free run on empty deck).
    }
    // Stats snapshot (source of truth for "seen")
    const statsByItem = (this.storage && typeof this.storage.getStatsByItem === "function")
      ? this.storage.getStatsByItem()
      : {};

    const srcItems = Array.isArray(this._runtime?.contentItems) ? this._runtime.contentItems : [];

    // Hook for live stats refresh during run (deck rebuild)
    const getStatsByItem = () => {
      return (this.storage && typeof this.storage.getStatsByItem === "function")
        ? this.storage.getStatsByItem()
        : {};
    };

    const state = this.game.start({
      items: srcItems,
      statsByItem,
      getStatsByItem,
      config: cfg,

      // MUST match game.js contract
      mode: MODES.BONUS
    });

    // No eligible seen-only deck: do nothing unless copy exists (no hardcoded fallback).
    if (state && state.done) {
      const msg = String(this.wording?.secretBonus?.noSeenWordsToast || "").trim();
      if (msg) toastNow(this.config, msg);
      return;
    }

    // Increment counter for free users only after the run really started.
    if (!premium) {
      if (this.storage && typeof this.storage.incrementSecretBonusFreeRunsUsed === "function") {
        this.storage.incrementSecretBonusFreeRunsUsed();
      }
    }
    this._runtime.runItemIds = [];
    this._runtime.runMistakeIds = [];
    this._runtime.runMode = MODES.BONUS;
    this._runtime.lastAnswer = null;
    this._runtime.feedbackPending = false;
    this._runtime.feedbackReveal = true;
    this._runtime.autoGameOverAfterFeedback = false;
    this._runtime.gameOverPending = false;
    this._runtime.secretBonusPending = false;
    this._runtime.poolCompleteCelebrationPending = false;

    if (this._runtime.feedbackRevealTimerId) {
      try { window.clearTimeout(this._runtime.feedbackRevealTimerId); } catch (_) { }
      this._runtime.feedbackRevealTimerId = null;
    }
    if (this._runtime.gameOverAfterFeedbackTimerId) {
      try { window.clearTimeout(this._runtime.gameOverAfterFeedbackTimerId); } catch (_) { }
      this._runtime.gameOverAfterFeedbackTimerId = null;
    }
    if (this._runtime.bonusAnswerFeedbackTimerId) {
      try { window.clearTimeout(this._runtime.bonusAnswerFeedbackTimerId); } catch (_) { }
      this._runtime.bonusAnswerFeedbackTimerId = null;
    }
    if (this._runtime.bonusEndTimerId) {
      try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
      this._runtime.bonusEndTimerId = null;
    }
    if (this._runtime.endRecordMomentTimer) {
      try { window.clearTimeout(this._runtime.endRecordMomentTimer); } catch (_) { }
      this._runtime.endRecordMomentTimer = null;
    }
    this._runtime.endRecordMomentUntil = 0;

    this._runtime.frozenItem = null;
    this._runtime.shareAnchorId = null;

    // One-shot per run: "New best score" toast (PLAYING)
    this._runtime.newBestScoreToastShown = false;
    // micro-pics reset (run-only)
    if (this._runtime.microPics) {
      this._runtime.microPics.correctStreak = 0;
      this._runtime.microPics.maxCorrectStreak = 0;
      this._runtime.microPics.momentumLevel = 0;
      this._runtime.microPics.flowTierShown = 0;
      this._runtime.microPics.survivalShown = false;
      this._runtime.microPics.lastToastAtCount = -999;
      this._runtime.microPics.lastDangerAtCount = -999;

      // Per-run memory: reset only at run start (not on chance loss)
      this._runtime.microPics.tierShownOnce = {
        start: false,
        building: false,
        strong: false,
        elite: false,
        legendary: false
      };

      let startChances = clampInt(cfg?.game?.maxChances, 1, 99);
      try {
        const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
        if (gs.chancesLeft != null) startChances = clampInt(gs.chancesLeft, 0, 99);
      } catch (_) { /* keep cfg */ }
      this._runtime.microPics.prevChancesLeft = startChances;
    }

    // input safety
    this._runtime.answerLocked = false;

    // Option A: finish only after Continue
    this._runtime.finishAfterFeedback = false;

    const first = this.game.getCurrent();
    const firstId = Number(first?.id);
    this._runtime.shareAnchorId = Number.isFinite(firstId) ? firstId : null;

    if (state && state.done) {
      this._finishRun();
      return;
    }

    // BONUS: setState first so the game screen renders underneath the overlay.
    // The fall animation is guarded by isOverlayVisible in _secretBonusFallStartOrSync.
    // BONUS: overlay FIRST, then setState. Order matters:
    // render() → _secretBonusFallStartOrSync() checks isOverlayVisible("wt-run-start-overlay").
    // If setState came first, the overlay wouldn't exist yet and the fall would start immediately.
    const bonusExtra = {};
    if (!premium) {
      const limit = clampInt(cfg?.secretBonus?.freeRunsLimit, 0, 99);
      const used = (this.storage && typeof this.storage.getSecretBonusFreeRunsUsed === "function")
        ? Number(this.storage.getSecretBonusFreeRunsUsed())
        : 0;
      const remaining = Math.max(0, limit - used);
      const tpl = String(this.wording?.secretBonus?.startOverlayFreeRunsLimitLine || "").trim();
      if (tpl && limit > 0) {
        bonusExtra.bonusLimitLine = fillTemplate(tpl, { remaining, limit });
      }
    }

    showRunStartOverlay(cfg, this.wording, this.game, "BONUS", bonusExtra, () => {
      // no-op: setState already called below
    });

    this.setState(STATES.PLAYING);

  };


  UI.prototype._scheduleHudPulseCleanup = function () {
    if (!this._runtime) return;

    const ms = Number(this.config?.ui?.gameplayPulseMs);
    if (!Number.isFinite(ms) || ms <= 0) return;

    if (this._runtime.hudPulseCleanupTimerId) {
      try { window.clearTimeout(this._runtime.hudPulseCleanupTimerId); } catch (_) { }
      this._runtime.hudPulseCleanupTimerId = null;
    }

    // Clean up HUD pulse classes + deltas without full re-render (avoids layout shift).
    this._runtime.hudPulseCleanupTimerId = window.setTimeout(() => {
      if (!this._runtime) return;
      this._runtime.hudPulseCleanupTimerId = null;
      if (this.state !== STATES.PLAYING) return;
      if (this._runtime.gameOverPending === true) return;

      const root = this.appEl || document.getElementById("app");
      if (!root) { this.render(); return; }

      let cleaned = false;
      let scoreFlashCleaned = false;

      const chancePill = root.querySelector(".wt-pill--danger-pulse");
      if (chancePill) {
        chancePill.classList.remove("wt-pill--danger-pulse");
        const delta = chancePill.querySelector(".wt-pill__delta");
        if (delta) delta.remove();
        cleaned = true;
      }

      const scorePill = root.querySelector(".wt-pill--score-flash");
      if (scorePill) {
        scorePill.classList.remove("wt-pill--score-flash");
        const delta = scorePill.querySelector(".wt-pill__delta");
        if (delta) delta.remove();
        cleaned = true;
        scoreFlashCleaned = true;
      }

      // Reset timestamps so next render() won't re-add them
      if (this._runtime.chanceLostPulseAt) this._runtime.chanceLostPulseAt = 0;
      if (this._runtime.scoreFlashAt) this._runtime.scoreFlashAt = 0;

      // Important: near-best is suppressed while scoreFlashOn is true.
      // When score flash ends, force a render so near-best can appear immediately.
      if (scoreFlashCleaned) {
        this.render();
        return;
      }

      if (!cleaned) this.render();
    }, Math.floor(ms) + 30);
  };


  UI.prototype.answer = function (choiceBool) {
    if (this.state !== STATES.PLAYING) return;
    if (!this._runtime) return;

    // If feedback is already pending, ignore (do NOT lock)
    if (this._runtime.feedbackPending === true) return;

    // HARD LOCK (mobile double tap / double click)
    if (this._runtime.answerLocked === true) return;
    this._runtime.answerLocked = true;

    // Snapshot chances BEFORE answering (for UI animation when a chance disappears)
    let prevChancesLeft = null;
    let prevScoreFP = null;

    try {
      const gsPrev = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};

      if (gsPrev.chancesLeft != null) prevChancesLeft = Number(gsPrev.chancesLeft);

      // Snapshot score BEFORE answering (needed for "new best" crossing detection)
      if (gsPrev.scoreFP != null) prevScoreFP = Number(gsPrev.scoreFP);
    } catch (_) { /* silent */ }

    const frozen = (this.game && typeof this.game.getCurrent === "function") ? this.game.getCurrent() : null;
    this._runtime.frozenItem = frozen;

    const picked = (choiceBool === true);
    const res = (this.game && typeof this.game.answer === "function") ? this.game.answer(picked) : null;
    try {
      if (res && window.WT_SFX) window.WT_SFX.play(res.isCorrect === true ? "correct" : "wrong");
    } catch (_) { /* sound must not interrupt gameplay */ }
    try {
      if (res && window.WT_PlayFx) {
        window.WT_PlayFx.note({
          correct: res.isCorrect === true,
          streak: Number(res.state?.correctStreak || 0)
        });
      }
    } catch (_) { /* decoration only */ }
    try {
      if (res?.isCorrect === true && res.state?.mode === MODES.RUN && res.state.correctStreak === 4) {
        trackUiFunnelEvent(this, "combo_unlocked", {
          mode: MODES.RUN,
          combo_activations: res.state.comboActivations,
          bonus_points: res.state.bonusPoints,
          score: res.state.scoreFP
        });
      }
    } catch (_) { /* analytics must not interrupt gameplay */ }
    // Flag a short-lived pulse when a chance is lost (CSS owns the actual animation)
    let chanceLost = false;
    let nowChancesLeft = null;

    try {
      const gsNow = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      nowChancesLeft = (gsNow.chancesLeft != null) ? Number(gsNow.chancesLeft) : null;

      chanceLost = (
        prevChancesLeft != null &&
        nowChancesLeft != null &&
        Number.isFinite(prevChancesLeft) &&
        Number.isFinite(nowChancesLeft) &&
        nowChancesLeft < prevChancesLeft
      );

      this._runtime.chanceLostPulseAt = chanceLost ? Date.now() : 0;

      const lastChanceEntered = (
        prevChancesLeft != null &&
        nowChancesLeft != null &&
        Number.isFinite(prevChancesLeft) &&
        Number.isFinite(nowChancesLeft) &&
        (prevChancesLeft > 1) &&
        (nowChancesLeft === 1)
      );
      this._runtime.lastChancePulseAt = lastChanceEntered ? Date.now() : 0;
      // PRACTICE: no score flash (consolidation mode, no performance feedback)
      const isPracticeMode = (String(this._runtime?.runMode || "").trim() === "PRACTICE");
      this._runtime.scoreFlashAt = (!isPracticeMode && res && res.isCorrect === true) ? Date.now() : 0;

      // New best (RUN/BONUS + premium): one-shot pulse + toast when you EXCEED the best during PLAYING.
      // Fail-closed: missing config/storage/wording => no celebration.
      try {
        const modeNow = String(this._runtime?.runMode || "RUN").trim();
        const isRun = (modeNow === "RUN");
        const isBonus = (modeNow === "BONUS");

        const cfg = this.config || {};
        const pbCfg = (cfg?.personalBest && typeof cfg.personalBest === "object") ? cfg.personalBest : null;
        const pbEnabled = !!(pbCfg && pbCfg.enabled === true);

        const toastMs = Number(cfg?.ui?.newBestScoreToastMs);
        const toastLine = String(this.wording?.playing?.newBestScore || "").trim();

        let bestScoreFP = null;

        if (premium === true && pbEnabled === true && this.storage) {
          if (isRun && typeof this.storage.getPersonalBest === "function") {
            const pb = this.storage.getPersonalBest() || null;
            const b = Number(pb?.bestScoreFP);
            if (Number.isFinite(b) && b > 0) bestScoreFP = Math.floor(b);
          } else if (isBonus && typeof this.storage.getBonusBest === "function") {
            const bb = this.storage.getBonusBest() || null;
            const b = Number(bb?.bestScoreFP);
            if (Number.isFinite(b) && b > 0) bestScoreFP = Math.floor(b);
          }
        }

        const gsNow2 = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
        const nowScoreFP = (gsNow2.scoreFP != null) ? Number(gsNow2.scoreFP) : NaN;

        const exceeded =
          (premium === true) &&
          (pbEnabled === true) &&
          (bestScoreFP != null) &&
          Number.isFinite(prevScoreFP) &&
          Number.isFinite(nowScoreFP) &&
          (prevScoreFP <= bestScoreFP) &&
          (nowScoreFP > bestScoreFP);

        if (exceeded) {
          // Pulse (already styled via .wt-pill--new-best)
          this._runtime.newBestPulseAt = Date.now();

          // Toast one-shot per run
          const canToast =
            (this._runtime.newBestScoreToastShown !== true) &&
            toastLine &&
            Number.isFinite(toastMs) &&
            toastMs > 0;

          if (canToast) {
            this._runtime.newBestScoreToastShown = true;

            // New best score: centered gameplay overlay (stronger than toast)
            scheduleGameplayOverlay(toastLine, {
              delayMs: 0,
              durationMs: Math.floor(toastMs),
              variant: "success"
            });
          }
        }
      } catch (_) { /* fail closed */ }
    } catch (_) {
      chanceLost = false;
      nowChancesLeft = null;
      this._runtime.chanceLostPulseAt = 0;
      this._runtime.lastChancePulseAt = 0;
      this._runtime.scoreFlashAt = 0;
    }

    // Ensure the time-based HUD deltas clear even if nothing else re-renders.
    this._scheduleHudPulseCleanup();


    // If engine didn't answer, unlock (fail-safe)
    if (!res) {
      this._runtime.answerLocked = false;
      return;
    }

    /// One-shot: first-time pool completion (200/200) celebration.
    // Source of truth: storage coverage + persisted "celebrated" flag (not transient engine signal).
    try {
      const runModeNow = String(this._runtime?.runMode || "").trim();
      if (!runModeNow) return;
      const isRunNow = (runModeNow === MODES.RUN);
      if (isRunNow) {
        const exhausted =
          !!(this.storage && typeof this.storage.hasSeenAllWordTraps === "function" && this.storage.hasSeenAllWordTraps() === true);

        const alreadyCelebrated =
          !!(this.storage && typeof this.storage.hasPoolCompleteCelebrated === "function" && this.storage.hasPoolCompleteCelebrated() === true);

        if (exhausted && !alreadyCelebrated) {
          if (this.storage && typeof this.storage.markPoolCompleteCelebrated === "function") {
            this.storage.markPoolCompleteCelebrated();
          }

          if (this._runtime) this._runtime.poolCompleteCelebrationPending = true;
          this._finishRun();
          return;
        }
      }
    } catch (_) { }

    // Game over rule (RUN / PRACTICE only):
    // - Freeze immediately
    // - Transition to END is deferred for the *effective* chance-loss overlay duration
    const runModeNow = String(this._runtime?.runMode || "").trim();
    if (!runModeNow) return;
    const isGameOverNow =
      (runModeNow !== MODES.BONUS) &&
      chanceLost &&
      Number.isFinite(nowChancesLeft) &&
      Number(nowChancesLeft) === 0;

    // Chance state overlays only (Last chance / Game over). No "-1 chance" overlay.
    // RUN/PRACTICE game-over overlays are intentionally deferred until after the fatal feedback is shown.
    if (
      chanceLost &&
      Number.isFinite(nowChancesLeft) &&
      Number(nowChancesLeft) <= 1 &&
      (runModeNow === MODES.BONUS || !isGameOverNow)
    ) {
      showChanceLostToast(this.config, this.wording, nowChancesLeft);
    }

    // Bonus: still sync the HUD on the final mistake (avoid stale "2/3" display on the last error).
    const shouldSyncFinalMistakeHud =
      isGameOverNow ||
      (
        runModeNow === "BONUS" &&
        chanceLost &&
        Number.isFinite(nowChancesLeft) &&
        Number(nowChancesLeft) === 0
      );

    if (shouldSyncFinalMistakeHud) {
      // Sync HUD mistakes immediately (avoid stale "2/3" display on the final mistake)
      try {
        const root = this.appEl || document.getElementById("app");
        const pill = root ? root.querySelector(".wt-pill--chances") : null;

        if (pill && Number.isFinite(nowChancesLeft)) {
          const uiW = (this.wording && this.wording.ui) ? this.wording.ui : {};
          const label = String(uiW.mistakesLabel || "").trim();

          const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
          const mcRaw = Number(gs.maxChances || this.config?.game?.maxChances);
          const mc = (Number.isFinite(mcRaw) && mcRaw > 0) ? Math.floor(mcRaw) : 0;

          const left = Math.max(0, Math.floor(Number(nowChancesLeft)));
          const mistakes = (mc > 0) ? Math.max(0, Math.min(mc, mc - left)) : 0;

          const visual = (mc > 0)
            ? Array(mc)
              .fill(null)
              .map((_, i) => {
                const isOn = i < mistakes;
                const isLast = isOn && mistakes > 0 && i === (mistakes - 1);
                return `<span class="wt-hud-lives__dot${isOn ? "" : " wt-hud-lives__dot--off"}${isLast ? " wt-hud-lives__dot--last" : ""}" aria-hidden="true"></span>`;
              })
              .join("")
            : "";

          pill.classList.remove("wt-pill--danger-pulse", "wt-pill--last-chance-pulse");
          pill.setAttribute("aria-label", label ? `${label}: ${mistakes}/${mc}` : `${mistakes}/${mc}`);
          pill.innerHTML = `
            <span>${label ? `${escapeHtml(label)}: ` : ""}${mistakes}/${mc}</span>
            ${visual ? `<span class="wt-hud-lives" aria-hidden="true">${visual}</span>` : ``}
          `;
        }
      } catch (_) { /* silent */ }
    }

    if (isGameOverNow) {
      // Block renders BEFORE recordAnswer: _save() → _emit() → onStorageUpdated is synchronous.
      // Without this, the dispatched event triggers render() while engine is done → blank screen.
      this._runtime.gameOverPending = true;
    }


    // BONUS game-over guard: block renders BEFORE recordAnswer.
    if (
      res.done === true &&
      String(this._runtime?.runMode || "").trim() === "BONUS" &&
      Number.isFinite(nowChancesLeft) &&
      Number(nowChancesLeft) === 0
    ) {
      this._runtime.gameOverPending = true;
    }

    // Normal path: record answer immediately
    if (this.storage && typeof this.storage.recordAnswer === "function") {
      this.storage.recordAnswer(res.itemId, res.isCorrect);
    }
    if (Number.isFinite(Number(res.itemId))) {
      const id = Number(res.itemId);
      this._runtime.runItemIds.push(id);

      // Leaderboard: capture the raw answer + think time for POST /score.
      // The worker recomputes the score from its own answer key, so `picked`
      // is what it verifies (not our client-side correctness).
      if (Array.isArray(this._runtime.runAnswerLog)) {
        const shownAt = Number(
          this._runtime.currentQuestionShownAt ||
          this._runtime.runStartedAt ||
          Date.now()
        );
        this._runtime.runAnswerLog.push({
          id,
          answer: picked === true,
          ms: clampInt(Date.now() - shownAt, 0, 10 * 60 * 1000)
        });
      }
      this._runtime.currentQuestionShownAt = Date.now();

      // Track per-run mistakes for END recap (dedup)
      if (res.isCorrect !== true) {
        if (!Array.isArray(this._runtime.runMistakeIds)) this._runtime.runMistakeIds = [];
        if (this._runtime.runMistakeIds.indexOf(id) === -1) this._runtime.runMistakeIds.push(id);
      }
    }



    // micro-pics evaluation happens AFTER the answer is validated (this function is the validation point)
    try {
      this._maybeTriggerMicroPic(res);
    } catch (_) {
      // silent: micro-pics must never break gameplay
    }

    this._runtime.lastAnswer = {
      isCorrect: (res.isCorrect === true),
      pickedAnswer: picked,
      correctAnswer: (res.correctAnswer === true || res.correctAnswer === false) ? res.correctAnswer : null,
      feedbackLine: String(res.feedbackLine || "").trim()
    };

    // A11Y: announce answer feedback via dedicated live region (avoid full-screen aria-live churn)
    try {
      const liveEl = document.getElementById("answer-feedback");
      if (liveEl) {
        const pw = (this.wording && this.wording.playing) ? this.wording.playing : {};

        const verdictText = (res.isCorrect === true)
          ? String(pw.feedbackTitleOk || "").trim()
          : String(pw.feedbackTitleBad || "").trim();

        const termEn = String(frozen?.termEn || "").trim();
        const explanation = String(res.feedbackLine || "").trim();

        const parts = [verdictText, termEn, explanation].filter(Boolean);
        const msg = parts.join(". ").replace(/\s+/g, " ").trim();

        if (msg) {
          liveEl.textContent = "";
          window.setTimeout(() => { liveEl.textContent = msg; }, 0);
        }
      }
    } catch (_) { /* silent */ }

    const runMode = String(this._runtime?.runMode || "").trim();
    if (!runMode) return;
    const sbFeedback = String(this.config?.secretBonus?.feedback || "").trim();

    if (runMode === MODES.BONUS) {

      // Terms-box visual feedback (BONUS): stash verdict, apply after render.
      const bonusFlashClass = (res.isCorrect === true) ? "wt-terms-box--successflash" : "wt-terms-box--mistakeflash";

      // BONUS: no pause between items — immediate fall restart after every answer.

      // End handling: game over or deck exhausted
      if (res.done === true) {
        const endedByGameOver = (Number.isFinite(nowChancesLeft) && Number(nowChancesLeft) === 0);

        if (endedByGameOver) {
          // Show flash on the fatal answer before transitioning to game over
          const goFlashMsRaw = Number(this.config?.secretBonus?.feedbackFlashMs);
          const goFlashMs =
            (Number.isFinite(goFlashMsRaw) && goFlashMsRaw > 0 && goFlashMsRaw <= 1000)
              ? Math.floor(goFlashMsRaw)
              : 0;

          if (goFlashMs > 0) {
            try {
              const root = this.appEl || document.getElementById("app");
              const tb = root ? root.querySelector(".wt-terms-box") : null;
              if (tb) {
                tb.classList.remove("wt-terms-box--mistakeflash", "wt-terms-box--successflash");
                void tb.offsetWidth;
                tb.classList.add(bonusFlashClass);
              }
            } catch (_) { /* silent */ }

            window.setTimeout(() => {
              if (!this._runtime) return;
              this._runtime.answerLocked = false;
              this._enterGameOverDelay();
            }, goFlashMs);

            return;
          }

          this._runtime.answerLocked = false;
          this._enterGameOverDelay();
          return;
        }

        // Deck exhausted: flash on last answer, then show toast, then END
        const deFlashMsRaw = Number(this.config?.secretBonus?.feedbackFlashMs);
        const deFlashMs =
          (Number.isFinite(deFlashMsRaw) && deFlashMsRaw > 0 && deFlashMsRaw <= 1000)
            ? Math.floor(deFlashMsRaw)
            : 0;

        // Flash on last item
        if (deFlashMs > 0) {
          try {
            const root = this.appEl || document.getElementById("app");
            const tb = root ? root.querySelector(".wt-terms-box") : null;
            if (tb) {
              tb.classList.remove("wt-terms-box--mistakeflash", "wt-terms-box--successflash");
              void tb.offsetWidth;
              tb.classList.add(bonusFlashClass);
            }
          } catch (_) { /* silent */ }
        }

        const bonusTiming = getToastTiming(this.config);
        const bonusDurationMs = bonusTiming ? bonusTiming.durationMs : null;
        const msg = String(this.wording?.secretBonus?.endDeckExhaustedToast || "").trim();

        const hasToast = !!(msg && bonusDurationMs != null);
        const toastMs = hasToast ? Math.max(0, Math.floor(bonusDurationMs)) : 0;

        // Total delay: flash + toast (sequential)
        const totalDelayMs = deFlashMs + toastMs;

        this._runtime.feedbackPending = false;
        this._runtime.lastAnswer = null;
        this._runtime.frozenItem = null;
        this._runtime.finishAfterFeedback = false;

        if (totalDelayMs > 0) {
          if (this._runtime.bonusEndTimerId) {
            try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
            this._runtime.bonusEndTimerId = null;
          }

          // After flash delay, show toast then transition
          this._runtime.bonusEndTimerId = window.setTimeout(() => {
            if (!this._runtime) return;
            this._runtime.bonusEndTimerId = null;

            if (hasToast) {
              cancelScheduledToast();
              if (this._beforeUnloadHandler) {
                window.removeEventListener("beforeunload", this._beforeUnloadHandler);
                this._beforeUnloadHandler = null;
              }
              showGameplayOverlay(msg, {
                durationMs: Math.floor(toastMs),
                variant: "success",
                cfg: this.config
              });

              this._runtime.bonusEndTimerId = window.setTimeout(() => {
                if (this._runtime) this._runtime.bonusEndTimerId = null;
                this._runtime.answerLocked = false;
                this._finishRun();
              }, toastMs);

              return;
            }

            this._runtime.answerLocked = false;
            this._finishRun();
          }, deFlashMs);

          return;
        }

        this._runtime.answerLocked = false;
        this._finishRun();
        return;
      }

      // Not done: flash on CURRENT terms-box, then swap words in place after delay.
      const feedbackFlashMsRaw = Number(this.config?.secretBonus?.feedbackFlashMs);
      const feedbackFlashMs =
        (Number.isFinite(feedbackFlashMsRaw) && feedbackFlashMsRaw > 0 && feedbackFlashMsRaw <= 1000)
          ? Math.floor(feedbackFlashMsRaw)
          : 0;

      // Apply flash on current item (DOM not yet rebuilt)
      try {
        const root = this.appEl || document.getElementById("app");
        const tb = root ? root.querySelector(".wt-terms-box") : null;
        if (tb) {
          tb.classList.remove("wt-terms-box--mistakeflash", "wt-terms-box--successflash");
          void tb.offsetWidth;
          tb.classList.add(bonusFlashClass);
        }
      } catch (_) { /* silent */ }

      if (feedbackFlashMs > 0) {
        window.setTimeout(() => {
          if (!this._runtime) return;
          if (this.state !== STATES.PLAYING) return;
          if (String(this._runtime?.runMode || "").trim() !== "BONUS") return;

          this._runtime.answerLocked = false;

          // Swap words in place (no full innerHTML rebuild)
          try {
            const nextItem = (this.game && typeof this.game.getCurrent === "function") ? this.game.getCurrent() : null;
            if (nextItem) {
              const root = this.appEl || document.getElementById("app");
              const words = root ? root.querySelectorAll(".wt-term-word") : [];
              if (words.length >= 1) {
                words[0].textContent = String(nextItem.termEn || "").trim();
              }

              const sbf = this._runtime?.secretBonusFall;
              if (sbf) {
                sbf.itemKey = "";
                sbf.y01 = 0;
                sbf.lastTs = 0;
                sbf.wasInWarning = false;
              }

              // Remove flash class
              const tb = root ? root.querySelector(".wt-terms-box") : null;
              if (tb) {
                tb.classList.remove("wt-terms-box--mistakeflash", "wt-terms-box--successflash");
                tb.style.transform = "translate3d(0px, 0px, 0px)";
              }
            }
          } catch (_) { /* silent */ }

          try {
            this._secretBonusFallStartOrSync();
          } catch (_) { /* silent */ }
        }, feedbackFlashMs);

        return;
      }

      // Fallback: no flash configured, immediate render
      this._runtime.answerLocked = false;
      this.render();

      try {
        this._secretBonusFallStartOrSync();
      } catch (_) { /* silent */ }

      return;
    }

    // Default flow (Option A): show feedback and wait for Continue.
    // UX: if a chance was lost, give Chances a short solo moment before showing the feedback block.
    if (this._runtime.feedbackRevealTimerId) {
      try { window.clearTimeout(this._runtime.feedbackRevealTimerId); } catch (_) { }
      this._runtime.feedbackRevealTimerId = null;
    }

    if (runMode === MODES.PRACTICE && res.done === true) {
      this._runtime.feedbackPending = true;
      this._runtime.finishAfterFeedback = true;
    }


    this._runtime.feedbackPending = true;
    // If last item, do NOT end immediately. End after Continue.
    this._runtime.finishAfterFeedback = (res.done === true);
    this._runtime.autoGameOverAfterFeedback = isGameOverNow;

    // Single source of truth for timing: WT_CONFIG.ui.toast (schema plat)
    const timing = getToastTiming(this.config);
    const focusMs = timing ? Number(timing.delayMs) : NaN;
    const postFeedbackTiming = getToastTiming(this.config, "scoreGained");
    const postFeedbackMsRaw = postFeedbackTiming ? Number(postFeedbackTiming.durationMs) : NaN;
    const postFeedbackMs =
      (Number.isFinite(postFeedbackMsRaw) && postFeedbackMsRaw >= 600 && postFeedbackMsRaw <= 2000)
        ? Math.floor(postFeedbackMsRaw)
        : 900;

    const scheduleFatalGameOver = () => {
      if (!isGameOverNow) return;
      if (!this._runtime) return;

      if (this._runtime.gameOverAfterFeedbackTimerId) {
        try { window.clearTimeout(this._runtime.gameOverAfterFeedbackTimerId); } catch (_) { }
        this._runtime.gameOverAfterFeedbackTimerId = null;
      }

      this._runtime.gameOverAfterFeedbackTimerId = window.setTimeout(() => {
        if (!this._runtime) return;
        this._runtime.gameOverAfterFeedbackTimerId = null;
        if (this.state !== STATES.PLAYING) return;
        if (this._runtime.feedbackPending !== true) return;

        showChanceLostToast(this.config, this.wording, nowChancesLeft);
        this._runtime.autoGameOverAfterFeedback = false;
        this._enterGameOverDelay();
      }, postFeedbackMs);
    };

    // UX: only apply the "solo moment" if timing is explicitly valid in WT_CONFIG.ui.toast
    if (chanceLost && Number.isFinite(focusMs) && focusMs > 0) {
      this._runtime.feedbackReveal = false;
      this.render();

      this._runtime.feedbackRevealTimerId = window.setTimeout(() => {
        if (!this._runtime) return;
        if (this.state !== STATES.PLAYING) return;
        if (this._runtime.feedbackPending !== true) return;

        this._runtime.feedbackRevealTimerId = null;
        this._runtime.feedbackReveal = true;
        this.render();
        scheduleFatalGameOver();
        scheduleFeedbackAutoAdvance(this);
      }, Math.floor(focusMs));

      return;
    }

    this._runtime.feedbackReveal = true;
    this.render();
    scheduleFatalGameOver();
    scheduleFeedbackAutoAdvance(this);

    try {
      const normalFlashClass = (res.isCorrect === true)
        ? "wt-terms-box--successflash"
        : "wt-terms-box--mistakeflash";

      window.requestAnimationFrame(() => {
        const root = this.appEl || document.getElementById("app");
        const tb = root ? root.querySelector(".wt-terms-box") : null;
        if (!tb) return;

        tb.classList.remove("wt-terms-box--mistakeflash", "wt-terms-box--successflash");
        void tb.offsetWidth;
        tb.classList.add(normalFlashClass);
      });
    } catch (_) { /* silent */ }
  };



  UI.prototype.reviewLastFeedback = function () {
    if (this.state !== STATES.PLAYING) return;
    const review = this._runtime?.lastFeedbackReview;
    if (!review || !review.item || !review.answer) return;
    if (this._runtime.feedbackPending === true || this._runtime.answerLocked === true) return;

    clearFeedbackAutoAdvance(this);
    this._runtime.reviewingFeedback = true;
    this._runtime.feedbackPending = true;
    this._runtime.feedbackReveal = true;
    this._runtime.frozenItem = review.item;
    this._runtime.lastAnswer = { ...review.answer };
    this._runtime.answerLocked = true;
    this.render();
  };

  UI.prototype.continueAfterFeedback = function () {
    if (this.state !== STATES.PLAYING) return;
    if (!this._runtime || !this._runtime.feedbackPending) return;

    if (this._runtime.autoGameOverAfterFeedback === true) {
      if (this._runtime.gameOverAfterFeedbackTimerId) {
        try { window.clearTimeout(this._runtime.gameOverAfterFeedbackTimerId); } catch (_) { }
        this._runtime.gameOverAfterFeedbackTimerId = null;
      }

      showChanceLostToast(this.config, this.wording, 0);
      this._runtime.autoGameOverAfterFeedback = false;
      this._enterGameOverDelay();
      return;
    }

    // Leaving a review: restore the current question without advancing.
    if (this._runtime.reviewingFeedback === true) {
      clearFeedbackAutoAdvance(this);
      this._runtime.feedbackPending = false;
      this._runtime.feedbackReveal = true;
      this._runtime.reviewingFeedback = false;
      this._runtime.lastAnswer = null;
      this._runtime.frozenItem = null;
      this._runtime.answerLocked = false;
      this.render();
      return;
    }

    const shouldFinish = (this._runtime.finishAfterFeedback === true);

    if (!shouldFinish && this._runtime.frozenItem && this._runtime.lastAnswer) {
      this._runtime.lastFeedbackReview = {
        item: this._runtime.frozenItem,
        answer: { ...this._runtime.lastAnswer }
      };
    }

    clearFeedbackAutoAdvance(this);

    // leaving feedback: cancel any pending (not-yet-shown) toast to avoid cross-state surprises
    cancelScheduledToast();

    if (this._runtime.feedbackRevealTimerId) {
      try { window.clearTimeout(this._runtime.feedbackRevealTimerId); } catch (_) { }
      this._runtime.feedbackRevealTimerId = null;
    }

    this._runtime.feedbackPending = false;
    this._runtime.feedbackReveal = true;
    this._runtime.lastAnswer = null;
    this._runtime.frozenItem = null;
    this._runtime.finishAfterFeedback = false;
    this._runtime.autoGameOverAfterFeedback = false;

    // unlock answers for next item
    this._runtime.answerLocked = false;

    // Clear stale pulse timestamps + cancel cleanup timer (prevents animation restart on next render)
    this._runtime.chanceLostPulseAt = 0;
    this._runtime.scoreFlashAt = 0;
    if (this._runtime.hudPulseCleanupTimerId) {
      try { window.clearTimeout(this._runtime.hudPulseCleanupTimerId); } catch (_) { }
      this._runtime.hudPulseCleanupTimerId = null;
    }

    if (shouldFinish) {
      this._finishRun();
      return;
    }

    this.render();
  };

  // ============================================
  // Game-over delay (factored — all modes)
  // ============================================
  // Single entry point for the "freeze PLAYING → wait for overlay → END" transition.
  // Contract:
  //   1. Block all renders (gameOverPending)
  //   2. Lock input (answerLocked) — prevents fall-timeout or tap during delay
  //   3. Stop fall animation (BONUS only, idempotent elsewhere)
  //   4. Cancel overlay auto-hide timer (overlay stays until render() leaves PLAYING)
  //   5. Clear feedback state (frozenItem, lastAnswer, feedbackPending)
  //   6. Cancel any pending feedback-reveal timer
  //   7. Schedule _finishRun after overlay duration (or immediate if config invalid)
  //
  // Callers must still:
  //   - Show the overlay BEFORE calling this (showChanceLostToast)
  //   - Record the answer to storage BEFORE calling this
  //   - Sync HUD if needed BEFORE calling this
  UI.prototype._enterGameOverDelay = function () {
    if (!this._runtime) { this._finishRun(); return; }

    // 1. Block renders
    this._runtime.gameOverPending = true;

    // 2. Lock input
    this._runtime.answerLocked = true;

    // 3. Stop fall animation (idempotent if not running / not BONUS)
    this._secretBonusFallStop();

    // 4. Cancel overlay auto-hide timer
    if (chanceLostOverlayTimer) {
      clearTimeout(chanceLostOverlayTimer);
      chanceLostOverlayTimer = null;
    }

    // 5. Clear feedback state
    this._runtime.feedbackPending = false;
    this._runtime.feedbackReveal = true;
    this._runtime.lastAnswer = null;
    this._runtime.frozenItem = null;
    this._runtime.finishAfterFeedback = false;

    // 6. Cancel pending feedback-reveal timer
    if (this._runtime.feedbackRevealTimerId) {
      try { window.clearTimeout(this._runtime.feedbackRevealTimerId); } catch (_) { }
      this._runtime.feedbackRevealTimerId = null;
    }

    // 7. Schedule _finishRun after overlay duration
    // Duration source of truth: WT_CONFIG.ui.chanceLostOverlayMs + gameplayPulseMs (game over extension)
    const baseDurationMs = Number(this.config?.ui?.chanceLostOverlayMs);

    // One-shot hook used by the chance-lost overlay to skip immediately to END on tap.
    try { window.__wtGameOverSkipToEnd = null; } catch (_) { }

    if (Number.isFinite(baseDurationMs) && baseDurationMs >= 200 && baseDurationMs <= 3000) {
      let durationMs = baseDurationMs;

      const extraMs = Number(this.config?.ui?.gameplayPulseMs);
      if (Number.isFinite(extraMs) && extraMs >= 0 && extraMs <= 2000) {
        durationMs = baseDurationMs + Math.floor(extraMs);
      }
      if (durationMs > 3000) durationMs = 3000;

      // Cancel any existing end timer (idempotent)
      if (this._runtime.bonusEndTimerId) {
        try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
        this._runtime.bonusEndTimerId = null;
      }

      try {
        window.__wtGameOverSkipToEnd = () => {
          if (this.state !== STATES.PLAYING) return;

          if (this._runtime && this._runtime.bonusEndTimerId) {
            try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
            this._runtime.bonusEndTimerId = null;
          }

          try { window.__wtGameOverSkipToEnd = null; } catch (_) { }

          if (this._runtime) this._runtime.gameOverPending = false;
          this._finishRun();
        };
      } catch (_) { }

      this._runtime.bonusEndTimerId = window.setTimeout(() => {
        if (this._runtime) this._runtime.bonusEndTimerId = null;
        try { window.__wtGameOverSkipToEnd = null; } catch (_) { }

        if (this.state !== STATES.PLAYING) return;
        if (this._runtime) this._runtime.gameOverPending = false;
        this._finishRun();
      }, Math.floor(durationMs));
    } else {
      // Fail-safe: invalid config → end immediately
      try { window.__wtGameOverSkipToEnd = null; } catch (_) { }
      this._runtime.gameOverPending = false;
      this._finishRun();
    }
  };

  UI.prototype._finishRun = function () {
    // Idempotent: if we're already in END, do nothing (prevents "double END screen" from late timers)
    if (this.state === STATES.END) return;

    // Block storage-triggered renders during _finishRun (recordRunComplete + markPostCompletion
    // both call _save() → _emit() → onStorageUpdated() → render() while still in PLAYING).
    if (this._runtime) this._runtime.finishingRun = true;

    try { window.__wtGameOverSkipToEnd = null; } catch (_) { /* silent */ }

    cleanupPlayingExit(this, { keepChanceOverlayVisible: true });

    // Snapshot result BEFORE clearing runtime
    const gameState = this.game.getState ? this.game.getState() : {};
    const scoreFP = Number(gameState.scoreFP || 0);
    const maxChances = Number(gameState.maxChances || 0);
    const chancesLeft = (gameState.chancesLeft != null) ? Number(gameState.chancesLeft) : null;

    const mode = String(this._runtime?.runMode || "").trim();
    if (!mode) throw new Error("UI runtime runMode missing in _finishRun");

    try {
      if (this.config?.debug?.enabled) {
        console.warn("[WT_UI][END_DEBUG] finishRun:start", {
          state: this.state,
          mode,
          scoreFP,
          maxChances,
          chancesLeft,
          runItemIds: Array.isArray(this._runtime?.runItemIds) ? this._runtime.runItemIds.length : 0,
          runMistakeIds: Array.isArray(this._runtime?.runMistakeIds) ? this._runtime.runMistakeIds.length : 0
        });
      }
    } catch (_) { /* silent */ }

    // Single source of truth: storage.js (V2)
    // - PB + history are handled by StorageManager.recordRunComplete()

    let newBest = false;
    let bestScoreFP = 0;
    let leaderboardRunNumber = 0;
    let levelProgress = { previousLevel: 0, currentLevel: 0, unlockedLevel: 0, justUnlocked: false };

    if (mode === "RUN" && this.storage && typeof this.storage.recordRunComplete === "function") {
      const prevRunNumber = (typeof this.storage.getRunNumber === "function")
        ? Number(this.storage.getRunNumber() || 0)
        : 0;

      const nextRunNumber = Math.max(0, Math.floor(prevRunNumber)) + 1;
      leaderboardRunNumber = nextRunNumber;

      let newSeenCount = 0;
      try {
        if (typeof this.storage.getItemStats === "function") {
          const uniqueRunIds = Array.isArray(this._runtime?.runItemIds)
            ? Array.from(new Set(
              this._runtime.runItemIds
                .map((id) => Number(id))
                .filter((id) => Number.isFinite(id) && id > 0)
            ))
            : [];

          for (const id of uniqueRunIds) {
            const stats = this.storage.getItemStats(id);
            if (stats && Number(stats.seenCount) === 1) {
              newSeenCount += 1;
            }
          }
        }
      } catch (_) {
        newSeenCount = 0;
      }

      const res = this.storage.recordRunComplete(nextRunNumber, scoreFP, {
        mode: "RUN",
        maxChances: Number(maxChances || 0),
        chancesLeft: (chancesLeft == null) ? null : Number(chancesLeft),
        newSeenCount: clampInt(newSeenCount, 0, 99999),
        endedFrom: "ui"
      });

      newBest = !!(res && res.newBest);
      bestScoreFP = Number(res && res.bestScoreFP || 0);
    } else if (mode === "BONUS" && this.storage && typeof this.storage.recordBonusComplete === "function") {
      const res = this.storage.recordBonusComplete(scoreFP, {
        mode: "BONUS",
        maxChances: Number(maxChances || 0),
        chancesLeft: (chancesLeft == null) ? null : Number(chancesLeft),
        endedFrom: "ui"
      });

      newBest = !!(res && res.newBest);
      bestScoreFP = Number(res && res.bestScoreFP || 0);
    }

    if (this.storage && typeof this.storage.updateLevelProgression === "function") {
      try {
        levelProgress = this.storage.updateLevelProgression({
          mode,
          scoreFP,
          totalPresented: Array.isArray(this._runtime?.runItemIds) ? this._runtime.runItemIds.length : 0
        }) || levelProgress;
      } catch (_) { /* silent */ }
    }

    if (this._runtime?.landingRunCompletionPending) {
      if (mode !== "BONUS" && this.storage && typeof this.storage.markLandingNextRunCompleted === "function") {
        try { this.storage.markLandingNextRunCompleted(); } catch (_) { /* silent */ }
      }
      this._runtime.landingRunCompletionPending = false;
    }

    // Store for END screen
    this._runtime.lastRun = {
      mode,
      scoreFP,
      correctCount: Number(gameState.correctCount || 0),
      bonusPoints: Number(gameState.bonusPoints || 0),
      comboActivations: Number(gameState.comboActivations || 0),
      maxChances,
      chancesLeft,
      newBest,
      bestScoreFP,
      mistakeIds: Array.isArray(this._runtime.runMistakeIds) ? this._runtime.runMistakeIds.slice() : [],
      runItemIds: Array.isArray(this._runtime.runItemIds) ? this._runtime.runItemIds.slice() : [],
      poolCompleteCelebration: !!this._runtime?.poolCompleteCelebrationPending,
      levelProgress,

      // Leaderboard (POST /score) — RUN only; consumed by leaderboard.js
      runId: String(this._runtime?.currentRunId || "").trim(),
      runNumber: clampInt(leaderboardRunNumber, 0, 999999999),
      durationMs: clampInt(
        Date.now() - Number(this._runtime?.runStartedAt || Date.now()),
        0,
        24 * 60 * 60 * 1000
      ),
      answerLog: Array.isArray(this._runtime.runAnswerLog)
        ? this._runtime.runAnswerLog.slice()
        : []
    };

    try {
      if (
        mode !== MODES.BONUS &&
        window.WT_Analytics &&
        typeof window.WT_Analytics.trackFunnel === "function"
      ) {
        window.WT_Analytics.trackFunnel(
          "run_complete",
          window.WT_Analytics.inferUiContext(this, {
            mode,
            run_type: this._runtime.lastRun.runType || this._runtime?.runType || "",
            ...(mode === MODES.RUN ? {
              combo_reached: Number(gameState.comboActivations || 0) > 0,
              combo_activations: Number(gameState.comboActivations || 0),
              bonus_points: Number(gameState.bonusPoints || 0)
            } : {})
          })
        );
      }
    } catch (_) { /* silent */ }

    // Auto-submit this run to the public leaderboard (no-op unless the player
    // has opted in and config.leaderboard.submitScores is true).
    try {
      if (
        mode === "RUN" &&
        window.WT_UI_Leaderboard &&
        typeof window.WT_UI_Leaderboard.submitRun === "function"
      ) {
        const runForSubmit = this._runtime.lastRun;
        const lbHelpers = this._leaderboardHelpers;
        void Promise.resolve(
          window.WT_UI_Leaderboard.submitRun(this, runForSubmit, lbHelpers)
        ).then((res) => {
          if (typeof window.WT_UI_Leaderboard.handleSubmitResult === "function") {
            window.WT_UI_Leaderboard.handleSubmitResult(this, res, lbHelpers);
          }
        }).catch(() => { /* silent */ });
      }
    } catch (_) { /* silent */ }

    try {
      if (this.config?.debug?.enabled) {
        console.warn("[WT_UI][END_DEBUG] finishRun:lastRun", {
          mode: this._runtime?.lastRun?.mode,
          scoreFP: this._runtime?.lastRun?.scoreFP,
          bestScoreFP: this._runtime?.lastRun?.bestScoreFP,
          mistakeIds: Array.isArray(this._runtime?.lastRun?.mistakeIds) ? this._runtime.lastRun.mistakeIds.length : 0,
          runItemIds: Array.isArray(this._runtime?.lastRun?.runItemIds) ? this._runtime.lastRun.runItemIds.length : 0,
          poolCompleteCelebration: !!this._runtime?.lastRun?.poolCompleteCelebration
        });
      }
    } catch (_) { /* silent */ }

    // Consume one-shot runtime flag
    if (this._runtime) this._runtime.poolCompleteCelebrationPending = false;


    // Clear feedback state
    this._runtime.feedbackPending = false;
    this._runtime.lastAnswer = null;
    this._runtime.frozenItem = null;
    this._runtime.finishAfterFeedback = false;
    this._runtime.answerLocked = false;

    // BONUS returns to END (no separate BONUS_END state)
    // Persist post-completion milestone state when the full pool is exhausted.
    try {
      const exhausted =
        !!(this.storage && typeof this.storage.hasSeenAllWordTraps === "function" && this.storage.hasSeenAllWordTraps() === true);

      if (exhausted && this.storage && typeof this.storage.markPostCompletionSeenOnce === "function") {
        this.storage.markPostCompletionSeenOnce();
      }
    } catch (_) { /* silent */ }

    const fromPlaying = (this.state === STATES.PLAYING);

    // Default behavior (BONUS -> END, etc.)
    if (!fromPlaying) {
      if (this._runtime) this._runtime.finishingRun = false;
      this.setState(STATES.END);
      return;
    }

    // Respect reduced motion
    let reduceMotion = false;
    try {
      reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {
      reduceMotion = false;
    }

    const app = el("app");
    if (!app || reduceMotion) {
      if (this._runtime) this._runtime.finishingRun = false;
      this.setState(STATES.END);
      return;
    }

    const FADE_MS = 200;

    try {
      app.classList.add("transitioning"); // block interactions during fade
      app.classList.add("wt-fade");
      app.classList.remove("wt-fade--in");
      app.classList.add("wt-fade--out");
      if (this.config?.debug?.enabled) {
        console.warn("[WT_UI][END_DEBUG] finishRun:fadeOutApplied", {
          className: app.className,
          inlineOpacity: app.style ? app.style.opacity || "" : ""
        });
      }
    } catch (_) {
      if (this._runtime) this._runtime.finishingRun = false;
      this.setState(STATES.END);
      return;
    }
    this._runtime.finishFadeOutTimerId = window.setTimeout(() => {
      if (this._runtime) this._runtime.finishFadeOutTimerId = null;
      if (this._runtime) this._runtime.finishingRun = false;
      this.setState(STATES.END);

      this._runtime.finishFadeInStartTimerId = window.setTimeout(() => {
        if (this._runtime) this._runtime.finishFadeInStartTimerId = null;
        const a = el("app");
        if (!a) return;

        try {
          a.classList.add("wt-fade");
          a.classList.remove("wt-fade--out");
          a.classList.add("wt-fade--in");
          if (this.config?.debug?.enabled) {
            console.warn("[WT_UI][END_DEBUG] finishRun:fadeInApplied", {
              className: a.className,
              inlineOpacity: a.style ? a.style.opacity || "" : ""
            });
          }
        } catch (_) { }

        this._runtime.finishFadeCleanupTimerId = window.setTimeout(() => {
          if (this._runtime) this._runtime.finishFadeCleanupTimerId = null;
          const b = el("app");
          if (!b) return;
          try {
            b.classList.remove("wt-fade");
            b.classList.remove("wt-fade--out");
            b.classList.remove("wt-fade--in");
            b.classList.remove("transitioning"); // restore interactions
            if (this.config?.debug?.enabled) {
              console.warn("[WT_UI][END_DEBUG] finishRun:fadeCleanup", {
                className: b.className,
                inlineOpacity: b.style ? b.style.opacity || "" : ""
              });
            }
          } catch (_) { }

        }, FADE_MS + 40);
      }, 0);
    }, FADE_MS);
  };


  // ============================================
  // Paywall
  // ============================================

  UI.prototype._startPaywallTicker = function () {
    // No fallback: ticker runs only if explicitly configured (prevents hidden defaults).
    const ms = Number(this.config?.ui?.paywallTickerMs);
    if (!Number.isFinite(ms) || ms < 200 || ms > 2000) return;

    // Ensure single ticker
    this._stopPaywallTicker();

    if (this._paywallTickerId) { try { window.clearInterval(this._paywallTickerId); } catch (_) { } this._paywallTickerId = null; }
    this._paywallTickerId = window.setInterval(() => {
      // Only tick while on PAYWALL or LANDING (LANDING shows the timer only after PAYWALL)
      if (this.state !== STATES.PAYWALL && this.state !== STATES.LANDING) return;

      // Stop ticking once EARLY is over (render one last time to show STANDARD state)
      let ep = null;
      if (this.storage && typeof this.storage.getEarlyPriceState === "function") {
        try { ep = this.storage.getEarlyPriceState() || null; } catch (_) { ep = null; }
      }

      const isEarly =
        !!(ep && String(ep.phase || "").toUpperCase() === "EARLY" && Number(ep.remainingMs || 0) > 0);

      this.render();

      if (!isEarly) {
        this._stopPaywallTicker();
      }
    }, Math.floor(ms));
  };



  UI.prototype._stopPaywallTicker = function () {
    if (!this._paywallTickerId) return;
    window.clearInterval(this._paywallTickerId);
    this._paywallTickerId = null;
  };

  UI.prototype.checkout = function (priceKey) {
    if (!isOnline()) {
      const msg = String(this.wording?.system?.offlinePayment || "").trim();
      if (msg) toastNow(this.config, msg);
      return;
    }

    if (this.storage && typeof this.storage.markCheckoutStarted === "function") {
      this.storage.markCheckoutStarted(priceKey);
    }

    try {
      if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
        window.WT_Analytics.trackFunnel(
          "checkout_click",
          window.WT_Analytics.inferUiContext(this, (() => {
            // Context that explains WHY the player went to checkout.
            const extras = { price_key: String(priceKey || "").toUpperCase() };
            const fromState = String(this._nav?.paywallFromState || "").trim().toLowerCase();
            if (fromState) extras.from_state = fromState;
            const lr = this._runtime?.lastRun || {};
            if (Array.isArray(lr.mistakeIds)) extras.mistakes_count = clampInt(lr.mistakeIds.length, 0, 999);
            try {
              const seen = this.storage?.getSeenItemIds?.();
              if (Array.isArray(seen)) extras.seen_count = clampInt(seen.length, 0, 99999);
            } catch (_) { /* silent */ }
            return extras;
          })())
        );
      }
    } catch (_) { /* silent */ }

    const cfg = this.config || {};
    const key = String(priceKey || "").toUpperCase();

    const url = (key === "EARLY")
      ? String(cfg.stripeEarlyPaymentUrl || "").trim()
      : String(cfg.stripeStandardPaymentUrl || "").trim();

    if (!url) return;

    // Security: validate Stripe domain before redirect
    try {
      const urlObj = new URL(url);
      const allowedHosts = ["buy.stripe.com", "checkout.stripe.com"];
      if (!allowedHosts.includes(urlObj.hostname)) {
        console.error("[WT Security] Invalid Stripe URL hostname:", urlObj.hostname);
        return;
      }
    } catch (_) {
      console.error("[WT Security] Invalid Stripe URL:", url);
      return;
    }

    window.location.href = url;

  };

  // (deleted) legacy share-clicked event removed per spec

  // Single source of truth for share text (used by preview + copy)
  // channel: "copy" | "native" | "email". The shared link carries wt-source=share-<channel>,
  // so GoatCounter shows which sharing action brought each visitor (src-share-copy, ...).
  UI.prototype._getShareText = function (channel) {
    const cfg = this.config || {};
    const shareCfg = cfg.share || {};
    if (!shareCfg.enabled) return "";

    const w = this.wording || {};
    const share = w.share || {};

    const identity = cfg.identity || {};
    const appName = String(identity.appName || "").trim();
    const lastRun = (this._runtime && this._runtime.lastRun) ? this._runtime.lastRun : {};

    // Growth loop: the shared link carries its source, an anonymous referral token
    // and the exact cards of this run so the friend plays the same challenge.
    let url = String(identity.appUrl || "").trim();
    try {
      if (url) {
        const shareUrl = new URL(url);
        const channelSlug = String(channel || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
        shareUrl.searchParams.set("wt-source", channelSlug ? `share-${channelSlug}` : "share");
        const referralParam = String(shareCfg.referralParam || "").trim();
        const deviceUuid = (this.storage && typeof this.storage.ensureLeaderboardDeviceUuid === "function")
          ? String(this.storage.ensureLeaderboardDeviceUuid() || "").trim()
          : "";
        if (referralParam && deviceUuid) {
          shareUrl.searchParams.set(referralParam, getReferralToken(deviceUuid));
        }
        const challengeIds = Array.isArray(lastRun.runItemIds)
          ? lastRun.runItemIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id >= 0).slice(0, 50)
          : [];
        if (challengeIds.length >= 2) shareUrl.searchParams.set("challenge", challengeIds.join("."));
        url = shareUrl.toString();
      }
    } catch (_) { /* keep the plain app URL */ }

    const poolSize = clampInt(cfg?.game?.poolSize, 1, 9999);
    const maxChances = clampInt(cfg?.game?.maxChances, 1, 99);

    // Share is RUN-only to avoid mixing score semantics (BONUS/PRACTICE).
    if (String(lastRun.mode || "RUN").trim() !== "RUN") return "";

    const scoreFP = clampInt(lastRun.scoreFP, 0, 99999);
    const bestScoreFP = clampInt(lastRun.bestScoreFP, 0, 99999);
    const scoreChallengeTpl = (bestScoreFP > 10)
      ? String(share.scoreChallengeWithBest || "").trim()
      : String(share.scoreChallengeWithoutBest || "").trim();
    const scoreChallenge = scoreChallengeTpl
      .replaceAll("{score}", String(scoreFP))
      .replaceAll("{bestScore}", String(bestScoreFP));

    // Curiosity-gap share: "Can you guess?" framing (nudge psychology).
    // Priority: pick a surprising question for maximum curiosity.
    // Fallback: pick another seen question if needed.
    // Source of truth: lastRun.mistakeIds + lastRun.runItemIds (stored in _finishRun()).
    let funFact = "";
    try {
      const items = Array.isArray(this._runtime?.contentItems) ? this._runtime.contentItems : [];
      const allIds = Array.isArray(lastRun.runItemIds) ? lastRun.runItemIds : [];

      if (items.length > 0 && allIds.length > 0) {
        // Pick the best item for a "Can you guess?" teaser:
        // 1) Last mistake (trap the player fell for → most surprising)
        // 2) Any trap from the run (even if answered correctly)
        // 3) Any item from the run (true friend fallback)
        const mistakeIds = Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds : [];
        const findItem = (id) => items.find(x => Number(x?.id) === Number(id)) || null;

        let pick = null;

        // Strategy 1: last mistake
        if (mistakeIds.length > 0) {
          pick = findItem(mistakeIds[mistakeIds.length - 1]);
        }

        // Strategy 2: any trap from the run
        if (!pick) {
          for (let i = allIds.length - 1; i >= 0; i--) {
            const it = findItem(allIds[i]);
            if (it && it.correctAnswer === false) { pick = it; break; }
          }
        }

        // Strategy 3: any item (true friend)
        if (!pick) {
          pick = findItem(allIds[allIds.length - 1]);
        }

        if (pick) {
          const termEn = String(pick.termEn || "").trim();
          const isTrap = (pick.correctAnswer === false);

          if (termEn) {
            const tpls = isTrap
              ? (Array.isArray(share.funFactTemplatesTrap) ? share.funFactTemplatesTrap : [])
              : (Array.isArray(share.funFactTemplatesTrue) ? share.funFactTemplatesTrue : []);
            const tpl = (tpls.length > 0) ? String(tpls[0] || "").trim() : "";

            if (tpl) {
              funFact = tpl
                .replaceAll("{termEn}", termEn);
            }
          }
        }
      }
    } catch (_) {
      funFact = "";
    }


    const template = String(share.template || "").trim();
    if (!template) return "";

    const text = template
      .replaceAll("{appName}", appName)
      .replaceAll("{url}", url)
      .replaceAll("{poolSize}", String(poolSize))
      .replaceAll("{maxChances}", String(maxChances))
      .replaceAll("{score}", String(scoreFP))
      .replaceAll("{bestScore}", String(bestScoreFP))
      .replaceAll("{scoreChallenge}", scoreChallenge)
      .replaceAll("{funFact}", funFact);

    this._runtime = this._runtime || {};
    this._runtime.lastShareText = text;

    return text;
  };

  UI.prototype.shareNative = async function () {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return;
    const text = String(this._getShareText("native") || "").trim();
    if (!text) return;

    try {
      await navigator.share({
        title: String(this.config?.identity?.appName || "").trim(),
        text
      });
      if (this.storage && typeof this.storage.markShareClicked === "function") {
        this.storage.markShareClicked();
      }
      trackUiFunnelEvent(this, "share_native", { share_channel: "native" });
      const msg = String(this.wording?.share?.toastShared || "").trim();
      if (msg) toastNow(this.config, msg);
    } catch (_) {
      /* cancelled or unavailable */
    }
  };

  UI.prototype.shareScoreCard = async function () {
    if (!window.WT_ScoreCard || typeof window.WT_ScoreCard.share !== "function") return;
    const lastRun = this._runtime?.lastRun || {};
    const ids = Array.isArray(lastRun.runItemIds) ? lastRun.runItemIds : [];
    const mistakes = Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds : [];
    const total = ids.length;
    const correct = ids.filter((id) => mistakes.indexOf(id) === -1).length;
    try {
      const result = await window.WT_ScoreCard.share({
        score: clampInt(lastRun.scoreFP, 0, 99999),
        correct,
        total,
        text: String(this._getShareText("card") || "").trim()
      });
      if (result === "cancelled") return;
      if (this.storage && typeof this.storage.markShareClicked === "function") {
        this.storage.markShareClicked();
      }
      trackUiFunnelEvent(this, "share_score_card", { share_channel: result });
    } catch (_) {
      /* canvas or share unavailable */
    }
  };

  // One free game for sharing, offered once the free games are used.
  UI.prototype.isShareBonusEligible = function () {
    const b = this.config?.shareBonus || {};
    const s = this.storage;
    if (b.enabled !== true || b.premiumOnly === true) return false;
    if (typeof s?.hasShareBonusGranted !== "function" || typeof s?.getRunsBalance !== "function") return false;
    if (s.isPremium?.() === true || s.hasShareBonusGranted() === true) return false;
    if (this._runtime?.shareBonusDismissed === true) return false;
    return Number(s.getRunsBalance()) <= 0;
  };

  UI.prototype.claimShareBonus = async function () {
    if (typeof this.storage?.grantShareBonus !== "function") return;
    this._runtime = this._runtime || {};
    if (this._runtime.shareBonusClaimInFlight === true) return;
    const w = this.wording?.shareBonus || {};
    const toast = (key) => {
      const msg = String(w[key] || "").trim();
      if (msg) toastNow(this.config, msg);
    };
    this._runtime.shareBonusClaimInFlight = true;
    try {
      const text = String(this._getShareText() || "").trim();
      let shared = false;
      try {
        if (text && typeof navigator.share === "function") {
          await navigator.share({ text });
          shared = true;
        } else if (text && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          shared = true;
        }
      } catch (_) { shared = false; }
      if (!shared) { toast("toastShareFailed"); return; }
      const result = this.storage.grantShareBonus();
      if (!result?.ok) { toast(result?.reason === "ALREADY" ? "toastAlready" : "toastShareFailed"); return; }
      this.storage.markShareClicked?.();
      toast("toastUnlocked");
      if (this.state === STATES.END) this.startRun(false);
      else this.setState(STATES.LANDING);
    } finally {
      this._runtime.shareBonusClaimInFlight = false;
    }
  };

  UI.prototype.copyShareText = async function () {
    const text = String(this._getShareText("copy") || "").trim();
    if (!text) return;

    const w = this.wording || {};
    const share = w.share || {};

    try {
      await navigator.clipboard.writeText(text);
      if (this.storage && typeof this.storage.markShareClicked === "function") {
        this.storage.markShareClicked();
      }
      const okMsg = String(share.toastCopied || "").trim();
      if (okMsg) toastNow(this.config, okMsg);      // no legacy event
    } catch (_) {
      toastNow(this.config, String(w.system?.copyFailed || "").trim());
    }
  };

  UI.prototype.sendShareViaEmail = function () {
    const w = this.wording || {};
    const share = w.share || {};

    const subjectRaw = String(share.emailSubject || "").trim();
    if (!subjectRaw) return;

    const text = String(this._getShareText("email") || "").trim();
    if (!text) return;

    const subject = encodeURIComponent(subjectRaw);
    const body = encodeURIComponent(text);

    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };


  // ============================================
  // Mistakes only toggle (Landing)
  // ============================================
  UI.prototype.toggleMistakesOnly = function () {
    if (!this.storage) return;

    const cfg = this.config || {};
    const moCfg = cfg.mistakesOnly || {};
    if (!moCfg.enabled) return;

    const premiumOnly = (moCfg.premiumOnly === true);
    const premium = (typeof this.storage.isPremium === "function") ? this.storage.isPremium() : false;

    if (premiumOnly && !premium) {
      this.setState(STATES.PAYWALL);
      return;
    }

    const on = (typeof this.storage.getMistakesOnly === "function") ? this.storage.getMistakesOnly() : false;
    if (typeof this.storage.setMistakesOnly === "function") {
      this.storage.setMistakesOnly(!on);
    }
  };

  // ============================================
  // Support modal
  // ============================================
  UI.prototype.openSupportModal = function () {
    const w = this.wording || {};
    const support = w.support || {};

    // Source of truth: email.js decodes the obfuscated email safely.
    const email = String(window.WT_Email?.getSupportEmailDecoded?.() || "").trim();
    if (!email) {
      const msg = String(this.wording?.system?.copyFailed || "").trim();
      if (msg) toastNow(this.config, msg);
      return;
    }

    const html = `
    <p>${escapeHtml(String(support.modalBodyLine1 || "").trim())}</p>
    <p class="wt-muted">${escapeHtml(String(support.modalBodyLine2 || "").trim())}</p>

    <div class="wt-divider"></div>

    <div class="wt-code">
      <code id="wt-support-email">${escapeHtml(email)}</code>
    </div>

      <div class="wt-actions">
      <button class="wt-btn wt-btn--secondary" data-action="copy-support-email">${escapeHtml(String(support.ctaCopy || "").trim())}</button>
      <button class="wt-btn wt-btn--primary" data-action="open-support-email">${escapeHtml(String(support.ctaOpen || "").trim())}</button>
    </div>

  `;

    this.openModal(html, String(support.modalTitle || "").trim());
  };


  UI.prototype.copySupportEmail = async function () {
    const email = String(window.WT_Email?.getSupportEmailDecoded?.() || "").trim();
    if (!email) return;

    try {
      await navigator.clipboard.writeText(email);
      toastNow(this.config, String(this.wording?.system?.copied || "").trim());
    } catch (_) {
      toastNow(this.config, String(this.wording?.system?.copyFailed || "").trim());
    }
  };


  UI.prototype.openSupportEmailApp = function () {
    const email = String(window.WT_Email?.getSupportEmailDecoded?.() || "").trim();
    if (!email) return;

    const cfg = this.config || {};
    const prefix = String(cfg?.support?.subjectPrefix || "").trim();

    const w = this.wording || {};
    const support = w.support || {};
    const suffix = String(support.emailSubjectSuffix || "").trim();
    const bodyTemplate = String(support.emailBodyTemplate || "").trim();

    if (window.WT_Email && typeof window.WT_Email.openSupportEmail === "function") {
      window.WT_Email.openSupportEmail({
        subjectPrefix: prefix,
        subjectSuffix: suffix,
        bodyTemplate
      });
    }

    this.closeModal();
  };

  // ============================================
  // Pool complete (one-shot modal on END entry)
  // ============================================
  UI.prototype.openPoolCompleteModal = function () {
    const w = this.wording || {};
    const end = w.end || {};
    const sys = w.system || {};
    const lastRun = (this._runtime && this._runtime.lastRun) ? this._runtime.lastRun : {};

    const title = String(end.poolCompleteTitle || "").trim();
    const line1 = String(end.poolCompleteLine1 || "").trim();
    const line2 = String(end.poolCompleteLine2 || "").trim();
    const scoreLineTpl = String(end.poolCompleteScoreLine || "").trim();
    const cta = String(sys.continue || "").trim();

    // Fail-closed: if required copy is missing, do nothing.
    if (!title || !cta) return;

    const scoreLine = scoreLineTpl
      ? fillTemplate(scoreLineTpl, {
        score: String(clampInt(Number(lastRun.scoreFP), 0, 99999)),
        fpShort: ""
      })
      : "";

    const html = `
      ${scoreLine ? `<p class="wt-hero-kpi wt-m-0 wt-mb-10">${escapeHtml(scoreLine)}</p>` : ``}
      ${line1 ? `<p>${escapeHtml(line1)}</p>` : ``}
      ${line2 ? `<p class="wt-muted">${escapeHtml(line2)}</p>` : ``}

      <div class="wt-divider"></div>

      <div class="wt-actions wt-mt-14">
        <button class="wt-btn wt-btn--primary" data-action="close-modal">${escapeHtml(cta)}</button>
      </div>
    `;

    this.openModal(html, title);
  };


  // ============================================
  // Milestone modal (one-shot on END entry)
  // ============================================
  UI.prototype.openMilestoneModal = function (milestoneKey) {
    const w = this.wording || {};
    const ms = w.milestones || {};
    const block = (milestoneKey && typeof ms === "object") ? (ms[milestoneKey] || {}) : {};

    const title = String(block.title || "").trim();
    const lines = Array.isArray(block.bodyLines) ? block.bodyLines : [];
    const cta = String(block.cta || "").trim();

    // Fail-closed: if required copy is missing, do nothing.
    if (!title || !cta) return;

    // Mark one-shot only if we can actually show the modal.
    try {
      const markByKey = {
        quarter: "markQuarterMilestoneShown",
        halfway: "markHalfwayMilestoneShown",
        threeQuarters: "markThreeQuartersMilestoneShown"
      };
      const fnName = markByKey[String(milestoneKey || "").trim()] || "";
      if (fnName && this.storage && typeof this.storage[fnName] === "function") {
        this.storage[fnName]();
      }
    } catch (_) { /* silent */ }

    const bodyHtml = lines.map((s) => {
      const line = String(s || "");
      if (!line) return `<div class="wt-spacer-8"></div>`;
      return `<p>${escapeHtml(line)}</p>`;
    }).join("");

    const html = `
      ${bodyHtml}

      <div class="wt-divider"></div>

      <div class="wt-actions wt-mt-14">
        <button class="wt-btn wt-btn--primary" data-action="close-modal">${escapeHtml(cta)}</button>
      </div>
    `;

    this.openModal(html, title);
  };


  // ============================================
  // Waitlist (mailto, no backend)
  // ============================================
  UI.prototype.openWaitlistModal = function () {
    const cfg = this.config || {};
    const wlCfg = cfg.waitlist || {};
    if (wlCfg.enabled !== true) return;

    const w = this.wording || {};
    const wl = w.waitlist || {};

    const title = String(wl.title || "").trim();
    const body1 = String(wl.bodyLine1 || "").trim();
    const body2 = String(wl.bodyLine2 || "").trim();
    const label = String(wl.inputLabel || wl.inputPlaceholder || "").trim();
    const placeholder = String(wl.inputPlaceholder || "").trim();
    const cta = String(wl.cta || "").trim();

    // No fallback: requires configured obfuscated email
    const toEmail = decodeHtmlEntities(String(wlCfg.toEmailObfuscated || "").trim());
    if (!toEmail) return;

    // Persist "seen" (used by one-shot modal + future UX gating)
    try {
      if (this.storage && typeof this.storage.getWaitlistStatus === "function" && typeof this.storage.setWaitlistStatus === "function") {
        const st = String(this.storage.getWaitlistStatus() || "").trim();
        if (st === "not_seen") this.storage.setWaitlistStatus("seen");
      }
    } catch (_) { /* silent */ }

    const phAttr = placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : "";

    const html = `
      ${body1 ? `<p>${escapeHtml(body1)}</p>` : ``}
      ${body2 ? `<p class="wt-muted">${escapeHtml(body2)}</p>` : ``}

      <div class="wt-divider"></div>

      <label class="wt-label" for="wt-waitlist-idea">${escapeHtml(label)}</label>
      <textarea id="wt-waitlist-idea" class="wt-input" rows="3"${phAttr}></textarea>

      <div class="wt-actions wt-mt-14">
        <button class="wt-btn wt-btn--primary" data-action="send-waitlist-email">${escapeHtml(cta)}</button>
        <button class="wt-btn wt-btn--ghost" data-action="close-modal">${escapeHtml(String(this.wording?.system?.close || "").trim())}</button>
      </div>
    `;

    this.openModal(html, title);

    // Restore + persist draft while typing (device-local)
    try {
      const input = this.modalContentEl ? this.modalContentEl.querySelector("#wt-waitlist-idea") : null;

      if (input && this.storage && typeof this.storage.getWaitlistDraftIdea === "function") {
        const draft = String(this.storage.getWaitlistDraftIdea() || "").trim();
        if (draft) input.value = draft;
      }

      if (input && this.storage && typeof this.storage.setWaitlistDraftIdea === "function") {
        input.addEventListener("input", () => {
          try { this.storage.setWaitlistDraftIdea(String(input.value || "")); } catch (_) { /* silent */ }
        });
      }
    } catch (_) { /* silent */ }
  };

  UI.prototype.sendWaitlistViaEmail = function () {
    const cfg = this.config || {};
    const wlCfg = cfg.waitlist || {};
    if (wlCfg.enabled !== true) return;

    const toEmail = decodeHtmlEntities(String(wlCfg.toEmailObfuscated || "").trim());
    if (!toEmail) return;

    // Prefix comes from config; suffix comes from wording (no hardcoded "Waitlist")
    const prefix = String(wlCfg.subjectPrefix || "").trim();
    if (!prefix) return;

    const w = this.wording || {};
    const wl = w.waitlist || {};
    const suffix = String(wl.emailSubjectSuffix || "").trim();
    if (!suffix && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.waitlist.emailSubjectSuffix");
    }

    const subjectText = suffix ? `${prefix} ${suffix}`.trim() : prefix;
    const subject = encodeURIComponent(subjectText);

    const input = this.modalContentEl ? this.modalContentEl.querySelector("#wt-waitlist-idea") : null;
    const idea = String(input && input.value ? input.value : "").trim();

    const tpl = String(wl.emailBodyTemplate || "").trim();
    const bodyText = tpl ? tpl.replaceAll("{idea}", idea) : idea;
    const body = encodeURIComponent(bodyText ? bodyText : "");

    // Persist "joined" on explicit user intent (clicked Send)
    try {
      if (this.storage && typeof this.storage.setWaitlistStatus === "function") {
        this.storage.setWaitlistStatus("joined");
      }
      if (this.storage && typeof this.storage.setWaitlistDraftIdea === "function") {
        this.storage.setWaitlistDraftIdea("");
      }
    } catch (_) { /* silent */ }

    window.location.href = `mailto:${toEmail}?subject=${subject}&body=${body}`;

    // Close modal (no claim about email being sent)
    this.closeModal();
  };


  // ============================================
  // Anonymous Stats Payload (opt-in sharing)
  // ============================================


  UI.prototype._getStatsPayloadWithTerms = function () {
    const storage = this.storage;
    if (!storage || typeof storage.getAnonymousStatsPayload !== "function") return null;

    let base = null;
    try { base = storage.getAnonymousStatsPayload(); } catch (_) { base = null; }
    if (!base || typeof base !== "object") return null;

    // Defensive copy (avoid mutating StorageManager payload)
    let payload = null;
    try { payload = JSON.parse(JSON.stringify(base)); } catch (_) { payload = null; }
    if (!payload || typeof payload !== "object") return null;

    const byId = (this._runtime && this._runtime.contentById) ? this._runtime.contentById : Object.create(null);

    if (Array.isArray(payload.topMistakes)) {
      payload.topMistakes = payload.topMistakes.map((m) => {
        const idNum = Number(m && m.id);
        const idKey = String(Number.isFinite(idNum) ? idNum : (m && m.id != null ? m.id : "")).trim();

        const it = idKey ? byId[idKey] : null;
        const termEn = String(it && it.termEn != null ? it.termEn : "").trim();

        return {
          id: Number.isFinite(idNum) ? idNum : m && m.id,
          wrongCount: m && m.wrongCount,
          termEn: termEn
        };
      });
    }

    return payload;
  };


  UI.prototype.openStatsSharingModal = function () {
    const w = this.wording || {};
    const ss = w.statsSharing || {};
    const cfg = this.config || {};

    if (!cfg.statsSharing?.enabled) return;

    const payload = this._getStatsPayloadWithTerms();
    if (!payload) {
      const msg = String(ss.noStatsToast || "").trim();
      if (!msg && this.config?.debug?.enabled) {
        console.warn("[WT_UI] Missing required copy: WT_WORDING.statsSharing.noStatsToast");
      }
      if (msg) toastNow(this.config, msg);
      return;
    }


    const jsonStr = JSON.stringify(payload, null, 2);

    const html = `
      <p>${escapeHtml(String(ss.modalDescription || "").trim())}</p>

      <div class="wt-divider"></div>

      <strong class="wt-meta">${escapeHtml(String(ss.previewLabel || "").trim())}</strong>
      <pre class="wt-code wt-code--modal">${escapeHtml(jsonStr)}</pre>

      <div class="wt-actions wt-mt-16">
        <button class="wt-btn wt-btn--primary" data-action="send-stats-email">${escapeHtml(String(ss.ctaSend || "").trim())}</button>
        <button class="wt-btn wt-btn--secondary" data-action="copy-stats">${escapeHtml(String(ss.ctaCopy || "").trim())}</button>
        <button class="wt-btn wt-btn--ghost" data-action="snooze-stats">${escapeHtml(String(ss.ctaLater || "").trim())}</button>
        <button class="wt-btn wt-btn--ghost" data-action="close-modal">${escapeHtml(String(ss.ctaCancel || "").trim())}</button>
      </div>
    `;

    this.openModal(html, String(ss.modalTitle || "").trim());
  };






  UI.prototype.sendStatsViaEmail = function () {
    const cfg = this.config || {};
    const w = this.wording || {};
    const ss = w.statsSharing || {};

    const email = String(window.WT_Email?.getSupportEmailDecoded?.() || "").trim();
    if (!email) return;

    const subject = encodeURIComponent(String(cfg?.statsSharing?.emailSubject || "").trim());

    const payload = this._getStatsPayloadWithTerms();
    if (!payload) return;

    const body = encodeURIComponent(JSON.stringify(payload, null, 2));

    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;


    // No semantic overclaim: mailto opens a draft; it does not guarantee sending.
    this.closeModal();

  };


  UI.prototype.copyStatsToClipboard = async function () {
    const w = this.wording || {};
    const ss = w.statsSharing || {};

    const payload = this._getStatsPayloadWithTerms();
    if (!payload) return;

    const jsonStr = JSON.stringify(payload, null, 2);

    try {
      await navigator.clipboard.writeText(jsonStr);
      toastNow(this.config, String(ss.copyToast || "").trim());
    } catch (_) {
      toastNow(this.config, String(w.system?.copyFailed || "").trim());
    }
  };


  UI.prototype._maybePromptStatsSharingMilestone = function () {
    const cfg = this.config || {};
    const ssCfg = cfg.statsSharing || {};
    if (ssCfg.enabled !== true) return;

    const storage = this.storage;
    if (!storage) return;

    // Snooze gate ("Show me later"): do not prompt until at least next END (after 1 more completed run)
    let stats = null;
    try {
      stats = (typeof storage.getAnonymousStatsPayload === "function") ? storage.getAnonymousStatsPayload() : null;
    } catch (_) {
      stats = null;
    }
    if (!stats) return;

    const runCompletes = clampInt(Number(stats.runs), 0, 999999);

    try {
      const snoozeUntil = getStatsSharingSnoozeUntilRunCompletes(storage);
      if (Number.isFinite(snoozeUntil) && snoozeUntil > runCompletes) return;
    } catch (_) { /* silent */ }

    // Optional gate: only after pool exhaustion
    if (ssCfg.afterPoolExhaustedOnly === true) {
      if (typeof storage.hasSeenAllWordTraps !== "function" || storage.hasSeenAllWordTraps() !== true) return;
    }

    // Triggers (bitmask)
    const BIT_30 = 1;
    const BIT_50 = 2;
    const BIT_LAST_FREE = 4;
    const BIT_POWER = 8;

    const thresholds = Array.isArray(ssCfg.promptThresholdsPct) ? ssCfg.promptThresholdsPct.slice() : [];
    const pct30 = Number(thresholds[0]);
    const pct50 = Number(thresholds[1]);

    const poolProgress = Number(stats.poolProgress); // 0..1 unique coverage
    if (!Number.isFinite(poolProgress)) return;

    const uniquePct = Math.floor(poolProgress * 100);

    const uniqueSeen = Number(stats.uniqueSeen);
    const isPremium = (typeof storage.isPremium === "function") ? (storage.isPremium() === true) : !!(stats.isPremium);

    const runsBalance = (typeof storage.getRunsBalance === "function") ? clampInt(storage.getRunsBalance(), 0, 999999) : 0;

    const powerUnique = Number(ssCfg.powerUserUniqueSeen);
    const powerRuns = Number(ssCfg.powerUserRunCompletes);
    const powerEligible =
      (Number.isFinite(uniqueSeen) && Number.isFinite(powerUnique) && uniqueSeen >= powerUnique) ||
      (Number.isFinite(powerRuns) && runCompletes >= powerRuns);

    const lastFreeEligible =
      (ssCfg.promptOnFreeRunsExhausted === true) &&
      (isPremium !== true) &&
      (runsBalance === 0);

    const flags = clampInt(getStatsSharingPromptFlags(storage), 0, 2147483647);

    // Priority: last free run > 50% > 30% > power user
    let chosenBit = 0;

    if (lastFreeEligible && (flags & BIT_LAST_FREE) === 0) {
      chosenBit = BIT_LAST_FREE;
    } else if (Number.isFinite(pct50) && uniquePct >= pct50 && (flags & BIT_50) === 0) {
      chosenBit = BIT_50;
    } else if (Number.isFinite(pct30) && uniquePct >= pct30 && (flags & BIT_30) === 0) {
      chosenBit = BIT_30;
    } else if (powerEligible && (flags & BIT_POWER) === 0) {
      chosenBit = BIT_POWER;
    }

    if (!chosenBit) return;

    // Mark as "presented" (but "Show me later" will undo this bit)
    markStatsSharingPromptFlag(storage, chosenBit);
    try {
      if (this._runtime) this._runtime._statsSharingLastPromptFlagBit = chosenBit;
    } catch (_) { /* silent */ }

    this.openStatsSharingModal();
  };


  UI.prototype.openInstallPromptModal = function () {
    const ip = this.wording?.installPrompt || {};
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    const title = String(ip.title || "").trim();
    const body = String((isIOS ? ip.bodyIOS : ip.body) || "").trim();
    const ctaPrimary = String((isIOS ? ip.ctaPrimaryIOS : ip.ctaPrimary) || "").trim();
    const ctaSecondary = String(ip.ctaSecondary || this.wording?.system?.close || "").trim();
    const primaryAction = isIOS ? "dismiss-install-prompt" : "install-app-now";

    if (!title || !body || !ctaPrimary) return false;

    const html = `
      <p class="wt-text-preline">${escapeHtml(body)}</p>
      <div class="wt-actions wt-mt-14">
        <button class="wt-btn wt-btn--primary" data-action="${primaryAction}">${escapeHtml(ctaPrimary)}</button>
        <button class="wt-btn wt-btn--ghost" data-action="close-modal">${escapeHtml(ctaSecondary)}</button>
      </div>
    `;

    this.openModal(html, title);

    try {
      if (this.storage && typeof this.storage.markInstallPromptShown === "function") {
        this.storage.markInstallPromptShown();
      }
    } catch (_) { /* silent */ }

    return true;
  };

  UI.prototype._maybePromptInstallOnEnd = function () {
    const cfg = this.config || {};
    const storage = this.storage;
    const pwa = window.WT_PWA || null;

    if (!storage || !pwa || typeof pwa.canPrompt !== "function") return false;

    const counters = (typeof storage.getCounters === "function") ? (storage.getCounters() || {}) : {};
    const shown = Number(counters.installPromptShown || 0);
    if (Number.isFinite(shown) && shown > 0) return false;

    const modalOpen = !!(this.modalEl && !this.modalEl.classList.contains("wt-hidden"));
    if (modalOpen) return false;

    if (pwa.canPrompt(cfg, storage) !== true) return false;

    return this.openInstallPromptModal() === true;
  };

  // ============================================
  // Install prompt (minimal)
  // ============================================
  UI.prototype.promptInstall = function () {
    const pwa = window.WT_PWA || null;
    if (!pwa || typeof pwa.promptInstall !== "function") return;

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    if (isIOS) {
      this.openInstallPromptModal();
      return;
    }

    pwa.promptInstall(this.storage);
  };



  UI.prototype.applyUpdateToast = function () {
    const node = el("update-toast");
    if (!node) return;

    if (window.__WT_SW_UPDATE_READY__ === true) {
      if (typeof window.__WT_APPLY_SW_UPDATE__ === "function") {
        window.__WT_APPLY_SW_UPDATE__();
      } else {
        window.location.reload();
      }
      return;
    }

    node.classList.remove("wt-toast--visible");
  };




  // ============================================
  // ============================================
  // House ad (optional)
  // ============================================
  UI.prototype.remindHouseAdLater = function () {
    // KISS: single mechanism = hide window (WT_CONFIG.houseAd.hideMs)
    if (!this.storage || typeof this.storage.hideHouseAdUsingConfig !== "function") return;

    this.storage.hideHouseAdUsingConfig();
    this.render();
  };


  UI.prototype.openHouseAd = function () {
    const cfg = this.config || {};
    const ha = cfg.houseAd || {};
    const url = String(ha.url || "").trim();
    if (!url) return;

    // Security: only ever navigate to a well-formed https URL, matching the
    // defense-in-depth already applied to the Stripe checkout redirect.
    try {
      const urlObj = new URL(url);
      if (urlObj.protocol !== "https:") {
        console.error("[WT Security] Invalid house ad URL scheme:", urlObj.protocol);
        return;
      }
    } catch (_) {
      console.error("[WT Security] Invalid house ad URL:", url);
      return;
    }

    if (this.storage && typeof this.storage.markHouseAdClicked === "function") {
      this.storage.markHouseAdClicked();
    }

    window.open(url, "_blank", "noopener");
  };


  // ============================================
  // Secret Bonus fall (UI-only)
  // ============================================

  UI.prototype._secretBonusFallStop = function () {
    const sbf = this._runtime?.secretBonusFall;
    if (!sbf) return;

    if (sbf.rafId) {
      try { window.cancelAnimationFrame(sbf.rafId); } catch (_) { }
    }

    sbf.rafId = 0;
    sbf.running = false;
    sbf.lastTs = 0;
  };

  // Secret Bonus: refs cleanup ONLY when exiting BONUS (not per item)
  UI.prototype._secretBonusFallCleanup = function () {
    const sbf = this._runtime?.secretBonusFall;
    if (!sbf) return;

    this._secretBonusFallStop();

    sbf.laneEl = null;
    sbf.chipEl = null;
    sbf.failLineEl = null;
    sbf.failLabelEl = null;

    sbf.itemKey = "";
    sbf.y01 = 0;
    sbf.speed01PerSec = 0;
    sbf.trackPxMax = 0;
    sbf.wasInWarning = false;
  };


  UI.prototype._secretBonusFailCurrentItem = function () {
    // Fail-closed: only during BONUS + PLAYING
    if (this.state !== STATES.PLAYING) return;
    if (!this._runtime) return;

    // Local source of truth (this method must not rely on render-time locals)
    const modeNow = String(this._runtime?.runMode || "").trim();
    if (!modeNow) return;
    if (modeNow !== MODES.BONUS) return;

    // If feedback is pending, don't inject anything.
    if (this._runtime.feedbackPending === true) return;

    // HARD LOCK like normal answer
    if (this._runtime.answerLocked === true) return;
    this._runtime.answerLocked = true;

    // Snapshot chances BEFORE answering (for pulse/toast)
    let prevChancesLeft = null;
    try {
      const gsPrev = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      if (gsPrev.chancesLeft != null) prevChancesLeft = Number(gsPrev.chancesLeft);
    } catch (_) { /* silent */ }

    // Timeout / no answer:
    // The engine contract expects a strict boolean. Force a guaranteed-wrong boolean by inverting correctAnswer.
    let forcedWrong = false;
    try {
      const cur = (this.game && typeof this.game.getCurrent === "function") ? this.game.getCurrent() : null;
      const correct = (cur && (cur.correctAnswer === true || cur.correctAnswer === false)) ? cur.correctAnswer : null;
      if (correct === true) forcedWrong = false;
      else if (correct === false) forcedWrong = true;
    } catch (_) { forcedWrong = false; }

    const res = (this.game && typeof this.game.answer === "function") ? this.game.answer(forcedWrong) : null;

    // Stop fall loop immediately to avoid double-fail
    this._secretBonusFallStop();

    // If engine didn't answer, unlock (fail-safe)
    if (!res) {
      this._runtime.answerLocked = false;
      return;
    }

    // Chance pulse + unified toast (same contract as UI.prototype.answer)
    let chanceLost = false;
    let nowChancesLeft = null;

    try {
      const gsNow = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
      nowChancesLeft = (gsNow.chancesLeft != null) ? Number(gsNow.chancesLeft) : null;

      chanceLost = (
        prevChancesLeft != null &&
        nowChancesLeft != null &&
        Number.isFinite(prevChancesLeft) &&
        Number.isFinite(nowChancesLeft) &&
        nowChancesLeft < prevChancesLeft
      );

      this._runtime.chanceLostPulseAt = chanceLost ? Date.now() : 0;

      const lastChanceEntered = (
        prevChancesLeft != null &&
        nowChancesLeft != null &&
        Number.isFinite(prevChancesLeft) &&
        Number.isFinite(nowChancesLeft) &&
        (prevChancesLeft > 1) &&
        (nowChancesLeft === 1)
      );
      this._runtime.lastChancePulseAt = lastChanceEntered ? Date.now() : 0;

      this._runtime.scoreFlashAt = 0;
    } catch (_) {
      chanceLost = false;
      nowChancesLeft = null;
      this._runtime.chanceLostPulseAt = 0;
      this._runtime.lastChancePulseAt = 0;
    }

    this._scheduleHudPulseCleanup();

    if (chanceLost && Number.isFinite(nowChancesLeft)) {
      try {
        const root = this.appEl || document.getElementById("app");
        const pill = root ? root.querySelector(".wt-pill--chances") : null;

        if (pill) {
          const uiW = (this.wording && this.wording.ui) ? this.wording.ui : {};
          const label = String(uiW.mistakesLabel || "").trim();

          const gs = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
          const mcRaw = Number(gs.maxChances || this.config?.game?.maxChances);
          const mc = (Number.isFinite(mcRaw) && mcRaw > 0) ? Math.floor(mcRaw) : 0;

          const left = Math.max(0, Math.floor(Number(nowChancesLeft)));
          const mistakes = (mc > 0) ? Math.max(0, Math.min(mc, mc - left)) : 0;

          const visual = (mc > 0)
            ? Array(mc)
              .fill(null)
              .map((_, i) => {
                const isOn = i < mistakes;
                const isLast = isOn && mistakes > 0 && i === (mistakes - 1);
                return `<span class="wt-hud-lives__dot${isOn ? "" : " wt-hud-lives__dot--off"}${isLast ? " wt-hud-lives__dot--last" : ""}" aria-hidden="true"></span>`;
              })
              .join("")
            : "";

          pill.classList.remove("wt-pill--danger-pulse", "wt-pill--last-chance-pulse");
          pill.setAttribute("aria-label", label ? `${label}: ${mistakes}/${mc}` : `${mistakes}/${mc}`);
          pill.innerHTML = `
            <span>${label ? `${escapeHtml(label)}: ` : ""}${mistakes}/${mc}</span>
            ${visual ? `<span class="wt-hud-lives" aria-hidden="true">${visual}</span>` : ``}
          `;
        }
      } catch (_) { /* silent */ }
    }

    if (chanceLost && Number.isFinite(nowChancesLeft)) {
      showChanceLostToast(this.config, this.wording, nowChancesLeft);
    }

    // Block renders before recordAnswer if game over (same contract as answer()).
    if (
      res.done === true &&
      Number.isFinite(nowChancesLeft) &&
      Number(nowChancesLeft) === 0
    ) {
      this._runtime.gameOverPending = true;
    }

    if (this.storage && typeof this.storage.recordAnswer === "function") {
      this.storage.recordAnswer(res.itemId, res.isCorrect);
    }

    if (Number.isFinite(Number(res.itemId))) {
      const id = Number(res.itemId);
      this._runtime.runItemIds.push(id);

      if (res.isCorrect !== true) {
        if (!Array.isArray(this._runtime.runMistakeIds)) this._runtime.runMistakeIds = [];
        if (this._runtime.runMistakeIds.indexOf(id) === -1) this._runtime.runMistakeIds.push(id);
      }
    }

    // BONUS feedback policy already handled in UI.prototype.answer, but here we enforce the same "none/minimal".
    const sbFeedback = String(this.config?.secretBonus?.feedback || "").trim();

    if (sbFeedback === "none") {
      this._runtime.feedbackPending = false;
      this._runtime.lastAnswer = null;
      this._runtime.frozenItem = null;
      this._runtime.finishAfterFeedback = false;
      this._runtime.answerLocked = false;

      if (res.done === true) {
        const endedByGameOver = (Number.isFinite(nowChancesLeft) && Number(nowChancesLeft) === 0);
        if (endedByGameOver) {
          // Fall already stopped (line above). Use factored delay for freeze + overlay hold.
          this._enterGameOverDelay();
          return;
        }
        this._finishRun();
        return;
      }

      this.render();

      try {
        this._secretBonusFallStartOrSync();
      } catch (_) { /* silent */ }

      return;
    }
    if (res.done === true) {
      let nowChancesLeft = null;
      try {
        const gsNow = (this.game && typeof this.game.getState === "function") ? (this.game.getState() || {}) : {};
        nowChancesLeft = (gsNow.chancesLeft != null) ? Number(gsNow.chancesLeft) : null;
      } catch (_) { nowChancesLeft = null; }

      const endedByGameOver = (Number.isFinite(nowChancesLeft) && Number(nowChancesLeft) === 0);

      if (endedByGameOver) {
        // Fall already stopped. Use factored delay for freeze + overlay hold.
        this._enterGameOverDelay();
        return;
      }

      // Deck exhausted: show gameplay overlay then transition to END
      const msg = String(this.wording?.secretBonus?.endDeckExhaustedToast || "").trim();
      const timing = getToastTiming(this.config, "");
      const durationMs = timing ? Number(timing.durationMs) : NaN;

      if (msg && Number.isFinite(durationMs) && durationMs >= 600 && durationMs <= 4000) {
        showGameplayOverlay(msg, {
          durationMs: Math.floor(durationMs),
          variant: "success",
          cfg: this.config
        });

        if (this._runtime.bonusEndTimerId) {
          try { window.clearTimeout(this._runtime.bonusEndTimerId); } catch (_) { }
          this._runtime.bonusEndTimerId = null;
        }

        this._runtime.bonusEndTimerId = window.setTimeout(() => {
          this._runtime.bonusEndTimerId = null;
          if (this.state !== STATES.PLAYING) return;
          this._finishRun();
        }, Math.floor(durationMs));

        return;
      }

      this._finishRun();
      return;
    }

    this.render();

    try {
      this._secretBonusFallStartOrSync();
    } catch (_) { /* silent */ }

  };



  UI.prototype._secretBonusFallStartOrSync = function () {
    if (!this._runtime) return;

    const cfg = this.config || {};
    const sb = cfg?.secretBonus || {};
    const fall = (sb && typeof sb === "object") ? sb.fall : null;

    // No fallback: require full fall config (speed in % of lane height per second).
    // Config uses % (e.g. 25 = 25%/s), code converts to ratio (0.25).
    if (
      !fall ||
      typeof fall !== "object" ||
      (fall.enabled !== true) ||
      !Number.isFinite(Number(fall.initialSpeed)) ||
      Number(fall.initialSpeed) <= 0 ||
      !Number.isFinite(Number(fall.maxSpeed)) ||
      Number(fall.maxSpeed) <= 0 ||
      !Number.isFinite(Number(fall.speedIncrement)) ||
      Number(fall.speedIncrement) < 0 ||
      !Number.isFinite(Number(fall.dangerThreshold)) ||
      Number(fall.dangerThreshold) <= 0 ||
      Number(fall.dangerThreshold) >= 1
    ) {
      this._secretBonusFallStop();
      return;
    }

    const sbf = this._runtime ? this._runtime.secretBonusFall : null;
    if (!sbf) return;

    // Bind DOM references (fresh after render)
    const lane = this.appEl ? this.appEl.querySelector("[data-wt-bonus-lane]") : null;
    const chip = this.appEl ? this.appEl.querySelector("[data-wt-bonus-chip]") : null;
    const failLineEl = this.appEl ? this.appEl.querySelector("[data-wt-bonus-fail]") : null;
    const failLabel = this.appEl ? this.appEl.querySelector("[data-wt-bonus-fail-label]") : null;

    if (!lane || !chip || !failLineEl) {
      this._secretBonusFallStop();
      return;
    }

    sbf.laneEl = lane;
    sbf.chipEl = chip;
    sbf.failLineEl = failLineEl;
    sbf.failLabelEl = failLabel || null;


    // Cache the available track height once (avoid layout reads every frame)
    try {
      const laneH = lane.getBoundingClientRect().height || 0;
      const chipH = chip.getBoundingClientRect().height || 0;
      sbf.trackPxMax = Math.max(0, laneH - (Number.isFinite(chipH) ? chipH : 0));
    } catch (_) {
      sbf.trackPxMax = 0;
    }

    // Detect new item -> reset fall position/speed
    const cur = (this.game && typeof this.game.getCurrent === "function") ? this.game.getCurrent() : null;
    const itemId = (cur && cur.id != null) ? String(cur.id) : "";
    const itemKey = itemId ? `id:${itemId}` : "";

    if (itemKey && itemKey !== sbf.itemKey) {
      sbf.itemKey = itemKey;
      sbf.y01 = 0;
      sbf.lastTs = 0;

      // Reset warning edge detection for the new item
      sbf.wasInWarning = false;

      // Clear transient classes from previous item
      try {
        if (sbf.chipEl && sbf.chipEl.classList) {
          sbf.chipEl.classList.remove(
            "wt-bonus-chip--warning",
            "wt-bonus-chip--warning-once",
            "wt-bonus-chip--spawn"
          );
          sbf.chipEl.style.animationDuration = "";
        }
        if (sbf.failLineEl && sbf.failLineEl.classList) {
          sbf.failLineEl.classList.remove("wt-bonus-fail-line--pulse");
        }
        if (sbf.failLabelEl && sbf.failLabelEl.classList) {
          sbf.failLabelEl.classList.remove("wt-bonus-fail-label--pulse");
        }
      } catch (_) { }

      // Speed contract (single type): progression based on items served (not time).
      // Config values are % of lane height per second (e.g. 25 => 25%/s),
      // ramp applied once per new item: speed = min(max, initial + increment * itemsServedSoFar).
      const initialPct = Number(fall.initialSpeed);
      const incPct = Number(fall.speedIncrement);
      const maxPct = Number(fall.maxSpeed);

      const servedSoFar = Array.isArray(this._runtime?.runItemIds) ? this._runtime.runItemIds.length : 0;

      if (!Number.isFinite(initialPct) || initialPct <= 0) { this._secretBonusFallStop(); return; }
      if (!Number.isFinite(incPct) || incPct < 0) { this._secretBonusFallStop(); return; }
      if (!Number.isFinite(maxPct) || maxPct <= 0) { this._secretBonusFallStop(); return; }

      const speedPct = Math.min(maxPct, Math.max(0, initialPct + (incPct * servedSoFar)));
      sbf.speed01PerSec = speedPct / 100;

      // Reset transform immediately
      try { sbf.chipEl.style.transform = "translate3d(0px, 0px, 0px)"; } catch (_) { }

      // Micro-juice: spawn pop (1 shot)
      try {
        if (sbf.chipEl && sbf.chipEl.classList) {
          sbf.chipEl.classList.add("wt-bonus-chip--spawn");

          const onDone = () => {
            try { sbf.chipEl.classList.remove("wt-bonus-chip--spawn"); } catch (_) { }
          };

          sbf.chipEl.addEventListener("animationend", onDone, { once: true });
          sbf.chipEl.addEventListener("animationcancel", onDone, { once: true });
        }
      } catch (_) { }


    }

    if (sbf.running === true) return;

    // Don't start falling while run-start overlay is visible (chip would move unseen).
    // The wt-runstart-dismissed event will re-trigger _secretBonusFallStartOrSync.
    if (isOverlayVisible("wt-run-start-overlay")) return;

    sbf.running = true;
    sbf.rafId = window.requestAnimationFrame((ts) => this._secretBonusFallTick(ts));
  };


  UI.prototype._secretBonusFallTick = function (ts) {
    const sbf = this._runtime?.secretBonusFall;
    if (!sbf || sbf.running !== true) return;

    // Validate still on BONUS playing with required DOM nodes
    const modeNow = String(this._runtime?.runMode || "RUN").trim();
    if (this.state !== STATES.PLAYING || modeNow !== "BONUS" || !sbf.laneEl || !sbf.chipEl) {
      this._secretBonusFallStop();
      return;
    }

    const cfg = this.config || {};
    const fall = cfg?.secretBonus?.fall || null;
    if (!fall || typeof fall !== "object") {
      this._secretBonusFallStop();
      return;
    }

    // maxSpeed is a % value (e.g. 80 => 0.80). dangerThreshold is a ratio (0..1).
    const maxSpeed01 = Number(fall.maxSpeed) / 100;
    const danger01 = Number(fall.dangerThreshold);

    if (!Number.isFinite(maxSpeed01) || maxSpeed01 <= 0) {
      this._secretBonusFallStop();
      return;
    }

    // dangerThreshold must be a strict ratio in (0..1) for consistent gameplay + visuals
    if (!Number.isFinite(danger01) || danger01 <= 0 || danger01 >= 1) {
      this._secretBonusFallStop();
      return;
    }

    // Track is cached in _secretBonusFallStartOrSync (avoid layout reads every frame)
    let trackPxMax = Number(sbf.trackPxMax || 0);

    if (!Number.isFinite(trackPxMax) || trackPxMax <= 0) {
      try {
        const laneRect = sbf.laneEl.getBoundingClientRect();
        const chipRect = sbf.chipEl.getBoundingClientRect();
        trackPxMax = Math.max(0, Number(laneRect.height || 0) - Number(chipRect.height || 0));
        sbf.trackPxMax = trackPxMax;
      } catch (_) {
        trackPxMax = 0;
        sbf.trackPxMax = 0;
      }

      if (!Number.isFinite(trackPxMax) || trackPxMax <= 0) {
        this._secretBonusFallStop();
        return;
      }
    }

    const last = Number(sbf.lastTs || 0);
    sbf.lastTs = Number.isFinite(ts) ? ts : 0;

    // First frame: just schedule next
    if (!last || !Number.isFinite(last)) {
      sbf.rafId = window.requestAnimationFrame((t2) => this._secretBonusFallTick(t2));
      return;
    }

    const dtMs = Math.max(0, Math.min(80, sbf.lastTs - last));
    const dtSec = dtMs / 1000;

    // Speed is set once per item in _secretBonusFallStartOrSync (items-served progression).
    // Clamp to max to fail-safe if config changed mid-run.
    const speed01 = Math.min(maxSpeed01, Math.max(0, Number(sbf.speed01PerSec || 0)));
    if (!Number.isFinite(speed01) || speed01 <= 0) {
      this._secretBonusFallStop();
      return;
    }

    // Clamp y01 to [0..1] so the chip never overshoots the track
    sbf.y01 = Math.min(1, Math.max(0, Number(sbf.y01 || 0) + (speed01 * dtSec)));

    const yPx = sbf.y01 * trackPxMax;

    // Apply transform (no re-render)
    try { sbf.chipEl.style.transform = `translate3d(0px, ${Math.round(yPx)}px, 0px)`; } catch (_) { }

    // Warning zone: keep the existing policy, but let micro-juice handle the "one-shot"
    if (Number.isFinite(danger01) && danger01 > 0 && sbf.chipEl) {
      const warningThreshold = danger01 * 0.65;
      const inWarning = sbf.y01 >= warningThreshold;

      // Persistent warning pulse
      sbf.chipEl.classList.toggle("wt-bonus-chip--warning", inWarning);

      // Micro-juice: one-shot hit when entering the zone
      if (inWarning && sbf.wasInWarning !== true) {
        try {
          sbf.chipEl.classList.remove("wt-bonus-chip--warning-once");
          sbf.chipEl.classList.add("wt-bonus-chip--warning-once");

          const onDone = () => {
            try { sbf.chipEl.classList.remove("wt-bonus-chip--warning-once"); } catch (_) { }
          };
          sbf.chipEl.addEventListener("animationend", onDone, { once: true });
          sbf.chipEl.addEventListener("animationcancel", onDone, { once: true });

        } catch (_) { }

        // Pulse the fail line + label once for clarity
        try {
          if (sbf.failLineEl && sbf.failLineEl.classList) {
            sbf.failLineEl.classList.remove("wt-bonus-fail-line--pulse");
            sbf.failLineEl.classList.add("wt-bonus-fail-line--pulse");

            const onDoneLine = () => {
              try { sbf.failLineEl.classList.remove("wt-bonus-fail-line--pulse"); } catch (_) { }
            };
            sbf.failLineEl.addEventListener("animationend", onDoneLine, { once: true });
            sbf.failLineEl.addEventListener("animationcancel", onDoneLine, { once: true });

          }

          if (sbf.failLabelEl && sbf.failLabelEl.classList) {
            sbf.failLabelEl.classList.remove("wt-bonus-fail-label--pulse");
            sbf.failLabelEl.classList.add("wt-bonus-fail-label--pulse");

            const onDoneLabel = () => {
              try { sbf.failLabelEl.classList.remove("wt-bonus-fail-label--pulse"); } catch (_) { }
            };
            sbf.failLabelEl.addEventListener("animationend", onDoneLabel, { once: true });
            sbf.failLabelEl.addEventListener("animationcancel", onDoneLabel, { once: true });
          }
        } catch (_) { }
      }

      sbf.wasInWarning = inWarning;
    }

    // Fail line check (based on *track*, not raw lane height)
    const failY = trackPxMax * danger01;
    if (yPx >= failY) {
      this._secretBonusFailCurrentItem();
      return;
    }

    sbf.rafId = window.requestAnimationFrame((t2) => this._secretBonusFallTick(t2));
  };



  // ============================================
  // Render
  // ============================================
  UI.prototype.render = function () {

    if (!this.appEl) return;

    // Safety net: clear stuck overlay locks on LANDING/END (fail-closed)
    if (this.state !== STATES.PLAYING) {
      try {
        if (this.appEl.getAttribute("data-wt-runstart-lock") === "1") {
          this.appEl.style.pointerEvents = "";
          try { this.appEl.inert = false; } catch (_) { }
          this.appEl.removeAttribute("data-wt-runstart-lock");
          this.appEl.removeAttribute("data-wt-runstart-prev-pe");
          this.appEl.removeAttribute("data-wt-runstart-prev-inert");
        }
        if (this.appEl.inert === true) { try { this.appEl.inert = false; } catch (_) { } }
        if (this.appEl.style.pointerEvents === "none") { this.appEl.style.pointerEvents = ""; }
        this.appEl.classList.remove("wt-fade--out");
        this.appEl.classList.remove("transitioning");
      } catch (_) { }
    }

    // Refresh module-scoped premium guard from StorageManager (single source of truth).
    premium = (this.storage && typeof this.storage.isPremium === "function") ? (this.storage.isPremium() === true) : false;


    const prevRenderedState = this._runtime ? this._runtime.lastRenderedState : null;

    // Funnel counter: count LANDING views once per entry into the screen (not per re-render)
    try {
      const prev = prevRenderedState;
      const next = this.state;

      // Record the rendered state BEFORE the counter write.
      // markLandingViewed() -> _save() -> _emit() re-enters render() synchronously;
      // recording first makes the nested render see prev === LANDING and skip the
      // counter (otherwise: infinite recursion until "Maximum call stack size
      // exceeded" and landingViewed inflated ~40x per page load).
      if (this._runtime) this._runtime.lastRenderedState = next;

      if (next === STATES.LANDING && prev !== STATES.LANDING) {
        if (this.storage && typeof this.storage.markLandingViewed === "function") {
          this.storage.markLandingViewed();
        }
        if (window.WT_Analytics && typeof window.WT_Analytics.trackFunnel === "function") {
          window.WT_Analytics.trackFunnel(
            "landing_view",
            window.WT_Analytics.inferUiContext(this, {
              from_state: String(prev || "").trim().toLowerCase() || "entry"
            })
          );
        }
      }
    } catch (_) { /* silent */ }

    // Preserve footer if it exists inside #app (otherwise leave it alone).
    // We keep the same DOM node (not HTML string) to avoid losing any nested content.
    if (!this._footerNode) {
      try {
        const candidate =
          this.appEl.querySelector("[data-wt-footer]") ||
          this.appEl.querySelector(".wt-footer") ||
          this.appEl.querySelector("footer");
        if (candidate) this._footerNode = candidate;
      } catch (_) { /* silent */ }
    }

    if (this._footerNode && this._footerNode.parentNode === this.appEl) {
      try { this.appEl.removeChild(this._footerNode); } catch (_) { /* silent */ }
    }
    switch (this.state) {
      case STATES.LANDING:
        this.appEl.innerHTML = this._renderLanding();
        break;

      case STATES.PLAYING:
        // Fail-closed: during END transitions, async events may trigger render()
        // while the engine is already cleaned up. Never re-render PLAYING without a game.
        if (!this.game) return;

        if (this.modalEl && !this.modalEl.classList.contains("wt-hidden")) {
          this.closeModal();
        }
        this.appEl.innerHTML = this._renderPlaying();

        // BONUS: re-bind fall DOM refs after every render (innerHTML detaches previous nodes).
        // _secretBonusFallStartOrSync is idempotent: if already running with same itemKey, it just rebinds refs.
        try {
          if (String(this._runtime?.runMode || "").trim() === MODES.BONUS) {
            this._secretBonusFallStartOrSync();
          }
        } catch (_) { /* silent */ }
        break;

      case STATES.END:
        this.appEl.innerHTML = this._renderEnd();
        break;

      case STATES.PAYWALL:
        this.appEl.innerHTML = this._renderPaywall();
        break;

      default:
        this.appEl.innerHTML = this._renderLanding();
        break;
    }

    // Screen-scoped body class (CSS can react without DOM branching)
    try {
      const playing = (this.state === STATES.PLAYING);
      const ending = (this.state === STATES.END);
      document.body.classList.toggle("wt-state--playing", playing);
      document.body.classList.toggle("wt-state--end", ending);
    } catch (_) { /* silent */ }

    try {
      this._handleEndEntryModals(prevRenderedState, premium);
    } catch (_) { /* silent */ }
  };



  UI.prototype._handleEndEntryModals = function (prevRenderedState, premium) {
    const enteredEnd = (this.state === STATES.END && prevRenderedState !== STATES.END);

    // Clean up game-over overlay as soon as we are no longer on PLAYING.
    // Goal: keep PLAYING frozen under the overlay, but never let the overlay leak onto END/LANDING/PAYWALL.
    if (this.state !== STATES.PLAYING) {
      try { hideChanceLostOverlay(); } catch (_) { /* silent */ }
    }

    if (!enteredEnd) return;

    const lastRun = this._runtime?.lastRun || {};
    const mode = String(lastRun.mode || "").trim();
    const enteredKnownEndMode = [MODES.RUN, MODES.PRACTICE, MODES.BONUS].includes(mode);

    if (!enteredKnownEndMode) return;

    const delayMsRaw = Number(this.config?.ui?.endAutoModalDelayMs);
    const delayMs = (Number.isFinite(delayMsRaw) && delayMsRaw >= 0 && delayMsRaw <= 4000)
      ? Math.floor(delayMsRaw)
      : null;

    if (delayMs == null) return;

    if (this._runtime?.endAutoModalTimerId) {
      try { window.clearTimeout(this._runtime.endAutoModalTimerId); } catch (_) { /* silent */ }
      this._runtime.endAutoModalTimerId = null;
    }

    this._runtime.endAutoModalTimerId = window.setTimeout(() => {
      try {
        if (this._runtime) this._runtime.endAutoModalTimerId = null;
        if (this.state !== STATES.END) return;

        const run = this._runtime?.lastRun || {};
        const runMode = String(run.mode || "").trim();
        if (![MODES.RUN, MODES.PRACTICE, MODES.BONUS].includes(runMode)) return;

        const isRun = (runMode === MODES.RUN);
        const poolCompleteCelebration = isRun && !!run.poolCompleteCelebration;

        const modalOpen0 = !!(this.modalEl && !this.modalEl.classList.contains("wt-hidden"));

        // Pool complete modal
        if (poolCompleteCelebration && !modalOpen0) {
          this.openPoolCompleteModal();
          return;
        }

        // Discovery milestones: END-only, RUN-only, not when pool is exhausted.
        // Show at most one modal per END entry, prioritizing the highest reached threshold.
        try {
          const modalOpen1 = !!(this.modalEl && !this.modalEl.classList.contains("wt-hidden"));

          if (isRun && !poolCompleteCelebration && !modalOpen1) {
            const poolSize = clampInt(this.config?.game?.poolSize, 0, 9999);

            const thresholds = Array.isArray(this.config?.postCompletion?.milestoneThresholds)
              ? this.config.postCompletion.milestoneThresholds
              : null;

            const uniqueSeen =
              (this.storage && typeof this.storage.getUniqueSeenCount === "function")
                ? clampInt(this.storage.getUniqueSeenCount(), 0, 999999)
                : 0;

            const exhausted =
              !!(this.storage && typeof this.storage.isPoolExhausted === "function" && this.storage.isPoolExhausted() === true);
            if (!exhausted && poolSize > 0 && Array.isArray(thresholds)) {
              const milestoneChecks = [
                { key: "threeQuarters", index: 2, hasFn: "hasThreeQuartersMilestoneShown" },
                { key: "halfway", index: 1, hasFn: "hasHalfwayMilestoneShown" },
                { key: "quarter", index: 0, hasFn: "hasQuarterMilestoneShown" }
              ];

              for (const item of milestoneChecks) {
                const rawPct = Number(thresholds[item.index]);
                const pct = (Number.isFinite(rawPct) && rawPct > 0 && rawPct < 1) ? rawPct : null;
                const threshold = (pct != null) ? Math.floor(poolSize * pct) : 0;
                const already =
                  !!(item.hasFn && this.storage && typeof this.storage[item.hasFn] === "function" && this.storage[item.hasFn]() === true);

                if (threshold > 0 && uniqueSeen >= threshold && !already) {
                  this.openMilestoneModal(item.key);
                  return;
                }
              }
            }
          }
        } catch (_) { /* silent */ }

        // Free limit reached must be intentional:
        // gate on CTA click via startRun()/startRun(true), never auto-open on END.

        // Install prompt: END-only, one-shot, only when the platform prompt is actually available.
        try {
          if (typeof this._maybePromptInstallOnEnd === "function" && this._maybePromptInstallOnEnd() === true) {
            return;
          }
        } catch (_) { /* silent */ }

        // Waitlist is now a stable LANDING block, not an END auto-modal.
      } catch (_) { /* silent */ }
    }, delayMs);
  };

  // Lessons passed since the home page was last shown. The cheer stays for this
  // visit, even if the page is drawn again.
  let homeCheer = null;
  function newLessonsSinceLastVisit(done) {
    if (homeCheer && homeCheer.done === done) return homeCheer.gained;
    let before = done;
    try {
      const key = "bf-home-lessons-seen";
      const saved = window.localStorage.getItem(key);
      if (saved !== null) before = Number(saved) || 0;
      window.localStorage.setItem(key, String(done));
    } catch (_) { /* silent */ }
    homeCheer = { done, gained: Math.max(0, done - before) };
    return homeCheer.gained;
  }

  // Levels-first home (v3.17.0, same layout as the Pickleball Rules Quiz): one main
  // button, one dot per lesson of the current level, everything else in a sheet.
  function renderLevelsHome(ui, ctx) {
    const cfg = ui.config || {};
    const api = window.WT_Levels;
    if (!cfg.levelsPath?.enabled || !api || typeof api.homeModel !== "function") return "";
    const landing = ui.wording?.landing || {};
    const tx = (k) => String(landing[k] || "").trim();
    const lvNames = ui.wording?.levelsPath?.levelName || {};
    const levelName = (l) => String(lvNames[l] || l);
    const { premium, runCompletes } = ctx;
    const items = Array.isArray(ui._runtime?.contentItems) ? ui._runtime.contentItems : [];
    const ready = items.length > 0;
    const S = api.settings(cfg);
    let progress = null;
    try {
      progress = JSON.parse(window.localStorage.getItem(S.progressStorageKey) || "null");
    } catch (_) { progress = null; }
    progress = api.sanitizeProgress(progress);
    const model = api.homeModel(items, progress, premium, cfg);

    // Main step. While the questions load, show the first step disabled.
    const next = ready ? model.next : { kind: "lesson", level: "beginner", lesson: { id: "beginner-1", index: 0 } };
    const name = levelName(next.level);
    let mainAttrs = 'data-action="open-levels" data-levels-query="start=certificate"';
    let mainLabel = tx("homeCertificateCta");
    if (next.kind === "lesson") {
      mainAttrs = `data-action="open-levels" data-levels-query="start=lesson&amp;lesson=${next.lesson.id}"`;
      mainLabel = model.started
        ? fillTemplate(tx("homeContinueTemplate"), { level: name, n: next.lesson.index + 1 })
        : fillTemplate(tx("homeStartTemplate"), { level: name });
    } else if (next.kind === "exam") {
      mainAttrs = `data-action="open-levels" data-levels-query="start=exam&amp;level=${next.level}"`;
      mainLabel = fillTemplate(tx("homeExamTemplate"), { level: name });
    } else if (next.kind === "paid") {
      mainAttrs = 'data-action="open-paywall"';
      mainLabel = fillTemplate(tx("homeUnlockTemplate"), { level: name });
    }

    const current = ready ? model.levels.find((x) => x.current) : null;
    const totalDone = model.levels.reduce((sum, x) => sum + x.done, 0);
    const gained = ready ? newLessonsSinceLastVisit(totalDone) : 0;
    const dots = current && current.total > 0 ? `
    <div class="wt-home-dots" role="img" aria-label="${escapeHtml(fillTemplate(tx("dotsAriaTemplate"), { level: levelName(current.level), done: current.done, total: current.total }))}">
      ${Array.from({ length: current.total }, (_, i) => `<span class="${i < current.done ? "is-done" : ""}"></span>`).join("")}
    </div>` : "";

    let balance = null;
    if (!premium && typeof ui.storage?.getRunsBalance === "function") {
      try { balance = Number(ui.storage.getRunsBalance()); } catch (_) { balance = null; }
    }
    const runsExhausted = !premium && Number.isFinite(balance) && balance <= 0;
    const quick = runsExhausted ? (!ui.isShareBonusEligible?.() ? "" :
      `<button type="button" class="wt-btn wt-btn--secondary wt-quick" data-action="claim-share-bonus">${escapeHtml(String(ui.wording?.shareBonus?.ctaHome || ""))}</button>`) :
      `<button type="button" class="wt-btn wt-btn--secondary wt-quick" data-action="start-run"${ready ? "" : " disabled"}>${escapeHtml(tx("quickGameCta"))}</button>`;

    let mistakes = "";
    try {
      const minWrong = clampInt(Number(cfg.mistakesOnly?.minWrongItemsToShowToggle), 1, 9999);
      const count = Number(ui.storage?.getActiveMistakesCount?.() || 0);
      const left = premium || Number(ui.storage?.getPracticeRunsRemaining?.() || 0) > 0;
      const tpl = tx("practiceCtaTemplate");
      if (runCompletes >= 1 && count >= minWrong && left && tpl) {
        mistakes = `<div class="wt-home-links"><button type="button" class="wt-text-action" data-action="start-practice">${escapeHtml(fillTemplate(tpl, { count: String(count), pluralS: count > 1 ? "s" : "" }))}</button></div>`;
      }
    } catch (_) { /* no mistakes link */ }

    const badges = ready ? api.badges(items, progress, cfg) : [];
    const social = `
      <div class="wt-social">
        <button type="button" class="wt-social-btn" data-action="open-levels" data-levels-query="start=duel">${escapeHtml(tx("friendCta"))}<small>${escapeHtml(tx("friendSub"))}</small></button>
        ${badges.length ? `<button type="button" class="wt-social-btn" data-action="open-levels" data-levels-query="start=badges">${escapeHtml(tx("badgesCta"))}<small>${escapeHtml(fillTemplate(tx("badgesSubTemplate"), { earned: badges.filter((b) => b.earned).length, total: badges.length }))}</small></button>` : ""}
      </div>`;

    // Today's 5: the series of days and a calendar reminder.
    let habit = { streak: 0, doneToday: false };
    try {
      const d = new Date();
      const pad = (v) => String(v).padStart(2, "0");
      const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      habit = window.WT_DailyHabit?.read(`${cfg.storage?.storageKey}:daily-habit`, day) || habit;
    } catch (_) { /* silent */ }
    const n = String(clampInt(habit.streak, 0, 9999));
    const hasStreak = Number(n) > 0;
    const line = habit.doneToday
      ? fillTemplate(tx("dailyCardDoneTemplate"), { n })
      : (hasStreak ? fillTemplate(tx("dailyCardStreakTemplate"), { n }) : tx("dailyCardBody"));
    const daily = !(runCompletes >= 1) ? "" : `
    <section class="wt-daily-card${habit.doneToday ? " is-done" : ""}" aria-labelledby="wt-daily-card-title">
      <div class="wt-daily-card__head">
        <h2 class="wt-daily-card__title" id="wt-daily-card-title">${escapeHtml(tx("dailyCardTitle"))}</h2>
        ${hasStreak ? `<span class="wt-daily-card__streak" aria-label="${escapeHtml(fillTemplate(tx("dailyCardStreakAria"), { n }))}">${escapeHtml(fillTemplate(tx("dailyCardStreakBadge"), { n }))}</span>` : ""}
      </div>
      <p class="wt-daily-card__line">${escapeHtml(line)}</p>
      <div class="wt-daily-card__actions">
        <button type="button" class="wt-btn ${habit.doneToday ? "wt-btn--ghost" : "wt-btn--secondary"} wt-daily-card__cta" data-action="open-levels" data-levels-query="start=daily">${escapeHtml(habit.doneToday ? tx("dailyCardReviewCta") : tx("dailyCardCta"))}</button>
        <a class="wt-text-action wt-daily-card__remind" href="./reminder.ics">${escapeHtml(tx("dailyReminderCta"))}</a>
      </div>
      ${hasStreak ? `<p class="wt-daily-card__note">${escapeHtml(tx("dailyCardForgiveNote"))}</p>` : ""}
    </section>`;

    const road = model.levels.map((x, i) => {
      const open = api.lessonAccess(x.level, 0, progress, premium) === "open";
      let status = fillTemplate(tx("roadLessonsTemplate"), { done: x.done, total: x.total });
      if (ready && x.passed) status = fillTemplate(tx("roadPassedTemplate"), { score: x.best, size: S.examSize });
      else if (x.done === 0 && i === 0) status = tx("roadFree");
      else if (x.done === 0 && !premium) status = tx("roadFirstLessonFree");
      const cls = ["wt-road__item", x.passed ? "is-passed" : "", x.current ? "is-current" : "", open ? "" : "is-locked"].filter(Boolean).join(" ");
      return `
        <li class="${cls}">
          <button type="button" class="wt-road__step" data-action="open-levels" data-levels-query="level=${x.level}"${x.current ? ' aria-current="step"' : ""}>
            <span class="wt-road__mark" aria-hidden="true">${i + 1}</span>
            <span class="wt-road__name">${escapeHtml(levelName(x.level))}</span>
            <span class="wt-road__status">${escapeHtml(status)}</span>
          </button>
        </li>`;
    }).join("");

    // Price next to the offer: the one the paywall charges right now.
    let offerIntro = "";
    const offerCtaLabel = (() => {
      const tpl = tx("offerCtaPriceTemplate");
      let early = false;
      try {
        const ep = ui.storage.getEarlyPriceState?.() || null;
        if (ep && !ep.startedAt && cfg.earlyPriceWindowMs > 0 && cfg.standardPriceCents > cfg.earlyPriceCents) {
          offerIntro = fillTemplate(tx("firstOffer"), {
            early: (cfg.earlyPriceCents / 100).toFixed(2),
            standard: (cfg.standardPriceCents / 100).toFixed(2),
            minutes: cfg.earlyPriceWindowMs / 60000
          });
        }
        early = !!(ep && ep.phase === "EARLY" && Number(ep.remainingMs) > 0);
      } catch (_) { early = false; }
      const cents = Number(early || offerIntro ? cfg.earlyPriceCents : cfg.standardPriceCents);
      if (!tpl || !(cents > 0)) return tx("offerCta");
      return fillTemplate(tpl, { amount: (cents / 100).toFixed(2) });
    })();
    const offer = (!premium && next.kind !== "paid") ? `
      <div class="wt-road-offer">
        <p class="wt-muted wt-m-0">${escapeHtml(tx("offerLine"))}</p>
        ${offerIntro ? `<p class="wt-muted wt-m-0 wt-intro-price">${escapeHtml(offerIntro)}</p>` : ``}
        <button type="button" class="wt-text-action" data-action="open-paywall">${escapeHtml(offerCtaLabel)}</button>
      </div>` : "";

    let leaderboard = "";
    try {
      if (runCompletes >= 1 && typeof window.WT_UI_Leaderboard?.renderLandingCard === "function") {
        leaderboard = window.WT_UI_Leaderboard.renderLandingCard(ui, { escapeHtml });
      }
    } catch (_) { /* silent */ }

    // The page can be drawn again while the sheet is open: open it again.
    if (typeof document !== "undefined" && document.querySelector?.("#wt-more:popover-open")) {
      setTimeout(() => document.getElementById("wt-more")?.showPopover?.(), 0);
    }

    return `
  <div class="wt-card wt-card--landing wt-card--levels-home">
${ctx.headerHtml}
    <h1 class="wt-home-title">${escapeHtml(tx("homeTitle"))}</h1>
    ${gained > 0 ? `<p class="wt-home-cheer" role="status">${escapeHtml(tx("homeCheer"))}</p>` : ""}
    ${model.started ? "" : `<p class="wt-sub wt-home-lead">${escapeHtml(tx("homeLead"))}</p>`}
    ${dots}
    <div class="wt-actions wt-actions--landing">
      <button type="button" class="wt-btn wt-home-main wt-btn--primary" ${mainAttrs}${ready ? "" : " disabled"}>${escapeHtml(mainLabel)}</button>
    </div>
    ${ctx.urgencyHtml}
    <button type="button" class="wt-more-toggle" popovertarget="wt-more">${escapeHtml(tx("moreChoices"))}</button>

    <div id="wt-more" class="wt-more" popover aria-labelledby="wt-more-title">
      <div class="wt-more__head">
        <h2 id="wt-more-title">${escapeHtml(tx("moreChoices"))}</h2>
        <button type="button" class="wt-more__close" popovertarget="wt-more" popovertargetaction="hide" aria-label="${escapeHtml(tx("moreClose"))}">&times;</button>
      </div>
      ${quick}
      ${social}
      ${mistakes}
      ${daily}
      <ol class="wt-road" aria-label="${escapeHtml(tx("roadAria"))}">${road}
      </ol>
      ${offer}
      ${leaderboard}
      ${ctx.newsletterHtml}
    </div>
    ${ctx.postCompletionHtml}
  </div>
`;
  }

  UI.prototype._renderLanding = function () {
    const w = this.wording || {};
    const landing = w.landing || {};
    const cfg = this.config || {};
    const poolSize = clampInt(cfg?.game?.poolSize, 1, 9999);
    const maxChances = clampInt(cfg?.game?.maxChances, 1, 99);
    const subtitleRaw = fillTemplate(String(landing.subtitle || "").trim(), { poolSize, maxChances });

    const subtitleNormalized = subtitleRaw.includes("\n")
      ? subtitleRaw
      : subtitleRaw
        .replace(/\?\s+/g, "?\n")
        .replace(/\. +/g, ".\n");

    const subtitleHtml = subtitleNormalized
      .split(/\r?\n/)
      .map(s => String(s || "").trim())
      .filter(Boolean)
      .map(s => escapeHtml(s))
      .join("<br>");

    const microTrust = String(landing.microTrust || "").trim();
    const tagline = String(landing.tagline || "").trim();

    const premium = (this.storage && typeof this.storage.isPremium === "function") ? this.storage.isPremium() : false;

    // Post-paywall reassurance block (LANDING only, one-shot variant)
    // Clear the variant immediately (KISS): snapshot the intent, then reset so it cannot leak across future renders.
    const isPostPaywallVariant = !premium && (this._nav && this._nav.landingVariant === "POST_PAYWALL");
    if (isPostPaywallVariant && this._nav) this._nav.landingVariant = null;

    const postTitle = String(landing.postPaywallTitle || "").trim();
    const postBody = String(landing.postPaywallBody || "").trim();
    const postCta = String(landing.postPaywallCta || "").trim();

    // postBlock: computed after canShowChest (see below)
    let postBlock = "";

    // Landing-only secondary offers:
    // - Waitlist from its unique-seen threshold until joined
    // - House ad only after the full pool is exhausted
    let postCompletionHtml = "";
    try {
      const exhausted =
        !!(this.storage && typeof this.storage.hasSeenAllWordTraps === "function" && this.storage.hasSeenAllWordTraps() === true);

      const pcCfg = cfg?.postCompletion || {};
      const pcW = w?.postCompletion || {};
      const wlCfg = cfg?.waitlist || {};
      const wlW = w?.waitlist || {};
      const haW = w?.houseAd || {};

      const waitlistEligible =
        !!(wlCfg.enabled === true && this.storage && typeof this.storage.shouldShowWaitlistNow === "function" && this.storage.shouldShowWaitlistNow({ inRun: false }) === true);
      const houseAdEligible =
        !!(pcCfg?.houseAdEnabled === true && this.storage && typeof this.storage.shouldShowHouseAdNow === "function" && this.storage.shouldShowHouseAdNow({ inRun: false }) === true);

      if (waitlistEligible || houseAdEligible) {
        const pcPoolSize = clampInt(cfg?.game?.poolSize, 1, 9999);

        const title = exhausted && pcCfg?.enabled === true
          ? fillTemplate(String(pcW.title || "").trim(), { poolSize: pcPoolSize })
          : String(wlW.title || "").trim();

        const body1 = exhausted && pcCfg?.enabled === true
          ? fillTemplate(String(pcW.body || "").trim(), { poolSize: pcPoolSize })
          : String(wlW.bodyLine1 || "").trim();

        const body2 = exhausted
          ? String(pcW.waitlistBody1 || wlW.bodyLine1 || "").trim()
          : String(wlW.bodyLine2 || "").trim();

        const body3 = exhausted
          ? String(pcW.waitlistBody2 || wlW.bodyLine2 || "").trim()
          : "";

        const waitlistCta = exhausted
          ? String(pcW.waitlistCta || wlW.ctaLabel || "").trim()
          : String(wlW.ctaLabel || "").trim();

        const waitlistDisclaimer = exhausted
          ? String(pcW.waitlistDisclaimer || wlW.disclaimer || "").trim()
          : String(wlW.disclaimer || "").trim();

        const houseAdCta = String(pcW.houseAdCta || haW.ctaPrimary || "").trim();

        postCompletionHtml = `
          <div class="wt-divider"></div>
          ${title ? `<strong class="wt-meta">${escapeHtml(title)}</strong>` : ``}
          ${body1 ? `<p class="wt-muted wt-mt-6">${escapeHtml(body1)}</p>` : ``}
          ${waitlistEligible && body2 ? `<p class="wt-muted wt-mt-6">${escapeHtml(body2)}</p>` : ``}
          ${waitlistEligible && body3 ? `<p class="wt-muted wt-mt-4">${escapeHtml(body3)}</p>` : ``}

          <div class="wt-actions wt-mt-12">
            ${waitlistEligible && waitlistCta ? `
              <button class="wt-btn ${houseAdEligible ? `wt-btn--secondary` : `wt-btn--primary`}" data-action="open-waitlist">${escapeHtml(waitlistCta)}</button>
            ` : ``}

            ${houseAdEligible && houseAdCta ? `
              <button class="wt-btn ${waitlistEligible ? `wt-btn--ghost` : `wt-btn--primary`}" data-action="open-house-ad">${escapeHtml(houseAdCta)}</button>
            ` : ``}
          </div>

          ${waitlistEligible && waitlistDisclaimer ? `<p class="wt-muted wt-mt-10">${escapeHtml(waitlistDisclaimer)}</p>` : ``}
        `;
      }
    } catch (_) { postCompletionHtml = ""; }

    // Welcome back removed intentionally (UX simplification)
    let welcomeBackHtml = "";





    // Build landing header row HTML outside the main template string
    const windowMs = Number(cfg?.secretBonus?.tapWindowMs);
    const tapsRequired = Number(cfg?.secretBonus?.tapsRequired);

    const landingAfterRunsRaw = Number(cfg?.secretBonus?.gates?.landingAfterRuns);
    const landingAfterRuns = (Number.isFinite(landingAfterRunsRaw) && landingAfterRunsRaw >= 0)
      ? Math.floor(landingAfterRunsRaw)
      : null;


    let rn = null;
    let rc = null;

    if (this.storage && typeof this.storage.getRunNumber === "function") {
      try {
        const v = Number(this.storage.getRunNumber());
        rn = Number.isFinite(v) ? v : null;
      } catch (_) { rn = null; }
    }

    if (this.storage && typeof this.storage.getCounters === "function") {
      try {
        const c = this.storage.getCounters() || {};
        const v = Number(c.runCompletes);
        rc = Number.isFinite(v) ? v : null;
      } catch (_) { rc = null; }
    }
    const a = (rn == null) ? null : Math.max(0, Math.floor(rn));
    const b = (rc == null) ? null : Math.max(0, Math.floor(rc));

    let rs = null;

    if (this.storage && typeof this.storage.getRunsUsed === "function") {
      try {
        const v = Number(this.storage.getRunsUsed());
        rs = Number.isFinite(v) ? v : null;
      } catch (_) { rs = null; }
    }

    if (rs == null && this.storage && typeof this.storage.getCounters === "function") {
      try {
        const c = this.storage.getCounters() || {};
        const v = Number(c.runStarts);
        rs = Number.isFinite(v) ? v : null;
      } catch (_) { rs = null; }
    }

    const c = (rs == null) ? null : Math.max(0, Math.floor(rs));

    const runCompletes =
      (a == null && b == null) ? 0 :
        (a == null) ? b :
          (b == null) ? a :
            Math.max(a, b);

    // LANDING stats rely on RUN history (pace calculation), so we gate on RUN completes.
    const runPlays = Math.max(runCompletes, (c == null ? 0 : c));


    const levelModel = getCoffeeLevelModel(this.storage, cfg, w);
    const levelDetailsAria = String(levelModel.levelsW?.openDetailsAria || "").trim();
    const landingLevelBadgeHtml = (levelModel.state.currentLevel > 0 && levelModel.current && levelModel.current.label)
      ? `
          <div class="wt-landing-stat__badge">
            <button type="button" class="wt-badge" data-action="open-level-progress" aria-label="${escapeHtml(levelDetailsAria)}">
              ${escapeHtml(levelModel.current.label)}
            </button>
          </div>
        `
      : "";

    // Returning-user LANDING stats (no greeting; purely contextual)
    // No fallback: requires WT_CONFIG.landingStats + WT_WORDING.landing.* strings.
    try {
      const statsCfg = cfg?.landingStats || {};
      const enabled = (statsCfg?.enabled === true);

      const minRunsRaw = Number(statsCfg?.minCompletedRuns);
      const minRunsToShow = (Number.isFinite(minRunsRaw) && minRunsRaw >= 1 && minRunsRaw <= 999) ? Math.floor(minRunsRaw) : null;
      if (enabled && minRunsToShow != null && Number.isFinite(runCompletes) && runCompletes >= minRunsToShow) {
        const poolSizeSafe = clampInt(cfg?.game?.poolSize, 1, 9999);

        // Unique seen count
        let seen = 0;
        try {
          if (this.storage && typeof this.storage.getSeenItemIds === "function") {
            const ids = this.storage.getSeenItemIds() || [];
            seen = Array.isArray(ids) ? ids.length : 0;
          }
        } catch (_) { seen = 0; }

        seen = clampInt(seen, 0, poolSizeSafe);

        // Mistakes to fix: source of truth = StorageManager.getActiveMistakesCount()
        let mistakes = 0;
        try {
          if (this.storage && typeof this.storage.getActiveMistakesCount === "function") {
            mistakes = Number(this.storage.getActiveMistakesCount() || 0);
          }
        } catch (_) {
          mistakes = 0;
        }

        mistakes = clampInt(mistakes, 0, poolSizeSafe);

        // Hide mistakes stat only when Mistakes mode is really unavailable for this user
        let practiceAvailable = true;
        try {
          if (!premium) {
            if (this.storage && typeof this.storage.getPracticeRunsRemaining === "function") {
              const remaining = Number(this.storage.getPracticeRunsRemaining());
              practiceAvailable = Number.isFinite(remaining) && remaining > 0;
            } else {
              practiceAvailable = false; // fail-closed for free users only
            }
          }
        } catch (_) {
          practiceAvailable = premium ? true : false;
        }

        if (!practiceAvailable) {
          mistakes = 0;
        }

        const phase = getRuleKnowledgePhaseContext({
          cfg,
          w,
          storage: this.storage,
          poolSize: poolSizeSafe,
          seen,
          mistakes
        });

        const remaining = clampInt(poolSizeSafe - phase.seen, 0, poolSizeSafe);
        const vars = {
          seen: phase.seen,
          poolSize: poolSizeSafe,
          remaining,
          mistakes: phase.mistakes,
          mastered: phase.mastered
        };

        const progressValue = phase.isComplete ? phase.mastered : phase.seen;
        const pct = poolSizeSafe > 0
          ? Math.max(0, Math.min(100, Math.round((progressValue / poolSizeSafe) * 100)))
          : 0;
        const progressClass = phase.isComplete ? " wt-progress--mastery" : "";

        const label = phase.badge;
        const title = fillTemplate(phase.landingSummaryTemplate, vars);
        const subTemplate = phase.landingDetailTemplate || phase.landingDetail;
        const sub = fillTemplate(subTemplate, vars);
        if (title || sub || landingLevelBadgeHtml) {
          welcomeBackHtml = `
            <div class="wt-landing-stats">
              ${landingLevelBadgeHtml}
              <div class="wt-landing-stat">
                ${label ? `<div class="wt-landing-stat__kicker">${escapeHtml(label)}</div>` : ``}
                ${title ? `<div class="wt-landing-stat__title">${escapeHtml(title)}</div>` : ``}
                ${sub ? `<div class="wt-meta wt-landing-stat__sub">${escapeHtml(sub)}</div>` : ``}
                <div class="wt-progress${progressClass}" aria-hidden="true">
                  <div class="wt-progress__fill" data-pct="${pct}" style="width:${pct}%"></div>
                </div>
              </div>
            </div>
          `;
        }

      }
    } catch (_) { /* silent */ }

    const playLabelFirst = String(landing.ctaPlay || "").trim();
    const playLabelAfterFirstRun = String(landing.ctaPlayAfterFirstRun || "").trim();
    const playLabel =
      (Number.isFinite(runPlays) && runPlays >= 1)
        ? playLabelAfterFirstRun
        : playLabelFirst;

    const meetsRunGate = (landingAfterRuns == null)
      ? false
      : (Number.isFinite(runPlays) && runPlays >= landingAfterRuns);

    const canShowChest =
      Number.isFinite(windowMs) && windowMs > 0 &&
      meetsRunGate;


    let sbFreeRunsUsedLanding = 0;
    if (this.storage && typeof this.storage.getSecretBonusFreeRunsUsed === "function") {
      try { sbFreeRunsUsedLanding = Number(this.storage.getSecretBonusFreeRunsUsed()); } catch (_) { sbFreeRunsUsedLanding = 0; }
    }

    const chestHintTextLanding = (canShowChest && sbFreeRunsUsedLanding === 0)
      ? String(this.wording?.secretBonus?.chestHint || "").trim()
      : "";

    const chestAria = String(this.wording?.secretBonus?.chestAria || "").trim();
    const chestTeaseClass = (!hasSolvedSecretChestHint(this.storage)) ? " wt-btn-icon--tease" : "";
    // Early price timer (LANDING): show only after the PAYWALL has started the EARLY window.
    // No fallback: relies on StorageManager.getEarlyPriceState() + config ui.paywallUrgency + paywall.timerLabel.
    let landingUrgencyHtml = "";
    try {
      const pay = w.paywall || {};

      let ep = null;
      if (this.storage && typeof this.storage.getEarlyPriceState === "function") {
        try { ep = this.storage.getEarlyPriceState() || null; } catch (_) { ep = null; }
      }

      const isEarly = !!(ep && String(ep.phase || "").toUpperCase() === "EARLY" && Number(ep.remainingMs || 0) > 0);
      const remainingMs = isEarly ? Number(ep?.remainingMs || 0) : 0;
      const timer = (isEarly && Number.isFinite(remainingMs)) ? mmss(remainingMs) : "";

      const urgencyCfg = (cfg?.ui?.paywallUrgency && typeof cfg.ui.paywallUrgency === "object") ? cfg.ui.paywallUrgency : null;
      const urgencyEnabled = (urgencyCfg && urgencyCfg.enabled === true);
      const pulseBelowMs = urgencyCfg ? Number(urgencyCfg.pulseBelowMs) : NaN;

      const urgencyPulse =
        urgencyEnabled &&
        isEarly &&
        Number.isFinite(pulseBelowMs) &&
        pulseBelowMs > 0 &&
        Number.isFinite(remainingMs) &&
        remainingMs > 0 &&
        remainingMs <= pulseBelowMs;

      const label = String(pay.timerLabel || "").trim();

      if (!premium && isEarly && urgencyEnabled && label) {
        const cls = `wt-box wt-box--tinted`;
        landingUrgencyHtml = `
        <div class="${cls}" role="status" aria-live="polite">
        <div class="wt-meta">${escapeHtml(label)}</div>
          <div class="wt-h2 wt-paywall-timer${urgencyPulse ? ' wt-pulse' : ''}">${escapeHtml(timer)}</div>
        </div>
      `;
      }
    } catch (_) { landingUrgencyHtml = ""; }


    // Post-paywall reassurance block (deferred: needs canShowChest)
    postBlock = (() => {
      if (!isPostPaywallVariant) return ``;

      let sbUsedPost = 0;
      if (this.storage && typeof this.storage.getSecretBonusFreeRunsUsed === "function") {
        try { sbUsedPost = Number(this.storage.getSecretBonusFreeRunsUsed()); } catch (_) { sbUsedPost = 0; }
      }

      const postSbTitle = String(landing.postPaywallSbTitle || "").trim();
      const postSbBody = String(landing.postPaywallSbBody || "").trim();

      if (canShowChest && sbUsedPost === 0 && (postSbTitle || postSbBody)) {
        return `
          <div class="wt-divider"></div>
          ${postSbTitle ? `<strong class="wt-meta">${escapeHtml(postSbTitle)}</strong>` : ``}
          ${postSbBody ? `<p class="wt-muted wt-postpaywall-body">${escapeHtml(postSbBody)}</p>` : ``}
        `;
      }

      if (postTitle || postBody || postCta) {
        return `
          <div class="wt-divider"></div>
          ${postTitle ? `<strong class="wt-meta">${escapeHtml(postTitle)}</strong>` : ``}
          ${postBody ? `<p class="wt-muted wt-postpaywall-body">${escapeHtml(postBody)}</p>` : ``}
          ${postCta ? `
                       <div class="wt-actions wt-actions--postpaywall">
              <button class="wt-btn wt-btn--secondary" data-action="open-paywall">
                ${escapeHtml(postCta)}
              </button>
            </div>
          ` : ``}
        `;
      }

      return ``;
    })();

    const landingHeaderRowHtml = `
  <div class="wt-landing-header">
    <div class="wt-landing-header__brand">
      ${renderBrandingRow(cfg, true)}
    </div>
   <div class="wt-landing-top-right">
      ${chestHintTextLanding ? `<div class="wt-chest-hint-inline">${escapeHtml(chestHintTextLanding)}</div>` : ``}
      ${canShowChest ? `
        <button
          type="button"
          data-wt-secret="chest"
          class="wt-btn-icon${chestTeaseClass}"
          aria-label="${escapeHtml(chestAria)}"
          title="${escapeHtml(chestAria)}"
        >${renderIcon("zap")}</button>
      ` : ``}
    </div>
  </div>
`;

    // The one-shot post-paywall variant keeps the classic home below.
    if (!isPostPaywallVariant) {
      let seenCount = 0;
      try { seenCount = (this.storage?.getSeenItemIds?.() || []).length; } catch (_) { seenCount = 0; }
      const levelsHome = renderLevelsHome(this, {
        premium,
        runCompletes,
        headerHtml: landingHeaderRowHtml,
        urgencyHtml: landingUrgencyHtml,
        postCompletionHtml,
        newsletterHtml: (!postCompletionHtml && seenCount >= 5) ? buildNewsletterCard(this, "landing") : ""
      });
      if (levelsHome) return levelsHome;
    }

    return `
  <div class="wt-card wt-card--landing">


${landingHeaderRowHtml}

        ${tagline ? `<p class="wt-meta wt-tagline">${renderTextWithStrong(tagline)}</p>` : ``}

        <p class="wt-sub wt-landing-subtitle">${subtitleHtml}</p>
  ${(() => {
        // L1: limit stacked muted lines (avoid grey wall)
        const hasHeavyBlock = Boolean(
          (postBlock && String(postBlock).trim()) ||
          (postCompletionHtml && String(postCompletionHtml).trim())
        );

        let mutedBudget = hasHeavyBlock ? 0 : 2;


        const runsInfoHtml = ``;

        return `${runsInfoHtml}`;
      })()}

<div class="wt-actions wt-actions--landing">

      ${(() => {
        let bal = null;
        if (!premium && this.storage && typeof this.storage.getRunsBalance === "function") {
          try { bal = Number(this.storage.getRunsBalance()); } catch (_) { bal = null; }
        }
        const runsExhausted = (!premium && Number.isFinite(bal) && bal <= 0);

        if (runsExhausted) {
          const label = String(landing.postPaywallCta || "").trim();
          if (!label && this.config?.debug?.enabled) {
            console.warn("[WT_UI] Missing required copy: WT_WORDING.landing.postPaywallCta");
          }
          if (!label) return ``;
          return `
            <button class="wt-btn wt-btn--primary" data-action="open-paywall">
              ${escapeHtml(label)}
            </button>
          `;
        }


        return `
          <button class="wt-btn wt-btn--primary" data-action="start-run"
            aria-label="${escapeHtml(playLabel)}"
            ${((this._runtime && Number(this._runtime.contentTotal) > 0) ? "" : "disabled")}>
             ${escapeHtml(playLabel)}
          </button>
        `;
      })()}

${(() => {
        // Only show after at least one completed RUN.
        if (!Number.isFinite(runCompletes) || runCompletes < 1) return ``;

        // Only show when the user has mistakes to practice.
        const minWrong = clampInt(Number(cfg?.mistakesOnly?.minWrongItemsToShowToggle), 1, 9999);

        let mistakesCount = 0;
        if (this.storage && typeof this.storage.getActiveMistakesCount === "function") {
          try { mistakesCount = Number(this.storage.getActiveMistakesCount()); } catch (_) { mistakesCount = 0; }
        }

        if (!Number.isFinite(mistakesCount) || mistakesCount < minWrong) return ``;

        const tpl = String(landing.practiceCtaTemplate || "").trim();
        const label = tpl
          ? fillTemplate(tpl, { count: String(mistakesCount), pluralS: mistakesCount > 1 ? "s" : "" })
          : "";

        if (!label) {
          if (this.config?.debug?.enabled) {
            console.warn("[WT_UI] Missing required copy: WT_WORDING.landing.practiceCtaTemplate");
          }
          return ``;
        }

        // Hide Practice CTA if free practice runs are exhausted (fail-closed)
        if (!premium && this.storage && typeof this.storage.getPracticeRunsRemaining === "function") {
          let remaining = 0;
          try { remaining = Number(this.storage.getPracticeRunsRemaining()); } catch (_) { remaining = 0; }
          if (!Number.isFinite(remaining) || remaining <= 0) return ``;
        }

        const action = "start-practice";
        return `
    <button class="wt-btn wt-btn--secondary" data-action="${action}">
      ${escapeHtml(label)}
    </button>
  `;
      })()}

     ${"" /* F4: secondary paywall CTA removed (primary handles exhausted state) */}

      ${((this._runtime && this._runtime.contentLoading === true)
        ? (() => {
          const msg = String(this.wording?.ui?.contentLoadingToast || "").trim();
          return msg ? `<p class="wt-muted wt-m-0">${escapeHtml(msg)}</p>` : ``;
        })()
        : ``)}
    </div>

    ${welcomeBackHtml}

    ${(() => {
      try {
        if (
          window.WT_UI_Leaderboard &&
          typeof window.WT_UI_Leaderboard.renderLandingCard === "function"
        ) {
          return window.WT_UI_Leaderboard.renderLandingCard(this, { escapeHtml });
        }
      } catch (_) { /* silent */ }
      return ``;
    })()}

    ${((!premium && !isPostPaywallVariant && landing.microFun) ? `<p class="wt-sub wt-muted wt-mt-10">${escapeHtml(String(landing.microFun || "").trim())}</p>` : ``)}

    ${(!premium && !isPostPaywallVariant && String(landing.proofLine || "").trim()) ? `<p class="wt-landing-proof">${escapeHtml(String(landing.proofLine).trim())}</p>` : ``}

    ${isPostPaywallVariant ? `` : landingUrgencyHtml}

    ${postBlock}

    ${postCompletionHtml}

    ${(!postCompletionHtml && !isPostPaywallVariant && (() => {
      try {
        const ids = (this.storage && typeof this.storage.getSeenItemIds === "function") ? this.storage.getSeenItemIds() : [];
        return Array.isArray(ids) && ids.length >= 5;
      } catch (_) { return false; }
    })()) ? buildNewsletterCard(this, "landing") : ``}

    ${(!isPostPaywallVariant && microTrust) ? `<p class="wt-sub wt-muted wt-mt-12">${escapeHtml(microTrust)}</p>` : ``}

</div>
`;


  };


  function buildEndModeCopy(ctx) {
    const {
      isRun, isPractice, isBonus,
      cfg, bonusW, practiceW, end,
      scoreFP, totalPresented, seen,
      lastRun, vars, storage, runtime, w, poolSize
    } = ctx;

    let endLineTpl = "";
    let bonusLevel = "";
    let bonusIdentityTpl = "";
    let bonusLensTpl = "";
    let practiceRepeatTierKey = "";
    let practiceStatsLineTpl = "";
    let practiceRepeatNoteTpl = "";
    let runVerdictKey = "";
    let runIdentityTpl = "";
    let runLensTpl = "";
    let runPoolCompleteLine2Tpl = "";
    let bonusDeckTier = "";
    let bonusRecoLine = "";

    if (isBonus) {
      const total = clampInt(totalPresented, 0, 99999);

      if (total > 0) {
        const accuracy = scoreFP / total;
        const tiers = Array.isArray(cfg?.secretBonus?.endTiers) ? cfg.secretBonus.endTiers : [];
        for (const t of tiers) {
          const key = String(t?.key || "").trim();
          const min = Number(t?.minAccuracy);
          if (!key || !Number.isFinite(min)) continue;
          if (accuracy >= min) {
            bonusLevel = key;
            break;
          }
        }
      }

      const deckTiers = Array.isArray(cfg?.secretBonus?.endDeckTiers) ? cfg.secretBonus.endDeckTiers : [];
      const seenCount = (seen != null && Number.isFinite(seen)) ? seen : 0;
      for (const dt of deckTiers) {
        const key = String(dt?.key || "").trim();
        const min = Number(dt?.minSeen);
        if (!key || !Number.isFinite(min)) continue;
        if (seenCount >= min) {
          bonusDeckTier = key;
          break;
        }
      }

      const byTier = bonusW && typeof bonusW === "object" ? bonusW.endByTier : null;
      const lines = (bonusLevel && Array.isArray(byTier?.[bonusLevel])) ? byTier[bonusLevel] : null;
      endLineTpl =
        (lines && lines.length === 2)
          ? `${String(lines[0] || "").trim()} ${String(lines[1] || "").trim()}`.trim()
          : "";

      if (bonusLevel && bonusDeckTier) {
        const recoKey = `${bonusLevel}_${bonusDeckTier}`;
        bonusRecoLine = String(bonusW?.endRecoByTier?.[recoKey] || "").trim();
      }
    } else if (isPractice) {
      let practiceEndLineTpl = String(practiceW.endLine || "").trim();
      const practiceEndStatsTpl = String(practiceW.endStatsLine || "").trim();
      const practiceEndStatsAllFixedTpl = String(practiceW.endStatsLineAllFixed || "").trim();
      const rawMistakeCount = Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds.length : 0;
      const total = clampInt(totalPresented, 0, 99999);
      const mistakeCount = clampInt(rawMistakeCount, 0, total);

      let remainingBacklog = null;
      try {
        if (storage && typeof storage.getActiveMistakesCount === "function") {
          remainingBacklog = clampInt(storage.getActiveMistakesCount(), 0, 99999);
        }
      } catch (_) { remainingBacklog = null; }

      let backlogAtStart = clampInt(runtime?.practiceBacklogAtStart, 0, 99999);
      if (!backlogAtStart && remainingBacklog != null) {
        backlogAtStart = remainingBacklog + mistakeCount;
      }
      const fixedCount = (remainingBacklog == null)
        ? 0
        : clampInt(backlogAtStart - remainingBacklog, 0, backlogAtStart);

      vars.fixed = fixedCount;
      if (remainingBacklog != null) vars.remaining = remainingBacklog;

      if (remainingBacklog === 0) {
        const allFixedLine = String(practiceW.endLineAllFixed || "").trim();
        if (allFixedLine) practiceEndLineTpl = allFixedLine;
      }

      let repeatNote = "";
      try {
        const tiers = Array.isArray(cfg?.routing?.practiceRepeatTiers) ? cfg.routing.practiceRepeatTiers : null;

        if (tiers && remainingBacklog != null && remainingBacklog >= 1 && fixedCount >= 1) {
          for (const t of tiers) {
            const key = String(t?.key || "").trim();
            const rawMin = Number(t?.minRemaining);
            const min = (Number.isFinite(rawMin) && rawMin >= 1) ? Math.floor(rawMin) : null;
            if (!key || min == null) continue;
            if (remainingBacklog < min) continue;
            if (key === "last" && remainingBacklog !== 1) continue;
            if (key === "light" && fixedCount < remainingBacklog) continue;
            practiceRepeatTierKey = key;
            break;
          }
        }

        const tpl = practiceRepeatTierKey
          ? String(practiceW?.endRepeatNoteByTier?.[practiceRepeatTierKey] || "").trim()
          : "";
        if (tpl) repeatNote = tpl;
      } catch (_) {
        repeatNote = "";
        practiceRepeatTierKey = "";
      }

      if (practiceRepeatTierKey) {
        const tierLine = String(practiceW?.endLineByTier?.[practiceRepeatTierKey] || "").trim();
        if (tierLine) practiceEndLineTpl = tierLine;
      }

      endLineTpl = practiceEndLineTpl;
      practiceStatsLineTpl =
        (remainingBacklog === 0 && practiceEndStatsAllFixedTpl)
          ? practiceEndStatsAllFixedTpl
          : ((practiceEndStatsTpl && remainingBacklog != null) ? practiceEndStatsTpl : "");
      practiceRepeatNoteTpl = repeatNote;
    } else {
      if (isRun && !!lastRun.poolCompleteCelebration) {
        endLineTpl = String(end.poolCompleteLine1 || "").trim();
        runPoolCompleteLine2Tpl = String(end.poolCompleteLine2 || "").trim();
      } else {
        endLineTpl = String(end.endLine || "").trim();
      }

      runVerdictKey = getRunVerdictKeyFromScore(cfg, scoreFP);
      runIdentityTpl = String(end?.identityByVerdict?.[runVerdictKey] || "").trim();
      let activeMistakes = clampInt(vars?.backlog, 0, 99999);
      if (!activeMistakes && storage && typeof storage.getActiveMistakesCount === "function") {
        try { activeMistakes = clampInt(storage.getActiveMistakesCount(), 0, 99999); } catch (_) { activeMistakes = 0; }
      }
      const phaseCtx = getRuleKnowledgePhaseContext({
        w,
        storage,
        poolSize,
        seen,
        mistakes: activeMistakes
      });
      runLensTpl = String(phaseCtx.endLens || "").trim();
    }

    return {
      endLineTpl,
      bonusLevel,
      bonusIdentityTpl,
      bonusLensTpl,
      practiceRepeatTierKey,
      practiceStatsLineTpl,
      practiceRepeatNoteTpl,
      runVerdictKey,
      runIdentityTpl,
      runLensTpl,
      runPoolCompleteLine2Tpl,
      bonusDeckTier,
      bonusRecoLine
    };
  }

  function buildEndMistakesRecap(ctx) {
    const { isRun, isPractice, isBonus, lastRun, maxChances, bonusW, practiceW, end, runtime, ui, cfg } = ctx;
    if (!isRun && !isPractice && !isBonus) return "";

    const rawIds = Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds : [];
    const ids = isRun ? rawIds.slice(0, maxChances) : rawIds.slice();
    const recapW = isBonus ? (bonusW || {}) : (isPractice ? (practiceW || {}) : (end || {}));

    const noneMsg = String(recapW.mistakesNone || end.mistakesNone || "").trim();
    const toggleTpl = String(recapW.mistakesToggle || end.mistakesToggle || "").trim();
    const title = String(recapW.mistakesTitle || end.mistakesTitle || "").trim();

    if (!ids.length) {
      return noneMsg ? `<p class="wt-muted">${escapeHtml(noneMsg)}</p>` : "";
    }

    const labelRaw = toggleTpl ? fillTemplate(toggleTpl, { count: String(ids.length) }) : title;
    const label = String(labelRaw || "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
    if (!label) return "";

    const byId = (runtime && runtime.contentById && typeof runtime.contentById === "object")
      ? runtime.contentById
      : {};

    const items = [];
    for (const rawId of ids) {
      const id = Number(rawId);
      if (!Number.isFinite(id)) continue;

      const it = byId[String(id)] || null;
      const t = extractTermsFromItem(it);
      const en = String(t.termEn || "").trim();
      if (!en) continue;

      const answerLabel = (t.correctAnswer === true)
        ? String(ui.trueLabel || "").trim()
        : (t.correctAnswer === false)
          ? String(ui.falseLabel || "").trim()
          : "";

      const expl = String(t.explanationShort || "").trim();
      const pairHtml = answerLabel
        ? `<span class="wt-mistake-pair">${escapeHtml(en)} <strong>(${escapeHtml(answerLabel)})</strong></span>`
        : `<span class="wt-mistake-pair">${escapeHtml(en)}</span>`;
      const explHtml = expl ? `<span class="wt-mistake-expl">${formatExplanationForDisplay(expl, cfg, en)}</span>` : "";
      items.push(`<div class="wt-mistake-item">${pairHtml}${explHtml}</div>`);
    }

    // The end screen is the natural review moment: keep the missed questions
    // and their explanations visible instead of making users discover them.
    const openAttr = " open";
    return `
  <details class="wt-accordion"${openAttr}>
    <summary class="wt-accordion-toggle">${escapeHtml(label)}</summary>
    <div class="wt-accordion-content">${items.join("")}</div>
  </details>
`;
  }

  function buildEndMicroLines(ctx) {
    const {
      isRun, premium, end, runtime, pbLine, poolCompleteCelebration,
      runIdentityTpl, vars, pbPremiumHint, freeRunMessage, lastRun
    } = ctx;

    const microLines = [];

    if (isRun) {
      const strongestTagTpl = String(end?.strongestTagLine || "").trim();
      const weakestTagTpl = String(end?.weakestTagLine || "").trim();
      const copyByTag = (end && typeof end.endTagHighlights === "object") ? end.endTagHighlights : null;
      const runMistakeIds = Array.isArray(lastRun?.mistakeIds) ? lastRun.mistakeIds : [];
      const runItemIds = Array.isArray(lastRun?.runItemIds) ? lastRun.runItemIds : [];
      const correctAnswers = clampInt(runItemIds.length - runMistakeIds.length, 0, 99999);
      const allowCategoryInsights = correctAnswers >= 5;
      const byId = (runtime && runtime.contentById && typeof runtime.contentById === "object")
        ? runtime.contentById
        : {};
      const ignored = new Set(["Easy", "Medium", "Hard", "Singles", "Doubles", "Tournament", "Both", "Singles only", "Doubles only"]);

      if (allowCategoryInsights && runItemIds.length > 0 && (strongestTagTpl || weakestTagTpl)) {
        const servedCounts = Object.create(null);
        const mistakeCounts = Object.create(null);

        for (const rawId of runItemIds) {
          const item = byId[String(rawId)] || byId[rawId] || null;
          const tags = extractTagsFromItem(item).filter((t) => !ignored.has(t));
          for (const tag of tags) {
            servedCounts[tag] = clampInt(Number(servedCounts[tag] || 0) + 1, 0, 9999);
          }
        }

        for (const rawId of runMistakeIds) {
          const item = byId[String(rawId)] || byId[rawId] || null;
          const tags = extractTagsFromItem(item).filter((t) => !ignored.has(t));
          for (const tag of tags) {
            mistakeCounts[tag] = clampInt(Number(mistakeCounts[tag] || 0) + 1, 0, 9999);
          }
        }

        let strongestTag = "";
        let strongestCount = 0;
        let strongestTie = false;
        let weakestTag = "";
        let weakestCount = 0;
        let weakestTie = false;

        for (const tag in servedCounts) {
          const served = clampInt(Number(servedCounts[tag] || 0), 0, 9999);
          const missed = clampInt(Number(mistakeCounts[tag] || 0), 0, 9999);
          const correct = clampInt(served - missed, 0, 9999);

          if (correct > strongestCount) {
            strongestTag = tag;
            strongestCount = correct;
            strongestTie = false;
          } else if (correct > 0 && correct === strongestCount) {
            strongestTie = true;
          }

          if (missed > weakestCount) {
            weakestTag = tag;
            weakestCount = missed;
            weakestTie = false;
          } else if (missed > 0 && missed === weakestCount) {
            weakestTie = true;
          }
        }

        if (!strongestTie && strongestCount > 0 && strongestTag && strongestTagTpl) {
          microLines.push(`<p class="wt-meta wt-truncate">${escapeHtml(fillTemplate(strongestTagTpl, { tag: strongestTag }))}</p>`);
        }

        let weakestLineShown = false;
        if (!weakestTie && weakestCount > 0 && weakestTag && weakestTagTpl) {
          microLines.push(`<p class="wt-meta wt-truncate">${escapeHtml(fillTemplate(weakestTagTpl, { tag: weakestTag }))}</p>`);
          weakestLineShown = true;
        }

        if (!weakestLineShown && allowCategoryInsights && copyByTag && runMistakeIds.length > 0) {
          const counts = Object.create(null);

          for (const rawId of runMistakeIds) {
            const item = byId[String(rawId)] || byId[rawId] || null;
            const tags = extractTagsFromItem(item).filter((t) => !ignored.has(t));
            for (const tag of tags) {
              counts[tag] = clampInt(Number(counts[tag] || 0) + 1, 0, 9999);
            }
          }

          let bestTag = "";
          let bestCount = 0;
          let tie = false;
          for (const tag in counts) {
            const n = clampInt(Number(counts[tag] || 0), 0, 9999);
            if (n > bestCount) {
              bestTag = tag;
              bestCount = n;
              tie = false;
            } else if (n > 0 && n === bestCount) {
              tie = true;
            }
          }

          if (!tie && bestCount >= 1) {
            const line = String(copyByTag[bestTag] || "").trim();
            if (line) microLines.push(`<p class="wt-meta wt-truncate">${escapeHtml(line)}</p>`);
          }
        }
      }
    }

    if (pbLine) microLines.push(`<p class="wt-meta wt-truncate">${escapeHtml(pbLine)}</p>`);
    if (pbPremiumHint) microLines.push(`<p class="wt-meta wt-truncate">${escapeHtml(pbPremiumHint)}</p>`);

    return microLines.length
      ? `
    <div class="wt-end-table">
      ${microLines.map((line) => `<div class="wt-end-table__row">${line}</div>`).join("")}
    </div>
  `
      : "";
  }

  // Compact newsletter card (END and LANDING). Empty unless the Kit form is configured
  // and this device has not subscribed yet.
  function buildNewsletterCard(ui, variant) {
    const NL = window.WT_Newsletter;
    const n = (ui && ui.wording && ui.wording.newsletter) || {};
    if (!NL || !ui || !NL.shouldOffer(ui.config)) return "";
    // LANDING: one discreet link only (the home screen keeps a single main action).
    if (variant === "landing") {
      const link = String(n.link || "").trim();
      if (!link) return "";
      return `<p class="wt-paywall-linkline wt-landing-newsletter-link"><button type="button" class="wt-text-action" data-action="open-newsletter">${escapeHtml(link)}</button></p>`;
    }
    const title = String(n.title || "").trim();
    const line = String(n.endLine || "").trim();
    const cta = String(n.cardCta || "").trim();
    if (!cta) return "";
    return `
      <div class="wt-box wt-box--tinted wt-newsletter-card">
        ${title ? `<strong class="wt-meta">${escapeHtml(title)}</strong>` : ``}
        ${line ? `<p class="wt-muted">${escapeHtml(line)}</p>` : ``}
        <div class="wt-actions wt-actions--compact">
          <button type="button" class="wt-btn wt-btn--secondary" data-action="open-newsletter">${escapeHtml(cta)}</button>
        </div>
      </div>
    `;
  }

  function buildEndShareBlock(ctx) {
    const { shareEnabled, w, shareTitle, getShareText } = ctx;
    if (!shareEnabled) return "";

    const share = w.share || {};
    const title = String(shareTitle || "").trim();
    const ctaLabel = String(share.ctaLabel || "").trim();
    const emailLabel = String(share.emailLabel || "").trim();
    const emailSubject = String(share.emailSubject || "").trim();
    const shareAria = String(w.system?.shareAria || "").trim();
    const text = String(getShareText ? getShareText() : "").trim();

    const canCopy = !!(ctaLabel && text);
    const canEmail = !!(emailLabel && emailSubject && text);
    const nativeLabel = String(share.nativeLabel || "").trim();
    const canNative = !!(nativeLabel && text && typeof navigator !== "undefined" && typeof navigator.share === "function");

    if (!title && !text) return "";
    if (!canCopy && !canNative && !canEmail && !text) return "";

    return `
      <details class="wt-accordion">
        <summary class="wt-accordion-toggle" aria-label="${escapeHtml(shareAria)}">
          ${escapeHtml(title)}
        </summary>

        <div class="wt-accordion-content">
          ${text ? `<p class="wt-muted wt-text-wrap-anywhere">${escapeHtml(text)}</p>` : ``}

          ${(canCopy || canNative || canEmail) ? `
            <div class="wt-actions">
              ${canNative ? `
                <button type="button" class="wt-btn wt-btn--primary" data-action="share-native">
                  ${escapeHtml(nativeLabel)}
                </button>
              ` : ``}

              ${canCopy ? `
                <button type="button" class="wt-btn wt-btn--secondary" data-action="copy-share">
                  ${escapeHtml(ctaLabel)}
                </button>
              ` : ``}

              ${canEmail ? `
                <button type="button" class="wt-btn wt-btn--secondary" data-action="send-share-email">
                  ${escapeHtml(emailLabel)}
                </button>
              ` : ``}
            </div>
          ` : ``}
        </div>
      </details>
    `;
  }

  function buildEndActionsHtml(ctx) {
    const {
      storage, w, vars, premium, end, postW, isRun, isPractice, isBonus,
      runShouldPromotePractice, practiceCta, runsExhausted, upgradeCta, runPlayAgain,
      runShouldPromoteBonus, runBonusPrimaryLabel, canPractice, practiceAgain, bonusW,
      bonusDeckTier, bonusAgain, poolCompleteCelebration, seen, poolSize, runLensBonusPrimaryTpl,
      runLensTpl
    } = ctx;

    const exhausted =
      !!(storage && typeof storage.isPoolExhausted === "function" && storage.isPoolExhausted() === true);
    const mastered =
      !!(storage && typeof storage.isMastered === "function" && storage.isMastered() === true);
    const hasActiveMistakes = (clampInt(vars.backlog, 0, 99999) > 0);

    const masteredTitle = String(postW.masteredTitle || "").trim();
    const masteredL1 = String(postW.masteredLine1 || "").trim();
    const masteredL2 = String(postW.masteredLine2 || "").trim();
    const masteredHtml =
      (mastered && (masteredTitle || masteredL1 || masteredL2))
        ? `
        <div class="wt-mt-6">
          ${masteredTitle ? `<p class="wt-meta"><strong>${escapeHtml(masteredTitle)}</strong></p>` : ``}
          ${masteredL1 ? `<p class="wt-muted">${escapeHtml(masteredL1)}</p>` : ``}
          ${masteredL2 ? `<p class="wt-muted">${escapeHtml(masteredL2)}</p>` : ``}
        </div>
      `
        : ``;

    let primaryAction = "";
    let primaryLabel = "";
    let secondaryAction = "";
    let secondaryLabel = "";

    if (mastered) {
      primaryAction = "start-secret-bonus";
      primaryLabel = String(postW.masteredCtaBonus || "").trim();
      secondaryAction = "start-run";
      secondaryLabel = String(postW.masteredCtaReplay || "").trim();
    } else if (exhausted && hasActiveMistakes) {
      primaryAction = "start-practice";
      const tpl = premium ? String(end.practiceCtaCountPremium || "").trim() : String(end.practiceCta || "").trim();
      primaryLabel = tpl ? fillTemplate(tpl, { backlog: String(vars.backlog) }) : "";
      secondaryAction = "start-run";
      secondaryLabel = String(end.playAgain || "").trim();
    } else if (isRun) {
      if (runShouldPromotePractice) {
        primaryAction = "start-practice";
        primaryLabel = String(practiceCta || "").trim();
        secondaryAction = runsExhausted ? "open-paywall" : "start-run";
        secondaryLabel = runsExhausted ? String(upgradeCta || "").trim() : String(runPlayAgain || "").trim();
      } else if (runShouldPromoteBonus) {
        primaryAction = "start-secret-bonus";
        primaryLabel = runBonusPrimaryLabel;
        secondaryAction = runsExhausted ? "open-paywall" : "start-run";
        secondaryLabel = runsExhausted ? String(upgradeCta || "").trim() : String(runPlayAgain || "").trim();
      } else {
        primaryAction = runsExhausted ? "open-paywall" : "start-run";
        primaryLabel = runsExhausted ? String(upgradeCta || "").trim() : String(runPlayAgain || "").trim();
        if (canPractice) {
          secondaryAction = "start-practice";
          secondaryLabel = String(practiceCta || "").trim();
        }
      }
    } else if (isPractice) {
      const remaining = Number(vars.remaining);
      const isZero = (Number.isFinite(remaining) && remaining <= 0);
      if (isZero) {
        primaryAction = "start-run";
        primaryLabel = String(end.playAgain || "").trim();
      } else {
        primaryAction = "start-practice";
        primaryLabel = String(practiceAgain || "").trim();
        secondaryAction = "start-run";
        secondaryLabel = String(end.playAgain || "").trim();
      }
    } else if (isBonus) {
      const expandDeckLabel = String(bonusW?.ctaExpandDeck || "").trim();
      const shouldExpandDeck = (bonusDeckTier === "small") && !!expandDeckLabel;
      if (shouldExpandDeck) {
        primaryAction = "start-run";
        primaryLabel = expandDeckLabel;
        secondaryAction = "start-secret-bonus";
        secondaryLabel = String(bonusAgain || "").trim();
      } else {
        primaryAction = "start-secret-bonus";
        primaryLabel = String(bonusAgain || "").trim();
        secondaryAction = "start-run";
        secondaryLabel = String(end.playAgain || "").trim();
      }
    }

    if (!primaryLabel || !primaryAction) return masteredHtml || ``;

    const secondaryBtn =
      (secondaryLabel && secondaryAction)
        ? `
        <button class="wt-btn wt-btn--secondary" data-action="${escapeHtml(secondaryAction)}">
          ${escapeHtml(secondaryLabel)}
        </button>
      `
        : ``;

    const runLensHtml =
      (isRun && !poolCompleteCelebration && clampInt(seen, 0, poolSize) < poolSize)
        ? (() => {
          const lensText = runShouldPromoteBonus && runLensBonusPrimaryTpl
            ? runLensBonusPrimaryTpl
            : (runLensTpl ? fillTemplate(runLensTpl, vars) : "");
          return lensText ? `<p class="wt-muted wt-end-lens">${escapeHtml(lensText)}</p>` : ``;
        })()
        : ``;

    return `
  ${masteredHtml}
  ${runLensHtml}
  <button class="wt-btn wt-btn--primary" data-action="${escapeHtml(primaryAction)}">
    ${escapeHtml(primaryLabel)}
  </button>
  ${secondaryBtn}
`;
  }

  function getRuleKnowledgePhaseContext(input) {
    const w = input && input.w ? input.w : {};
    const storage = input && input.storage ? input.storage : null;
    const landing = w.landing || {};
    const poolSize = clampInt(input?.poolSize, 0, 99999);
    let seen = clampInt(input?.seen, 0, 99999);
    let mistakes = clampInt(input?.mistakes, 0, 99999);

    if (!seen && storage && typeof storage.getUniqueSeenCount === "function") {
      try { seen = clampInt(storage.getUniqueSeenCount(), 0, 99999); } catch (_) { seen = 0; }
    }
    if (input?.mistakes == null && storage && typeof storage.getActiveMistakesCount === "function") {
      try { mistakes = clampInt(storage.getActiveMistakesCount(), 0, 99999); } catch (_) { mistakes = 0; }
    }

    const isComplete = poolSize > 0 && seen >= poolSize;
    const mastered = clampInt(poolSize - mistakes, 0, poolSize);
    const key = !isComplete ? "discovery" : (mistakes > 0 ? "correction" : "consolidation");
    const phaseW = (w.phaseJourney && typeof w.phaseJourney === "object") ? (w.phaseJourney[key] || {}) : {};
    const fallbackBadge =
      key === "discovery"
        ? String(landing.statsPhaseBadgeDiscovery || "").trim()
        : key === "correction"
          ? String(landing.statsPhaseBadgeCorrection || "").trim()
          : String(landing.statsPhaseBadgeConsolidation || "").trim();

    return {
      key,
      seen,
      mistakes,
      mastered,
      isComplete,
      badge: String(phaseW.badge || fallbackBadge || "").trim(),
      landingSummaryTemplate: String(phaseW.landingSummaryTemplate || "").trim(),
      landingDetail: String(phaseW.landingDetail || "").trim(),
      landingDetailTemplate: String(phaseW.landingDetailTemplate || "").trim(),
      endLens: String(phaseW.endLens || "").trim(),
      micropics: (phaseW.micropics && typeof phaseW.micropics === "object") ? phaseW.micropics : {}
    };
  }

  function getLevelPreviewState(cfg) {
    const previewCfg = (cfg?.levels?.preview && typeof cfg.levels.preview === "object") ? cfg.levels.preview : null;
    if (!previewCfg || previewCfg.enabled !== true) return { currentLevel: null, unlockedLevel: 0, justUnlocked: false };

    const paramName = String(previewCfg.queryParam || "").trim();
    if (!paramName || typeof window === "undefined" || !window.location) {
      return { currentLevel: null, unlockedLevel: 0, justUnlocked: false };
    }

    let raw = "";
    try {
      raw = String(new URLSearchParams(window.location.search).get(paramName) || "").trim().toLowerCase();
    } catch (_) {
      raw = "";
    }
    if (!raw) return { currentLevel: null, unlockedLevel: 0, justUnlocked: false };
    if (raw === "none") return { currentLevel: 0, unlockedLevel: 0, justUnlocked: false };

    const unlockMatch = raw.match(/^unlock([1-4])$/);
    if (unlockMatch) {
      const lvl = clampInt(unlockMatch[1], 0, 4);
      return { currentLevel: lvl, unlockedLevel: lvl, justUnlocked: true };
    }

    const levelMatch = raw.match(/^level([1-4])$/);
    if (levelMatch) {
      const lvl = clampInt(levelMatch[1], 0, 4);
      return { currentLevel: lvl, unlockedLevel: 0, justUnlocked: false };
    }

    return { currentLevel: null, unlockedLevel: 0, justUnlocked: false };
  }

  function getCoffeeLevelModel(storage, cfg, w) {
    const levelsW = (w && w.levels && typeof w.levels === "object") ? w.levels : {};
    const baseState = (storage && typeof storage.getLevelState === "function")
      ? storage.getLevelState()
      : { currentLevel: 0, unlockedAtByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 } };
    const preview = getLevelPreviewState(cfg);
    const effectiveLevel = (preview.currentLevel == null) ? clampInt(baseState.currentLevel, 0, 4) : clampInt(preview.currentLevel, 0, 4);

    const level3MinSeen = clampInt(cfg?.levels?.level3MinSeen, 0, 99999);
    const level4MinSeen = clampInt(cfg?.levels?.level4MinSeen, 0, 99999);
    const level3MinAccuracy = Number(cfg?.levels?.level3MinAccuracy || 0);
    const level4MinAccuracy = Number(cfg?.levels?.level4MinAccuracy || 0);

    const defs = [1, 2, 3, 4].map((level) => {
      const raw = (levelsW.byLevel && typeof levelsW.byLevel === "object") ? (levelsW.byLevel[level] || {}) : {};
      return {
        level,
        label: String(raw.label || "").trim(),
        unlock: String(raw.unlock || "").trim(),
        next: String(raw.next || "").trim(),
        unlocked: effectiveLevel >= level,
        current: effectiveLevel === level
      };
    });

    const current = defs.find((item) => item.level === effectiveLevel) || null;
    const next = defs.find((item) => item.level === (effectiveLevel + 1)) || null;

    const nextRequirementByLevel = {
      1: "Finish your first full pass.",
      2: "Clear all active mistakes.",
      3: `Build a Rapid Fire pool of ${level3MinSeen}+ questions and post a ${Math.round(level3MinAccuracy * 100)}%+ run.`,
      4: `Build a Rapid Fire pool of ${level4MinSeen}+ questions and post an ${Math.round(level4MinAccuracy * 100)}%+ run.`
    };

    return {
      state: {
        currentLevel: effectiveLevel,
        unlockedAtByLevel: baseState.unlockedAtByLevel || {}
      },
      defs,
      current,
      next,
      levelsW,
      nextRequirementByLevel,
      preview
    };
  }


  UI.prototype._renderEnd = function () {
    const w = this.wording || {};
    const ui = w.ui || {};
    const end = w.end || {};
    const practiceW = w.practice || {};
    const bonusW = w.secretBonus || {};
    const cfg = this.config || {};
    const premium = (this.storage && typeof this.storage.isPremium === "function") ? (this.storage.isPremium() === true) : false;

    const lastRun = this._runtime?.lastRun || {};
    const mode = String(lastRun.mode || this._runtime?.runMode || "").trim();
    if (!mode) throw new Error("END render mode missing");
    try {
      if (cfg.debug?.enabled) {
        const app = el("app");
        console.warn("[WT_UI][END_DEBUG] renderEnd:start", {
          mode,
          state: this.state,
          hasLastRun: !!this._runtime?.lastRun,
          scoreFP: lastRun.scoreFP,
          mistakeIds: Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds.length : null,
          runItemIds: Array.isArray(lastRun.runItemIds) ? lastRun.runItemIds.length : null,
          appClassName: app ? app.className : "",
          appInlineOpacity: (app && app.style) ? (app.style.opacity || "") : ""
        });
      }
    } catch (_) { /* silent */ }
    const isRun = (mode === MODES.RUN);
    const isPractice = (mode === MODES.PRACTICE);
    const isBonus = (mode === MODES.BONUS);

    const scoreFP = clampInt(lastRun.scoreFP, 0, 99999);
    const maxChances = clampInt(lastRun.maxChances || cfg?.game?.maxChances, 0, 99);
    const chancesLeft = (lastRun.chancesLeft == null) ? null : clampInt(lastRun.chancesLeft, 0, 99);
    const newBest = (isRun || isBonus) && !!lastRun.newBest;

    const totalPresented = Array.isArray(this._runtime?.runItemIds) ? this._runtime.runItemIds.length : 0;

    const poolSize = clampInt(cfg?.game?.poolSize, 0, 99999);

    let seen = null;
    if (this.storage && typeof this.storage.getSeenItemIds === "function") {
      try {
        const ids = this.storage.getSeenItemIds();
        if (Array.isArray(ids)) seen = clampInt(ids.length, 0, 99999);
      } catch (_) { /* silent */ }
    }

    const vars = {
      score: scoreFP,
      // Correct answers (not points: with double points the score can exceed the number of cards)
      correct: Array.isArray(lastRun.runItemIds)
        ? lastRun.runItemIds.filter((id) => !(Array.isArray(lastRun.mistakeIds) && lastRun.mistakeIds.indexOf(id) !== -1)).length
        : scoreFP,
      total: clampInt(totalPresented, 0, 99999),
      best: clampInt(lastRun.bestScoreFP, 0, 99999),

      // UI choice: do not show FP unit on END (keep templates, remove unit)
      fpLong: "",
      fpShort: "",

      maxChances,
      poolSize,
      seen: (seen == null) ? "" : seen
    };

    const scoreLineTpl =
      isBonus ? String(bonusW.scoreLine || end.scoreLine || "").trim()
        : isPractice ? String(practiceW.scoreLine || end.scoreLine || "").trim()
          : (isRun && !!lastRun.poolCompleteCelebration) ? String(end.poolCompleteScoreLine || "").trim()
            : String(end.scoreLine || "").trim();

    const newBestTpl = isBonus
      ? String(bonusW.newBest || end.newBest || "").trim()
      : String(end.newBest || "").trim();

    const bonusDeckSizeLine = (() => {
      if (!isBonus) return "";
      if (seen == null || seen <= 0) return "";

      if (seen === 1) {
        return String(bonusW.endDeckSizeLineOne || "").trim();
      }

      const tpl = String(bonusW.endDeckSizeLine || "").trim();
      if (!tpl) return "";

      return fillTemplate(tpl, { count: String(seen) });
    })();

    const bonusPoolProgressLine = (() => {
      if (!isBonus) return "";

      const tpl = String(bonusW.endPoolProgressTemplate || "").trim();
      if (!tpl) return "";

      const shown = clampInt(totalPresented, 0, 99999);
      if (shown <= 0) return "";

      const cleared = clampInt(scoreFP, 0, shown);

      return fillTemplate(tpl, {
        cleared: String(cleared),
        shown: String(shown)
      });
    })();
    const bonusStatsLine = (() => {
      if (!isBonus) return "";

      const shown = clampInt(totalPresented, 0, 99999);
      if (shown <= 0) return "";

      const cleared = clampInt(scoreFP, 0, shown);
      const count = clampInt(seen, 0, 99999);
      const oneTpl = String(bonusW.endStatsLineOne || "").trim();
      const manyTpl = String(bonusW.endStatsLine || "").trim();
      const tpl = (count === 1 && oneTpl) ? oneTpl : manyTpl;
      if (!tpl) return "";

      return fillTemplate(tpl, {
        cleared: String(cleared),
        shown: String(shown),
        count: String(count)
      });
    })();

    const modeCopy = buildEndModeCopy({
      isRun, isPractice, isBonus,
      cfg, bonusW, practiceW, end,
      scoreFP, totalPresented, seen,
      lastRun, vars, storage: this.storage, runtime: this._runtime, w, poolSize
    });
    const {
      endLineTpl,
      bonusLevel,
      bonusIdentityTpl,
      bonusLensTpl,
      practiceRepeatTierKey,
      practiceStatsLineTpl,
      practiceRepeatNoteTpl,
      runVerdictKey,
      runIdentityTpl,
      runLensTpl,
      runPoolCompleteLine2Tpl,
      bonusDeckTier,
      bonusRecoLine
    } = modeCopy;

    // Backlog (active mistakes): source of truth = StorageManager.getActiveMistakesCount()
    let backlog = 0;
    try {
      if (this.storage && typeof this.storage.getActiveMistakesCount === "function") {
        backlog = Number(this.storage.getActiveMistakesCount() || 0);
      }
    } catch (_) { backlog = 0; }

    vars.backlog = clampInt(backlog, 0, 99999);

    let canPractice = isRun && !!(cfg.mistakesOnly && cfg.mistakesOnly.enabled);
    if (canPractice) {
      const minWrong = clampInt(Number(cfg?.mistakesOnly?.minWrongItemsToShowToggle), 1, 9999);
      const hasEnoughMistakes = clampInt(vars.backlog, 0, 99999) >= minWrong;

      let practiceRunsAvailable = true;
      if (!premium && this.storage && typeof this.storage.getPracticeRunsRemaining === "function") {
        try {
          practiceRunsAvailable = Number(this.storage.getPracticeRunsRemaining()) > 0;
        } catch (_) {
          practiceRunsAvailable = false;
        }
      }

      canPractice = hasEnoughMistakes && practiceRunsAvailable;
    }

    const runPracticePrimaryMinRaw = Number(cfg?.routing?.practicePrimaryMinWrong);
    const runPracticePrimaryMin =
      (Number.isFinite(runPracticePrimaryMinRaw) && runPracticePrimaryMinRaw >= 1)
        ? Math.floor(runPracticePrimaryMinRaw)
        : null;
    const runShouldPromotePractice =
      isRun &&
      runPracticePrimaryMin != null &&
      canPractice &&
      vars.backlog >= runPracticePrimaryMin;
    const runBonusEnabled = (cfg?.secretBonus?.enabled === true);
    const runEliteOrMore = (runVerdictKey === "elite" || runVerdictKey === "legendary");
    const runBonusPrimaryLabel = String(end.bonusCtaPrimary || "").trim();
    const runBonusBacklogOk = (runPracticePrimaryMin != null) ? (vars.backlog < runPracticePrimaryMin) : true;
    const runShouldPromoteBonus =
      isRun &&
      !runShouldPromotePractice &&
      !!runBonusEnabled &&
      runEliteOrMore &&
      runBonusBacklogOk &&
      !!runBonusPrimaryLabel;
    const runLensBonusPrimaryTpl = String(end.lensBonusPrimary || "").trim();

    // Pool remaining (RUN context only)
    if (isRun && !Number.isFinite(Number(vars.remaining))) {
      vars.remaining = clampInt(poolSize - totalPresented, 0, poolSize);
    }
    const scoreLine = scoreLineTpl ? fillTemplate(scoreLineTpl, vars) : "";
    const scoreHeading = String(ui.scoreLabel || "").trim();
    const newBestLine = newBestTpl ? fillTemplate(newBestTpl, vars) : "";
    const endLine = endLineTpl ? fillTemplate(endLineTpl, vars) : "";
    const practiceCelebrateLine = String(practiceW.celebrationAllCleared || practiceW.endLineAllFixed || "").trim();
    const bonusCelebrateLine = String(bonusW.celebrationPerfect || "").trim();
    const runStatsLine = (() => {
      if (!isRun || !!lastRun.poolCompleteCelebration) return "";

      const tpl = String(end.endStatsLine || "").trim();
      if (!tpl) return "";

      return fillTemplate(tpl, vars);
    })();

    // bonusDecisionLine replaced by bonusRecoLine (computed in bonus tier block above)
    const bonusDecisionLine = isBonus ? bonusRecoLine : "";

    // END "Record moment" display (visual only): keep score line, but show burst/spark briefly.
    const recordUntil = Number(this._runtime?.endRecordMomentUntil || 0);
    const practiceAllCleared = isPractice && clampInt(vars.remaining, 0, 99999) === 0;
    const bonusPerfect = isBonus && bonusLevel === "perfect";
    const celebrationLabel =
      newBest ? newBestLine
        : practiceAllCleared ? practiceCelebrateLine
          : bonusPerfect ? bonusCelebrateLine
            : "";
    const recordActive = (!!celebrationLabel) ? (Date.now() < recordUntil) : false;
    const levelModel = getCoffeeLevelModel(this.storage, cfg, w);
    const levelProgress = (lastRun && typeof lastRun.levelProgress === "object") ? lastRun.levelProgress : null;
    const levelPreview = levelModel.preview || { unlockedLevel: 0, justUnlocked: false };
    const unlockedLevel = levelPreview.justUnlocked
      ? clampInt(levelPreview.unlockedLevel, 0, 4)
      : clampInt(levelProgress?.unlockedLevel, 0, 4);
    const unlockDef = levelModel.defs.find((item) => item.level === unlockedLevel) || null;
    const levelUnlockHtml = ((levelPreview.justUnlocked || levelProgress?.justUnlocked) && unlockDef)
      ? `
        <div class="wt-level-unlock">
          <p class="wt-level-unlock__kicker">${escapeHtml(String(levelModel.levelsW?.unlockKicker || "").trim())}</p>
          <div class="wt-level-unlock__card">
            <button type="button" class="wt-level-chip" data-action="open-level-progress" aria-label="${escapeHtml(String(levelModel.levelsW?.openDetailsAria || "").trim())}">
              <span class="wt-level-chip__dot" aria-hidden="true"></span>
              <span>${escapeHtml(unlockDef.label)}</span>
            </button>
            <p class="wt-level-unlock__line">${escapeHtml(fillTemplate(String(levelModel.levelsW?.reachedTemplate || "").trim(), { label: unlockDef.label }))}</p>
          </div>
        </div>
      `
      : "";

    // Always show the score (requested), never replace it.
    const displayScoreLine = scoreLine;
    const displayScoreHeading = (scoreHeading && scoreFP >= 0) ? scoreHeading : "";
    const displayScoreValue = (scoreHeading && scoreFP >= 0) ? String(scoreFP) : "";

    // Result tier, one pip per answer, and the score-card button (RUN only).
    const tierW = (w.end && w.end.tier) || {};
    const endRunIds = Array.isArray(lastRun.runItemIds) ? lastRun.runItemIds : [];
    const endMistakeIds = Array.isArray(lastRun.mistakeIds) ? lastRun.mistakeIds : [];
    const endOutcomes = endRunIds.map((id) => endMistakeIds.indexOf(id) === -1);
    const endCorrect = endOutcomes.filter(Boolean).length;
    // Rapid Fire / practice get confetti + the win sound only: their text celebration already exists.
    const bonusEndTier = (isBonus && window.WT_EndFx && window.WT_EndFx.bonusTier)
      ? window.WT_EndFx.bonusTier(scoreFP, lastRun.newBest === true)
      : "";
    const practiceEndTier = (isPractice && window.WT_EndFx && window.WT_EndFx.practiceTier)
      ? window.WT_EndFx.practiceTier(isPractice && clampInt(vars.remaining, 0, 99999) === 0)
      : "";
    const endTier = (isRun && endOutcomes.length > 0 && window.WT_EndFx)
      ? window.WT_EndFx.tier(endCorrect, endOutcomes.length, scoreFP)
      : (bonusEndTier || practiceEndTier);
    const tierLabel = (isRun && endTier) ? String(tierW[endTier] || "").trim() : "";
    const confettiHtml = (endTier === "perfect" || endTier === "good" || endTier === "record")
      ? `<div class="wt-end-confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div>`
      : "";
    const pipsLabel = fillTemplate(String(tierW.pipsAria || "").trim(), { correct: endCorrect, total: endOutcomes.length });
    const pipsHtml = (isRun && endOutcomes.length > 0 && endOutcomes.length <= 15)
      ? `<div class="wt-end-pips" role="img" aria-label="${escapeHtml(pipsLabel)}">${endOutcomes.map((ok, i) => `<span class="wt-end-pip ${ok ? "wt-end-pip--ok" : "wt-end-pip--ko"}" style="--i:${i}" aria-hidden="true">${ok ? "\u2713" : "\u2715"}</span>`).join("")}</div>`
      : "";
    const scoreCardLabel = String(w.share?.scoreCardLabel || "").trim();
    const scoreCardHtml = (isRun && endCorrect >= 3 && scoreCardLabel && window.WT_ScoreCard)
      ? `<div class="wt-end-sharerow"><button type="button" class="wt-btn wt-btn--secondary" data-action="share-score-card">${escapeHtml(scoreCardLabel)}</button></div>`
      : "";

    const pbLineTpl = String(end.personalBestLine || "").trim();
    const nearBestTpl = String(end.nearBestLine || "").trim();
    const pbPremiumHintTpl = String(end.personalBestPremiumHint || "").trim();

    // Personal best is RUN-only.
    // - Premium: show actual best score line OR (if not a new best) the near-best delta line (replacement, not addition).
    // - Free: show a clear teaser line.
    let pbLine = "";
    if (isRun && premium) {
      const best = clampInt(lastRun.bestScoreFP, 0, 99999);
      const delta = clampInt(best - scoreFP, 0, 99999);

      // Always prefer the delta line when the player finished below their best.
      // The emotional message is stronger than the static "best score" reminder.
      if (!newBest && nearBestTpl && delta > 0) {
        pbLine = fillTemplate(nearBestTpl, { delta: String(delta), fpLong: String(vars.fpLong || "").trim() });
      } else if (!newBest && pbLineTpl) {
        pbLine = fillTemplate(pbLineTpl, vars);
      }
    }

    const pbPremiumHint = (isRun && !premium && pbPremiumHintTpl) ? String(pbPremiumHintTpl).trim() : "";



    // Free runs hint: meaningful only on RUN end
    let freeRunMessage = "";

    const msgTpl = isRun ? String(w.end?.freeRunLeft || "").trim() : "";

    const remainingRaw = (this.storage && typeof this.storage.getRunsBalance === "function")
      ? this.storage.getRunsBalance()
      : null;

    const remaining = Number(remainingRaw);

    if (isRun && msgTpl && Number.isFinite(remaining) && remaining > 0) {
      freeRunMessage = fillTemplate(msgTpl, {
        remaining: String(clampInt(remaining, 0, 999)),
        pluralS: remaining > 1 ? "s" : ""
      });
    }


    const mistakesRecapHtml = buildEndMistakesRecap({
      isRun, isPractice, isBonus, lastRun, maxChances, bonusW, practiceW, end,
      runtime: this._runtime, ui, cfg, vars
    });

    const shareEnabled = !!(cfg.share && cfg.share.enabled);

    const runsExhausted = (isRun && !premium && Number.isFinite(remaining) && remaining <= 0);

    const homeLabel = String(w.system?.home || "").trim();
    const homeBtnHtml = homeLabel
      ? `
       <button
        type="button"
        class="wt-btn-icon"
        data-action="go-home"
        aria-label="${escapeHtml(homeLabel)}"
        title="${escapeHtml(homeLabel)}"
      >${renderIcon("home")}</button>
    `
      : ``;

    const poolCompleteCelebration = isRun && !!lastRun.poolCompleteCelebration;

    const endTitle =
      isBonus ? String(bonusW.endTitle || "").trim()
        : isPractice ? String(practiceW.endTitle || "").trim()
          : poolCompleteCelebration ? String(end.poolCompleteTitle || "").trim()
            : String(end.title || "").trim();

    if (!endTitle && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.end.title / WT_WORDING.practice.endTitle / WT_WORDING.secretBonus.endTitle");
    }

    // Primary CTA by mode (single END, N intentions)
    const runPlayAgain =
      poolCompleteCelebration
        ? String(w.end?.poolCompleteCtaPrimary || "").trim()
        : (isRun && runVerdictKey)
          ? String(w.end?.ctaByVerdict?.[runVerdictKey] || "").trim()
          : String(w.end?.playAgain || "").trim();

    if ((isRun && runVerdictKey) && !poolCompleteCelebration && !runPlayAgain && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.end.ctaByVerdict[verdictKey]");
    }

    let practiceAgain = String(practiceW.ctaPracticeAgain || "").trim();

    // Optional CTA override (END PRACTICE) based on remaining tier (fail-closed)
    if (isPractice && practiceRepeatTierKey) {
      const tierCta = String(practiceW?.ctaRepeatByTier?.[practiceRepeatTierKey] || "").trim();
      if (tierCta) practiceAgain = tierCta;
    }

    if ((isPractice && practiceRepeatTierKey) && !practiceAgain && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.practice.ctaByLevel[level]");
    }

    const bonusAgain =
      (isBonus && bonusLevel)
        ? String(bonusW?.ctaByTier?.[bonusLevel] || "").trim()
        : String(bonusW.ctaPlayAgain || "").trim();

    if ((isBonus && bonusLevel) && !bonusAgain && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.secretBonus.ctaByLevel[level]");
    }

    const practiceCtaRaw = poolCompleteCelebration
      ? String(end.poolCompleteCtaPractice || "").trim()
      : premium
        ? String(end.practiceCtaPremium || end.practiceCta || "").trim()
        : String(end.practiceCta || "").trim();

    const practiceCtaTpl = String(end.practiceCtaTemplate || "").trim();
    const practiceCta = (practiceCtaTpl && vars.backlog > 0)
      ? fillTemplate(practiceCtaTpl, { count: String(vars.backlog), pluralS: vars.backlog > 1 ? "s" : "" })
      : practiceCtaRaw;

    if (!practiceCta && this.config?.debug?.enabled) {
      console.warn("[WT_UI] Missing required copy: WT_WORDING.end.practiceCta / WT_WORDING.end.practiceCtaPremium");
    }

    // End -> Paywall bridge (copy must come from WT_WORDING; no hardcoded fallback)
    const paywallBridgeTitle = String(w.paywall?.bridgeTitle || "").trim();
    const paywallBridgeBody = String(w.paywall?.bridgeBody || "").trim();

    // Single source of truth for upgrade CTA (all contexts)
    const upgradeCta = String(w.paywall?.cta || "").trim();

    const shareTitle = String(end.shareTitle || "").trim();

    // Secret chest visibility gate:
    const windowMs = Number(cfg?.secretBonus?.tapWindowMs);

    const endAfterRunsRaw = Number(cfg?.secretBonus?.gates?.endAfterRuns);
    const endAfterRuns = (Number.isFinite(endAfterRunsRaw) && endAfterRunsRaw >= 0) ? Math.floor(endAfterRunsRaw) : null;

    let runNumber = 0;
    if (this.storage && typeof this.storage.getRunNumber === "function") {
      try { runNumber = Number(this.storage.getRunNumber() || 0); } catch (_) { runNumber = 0; }
    }

    const meetsRunGate = (endAfterRuns == null) ? true : (Number.isFinite(runNumber) && runNumber >= endAfterRuns);

    const canShowChest =
      Number.isFinite(windowMs) && windowMs > 0 &&
      meetsRunGate;

    let sbFreeRunsUsed = 0;
    if (this.storage && typeof this.storage.getSecretBonusFreeRunsUsed === "function") {
      try { sbFreeRunsUsed = Number(this.storage.getSecretBonusFreeRunsUsed()); } catch (_) { sbFreeRunsUsed = 0; }
    }

    const chestHintText = (canShowChest && sbFreeRunsUsed === 0)
      ? String(this.wording?.secretBonus?.chestHint || "").trim()
      : "";

    const chestAria = String(this.wording?.secretBonus?.chestAria || "").trim();
    const chestTeaseClass = (!hasSolvedSecretChestHint(this.storage)) ? " wt-btn-icon--tease" : "";

    const endActionsClass = `wt-actions wt-actions--stack${isPractice ? " wt-actions--grid" : ""}`;
    const endHeaderRowHtml = `
  <div class="wt-row wt-row--spaced wt-end-header">
    <div class="wt-end-header__brand">
      ${renderBrandingRow(cfg, true)}
    </div>

    <div class="wt-row wt-row--tight wt-end-header__actions">
      ${homeBtnHtml}

      ${canShowChest ? `
        <button
          type="button"
          data-wt-secret="chest"
          class="wt-btn-icon${chestTeaseClass}"
          aria-label="${escapeHtml(chestAria)}"
          title="${escapeHtml(chestAria)}"
        >${renderIcon("zap")}</button>
      ` : ``}
    </div>
  </div>
`;

    const microLinesHtml = buildEndMicroLines({
      isRun, premium, end, runtime: this._runtime, lastRun, pbLine,
      poolCompleteCelebration, runIdentityTpl, vars, pbPremiumHint, freeRunMessage
    });
    // Paywall bridge block (FREE exhausted): make it visible, not buried
    const paywallBridgeHtml =
      (runsExhausted && (paywallBridgeTitle || paywallBridgeBody))
        ? `
          <div class="wt-divider"></div>
          <div>
            ${paywallBridgeTitle ? `<strong class="wt-meta">${escapeHtml(paywallBridgeTitle)}</strong>` : ``}
            ${paywallBridgeBody ? `<p class="wt-muted">${escapeHtml(paywallBridgeBody)}</p>` : ``}
          </div>
        `
        : "";

    const shareHtml = buildEndShareBlock({
      shareEnabled,
      w,
      shareTitle,
      getShareText: this._getShareText ? () => this._getShareText("copy") : null
    });

    const shouldPromoteShare = true;

    const shareBeforeRecapHtml = shouldPromoteShare ? shareHtml : "";
    const shareAfterRecapHtml = shouldPromoteShare ? "" : shareHtml;

    const shareBonusW = this.wording?.shareBonus || {};
    const shareBonusHtml = (isRun && this.isShareBonusEligible?.()) ? `
      <div class="wt-box wt-box--tinted wt-share-bonus-offer">
        <div class="wt-meta wt-meta--strong">${escapeHtml(String(shareBonusW.title || ""))}</div>
        <p class="wt-muted">${escapeHtml(String(shareBonusW.body || ""))}</p>
        <div class="wt-actions">
          <button type="button" class="wt-btn wt-btn--primary" data-action="claim-share-bonus">${escapeHtml(String(shareBonusW.ctaShare || ""))}</button>
          <button type="button" class="wt-btn wt-btn--ghost" data-action="dismiss-share-bonus">${escapeHtml(String(shareBonusW.ctaLater || ""))}</button>
        </div>
      </div>` : ``;

    return `
<div class="wt-card">
  ${confettiHtml}
  ${endHeaderRowHtml}

  ${endTitle ? `<p class="wt-h1">${escapeHtml(endTitle)}</p>` : ``}

  ${displayScoreLine ? `
    <div class="wt-end-score${newBest ? " wt-end-score--newbest" : ""}" role="group" aria-label="${escapeHtml(displayScoreLine)}">
      <div class="wt-end-score__headline">
        ${displayScoreHeading ? `<span class="wt-end-score__eyebrow">${escapeHtml(displayScoreHeading)}</span>` : ``}
        <span class="wt-end-score__value"${(endTier && displayScoreValue) ? ` data-count="${scoreFP}" data-tier="${escapeHtml(endTier)}"` : ``}>
          ${escapeHtml(displayScoreValue || displayScoreLine)}
        </span>
      </div>

      ${tierLabel ? `<span class="wt-end-tier wt-end-tier--${endTier}">${escapeHtml(tierLabel)}</span>` : ``}

      ${celebrationLabel ? `<span class="wt-end-score__label">${escapeHtml(celebrationLabel)}</span>` : ``}

      ${recordActive ? `
        <span class="wt-end-score__burst" aria-hidden="true"></span>
        <svg class="wt-end-score__spark" viewBox="0 0 36 14" width="36" height="14" aria-hidden="true" focusable="false">
          <path d="M6 1 L7.6 5.2 L12 6.2 L7.6 7.2 L6 11.4 L4.4 7.2 L0 6.2 L4.4 5.2 Z" fill="currentColor" opacity="0.85"></path>
          <path d="M18 2.2 L19.2 5.4 L22.6 6.4 L19.2 7.4 L18 10.6 L16.8 7.4 L13.4 6.4 L16.8 5.4 Z" fill="currentColor" opacity="0.6"></path>
          <path d="M30 1 L31.4 4.6 L35 5.8 L31.4 7 L30 10.6 L28.6 7 L25 5.8 L28.6 4.6 Z" fill="currentColor" opacity="0.75"></path>
        </svg>
      ` : ``}
    </div>
  ` : ``}

  ${pipsHtml}

  ${levelUnlockHtml}

  ${scoreCardHtml}

  <div class="wt-end-summary">
    ${microLinesHtml}

    <div class="wt-end-copy">
    ${(() => {
        if (isPractice) {
          const statsLine = practiceStatsLineTpl ? fillTemplate(practiceStatsLineTpl, vars) : "";
          const repeatLine = practiceRepeatNoteTpl ? fillTemplate(practiceRepeatNoteTpl, vars) : "";
          const practiceStatsHtml = (() => {
            if (!statsLine) return ``;
            return `<p class="wt-end-copy__stats">${escapeHtml(statsLine)}</p>`;
          })();
          return [
            practiceStatsHtml,
            endLine ? `<p class="wt-end-copy__verdict">${escapeHtml(endLine)}</p>` : ``,
            repeatLine ? `<p class="wt-end-copy__note">${escapeHtml(repeatLine)}</p>` : ``
          ].join("");
        }
        if (isBonus) {
          return [
            bonusStatsLine ? `<p class="wt-end-copy__stats">${escapeHtml(bonusStatsLine)}</p>` : ``,
            endLine ? `<p class="wt-end-copy__verdict">${escapeHtml(endLine)}</p>` : ``,
            bonusDecisionLine ? `<p class="wt-end-copy__note">${escapeHtml(bonusDecisionLine)}</p>` : ``
          ].join("");
        }
        if (isRun) {
          const directToConsolidation =
            !!(poolCompleteCelebration && clampInt(vars.backlog, 0, 99999) === 0);
          const directToConsolidationLine = directToConsolidation
            ? String(end.directToConsolidationLine || "").trim()
            : "";
          return [
            runStatsLine ? `<p class="wt-end-copy__stats">${escapeHtml(runStatsLine)}</p>` : ``,
            endLine ? `<p class="wt-end-copy__verdict">${escapeHtml(endLine)}</p>` : ``,
            directToConsolidationLine ? `<p class="wt-end-copy__note">${escapeHtml(directToConsolidationLine)}</p>` : ``,
            runIdentityTpl ? `<p class="wt-end-copy__note">${escapeHtml(fillTemplate(runIdentityTpl, vars))}</p>` : ``,
            (!premium && freeRunMessage) ? `<p class="wt-end-copy__free">${escapeHtml(freeRunMessage)}</p>` : ``
          ].join("");
        }
        return endLine ? `<p class="wt-end-copy__verdict">${escapeHtml(endLine)}</p>` : ``;
      })()}

      ${(isRun && runPoolCompleteLine2Tpl && !(poolCompleteCelebration && clampInt(vars.backlog, 0, 99999) === 0)) ? `<p class="wt-end-copy__note">${escapeHtml(fillTemplate(runPoolCompleteLine2Tpl, vars))}</p>` : ``}
    </div>
  </div>

  ${``}

  <div class="${endActionsClass}">
    ${buildEndActionsHtml({
      storage: this.storage,
      w,
      vars,
      premium,
      end,
      postW: w.postCompletion || {},
      isRun,
      isPractice,
      isBonus,
      runShouldPromotePractice,
      practiceCta,
      runsExhausted,
      upgradeCta,
      runPlayAgain,
      runShouldPromoteBonus,
      runBonusPrimaryLabel,
      canPractice,
      practiceAgain,
      bonusW,
      bonusDeckTier,
      bonusAgain,
      poolCompleteCelebration,
      seen,
      poolSize,
      runLensBonusPrimaryTpl,
      runLensTpl
    })}
  </div>

  ${(() => {
    try {
      const lbCfg = (cfg && cfg.leaderboard) || {};
      if (lbCfg.enabled !== true || !isRun || scoreFP <= 0) return ``;

      const lw = w.leaderboard || {};
      let joined = false;
      try {
        const profile =
          (this.storage && typeof this.storage.getLeaderboardProfile === "function")
            ? this.storage.getLeaderboardProfile()
            : null;
        joined = profile && profile.optIn === true && !!String(profile.nickname || "").trim();
      } catch (_) { joined = false; }

      if (joined) {
        const viewLabel = String(lw.cardCtaView || "").trim();
        if (!viewLabel) return ``;
        return `
          <div class="wt-box wt-box--tinted">
            <div class="wt-actions wt-actions--compact">
              <button type="button" class="wt-btn wt-btn--secondary" data-action="open-leaderboard">
                ${escapeHtml(viewLabel)}
              </button>
            </div>
          </div>
        `;
      }

      const joinTitle = String(lw.endJoinTitle || "").trim();
      const joinBody = String(lw.endJoinBody || "").trim();
      const joinCta = String(lw.joinCta || "").trim();
      if (!joinTitle && !joinBody && !joinCta) return ``;
      return `
        <div class="wt-box wt-box--tinted">
          ${joinTitle ? `<strong class="wt-meta">${escapeHtml(joinTitle)}</strong>` : ``}
          ${joinBody ? `<p class="wt-muted">${escapeHtml(joinBody)}</p>` : ``}
          ${joinCta ? `
            <div class="wt-actions wt-actions--compact">
              <button type="button" class="wt-btn wt-btn--secondary" data-action="open-leaderboard-profile">
                ${escapeHtml(joinCta)}
              </button>
            </div>
          ` : ``}
        </div>
      `;
    } catch (_) { return ``; }
  })()}

  ${(isRun && scoreFP >= 3) ? buildNewsletterCard(this, "end") : ``}

  ${shareBonusHtml}
  ${paywallBridgeHtml}

  ${chestHintText ? `<p class="wt-muted">${escapeHtml(chestHintText)}</p>` : ``}

  ${shareBeforeRecapHtml}

  ${mistakesRecapHtml}

  ${shareAfterRecapHtml}
</div>
`;
  };


  UI.prototype._renderPlaying = function () {
    const wAll = this.wording || {};
    const w = wAll.playing || {};
    const ui = wAll.ui || {};
    const cfg = this.config || {};
    const premium = (this.storage && typeof this.storage.isPremium === "function") ? (this.storage.isPremium() === true) : false;
    // Get live state from game engine
    const gameState = this.game.getState ? this.game.getState() : {};

    // Contract: PRACTICE has null chances → respect null (no fallback to config)
    const maxChancesRaw = gameState.maxChances;
    const maxChances = (maxChancesRaw != null) ? Number(maxChancesRaw) : Number(cfg.game?.maxChances);
    const chancesLeftRaw = gameState.chancesLeft;
    const chancesLeft = (chancesLeftRaw != null) ? Number(chancesLeftRaw) : NaN;
    const hasChances = (chancesLeftRaw != null && Number.isFinite(maxChances) && maxChances > 0 && Number.isFinite(chancesLeft));
    const scoreFP = Number(gameState.scoreFP);

    // Visual chances indicator (filled/empty circles)
    const chancesVisual = (Number.isFinite(maxChances) && maxChances > 0 && Number.isFinite(chancesLeft))
      ? Array(maxChances)
        .fill(null)
        .map((_, i) => (i < chancesLeft ? "\u25C9" : "\u25CE"))
        .join("")
      : "";

    const chancesLabel = String(ui.chancesLabel || "").trim();
    const scoreLabel = String(ui.scoreLabel || "").trim();

    const modeNow = String(this._runtime?.runMode || "RUN").trim();
    const fpShort = String(ui.fpShort || "").trim();
    const scoreAriaTpl = String(ui.scoreAriaTemplate || "").trim();

    // HUD policy: do NOT show FP in PLAYING (unit is explicit in END only).
    // We still replace {fpShort} in aria templates to avoid leaking "{fpShort}".
    const scoreAria = scoreAriaTpl
      ? fillTemplate(scoreAriaTpl, { scoreLabel, score: scoreFP, fpShort: "" }).replace(/\s+/g, " ").trim()
      : "";

    // Personal best (HUD anchor): show for everyone if enabled and a best exists
    const bestLabel = String(ui?.bestScoreLabel || "").trim();
    const bestAriaTpl = String(ui?.bestScoreAriaTemplate || "").trim();

    const pbCfg = (cfg?.personalBest && typeof cfg.personalBest === "object") ? cfg.personalBest : null;
    const pbEnabled = !!(pbCfg && pbCfg.enabled === true);

    let bestScoreFP = null;
    if (pbEnabled && this.storage) {
      try {
        if (modeNow === "BONUS" && typeof this.storage.getBonusBest === "function") {
          const bb = this.storage.getBonusBest() || null;
          const b = Number(bb?.bestScoreFP);
          if (Number.isFinite(b) && b > 0) bestScoreFP = Math.floor(b);
        } else if (typeof this.storage.getPersonalBest === "function") {
          const pb = this.storage.getPersonalBest() || null;
          const b = Number(pb?.bestScoreFP);
          if (Number.isFinite(b) && b > 0) bestScoreFP = Math.floor(b);
        }
      } catch (_) { bestScoreFP = null; }
    }

    const bestAria = (bestScoreFP != null && bestAriaTpl)
      ? fillTemplate(bestAriaTpl, { best: bestScoreFP }).replace(/\s+/g, " ").trim()
      : "";

    const scoreAriaFull = [scoreAria, bestAria].filter(Boolean).join(" ").trim();

    const bestHtml = (bestScoreFP != null && bestLabel)
      ? `<span class="wt-pill__sub">${escapeHtml(bestLabel)}: ${bestScoreFP}</span>`
      : "";


    // Header (Chances left, Score right)
    const pulseAt = Number(this._runtime?.chanceLostPulseAt || 0);
    // Expected: WT_CONFIG.ui.gameplayPulseMs (number, milliseconds)
    const pulseMs = Number(cfg?.ui?.gameplayPulseMs);

    // Fail-closed: invalid/missing config => no pulse
    const pulseOn =
      (pulseAt > 0) &&
      Number.isFinite(pulseMs) &&
      (pulseMs > 0) &&
      ((Date.now() - pulseAt) <= pulseMs);

    // One-shot: "last chance" pulse (entering chancesLeft === 1)
    const lastChancePulseAt = Number(this._runtime?.lastChancePulseAt || 0);
    const lastChancePulseOn =
      (lastChancePulseAt > 0) &&
      Number.isFinite(pulseMs) &&
      (pulseMs > 0) &&
      ((Date.now() - lastChancePulseAt) <= pulseMs);

    // Score flash: mirrors danger-pulse logic (correct answer â†’ green flash)
    const scoreFlashAt = Number(this._runtime?.scoreFlashAt || 0);
    const scoreFlashMs = Number(cfg?.ui?.gameplayPulseMs);
    const scoreFlashOn =
      (scoreFlashAt > 0) &&
      Number.isFinite(scoreFlashMs) &&
      (scoreFlashMs > 0) &&
      ((Date.now() - scoreFlashAt) <= scoreFlashMs);

    // HUD deltas (arcade): +1 on score flash, +1 mistake on mistake pulse
    // Copy visible => WT_WORDING.ui (pas WT_CONFIG)
    const comboActiveNow = modeNow === "RUN" && Number(gameState.correctStreak || 0) > 4;
    const scoreDeltaText = String((comboActiveNow && ui?.scoreGainedComboDeltaText) || ui?.scoreGainedDeltaText || "").trim();
    const scoreDeltaHtml = (scoreFlashOn && scoreDeltaText)
      ? `<span class="wt-pill__delta wt-pill__delta--score" aria-hidden="true">${escapeHtml(scoreDeltaText)}</span>`
      : "";

    const mistakeDeltaText = String(ui?.mistakeGainedDeltaText || "").trim();
    const mistakeDeltaHtml = (pulseOn && mistakeDeltaText)
      ? `<span class="wt-pill__delta wt-pill__delta--minus" aria-hidden="true">${escapeHtml(mistakeDeltaText)}</span>`
      : "";

    const bonusBadge = String(this.wording?.secretBonus?.badge || "").trim();

    // At-best (RUN + premium): one-shot pulse when you REACH the best during PLAYING.
    // UI-only: driven by this._runtime.atBestPulseAt (timestamp). Fail-closed => false.
    const atBestPulseAt = Number(this._runtime?.atBestPulseAt || 0);
    const atBestOn =
      (atBestPulseAt > 0) &&
      Number.isFinite(pulseMs) &&
      (pulseMs > 0) &&
      ((Date.now() - atBestPulseAt) <= pulseMs);

    // New best (RUN + premium): celebration pulse when you EXCEED personal best during PLAYING (best -> best+1).
    const newBestPulseAt = Number(this._runtime?.newBestPulseAt || 0);
    const newBestOn =
      (newBestPulseAt > 0) &&
      Number.isFinite(pulseMs) &&
      (pulseMs > 0) &&
      ((Date.now() - newBestPulseAt) <= pulseMs);

    // Near-best tension (RUN + premium only): subtle pulse when within 2 FP of personal best.
    // Priority: do NOT stack with score flash / at-best / new-best.
    const nearBestOn =
      (!scoreFlashOn) &&
      (!atBestOn) &&
      (!newBestOn) &&
      (modeNow === "RUN") &&
      (pbEnabled === true) &&
      (premium === true) &&
      (bestScoreFP != null) &&
      (bestScoreFP > scoreFP) &&
      ((bestScoreFP - scoreFP) <= 2);

    // HUD logo (fail-closed): only show if explicitly configured.
    const hudLogoUrl = String(cfg?.identity?.uiLogoUrl || "").trim();
    const deckSizeRaw = Number(gameState?.deckSize);

    const secretBonusDeckCount =
      Number.isFinite(deckSizeRaw) && deckSizeRaw > 0
        ? Math.floor(deckSizeRaw)
        : null;

    const seenOnlyLine = secretBonusDeckCount != null
      ? fillTemplate(
        String(this.wording?.secretBonus?.seenOnlyLine || "").trim(),
        { count: secretBonusDeckCount }
      )
      : "";
    const servedSoFar = Array.isArray(this._runtime?.runItemIds) ? this._runtime.runItemIds.length : 0;

    let seenProgressHtml = "";
    const practiceBadge = String(this.wording?.practice?.title || "").trim();

    const qHeadingTpl = String(w.questionHeadingTemplate || "").trim();
    const qNum = (this._runtime?.feedbackPending === true) ? servedSoFar : (servedSoFar + 1);
    const headingHtml = (qHeadingTpl && Number.isFinite(qNum) && qNum > 0)
      ? `<p class="wt-muted wt-m-0 wt-mb-4">${escapeHtml(fillTemplate(qHeadingTpl, { n: qNum }))}</p>`
      : "";

    const showSeenOnlyRule =
      (modeNow === "BONUS") &&
      (this._runtime?.feedbackPending !== true) &&
      !!seenOnlyLine;

    // --- Mistakes model ---
    const mistakesLabel = String(ui.mistakesLabel || "").trim();

    const mcInt = (Number.isFinite(maxChances) && maxChances > 0)
      ? Math.floor(maxChances)
      : 0;

    const leftInt = Number.isFinite(chancesLeft)
      ? Math.max(0, Math.floor(chancesLeft))
      : 0;

    const mistakesCount = (mcInt > 0)
      ? Math.max(0, Math.min(mcInt, mcInt - leftInt))
      : 0;

    const mistakesVisual = (mcInt > 0)
      ? `
        <span class="wt-hud-lives" aria-hidden="true">
          ${Array(mcInt)
            .fill(null)
            .map((_, i) => {
              const isOn = i < mistakesCount;
              const isLast = isOn && mistakesCount > 0 && i === (mistakesCount - 1);
              return `<span class="wt-hud-lives__dot${isOn ? "" : " wt-hud-lives__dot--off"}${isLast ? " wt-hud-lives__dot--last" : ""}"></span>`;
            })
            .join("")}
        </span>
      `
      : "";

    // Dynamic color tier
    let mistakeTierClass = "";
    if (mistakesCount === mcInt) {
      mistakeTierClass = " wt-pill--danger";
    } else if (mistakesCount === mcInt - 1) {
      mistakeTierClass = " wt-pill--warning";
    }

    const correctStreak = clampInt(this._runtime?.microPics?.correctStreak, 0, 9999);
    const momentumLevel = clampInt(this._runtime?.microPics?.momentumLevel, 0, 4);
    const momentumState = getMomentumMeterState(cfg, correctStreak, modeNow, momentumLevel);

    const momentumHtml = momentumState
      ? `
        <div class="wt-momentum-wrap">
          <div class="wt-momentum" title="${escapeHtml(String(this.wording?.system?.comboRule || ""))}" aria-label="${escapeHtml(String(this.wording?.system?.momentumAria || "Double points progress {filled}/{segments}").replace("{filled}", String(momentumState.filled)).replace("{segments}", String(momentumState.segments)))}">
            ${Array(momentumState.segments).fill(null).map((_, i) => `
              <span class="wt-momentum__seg${i < momentumState.filled ? " wt-momentum__seg--on" : ""}${momentumState.filled === momentumState.segments && i === momentumState.segments - 1 ? " wt-momentum__seg--max" : ""}" aria-hidden="true"></span>
            `).join("")}
          </div>
          ${momentumState.streak >= momentumState.segments ? `
            <span class="wt-momentum__combo" aria-label="${escapeHtml(String(this.wording?.system?.doublePoints || ""))}">\u00d72</span>
          ` : ``}
        </div>
      `
      : "";

    const headerHtml = `
	   <div class="wt-hud">
          <div class="wt-hud__left">
	        ${hasChances ? `
	          <div class="wt-pill wt-pill--chances${mistakeTierClass}${pulseOn ? " wt-pill--danger-pulse" : ""}"
	           aria-label="${escapeHtml(mistakesLabel)}: ${mistakesCount}/${mcInt}">
	            <span>${escapeHtml(mistakesLabel)}: ${mistakesCount}/${mcInt}</span>${mistakeDeltaHtml}${mistakesVisual}
	          </div>
	        ` : ``}
          ${(modeNow === "PRACTICE" && practiceBadge) ? `
	          <div class="wt-pill" aria-label="${escapeHtml(practiceBadge)}">
	            <span>${escapeHtml(practiceBadge)}</span>
	          </div>
	        ` : ``}
	      </div>

	       ${(modeNow !== "PRACTICE") ? `
                           <div class="wt-pill wt-pill--score${scoreFlashOn ? " wt-pill--score-flash" : ""}${atBestOn ? " wt-pill--at-best" : ""}${newBestOn ? " wt-pill--new-best" : ""}${nearBestOn ? " wt-pill--near-best" : ""}"
           aria-label="${escapeHtml(scoreAriaFull)}">
        ${escapeHtml(scoreLabel)}: ${scoreFP}${scoreDeltaHtml}${bestHtml}
      </div>
        ` : ``}


	    </div>

      ${momentumHtml}

	  	    ${showSeenOnlyRule ? `
	      <p class="wt-muted wt-playing-seenonly">
	        ${escapeHtml(seenOnlyLine)}
	      </p>
	    ` : ``}
	  `;

    // Current item (question)
    const item = this._runtime.feedbackPending
      ? this._runtime.frozenItem
      : (this.game.getCurrent ? this.game.getCurrent() : null);

    // Secret bonus fall: only if config is explicitly provided and valid.
    const sb = cfg?.secretBonus || {};
    const fall = (sb && typeof sb === "object") ? sb.fall : null;

    const fallEnabled =
      (modeNow === "BONUS") &&
      (fall && typeof fall === "object") &&
      (fall.enabled === true) &&
      Number.isFinite(Number(fall.initialSpeed)) &&
      Number(fall.initialSpeed) > 0 &&
      Number.isFinite(Number(fall.maxSpeed)) &&
      Number(fall.maxSpeed) > 0 &&
      Number.isFinite(Number(fall.speedIncrement)) &&
      Number(fall.speedIncrement) >= 0 &&
      Number.isFinite(Number(fall.dangerThreshold)) &&
      Number(fall.dangerThreshold) > 0 &&
      Number(fall.dangerThreshold) < 1;

    const bonusAttr = fallEnabled ? ` data-wt-bonus="fall"` : "";

    const logoUrl = String(cfg?.identity?.uiLogoUrl || "").trim();
    const bonusTitle = String(this.wording?.secretBonus?.title || "").trim();
    const bonusSubtitle = String(this.wording?.secretBonus?.subtitle || "").trim();

    // PLAYING: branding always visible (Option A)
    // KISS: reuse the existing go-home action so BONUS can exit the same way as other modes.
    let brandingHtml = renderBrandingRow(cfg, true, false);

    if (modeNow === "BONUS") {
      brandingHtml = `
        <div class="wt-bonus-branding">
          <div class="wt-bonus-branding__top">
            ${renderBrandingRow(cfg, true, false)}
          </div>
        </div>
              ${bonusSubtitle ? `
          <p class="wt-muted wt-bonus-subtitle">
            ${escapeHtml(bonusSubtitle)}
          </p>
        ` : ``}
      `;
    }


    function renderShell(innerHtml) {
      return `
  <div class="wt-container"${bonusAttr}>
    ${brandingHtml}
    ${headingHtml}
    ${headerHtml}
    ${innerHtml}
  </div>
`;
    }


    if (!item) {
      return renderShell(`
      <div class="wt-card">
        <p class="wt-muted">${escapeHtml(String(wAll.system?.loading || "").trim())}</p>
      </div>
    `);
    }

    const termEn = String(item.termEn || "").trim();

    const bonusPrompt = String(this.wording?.secretBonus?.questionPrompt || "").trim();

    // PRACTICE: calm progress line instead of assertion
    // RUN: always show assertion
    // BONUS: no assertion
    let questionPrompt = "";
    if (modeNow === "PRACTICE") {
      const deckTotal = (this.game && typeof this.game.getTotal === "function") ? this.game.getTotal() : 0;
      const progressTpl = String(wAll.practice?.playingProgressLine || "").trim();
      questionPrompt = (progressTpl && deckTotal > 0)
        ? fillTemplate(progressTpl, { current: qNum, total: deckTotal })
        : "";
    } else if (modeNow !== "BONUS") {
      questionPrompt = String(w.assertion || "").trim();
    }

    const questionHtml = `


${questionPrompt ? `
  <p class="wt-question-prompt">
    ${escapeHtml(questionPrompt)}
  </p>
` : ``}
<div class="wt-terms-box">
  <div class="wt-term-row">
    <span class="wt-term-word">${escapeHtml(termEn)}</span>
  </div>
</div>
`;


    // If feedback is pending but temporarily hidden (chance lost focus), show frozen item only (no choices).
    if (this._runtime.feedbackPending && this._runtime.feedbackReveal !== true) {
      return renderShell(`
      <div class="wt-card" role="status" aria-live="polite">
        ${questionHtml}
      </div>
    `);
    }

    // If feedback is pending, show feedback block
    if (this._runtime.feedbackPending && this._runtime.lastAnswer) {
      const ans = this._runtime.lastAnswer;
      const isCorrect = ans.isCorrect === true;
      const feedbackClass = isCorrect ? "wt-feedback--ok" : "wt-feedback--bad";

      const verdictText = isCorrect
        ? String(w.feedbackTitleOk || "").trim()
        : String(w.feedbackTitleBad || "").trim();

      // Show the correct answer label in the title (no fallback)
      const correctLabel = (ans.correctAnswer === true)
        ? String(ui.trueLabel || "").trim()
        : String(ui.falseLabel || "").trim();

      const titleLine =
        (verdictText && correctLabel) ? `${verdictText} - ${correctLabel}` :
          (verdictText || correctLabel || "");

      // Optional clarity line: "You chose: <label>" (no fallback)
      const pickedLabel = (ans.pickedAnswer === true)
        ? String(ui.trueLabel || "").trim()
        : String(ui.falseLabel || "").trim();

      const youChosePrefix = String(wAll.system?.youChosePrefix || "").trim();
      const youChoseLine = (youChosePrefix && pickedLabel) ? `${youChosePrefix} ${pickedLabel}` : "";

      const continueCta = String(wAll.system?.continue || "").trim();
      const tapToContinue = String(wAll.system?.tapToContinue || "").trim();
      const autoGameOverAfterFeedback = (this._runtime?.autoGameOverAfterFeedback === true);
      const feedbackActionAttr = autoGameOverAfterFeedback ? ` data-action="continue"` : "";

      // Stable explanation for the frozen item during feedback (KISS)
      const stableExplanation = String(ans.feedbackLine || "").trim();

      const explanationHtml = stableExplanation
        ? `<p class="wt-explanation">${formatExplanationForDisplay(stableExplanation, cfg, termEn)}</p>`
        : "";

      return renderShell(`
  <div class="wt-card" role="status" aria-live="polite"${feedbackActionAttr}>
    ${questionHtml}

    <div class="wt-feedback ${feedbackClass}">
      <strong class="wt-feedback-title">
                    ${escapeHtml(titleLine)}
      </strong>
      ${youChoseLine ? `
        <div class="wt-muted wt-feedback__subline">
          ${escapeHtml(youChoseLine)}
        </div>
      ` : ``}
    </div>

            ${explanationHtml}


            ${!autoGameOverAfterFeedback ? `
      <div class="wt-actions wt-mt-16">
      <button class="wt-btn wt-btn--primary" data-action="continue">
        ${escapeHtml(continueCta)}
      </button>
    </div>
    ` : ``}


    ${(!autoGameOverAfterFeedback && shouldTapToContinue() && tapToContinue) ? `
      <p class="wt-muted wt-tap-hint wt-mt-10">
        ${escapeHtml(tapToContinue)}
      </p>
    ` : ``}
  </div>
`);

    }

    const trueLabel = String(ui.trueLabel || "").trim();
    const falseLabel = String(ui.falseLabel || "").trim();

    // Default: show question with True/False buttons
    // Secret bonus fall adds semantic wrappers only (CSS decides fixed/no-scroll layout).
    const danger01 = fallEnabled ? Number(fall.dangerThreshold) : 0;

    const dangerLabel = fallEnabled ? String(this.wording?.secretBonus?.dangerLineLabel || "").trim() : "";
    const dangerAria = fallEnabled ? String(this.wording?.secretBonus?.dangerLineAria || "").trim() : "";

    return renderShell(`
    <div class="wt-card">
      ${fallEnabled ? `
        <div class="wt-bonus-lane" data-wt-bonus-lane>
          <div class="wt-bonus-fail-line" data-wt-bonus-fail style="top:${Math.round(danger01 * 100)}%"></div>
          ${dangerLabel ? `
            <div class="wt-bonus-fail-label" data-wt-bonus-fail-label style="top:${Math.round(danger01 * 100)}%" aria-label="${escapeHtml(dangerAria || dangerLabel)}">
              ${escapeHtml(dangerLabel)}
            </div>
          ` : ``}
          <div class="wt-bonus-chip" data-wt-bonus-chip>
            ${questionHtml}
          </div>
        </div>
      ` : `
        ${questionHtml}
      `}

      <div class="wt-choices">
  <button class="wt-choice wt-choice--same" data-action="answer-true" aria-label="${escapeHtml(trueLabel)}">
    <span class="wt-choice-icon">\u2714
    </span>
    ${escapeHtml(trueLabel)}
  </button>
  <button class="wt-choice wt-choice--diff" data-action="answer-false" aria-label="${escapeHtml(falseLabel)}">
    <span class="wt-choice-icon">\u2716</span>
    ${escapeHtml(falseLabel)}
  </button>
</div>

      ${(() => {
        // Let the player re-read the explanation of the previous answer (RUN/PRACTICE only).
        const label = String(this.wording?.system?.reviewLastFeedback || "").trim();
        const mode = String(this._runtime?.runMode || "").trim();
        if (!label || mode === "BONUS" || !this._runtime?.lastFeedbackReview) return "";
        return `<button type="button" class="wt-btn wt-btn--ghost wt-review-feedback" data-action="review-feedback">${escapeHtml(label)}</button>`;
      })()}

    </div>
  `);
  };


  UI.prototype._renderPaywall = function () {
    const w = this.wording || {};
    const pay = w.paywall || {};
    const cfg = this.config || {};
    const premium = (this.storage && typeof this.storage.isPremium === "function") ? this.storage.isPremium() : false;

    if (premium) {
      const playLabel = String(w.landing?.ctaPlay || "").trim();
      const premiumHeadline = String(pay.headline || "").trim();

      return `
      ${renderBrandingRow(cfg, true)}
          <div class="wt-card wt-card--hero">
      <h1 class="wt-h1">${escapeHtml(premiumHeadline)}</h1>
        <p class="wt-muted">${escapeHtml(String(w.howto?.alreadyPremium || "").trim())}</p>
        <div class="wt-actions">
          <button class="wt-btn wt-btn--primary" data-action="start-run" aria-label="${escapeHtml(playLabel)}">
            ${escapeHtml(playLabel)}
          </button>
          <button class="wt-btn wt-btn--secondary" data-action="go-home">${escapeHtml(String(w.system?.home || "").trim())}</button>
        </div>
      </div>
    `;
    }



    // Early price timer (no UI fallback: storage must provide the state)
    let ep = null;
    if (this.storage && typeof this.storage.getEarlyPriceState === "function") {
      try { ep = this.storage.getEarlyPriceState() || null; } catch (_) { ep = null; }
    }

    const currency = String(cfg.currency || "").trim();
    const early = formatCents(cfg.earlyPriceCents, currency);
    const standard = formatCents(cfg.standardPriceCents, currency);

    const isEarly = !!(ep && String(ep.phase || "").toUpperCase() === "EARLY" && Number(ep.remainingMs || 0) > 0);
    const remainingMs = isEarly ? Number(ep?.remainingMs || 0) : 0;
    const timer = (isEarly && Number.isFinite(remainingMs)) ? mmss(remainingMs) : "";

    const urgencyCfg = (cfg?.ui?.paywallUrgency && typeof cfg.ui.paywallUrgency === "object") ? cfg.ui.paywallUrgency : null;
    const urgencyEnabled = (urgencyCfg && urgencyCfg.enabled === true);
    const pulseBelowMs = urgencyCfg ? Number(urgencyCfg.pulseBelowMs) : NaN;

    const urgencyPulse =
      urgencyEnabled &&
      isEarly &&
      Number.isFinite(pulseBelowMs) &&
      pulseBelowMs > 0 &&
      Number.isFinite(remainingMs) &&
      remainingMs > 0 &&
      remainingMs <= pulseBelowMs;

    // Headline (LAST FREE RUN override)
    // Use storage-first runsBalance because PAYWALL can render before startRun assigns runType.
    let runsBalance = NaN;
    try {
      if (this.storage && typeof this.storage.getRunsBalance === "function") {
        runsBalance = Number(this.storage.getRunsBalance());
      }
    } catch (_) { runsBalance = NaN; }

    const isLastFree =
      (Number.isFinite(runsBalance) && runsBalance <= 0) ||
      (this._runtime && this._runtime.runType === "LAST_FREE");

    const baseHeadline =
      isLastFree && pay.headlineLastFree
        ? String(pay.headlineLastFree).trim()
        : String(pay.headline || "").trim();

    // Personalised hook: what the player just got wrong is the strongest reason to continue.
    const payLastRun = this._runtime?.lastRun || {};
    const payMistakeCount = Array.isArray(payLastRun.mistakeIds)
      ? clampInt(payLastRun.mistakeIds.length, 0, 999)
      : 0;
    const mistakeVars = { mistakes: String(payMistakeCount), pluralS: payMistakeCount === 1 ? "" : "s" };
    const mistakeHeadlineTpl = String(pay.mistakeHeadlineTemplate || "").trim();
    const mistakeLineTpl = String(pay.mistakeLineTemplate || "").trim();
    const headline = (payMistakeCount > 0 && mistakeHeadlineTpl)
      ? fillTemplate(mistakeHeadlineTpl, mistakeVars)
      : baseHeadline;
    const mistakeLine = (payMistakeCount > 0 && mistakeLineTpl)
      ? fillTemplate(mistakeLineTpl, mistakeVars)
      : "";



    const valueTitle = String(pay.valueTitle || "").trim();
    const trustTitle = String(pay.trustTitle || "").trim();

    const valueBullets = Array.isArray(pay.valueBullets) ? pay.valueBullets : [];
    const trustLine = String(pay.trustLine || "").trim();
    const trustBullets = Array.isArray(pay.trustBullets) ? pay.trustBullets : [];
    const notNowLabel = String(w.system?.notNow || "").trim();
    const redeemLabel = String(pay.alreadyHaveCode || "").trim();

    // Progress projection (storage-first â†’ paywall)
    // Progress projection (storage-first â†’ paywall)
    // Source of truth: StorageManager.getSeenItemIds() (counts unique items ever seen).
    let seen = NaN;

    try {
      if (this.storage && typeof this.storage.getSeenItemIds === "function") {
        const ids = this.storage.getSeenItemIds();
        if (Array.isArray(ids)) seen = Number(ids.length);
      }
    } catch (_) { /* ignore */ }

    const poolSize = Number(cfg?.game?.poolSize);
    const remaining =
      (Number.isFinite(seen) && Number.isFinite(poolSize))
        ? Math.max(0, poolSize - seen)
        : NaN;

    const progressLine1Tpl = String(pay.progressLine1 || "").trim();
    const progressLine2Tpl = String(pay.progressLine2 || "").trim();
    const lastRunScore = clampInt(Number(this._runtime?.lastRun?.scoreFP), 0, 99999);
    let payRunCount = 0;

    try {
      let starts = 0;
      let completes = 0;

      // Primary: how many runs were started (economy truth)
      if (this.storage && typeof this.storage.getRunsUsed === "function") {
        starts = clampInt(Number(this.storage.getRunsUsed()), 0, 999);
      }
      // Secondary: how many runs were completed (more reliable than starts if something drifted)
      if (this.storage && typeof this.storage.getCounters === "function") {
        const c = this.storage.getCounters() || {};
        completes = clampInt(Number(c.runCompletes), 0, 999);
      }

      payRunCount = Math.max(starts, completes);
    } catch (_) { payRunCount = 0; }

    const progressLine1 =
      (progressLine1Tpl && Number.isFinite(payRunCount))
        ? fillTemplate(progressLine1Tpl, { seen, poolSize, remaining, score: lastRunScore, runs: payRunCount, questionWord: seen === 1 ? "question" : "questions" })
        : "";

    const progressLine2Raw = mistakeLine ||
      ((progressLine2Tpl && Number.isFinite(remaining))
        ? fillTemplate(progressLine2Tpl, { remaining })
        : "");

    // Defensive de-duplication (handles accidental repeated sentence separated by blank lines / newlines)
    const progressLine2 = (() => {
      const t = String(progressLine2Raw || "").trim();
      if (!t) return "";
      const parts = t.split(/\n+/).map(s => s.trim()).filter(Boolean);
      if (parts.length >= 2 && parts.every(p => p === parts[0])) return parts[0];
      return t;
    })();


    const ctaEarly = String(pay.ctaEarly || "").trim();
    const ctaStandard = String(pay.ctaStandard || "").trim();
    const ctaFallback = String(pay.cta || "").trim();
    const primaryCta = isEarly ? (ctaEarly || ctaFallback) : (ctaStandard || ctaFallback);

    // EARLY savings bump (no fallback: requires template + valid cents)
    const savingsTpl = String(pay.savingsLineTemplate || "").trim();
    const earlyCents = Number(cfg.earlyPriceCents);
    const standardCents = Number(cfg.standardPriceCents);
    const saveCents =
      (Number.isFinite(earlyCents) && Number.isFinite(standardCents))
        ? Math.round(standardCents - earlyCents)
        : NaN;

    const saveAmount =
      (Number.isFinite(saveCents) && saveCents > 0)
        ? formatCents(saveCents, currency)
        : "";

    const savingsLine =
      (isEarly && savingsTpl && saveAmount)
        ? fillTemplate(savingsTpl, { saveAmount, earlyPrice: early, standardPrice: standard })
        : "";

    const checkoutNote = String(pay.checkoutNote || "").trim();
    const deviceNote = String(pay.deviceNote || "").trim();

    // Bullets: use existing .wt-list (better rhythm + less "pavé"

    const renderBullets = (arr, muted) => {
      if (!arr.length) return "";
      const cls = `wt-list${muted ? " wt-muted" : ""}`;
      const items = arr
        .map(x => String(x || "").trim())
        .filter(Boolean)
        .map(x => `<li>${renderTextWithStrong(x)}</li>`)
        .join("");
      return `<ul class="${cls}">${items}</ul>`;
    };

    // PW1: Social proof (optional - no invented claims)
    const socialProofTitle = String(pay.socialProofTitle || "").trim();
    const socialProofQuotes = Array.isArray(pay.socialProofQuotes) ? pay.socialProofQuotes : [];

    // Backward compat: scalar socialProofQuote/Author still works if array is absent
    if (!socialProofQuotes.length && pay.socialProofQuote) {
      socialProofQuotes.push({ quote: String(pay.socialProofQuote || "").trim(), author: String(pay.socialProofAuthor || "").trim() });
    }

    const renderSocialProof = () => {
      if (!socialProofTitle && !socialProofQuotes.length) return "";

      const quotesHtml = socialProofQuotes
        .map(q => {
          const qt = String(q?.quote || "").trim();
          const au = String(q?.author || "").trim();
          if (!qt) return "";
          return `<div class="wt-paywall-quote"><div class="wt-paywall-quote-text">&ldquo;${escapeHtml(qt)}&rdquo;</div>${au ? `<div class="wt-muted wt-paywall-quote-author">${escapeHtml(au)}</div>` : ``}</div>`;
        })
        .filter(Boolean)
        .join("");

      return `
        <div class="wt-box">
          ${socialProofTitle ? `<div class="wt-meta">${escapeHtml(socialProofTitle)}</div>` : ``}
          ${quotesHtml}
        </div>
      `;
    };

    const renderUrgencyBanner = () => {
      if (!isEarly) return "";
      if (!urgencyEnabled) return "";

      const label = String(pay.timerLabel || "").trim();
      if (!label) return "";

      const cls = `wt-box wt-box--tinted`;

      return `
        <div class="${cls}" role="status" aria-live="polite">
          <div class="wt-meta">${escapeHtml(label)}</div>
          <div class="wt-h2 wt-paywall-timer${urgencyPulse ? ' wt-pulse' : ''}">${escapeHtml(timer)}</div>
        </div>
      `;
    };

    // PW2: Make EARLY price visually stand out (wrapper + optional badge)
    const earlyBadge = String(pay.earlyBadgeLabel || "").trim();

    const renderPriceBlock = () => {
      const wrapClass = `wt-box${isEarly ? " wt-box--strike" : ""}`;

      const post1Tpl = String(pay.postEarlyLine1 || "").trim();
      const post2Tpl = String(pay.postEarlyLine2 || "").trim();

      const post1 = post1Tpl ? fillTemplate(post1Tpl, { standardPrice: standard }) : "";
      const post2 = post2Tpl ? fillTemplate(post2Tpl, { standardPrice: standard }) : "";

      if (isEarly) {
        return `
      <div class="${wrapClass}">
        <div class="wt-row wt-row--spaced wt-row--top">
          <div>
            <p class="wt-meta wt-paywall-price-value">
              ${escapeHtml(earlyBadge || String(pay.earlyLabel || "").trim())}
            </p>
          </div>
          <div class="wt-paywall-price-side">
            <p class="wt-h2 wt-paywall-price-value">${escapeHtml(early)}</p>
            <p class="wt-muted wt-paywall-price-note">${escapeHtml(standard)}</p>
          </div>
        </div>
      </div>
    `;
      }

      return `
      <div class="${wrapClass}">
        <div class="wt-row wt-row--spaced wt-row--top">
          <div>
            <p class="wt-meta wt-paywall-price-value">${escapeHtml(String(pay.standardLabel || "").trim())}</p>
            ${post1 ? `<p class="wt-muted wt-paywall-price-note">${escapeHtml(post1)}</p>` : ``}
            ${post2 ? `<p class="wt-muted wt-paywall-price-note">${escapeHtml(post2)}</p>` : ``}
          </div>
          <div class="wt-paywall-price-side">
            <p class="wt-h2 wt-paywall-price-value">${escapeHtml(standard)}</p>
          </div>
        </div>
      </div>
    `;
    };




    // First screen stays short: the three strongest benefits only; the full list sits below the CTA.
    const summaryBullets = valueBullets
      .slice(0, 3)
      .map((item) => String(item || "").trim())
      .filter(Boolean);
    const hasValueSection = (valueTitle || valueBullets.length);
    const hasTrustSection = (trustTitle || trustLine || trustBullets.length);

    // Opened from the levels page: speak about the levels (same as the rules quiz).
    const fromPath = this._runtime?.paywallFromLevels === true;
    const title = (fromPath && String(pay.pathHeadline || "").trim()) || headline;
    const pathLine = fromPath ? String(pay.pathLine || "").trim() : "";
    const payOnceLine = String(pay.payOnceLine || "").trim();

    return `
    ${renderBrandingRow(cfg, true)}
    <div class="wt-card wt-card--hero">
      <h1 class="wt-h1">${escapeHtml(title)}</h1>

      ${(pathLine || progressLine1) ? `<p class="wt-muted wt-paywall-progress-line--lead">${escapeHtml(pathLine || progressLine1)}</p>` : ``}
      ${(!pathLine && progressLine2) ? `<p class="wt-muted wt-paywall-progress-line--follow">${escapeHtml(progressLine2)}</p>` : ``}
      ${payOnceLine ? `<p class="wt-meta wt-meta--strong">${escapeHtml(payOnceLine)}</p>` : ``}

      ${summaryBullets.length ? `
      <div class="wt-paywall-summary">
        ${summaryBullets.map((item) => `<div class="wt-paywall-summary__item">${renderTextWithStrong(item)}</div>`).join("")}
      </div>` : ``}

      ${renderUrgencyBanner()}

      ${renderPriceBlock()}

      ${savingsLine ? `<p class="wt-muted wt-paywall-savings">${escapeHtml(savingsLine)}</p>` : ``}

      <div class="wt-actions">
        <button
          class="wt-btn wt-btn--primary"
          data-action="${isEarly ? "checkout-early" : "checkout-standard"}"
        >${escapeHtml(primaryCta)}</button>
      </div>

      ${notNowLabel ? `<p class="wt-paywall-linkline"><button class="wt-text-action" data-action="go-home">${escapeHtml(notNowLabel)}</button></p>` : ``}
      ${redeemLabel ? `<p class="wt-muted wt-paywall-redeem"><button class="wt-text-action wt-paywall-redeem__button" data-action="redeem-code">${escapeHtml(redeemLabel)}</button></p>` : ``}

      <div class="wt-divider"></div>

      ${hasValueSection ? `
       ${valueTitle ? `<div class="wt-meta wt-meta--strong wt-paywall-section-title">${escapeHtml(valueTitle)}</div>` : ``}
        ${valueBullets.length ? `<div class="wt-paywall-list-wrap">${renderBullets(valueBullets, false)}</div>` : ``}
      ` : ``}

      ${(hasValueSection && hasTrustSection) ? `<div class="wt-divider"></div>` : ``}

      ${hasTrustSection ? `
       ${trustLine ? `<div class="wt-meta wt-meta--strong wt-paywall-trust-line">${renderTextWithStrong(trustLine)}</div>` : ``}
        ${trustBullets.length ? `<div class="wt-paywall-list-wrap">${renderBullets(trustBullets, true)}</div>` : ``}
      ` : ``}

      ${renderSocialProof()}

    ${"" /* trustLine already rendered above in trust section */}
    ${checkoutNote ? `<p class="wt-muted wt-paywall-checkout-note">${escapeHtml(checkoutNote)}</p>` : ``}
      ${deviceNote ? `<p class="wt-muted wt-paywall-device-note">${escapeHtml(deviceNote)}</p>` : ``}
    </div>
    `;


  };



  // ============================================
  // Export
  // ============================================

  window.WT_UI = UI;
}();
