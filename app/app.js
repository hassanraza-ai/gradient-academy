/*
 * Gradient Academy — UI.
 *
 * A hash router over a single page. Data is injected by the build; the save
 * lives in localStorage. No network, no framework, no build step at runtime.
 */
(function () {
  "use strict";

  const DATA = window.CURRICULUM_DATA;
  const R = window.Rules;
  const S = window.Store;

  if (!DATA || !R || !S) {
    document.body.innerHTML = "<p style='padding:2rem;font-family:monospace'>Data missing. Run python3 scripts/build.py.</p>";
    return;
  }

  const PROJECTS = new Map(DATA.projects.map((p) => [p.id, p]));
  const CONCEPTS = new Map(DATA.concepts.map((c) => [c.id, c]));
  const BOSSES = new Map(DATA.bosses.map((b) => [b.id, b]));
  const ACTS = new Map(DATA.acts.map((a) => [a.id, a]));
  const BADGES = new Map(DATA.badges.map((b) => [b.id, b]));
  const PROFILES = new Map(DATA.profiles.map((p) => [p.id, p]));
  const FORCED = new Map(DATA.concepts.map((c) => [c.id, []]));
  for (const project of DATA.projects) {
    for (const cid of project.concepts) {
      if (FORCED.has(cid)) FORCED.get(cid).push(project.id);
    }
  }

  let loaded = S.load(DATA);
  let save = loaded.state;
  let fresh = loaded.fresh;
  if (!fresh) {
    // A save can arrive by import or from an older build; rebuild derived badges.
    R.syncBadges(DATA, save, save.profile.tracks);
    S.persist(DATA, save);
  }
  const ui = { flash: null, mapFilter: "all" };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }

  function rich(value) {
    const text = esc(String(value == null ? "" : value)).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    return text.replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  const tracks = () => save.profile.tracks;
  const trackName = (id) => (PROFILES.get(id) || { name: id }).name;
  const TRACK_SHORT = { engineer: "Eng", analyst: "Analyst", researcher: "Research" };
  const trackShort = (id) => TRACK_SHORT[id] || trackName(id);
  const trackList = () => tracks().map(trackName).join(" + ");
  const plural = (n, word, pluralWord) => `${n} ${n === 1 ? word : pluralWord || word + "s"}`;

  function months() {
    return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  }

  function prettyDay(day) {
    if (!day) return "";
    const d = new Date(day + "T00:00:00Z");
    return `${d.getUTCDate()} ${months()[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  function rank() {
    return R.rankFor(R.totalXP(DATA, save), DATA.ranks);
  }

  function statusOf(project) {
    if (R.questDone(save, project.id)) return "done";
    if (!R.actUnlocked(DATA, save, project.act, tracks())) return "locked";
    return "open";
  }

  function actStatus(act) {
    if (R.actCleared(DATA, save, act.id, tracks())) return "cleared";
    if (!R.actUnlocked(DATA, save, act.id, tracks())) return "locked";
    return "open";
  }

  function icon(name, size) {
    const paths = {
      dashboard: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z",
      map: "M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2Zm0 2.2 6 2v13.6l-6-2V5.2Z",
      atlas: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2a7 7 0 0 1 6.3 4h-4.1a6.9 6.9 0 0 0-4.4-3.7V5Zm-3.8 1.3A7 7 0 0 1 12 5v1.2A5.5 5.5 0 0 0 8.2 7.3ZM5.1 11h3.2c.2-1.1.6-2.1 1.2-3A7 7 0 0 0 5.1 11Zm0 2a7 7 0 0 0 4.4 5.9 7 7 0 0 1-1.2-3H5.1Zm3.8 5.7A7 7 0 0 1 5.2 15h3.1c.3 1.1.7 2 1.4 2.8-.3.2-.6.4-.8.7Zm3.1-1.4V13h3.3a5.5 5.5 0 0 1-3.3 4.3ZM12 11V7.7c1.3.3 2.4 1.5 2.9 3.3H12Z",
      journal: "M5 3v18h14V3H5Zm2 2h10v2H7V5Zm0 4h10v2H7V9Zm0 4h7v2H7v-2Zm0 4h10v2H7v-2Z",
      trophy: "M7 3h10v2h3v3c0 2.2-1.8 4-4 4h-.3A5 5 0 0 1 13 15.8V18h3v3H8v-3h3v-2.2A5 5 0 0 1 8.3 12H8c-2.2 0-4-1.8-4-4V5h3V3Zm0 4H6v1c0 1.1.9 2 2 2V7Zm10 0v3c1.1 0 2-.9 2-2V7h-2Z",
      settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm-1.2-7h2.4l.4 2.1c.5.2 1 .4 1.4.8l2-.8 1.2 2-1.6 1.5c.1.5.1 1 0 1.5l1.6 1.5-1.2 2-2-.8c-.4.3-.9.6-1.4.8L13.2 21h-2.4l-.4-2.1c-.5-.2-1-.4-1.4-.8l-2 .8-1.2-2L7.4 15a5 5 0 0 1 0-1.5L5.8 12l1.2-2 2 .8c.4-.3.9-.6 1.4-.8L10.8 3Z",
      lock: "M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10h2Zm2 0h6V7a3 3 0 0 0-6 0v3Z",
      check: "M20 6 9 17l-5-5 1.4-1.4L9 14.2 18.6 4.6 20 6Z",
      flame: "M12 2c1 4-2 5-2 8a2 2 0 0 0 4 0c0-1 0-2 1-3 2 2 3 4 3 7a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 2 3 3Z",
      arrow: "M4 11h12.2l-4.6-4.6L13 5l7 7-7 7-1.4-1.4 4.6-4.6H4v-2Z",
      export: "M12 3 7 8h3v6h4V8h3l-5-5ZM5 15v4h14v-4h2v6H3v-6h2Z",
      import: "M12 21 7 16h3v-6h4v6h3l-5 5ZM5 3h14v6h-2V5H7v4H5V3Z",
      spark: "M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z",
    };
    return `<svg class="icon" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.spark}"/></svg>`;
  }

  function progressBar(value, max, cls) {
    const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
    return `<div class="bar ${cls || ""}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>`;
  }

  function coverageRing(pct) {
    return `<div class="ring" style="--pct:${pct}"><span>${pct}%</span></div>`;
  }

  function toast(message, kind) {
    const host = $("#toasts");
    if (!host) return;
    const node = document.createElement("div");
    node.className = `toast ${kind || ""}`;
    node.setAttribute("role", "status");
    node.textContent = message;
    host.appendChild(node);
    requestAnimationFrame(() => node.classList.add("in"));
    setTimeout(() => {
      node.classList.remove("in");
      setTimeout(() => node.remove(), 250);
    }, 4200);
  }

  function persist() {
    const newBadges = R.syncBadges(DATA, save, tracks());
    S.persist(DATA, save);
    for (const id of newBadges) {
      const badge = BADGES.get(id);
      if (badge) toast(`Badge unlocked: ${badge.name}`, "badge");
    }
    return newBadges;
  }

  function applyTheme() {
    document.documentElement.dataset.theme = save.settings.theme;
    document.documentElement.dataset.motion = save.settings.reducedMotion ? "reduced" : "full";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", save.settings.theme === "light" ? "#f4f1e8" : "#0f1115");
  }

  /* ------------------------------------------------------------------ chrome */

  const NAV = [
    ["dashboard", "Dashboard", "dashboard"],
    ["map", "Campaign", "map"],
    ["atlas", "Concept atlas", "atlas"],
    ["journal", "Journal", "journal"],
    ["trophies", "Trophies", "trophy"],
    ["settings", "Settings", "settings"],
  ];

  const MOBILE_NAV = [
    ["dashboard", "Home", "dashboard"],
    ["map", "Campaign", "map"],
    ["atlas", "Atlas", "atlas"],
    ["trophies", "Trophies", "trophy"],
    ["settings", "Settings", "settings"],
  ];

  function navLink(key, label, glyph, current) {
    const active = current === key;
    return `<a class="nav-link ${active ? "active" : ""}" href="#/${key}" ${active ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${label}</span></a>`;
  }

  function shell(content, current) {
    const { current: rankNow, next } = rank();
    const xp = R.totalXP(DATA, save);
    const cov = R.coverage(DATA, save, tracks());
    const toNext = next ? Math.max(0, next.xp - xp) : 0;
    return `
      <a class="skip" href="#main">Skip to content</a>
      <div class="app">
        <aside class="sidebar">
          <a class="brand" href="#/dashboard" aria-label="Gradient Academy home">
            <span class="brand-mark">GA</span>
            <span class="brand-text"><strong>Gradient Academy</strong><small>Baseline Labs</small></span>
          </a>
          <nav class="nav" aria-label="Main">
            ${NAV.map(([k, l, g]) => navLink(k, l, g, current)).join("")}
          </nav>
          <div class="side-foot">
            <div class="mini-rank">
              <span class="eyebrow">Rank</span>
              <div class="rank-row"><strong>${esc(rankNow.title)}</strong><span>${xp} XP</span></div>
              ${progressBar(xp - rankNow.xp, next ? next.xp - rankNow.xp : 1)}
              <small>${next ? `${toNext} XP to ${esc(next.title)}` : "The ladder is complete."}</small>
            </div>
            <div class="side-stats">
              <span title="Current streak">${icon("flame", 15)} ${save.streak.current}d</span>
              <span title="Concepts at target">${cov.pct}%</span>
              <span title="Badges">${save.badges.length}/${DATA.badges.length}</span>
            </div>
            <button class="ghost small" data-action="theme" type="button">${save.settings.theme === "dark" ? "Light" : "Dark"} mode</button>
          </div>
        </aside>
        <main id="main" class="main" tabindex="-1">
          <header class="topbar">
            <div class="topbar-left">
              <span class="dot ${save.streak.current > 0 ? "on" : ""}"></span>
              <span>${esc(save.profile.name)}</span>
              <span class="sep">/</span>
              <span class="muted">${esc(trackList())}</span>
            </div>
            <div class="topbar-right">
              <span class="pill">${icon("spark", 14)} ${xp} XP</span>
              <span class="pill">${icon("flame", 14)} ${save.streak.current}</span>
              <a class="pill link" href="#/trophies">${save.badges.length} badges</a>
            </div>
          </header>
          <div class="page">${content}</div>
        </main>
        <nav class="mobile-nav" aria-label="Mobile">
          ${MOBILE_NAV.map(([k, l, g]) => navLink(k, l, g, current)).join("")}
        </nav>
        <div id="toasts" class="toasts" aria-live="polite" aria-atomic="false"></div>
      </div>`;
  }

  /* ------------------------------------------------------------- onboarding */

  function renderOnboarding() {
    const cards = DATA.profiles.map((p) => {
      const on = DATA.meta.default_tracks.includes(p.id);
      return `
        <label class="track-card ${on ? "on" : ""}" data-track-card="${p.id}">
          <input type="checkbox" name="track" value="${p.id}" ${on ? "checked" : ""}>
          <span class="track-check">${icon("check", 16)}</span>
          <strong>${esc(p.name)}</strong>
          <span>${esc(p.who)}</span>
          <em>${esc(p.evidence)}</em>
        </label>`;
    }).join("");
    return `
      <div class="onboard">
        <div class="onboard-inner">
          <div class="brand big"><span class="brand-mark">GA</span><span class="brand-text"><strong>Gradient Academy</strong><small>Baseline Labs</small></span></div>
          <p class="eyebrow">A build-first academy</p>
          <h1>Learn AI by shipping it.</h1>
          <p class="lede">Eighty projects, twelve act reviews, eighty-eight concepts. Pick the profile you are becoming; the map, the bosses, and the coverage page adapt to it. Everything runs offline in this one file.</p>
          <form data-form="begin" class="onboard-form">
            <label class="field">
              <span>What should the lab call you?</span>
              <input type="text" name="name" maxlength="60" placeholder="Learner" autocomplete="nickname">
            </label>
            <fieldset class="tracks">
              <legend>Choose one or two tracks</legend>
              <div class="track-grid">${cards}</div>
            </fieldset>
            <div class="onboard-actions">
              <button class="btn primary big" type="submit">Begin the descent ${icon("arrow", 18)}</button>
              <p class="fine">No account, no network, no telemetry. Your progress stays in this browser and you can export it any time.</p>
            </div>
          </form>
          <p class="fine quotient">${DATA.meta.quest_total} quests · ${DATA.meta.boss_total} bosses · ${DATA.meta.concept_total} concepts · ${DATA.meta.xp_total} XP available</p>
        </div>
        <div class="onboard-art" aria-hidden="true">
          <svg viewBox="0 0 400 400">
            <path class="grid-line" d="M0 80h400M0 160h400M0 240h400M0 320h400M80 0v400M160 0v400M240 0v400M320 0v400"/>
            <path class="curve" d="M20 340C90 320 120 210 180 190S280 160 380 40"/>
            <circle class="node n1" cx="20" cy="340" r="5"/><circle class="node n2" cx="180" cy="190" r="5"/>
            <circle class="node n3" cx="380" cy="40" r="7"/>
            <text x="26" y="372">S01</text><text x="188" y="222">M07</text><text x="300" y="70">C1</text>
          </svg>
        </div>
      </div>`;
  }

  /* -------------------------------------------------------------- dashboard */

  function nextAction() {
    const boss = R.pendingBoss(DATA, save, tracks());
    if (boss) return { kind: "boss", item: boss };
    const quest = R.nextQuest(DATA, save, tracks());
    if (quest) return { kind: "quest", item: quest };
    return null;
  }

  function renderDashboard() {
    const xp = R.totalXP(DATA, save);
    const { current, next } = rank();
    const cov = R.coverage(DATA, save, tracks());
    const nextUp = nextAction();
    const recent = activity().slice(0, 4);

    let continueCard;
    if (!nextUp) {
      continueCard = `<div class="continue-empty"><strong>The core path is clear.</strong><p class="muted">Every quest on your tracks is proven. Revisit the atlas, take an elective, or export the save and start a second pass on a new dataset.</p><a class="btn" href="#/atlas">Open the atlas ${icon("arrow", 16)}</a></div>`;
    } else if (nextUp.kind === "boss") {
      const b = nextUp.item;
      continueCard = `
        <p class="eyebrow">Act review ready</p>
        <h2>${esc(b.name)}</h2>
        <p class="muted">${esc(b.brief)}</p>
        <div class="meta-row"><span class="tag amber">Boss</span><span class="tag">${b.xp} XP</span><span class="tag">Act ${b.act}</span></div>
        <a class="btn primary" href="#/boss/${b.id}">Face the review ${icon("arrow", 16)}</a>`;
    } else {
      const q = nextUp.item;
      continueCard = `
        <p class="eyebrow">Next quest · ${esc(ACTS.get(q.act).name)}</p>
        <h2>${esc(q.title)}</h2>
        <p class="muted">${rich(q.mission)}</p>
        <div class="meta-row"><span class="tag lime">${q.xp} XP</span><span class="tag">${esc(q.est)}</span><span class="tag">${q.concepts.length} concepts</span></div>
        <a class="btn primary" href="#/quest/${q.id}">Open ${q.id} ${icon("arrow", 16)}</a>`;
    }

    const week = R.streakStrip(save, 7).map((d) => `
      <div class="day ${d.active ? "active" : ""}"><span>${new Date(d.day + "T00:00:00Z").getUTCDate()}</span><small>${["S", "M", "T", "W", "T", "F", "S"][new Date(d.day + "T00:00:00Z").getUTCDay()]}</small></div>`).join("");

    const actRows = DATA.acts.map((act) => {
      const p = R.actProgress(DATA, save, act.id, tracks());
      const status = actStatus(act);
      return `
        <a class="act-row ${status}" href="#/map">
          <span class="act-num">${String(act.id).padStart(2, "0")}</span>
          <span class="act-name"><strong>${esc(act.name)}</strong><small>${esc(act.subtitle)}</small></span>
          <span class="act-progress">${p.skipped ? "elective" : `${p.done}/${p.total}`}</span>
          ${progressBar(p.done, p.total || 1)}
          <span class="act-mark">${status === "cleared" ? icon("check", 16) : status === "locked" ? icon("lock", 14) : ""}</span>
        </a>`;
    }).join("");

    const recentHtml = recent.length
      ? recent.map((e) => `
          <li><span class="tag ${e.kind === "boss" ? "amber" : e.kind === "session" ? "" : "lime"}">${e.kind}</span>
          <span class="grow">${esc(e.title)}</span><time>${prettyDay(e.day)}</time></li>`).join("")
      : `<li class="empty">Nothing yet. Prove S01 and this fills in.</li>`;

    return `
      <section class="hero panel">
        <div class="hero-main">
          <p class="eyebrow">${esc(trackList())}</p>
          <h1>${esc(current.title)}</h1>
          <p class="lede">${next ? `${xp} XP banked. ${next.xp - xp} to ${esc(next.title)}.` : `${xp} XP. Every rank cleared.`}</p>
          ${progressBar(xp - current.xp, next ? next.xp - current.xp : 1, "tall")}
          <div class="hero-actions">
            <a class="btn primary" href="#/map">Open the campaign ${icon("arrow", 16)}</a>
            <a class="btn ghost" href="#/atlas">Concept atlas</a>
          </div>
        </div>
        <div class="hero-side">
          ${coverageRing(cov.pct)}
          <div class="hero-figures">
            <div><strong>${save.streak.current}</strong><span>day streak</span></div>
            <div><strong>${save.hours.toFixed(1)}</strong><span>hours logged</span></div>
            <div><strong>${cov.reached}/${cov.targeted}</strong><span>concepts at target</span></div>
            <div><strong>${save.badges.length}/${DATA.badges.length}</strong><span>badges</span></div>
          </div>
        </div>
      </section>

      <div class="grid-2">
        <section class="panel continue">${continueCard}</section>
        <section class="panel">
          <div class="panel-head"><h2>This week</h2><span class="muted">${save.hours.toFixed(1)} h total</span></div>
          <div class="week">${week}</div>
          <p class="muted small">A 45-minute focused session keeps the streak. The streak is a consistency tool, not a debt.</p>
          <a class="text-link" href="#/journal">Log a session ${icon("arrow", 14)}</a>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head"><h2>Acts</h2><span class="muted">${DATA.acts.length} acts · ${DATA.meta.quest_total} quests</span></div>
        <div class="act-list">${actRows}</div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2>Recent</h2><a class="text-link" href="#/journal">Journal ${icon("arrow", 14)}</a></div>
        <ul class="timeline compact">${recentHtml}</ul>
      </section>`;
  }

  /* -------------------------------------------------------------------- map */

  function renderMap() {
    const filter = ui.mapFilter;
    const sections = DATA.acts.map((act) => {
      const status = actStatus(act);
      const progress = R.actProgress(DATA, save, act.id, tracks());
      const boss = R.bossForAct(DATA, act.id);
      const projects = R.actProjects(DATA, act.id);
      const visible = projects.filter((p) => {
        const core = R.isCoreQuest(DATA, p, tracks());
        if (filter === "core") return core;
        if (filter === "elective") return !core;
        return true;
      });
      if (filter !== "all" && visible.length === 0) return "";
      const cards = visible.map((p) => {
        const st = statusOf(p);
        const core = R.isCoreQuest(DATA, p, tracks());
        return `
          <a class="qcard ${st} ${core ? "" : "elective"}" href="#/quest/${p.id}">
            <span class="qid">${p.id}</span>
            ${st === "done" ? `<span class="qmark done">${icon("check", 14)}</span>` : st === "locked" ? `<span class="qmark">${icon("lock", 12)}</span>` : ""}
            <strong>${esc(p.title)}</strong>
            <span class="qmeta">${p.xp} XP · ${p.concepts.length} concepts${core ? "" : " · elective"}</span>
          </a>`;
      }).join("");
      const bossSt = progress.bossCleared
        ? "cleared"
        : progress.skipped
        ? "skipped"
        : status === "locked"
        ? "locked"
        : R.bossAvailable(DATA, save, boss, tracks())
        ? "ready"
        : "waiting";
      return `
        <section class="act ${status}" id="act-${act.id}">
          <div class="act-head">
            <div class="act-id">${String(act.id).padStart(2, "0")}</div>
            <div class="act-title">
              <h2>${esc(act.name)} ${status === "locked" ? icon("lock", 15) : ""}</h2>
              <p>${esc(act.subtitle)}</p>
            </div>
            <div class="act-meter">
              <span>${progress.skipped ? "not on your tracks" : `${progress.done}/${progress.total} core`}</span>
              ${progressBar(progress.done, progress.total || 1)}
            </div>
          </div>
          <p class="act-intro">${esc(act.intro)}</p>
          <div class="qgrid">${cards || `<p class="muted">No ${filter} quests in this act on your tracks.</p>`}</div>
          <a class="boss-gate ${bossSt}" href="#/boss/${boss.id}">
            <span class="boss-glyph">${progress.bossCleared ? icon("check", 16) : icon("lock", 14)}</span>
            <span><strong>${esc(boss.name)}</strong><small>${progress.bossCleared ? "Cleared" : progress.skipped ? "Not required on your tracks" : bossSt === "ready" ? "Review unlocked" : bossSt === "locked" ? "Locked until the previous act clears" : "Prove the act's core quests"}</small></span>
            <span class="tag amber">${boss.xp} XP</span>
          </a>
        </section>`;
    }).join("");

    return `
      <div class="page-head">
        <div><p class="eyebrow">Campaign</p><h1>Twelve acts, one descent</h1><p class="lede">Every act is a lane of projects and one review. Clear the review to open the next act. Electives are optional; the bosses only ask for the quests on your tracks.</p></div>
        <div class="segmented" role="group" aria-label="Filter quests">
          ${["all", "core", "elective"].map((f) => `<button class="${filter === f ? "on" : ""}" data-action="map-filter" data-filter="${f}" type="button">${f === "all" ? "All quests" : f === "core" ? "My tracks" : "Electives"}</button>`).join("")}
        </div>
      </div>
      <div class="acts">${sections}</div>`;
  }

  /* ------------------------------------------------------------------- quest */

  function renderQuest(id) {
    const q = PROJECTS.get(id);
    if (!q) return `<section class="panel"><h1>Unknown quest</h1><p class="muted">${esc(id)} is not in the catalog.</p><a class="btn" href="#/map">Back to the map</a></section>`;
    const act = ACTS.get(q.act);
    const done = R.questDone(save, id);
    const st = statusOf(q);
    const boss = R.bossForAct(DATA, q.act);
    const core = R.isCoreQuest(DATA, q, tracks());
    const conceptRows = q.concepts.map((cid) => {
      const c = CONCEPTS.get(cid) || { name: cid, group: "", why: "" };
      const levels = tracks().map((t) => `${trackShort(t)} L${R.profileTarget(DATA, t, c)}`).join(" · ");
      return `<li><div><strong>${esc(c.name)}</strong><small>${esc(c.group)}</small><p>${rich(c.why)}</p></div><span class="levels">${esc(levels)}</span></li>`;
    }).join("");

    let body;
    if (done) {
      const entry = save.progress[id];
      body = `<div class="proven"><span class="big-check">${icon("check", 22)}</span><div><strong>Proven ${prettyDay(entry.at)}</strong><p>${esc(entry.proof)}</p></div></div>`;
    } else if (st === "locked") {
      const prev = DATA.acts[DATA.acts.findIndex((a) => a.id === q.act) - 1];
      const gate = prev ? R.bossForAct(DATA, prev.id) : null;
      body = `<div class="locked-note">${icon("lock", 18)}<div><strong>Locked</strong><p>Clear ${esc(gate ? gate.name : "the previous act")} to open this act. The review asks for the act's core quests, not every elective.</p><a class="btn ghost" href="#/boss/${gate ? gate.id : ""}">See the gate</a></div></div>`;
    } else {
      body = `
        <form class="proof-form" data-form="quest" data-id="${q.id}">
          <label class="field">
            <span>Paste the proof</span>
            <textarea name="proof" rows="4" required minlength="12" placeholder="What you ran, and the number or artefact it produced."></textarea>
          </label>
          <div class="form-foot">
            <p class="fine">${rich(q.proof)}</p>
            <button class="btn primary" type="submit">Bank ${q.xp} XP ${icon("arrow", 16)}</button>
          </div>
        </form>`;
    }

    return `
      <nav class="crumbs"><a href="#/map">Campaign</a><span>/</span><a href="#/map/act-${act.id}">Act ${act.id} · ${esc(act.name)}</a><span>/</span><span>${q.id}</span></nav>
      <section class="panel quest-page">
        <div class="quest-head">
          <div>
            <p class="eyebrow">${esc(q.pathway)} · ${esc(q.est)}</p>
            <h1>${esc(q.title)}</h1>
            <p class="lede">${rich(q.mission)}</p>
          </div>
          <div class="quest-badges">
            <span class="tag lime">${q.xp} XP</span>
            <span class="tag ${core ? "" : "amber"}">${core ? "core" : "elective"}</span>
            ${done ? `<span class="tag done">proven</span>` : ""}
          </div>
        </div>
        <div class="quest-grid">
          <div>
            <h2 class="section-title">Concepts forced</h2>
            <ul class="concept-list">${conceptRows}</ul>
          </div>
          <aside class="quest-side">
            <div class="side-block"><span class="eyebrow">The curse</span><p>${rich(q.shortcut)}</p></div>
            <div class="side-block"><span class="eyebrow">Proof gate</span><p>${rich(q.proof)}</p></div>
            <div class="side-block"><span class="eyebrow">Loot</span><p>${rich(q.reward)}</p></div>
          </aside>
        </div>
        <div class="quest-body">${body}</div>
      </section>`;
  }

  /* -------------------------------------------------------------------- boss */

  function renderBoss(id) {
    const boss = BOSSES.get(id);
    if (!boss) return `<section class="panel"><h1>Unknown review</h1><a class="btn" href="#/map">Back to the map</a></section>`;
    const act = ACTS.get(boss.act);
    const cleared = Boolean(save.bosses[id]);
    const available = R.bossAvailable(DATA, save, boss, tracks());
    const core = R.actCoreProjects(DATA, boss.act, tracks());
    const checklist = core.map((p) => {
      const done = R.questDone(save, p.id);
      return `<li class="${done ? "done" : ""}">${done ? icon("check", 14) : `<span class="box"></span>`}<a href="#/quest/${p.id}">${p.id} — ${esc(p.title)}</a></li>`;
    }).join("") || `<li class="empty">No core quests on your tracks. This act is elective.</li>`;

    let body;
    if (cleared) {
      const entry = save.bosses[id];
      body = `<div class="proven"><span class="big-check">${icon("check", 22)}</span><div><strong>Cleared ${prettyDay(entry.at)}</strong><p>${esc(entry.proof)}</p></div></div>`;
    } else if (core.length === 0) {
      body = `<div class="locked-note">${icon("spark", 18)}<div><strong>Optional review</strong><p>This act has no core quests on your tracks, so the review is not required and does not gate the next act. Take an elective in this act if you want the seal.</p><a class="btn ghost" href="#/map/act-${act.id}">Back to the act</a></div></div>`;
    } else if (!available) {
      body = `<div class="locked-note">${icon("lock", 18)}<div><strong>Not yet</strong><p>Prove every core quest in this act first. Electives do not gate the review.</p></div></div>`;
    } else {
      body = `
        <form class="proof-form" data-form="boss" data-id="${id}">
          <label class="field">
            <span>Paste the review evidence</span>
            <textarea name="proof" rows="5" required minlength="12" placeholder="The artefacts, the numbers, and the answer you gave when a number changed."></textarea>
          </label>
          <div class="form-foot">
            <p class="fine">${rich(boss.proof)}</p>
            <button class="btn primary" type="submit">Clear ${esc(boss.name)} · ${boss.xp} XP ${icon("arrow", 16)}</button>
          </div>
        </form>`;
    }

    return `
      <nav class="crumbs"><a href="#/map">Campaign</a><span>/</span><span>Act ${act.id}</span><span>/</span><span>${esc(boss.name)}</span></nav>
      <section class="panel boss-page">
        <p class="eyebrow">Act ${act.id} review · ${esc(act.name)}</p>
        <h1>${esc(boss.name)}</h1>
        <p class="lede">${rich(boss.brief)}</p>
        <div class="boss-grid">
          <div>
            <h2 class="section-title">The checklist the reviewer uses</h2>
            <ul class="checklist">${checklist}</ul>
            <p class="fine">The review is a conversation, not a quiz. Bring the artefact; the proof field is where you record what happened, not a promise.</p>
          </div>
          <aside class="quest-side">
            <div class="side-block"><span class="eyebrow">Reward</span><p>${boss.xp} XP and the act seal.</p></div>
            <div class="side-block"><span class="eyebrow">What counts</span><p>${rich(boss.proof)}</p></div>
          </aside>
        </div>
        <div class="quest-body">${body}</div>
      </section>`;
  }

  /* ------------------------------------------------------------------- atlas */

  function renderAtlas() {
    const cov = R.coverage(DATA, save, tracks());
    const groups = [...new Set(DATA.concepts.map((c) => c.group))];
    const cards = DATA.concepts.map((c) => {
      const target = R.conceptTarget(DATA, c.id, tracks());
      const level = R.masteryLevel(save, c.id);
      const entry = save.mastery[c.id] || {};
      const forced = FORCED.get(c.id) || [];
      const reached = target > 0 && level >= target;
      const levels = tracks().map((t) => `${trackShort(t)} L${R.profileTarget(DATA, t, c)}`).join(" · ");
      return `
        <article class="concept ${reached ? "reached" : ""}" data-concept="${c.id}" data-name="${esc((c.name + " " + c.id + " " + c.group + " " + c.why).toLowerCase())}" data-group="${esc(c.group)}" data-below="${reached ? "0" : "1"}">
          <div class="c-head">
            <div><strong>${esc(c.name)}</strong><code>${c.id}</code><span class="tag">${esc(c.group)}</span></div>
            <div class="c-target">target <b>${target ? "L" + target : "—"}</b></div>
          </div>
          <p class="c-why">${esc(c.why)}</p>
          <div class="c-meta"><span>${esc(levels)}</span><span>${plural(forced.length, "project")} ${forced.length === 1 ? "forces" : "force"} this</span></div>
          <div class="mastery" role="group" aria-label="Mastery level for ${esc(c.name)}">
            ${[0, 1, 2, 3, 4].map((n) => `<button type="button" class="${level === n ? "on" : ""}" data-action="mastery" data-cid="${c.id}" data-level="${n}" title="L${n}">L${n}</button>`).join("")}
          </div>
          <div class="retests">
            <span>Re-test:</span>
            ${[["d3", "day 3"], ["d10", "day 10"], ["d30", "day 30"]].map(([key, label]) => `<label class="tiny-check"><input type="checkbox" data-action="retest" data-cid="${c.id}" data-key="${key}" ${entry[key] ? "checked" : ""}><span>${label}</span></label>`).join("")}
          </div>
          <details class="forced"><summary>Forced by ${plural(forced.length, "project")}</summary><p>${forced.map((pid) => `<a href="#/quest/${pid}">${pid} ${esc(PROJECTS.get(pid).title)}</a>`).join("<br>") || "Ladder build only."}</p></details>
        </article>`;
    }).join("");

    return `
      <div class="page-head">
        <div><p class="eyebrow">Concept atlas</p><h1>${cov.reached} of ${cov.targeted} at target</h1><p class="lede">Mastery is not a checkbox. L2 means you can do it on a new dataset without notes; L3 means you can defend the choice. Set your level honestly, then re-test at day 3, 10, and 30.</p></div>
        <div class="atlas-score">${coverageRing(cov.pct)}<span id="cov-pct-label">${cov.reached}/${cov.targeted} concepts</span></div>
      </div>
      <div class="filters panel">
        <label class="search"><span class="sr">Search concepts</span><input type="search" id="atlas-search" placeholder="Search 88 concepts…" autocomplete="off"></label>
        <label class="select"><span class="sr">Filter by group</span><select id="atlas-group"><option value="all">All groups</option>${groups.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join("")}</select></label>
        <label class="switch"><input type="checkbox" id="atlas-below"> <span>Below target only</span></label>
        <span class="count" id="atlas-count">${DATA.concepts.length} shown</span>
      </div>
      <div class="concept-grid" id="atlas-list">${cards}</div>`;
  }

  function applyAtlasFilter() {
    const query = ($("#atlas-search") || {}).value || "";
    const group = ($("#atlas-group") || {}).value || "all";
    const below = Boolean($("#atlas-below") && $("#atlas-below").checked);
    const needle = query.trim().toLowerCase();
    let shown = 0;
    $$(".concept").forEach((node) => {
      const okQuery = !needle || node.dataset.name.includes(needle);
      const okGroup = group === "all" || node.dataset.group === group;
      const okBelow = !below || node.dataset.below === "1";
      const ok = okQuery && okGroup && okBelow;
      node.hidden = !ok;
      if (ok) shown += 1;
    });
    const count = $("#atlas-count");
    if (count) count.textContent = `${shown} shown`;
    const empty = $("#atlas-empty");
    if (empty) empty.hidden = shown !== 0;
  }

  /* ----------------------------------------------------------------- journal */

  function activity() {
    const events = [];
    for (const [id, entry] of Object.entries(save.progress)) {
      const p = PROJECTS.get(id);
      if (p && entry && entry.at) events.push({ kind: "quest", day: entry.at, title: `${id} · ${p.title}`, proof: entry.proof, xp: p.xp });
    }
    for (const [id, entry] of Object.entries(save.bosses)) {
      const b = BOSSES.get(id);
      if (b && entry && entry.at) events.push({ kind: "boss", day: entry.at, title: `${id} · ${b.name}`, proof: entry.proof, xp: b.xp });
    }
    for (const entry of save.log || []) {
      events.push({ kind: "session", day: entry.day, title: entry.note || "Work session", hours: entry.hours });
    }
    return events.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.kind.localeCompare(b.kind)));
  }

  function renderJournal() {
    const events = activity();
    const list = events.length
      ? events.map((e) => `
          <li class="event ${e.kind}">
            <span class="event-dot"></span>
            <div class="event-main">
              <div class="event-head"><strong>${esc(e.title)}</strong><time>${prettyDay(e.day)}</time></div>
              ${e.proof ? `<p class="event-proof">${esc(e.proof)}</p>` : ""}
              ${e.kind === "session" ? `<p class="muted small">${e.hours} h logged</p>` : ""}
            </div>
            <span class="tag ${e.kind === "boss" ? "amber" : e.kind === "session" ? "" : "lime"}">${e.kind === "quest" ? `+${e.xp} XP` : e.kind === "boss" ? `+${e.xp} XP` : `${e.hours} h`}</span>
          </li>`).join("")
      : `<li class="empty">No activity yet. Your first proof starts the record.</li>`;

    return `
      <div class="page-head">
        <div><p class="eyebrow">Journal</p><h1>The record</h1><p class="lede">Proofs, reviews, and sessions. Export it before you reset, and keep the JSON with the repo it describes.</p></div>
        <div class="head-actions">
          <button class="btn" data-action="export" type="button">${icon("export", 16)} Export save</button>
          <label class="btn ghost file-btn">${icon("import", 16)} Import<input type="file" id="import-file" accept="application/json,.json" hidden></label>
        </div>
      </div>
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head"><h2>Log a session</h2><span class="muted">${save.hours.toFixed(1)} h total</span></div>
          <form class="inline-form" data-form="log">
            <label class="field small"><span>Date</span><input type="date" name="day" value="${R.today()}"></label>
            <label class="field small"><span>Hours</span><input type="number" name="hours" min="0.25" max="16" step="0.25" value="1" required></label>
            <label class="field grow"><span>Note</span><input type="text" name="note" maxlength="200" placeholder="What moved?"></label>
            <button class="btn primary" type="submit">Log</button>
          </form>
          <p class="fine">A session keeps the streak but awards no XP. XP comes only from proof gates.</p>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Export / import</h2></div>
          <p class="muted">The save is plain JSON: proofs, mastery levels, re-tests, streak, hours. No account and no server. Import replaces the current save after validation.</p>
          <div class="head-actions"><button class="btn" data-action="export" type="button">Download JSON</button><label class="btn ghost file-btn">Choose file<input type="file" id="import-file-2" accept="application/json,.json" hidden></label></div>
        </section>
      </div>
      <section class="panel">
        <div class="panel-head"><h2>Timeline</h2><span class="muted">${plural(events.length, "entry", "entries")}</span></div>
        <ul class="timeline">${list}</ul>
      </section>`;
  }

  /* ---------------------------------------------------------------- trophies */

  function renderTrophies() {
    const xp = R.totalXP(DATA, save);
    const { current } = rank();
    const ranks = DATA.ranks.map((r) => {
      const active = r.title === current.title;
      const passed = xp >= r.xp;
      return `<li class="${active ? "active" : ""} ${passed ? "passed" : ""}"><span class="rank-dot"></span><span>${esc(r.title)}</span><small>${r.xp} XP</small></li>`;
    }).join("");
    const badges = DATA.badges.map((b) => {
      const earned = save.badges.includes(b.id);
      return `<article class="badge ${earned ? "earned" : "locked"}">
        <span class="badge-mark">${earned ? icon("check", 18) : icon("lock", 14)}</span>
        <strong>${esc(b.name)}</strong>
        <p>${esc(b.hint || conditionText(b.condition))}</p>
        <small>${earned ? "Earned" : conditionText(b.condition)}</small>
      </article>`;
    }).join("");
    return `
      <div class="page-head"><div><p class="eyebrow">Trophies</p><h1>${esc(current.title)}</h1><p class="lede">${xp} XP banked. Ranks are cumulative; badges are derived from proofs, hours, streaks, and mastery. Neither can be bought.</p></div></div>
      <div class="grid-2">
        <section class="panel"><div class="panel-head"><h2>Ranks</h2><span class="muted">${DATA.ranks.length} steps</span></div><ol class="ranks">${ranks}</ol></section>
        <section class="panel"><div class="panel-head"><h2>Badges</h2><span class="muted">${save.badges.length}/${DATA.badges.length}</span></div><div class="badge-grid">${badges}</div></section>
      </div>`;
  }

  function conditionText(c) {
    if (!c) return "";
    if (c.type === "quest-count") return `Prove ${c.value} quests`;
    if (c.type === "quest-ids") return `Prove ${c.value.join(", ")}`;
    if (c.type === "boss") return `Clear ${c.value}`;
    if (c.type === "boss-count") return `Clear ${c.value} bosses`;
    if (c.type === "streak") return `${c.value}-day streak`;
    if (c.type === "hours") return `Log ${c.value} hours`;
    if (c.type === "xp") return `Reach ${c.value} XP`;
    if (c.type === "mastery-count") return `${c.value} concepts at target`;
    return "";
  }

  /* ---------------------------------------------------------------- settings */

  function renderSettings() {
    const tracksHtml = DATA.profiles.map((p) => `
      <label class="track-line">
        <input type="checkbox" name="track" value="${p.id}" ${tracks().includes(p.id) ? "checked" : ""}>
        <span><strong>${esc(p.name)}</strong><small>${esc(p.who)}</small></span>
      </label>`).join("");
    return `
      <div class="page-head"><div><p class="eyebrow">Settings</p><h1>Your lab</h1><p class="lede">Everything here is local. There is no account, no sync, and no request leaving this file.</p></div></div>
      <div class="grid-2">
        <section class="panel">
          <h2>Profile</h2>
          <form data-form="profile" class="stack">
            <label class="field"><span>Name</span><input type="text" name="name" maxlength="60" value="${esc(save.profile.name)}"></label>
            <fieldset class="tracks"><legend>Tracks</legend><div class="track-lines">${tracksHtml}</div></fieldset>
            <p class="fine">The tracks decide which quests are core, which bosses are required, and which mastery targets the atlas measures. Pick at least one.</p>
            <button class="btn primary" type="submit">Save profile</button>
          </form>
        </section>
        <section class="panel">
          <h2>Display</h2>
          <div class="stack">
            <label class="switch"><input type="checkbox" data-action="theme-check" ${save.settings.theme === "dark" ? "checked" : ""}> <span>Dark console</span></label>
            <label class="switch"><input type="checkbox" data-action="motion-check" ${save.settings.reducedMotion ? "checked" : ""}> <span>Reduce motion</span></label>
            <p class="fine">The dark console is the intended look; the light theme is for daylight and printing. Motion follows your system preference as well.</p>
          </div>
          <h2 class="spaced">Data</h2>
          <div class="stack">
            <button class="btn" data-action="export" type="button">${icon("export", 16)} Export save</button>
            <label class="btn ghost file-btn">${icon("import", 16)} Import save<input type="file" id="import-file-3" accept="application/json,.json" hidden></label>
            <button class="btn danger" data-action="reset" type="button">Reset everything</button>
            <p class="fine">Reset wipes proofs, mastery, streaks, and hours in this browser. Export first if you want a copy.</p>
          </div>
        </section>
      </div>
      <section class="panel">
        <h2>About the data</h2>
        <div class="about-grid">
          <div><strong>${DATA.meta.quest_total}</strong><span>quests</span></div>
          <div><strong>${DATA.meta.boss_total}</strong><span>act reviews</span></div>
          <div><strong>${DATA.meta.concept_total}</strong><span>concepts</span></div>
          <div><strong>${DATA.meta.xp_total}</strong><span>XP available</span></div>
          <div><strong>${DATA.acts.length}</strong><span>acts</span></div>
          <div><strong>${DATA.badges.length}</strong><span>badges</span></div>
        </div>
        <p class="fine">Dataset version ${DATA.meta.version}. Generated from <code>data/curriculum.yaml</code>; the app never phones home.</p>
      </section>`;
  }

  /* ----------------------------------------------------------------- router */

  function parseRoute() {
    const hash = location.hash.replace(/^#\/?/, "");
    const [page, arg] = hash.split("/");
    return { page: page || "dashboard", arg };
  }

  function render() {
    applyTheme();
    if (fresh) {
      document.body.innerHTML = renderOnboarding();
      return;
    }
    const route = parseRoute();
    let content;
    let current = route.page;
    if (route.page === "dashboard") content = renderDashboard();
    else if (route.page === "map") content = renderMap();
    else if (route.page === "quest") { content = renderQuest(route.arg); current = "map"; }
    else if (route.page === "boss") { content = renderBoss(route.arg); current = "map"; }
    else if (route.page === "atlas") content = renderAtlas();
    else if (route.page === "journal") content = renderJournal();
    else if (route.page === "trophies") content = renderTrophies();
    else if (route.page === "settings") content = renderSettings();
    else { content = renderDashboard(); current = "dashboard"; }
    document.body.innerHTML = shell(content, current);
    if (route.page === "atlas") {
      const search = $("#atlas-search");
      if (search) search.addEventListener("input", applyAtlasFilter);
      const group = $("#atlas-group");
      if (group) group.addEventListener("change", applyAtlasFilter);
      const below = $("#atlas-below");
      if (below) below.addEventListener("change", applyAtlasFilter);
    }
    if (route.page === "map" && route.arg && route.arg.startsWith("act-")) {
      const target = document.getElementById(route.arg);
      if (target) target.scrollIntoView({ block: "start", behavior: save.settings.reducedMotion ? "auto" : "smooth" });
    }
  }

  /* --------------------------------------------------------------- handlers */

  function refreshAtlasScore() {
    const cov = R.coverage(DATA, save, tracks());
    const label = $("#cov-pct-label");
    if (label) label.textContent = `${cov.reached}/${cov.targeted} concepts`;
    const ring = $(".atlas-score .ring");
    if (ring) {
      ring.style.setProperty("--pct", cov.pct);
      const span = ring.querySelector("span");
      if (span) span.textContent = `${cov.pct}%`;
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;

    if (action === "map-filter") {
      ui.mapFilter = target.dataset.filter;
      render();
      return;
    }
    if (action === "theme") {
      save.settings.theme = save.settings.theme === "dark" ? "light" : "dark";
      S.persist(DATA, save);
      applyTheme();
      const btn = target;
      if (btn.tagName === "BUTTON") btn.textContent = save.settings.theme === "dark" ? "Light mode" : "Dark mode";
      return;
    }
    if (action === "mastery") {
      const cid = target.dataset.cid;
      const level = Number(target.dataset.level);
      const entry = save.mastery[cid] || { d3: false, d10: false, d30: false };
      entry.level = level;
      save.mastery[cid] = entry;
      persist();
      const row = target.closest(".concept");
      if (row) {
        row.querySelectorAll("[data-level]").forEach((b) => b.classList.toggle("on", Number(b.dataset.level) === level));
        const targetLevel = R.conceptTarget(DATA, cid, tracks());
        const reached = targetLevel > 0 && level >= targetLevel;
        row.classList.toggle("reached", reached);
        row.dataset.below = reached ? "0" : "1";
      }
      refreshAtlasScore();
      applyAtlasFilter();
      return;
    }
    if (action === "export") {
      const blob = new Blob([S.exportJSON(save)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gradient-academy-save-${R.today()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Save exported. Keep it with the projects it describes.");
      return;
    }
    if (action === "reset") {
      if (!window.confirm("Wipe every proof, mastery level, streak, and logged hour in this browser?")) return;
      save = S.reset(DATA, "Learner", DATA.meta.default_tracks);
      S.persist(DATA, save);
      fresh = true;
      render();
      return;
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target.matches('input[name="track"]')) {
      const card = target.closest(".track-card");
      if (card) card.classList.toggle("on", target.checked);
      return;
    }
    if (target.dataset.action === "retest") {
      const cid = target.dataset.cid;
      const key = target.dataset.key;
      const entry = save.mastery[cid] || { level: 0, d3: false, d10: false, d30: false };
      entry[key] = target.checked;
      save.mastery[cid] = entry;
      persist();
      return;
    }
    if (target.dataset.action === "theme-check") {
      save.settings.theme = target.checked ? "dark" : "light";
      S.persist(DATA, save);
      applyTheme();
      return;
    }
    if (target.dataset.action === "motion-check") {
      save.settings.reducedMotion = target.checked;
      S.persist(DATA, save);
      applyTheme();
      return;
    }
    if (target.matches("#import-file, #import-file-2, #import-file-3")) {
      const file = target.files && target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = S.importJSON(DATA, reader.result);
        if (!result.ok) {
          toast(result.error, "error");
          return;
        }
        if (!window.confirm("Replace the current save with this file?")) return;
        save = result.state;
        R.syncBadges(DATA, save, tracks());
        S.persist(DATA, save);
        fresh = false;
        render();
        toast("Save imported.");
      };
      reader.readAsText(file);
      target.value = "";
    }
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    const kind = form.dataset.form;
    if (!kind) return;
    event.preventDefault();
    const data = new FormData(form);

    if (kind === "begin") {
      const name = String(data.get("name") || "").trim();
      const chosen = data.getAll("track").map(String);
      if (chosen.length === 0) {
        toast("Pick at least one track.", "error");
        return;
      }
      save = S.defaultSave(DATA, name || "Learner", chosen);
      S.persist(DATA, save);
      fresh = false;
      location.hash = "#/dashboard";
      render();
      return;
    }

    if (kind === "quest") {
      const id = form.dataset.id;
      const result = R.completeQuest(DATA, save, id, data.get("proof"), tracks());
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      persist();
      render();
      window.scrollTo({ top: 0, behavior: save.settings.reducedMotion ? "auto" : "smooth" });
      toast(`+${result.xp} XP · ${id} proven`, "success");
      return;
    }

    if (kind === "boss") {
      const id = form.dataset.id;
      const result = R.clearBoss(DATA, save, id, data.get("proof"), tracks());
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      persist();
      render();
      window.scrollTo({ top: 0, behavior: save.settings.reducedMotion ? "auto" : "smooth" });
      toast(`+${result.xp} XP · ${id} cleared`, "success");
      return;
    }

    if (kind === "log") {
      const result = R.logSession(save, data.get("hours"), data.get("note"), data.get("day"));
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      persist();
      render();
      toast(`Logged ${Number(data.get("hours"))} h on ${prettyDay(result.day)}.`, "success");
      return;
    }

    if (kind === "profile") {
      const chosen = data.getAll("track").map(String);
      if (chosen.length === 0) {
        toast("Pick at least one track.", "error");
        return;
      }
      save.profile.name = String(data.get("name") || "").trim().slice(0, 60) || "Learner";
      save.profile.tracks = chosen;
      persist();
      render();
      toast("Profile saved. The map and coverage now follow these tracks.");
      return;
    }
  });

  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo({ top: 0, behavior: "auto" });
  });

  if (!location.hash) location.hash = "#/dashboard";
  render();
})();
