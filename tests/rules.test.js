"use strict";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const R = require("../app/rules.js");
const S = require("../app/store.js");
const { makeData, clone } = require("./fixtures.js");

const TRACKS = ["eng"];
const PROOF = "Ran make test; 27 passed.";
// Local noon keeps the calendar day stable in every timezone.
const DAY1 = new Date(2026, 2, 1, 12, 0, 0);
const DAY2 = new Date(2026, 2, 2, 12, 0, 0);

function fresh(data) {
  return S.defaultSave(data, "Tester", TRACKS);
}

function sign(save) {
  save.profile.pledge = { version: 2, at: "2026-03-01", phrase: R.PLEDGE_PHRASE };
  return save;
}

function ready(data, save, id, day) {
  sign(save);
  const project = data.projects.find((p) => p.id === id);
  save.tasks[id] = project.tasks.map(() => R.today(day || DAY1));
  save.practice[id] = { ms: R.minMinutes(project) * 60000, running: false, last: 0 };
  return save;
}

function finish(data, save, id, day) {
  const project = data.projects.find((p) => p.id === id);
  if (!project) return R.completeQuest(data, save, id, `${PROOF} ${id}`, TRACKS, day || DAY1);
  ready(data, save, id, day);
  return R.completeQuest(data, save, id, `${PROOF} ${id}`, TRACKS, day || DAY1);
}

describe("proof validation", () => {
  test("rejects empty, tiny, and placeholder proofs", () => {
    assert.match(R.validateProof(""), /at least 12 characters/);
    assert.match(R.validateProof("TODO"), /placeholder/);
    assert.match(R.validateProof("done"), /placeholder/);
    assert.match(R.validateProof("  N/A  "), /placeholder/);
    assert.match(R.validateProof("abcdefghijklm"), /three words/);
  });

  test("rejects a placeholder phrase that is long enough", () => {
    assert.match(R.validateProof("Completed successfully"), /three words/);
  });

  test("accepts a concrete three-word proof", () => {
    assert.equal(R.validateProof(PROOF), null);
    assert.equal(R.validateProof("one two three"), null);
  });
});

describe("concept targets", () => {
  const data = makeData();

  test("group defaults and per-concept overrides resolve per profile", () => {
    const c1 = data.concepts.find((c) => c.id === "c1");
    const c9 = data.concepts.find((c) => c.id === "c9");
    assert.equal(R.profileTarget(data, "eng", c1), 2);
    assert.equal(R.profileTarget(data, "eng", c9), 0);
    assert.equal(R.profileTarget(data, "missing", c1), 0);
  });

  test("a quest target is the strongest concept it forces", () => {
    const p1 = data.projects.find((p) => p.id === "P1");
    const e1 = data.projects.find((p) => p.id === "E1");
    assert.equal(R.questTarget(data, p1, TRACKS), 2);
    assert.equal(R.questTarget(data, e1, TRACKS), 0);
    assert.equal(R.isCoreQuest(data, p1, TRACKS), true);
    assert.equal(R.isCoreQuest(data, e1, TRACKS), false);
  });

  test("no tracks means no targets and no core quests", () => {
    const p1 = data.projects.find((p) => p.id === "P1");
    assert.equal(R.conceptTarget(data, "c1", []), 0);
    assert.equal(R.isCoreQuest(data, p1, []), false);
  });
});

