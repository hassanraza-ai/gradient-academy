# Gradient Academy v2 — working plan

Status: **v3 content pass shipped** (2026-12-01). This file records what landed,
what changed from the first draft, and what is deliberately deferred.

v3 replaced the generated quest prose with hand-authored briefs, inputs,
deliverables, definitions of done, and four hands-on steps per quest, tied
resources to the concepts each quest forces, and added a live link checker plus
build guards against boilerplate.

The v1 app is live. v2 changes the *contract*: a quest is no longer "paste three
words, get XP". It is a signed, timed, checklist-backed piece of work, and the
app makes the honest path the specific one.

---

## 1. Integrity core — done

- [x] **Honesty pledge** before the first quest. One screen, four commitments,
      a required typed phrase ("I will show my work"), and a stored signature
      (`profile.pledge = { version, at, phrase }`). Imported saves without a
      pledge are stopped at the pledge screen. Settings shows the signature and
      allows re-signing.
- [x] **Task checklists per quest.** Every quest has 5–8 tasks (`tasks: [{ text,
      detail }]`), four of them authored for that quest. All boxes must be ticked before the completion form opens.
      Ticking is stored with a timestamp per task.
- [x] **Minimum practice time.** Every quest has `min_minutes` (real practice,
      not reading time). A visible countdown ring + digits sits on the quest
      page. "Start practice" begins it; pause is allowed and recorded. The timer
      survives reloads and is stored per quest
      (`practice: { [qid]: { ms, running, last } }`).
- [x] **Completion gate order:** pledge signed → role unlocked → every task
      ticked → practice time served → spoken declaration. The UI states the next
      unmet requirement instead of a generic error.
- [x] **Completed work moves down.** Inside a role, open/in-progress quests come
      first and completed quests fold into a "Completed in this role" drawer.
      Cleared roles fold into a single drawer at the bottom of the campaign; a
      "Show all roles" toggle restores the full map.

## 2. Evidence model — changed by decision

- [x] **Spoken declaration, not an evidence bundle.** After the tasks and the
      timer, the app shows the exact sentence with your name, the quest id, and
      the minimum time. You say it out loud, tick the sign-off, and may add a
      journal note. The save stores the declaration, date, and note.
- [x] **Journal** renders the declaration and the note, so the record is
      auditable later.
- [x] **Export/import** carries sign-offs, task ticks, practice records, and
      notes. v1 saves are migrated: their single `proof` becomes a legacy
      `declaration`, and the pledge screen appears before new completions.
- [ ] **Structured evidence bundle** (artifact, command output, measured number,
      failure note, skeptic answer) is deferred. The user chose the spoken
      declaration; the checklist and timer carry the weight instead.

> No offline app can verify work. The goal is to make lying deliberate and
> dated, and to make the honest path faster than the alternative.

## 3. Acts became roles — done

- [x] Each act is a **role**, with who you are, what the role ships, the review
      panel's questions, and a portfolio target.
- [x] Every project is rewritten in that role's voice with a precise brief,
      inputs, deliverables, definition of done, the trap, and resources.
- [x] Project fields: `role`, `brief`, `inputs`, `deliverables`, `done`, `tasks`,
      `min_minutes`, `resources`.
- [x] The 12 existing lanes were retitled as roles. Project sets and progression
      are unchanged, so saves survive.

Roles: Foundations Engineer, Data Analyst, Applied ML Engineer, Data/Feature
Engineer, Evaluation Engineer, Experimentation Engineer, ML Service Engineer,
Decision Scientist, Deep Learning Engineer, MLOps Engineer, Research Engineer,
Founding AI Engineer.

## 4. Resources for every step — done except live link checks

- [x] 2–4 resources per quest: `{ type, title, author, url, cost, use }`.
- [x] Free-first. Paid items are labelled **PAID** and every quest still has at
      least two free resources.
