# Gradient Academy

A build-first, offline academy for people who want to become **AI engineers and
researchers** rather than course collectors.

One HTML file. Double-click it. No account, no server, no install, no telemetry.

- **80 projects** across **12 job-role acts**, each with a checklist, a practice
  timer, and a spoken sign-off
- **A signed honesty pledge** before the first quest; imported saves must sign too
- **12 role reviews** that only unlock when the role's core work is signed off
- **88 concepts** with a 60-second self-test and a mastery scale from L0
  (recognise) to L4 (extend and teach)
- **27 badges**, 9 ranks, 6,030 XP, and a spaced re-test ritual at day 3 / 10 / 30
- **Free-first resources** on every quest, with the exact section to use
- Three selectable tracks: **AI Engineer**, **Analyst**, **Researcher**

> The work is the point. XP is only a receipt.

![Gradient Academy onboarding with three track choices](docs/onboarding.png)

*Screenshots use a demo save. They are not the author's progress.*

---

## Run it

### One click

Open `index.html` in any modern browser. That is the whole app — the dataset,
styles, and engine are inlined into that single file, and nothing is fetched.

### Recommended: local server

Some browsers restrict `localStorage` on `file://`. If your progress does not
survive a reload, use the bundled server:

```bash
./start.sh          # macOS / Linux
start.cmd           # Windows
```

It serves the folder on `127.0.0.1:8765` (or the next free port), opens the
browser, and prints the URL. Python 3 is the only requirement, and it is already
on most machines.

### Hosted

If GitHub Pages is enabled for this repository, the same file is available at
`https://<owner>.github.io/gradient-academy/`.

---

## How it works

Three layers, one save file.

### 1. The campaign

![The dashboard: rank, XP, coverage, next quest, and role progress](docs/dashboard.png)

Twelve roles, each a lane of projects plus one review. A quest is only playable
when its role is open, and a role only opens when the previous review is
cleared. Every quest carries:

| Field | Meaning |
|---|---|
| **Brief** | What you build, the inputs, and the trap the quest exists to test |
| **Deliverables** | The files, commands, and numbers that count as output |
| **Definition of done** | A runnable check, not an opinion |
| **Practice checklist** | 5–8 concrete tasks; every box must be ticked |
| **Minimum practice** | Real hands-on minutes, shown as a live countdown ring |
| **Resources** | 2–4 free-first links, each with the exact chapter or lesson |
| **Sign-off** | The sentence you say out loud before you record it |

![A quest page: brief, deliverables, definition of done, concepts, checklist,
practice timer, and free resources](docs/quest.png)

A quest is complete only when the pledge is signed, the role is open, every
task is ticked, the minimum practice is served, and the spoken declaration is
confirmed. The UI names the next unmet requirement instead of showing a generic
error. Completed quests sink to the bottom of their role, and cleared roles fold
into a drawer so the active work stays near the top.

### 2. The honesty contract

The app runs offline and cannot verify your work. It does not pretend otherwise.
Instead it makes the honest path specific:

- an explicit pledge with a typed phrase and a stored date,
- a checklist that is only useful if you did the tasks,
- a wall-clock timer with pause, stored across reloads,
- a completion sentence with your name, the quest id, and the minimum time,
- a journal note for what you skipped or would do differently.

Lying is still possible. It is now deliberate, dated, and visible in the record
you export.

### 3. Roles

| # | Role | What it ships |
|---|---|---|
| 00 | Foundations Engineer | A reproducible repo, a shell/notebook workflow, a one-command analysis template |
| 01 | Data Analyst | Hand-checked NumPy, a coverage simulation, a cleaned table with decision plots |
| 02 | Applied ML Engineer | Classification and regression baselines, error analysis, a model card |
| 03 | Data/Feature Engineer | A leak-proof pipeline, a feature bake-off, a slice report |
| 04 | Evaluation Engineer | Cost-sensitive thresholds, time-aware validation, an error playbook |
| 05 | Experimentation Engineer | Seeded runs, budgeted search, checkpoint/resume evidence |
| 06 | ML Service Engineer | A validated API, batch/online parity, prediction logs |
| 07 | Decision Scientist | Pre-registered comparisons, causal caution, a decision memo |
| 08 | Deep Learning Engineer | Autograd to attention, trained models, an eval harness |
| 09 | MLOps Engineer | Packages, CI, containers, SLOs, drift, rollback, threat model |
| 10 | Research Engineer | An annotated paper, a reproduction, ablations, a public report |
| 11 | Founding AI Engineer | One system built, evaluated, shipped, and defended end to end |

Each role has its own review questions, portfolio target, project briefs, and
resources. The project sets are the same lanes as v1, so saves and progression
survive.

### 4. The concept atlas

Every project forces at least one concept. The atlas is the **retention ledger**:
it records whether an idea survived after the project. For each concept it shows:

- your **target level** on each selected track,
- the projects that teach it,
- a **60-second self-test** you answer without notes,
- a suggested level from completed work that you must confirm,
- three **re-test checkboxes** for day 3, day 10, and day 30.

Mastery is deliberately self-reported. The app can record that you signed off a
quest; it cannot verify that you understand backprop. The self-test and re-tests
are the honesty mechanism: if you cannot redo it cold, lower the level.

### Tracks

The target level for a concept is the **maximum across your selected tracks**,
so a dual track is genuinely harder, not a relabelling.

| Track | Aimed at | Evidence it asks for |
|---|---|---|
| **AI Engineer** | Shipping evaluated ML and LLM systems | Deployed service, model card, slice report, rollback drill |
| **Analyst** | Decisions that survive scrutiny | Decision memo, pre-registered comparison, fairness audit |
| **Researcher** | Reproducing and extending results | Reproduction table with seeds, ablation, falsifiers |

