"use strict";

// Same free and paid choices as the Pickleball Rules Quiz.
const {
  createWindowLike,
  loadBrowserScript
} = require("./helpers/browser-loader");

function load() {
  const win = createWindowLike({ open: () => {} });
  ["config.js", "levels-logic.js", "storage.js", "ui.js"].forEach((file) =>
    loadBrowserScript(file, { window: win })
  );
  return win;
}

function open(win) {
  const storage = new win.WT_StorageManager(win.WT_CONFIG);
  storage.init();
  return storage;
}

function home(win, ep) {
  return win.WT_UI.prototype._renderLanding.call({
    config: win.WT_CONFIG,
    wording: win.WT_WORDING,
    storage: {
      isPremium: () => false,
      getRunsBalance: () => 2,
      getCounters: () => ({ runCompletes: 0, runStarts: 0 }),
      getEarlyPriceState: () => ep
    },
    _nav: {},
    _runtime: { contentItems: [], contentTotal: 0 }
  });
}

describe("free games and offer", () => {
  it("gives one extra free game for sharing, once, and keeps it after a reload", () => {
    const win = load();
    const storage = open(win);
    storage.consumeRunOrBlock();
    storage.consumeRunOrBlock();
    expect(storage.getRunsBalance()).toBe(0);

    const ui = { config: win.WT_CONFIG, storage, _runtime: {} };
    const eligible = () =>
      win.WT_UI.prototype.isShareBonusEligible.call(ui) === true;
    expect(eligible()).toBe(true);
    expect(storage.grantShareBonus().ok).toBe(true);
    expect(eligible()).toBe(false);
    expect(storage.grantShareBonus().reason).toBe("ALREADY");

    const again = open(win);
    expect(again.getRunsBalance()).toBe(1);
    expect(again.consumeRunOrBlock().ok).toBe(true);
    expect(open(win).getRunsBalance()).toBe(0);
  });

  it("shows the price on the home offer", () => {
    const win = load();
    const before = home(win, {
      phase: "STANDARD",
      remainingMs: 0,
      startedAt: 0
    });
    expect(before).toContain("$4.99");
    expect(before).toContain("for 15 min, then $6.99.");

    const after = home(win, {
      phase: "STANDARD",
      remainingMs: 0,
      startedAt: 1
    });
    expect(after).toContain("$6.99");
    expect(after).not.toContain("$4.99");
  });

  it("has paywall wording about the levels", () => {
    const pay = load().WT_WORDING.paywall;
    expect(pay.payOnceLine).toBe("Pay once. No subscription.");
    expect(pay.pathHeadline.length > 0).toBe(true);
  });
});
