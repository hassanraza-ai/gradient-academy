/*
 * Gradient Academy — persistence.
 *
 * One save object per browser, versioned, validated on the way in and out.
 * The storage backend is injectable so the tests can run without a browser.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Store = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const THEMES = new Set(["dark", "light"]);

  function memoryStorage() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };
  }

  function backend(storage) {
    if (storage) return storage;
    try {
      if (root.localStorage) return root.localStorage;
    } catch (error) {
      /* file:// with storage disabled */
    }
    return memoryStorage();
  }

  function defaultSave(data, name, tracks) {
    return {
      version: 1,
      profile: {
        name: String(name || "Learner").trim().slice(0, 60) || "Learner",
        tracks: tracks && tracks.length ? tracks.slice() : data.meta.default_tracks.slice(),
        started: new Date().toISOString().slice(0, 10),
      },
      progress: {},
      bosses: {},
      mastery: {},
      badges: [],
      streak: { current: 0, best: 0, last: null },
      hours: 0,
      log: [],
      settings: { theme: "dark", reducedMotion: false },
    };
  }

  function asInt(value, fallback, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function cleanEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    const at = DAY.test(String(entry.at || "")) ? String(entry.at) : null;
    const proof = String(entry.proof || "").trim();
    if (!at || !proof) return null;
    return { at, proof: proof.slice(0, 2000) };
  }

  function sanitize(data, raw) {
    const base = defaultSave(data, "Learner", data.meta.default_tracks);
    const src = raw && typeof raw === "object" ? raw : {};
    const profile = src.profile && typeof src.profile === "object" ? src.profile : {};
    const tracks = Array.isArray(profile.tracks)
      ? profile.tracks.filter((id) => data.profiles.some((p) => p.id === id))
      : [];
    const out = {
      version: 1,
      profile: {
        name: String(profile.name || base.profile.name).trim().slice(0, 60) || "Learner",
        tracks: tracks.length ? tracks : base.profile.tracks,
        started: DAY.test(String(profile.started || "")) ? String(profile.started) : base.profile.started,
      },
      progress: {},
      bosses: {},
      mastery: {},
      badges: [],
      streak: { current: 0, best: 0, last: null },
      hours: 0,
      log: [],
      settings: { theme: "dark", reducedMotion: false },
    };

    const projectIds = new Set(data.projects.map((p) => p.id));
    for (const [id, entry] of Object.entries(src.progress || {})) {
      if (!projectIds.has(id)) continue;
      const clean = cleanEntry(entry);
      if (clean) out.progress[id] = clean;
    }
    const bossIds = new Set(data.bosses.map((b) => b.id));
    for (const [id, entry] of Object.entries(src.bosses || {})) {
      if (!bossIds.has(id)) continue;
      const clean = cleanEntry(entry);
      if (clean) out.bosses[id] = clean;
    }
    const conceptIds = new Set(data.concepts.map((c) => c.id));
    for (const [id, entry] of Object.entries(src.mastery || {})) {
      if (!conceptIds.has(id) || !entry || typeof entry !== "object") continue;
      out.mastery[id] = {
        level: asInt(entry.level, 0, 0, 4),
        d3: Boolean(entry.d3),
        d10: Boolean(entry.d10),
        d30: Boolean(entry.d30),
      };
    }
    const badgeIds = new Set(data.badges.map((b) => b.id));
    out.badges = [...new Set((Array.isArray(src.badges) ? src.badges : []).filter((id) => badgeIds.has(id)))];

    const streak = src.streak && typeof src.streak === "object" ? src.streak : {};
    out.streak = {
      current: asInt(streak.current, 0, 0, 100000),
      best: asInt(streak.best, 0, 0, 100000),
      last: DAY.test(String(streak.last || "")) ? String(streak.last) : null,
    };
    out.streak.best = Math.max(out.streak.best, out.streak.current);
    out.hours = Math.max(0, Math.min(100000, Number(src.hours) || 0));
    out.log = (Array.isArray(src.log) ? src.log : [])
      .filter((entry) => entry && DAY.test(String(entry.day || "")))
      .map((entry) => ({
        day: String(entry.day),
        hours: Math.max(0, Math.min(16, Number(entry.hours) || 0)),
        note: String(entry.note || "").slice(0, 500),
      }));
    const settings = src.settings && typeof src.settings === "object" ? src.settings : {};
    out.settings = {
      theme: THEMES.has(settings.theme) ? settings.theme : "dark",
      reducedMotion: Boolean(settings.reducedMotion),
    };
    return out;
  }

  function load(data, storage) {
    const store = backend(storage);
    let raw = null;
    try {
      raw = JSON.parse(store.getItem(data.meta.storage_key) || "null");
    } catch (error) {
      raw = null;
    }
    if (!raw) return { state: defaultSave(data, "Learner", data.meta.default_tracks), fresh: true };
    return { state: sanitize(data, raw), fresh: false };
  }

  function persist(data, state, storage) {
    backend(storage).setItem(data.meta.storage_key, JSON.stringify(state));
    return state;
  }

  function exportJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(data, text) {
    let parsed;
    try {
      parsed = JSON.parse(String(text));
    } catch (error) {
      return { ok: false, error: "That file is not valid JSON." };
    }
    if (!parsed || typeof parsed !== "object" || !parsed.profile) {
      return { ok: false, error: "That does not look like a Gradient Academy save." };
    }
    return { ok: true, state: sanitize(data, parsed) };
  }

  function reset(data, name, tracks) {
    return defaultSave(data, name, tracks);
  }

  return {
    defaultSave,
    exportJSON,
    importJSON,
    load,
    persist,
    reset,
    sanitize,
  };
});
