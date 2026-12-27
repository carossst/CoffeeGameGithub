// levels-logic.js — Brew or False: three levels, lessons, exams, daily 5, friend challenge, badges.
// Pure logic, no DOM. Used by /levels/ (levels.js), the home page (ui.js) and the tests.
// Same model as the Pickleball Rules Quiz:
// - Beginner = Easy questions, Advanced = Hard plus the last Medium ones, Intermediate = the rest.
// - Beginner is free. Intermediate and Advanced give their first lesson free; the other lessons
//   and their exams need Full access. A level opens once the previous exam is passed.
// - A lesson is passed at 70%, an exam (20 questions) at 80%. The certificate needs all 3 exams.
(function (root) {
  "use strict";

  const LEVELS = ["beginner", "intermediate", "advanced"];

  const DEFAULTS = {
    lessonSize: 8,
    lessonPassRatio: 0.7,
    examSize: 20,
    passRatio: 0.8,
    mediumShareIntermediate: 0.6,
    maxSameAnswerInARow: 2,
    badgeSize: 5,
    progressStorageKey: "bf_levels_v1"
  };

  const DUEL_SIZE = 5;
  const DIFFICULTY = { Easy: 1, Medium: 2, Hard: 3 };

  function settings(cfg) {
    const src = cfg && cfg.levelsPath && typeof cfg.levelsPath === "object" ? cfg.levelsPath : {};
    const out = Object.assign({}, DEFAULTS);
    ["lessonSize", "lessonPassRatio", "examSize", "passRatio", "maxSameAnswerInARow", "badgeSize"].forEach((k) => {
      const n = Number(src[k]);
      if (Number.isFinite(n) && n > 0) out[k] = n;
    });
    if (typeof src.progressStorageKey === "string" && src.progressStorageKey.trim()) {
      out.progressStorageKey = src.progressStorageKey.trim();
    }
    return out;
  }

  function themeOf(item) {
    const tags = item && Array.isArray(item.tags) ? item.tags : [];
    return String(tags.find((t) => !DIFFICULTY[t]) || "");
  }

  function difficultyOf(item) {
    const tags = item && Array.isArray(item.tags) ? item.tags : [];
    const d = tags.find((t) => DIFFICULTY[t]);
    return DIFFICULTY[d] || 2;
  }

  function usable(items) {
    return (Array.isArray(items) ? items : []).filter(
      (it) => it && Number.isFinite(Number(it.id)) && typeof it.correctAnswer === "boolean"
    );
  }

  const byId = (a, b) => Number(a.id) - Number(b.id);
  const byTheme = (a, b) => themeOf(a).localeCompare(themeOf(b)) || byId(a, b);

  // Every question belongs to exactly one level.
  function levelItems(items, cfg) {
    const s = settings(cfg);
    const out = { beginner: [], intermediate: [], advanced: [] };
    const medium = {};
    usable(items).forEach((it) => {
      const d = difficultyOf(it);
      if (d === 1) out.beginner.push(it);
      else if (d === 3) out.advanced.push(it);
      else (medium[themeOf(it)] = medium[themeOf(it)] || []).push(it);
    });
    // Medium questions are split theme by theme, so both upper levels cover every theme.
    Object.keys(medium).sort().forEach((theme) => {
      const list = medium[theme].sort(byId);
      const cut = Math.round(list.length * s.mediumShareIntermediate);
      out.intermediate.push(...list.slice(0, cut));
      out.advanced.push(...list.slice(cut));
    });
    LEVELS.forEach((l) => out[l].sort(byTheme));
    return out;
  }

  function seededRng(seedStr) {
    let h = 2166136261;
    const str = String(seedStr || "");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let a = h >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function longestRun(list) {
    let best = 0;
    let run = 0;
    for (let i = 0; i < list.length; i++) {
      run = i > 0 && list[i].correctAnswer === list[i - 1].correctAnswer ? run + 1 : 1;
      if (run > best) best = run;
    }
    return best;
  }

  // Shuffle so that the same answer does not come more than twice in a row, when the set allows it.
  // Draws many random orders and keeps the best one.
  function orderCards(list, maxRun, rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    let best = shuffle(list, r);
    for (let i = 0; i < 1000 && longestRun(best) > maxRun; i++) {
      const out = shuffle(list, r);
      if (longestRun(out) < longestRun(best)) best = out;
    }
    return best;
  }

  // Lessons of one level: about lessonSize questions each, themes kept together as far as
  // possible, with each lesson holding the level's own share of true and false answers.
  function lessons(items, level, cfg) {
    const s = settings(cfg);
    const list = levelItems(items, cfg)[level] || [];
    if (!list.length) return [];
    const n = Math.max(1, Math.round(list.length / s.lessonSize));
    const trues = list.filter((it) => it.correctAnswer === true);
    const falses = list.filter((it) => it.correctAnswer === false);
    const slice = (side, i) => side.slice(Math.round((i * side.length) / n), Math.round(((i + 1) * side.length) / n));
    return Array.from({ length: n }, (_, i) => {
      const part = slice(trues, i).concat(slice(falses, i));
      const counts = {};
      part.forEach((it) => (counts[themeOf(it)] = (counts[themeOf(it)] || 0) + 1));
      const theme = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))[0] || "";
      const id = level + "-" + (i + 1);
      return { id, level, index: i, theme, cards: orderCards(part, s.maxSameAnswerInARow, seededRng(id)) };
    });
  }

  function emptyProgress() {
    return { version: 1, name: "", lessons: {}, exams: {}, correctIds: [], resume: null };
  }

  function sanitizeProgress(raw) {
    const p = emptyProgress();
    if (!raw || typeof raw !== "object") return p;
    if (typeof raw.name === "string") p.name = raw.name.slice(0, 60);
    const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
    if (raw.lessons && typeof raw.lessons === "object") {
      Object.keys(raw.lessons).forEach((id) => {
        if (/^(beginner|intermediate|advanced)-\d+$/.test(id)) {
          const e = raw.lessons[id] || {};
          p.lessons[id] = { best: num(e.best), passed: e.passed === true };
        }
      });
    }
    LEVELS.forEach((l) => {
      const e = raw.exams && raw.exams[l];
      if (e && typeof e === "object") {
        p.exams[l] = { best: num(e.best), passedAt: typeof e.passedAt === "string" ? e.passedAt : "" };
      }
    });
    if (Array.isArray(raw.correctIds)) {
      p.correctIds = Array.from(new Set(raw.correctIds.map(Number).filter(Number.isFinite)));
    }
    const r = raw.resume;
    if (r && typeof r === "object" && typeof r.lesson === "string") {
      p.resume = {
        lesson: r.lesson,
        index: num(r.index),
        score: num(r.score),
        missed: Array.isArray(r.missed) ? r.missed.map(Number).filter(Number.isFinite) : []
      };
    }
    return p;
  }

  const examPassed = (p, level) => !!(p.exams[level] && p.exams[level].passedAt);

  // "open" | "premium" (needs Full access) | "previous" (pass the previous exam first)
  function lessonAccess(level, index, progress, isPremium) {
    const i = LEVELS.indexOf(level);
    if (i <= 0) return "open";
    if (!isPremium && index > 0) return "premium";
    return examPassed(progress, LEVELS[i - 1]) ? "open" : "previous";
  }

  function examAccess(level, progress, isPremium) {
    const i = LEVELS.indexOf(level);
    if (i <= 0) return "open";
    if (!isPremium) return "premium";
    return examPassed(progress, LEVELS[i - 1]) ? "open" : "previous";
  }

  function recordLesson(progress, lessonId, score, total, cfg) {
    const s = settings(cfg);
    const e = progress.lessons[lessonId] || { best: 0, passed: false };
    e.best = Math.max(e.best, score);
    if (total > 0 && score >= Math.ceil(total * s.lessonPassRatio)) e.passed = true;
    progress.lessons[lessonId] = e;
    if (progress.resume && progress.resume.lesson === lessonId) progress.resume = null;
    return progress;
  }

  function passMark(cfg) {
    const s = settings(cfg);
    return Math.ceil(s.examSize * s.passRatio);
  }

  function recordExam(progress, level, score, cfg, nowIso) {
    const e = progress.exams[level] || { best: 0, passedAt: "" };
    e.best = Math.max(e.best, score);
    if (score >= passMark(cfg) && !e.passedAt) e.passedAt = String(nowIso || new Date().toISOString());
    progress.exams[level] = e;
    return progress;
  }

  function recordAnswer(progress, itemId, wasRight) {
    const id = Number(itemId);
    if (wasRight && progress.correctIds.indexOf(id) < 0) progress.correctIds.push(id);
    return progress;
  }

  // Exams hold as many true as false statements (when the level allows it), so that
  // answering "True" every time cannot pass.
  function buildExam(items, level, cfg, rng) {
    const s = settings(cfg);
    const list = levelItems(items, cfg)[level] || [];
    if (list.length < s.examSize) return [];
    const trues = shuffle(list.filter((it) => it.correctAnswer === true), rng);
    const falses = shuffle(list.filter((it) => it.correctAnswer === false), rng);
    const wantTrue = Math.min(trues.length, Math.max(Math.ceil(s.examSize / 2), s.examSize - falses.length));
    const picked = trues.slice(0, wantTrue).concat(falses.slice(0, s.examSize - wantTrue));
    return orderCards(picked, s.maxSameAnswerInARow, rng);
  }

  // Today's 5: the same five questions for everyone on a given day.
  function buildDaily(items, dayKey, cfg, size) {
    const s = settings(cfg);
    const n = Math.max(1, Math.floor(Number(size) || 5));
    const list = usable(items).sort(byId);
    if (list.length < n) return [];
    const rng = seededRng("bf-daily-" + String(dayKey || ""));
    return orderCards(shuffle(list, rng).slice(0, n), s.maxSameAnswerInARow, rng);
  }

  // Friend challenge: five Beginner questions, carried in the link with the sender's score.
  // Code format: "1-<id>-<id>-<id>-<id>-<id>-<score>". No account, no server.
  function buildDuel(items, cfg, rng) {
    const s = settings(cfg);
    const pool = levelItems(items, cfg).beginner;
    if (pool.length < DUEL_SIZE) return [];
    return orderCards(shuffle(pool, rng).slice(0, DUEL_SIZE), s.maxSameAnswerInARow, rng);
  }

  function duelCode(cards, score) {
    return ["1"].concat(cards.map((it) => Number(it.id)), [Number(score)]).join("-");
  }

  function parseDuel(items, code, cfg) {
    const m = /^1((?:-\d{1,6}){5})-([0-5])$/.exec(String(code || ""));
    if (!m) return null;
    const ids = m[1].slice(1).split("-").map(Number);
    if (new Set(ids).size !== DUEL_SIZE) return null;
    const pool = new Map(levelItems(items, cfg).beginner.map((it) => [Number(it.id), it]));
    const cards = ids.map((id) => pool.get(id));
    if (cards.some((c) => !c)) return null;
    return { cards, score: Number(m[2]), key: ids.join("-") };
  }

  // One badge per theme: badgeSize different questions of the theme answered right.
  function badges(items, progress, cfg) {
    const s = settings(cfg);
    const right = new Set(progress.correctIds);
    const out = {};
    usable(items).forEach((it) => {
      const theme = themeOf(it);
      if (!theme) return;
      const b = (out[theme] = out[theme] || { theme, count: 0, size: 0 });
      b.size++;
      if (right.has(Number(it.id))) b.count++;
    });
    return Object.keys(out).sort().map((theme) => {
      const b = out[theme];
      const need = Math.min(s.badgeSize, b.size);
      return { theme, count: Math.min(b.count, need), need, earned: b.count >= need };
    });
  }

  // Where the player stands and the one next step.
  // next.kind: "lesson" | "exam" | "paid" | "certificate".
  function homeModel(items, rawProgress, isPremium, cfg) {
    const p = sanitizeProgress(rawProgress);
    const levels = LEVELS.map((level) => {
      const list = lessons(items, level, cfg);
      const done = list.filter((l) => p.lessons[l.id] && p.lessons[l.id].passed).length;
      return {
        level,
        lessons: list,
        total: list.length,
        done,
        passed: examPassed(p, level),
        best: p.exams[level] ? p.exams[level].best : 0,
        current: false
      };
    });
    const target = levels.find((x) => !x.passed) || null;
    let next = { kind: "certificate", level: "", lesson: null, resume: false };
    if (target) {
      target.current = true;
      const lesson = target.lessons.find((l) => !(p.lessons[l.id] && p.lessons[l.id].passed)) || null;
      if (lesson) {
        const access = lessonAccess(target.level, lesson.index, p, isPremium);
        const resume = !!(p.resume && p.resume.lesson === lesson.id);
        next = access === "open"
          ? { kind: "lesson", level: target.level, lesson, resume }
          : { kind: "paid", level: target.level, lesson, resume: false };
      } else {
        next = examAccess(target.level, p, isPremium) === "open"
          ? { kind: "exam", level: target.level, lesson: null, resume: false }
          : { kind: "paid", level: target.level, lesson: null, resume: false };
      }
    }
    const started = levels.some((x) => x.done > 0 || x.best > 0) || !!p.resume;
    return { levels, next, started, premium: !!isPremium };
  }

  const api = {
    LEVELS,
    DEFAULTS,
    settings,
    themeOf,
    levelItems,
    seededRng,
    shuffle,
    longestRun,
    orderCards,
    lessons,
    emptyProgress,
    sanitizeProgress,
    examPassed,
    lessonAccess,
    examAccess,
    recordLesson,
    recordExam,
    recordAnswer,
    passMark,
    buildExam,
    buildDaily,
    buildDuel,
    duelCode,
    parseDuel,
    badges,
    homeModel
  };

  if (typeof module === "object" && module && module.exports) module.exports = api;
  if (root) root.WT_Levels = api;
})(typeof window !== "undefined" ? window : null);
