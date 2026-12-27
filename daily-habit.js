/* Daily habit: a series of days the player came back for today's 5.
   One missed day per week does not break the series, so a busy day costs
   nothing. Everything stays in this browser (localStorage); no server.
   Same logic as in the Pickleball Rules Quiz and Word Traps. */
(() => {
  'use strict';

  const DAY_MS = 86400000;
  const KEEP_DAYS = 60;
  // One missed day is forgiven per rolling week.
  const FORGIVE_EVERY_DAYS = 7;

  function isDayKey(v) {
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  }

  function shiftDay(dayKey, offset) {
    const t = Date.parse(`${dayKey}T00:00:00Z`) + offset * DAY_MS;
    return new Date(t).toISOString().slice(0, 10);
  }

  // days: the day keys (YYYY-MM-DD) when the daily game was played.
  // today: today's day key, in the same calendar the caller used to record.
  function compute(days, today) {
    const played = new Set((Array.isArray(days) ? days : []).filter(isDayKey));
    if (!isDayKey(today)) return { streak: 0, doneToday: false, forgivenThisWeek: false };
    const doneToday = played.has(today);
    let earliest = today;
    played.forEach((d) => {
      if (d < earliest) earliest = d;
    });

    let streak = 0;
    let lastForgiven = null;
    // Today is still open until it is played, so it never counts as missed.
    for (let offset = doneToday ? 0 : 1; offset <= KEEP_DAYS + 7; offset += 1) {
      const key = shiftDay(today, -offset);
      if (key < earliest) break;
      if (played.has(key)) {
        streak += 1;
      } else if (lastForgiven === null || offset - lastForgiven >= FORGIVE_EVERY_DAYS) {
        lastForgiven = offset;
      } else {
        break;
      }
    }
    return {
      streak,
      doneToday,
      forgivenThisWeek: streak > 0 && lastForgiven !== null && lastForgiven < FORGIVE_EVERY_DAYS
    };
  }

  function load(storeKey) {
    try {
      const raw = JSON.parse(window.localStorage.getItem(storeKey) || 'null');
      return Array.isArray(raw && raw.days) ? raw.days.filter(isDayKey) : [];
    } catch (_) {
      return [];
    }
  }

  function read(storeKey, today) {
    return compute(load(storeKey), today);
  }

  function record(storeKey, today) {
    if (!isDayKey(today)) return read(storeKey, today);
    const days = load(storeKey);
    if (days.indexOf(today) === -1) days.push(today);
    days.sort();
    const kept = days.slice(-KEEP_DAYS);
    try {
      window.localStorage.setItem(storeKey, JSON.stringify({ days: kept }));
    } catch (_) {
      /* storage full or blocked: the series just is not kept */
    }
    return compute(kept, today);
  }

  const api = { compute, read, record, shiftDay };
  if (typeof window !== 'undefined') window.WT_DailyHabit = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
