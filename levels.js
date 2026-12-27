// levels.js — Brew or False levels page UI (/levels/): lessons, exams, certificate,
// today's 5, friend challenge and badges.
// Depends on: config.js (WT_CONFIG, WT_WORDING, WT_UTILS), levels-logic.js (WT_Levels).
// Reads Full access from the game save (read-only). Writes only its own keys.
(() => {
  "use strict";

  const cfg = window.WT_CONFIG || {};
  const W = (window.WT_WORDING && window.WT_WORDING.levelsPath) || {};
  const api = window.WT_Levels;
  const esc = (window.WT_UTILS && window.WT_UTILS.escapeHtml) || ((s) => String(s));
  const S = api ? api.settings(cfg) : null;
  const lp = cfg.levelsPath || {};

  const root = document.getElementById("wt-levels-app");
  if (!root || !api) return;

  const t = (key) => String(W[key] || "");
  const fill = (tpl, vars) => String(tpl || "").replace(/\{(\w+)\}/g, (_, k) => (vars && k in vars ? String(vars[k]) : ""));
  const levelName = (l) => (W.levelName && W.levelName[l]) || l;
  const store = (cfg.storage && cfg.storage.storageKey) || "coffee_quiz_v1";

  let items = [];
  let progress = loadProgress();
  let session = null;
  let pendingDuel = null;

  // ---------- storage ----------
  function readJson(key) {
    try {
      return JSON.parse(window.localStorage.getItem(key) || "null");
    } catch (_) {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      /* storage full or blocked: kept for this visit */
    }
  }

  function isPremium() {
    const data = readJson(store);
    return !!(data && data.isPremium === true);
  }

  function loadProgress() {
    return api ? api.sanitizeProgress(readJson(S.progressStorageKey)) : null;
  }

  function saveProgress() {
    writeJson(S.progressStorageKey, progress);
  }

  function track(name) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        window.goatcounter.count({ path: "/event/brew-or-false/levels-" + name, title: name, event: true });
      }
    } catch (_) {
      /* silent */
    }
  }

  function todayKey() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function siteUrl(path) {
    const base = String((cfg.identity && cfg.identity.appUrl) || "https://breworfalse.com").replace(/\/+$/, "");
    return base + path;
  }

  // Share text: native share sheet when there is one, else copy to the clipboard.
  async function shareText(text, copyOnly) {
    const statusEl = document.getElementById("wt-lv-share-status");
    if (statusEl) statusEl.textContent = "";
    if (!copyOnly && navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (err) {
        // Closing the share sheet is a cancellation, not permission to change the clipboard.
        if (err && (err.name === "AbortError" || err.name === "InvalidStateError")) return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      if (statusEl) statusEl.textContent = t("shareCopied");
    } catch (_) {
      if (statusEl) statusEl.textContent = t("copyManually") + " " + text;
    }
  }

  // ---------- render helpers ----------
  function pill(text, mod) {
    return text ? `<span class="wt-lv-pill wt-lv-pill--${mod}">${esc(text)}</span>` : "";
  }

  function button(action, label, kind, data) {
    return `<button type="button" class="wt-btn wt-btn--${kind}" data-lv-action="${action}"${data ? ` data-lv-arg="${esc(data)}"` : ""}>${esc(label)}</button>`;
  }

  function paywallLink(label, track_, kind) {
    return `<a class="wt-btn wt-btn--${kind || "secondary"}" href="${esc(lp.paywallUrl || "../?wt-open=paywall")}" data-lv-track="${esc(track_)}">${esc(label)}</a>`;
  }

  // Inside a session or a result, the page intro is hidden so the question fits on a phone.
  function render(html, inSession) {
    document.body.classList.toggle("wt-lv-in-session", inSession === true);
    root.innerHTML = html;
    root.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  const backButton = () => button("back", t("backLabel"), "ghost");

  // ---------- list ----------
  function lessonRows(level) {
    const premium = isPremium();
    return api.lessons(items, level, cfg).map((l) => {
      const entry = progress.lessons[l.id];
      const access = api.lessonAccess(level, l.index, progress, premium);
      const name = fill(t("lessonTemplate"), { n: l.index + 1, theme: l.theme });
      let status = "";
      if (entry && entry.passed) status = fill(t("lessonDoneTemplate"), { score: entry.best, total: l.cards.length });
      else if (access === "premium") status = t("lockedPremiumPill");
      else if (access === "previous") status = t("lockedPreviousPill");
      else if (progress.resume && progress.resume.lesson === l.id) status = t("lessonResume");
      else if (level !== api.LEVELS[0]) status = t("freePill");
      const inner = `<span class="wt-lv-lesson__name">${esc(name)}</span><span class="wt-lv-lesson__status">${esc(status)}</span>`;
      if (access === "premium") {
        return `<li><a class="wt-lv-lesson is-locked" href="${esc(lp.paywallUrl || "../?wt-open=paywall")}" data-lv-track="unlock-${l.id}">${inner}</a></li>`;
      }
      return `<li><button type="button" class="wt-lv-lesson${entry && entry.passed ? " is-passed" : ""}" data-lv-action="lesson" data-lv-arg="${l.id}"${access === "open" ? "" : " disabled"}>${inner}</button></li>`;
    }).join("");
  }

  function renderList(focusLevel, notice) {
    session = null;
    const premium = isPremium();
    const model = api.homeModel(items, progress, premium, cfg);

    const cards = model.levels.map((x, i) => {
      const exam = api.examAccess(x.level, progress, premium);
      let pills = "";
      if (x.passed) pills += pill(t("passedPill"), "passed");
      if (i === 0) pills += pill(t("freePill"), "free");
      else if (!premium) pills += pill(t("firstLessonFreePill"), "free");
      const open = x.current || focusLevel === x.level;
      let examHtml = "";
      if (exam === "open") examHtml = button("exam", t("examCta"), "secondary", x.level);
      else if (exam === "premium") examHtml = paywallLink(t("unlockCta"), "unlock-" + x.level);
      else examHtml = `<p class="wt-muted">${esc(fill(t("lockedPreviousTemplate"), { previous: levelName(api.LEVELS[i - 1]) }))}</p>`;
      const best = x.best > 0 ? " · " + fill(t("bestTemplate"), { score: x.best, size: S.examSize }) : "";
      return `
        <section class="wt-lv-level" aria-labelledby="wt-lv-${x.level}">
          <div class="wt-lv-level-head">
            <h2 class="wt-h2" id="wt-lv-${x.level}">${esc(levelName(x.level))}</h2>
            <div class="wt-lv-pills">${pills}</div>
          </div>
          <p class="wt-muted wt-lv-meta">${esc(fill(t("countTemplate"), { done: x.done, total: x.total }) + best)}</p>
          <details class="wt-lv-lessons"${open ? " open" : ""}>
            <summary>${esc(t("lessonsLabel"))}</summary>
            <ol>${lessonRows(x.level)}</ol>
          </details>
          <div class="wt-actions wt-lv-actions">${examHtml}</div>
        </section>`;
    }).join("");

    const earned = api.badges(items, progress, cfg).filter((b) => b.earned).length;
    const total = api.badges(items, progress, cfg).length;
    const extras = `
        <section class="wt-lv-level" aria-labelledby="wt-lv-more">
          <h2 class="wt-h2" id="wt-lv-more">${esc(t("extrasTitle"))}</h2>
          <div class="wt-actions wt-lv-actions">
            ${button("daily", t("dailyCta"), "secondary")}
            ${button("duel", t("duelCta"), "secondary")}
            ${button("badges", fill(t("badgesCtaTemplate"), { earned, total }), "ghost")}
            ${model.next.kind === "certificate" ? button("certificate", t("certificateCta"), "primary") : ""}
          </div>
        </section>`;

    render(`${notice ? `<p class="wt-muted" role="status">${esc(notice)}</p>` : ""}<div class="wt-lv-list">${cards}${extras}</div>`);
    if (focusLevel) {
      const el = document.getElementById("wt-lv-" + focusLevel);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
    }
  }

  // ---------- badges ----------
  function renderBadges() {
    session = null;
    const list = api.badges(items, progress, cfg);
    const earned = list.filter((b) => b.earned).length;
    render(`
      <div class="wt-lv-result">
        <h2 class="wt-h2">${esc(fill(t("badgesTitleTemplate"), { earned, total: list.length }))}</h2>
        <p class="wt-muted">${esc(fill(t("badgesIntro"), { n: S.badgeSize }))}</p>
        <ul class="wt-lv-badges">
          ${list.map((b) => `<li class="${b.earned ? "is-earned" : ""}"><strong>${esc(b.theme)}</strong><span>${esc(b.earned ? t("badgeEarned") : b.count + " / " + b.need)}</span></li>`).join("")}
        </ul>
        <div class="wt-actions">${backButton()}</div>
      </div>`, true);
  }

  // ---------- sessions ----------
  function startLesson(lessonId) {
    const level = String(lessonId || "").split("-")[0];
    const lesson = api.lessons(items, level, cfg).find((l) => l.id === lessonId);
    if (!lesson || api.lessonAccess(level, lesson.index, progress, isPremium()) !== "open") return renderList(level);
    const saved = progress.resume && progress.resume.lesson === lesson.id && progress.resume.index < lesson.cards.length
      ? progress.resume : null;
    session = {
      kind: "lesson", level, lessonId, theme: lesson.theme, n: lesson.index + 1, cards: lesson.cards,
      index: saved ? saved.index : 0, score: saved ? saved.score : 0,
      missed: saved ? lesson.cards.filter((c) => saved.missed.indexOf(Number(c.id)) >= 0) : [],
      answered: false, streak: 0
    };
    track("lesson-start-" + lessonId);
    renderCard();
  }

  function startExam(level) {
    if (api.examAccess(level, progress, isPremium()) !== "open") return renderList(level);
    const cards = api.buildExam(items, level, cfg);
    if (!cards.length) return renderList(level);
    session = { kind: "exam", level, cards, index: 0, score: 0, missed: [], answered: false, streak: 0 };
    track("exam-start-" + level);
    renderCard();
  }

  function startDaily() {
    const day = todayKey();
    const cards = api.buildDaily(items, day, cfg, 5);
    if (!cards.length) return renderList();
    session = { kind: "daily", day, cards, outcomes: [], index: 0, score: 0, missed: [], answered: false, streak: 0 };
    track("daily-start");
    renderCard();
  }

  function startDuel(cards, opponent) {
    session = { kind: "duel", cards, opponent, index: 0, score: 0, missed: [], answered: false, streak: 0 };
    track("duel-start");
    renderCard();
  }

  function sessionTitle(s) {
    if (s.kind === "exam") return fill(t("examTitleTemplate"), { level: levelName(s.level) });
    if (s.kind === "daily") return t("dailyTitle");
    if (s.kind === "duel") return t("duelTitle");
    return fill(t("lessonTitleTemplate"), { level: levelName(s.level), n: s.n });
  }

  function renderCard() {
    const s = session;
    const it = s.cards[s.index];
    const progressText = fill(t("progressTemplate"), { current: s.index + 1, total: s.cards.length });
    const ui = (window.WT_WORDING && window.WT_WORDING.ui) || {};

    render(`
      <div class="wt-lv-play">
        <div class="wt-lv-play-head">
          ${backButton()}
          <p class="wt-muted wt-lv-progress">${esc(sessionTitle(s))} · ${esc(progressText)}</p>
        </div>
        <div class="wt-lv-pair" aria-live="polite">
          <p class="wt-lv-term">${esc(it.termEn)}</p>
        </div>
        <div class="wt-choices wt-lv-answers" id="wt-lv-answers">
          <button type="button" class="wt-choice wt-choice--true" data-lv-answer="true"><span class="wt-choice-label">${esc(ui.trueLabel || "True")}</span></button>
          <button type="button" class="wt-choice wt-choice--false" data-lv-answer="false"><span class="wt-choice-label">${esc(ui.falseLabel || "False")}</span></button>
        </div>
        ${s.kind === "exam" ? `<p class="wt-muted">${esc(t("examNoFeedback"))}</p>` : ""}
        <div id="wt-lv-feedback"></div>
      </div>`, true);
  }

  function answer(value) {
    const s = session;
    if (!s || s.answered) return;
    s.answered = true;
    const it = s.cards[s.index];
    const right = value === it.correctAnswer;
    if (s.kind === "daily") s.outcomes.push(right);
    if (right) s.score++;
    else s.missed.push(it);
    s.streak = right ? s.streak + 1 : 0;
    api.recordAnswer(progress, it.id, right);
    // A lesson left half way starts again from here.
    if (s.kind === "lesson") {
      progress.resume = { lesson: s.lessonId, index: s.index + 1, score: s.score, missed: s.missed.map((c) => Number(c.id)) };
    }
    saveProgress();

    if (s.kind !== "exam" && window.WT_PlayFx) {
      try {
        window.WT_PlayFx.note({ correct: right, streak: s.streak });
      } catch (_) {
        /* decoration only */
      }
    }

    const answers = document.getElementById("wt-lv-answers");
    if (answers) answers.querySelectorAll("button").forEach((b) => (b.disabled = true));

    // Exam: no right or wrong per question, so a retry is a real test.
    if (s.kind === "exam") {
      next();
      return;
    }

    const last = s.index >= s.cards.length - 1;
    const fb = document.getElementById("wt-lv-feedback");
    if (fb) {
      fb.innerHTML = `
        <div class="wt-lv-feedback wt-lv-feedback--${right ? "right" : "wrong"}" role="status">
          <p class="wt-lv-verdict">${esc(right ? t("rightLabel") : t("wrongLabel"))}. ${esc(it.correctAnswer ? t("trueVerdict") : t("falseVerdict"))}</p>
          <p>${esc(it.explanationShort || "")}</p>
        </div>
        <div class="wt-actions">${button("next", last ? t("finishLabel") : t("nextLabel"), "primary")}</div>`;
      const nextBtn = fb.querySelector("[data-lv-action='next']");
      if (nextBtn) nextBtn.focus();
    }
  }

  function next() {
    const s = session;
    if (!s || !s.answered) return;
    if (s.index < s.cards.length - 1) {
      s.index++;
      s.answered = false;
      renderCard();
      return;
    }
    finish();
  }

  // ---------- results ----------
  function reviewList(missed) {
    if (!missed.length) return "";
    const rows = missed
      .map((it) => `<li><strong>${esc(it.termEn)}</strong> ${esc(it.correctAnswer ? t("trueVerdict") : t("falseVerdict"))} ${esc(it.explanationShort || "")}</li>`)
      .join("");
    return `<h3 class="wt-h2">${esc(t("reviewTitle"))}</h3><ul class="wt-lv-review">${rows}</ul>`;
  }

  function resultHtml(title, score, lines, actions, missed) {
    return `
      <div class="wt-lv-result">
        <h2 class="wt-h2">${esc(title)}</h2>
        <p class="wt-lv-score">${esc(score)}</p>
        ${lines.filter(Boolean).map((l) => `<p class="wt-muted">${esc(l)}</p>`).join("")}
        <div class="wt-actions">${actions}</div>
        <p class="wt-muted wt-lv-share-status" id="wt-lv-share-status" role="status"></p>
        ${reviewList(missed)}
      </div>`;
  }

  function finishLesson(s) {
    const total = s.cards.length;
    api.recordLesson(progress, s.lessonId, s.score, total, cfg);
    saveProgress();
    const passed = !!progress.lessons[s.lessonId].passed;
    track((passed ? "lesson-passed-" : "lesson-failed-") + s.lessonId);
    const premium = isPremium();
    const model = api.homeModel(items, progress, premium, cfg);
    let nextAction = "";
    if (model.next.kind === "lesson") {
      nextAction = button("lesson", fill(t("nextLessonTemplate"), { level: levelName(model.next.level), n: model.next.lesson.index + 1 }), "primary", model.next.lesson.id);
    } else if (model.next.kind === "exam") {
      nextAction = button("exam", fill(t("nextExamTemplate"), { level: levelName(model.next.level) }), "primary", model.next.level);
    } else if (model.next.kind === "paid") {
      nextAction = paywallLink(t("unlockCta"), "unlock-after-" + s.lessonId, "primary");
    }
    if (!passed) nextAction = button("lesson", t("retryLesson"), "primary", s.lessonId);
    render(resultHtml(
      passed ? t("lessonPassedTitle") : t("notPassedTitle"),
      s.score + "/" + total,
      [passed ? "" : fill(t("lessonNeedTemplate"), { pass: Math.ceil(total * S.lessonPassRatio), size: total })],
      nextAction + backButton(),
      s.missed
    ), true);
  }

  function finishExam(s) {
    api.recordExam(progress, s.level, s.score, cfg, new Date().toISOString());
    saveProgress();
    const passed = s.score >= api.passMark(cfg);
    track((passed ? "exam-passed-" : "exam-failed-") + s.level);
    const allPassed = api.LEVELS.every((l) => api.examPassed(progress, l));
    let actions = "";
    if (!passed) actions = button("exam", t("retryExam"), "primary", s.level);
    else if (allPassed) actions = button("certificate", t("certificateCta"), "primary");
    else {
      const model = api.homeModel(items, progress, isPremium(), cfg);
      if (model.next.kind === "lesson") {
        actions = button("lesson", fill(t("nextLessonTemplate"), { level: levelName(model.next.level), n: model.next.lesson.index + 1 }), "primary", model.next.lesson.id);
      } else if (model.next.kind === "paid") {
        actions = paywallLink(t("unlockCta"), "unlock-after-exam-" + s.level, "primary");
      }
    }
    render(resultHtml(
      passed ? t("passedTitle") : t("notPassedTitle"),
      s.score + "/" + s.cards.length,
      [passed ? "" : fill(t("notPassedTemplate"), { pass: api.passMark(cfg), size: s.cards.length })],
      actions + backButton(),
      s.missed
    ), true);
  }

  // Today's first finished try is the one players share: a replay already knows the answers.
  let firstDaily = null;
  function firstDailyScore(s) {
    const key = store + ":daily-first";
    firstDaily = readJson(key) || firstDaily;
    if (firstDaily && firstDaily.day === s.day && Number.isFinite(firstDaily.score)) return firstDaily.score;
    firstDaily = { day: s.day, score: s.score };
    writeJson(key, firstDaily);
    return null;
  }

  function finishDaily(s) {
    track("daily-done-" + s.score);
    let habit = null;
    try {
      habit = window.WT_DailyHabit ? window.WT_DailyHabit.record(store + ":daily-habit", s.day) : null;
    } catch (_) {
      habit = null;
    }
    s.firstScore = firstDailyScore(s);
    const share = navigator.share ? button("share-daily", t("dailyShareCta"), "primary") : "";
    render(resultHtml(
      t("dailyTitle"),
      s.score + "/" + s.cards.length,
      [
        habit && habit.streak > 0 ? fill(t("dailyStreakTemplate"), { n: habit.streak }) : "",
        s.firstScore != null ? fill(t("dailyFirstScoreTemplate"), { score: s.firstScore, total: s.cards.length }) : "",
        t("dailyTomorrow")
      ],
      share + button("copy-daily", t("dailyCopyCta"), share ? "secondary" : "primary") +
        `<a class="wt-text-action" href="../reminder.ics">${esc(t("dailyReminderCta"))}</a>` + backButton(),
      s.missed
    ), true);
  }

  // ---------- friend challenge ----------
  // The first score on a set of questions is the one that counts, on this device.
  let duels = null;
  function readDuels() {
    if (!duels) {
      const raw = readJson(store + ":duels");
      duels = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    }
    return duels;
  }

  function keepDuel(key, entry) {
    const all = readDuels();
    if (all[key]) return;
    all[key] = entry;
    const keys = Object.keys(all);
    keys.slice(0, Math.max(0, keys.length - 50)).forEach((k) => delete all[k]);
    writeJson(store + ":duels", all);
  }

  function openDuel(code) {
    const duel = api.parseDuel(items, code, cfg);
    if (!duel) return renderList("", t("duelInvalid"));
    const mine = readDuels()[duel.key];
    if (mine) {
      session = { kind: "duel", cards: duel.cards, opponent: mine.own ? null : duel.score, score: mine.mine, missed: [] };
      renderDuelResult(mine.own ? t("duelOwn") : t("duelFirstKept"));
      return;
    }
    session = null;
    pendingDuel = duel;
    render(`
      <div class="wt-lv-result">
        <h2 class="wt-h2">${esc(t("duelTitle"))}</h2>
        <p class="wt-lv-score">${esc(fill(t("duelTargetTemplate"), { score: duel.score, total: duel.cards.length }))}</p>
        <p class="wt-muted">${esc(t("duelIntro"))}</p>
        <div class="wt-actions">${button("duel-accept", t("duelAccept"), "primary")}${backButton()}</div>
      </div>`, true);
  }

  function renderDuelResult(note) {
    const s = session;
    const sent = s.opponent == null;
    let title = t("duelTitle");
    if (!sent) title = s.score > s.opponent ? t("duelWon") : s.score === s.opponent ? t("duelTie") : t("duelLost");
    const score = sent ? s.score + "/" + s.cards.length : fill(t("duelScoresTemplate"), { mine: s.score, other: s.opponent });
    const share = navigator.share ? button("share-duel", sent ? t("duelSend") : t("duelReply"), "primary") : "";
    render(resultHtml(
      title,
      score,
      [note],
      share + button("copy-duel", sent ? t("duelCopy") : t("duelReplyCopy"), share ? "secondary" : "primary") +
        button("duel", sent ? t("duelAgain") : t("duelBackCta"), "secondary") + backButton(),
      s.missed
    ), true);
  }

  function shareBody(s) {
    if (s.kind === "daily") {
      return fill(t("dailyShareTemplate"), {
        day: s.day,
        score: s.firstScore != null ? s.firstScore : s.score,
        total: s.cards.length,
        url: siteUrl("/levels/?start=daily&wt-source=share")
      });
    }
    if (s.opponent == null) {
      return fill(t("duelMessageTemplate"), {
        score: s.score,
        total: s.cards.length,
        url: siteUrl("/levels/?duel=" + api.duelCode(s.cards, s.score) + "&wt-source=challenge")
      });
    }
    return fill(t("duelReplyTemplate"), {
      mine: s.score,
      other: s.opponent,
      total: s.cards.length,
      url: siteUrl("/?wt-source=challenge")
    });
  }

  function finish() {
    const s = session;
    if (s.kind === "lesson") return finishLesson(s);
    if (s.kind === "exam") return finishExam(s);
    if (s.kind === "daily") return finishDaily(s);
    track("duel-done-" + s.score);
    keepDuel(s.cards.map((it) => Number(it.id)).join("-"), { mine: s.score, own: s.opponent == null });
    renderDuelResult(s.opponent == null ? t("duelSentNote") : "");
  }

  // ---------- certificate ----------
  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } catch (_) {
      return String(iso || "").slice(0, 10);
    }
  }

  function renderCertificate() {
    if (!api.LEVELS.every((l) => api.examPassed(progress, l))) return renderList();
    session = null;
    track("certificate");
    const last = api.LEVELS.map((l) => progress.exams[l].passedAt).sort().pop();
    render(`
      <div class="wt-lv-cert-wrap">
        <div class="wt-lv-noprint">
          <label class="wt-muted" for="wt-lv-name-input">${esc(t("certificateNameLabel"))}</label>
          <input id="wt-lv-name-input" class="wt-lv-input" type="text" maxlength="60" autocomplete="name"
            placeholder="${esc(t("certificateNamePlaceholder"))}" value="${esc(progress.name || "")}">
        </div>
        <article class="wt-lv-cert" aria-label="${esc(t("certificateTitle"))}">
          <p class="wt-lv-cert-kicker">${esc(t("certificateTitle"))}</p>
          <h2 class="wt-lv-cert-title">${esc(t("certificateHeading"))}</h2>
          <p class="wt-lv-cert-name" id="wt-lv-cert-name">${esc(progress.name || "")}</p>
          <p class="wt-lv-cert-level">${esc(t("certificateLine"))}</p>
          <p>${esc(api.LEVELS.map((l) => levelName(l) + " " + progress.exams[l].best + "/" + S.examSize).join(" · "))}</p>
          <p>${esc(fill(t("certificateDateTemplate"), { date: formatDate(last) }))}</p>
          <p class="wt-muted wt-lv-cert-disclaimer">${esc(t("certificateDisclaimer"))}</p>
        </article>
        <div class="wt-actions wt-lv-noprint">
          ${button("print", t("printCta"), "primary")}
          ${button("share-certificate", t("certificateShareCta"), "secondary")}
          ${backButton()}
        </div>
        <p class="wt-muted wt-lv-noprint wt-lv-share-status" id="wt-lv-share-status" role="status"></p>
      </div>`, true);

    const input = document.getElementById("wt-lv-name-input");
    const nameEl = document.getElementById("wt-lv-cert-name");
    if (input && nameEl) {
      input.addEventListener("input", () => {
        progress.name = String(input.value || "").slice(0, 60);
        nameEl.textContent = progress.name;
        saveProgress();
      });
    }
  }

  // ---------- events ----------
  root.addEventListener("click", (e) => {
    const target = e.target && e.target.closest ? e.target.closest("[data-lv-action],[data-lv-answer],[data-lv-track]") : null;
    if (!target) return;

    if (target.hasAttribute("data-lv-track")) {
      track(target.getAttribute("data-lv-track"));
      return;
    }
    if (target.hasAttribute("data-lv-answer")) {
      answer(target.getAttribute("data-lv-answer") === "true");
      return;
    }
    const action = target.getAttribute("data-lv-action");
    const arg = target.getAttribute("data-lv-arg");
    if (action === "lesson") startLesson(arg);
    else if (action === "exam") startExam(arg);
    else if (action === "next") next();
    else if (action === "back") renderList();
    else if (action === "daily") startDaily();
    else if (action === "duel") {
      const cards = api.buildDuel(items, cfg);
      if (cards.length) startDuel(cards, null);
    } else if (action === "duel-accept" && pendingDuel) startDuel(pendingDuel.cards, pendingDuel.score);
    else if (action === "badges") renderBadges();
    else if (action === "certificate") renderCertificate();
    else if (action === "print") window.print();
    else if ((action === "share-duel" || action === "copy-duel" || action === "share-daily" || action === "copy-daily") && session) {
      track(action);
      shareText(shareBody(session), action.indexOf("copy") === 0);
    } else if (action === "share-certificate") {
      track("certificate-share");
      shareText(fill(t("certificateShareTemplate"), { url: siteUrl("/levels/?wt-source=share") }));
    }
  });

  // Refresh lock state if Full access is bought in another tab.
  window.addEventListener("storage", (e) => {
    if (!session && e.key === store) renderList();
  });

  // ---------- boot ----------
  function boot() {
    let q = null;
    try {
      q = new URLSearchParams(window.location.search);
    } catch (_) {
      q = null;
    }
    const get = (k) => (q && q.get(k)) || "";
    const duel = get("duel");
    const start = get("start");
    const level = api.LEVELS.indexOf(get("level")) >= 0 ? get("level") : "";
    if (duel) return openDuel(duel);
    if (start === "duel") {
      const cards = api.buildDuel(items, cfg);
      return cards.length ? startDuel(cards, null) : renderList();
    }
    if (start === "daily") return startDaily();
    if (start === "badges") return renderBadges();
    if (start === "certificate") return renderCertificate();
    if (start === "lesson") return startLesson(get("lesson"));
    if (start === "exam" && level) return startExam(level);
    return renderList(level);
  }

  root.innerHTML = `<p class="wt-muted">${esc(t("loading"))}</p>`;
  fetch("../content.json" + (cfg.version ? "?v=" + encodeURIComponent(cfg.version) : ""), { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
    .then((data) => {
      items = Array.isArray(data && data.items) ? data.items : [];
      if (!items.length) throw new Error("empty");
      boot();
    })
    .catch(() => {
      root.innerHTML = `<p class="wt-muted">${esc(t("loadError"))}</p>`;
    });
})();
