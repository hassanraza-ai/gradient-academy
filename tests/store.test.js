"use strict";

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const S = require("../app/store.js");
const R = require("../app/rules.js");
const { makeData } = require("./fixtures.js");

const TRACKS = ["eng"];

function sign(save) {
  save.profile.pledge = { version: 2, at: "2026-03-01", phrase: R.PLEDGE_PHRASE };
  return save;
}

function ready(data, save, id) {
  sign(save);
  const project = data.projects.find((p) => p.id === id);
  save.tasks[id] = project.tasks.map(() => "2026-03-01");
  save.practice[id] = { ms: R.minMinutes(project) * 60000, running: false, last: 0 };
  return save;
}

function finish(data, save, id) {
  ready(data, save, id);
  return R.completeQuest(data, save, id, `Ran ${id}; the check passed.`, TRACKS, new Date(2026, 2, 1, 12));
}

function memory() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe("default save", () => {
  test("has a stable shape and sensible fallbacks", () => {
    const data = makeData();
    const save = S.defaultSave(data, "  Ada  ", TRACKS);
    assert.equal(save.version, 2);
    assert.equal(save.profile.name, "Ada");
    assert.deepEqual(save.profile.tracks, TRACKS);
    assert.match(save.profile.started, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(save.progress, {});
    assert.deepEqual(save.bosses, {});
    assert.deepEqual(save.mastery, {});
    assert.deepEqual(save.badges, []);
    assert.deepEqual(save.streak, { current: 0, best: 0, last: null });
    assert.equal(save.hours, 0);
    assert.deepEqual(save.log, []);
    assert.equal(save.settings.theme, "dark");
  });

  test("blank names fall back and long names are clipped", () => {
    const data = makeData();
    assert.equal(S.defaultSave(data, "   ", TRACKS).profile.name, "Learner");
    assert.equal(S.defaultSave(data, "x".repeat(80), TRACKS).profile.name.length, 60);
  });
});

describe("sanitize", () => {
  test("drops unknown ids and repairs out-of-range values", () => {
    const data = makeData();
    const clean = S.sanitize(data, {
      profile: { name: "  Ada  ", tracks: ["eng", "ghost"], started: "not-a-date" },
      progress: {
        P1: { at: "2026-03-01", proof: " Ran it. " },
        GHOST: { at: "2026-03-01", proof: "nope" },
        P2: { at: "march", proof: "bad date" },
        E1: { at: "2026-03-02", proof: "x".repeat(2500) },
      },
      bosses: {
        B0: { at: "2026-03-03", proof: "Ran the review." },
        B9: { at: "2026-03-03", proof: "unknown boss" },
      },
      mastery: {
        c1: { level: 9, d3: 1, d10: false, d30: "yes" },
        c2: { level: -3 },
        ghost: { level: 2 },
      },
      badges: ["b0", "b0", "ghost"],
      streak: { current: 4, best: 2, last: "not-a-date" },
      hours: -5,
      log: [
        { day: "2026-03-01", hours: 99, note: "clamped" },
        { day: "nope", hours: 1, note: "dropped" },
      ],
      settings: { theme: "neon", reducedMotion: 1 },
    });

    assert.equal(clean.profile.name, "Ada");
    assert.deepEqual(clean.profile.tracks, ["eng"]);
    assert.match(clean.profile.started, /^\d{4}-\d{2}-\d{2}$/);

    assert.deepEqual(Object.keys(clean.progress).sort(), ["E1", "P1"]);
    assert.equal(clean.progress.P1.declaration, "Ran it.");
    assert.equal(clean.progress.P1.legacy, true);
    assert.equal(clean.progress.E1.declaration.length, 2000);

    assert.deepEqual(Object.keys(clean.bosses), ["B0"]);

    assert.deepEqual(Object.keys(clean.mastery).sort(), ["c1", "c2"]);
    assert.equal(clean.mastery.c1.level, 4);
    assert.equal(clean.mastery.c1.d3, true);
    assert.equal(clean.mastery.c2.level, 0);

    assert.deepEqual(clean.badges, ["b0"]);
    assert.deepEqual(clean.streak, { current: 4, best: 4, last: null });
    assert.equal(clean.hours, 0);
    assert.equal(clean.log.length, 1);
    assert.equal(clean.log[0].hours, 16);
    assert.equal(clean.settings.theme, "dark");
    assert.equal(clean.settings.reducedMotion, true);
  });

  test("survives null and non-object input", () => {
    const data = makeData();
    for (const raw of [null, undefined, 42, "text", []]) {
      const clean = S.sanitize(data, raw);
      assert.equal(clean.profile.name, "Learner");
      assert.deepEqual(clean.progress, {});
    }
  });
});

describe("load and persist", () => {
  test("round-trips through the injected storage backend", () => {
    const data = makeData();
    const storage = memory();

    const empty = S.load(data, storage);
    assert.equal(empty.fresh, true);
    assert.equal(R.totalXP(data, empty.state), 0);

    finish(data, empty.state, "P1");
    S.persist(data, empty.state, storage);


    const loaded = S.load(data, storage);
    assert.equal(loaded.fresh, false);
    assert.ok(loaded.state.progress.P1);
    assert.equal(loaded.state.progress.P1.declaration, "Ran P1; the check passed.");
    assert.equal(R.totalXP(data, loaded.state), 10);
  });

  test("a corrupt save is treated as a fresh start", () => {
    const data = makeData();
    const storage = memory();
    storage.setItem(data.meta.storage_key, "{not json");
    const loaded = S.load(data, storage);
    assert.equal(loaded.fresh, true);
    assert.deepEqual(loaded.state.progress, {});
  });

  test("retains session progress when browser storage rejects writes", () => {
    const data = makeData();
    data.meta.storage_key += "-denied-writes";
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const store = memory();
    let writable = false;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: store.getItem,
        setItem(key, value) {
          if (!writable) throw new Error("storage full");
          store.setItem(key, value);
        },
      },
    });
    try {
      store.setItem(data.meta.storage_key, JSON.stringify(S.defaultSave(data, "Old", TRACKS)));
      const current = S.defaultSave(data, "Current", TRACKS);
      S.persist(data, current);
      assert.equal(S.load(data).state.profile.name, "Current");
      assert.equal(S.hasSessionSave(data), true);
      assert.equal(JSON.parse(store.getItem(data.meta.storage_key)).profile.name, "Old");

      writable = true;
      S.persist(data, S.defaultSave(data, "Recovered", TRACKS));
      assert.equal(S.load(data).state.profile.name, "Recovered");
      assert.equal(S.hasSessionSave(data), false);
      assert.equal(JSON.parse(store.getItem(data.meta.storage_key)).profile.name, "Recovered");
    } finally {
      if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
      else delete globalThis.localStorage;
    }
  });

  test("retains session progress when localStorage is inaccessible", () => {
    const data = makeData();
    data.meta.storage_key += "-inaccessible";
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() { throw new Error("blocked"); },
    });
    try {
      S.persist(data, S.defaultSave(data, "Offline", TRACKS));
      assert.equal(S.load(data).state.profile.name, "Offline");
    } finally {
      if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
      else delete globalThis.localStorage;
    }
  });

  test("falls back to globalThis.localStorage when no backend is injected", () => {
    const data = makeData();
    const store = memory();
    const had = Object.prototype.hasOwnProperty.call(globalThis, "localStorage");
    const previous = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
    try {
      S.persist(data, S.defaultSave(data, "Ada", TRACKS));
      assert.ok(store.getItem(data.meta.storage_key), "the save reached the real backend");
      const loaded = S.load(data);
      assert.equal(loaded.fresh, false);
      assert.equal(loaded.state.profile.name, "Ada");
    } finally {
      if (had) {
        Object.defineProperty(globalThis, "localStorage", { value: previous, configurable: true });
      } else {
        delete globalThis.localStorage;
      }
    }
  });
});

