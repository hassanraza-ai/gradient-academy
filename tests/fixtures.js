/*
 * A tiny synthetic dataset for the rules tests.
 *
 * It mirrors the shape of data/curriculum.yaml but stays small enough to
 * reason about: two acts, two bosses, four concepts, one elective.
 */
"use strict";

function makeData() {
  const levels = ["L0", "L1", "L2", "L3", "L4"].map((id, i) => ({
    id,
    name: ["Recognize", "Apply", "Independent", "Design", "Extend"][i],
    evidence: `Evidence for ${id}.`,
  }));

  const profiles = [
    {
      id: "eng",
      name: "Engineer",
      who: "Ships systems.",
      evidence: "A deployed service.",
      defaults: { G: 2 },
      // c9 is the elective concept: target zero on this track.
      overrides: { c9: 0 },
    },
  ];

  const concepts = [
    { id: "c1", name: "Concept one", group: "G", why: "Because one." },
    { id: "c2", name: "Concept two", group: "G", why: "Because two." },
    { id: "c3", name: "Concept three", group: "G", why: "Because three." },
    { id: "c9", name: "Concept nine", group: "G", why: "Because nine." },
  ];

  const projects = [
    project("P1", 0, 10, ["c1"]),
    project("P2", 0, 10, ["c2"]),
    project("E1", 0, 5, ["c9"]),
    project("P3", 1, 15, ["c3"]),
  ];

  const bosses = [boss("B0", 0, 5), boss("B1", 1, 5)];

  const badges = [
    badge("b0", "B zero", { type: "boss", value: "B0" }),
    badge("b1", "B one", { type: "boss", value: "B1" }),
    badge("q3", "Quest three", { type: "quest-ids", value: ["P3"] }),
    badge("q2", "Two quests", { type: "quest-count", value: 2 }),
    badge("streak2", "Two days", { type: "streak", value: 2 }),
    badge("hours5", "Five hours", { type: "hours", value: 5 }),
    badge("mastery1", "One concept", { type: "mastery-count", value: 1 }),
    badge("bcount2", "Two bosses", { type: "boss-count", value: 2 }),
    badge("xp30", "Thirty XP", { type: "xp", value: 30 }),
    badge("mix", "Mixed", { type: "quest-ids", value: ["P1", "E1"] }),
  ];

  return {
    meta: {
      title: "Test Academy",
      tagline: "A fixture",
      version: 1,
      storage_key: "test-save",
      default_tracks: ["eng"],
      xp_total: 50,
      quest_total: 4,
      boss_total: 2,
      concept_total: 4,
    },
    levels,
    profiles,
    out_of_scope: [],
    concepts,
    acts: [
      { id: 0, name: "First", subtitle: "Start", intro: "Begin here.", boss: "B0" },
      { id: 1, name: "Second", subtitle: "Continue", intro: "Then here.", boss: "B1" },
    ],
    projects,
    bosses,
    ranks: [
      { xp: 0, title: "Intern" },
      { xp: 20, title: "Apprentice" },
      { xp: 45, title: "Engineer" },
    ],
    badges,
  };
}

function project(id, act, xp, concepts) {
  return {
    id,
    title: `Project ${id}`,
    act,
    pathway: "Test",
    tier: "path",
    xp,
    est: "1 h",
    concepts,
    shortcut: "Do not fake it.",
    proof: "Paste what ran.",
    mission: `Ship ${id}.`,
    reward: "A thing.",
  };
}

function boss(id, act, xp) {
  return {
    id,
    act,
    name: `Boss ${id}`,
    xp,
    badge: id === "B0" ? "b0" : "b1",
    brief: "Bring the artefact.",
    proof: "Paste the evidence.",
  };
}

function badge(id, name, condition) {
  return { id, name, condition, hint: name };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

module.exports = { makeData, clone };
