"use strict";

/*
 * Integration tests run against the artifact a learner actually opens:
 * index.html. If the build has not run, these tests fail loudly on purpose.
 */
const fs = require("node:fs");
const path = require("node:path");
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const R = require("../app/rules.js");
const S = require("../app/store.js");

const ROOT = path.join(__dirname, "..");
const HTML = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const MATCH = HTML.match(/window\.CURRICULUM_DATA=([\s\S]*?);<\/script>/);
assert.ok(MATCH, "index.html must embed window.CURRICULUM_DATA");
const DATA = JSON.parse(MATCH[1]);
const PUBLIC_DEMO = "https://hassanraza-ai.github.io/gradient-academy/";
const PUBLIC_METADATA = [
  `<link rel="canonical" href="${PUBLIC_DEMO}">`,
  `<meta property="og:url" content="${PUBLIC_DEMO}">`,
  `<meta property="og:image" content="${PUBLIC_DEMO}docs/dashboard.png">`,
  `<meta name="twitter:image" content="${PUBLIC_DEMO}docs/dashboard.png">`,
];
const HTML_WITHOUT_PUBLIC_METADATA = PUBLIC_METADATA.reduce(
  (html, tag) => html.replace(tag, ""), HTML,
);

describe("the shipped artifact", () => {
  test("is self-contained and makes no network calls", () => {
    assert.doesNotMatch(HTML, /<script[^>]+src=/i);
    assert.doesNotMatch(HTML_WITHOUT_PUBLIC_METADATA, /<link[^>]+href=["']https?:/i);
    assert.doesNotMatch(HTML, /\bfetch\s*\(/);
    assert.doesNotMatch(HTML, /XMLHttpRequest/);
    assert.match(HTML, /<style>/);
    assert.match(HTML, /window\.CURRICULUM_DATA=/);
  });

  test("separates public project metadata from personal identifiers", () => {
    const head = HTML.split("</head>")[0];
    for (const tag of PUBLIC_METADATA) assert.ok(head.includes(tag), tag);
    assert.doesNotMatch(HTML_WITHOUT_PUBLIC_METADATA, /hassanraza|mrgeek|swabi|hassan/i);
  });

  test("metadata agrees with the actual catalog", () => {
    assert.equal(DATA.meta.quest_total, DATA.projects.length);
    assert.equal(DATA.meta.boss_total, DATA.bosses.length);
    assert.equal(DATA.meta.concept_total, DATA.concepts.length);
    const xp =
      DATA.projects.reduce((sum, p) => sum + p.xp, 0) +
      DATA.bosses.reduce((sum, b) => sum + b.xp, 0);
    assert.equal(DATA.meta.xp_total, xp);
    assert.equal(DATA.projects.length, 80);
    assert.equal(DATA.bosses.length, 12);
    assert.equal(DATA.acts.length, 12);
    assert.equal(DATA.concepts.length, 88);
  });

  test("every reference resolves", () => {
    const conceptIds = new Set(DATA.concepts.map((c) => c.id));
    const actIds = new Set(DATA.acts.map((a) => a.id));
    const bossIds = new Set(DATA.bosses.map((b) => b.id));
    const projectIds = new Set(DATA.projects.map((p) => p.id));
    const badgeIds = new Set(DATA.badges.map((b) => b.id));

    for (const project of DATA.projects) {
      assert.ok(actIds.has(project.act), `${project.id} act`);
      assert.ok(project.concepts.length > 0, `${project.id} has no concepts`);
      for (const cid of project.concepts) {
        assert.ok(conceptIds.has(cid), `${project.id} -> ${cid}`);
      }
    }
    for (const act of DATA.acts) {
      assert.ok(bossIds.has(act.boss), `${act.name} boss`);
      const boss = DATA.bosses.find((b) => b.id === act.boss);
      assert.equal(boss.act, act.id, `${act.name} boss act mismatch`);
      assert.ok(projectIds.size > 0);
    }
    for (const boss of DATA.bosses) {
      assert.ok(badgeIds.has(boss.badge), `${boss.id} badge`);
    }
    for (const badge of DATA.badges) {
      if (badge.condition.type === "boss") {
        assert.ok(bossIds.has(badge.condition.value), `${badge.id} boss ref`);
      }
      if (badge.condition.type === "quest-ids") {
        for (const qid of badge.condition.value) {
          assert.ok(projectIds.has(qid), `${badge.id} quest ref ${qid}`);
        }
      }
    }
  });

  test("every quest carries a v2 contract", () => {
    for (const project of DATA.projects) {
      assert.ok(project.role, `${project.id} role`);
      assert.ok(project.brief && project.brief.length > 80, `${project.id} brief`);
      assert.ok(project.inputs, `${project.id} inputs`);
      assert.ok(Array.isArray(project.tasks) && project.tasks.length >= 4 && project.tasks.length <= 8, `${project.id} tasks`);
      assert.ok(project.min_minutes > 0, `${project.id} min_minutes`);
      assert.ok(Array.isArray(project.deliverables) && project.deliverables.length >= 2, `${project.id} deliverables`);
      assert.ok(Array.isArray(project.resources) && project.resources.length >= 2, `${project.id} resources`);
      const free = project.resources.filter((resource) => resource.cost !== "paid");
      assert.ok(free.length >= 2, `${project.id} needs at least two free resources`);
      for (const resource of project.resources) {
        assert.match(resource.url, /^https:\/\//, `${project.id} resource url`);
      }
    }
    for (const concept of DATA.concepts) {
      assert.ok(concept.self_test, `${concept.id} self_test`);
    }
  });

  test("the first real quest can be signed off and the rules accept it", () => {
    const save = S.defaultSave(DATA, "Learner", DATA.meta.default_tracks);
    const s01 = DATA.projects.find((p) => p.id === "S01");
    assert.ok(s01, "S01 exists");
    assert.equal(R.isCoreQuest(DATA, s01, DATA.meta.default_tracks), true);

    save.profile.pledge = { version: 2, at: "2026-03-01", phrase: R.PLEDGE_PHRASE };
    save.tasks.S01 = s01.tasks.map(() => "2026-03-01");
    save.practice.S01 = { ms: R.minMinutes(s01) * 60000, running: false, last: 0 };

    const result = R.completeQuest(
      DATA,
      save,
      "S01",
      `I, Learner, completed S01 — ${s01.title}. I did every task, I served the minimum, and the result is my own.`,
      DATA.meta.default_tracks
    );
    assert.equal(result.ok, true);
    assert.equal(result.xp, 40);
    assert.equal(R.totalXP(DATA, save), 40);

    const next = R.nextQuest(DATA, save, DATA.meta.default_tracks);
    assert.ok(next, "there is a next quest after S01");
    assert.notEqual(next.id, "S01");
    assert.equal(next.act, 0);
    assert.equal(R.pendingBoss(DATA, save, DATA.meta.default_tracks), null);
  });

  test("a quest without the pledge, tasks, or time is refused on the real catalog", () => {
    const save = S.defaultSave(DATA, "Learner", DATA.meta.default_tracks);
    const unsigned = R.completeQuest(DATA, save, "S01", "I did it.", DATA.meta.default_tracks);
    assert.equal(unsigned.ok, false);
    assert.equal(R.totalXP(DATA, save), 0);

    save.profile.pledge = { version: 2, at: "2026-03-01", phrase: R.PLEDGE_PHRASE };
    const noTasks = R.completeQuest(DATA, save, "S01", "I did it.", DATA.meta.default_tracks);
    assert.equal(noTasks.ok, false);
    assert.match(noTasks.error, /Tick every task/);

    const s01 = DATA.projects.find((p) => p.id === "S01");
    save.tasks.S01 = s01.tasks.map(() => "2026-03-01");
    const noTime = R.completeQuest(DATA, save, "S01", "I did it.", DATA.meta.default_tracks);
    assert.equal(noTime.ok, false);
    assert.match(noTime.error, /Minimum practice/);
    assert.equal(R.totalXP(DATA, save), 0);
  });

  test("the default tracks target a meaningful share of the atlas", () => {
    const save = S.defaultSave(DATA, "Learner", DATA.meta.default_tracks);
    const cov = R.coverage(DATA, save, DATA.meta.default_tracks);
    assert.ok(cov.targeted >= 60 && cov.targeted <= DATA.concepts.length, `targeted ${cov.targeted}`);
    assert.equal(cov.reached, 0);
    assert.equal(R.masteryCount(DATA, save, DATA.meta.default_tracks), 0);
  });

  test("the top rank is reachable within the available XP", () => {
    const top = DATA.ranks[DATA.ranks.length - 1];
    assert.ok(top.xp <= DATA.meta.xp_total, "the final rank must be earnable");
    assert.equal(R.rankFor(DATA.meta.xp_total, DATA.ranks).current.title, top.title);
  });
});