The two default tracks are Engineer + Researcher. Untick one during onboarding
if you are focused; the map, the required reviews, and the atlas targets all
adapt.

### Progress rules

- XP comes **only** from quest sign-offs and role reviews. Logged sessions keep
  the streak but award no XP.
- A quest requires the pledge, every task, the minimum practice, and the
  declaration. There is no free-text proof to game.
- A review requires every **core** quest in its role on your tracks. Electives
  never gate a review.
- If a role has no core quests on your tracks, it is skipped rather than blocked,
  and the next role opens.
- Streaks are per calendar day, advance by one, reset after a missed day, and
  keep the best run.
- Badges are derived from the save every time it changes. They cannot be bought,
  edited, or imported as earned without the underlying signed work.

---

## Privacy and your data

- Everything lives in `localStorage` under `gradient-academy-save-v1`.
- There is no network request in the app. Search the built file for `fetch` or
  `XMLHttpRequest`; there are none.
- **Export** writes a plain JSON file: sign-offs, notes, task ticks, practice
  records, mastery, re-tests, streak, hours. **Import** validates it before
  replacing anything.
- The repository contains no name, email, location, or account identifier. The
  app asks only for a display name, and you can leave it blank.

Clearing site data deletes the save. Export before you reset.

---

## Edit the curriculum

`data/curriculum.yaml` is the single source of truth for the build. The prose
for each quest (brief, inputs, deliverables, done, steps) is authored in
`scripts/quest_content.py` and copied into the YAML, so the long text is
reviewable in one place and the build still has one input file. `index.html` is
generated; do not edit it by hand.

```bash
python3 scripts/apply_content.py    # copy authored prose into the YAML
python3 scripts/build.py            # validate + write index.html
python3 scripts/build.py --report   # validate only
python3 scripts/build.py --check    # fail if index.html is stale
python3 scripts/check_links.py      # network check of every resource URL
```

The build refuses to write a dataset with:

- unknown concept, boss, badge, act, or profile references,
- duplicate ids,
- a non-increasing rank ladder or a first rank above 0 XP,
- a badge condition the engine cannot evaluate,
- a profile with no default for a concept group,
- metadata counts that disagree with the arrays,
- an act without a role, review questions, portfolio, or role voice,
- a quest without a specific brief (120+ chars), inputs, two deliverables, a
  runnable definition of done, 5–8 tasks with real detail, a positive
  `min_minutes`, or 2–4 resources of which at least two are free,
- a task shorter than 30 characters, a repeated task, or a brief copied from
  another quest,
- a resource with no `https` URL, title, or use,
- a concept without a self-test.

A small number of concepts are **ladder-only** (no project forces them). The
build warns about those instead of failing, and the atlas labels them.

### Adding a project

1. Add the entry to `projects:` with `id`, `title`, `act`, `xp`, `est`,
   `concepts`, `shortcut`, `proof`, `mission`, `reward`, `pathway`, `tier`.
2. Write the quest in `scripts/quest_content.py`: `brief`, `inputs`,
   `deliverables`, `done`, and four hands-on `steps`. Then run
   `python3 scripts/apply_content.py`, which adds the role voice, the 5–8 task
   checklist, the resources for the forced concepts, and `min_minutes`.
3. Point every `concepts` id at an existing concept with a resource mapping in
   `CONCEPT_RESOURCES`.
4. Bump `meta.quest_total` and `meta.xp_total`.
5. Run `python3 scripts/build.py` and `python3 scripts/check_links.py`.

### Adding a concept

Add it to `concepts:` with `id`, `name`, `group`, `level`, `why`, `self_test`,
then make sure every profile either covers its group in `defaults` or pins it in
`overrides`. A concept no project forces will only ever be ladder-only.

---

## Repository layout

```
index.html               generated single-file app (committed on purpose)
app/
  rules.js               pure rules: gating, XP, ranks, badges, streaks
  store.js               versioned save, sanitise, import/export
  app.js                 hash router and nine screens
  styles.css             charcoal console, lime signal, amber review
data/
  curriculum.yaml        80 role projects, 12 roles, 88 concepts, badges, ranks
scripts/
  build.py               validate the dataset, inline everything
  quest_content.py       authored briefs, steps, and concept resources
  apply_content.py       copy the authored prose into curriculum.yaml
  check_links.py         network check of every resource URL
  serve.py               localhost server + browser open
tests/
  rules.test.js          pledge, tasks, timer, gating, XP, badges, streaks
  store.test.js          sanitising, v1→v2 migration, round-trips, bad imports
  integration.test.js    runs against the built index.html
  browser-e2e.html       real-browser harness: pledge → timer → tasks → reload
  test_build.py          validator, authored-content drift, build determinism
  fixtures.js            a tiny synthetic dataset
Makefile                 content, build, check, test, links, serve
start.sh / start.cmd     one-click launchers
```

## Develop

Requirements: Python 3.10+ with PyYAML, and Node 20+ for the JS tests.

```bash
make content   # apply authored quest prose, then rebuild
make build     # regenerate index.html
make check     # fail if the artifact is stale
make test      # python + node test suites
make links     # network check of the resource URLs (not part of the build)
make e2e       # headless Chrome: pledge → timer → tasks → sign-off → reload
make serve     # localhost preview
```

`make e2e` needs Chrome or Chromium; it skips cleanly if neither is installed.
The rules layer has no DOM dependency, which is why the same functions the UI
uses are the ones the tests exercise. If a claim about progress is not enforced
in `app/rules.js`, the UI cannot enforce it either.

## License

MIT. See [LICENSE](LICENSE).
