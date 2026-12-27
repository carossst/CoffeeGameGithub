"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {
  createWindowLike,
  loadBrowserScript
} = require("./helpers/browser-loader");

const root = path.resolve(__dirname, "..");
const content = JSON.parse(
  fs.readFileSync(path.join(root, "content.json"), "utf8")
);
const items = content.items;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function load(files) {
  const win = createWindowLike({});
  for (const file of files) loadBrowserScript(file, { window: win });
  return win;
}

function logic() {
  const win = load(["config.js", "levels-logic.js"]);
  return { api: win.WT_Levels, cfg: win.WT_CONFIG };
}

// Loads the levels page on a link with a fake DOM, and returns ways to press its buttons.
async function openPage(search, saved) {
  let onClick;
  const app = {
    innerHTML: "",
    focus() {},
    addEventListener: (type, fn) => (onClick = fn)
  };
  const win = createWindowLike({
    navigator: { clipboard: { writeText: async () => {} } },
    location: { hostname: "localhost", search },
    scrollTo() {},
    fetch: async () => ({ ok: true, json: async () => content })
  });
  const document = {
    body: { classList: { toggle() {} } },
    getElementById: (id) => (id === "wt-levels-app" ? app : null)
  };
  for (const file of ["config.js", "levels-logic.js", "daily-habit.js"])
    loadBrowserScript(file, { window: win, document });
  for (const [key, value] of Object.entries(saved || {}))
    win.localStorage.setItem(key, JSON.stringify(value));
  loadBrowserScript("levels.js", { window: win, document });
  await flush();
  const click = async (attributes) => {
    const target = {
      hasAttribute: (n) => n in attributes,
      getAttribute: (n) => (n in attributes ? attributes[n] : null)
    };
    onClick({ target: { closest: () => target } });
    await flush();
  };
  const press = (action, arg) =>
    click({ "data-lv-action": action, "data-lv-arg": arg || "" });
  // Answers every card right, reading the answers from the set being played.
  const play = async (cards) => {
    for (const card of cards) {
      await click({ "data-lv-answer": String(card.correctAnswer) });
      await press("next");
    }
  };
  return { app, win, press, play };
}

describe("three levels", () => {
  it("puts every question in exactly one level and one lesson", () => {
    const { api, cfg } = logic();
    const ids = api.LEVELS.flatMap((level) =>
      api.lessons(items, level, cfg).flatMap((l) => l.cards.map((c) => c.id))
    );
    expect(ids).toHaveLength(items.length);
    expect(new Set(ids).size).toBe(items.length);
  });

  it("keeps lessons short, with answers never three times in a row", () => {
    const { api, cfg } = logic();
    for (const level of api.LEVELS)
      for (const lesson of api.lessons(items, level, cfg)) {
        expect(lesson.cards.length).toBeGreaterThanOrEqual(6);
        expect(lesson.cards.length).toBeLessThanOrEqual(11);
        expect(api.longestRun(lesson.cards)).toBeLessThanOrEqual(2);
      }
  });

  it("gives Beginner free, one lesson of the next levels, and asks Full access after", () => {
    const { api } = logic();
    const p = api.emptyProgress();
    expect(api.lessonAccess("beginner", 3, p, false)).toBe("open");
    expect(api.lessonAccess("intermediate", 0, p, false)).toBe("previous");
    expect(api.lessonAccess("intermediate", 1, p, false)).toBe("premium");
    api.recordExam(p, "beginner", 16, {}, "2026-12-27T00:00:00Z");
    expect(api.lessonAccess("intermediate", 0, p, false)).toBe("open");
    expect(api.examAccess("intermediate", p, false)).toBe("premium");
    expect(api.examAccess("intermediate", p, true)).toBe("open");
    expect(api.examAccess("advanced", p, true)).toBe("previous");
  });

  it("leads from the first lesson to the exam, then to the next level", () => {
    const { api, cfg } = logic();
    const p = api.emptyProgress();
    expect(api.homeModel(items, p, false, cfg).next.lesson.id).toBe(
      "beginner-1"
    );
    for (const l of api.lessons(items, "beginner", cfg))
      api.recordLesson(p, l.id, l.cards.length, l.cards.length, cfg);
    expect(api.homeModel(items, p, false, cfg).next.kind).toBe("exam");
    api.recordExam(p, "beginner", 20, cfg, "2026-12-27T00:00:00Z");
    const after = api.homeModel(items, p, false, cfg).next;
    expect(after.lesson.id).toBe("intermediate-1");
  });
});

