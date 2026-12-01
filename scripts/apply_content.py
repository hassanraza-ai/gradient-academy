#!/usr/bin/env python3
"""Apply the authored quest content to data/curriculum.yaml.

The YAML stays the file the build reads; this script is how the editorial
content in scripts/quest_content.py gets there. Running it twice is safe.

    python3 scripts/apply_content.py
    python3 scripts/build.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import quest_content as C  # noqa: E402

DATA = ROOT / "data" / "curriculum.yaml"

HEADER = """# Gradient Academy curriculum.
#
# One file is the whole app: concept registry, 80 role projects, 12 role
# acts, 12 reviews, 9 ranks, 27 badges, and three competency profiles.
# Run `python3 scripts/build.py` to regenerate index.html. Never edit
# index.html by hand.
#
# v2 fields: acts[].role / who / ships / review_questions / portfolio;
# projects[].role / brief / inputs / deliverables / done / tasks /
# min_minutes / resources; concepts[].self_test. A quest is not complete
# until the pledge is signed, every task is ticked, min_minutes of
# practice is served, and the spoken declaration is signed.
#
# Quest prose is authored in scripts/quest_content.py and copied here by
# scripts/apply_content.py. tests/test_build.py fails if they drift.
"""

# A general resource to top up a quest whose concepts map to only one source.
ACT_FALLBACK = {
    0: ("missing-semester", "Lecture 2 and 6: the shell and version control habits behind this quest."),
    1: ("think-stats", "Chapters 5–8: the estimation and testing behind this quest."),
    2: ("google-ml-rules", "The rules on baselines, holdouts, and iteration."),
    3: ("sklearn-pipelines", "§6.1: the pipeline contract every feature step must satisfy."),
    4: ("google-ml-rules", "The rules on metric choice and slice reporting."),
    5: ("turing-way", "The reproducible-research chapter: environments, seeds, and records."),
    6: ("google-sre-slo", "Chapter 4: the measurement discipline behind a service."),
    7: ("google-tech-writing", "Technical Writing One: the memo and one-pager structure."),
    8: ("d2l", "The chapter that matches this build; run the notebook before adapting it."),
    9: ("google-sre-release", "The release-engineering chapter: canaries, rollbacks, and change budgets."),
    10: ("turing-way", "The reproducible-research chapters: environments and run scripts."),
    11: ("google-sre-slo", "Chapter 4: the operating discipline a shipped system needs."),
}


def first_sentence(text: str) -> str:
    cut = text.find(". ")
    return text if cut == -1 else text[: cut + 1]


def resources_for(project: dict) -> list[dict]:
    seen: set[str] = set()
    chosen: list[dict] = []
    for concept in project["concepts"]:
        for key, use in C.CONCEPT_RESOURCES.get(concept, []):
            if key in seen:
                continue
            seen.add(key)
            resource = dict(C.RESOURCES[key])
            resource["use"] = use
            chosen.append(resource)
            if len(chosen) == 3:
                return chosen
    if len(chosen) < 2:
        key, use = ACT_FALLBACK[project["act"]]
        if key not in seen:
            resource = dict(C.RESOURCES[key])
            resource["use"] = use
            chosen.append(resource)
    return chosen[:3]


def tasks_for(project: dict, index: int) -> list[dict]:
    entry = C.QUESTS[project["id"]]
    setup = C.SETUP[project["act"]].format(pid=project["id"])
    tasks = [{"text": setup, "detail": "This is the reproducibility contract: a stranger clones, reads, and runs the same commands."}]
    for text, detail in entry["steps"]:
        tasks.append({"text": text, "detail": detail})
    final = C.FINAL[index % len(C.FINAL)]
    tasks.append({"text": final, "detail": "The signed note is short, but it must name the failure and the fix, not just the result."})
    return tasks


def main() -> int:
    data = yaml.safe_load(DATA.read_text())
    projects = {project["id"]: project for project in data["projects"]}

    missing = sorted(set(projects) - set(C.QUESTS))
    extra = sorted(set(C.QUESTS) - set(projects))
    if missing or extra:
        raise SystemExit(f"content mismatch: missing={missing} extra={extra}")

    for index, (qid, project) in enumerate(projects.items()):
        entry = C.QUESTS[qid]
        project["brief"] = entry["brief"]
        project["mission"] = first_sentence(entry["brief"])
        project["inputs"] = entry["inputs"]
        project["deliverables"] = list(entry["deliverables"])
        project["done"] = entry["done"]
        project["tasks"] = tasks_for(project, index)
        project["resources"] = resources_for(project)

    data["meta"]["version"] = 3
    DATA.write_text(HEADER + yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=100))
    print(f"applied authored content to {len(projects)} quests")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
