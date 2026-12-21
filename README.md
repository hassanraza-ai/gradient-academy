<h1 align="center">Gradient Academy</h1>

<p align="center">
  <img src="docs/gradient-academy-cover.svg" width="1200" alt="Gradient Academy: an offline build-first AI curriculum with 80 projects, 12 roles, and 88 concepts.">
</p>

<p align="center"><strong>Build AI projects you can explain, reproduce, and defend.</strong></p>

<p align="center">
  <a href="https://hassanraza-ai.github.io/gradient-academy/"><strong>Launch the academy</strong></a>
  · <a href="#run-it">Run offline</a>
  · <a href="#how-it-works">How it works</a>
  · <a href="docs/academy-guide.md#tracks">Compare tracks</a>
  · <a href="#develop">Develop</a>
</p>

Gradient Academy is a free-first, offline learning campaign for aspiring AI
engineers, analysts, and researchers. Pick a track, build artifacts with
explicit acceptance checks, and come back to the concepts after the work is
done. The app ships as one HTML file and requires no account or installation.

![Demo dashboard showing rank, XP, concept coverage, a next quest, and role progress](docs/dashboard.png)

*Example dashboard from a demo save, not the author’s personal progress.*

## Run it

**Online:** [Launch Gradient Academy](https://hassanraza-ai.github.io/gradient-academy/) and choose your tracks. The hosted app is the same single HTML file as the offline copy.

**Offline:** [Download the ZIP](https://github.com/hassanraza-ai/gradient-academy/archive/refs/heads/main.zip),
extract it, and open `index.html` in a modern browser. No build is needed.

If your browser does not keep progress for files opened directly, use the
bundled localhost server with Python 3:

```sh
python3 scripts/serve.py
```

Or use [`start.sh`](start.sh) on macOS/Linux or [`start.cmd`](start.cmd) on
Windows. The launcher prints the address and opens the browser. It defaults to
port 8765 and uses the next free port if needed.

## How it works

| Stage | What you do |
| --- | --- |
| **Build** | Follow a project brief and checklist, produce the required files or results, and run a concrete definition-of-done check. |
| **Show your work** | Record practice, sign off on your work, and unlock the next role through a review of its core projects. |
| **Return to it** | Use the concept atlas for a 60-second self-test, then re-test at days 3, 10, and 30. |

| Track | An example of the evidence you build |
| --- | --- |
| **AI Engineer** | An evaluated service, a model card, and a rollback drill |
| **Analyst** | A decision memo and a pre-registered comparison |
| **Researcher** | A reproduction table, seeded runs, and an ablation |

The app cannot verify your work for you. Its pledge, timer, checklist and
self-tests help you keep an honest record. **XP is a receipt, not a credential.**

[See a project brief](docs/quest.png) · [See the track picker](docs/onboarding.png) · [Read the full curriculum and progression guide](docs/academy-guide.md)

## Privacy and your data

Progress stays in your browser. The online and offline copies do not share a
save automatically. Use **Export** in the copy you want to leave, then **Import**
in the copy you want to use. Export before clearing site data. The app validates
the save before replacing your current progress.

## Develop

The curriculum source is [`data/curriculum.yaml`](data/curriculum.yaml);
[`scripts/quest_content.py`](scripts/quest_content.py) holds the authored quest
prose and resources. [`scripts/build.py`](scripts/build.py) inlines the app and
data into `index.html`. Edit the sources, not the generated HTML.

With Python 3.10+ and PyYAML, and Node 20+ for JavaScript tests:

```sh
make check
make test
```

[Editing the curriculum](docs/academy-guide.md#edit-the-curriculum) · [Repository layout](docs/academy-guide.md#repository-layout) · [MIT + NO CLAUDE License (MITNC-1.0) (LicenseRef-MITNC-1.0)](LICENSE)
