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
    { id: "c1", name: "Concept one", group: "G", why: "Because one.", self_test: "Do one without notes." },
    { id: "c2", name: "Concept two", group: "G", why: "Because two.", self_test: "Do two without notes." },
    { id: "c3", name: "Concept three", group: "G", why: "Because three.", self_test: "Do three without notes." },
    { id: "c9", name: "Concept nine", group: "G", why: "Because nine.", self_test: "Do nine without notes." },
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
      {
        id: 0, name: "First", role: "First", subtitle: "Start", intro: "Begin here.", boss: "B0",
        who: "You start.", ships: "A repo.", portfolio: "One repo.",
        review_questions: ["Why?", "What broke?", "What next?"],
      },
      {
        id: 1, name: "Second", role: "Second", subtitle: "Continue", intro: "Then here.", boss: "B1",
        who: "You continue.", ships: "A model.", portfolio: "One model.",
        review_questions: ["Why?", "What broke?", "What next?"],
      },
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
    role: act === 0 ? "First" : "Second",
    pathway: "Test",
    tier: "path",
    xp,
    est: "1 h",
    min_minutes: 60,
    concepts,
    shortcut: "Do not fake it.",
    proof: "Paste what ran.",
    mission: `Ship ${id}.`,
    brief: `Do ${id} and show the number.`,
    inputs: "A small table and a terminal.",
    deliverables: ["A report.", "A rerun command."],
    done: "The report reruns and the number matches.",
    tasks: [1, 2, 3, 4].map((n) => ({ text: `Task ${n} for ${id}.`, detail: "Make it checkable." })),
    resources: [{ type: "docs", title: "Python docs", author: "Python", url: "https://docs.python.org/3/", cost: "free", use: "The tutorial." }],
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
