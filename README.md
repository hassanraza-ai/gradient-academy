# Gradient Academy

A build-first, offline academy for people who want to become **AI engineers and
researchers** rather than course collectors.

One HTML file. Double-click it. No account, no server, no install, no telemetry.

- **80 projects** across 12 acts, each with a proof gate the app refuses to fake
- **12 act reviews** (bosses) that only unlock when the act's core work is proven
- **88 concepts** with a mastery scale from L0 (recognise) to L4 (extend and teach)
- **27 badges**, 9 ranks, 6,030 XP, and a spaced re-test ritual at day 3 / 10 / 30
- Three selectable tracks: **AI Engineer**, **Analyst**, **Researcher**

> The curriculum is the point. XP is only a receipt.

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

Two layers, one save file.

### 1. The campaign

![The dashboard: rank, XP, coverage, next quest, and act progress](docs/dashboard.png)

Twelve acts, each a lane of projects plus one review. A quest is only playable
when its act is open, and an act only opens when the previous review is cleared.
Every quest carries:

| Field | Meaning |
|---|---|
| **Concepts forced** | The ideas the project cannot be finished without |
| **The curse** | The shortcut you are not allowed to take |
| **Proof gate** | The artifact or number that counts as done |
| **Loot** | What you can now defend |

The proof field is validated: placeholders like `done`, `ok`, or `n/a` are
rejected, and so is anything under three words. XP is recomputed from proofs,
never stored as a mutable counter.

Acts:

| # | Act | What it settles |
|---|---|---|
| 00 | Boot Camp | A repo someone else can run |
| 01 | Number Sense | Vectors, uncertainty, and a real table |
| 02 | The First Model | Beat a baseline honestly |
| 03 | The Pipeline | Preprocessing that cannot see the future |
| 04 | The Verdict | Metrics, costs, and honest uncertainty |
| 05 | The Machine Room | Experiments that reproduce |
| 06 | The Port | Serve it, log it, notice when it breaks |
| 07 | The Analyst's Table | Decisions that survive scrutiny |
| 08 | The Deep End | Gradients, attention, and evals |
| 09 | The Control Room | Ship it, watch it, roll it back |
| 10 | The Lab | Reproduce, ablate, and write it down |
| 11 | The Vault | One system, defended |

### 2. The concept atlas

Every project forces at least one concept. The atlas shows, per concept:

- your **target level** on each selected track,
- the projects that force it,
- your **self-assessed level** (L0–L4),
- three **re-test checkboxes** for day 3, day 10, and day 30.

Mastery is deliberately self-reported. The app can verify that you wrote a
proof; it cannot verify that you understand backprop. The re-tests are the
honesty mechanism: if you cannot redo it cold, lower the level.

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

- XP comes **only** from quest proofs and act reviews. Logged sessions keep the
  streak but award no XP.
- A review requires every **core** quest in its act on your tracks. Electives
  never gate a review.
- If an act has no core quests on your tracks, it is skipped rather than
  blocked, and the next act opens.
- Streaks are per calendar day, advance by one, reset after a missed day, and
  keep the best run.
- Badges are derived from the save every time it changes. They cannot be
  bought, edited, or imported as earned without the underlying proof.

---

## Privacy and your data

- Everything lives in `localStorage` under `gradient-academy-save-v1`.
- There is no network request in the app. Search the built file for `fetch` or
  `XMLHttpRequest`; there are none.
- **Export** writes a plain JSON file: proofs, mastery, re-tests, streak, hours.
  **Import** validates it before replacing anything.
- The repository contains no name, email, location, or account identifier. The
  app asks only for a display name, and you can leave it blank.

Clearing site data deletes the save. Export before you reset.

---

## Edit the curriculum

`data/curriculum.yaml` is the single source of truth. `index.html` is generated;
do not edit it by hand.

```bash
python3 scripts/build.py           # validate + write index.html
python3 scripts/build.py --report  # validate only
python3 scripts/build.py --check   # fail if index.html is stale
```

The build refuses to write a dataset with:

- unknown concept, boss, badge, act, or profile references,
- duplicate ids,
- a non-increasing rank ladder or a first rank above 0 XP,
- a badge condition the engine cannot evaluate,
- a profile with no default for a concept group,
- metadata counts that disagree with the arrays.

A small number of concepts are **ladder-only** (no project forces them). The
build warns about those instead of failing, and the atlas labels them.

### Adding a project

1. Add the entry to `projects:` with `id`, `title`, `act`, `xp`, `est`,
   `concepts`, `shortcut`, `proof`, `mission`, `reward`, `pathway`, `tier`.
2. Point every `concepts` id at an existing concept.
3. Bump `meta.quest_total` and `meta.xp_total`.
4. Run `python3 scripts/build.py` and confirm every reference resolves.

### Adding a concept

Add it to `concepts:` with `id`, `name`, `group`, `level`, `why`, then make sure
every profile either covers its group in `defaults` or pins it in `overrides`.
A concept no project forces will only ever be ladder-only.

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
  curriculum.yaml        80 projects, 12 acts, 88 concepts, badges, ranks
scripts/
  build.py               validate the dataset, inline everything
  serve.py               localhost server + browser open
tests/
  rules.test.js          gating, XP, badges, streaks (node:test)
  store.test.js          sanitising, round-trips, bad imports
  integration.test.js    runs against the built index.html
  browser-e2e.html       real-browser harness: onboarding → proof → reload
  test_build.py          validator rejections and build determinism
  fixtures.js            a tiny synthetic dataset
Makefile                 build, check, test, serve
start.sh / start.cmd     one-click launchers
```

## Develop

Requirements: Python 3.10+ with PyYAML, and Node 20+ for the JS tests.

```bash
make build     # regenerate index.html
make check     # fail if the artifact is stale
make test      # python + node test suites
make e2e       # headless Chrome: onboarding → proof → reload → journal
make serve     # localhost preview
```

`make e2e` needs Chrome or Chromium; it skips cleanly if neither is installed.
The rules layer has no DOM dependency, which is why the same functions the UI
uses are the ones the tests exercise. If a claim about progress is not enforced
in `app/rules.js`, the UI cannot enforce it either.

## License

MIT. See [LICENSE](LICENSE).