describe("import and export", () => {
  test("exports readable JSON", () => {
    const data = makeData();
    const save = S.defaultSave(data, "Ada", TRACKS);
    const text = S.exportJSON(save);
    assert.equal(text, JSON.stringify(save, null, 2));
    assert.deepEqual(JSON.parse(text), save);
  });

  test("import rejects garbage and accepts a save", () => {
    const data = makeData();

    assert.equal(S.importJSON(data, "{oops").ok, false);
    assert.equal(S.importJSON(data, "[1,2,3]").ok, false);
    assert.equal(S.importJSON(data, "null").ok, false);
    assert.equal(S.importJSON(data, JSON.stringify({ hello: "world" })).ok, false);

    const save = S.defaultSave(data, "Ada", TRACKS);
    finish(data, save, "P1");
    const round = S.importJSON(data, S.exportJSON(save));
    assert.equal(round.ok, true);
    assert.equal(round.state.profile.name, "Ada");
    assert.ok(round.state.progress.P1);
  });

  test("reset returns a clean save for the given name and tracks", () => {
    const data = makeData();
    const save = S.reset(data, "Ada", ["eng"]);
    assert.equal(save.profile.name, "Ada");
    assert.deepEqual(save.progress, {});
    assert.equal(save.hours, 0);
  });
});