describe("act gating", () => {
  test("acts unlock only when the previous boss is cleared", () => {
    const data = makeData();
    const save = fresh(data);

    assert.equal(R.actUnlocked(data, save, 0, TRACKS), true);
    assert.equal(R.actUnlocked(data, save, 1, TRACKS), false);

    finish(data, save, "P1");
    finish(data, save, "P2");
    assert.equal(R.actCleared(data, save, 0, TRACKS), false);
    assert.equal(R.actUnlocked(data, save, 1, TRACKS), false);

    const boss = R.bossForAct(data, 0);
    assert.equal(R.bossAvailable(data, save, boss, TRACKS), true);
    const result = R.clearBoss(data, save, "B0", "Clone, run, output pasted.", TRACKS, DAY1);
    assert.equal(result.ok, true);
    assert.equal(R.actCleared(data, save, 0, TRACKS), true);
    assert.equal(R.actUnlocked(data, save, 1, TRACKS), true);
  });

  test("electives never gate a boss", () => {
    const data = makeData();
    const save = fresh(data);
    assert.deepEqual(
      R.actCoreProjects(data, 0, TRACKS).map((p) => p.id),
      ["P1", "P2"]
    );
    finish(data, save, "P1");
    finish(data, save, "P2");
    assert.equal(R.questDone(save, "E1"), false);
    assert.equal(R.bossAvailable(data, save, R.bossForAct(data, 0), TRACKS), true);
  });

  test("an act with no core quests is skipped and does not block the next act", () => {
    const data = makeData();
    data.profiles[0].defaults = { G: 0 };
    data.profiles[0].overrides = {};
    const save = fresh(data);

    assert.equal(R.actSkipped(data, 0, TRACKS), true);
    assert.equal(R.actCleared(data, save, 0, TRACKS), true);
    assert.equal(R.actUnlocked(data, save, 1, TRACKS), true);
    assert.equal(R.nextQuest(data, save, TRACKS), null);
    assert.equal(R.pendingBoss(data, save, TRACKS), null);
  });

  test("pendingBoss surfaces the open review and nextQuest waits behind it", () => {
    const data = makeData();
    const save = fresh(data);
    assert.equal(R.nextQuest(data, save, TRACKS).id, "P1");
    assert.equal(R.pendingBoss(data, save, TRACKS), null);

    finish(data, save, "P1");
    assert.equal(R.nextQuest(data, save, TRACKS).id, "P2");

    finish(data, save, "P2");
    assert.equal(R.nextQuest(data, save, TRACKS), null);
    assert.equal(R.pendingBoss(data, save, TRACKS).id, "B0");

    R.clearBoss(data, save, "B0", "Clone, run, output pasted.", TRACKS, DAY1);
    assert.equal(R.nextQuest(data, save, TRACKS).id, "P3");
    assert.equal(R.questAvailable(data, save, data.projects.find((p) => p.id === "P3"), TRACKS), true);
  });
});

describe("completing work", () => {
  test("the gate order is pledge, tasks, time, then a spoken declaration", () => {
    const data = makeData();
    const save = fresh(data);

    const unsigned = R.completeQuest(data, save, "P1", `${PROOF} P1`, TRACKS, DAY1);
    assert.equal(unsigned.ok, false);
    assert.match(unsigned.error, /pledge/);

    sign(save);
    const noTasks = R.completeQuest(data, save, "P1", `${PROOF} P1`, TRACKS, DAY1);
    assert.equal(noTasks.ok, false);
    assert.match(noTasks.error, /Tick every task/);

    save.tasks.P1 = data.projects.find((p) => p.id === "P1").tasks.map(() => R.today(DAY1));
    const noTime = R.completeQuest(data, save, "P1", `${PROOF} P1`, TRACKS, DAY1);
    assert.equal(noTime.ok, false);
    assert.match(noTime.error, /Minimum practice/);

    save.practice.P1 = { ms: R.minMinutes(data.projects.find((p) => p.id === "P1")) * 60000, running: false, last: 0 };
    const blank = R.completeQuest(data, save, "P1", "", TRACKS, DAY1);
    assert.equal(blank.ok, false);
    assert.match(blank.error, /out loud/);

    const ok = R.completeQuest(data, save, "P1", `${PROOF} P1`, TRACKS, DAY1);
    assert.equal(ok.ok, true);
    assert.equal(ok.xp, 10);
    assert.equal(ok.day, "2026-03-01");
    assert.equal(save.progress.P1.declaration, `${PROOF} P1`);

    const again = finish(data, save, "P1");
    assert.equal(again.ok, false);
    assert.match(again.error, /already signed off/);

    const locked = finish(data, save, "P3");
    assert.equal(locked.ok, false);
    assert.match(locked.error, /locked/);

    const unknown = finish(data, save, "NOPE");
    assert.equal(unknown.ok, false);
    assert.match(unknown.error, /Unknown quest/);
  });

  test("a boss cannot be cleared before its core quests", () => {
    const data = makeData();
    const save = fresh(data);
    sign(save);
    const early = R.clearBoss(data, save, "B0", "Clone, run, output pasted.", TRACKS, DAY1);
    assert.equal(early.ok, false);
    assert.match(early.error, /locked/);
  });

  test("XP comes only from proofs and bosses", () => {
    const data = makeData();
    const save = fresh(data);
    assert.equal(R.totalXP(data, save), 0);

    finish(data, save, "P1");
    assert.equal(R.totalXP(data, save), 10);

    R.logSession(save, 4, "Read a chapter", "2026-03-01");
    assert.equal(R.totalXP(data, save), 10, "sessions award no XP");
  });
});

describe("ranks", () => {
  const data = makeData();

  test("rank boundaries are inclusive at the threshold", () => {
    assert.equal(R.rankFor(0, data.ranks).current.title, "Intern");
    assert.equal(R.rankFor(19, data.ranks).current.title, "Intern");
    assert.equal(R.rankFor(19, data.ranks).next.title, "Apprentice");
    assert.equal(R.rankFor(20, data.ranks).current.title, "Apprentice");
    assert.equal(R.rankFor(44, data.ranks).next.title, "Engineer");
    assert.equal(R.rankFor(45, data.ranks).current.title, "Engineer");
    assert.equal(R.rankFor(999, data.ranks).next, null);
  });
});