describe("levels page", () => {
  it("passes a lesson and offers the next one", async () => {
    const { api, cfg } = logic();
    const lesson = api.lessons(items, "beginner", cfg)[0];
    const page = await openPage("?start=lesson&lesson=beginner-1");
    await page.play(lesson.cards);
    expect(page.app.innerHTML).toContain("One more lesson. Well done.");
    expect(page.app.innerHTML).toContain('data-lv-arg="beginner-2"');
    const saved = JSON.parse(page.win.localStorage.getItem("bf_levels_v1"));
    expect(saved.lessons["beginner-1"].passed).toBe(true);
    expect(saved.resume).toBeNull();
  });

  it("resumes a lesson left half way", async () => {
    const page = await openPage("?start=lesson&lesson=beginner-1", {
      bf_levels_v1: {
        resume: { lesson: "beginner-1", index: 3, score: 3, missed: [] }
      }
    });
    expect(page.app.innerHTML).toContain("4 of ");
  });

  it("does not open a paid lesson without Full access", async () => {
    const page = await openPage("?start=lesson&lesson=intermediate-2");
    expect(page.app.innerHTML).toContain("Unlock with Full access");
    expect(page.app.innerHTML).not.toContain("data-lv-answer");
  });

  it("plays a friend challenge and keeps the first try", async () => {
    const { api, cfg } = logic();
    const cards = api.buildDuel(items, cfg);
    const code = api.duelCode(cards, 3);
    const page = await openPage("?duel=" + code);
    expect(page.app.innerHTML).toContain("Score to beat: 3/5");
    await page.press("duel-accept");
    await page.play(cards);
    expect(page.app.innerHTML).toContain("You win!");
    const again = await openPage("?duel=" + code, {
      "coffee_quiz_v1:duels": {
        [cards.map((c) => c.id).join("-")]: { mine: 1, own: false }
      }
    });
    expect(again.app.innerHTML).toContain("Your first score counts.");
    const bad = await openPage("?duel=nope");
    expect(bad.app.innerHTML).toContain("This challenge link does not work.");
  });

  it("gives a badge after five right answers in a theme", () => {
    const { api, cfg } = logic();
    const p = api.emptyProgress();
    const theme = api.themeOf(items[0]);
    items
      .filter((it) => api.themeOf(it) === theme)
      .slice(0, 5)
      .forEach((it) => api.recordAnswer(p, it.id, true));
    const badge = api.badges(items, p, cfg).find((b) => b.theme === theme);
    expect(badge.earned).toBe(true);
  });
});

describe("levels home", () => {
  function home(progress, premium, runs) {
    const win = load([
      "config.js",
      "levels-logic.js",
      "daily-habit.js",
      "ui.js"
    ]);
    if (progress)
      win.localStorage.setItem("bf_levels_v1", JSON.stringify(progress));
    return win.WT_UI.prototype._renderLanding.call({
      config: win.WT_CONFIG,
      wording: win.WT_WORDING,
      storage: {
        isPremium: () => premium === true,
        getRunsBalance: () => 2,
        getCounters: () => ({ runCompletes: runs || 0, runStarts: runs || 0 })
      },
      _nav: {},
      _runtime: { contentItems: items, contentTotal: items.length }
    });
  }

  it("shows one main button and keeps the rest in the sheet", () => {
    const html = home();
    expect(html).toContain("Start the Beginner level");
    expect(html.match(/wt-btn--primary/g)).toHaveLength(1);
    expect(html).toContain('popovertarget="wt-more"');
    expect(html).toContain('data-levels-query="start=duel"');
    // The daily five waits for a first finished game.
    expect(html).not.toContain('data-levels-query="start=daily"');
    expect(home(null, false, 1)).toContain('data-levels-query="start=daily"');
    expect(html).toContain('data-action="start-run"');
    expect(html.match(/class="wt-road__item/g)).toHaveLength(3);
  });
});