- [x] `use` names a chapter, lesson, episode, or paper section.
- [x] Resources draw from official docs (Python, NumPy, pandas, scikit-learn,
      PyTorch, Hugging Face), 3Blue1Brown, StatQuest, Dive into Deep Learning,
      Kaggle Learn, Full Stack Deep Learning, Made With ML, Google SRE, Chip
      Huyen, Lil'Log, Spinning Up, arXiv, and comparable free sources.
- [ ] **Live URL checking at build time** (`scripts/check_links.py`) is
      deferred: it needs network access and would make offline builds flaky.
      URLs are curated and stable, but not yet machine-checked.

## 5. Concept atlas — kept and reframed

- [x] Plain-language "why this page exists" banner: retention, not completion.
- [x] Every concept has a **60-second self-test**, not only a rating button.
- [x] "Taught by" projects and "probed in" role reviews are shown.
- [x] Completed work suggests a level; the learner must accept it explicitly.
- [x] The standalone atlas page stays.

## 6. QA and delivery

- [x] Rules tests for pledge, task gating, time gating, declaration, and the
      completion order.
- [x] Store tests for v1→v2 migration, task/practice sanitising, and malformed
      imports.
- [x] Build validation for roles, task counts, `min_minutes`, resources, and
      concept self-tests.
- [x] Browser e2e: onboarding → pledge → timer → tasks → served time → sign-off
      → reload → journal. The harness now fails if the title is not `E2E PASS`.
- [x] Regenerate all README screenshots. Onboarding and dashboard are current
      v2 shots, and the dashboard save is labelled demo data.
- [x] Commit and push; GitHub Pages built `609e777` and the live file carries
      the pledge, role copy, and v2 quest contract.
- [x] No fabricated progress in the repo: the shipped save is empty and
      screenshots are labelled demo data.

## 7. Content standard — authored for all 80 projects (v3 pass)

A quest is acceptable only if a motivated beginner can answer, from the page
alone:

1. What exactly do I build or measure?
2. What data/inputs do I start from?
3. What are the deliverables (files, commands, numbers)?
4. How do I know it is done (a runnable check, not an opinion)?
5. What is the trap that makes it feel done when it is not?
6. What must I be able to explain afterwards?
7. Where do I learn the missing piece (specific resource + section)?
8. How long is the minimum real practice?

- [x] **All 80 briefs rewritten by hand.** The first pass was generated from each
      quest's proof, trap, and concepts; the v3 pass replaced every generated
      brief, inputs list, deliverable, definition of done, and all four hands-on
      steps with quest-specific prose in `scripts/quest_content.py`.
- [x] **Resources tied to concepts.** Each quest draws 2–3 sources from the
      concepts it forces, with the exact chapter or section in `use`. Every quest
      has at least two free sources; no quest depends on a paid one.
- [x] **Live link check.** `scripts/check_links.py` checks all 76 unique URLs.
      Current run: 73 ok, 3 blocked by bot walls (DVC, OWASP, Wikipedia), 0 failed.
- [x] **Build guards against boilerplate.** A brief under 120 characters, a task
      under 30, a repeated task or brief, a paid-only resource set, or fewer than
      five tasks fails the build. `tests/test_build.py` also fails if the YAML
      drifts from the authored content.

---

## Decisions (2026-11-30)

1. **Evidence model — spoken declaration.** No artifact bundle, no free-text
   proof. After the tasks are ticked and the minimum time is served, the app
   shows the exact sentence to say out loud; the learner ticks "I said it and it
   is true" and signs off. The signature is stored with the timestamp and the
   sentence. Optional note stays for the journal. The pledge is what makes this
   more than a button.
2. **Roles — retitle the 12 lanes.** Each existing act became a role. Project
   sets and progression stayed.
3. **Timer — wall-clock with pause.** Counts real elapsed time while running,
   survives reloads, pause is recorded.
4. **Atlas — keep and reframe** as the retention ledger, with a why-banner and
   concrete self-tests.