describe("streaks and sessions", () => {
  test("streaks advance one day at a time and reset after a gap", () => {
    let streak = R.touchStreak(null, "2026-03-01");
    assert.deepEqual(streak, { current: 1, best: 1, last: "2026-03-01" });

    streak = R.touchStreak(streak, "2026-03-01");
    assert.equal(streak.current, 1, "same day is idempotent");

    streak = R.touchStreak(streak, "2026-03-02");
    assert.deepEqual(streak, { current: 2, best: 2, last: "2026-03-02" });

    streak = R.touchStreak(streak, "2026-03-06");
    assert.equal(streak.current, 1);
    assert.equal(streak.best, 2, "the best streak is not lost");

    streak = R.touchStreak(streak, "2026-03-05");
    assert.equal(streak.last, "2026-03-06", "time does not run backwards");
  });

  test("session hours are validated, accumulated, and dated", () => {
    const data = makeData();
    const save = fresh(data);

    assert.equal(R.logSession(save, 0, "", "2026-03-01").ok, false);
    assert.equal(R.logSession(save, 17, "", "2026-03-01").ok, false);
    assert.equal(R.logSession(save, "abc", "", "2026-03-01").ok, false);
    assert.equal(R.logSession(save, 1, "", "2026-3-1").ok, false);

    assert.equal(R.logSession(save, 1.5, "First", "2026-03-01").ok, true);
    assert.equal(R.logSession(save, 2.25, "Second", "2026-03-02").ok, true);
    assert.equal(save.hours, 3.75);
    assert.equal(save.log.length, 2);
    assert.equal(save.streak.current, 2);
  });

  test("the strip shows seven days ending today with activity marked", () => {
    const data = makeData();
    const save = fresh(data);
    R.logSession(save, 1, "Worked", R.today(DAY1));

    const strip = R.streakStrip(save, 7, DAY1);
    assert.equal(strip.length, 7);
    assert.equal(strip[6].day, "2026-03-01");
    assert.equal(strip[6].active, true);
    assert.equal(strip[0].active, false);
  });
});

describe("coverage and mastery", () => {
  test("coverage counts only targeted concepts and tracks groups", () => {
    const data = makeData();
    const save = fresh(data);

    let cov = R.coverage(data, save, TRACKS);
    assert.equal(cov.targeted, 3, "c9 has target zero");
    assert.equal(cov.reached, 0);
    assert.equal(cov.pct, 0);
    assert.equal(cov.byGroup.G.targeted, 3);

    save.mastery.c1 = { level: 2 };
    cov = R.coverage(data, save, TRACKS);
    assert.equal(cov.reached, 1);
    assert.equal(cov.byGroup.G.reached, 1);
    assert.equal(R.masteryCount(data, save, TRACKS), 1);

    save.mastery.c1.level = 1;
    assert.equal(R.coverage(data, save, TRACKS).reached, 0);
    assert.equal(R.masteryLevel(save, "c1"), 1);
    assert.equal(R.masteryLevel(save, "missing"), 0);
  });
});

describe("badges", () => {
  test("conditions read proofs, bosses, hours, streaks, XP, and mastery", () => {
    const data = makeData();
    const save = fresh(data);

    finish(data, save, "P1");
    assert.ok(!R.badgesEarned(data, save, TRACKS).includes("q2"));

    finish(data, save, "P2");
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("q2"));
    assert.ok(!R.badgesEarned(data, save, TRACKS).includes("mix"));

    finish(data, save, "E1");
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("mix"));

    R.clearBoss(data, save, "B0", "Clone, run, output pasted.", TRACKS, DAY1);
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("b0"));
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("xp30"));

    save.hours = 5;
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("hours5"));

    save.streak = { current: 2, best: 2, last: "2026-03-02" };
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("streak2"));

    save.mastery.c1 = { level: 2 };
    assert.ok(R.badgesEarned(data, save, TRACKS).includes("mastery1"));
  });

  test("syncBadges records newly earned ids and is idempotent", () => {
    const data = makeData();
    const save = fresh(data);
    finish(data, save, "P1");
    assert.equal(save.badges.includes("q2"), false);

    finish(data, save, "P2");
    assert.ok(save.badges.includes("q2"), "completion syncs automatically");
    assert.deepEqual(R.syncBadges(data, save, TRACKS), [], "nothing new the second time");

    save.badges = [];
    assert.deepEqual(R.syncBadges(data, save, TRACKS), ["q2"], "a lost badge list is rebuilt");
  });
});
