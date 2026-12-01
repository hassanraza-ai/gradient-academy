/*
 * Gradient Academy — pure rules.
 *
 * No DOM, no storage, no timers. Everything here is a function of the dataset
 * and a save object, which is why it can be tested with `node --test` and why
 * the UI cannot invent progress the rules would reject.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Rules = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PLACEHOLDERS = new Set([
    "done", "ok", "okay", "yes", "no", "n/a", "na", "todo", "test", "asdf", "x",
    "finished", "complete", "completed", "proof", "none", "nothing",
  ]);

  const PLEDGE_PHRASE = "I will show my work";
  const PRACTICE_SEGMENT_CAP_MS = 12 * 60 * 60 * 1000;

  const condition = (badge) => badge.condition || {};

  function dayNumber(day) {
    return Math.floor(Date.parse(day + "T00:00:00Z") / 86400000);
  }

  function today(now) {
    const d = now ? new Date(now) : new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDays(day, n) {
    const d = new Date(day + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function profileTarget(data, profileId, concept) {
    const profile = data.profiles.find((p) => p.id === profileId);
    if (!profile) return 0;
    const overrides = profile.overrides || {};
    if (Object.prototype.hasOwnProperty.call(overrides, concept.id)) {
      return Number(overrides[concept.id]) || 0;
    }
    const defaults = profile.defaults || {};
    return Number(defaults[concept.group]) || 0;
  }

  function conceptTarget(data, conceptId, tracks) {
    const concept = data.concepts.find((c) => c.id === conceptId);
    if (!concept) return 0;
    let best = 0;
    for (const track of tracks || []) {
      best = Math.max(best, profileTarget(data, track, concept));
    }
    return best;
  }

  function questTarget(data, project, tracks) {
    let best = 0;
    for (const cid of project.concepts || []) {
      best = Math.max(best, conceptTarget(data, cid, tracks));
    }
    return best;
  }

  function isCoreQuest(data, project, tracks) {
    return questTarget(data, project, tracks) >= 2;
  }

  function actById(data, actId) {
    return data.acts.find((a) => a.id === actId) || null;
  }

  function bossById(data, bossId) {
    return data.bosses.find((b) => b.id === bossId) || null;
  }

  function bossForAct(data, actId) {
    const act = actById(data, actId);
    return act ? bossById(data, act.boss) : null;
  }

  function actProjects(data, actId) {
    return data.projects.filter((p) => p.act === actId);
  }

  function actCoreProjects(data, actId, tracks) {
    return actProjects(data, actId).filter((p) => isCoreQuest(data, p, tracks));
  }

  function actSkipped(data, actId, tracks) {
    return actCoreProjects(data, actId, tracks).length === 0;
  }

  function actCleared(data, save, actId, tracks) {
    const boss = bossForAct(data, actId);
    if (boss && save.bosses && save.bosses[boss.id]) return true;
    return actSkipped(data, actId, tracks);
  }

  function actUnlocked(data, save, actId, tracks) {
    const index = data.acts.findIndex((a) => a.id === actId);
    if (index <= 0) return true;
    const previous = data.acts[index - 1];
    return actCleared(data, save, previous.id, tracks);
  }

  function questDone(save, questId) {
    return Boolean(save.progress && save.progress[questId]);
  }

  /* ------------------------------------------------------------- integrity */

  function pledgeSigned(save) {
    const pledge = save.profile && save.profile.pledge;
    return Boolean(pledge && pledge.at && pledge.phrase);
  }

  /** Minimum real practice in minutes. Falls back to the low end of `est`. */
  function minMinutes(project) {
    const explicit = Number(project.min_minutes);
    if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit);
    const est = String(project.est || "");
    const range = est.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*h/i);
    if (range) return Math.round(Number(range[1]) * 60);
    const single = est.match(/(\d+(?:\.\d+)?)\s*h/i);
    if (single) return Math.round(Number(single[1]) * 60);
    return 60;
  }

  function taskMarks(save, questId) {
    const marks = save.tasks && save.tasks[questId];
    return Array.isArray(marks) ? marks : [];
  }

  function tasksDone(data, save, questId) {
    const project = data.projects.find((p) => p.id === questId);
    const tasks = (project && project.tasks) || [];
    if (!tasks.length) return false;
    const marks = taskMarks(save, questId);
    return tasks.every((task, index) => Boolean(marks[index]));
  }

  function practiceMs(save, questId, now) {
    const record = save.practice && save.practice[questId];
    if (!record) return 0;
    const base = Number(record.ms) || 0;
    if (!record.running || !(Number(record.last) > 0)) return base;
    const elapsed = Math.min(PRACTICE_SEGMENT_CAP_MS, Math.max(0, (now == null ? Date.now() : now) - Number(record.last)));
    return base + elapsed;
  }

  function startPractice(save, questId, now) {
    save.practice = save.practice || {};
    const record = save.practice[questId] || { ms: 0, running: false, last: 0 };
    if (!record.running) {
      record.running = true;
      record.last = now == null ? Date.now() : now;
    }
    save.practice[questId] = record;
    return record;
  }

  function pausePractice(save, questId, now) {
    save.practice = save.practice || {};
    const at = now == null ? Date.now() : now;
    const record = save.practice[questId] || { ms: 0, running: false, last: 0 };
    record.ms = practiceMs(save, questId, at);
    record.running = false;
    record.last = 0;
    save.practice[questId] = record;
    return record;
  }

  /**
   * The single gate every completion goes through. The UI uses this to explain
   * the next unmet requirement, and completeQuest/clearBoss use it to refuse.
   */
  function completionState(data, save, project, tracks, now) {
    if (!project) return { ok: false, reason: "unknown", remainingMs: 0 };
    if (questDone(save, project.id)) return { ok: false, reason: "already", remainingMs: 0 };
    if (!pledgeSigned(save)) return { ok: false, reason: "pledge", remainingMs: 0 };
    if (!actUnlocked(data, save, project.act, tracks)) return { ok: false, reason: "locked", remainingMs: 0 };
    const tasks = project.tasks || [];
    if (!tasks.length) return { ok: false, reason: "no-tasks", remainingMs: 0 };
    const marks = taskMarks(save, project.id);
    const missing = tasks.filter((task, index) => !marks[index]).length;
    if (missing) return { ok: false, reason: "tasks", missingTasks: missing, remainingMs: 0 };
    const need = minMinutes(project) * 60000;
    const served = practiceMs(save, project.id, now);
    if (served < need) return { ok: false, reason: "time", remainingMs: need - served, servedMs: served, needMs: need };
    return { ok: true, reason: "ready", servedMs: served, needMs: need };
  }

  function questAvailable(data, save, project, tracks) {
    return (
      !questDone(save, project.id) &&
      actUnlocked(data, save, project.act, tracks)
    );
  }

  function bossAvailable(data, save, boss, tracks) {
    if (!boss || (save.bosses && save.bosses[boss.id])) return false;
    if (!actUnlocked(data, save, boss.act, tracks)) return false;
    const core = actCoreProjects(data, boss.act, tracks);
    if (core.length === 0) return false;
    return core.every((p) => questDone(save, p.id));
  }

  function nextQuest(data, save, tracks) {
    for (const act of data.acts) {
      if (!actUnlocked(data, save, act.id, tracks)) break;
      if (actCleared(data, save, act.id, tracks)) continue;
      for (const project of actCoreProjects(data, act.id, tracks)) {
        if (!questDone(save, project.id)) return project;
      }
    }
    return null;
  }

  function pendingBoss(data, save, tracks) {
    for (const act of data.acts) {
      if (!actUnlocked(data, save, act.id, tracks)) break;
      const boss = bossForAct(data, act.id);
      if (bossAvailable(data, save, boss, tracks)) return boss;
    }
    return null;
  }

  function totalXP(data, save) {
    let xp = 0;
    for (const project of data.projects) {
      if (questDone(save, project.id)) xp += project.xp || 0;
    }
    for (const boss of data.bosses) {
      if (save.bosses && save.bosses[boss.id]) xp += boss.xp || 0;
    }
    return xp;
  }

  function rankFor(xp, ranks) {
    let current = ranks[0] || { xp: 0, title: "Intern" };
    let next = null;
    for (const rank of ranks) {
      if (xp >= rank.xp) current = rank;
      else if (!next) next = rank;
    }
    return { current, next };
  }

  function actProgress(data, save, actId, tracks) {
    const core = actCoreProjects(data, actId, tracks);
    const done = core.filter((p) => questDone(save, p.id)).length;
    const boss = bossForAct(data, actId);
    return {
      done,
      total: core.length,
      skipped: core.length === 0,
      bossCleared: Boolean(boss && save.bosses && save.bosses[boss.id]),
    };
  }

  function masteryLevel(save, conceptId) {
    const entry = save.mastery && save.mastery[conceptId];
    return entry && Number(entry.level) ? Number(entry.level) : 0;
  }

  function coverage(data, save, tracks) {
    let targeted = 0;
    let reached = 0;
    const byGroup = {};
    for (const concept of data.concepts) {
      const target = conceptTarget(data, concept.id, tracks);
      const level = masteryLevel(save, concept.id);
      if (!byGroup[concept.group]) byGroup[concept.group] = { targeted: 0, reached: 0 };
      if (target > 0) {
        targeted += 1;
        byGroup[concept.group].targeted += 1;
        if (level >= target) {
          reached += 1;
          byGroup[concept.group].reached += 1;
        }
      }
    }
    const pct = targeted ? Math.round((reached / targeted) * 100) : 0;
    return { targeted, reached, pct, byGroup };
  }

  function masteryCount(data, save, tracks) {
    let count = 0;
    for (const concept of data.concepts) {
      const target = conceptTarget(data, concept.id, tracks);
      if (target > 0 && masteryLevel(save, concept.id) >= target) count += 1;
    }
    return count;
  }

  function badgesEarned(data, save, tracks) {
    const done = Object.keys(save.progress || {});
    const bosses = Object.keys(save.bosses || {});
    const xp = totalXP(data, save);
    const best = (save.streak && save.streak.best) || 0;
    const hours = Number(save.hours) || 0;
    const mastery = masteryCount(data, save, tracks);
    const earned = [];
    for (const badge of data.badges) {
      const c = condition(badge);
      let ok = false;
      if (c.type === "quest-count") ok = done.length >= c.value;
      else if (c.type === "quest-ids") ok = c.value.every((id) => done.includes(id));
      else if (c.type === "boss") ok = bosses.includes(c.value);
      else if (c.type === "boss-count") ok = bosses.length >= c.value;
      else if (c.type === "streak") ok = best >= c.value;
      else if (c.type === "hours") ok = hours >= c.value;
      else if (c.type === "xp") ok = xp >= c.value;
      else if (c.type === "mastery-count") ok = mastery >= c.value;
      if (ok) earned.push(badge.id);
    }
    return earned;
  }

  function syncBadges(data, save, tracks) {
    const have = new Set(save.badges || []);
    const earned = badgesEarned(data, save, tracks);
    const fresh = earned.filter((id) => !have.has(id));
    save.badges = earned;
    return fresh;
  }

  function validateProof(text) {
    const proof = String(text || "").trim();
    if (!proof) return "Proof must be at least 12 characters, not a placeholder.";
    if (PLACEHOLDERS.has(proof.toLowerCase())) return "That is a placeholder, not a proof.";
    if (proof.length < 12) return "Proof must be at least 12 characters, not a placeholder.";
    if (proof.split(/\s+/).length < 3) return "Proof needs at least three words: what you ran and what it produced.";
    return null;
  }

  function touchStreak(streak, day) {
    const s = streak || { current: 0, best: 0, last: null };
    if (s.last === day) return { current: s.current || 0, best: s.best || 0, last: day };
    let current;
    if (!s.last) {
      current = 1;
    } else {
      const delta = dayNumber(day) - dayNumber(s.last);
      if (delta <= 0) return { current: s.current || 0, best: s.best || 0, last: s.last };
      current = delta === 1 ? (s.current || 0) + 1 : 1;
    }
    return { current, best: Math.max(s.best || 0, current), last: day };
  }

  function completeQuest(data, save, questId, declaration, tracks, now, note) {
    const project = data.projects.find((p) => p.id === questId);
    if (!project) return { ok: false, error: `Unknown quest ${questId}.` };
    if (questDone(save, questId)) return { ok: false, error: `${questId} is already signed off.` };
    if (!pledgeSigned(save)) return { ok: false, error: "Sign the honesty pledge before banking any quest." };
    if (!actUnlocked(data, save, project.act, tracks)) {
      return { ok: false, error: `${questId} is locked: clear the previous role review first.` };
    }
    const tasks = project.tasks || [];
    if (!tasks.length) return { ok: false, error: `${questId} has no task checklist yet; the content upgrade is incomplete.` };
    if (!tasksDone(data, save, questId)) {
      return { ok: false, error: "Tick every task before you sign off." };
    }
    const need = minMinutes(project) * 60000;
    const served = practiceMs(save, questId, now);
    if (served < need) {
      const left = Math.ceil((need - served) / 60000);
      return { ok: false, error: `Minimum practice is ${minMinutes(project)} min; ${left} min left on the timer.` };
    }
    const text = String(declaration || "").trim();
    if (!text) return { ok: false, error: "Say the completion sentence out loud, then tick the box." };
    const day = today(now);
    const entry = { at: day, declaration: text.slice(0, 2000) };
    const cleanedNote = String(note || "").trim();
    if (cleanedNote) entry.note = cleanedNote.slice(0, 1000);
    save.progress[questId] = entry;
    pausePractice(save, questId, now);
    save.streak = touchStreak(save.streak, day);
    const badges = syncBadges(data, save, tracks);
    return { ok: true, xp: project.xp, badges, day };
  }

  function clearBoss(data, save, bossId, declaration, tracks, now, note) {
    const boss = bossById(data, bossId);
    if (!boss) return { ok: false, error: `Unknown review ${bossId}.` };
    if (save.bosses && save.bosses[bossId]) return { ok: false, error: `${bossId} is already cleared.` };
    if (!pledgeSigned(save)) return { ok: false, error: "Sign the honesty pledge before clearing a review." };
    if (!bossAvailable(data, save, boss, tracks)) {
      return { ok: false, error: `${bossId} is locked: sign off the act's core quests first.` };
    }
    const text = String(declaration || "").trim();
    if (!text) return { ok: false, error: "Say the review sentence out loud, then tick the box." };
    const day = today(now);
    const entry = { at: day, declaration: text.slice(0, 2000) };
    const cleanedNote = String(note || "").trim();
    if (cleanedNote) entry.note = cleanedNote.slice(0, 1000);
    save.bosses[bossId] = entry;
    save.streak = touchStreak(save.streak, day);
    const badges = syncBadges(data, save, tracks);
    return { ok: true, xp: boss.xp, badges, day };
  }

  function logSession(save, hours, note, day, now) {
    const value = Number(hours);
    if (!(value > 0 && value <= 16)) return { ok: false, error: "Hours must be between 0 and 16." };
    const when = day || today(now);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(when)) return { ok: false, error: "Date must be YYYY-MM-DD." };
    save.hours = Math.round((Number(save.hours) + value) * 100) / 100;
    save.log = save.log || [];
    save.log.push({ day: when, hours: value, note: String(note || "").trim() });
    save.streak = touchStreak(save.streak, when);
    return { ok: true, day: when };
  }

  function streakStrip(save, days, now) {
    const active = new Set((save.log || []).map((entry) => entry.day));
    for (const entry of Object.values(save.progress || {})) if (entry.at) active.add(entry.at);
    for (const entry of Object.values(save.bosses || {})) if (entry.at) active.add(entry.at);
    const end = today(now);
    const out = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const day = addDays(end, -i);
      out.push({ day, active: active.has(day) });
    }
    return out;
  }

  return {
    addDays,
    actById,
    actCleared,
    actCoreProjects,
    actProgress,
    actProjects,
    actSkipped,
    actUnlocked,
    badgesEarned,
    bossAvailable,
    bossById,
    bossForAct,
    clearBoss,
    completeQuest,
    completionState,
    conceptTarget,
    coverage,
    isCoreQuest,
    logSession,
    masteryCount,
    masteryLevel,
    minMinutes,
    nextQuest,
    pausePractice,
    pendingBoss,
    pledgeSigned,
    practiceMs,
    profileTarget,
    questAvailable,
    questDone,
    questTarget,
    rankFor,
    startPractice,
    streakStrip,
    syncBadges,
    taskMarks,
    tasksDone,
    today,
    totalXP,
    touchStreak,
    validateProof,
    PLEDGE_PHRASE,
  };
});
