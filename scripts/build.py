#!/usr/bin/env python3
"""
Build Gradient Academy.

Reads data/curriculum.yaml, validates it, and writes a single self-contained
index.html with the dataset, styles, and scripts inlined. No network, no
runtime dependencies, no build step for the learner.

    python3 scripts/build.py            # write index.html
    python3 scripts/build.py --check    # exit 1 if index.html is stale
    python3 scripts/build.py --report   # print the validation report only
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover - environment guard
    sys.exit("PyYAML is required: python3 -m pip install pyyaml")

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "curriculum.yaml"
OUT_FILE = ROOT / "index.html"
APP_DIR = ROOT / "app"
SCRIPTS = ("rules.js", "store.js", "app.js")
STYLES = "styles.css"

CONDITION_TYPES = {
    "quest-count",
    "quest-ids",
    "boss",
    "boss-count",
    "streak",
    "hours",
    "xp",
    "mastery-count",
}

LEVELS = {"L0", "L1", "L2", "L3", "L4"}


# --------------------------------------------------------------------- loading


def load_data(path: Path = DATA_FILE) -> dict:
    with path.open(encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ValueError("curriculum.yaml must contain a mapping at the top level")
    return data


# ------------------------------------------------------------------ validation


def validate(data: dict) -> tuple[list[str], list[str]]:
    """Return (errors, warnings). Errors block the build."""
    errors: list[str] = []
    warnings: list[str] = []

    def err(message: str) -> None:
        errors.append(message)

    def warn(message: str) -> None:
        warnings.append(message)

    for key in ("meta", "levels", "profiles", "concepts", "acts", "projects", "bosses", "ranks", "badges"):
        if key not in data:
            err(f"missing top-level key: {key}")
    if errors:
        return errors, warnings

    meta = data["meta"]
    concepts = data["concepts"]
    acts = data["acts"]
    projects = data["projects"]
    bosses = data["bosses"]
    ranks = data["ranks"]
    badges = data["badges"]
    profiles = data["profiles"]
    levels = data["levels"]

    # --- ids -------------------------------------------------------------
    def unique_ids(items: list[dict], label: str) -> set[str]:
        seen: set[str] = set()
        for item in items:
            ident = item.get("id")
            if ident is None or ident == "":
                err(f"{label} entry has no id: {item!r}")
                continue
            if ident in seen:
                err(f"duplicate {label} id: {ident}")
            seen.add(str(ident))
        return seen

    concept_ids = unique_ids(concepts, "concept")
    project_ids = unique_ids(projects, "project")
    boss_ids = unique_ids(bosses, "boss")
    badge_ids = unique_ids(badges, "badge")
    profile_ids = unique_ids(profiles, "profile")

    # --- meta ------------------------------------------------------------
    expected = {
        "quest_total": len(projects),
        "boss_total": len(bosses),
        "concept_total": len(concepts),
        "xp_total": sum(int(p.get("xp", 0)) for p in projects)
        + sum(int(b.get("xp", 0)) for b in bosses),
    }
    for key, value in expected.items():
        if meta.get(key) != value:
            err(f"meta.{key} is {meta.get(key)!r}, expected {value!r} (run the dataset through build)")

    default_tracks = meta.get("default_tracks") or []
    if not default_tracks:
        err("meta.default_tracks is empty")
    for track in default_tracks:
        if track not in profile_ids:
            err(f"meta.default_tracks references unknown profile: {track}")
    if not isinstance(meta.get("storage_key"), str) or not meta["storage_key"]:
        err("meta.storage_key must be a non-empty string")

    # --- levels ----------------------------------------------------------
    level_ids = {str(lv.get("id")) for lv in levels}
    if level_ids != LEVELS:
        err(f"levels must be exactly {sorted(LEVELS)}, found {sorted(level_ids)}")
    for lv in levels:
        if not lv.get("name") or not lv.get("evidence"):
            err(f"level {lv.get('id')} needs name and evidence")

    # --- acts and bosses -------------------------------------------------
    act_ids = [act.get("id") for act in acts]
    if len(set(act_ids)) != len(act_ids):
        err("duplicate act ids")
    if act_ids != sorted(act_ids):
        warn("acts are not in ascending id order")

    boss_by_id = {str(b.get("id")): b for b in bosses}
    bosses_per_act: dict[object, int] = {}
    for act in acts:
        boss_ref = str(act.get("boss", ""))
        boss = boss_by_id.get(boss_ref)
        if boss is None:
            err(f"act {act.get('id')} references unknown boss {boss_ref!r}")
        elif boss.get("act") != act.get("id"):
            err(f"boss {boss_ref} says act {boss.get('act')}, but act {act.get('id')} claims it")
        if not act.get("name") or not act.get("intro"):
            err(f"act {act.get('id')} needs name and intro")
        if not str(act.get("role") or "").strip():
            err(f"act {act.get('id')} needs a role name")
        if act.get("role") != act.get("name"):
            warn(f"act {act.get('id')} name and role differ; the UI shows role")
        for field in ("who", "ships", "portfolio"):
            if not str(act.get(field) or "").strip():
                err(f"act {act.get('id')} is missing {field}")
        if not isinstance(act.get("review_questions"), list) or len(act["review_questions"]) < 3:
            err(f"act {act.get('id')} needs at least three review questions")
        bosses_per_act[act.get("id")] = bosses_per_act.get(act.get("id"), 0) + 1

    for boss in bosses:
        if boss.get("act") not in act_ids:
            err(f"boss {boss.get('id')} points at unknown act {boss.get('act')!r}")
        if not isinstance(boss.get("xp"), int) or boss.get("xp", 0) <= 0:
            err(f"boss {boss.get('id')} needs a positive integer xp")
        if boss.get("badge") and boss["badge"] not in badge_ids:
            err(f"boss {boss.get('id')} references unknown badge {boss['badge']!r}")

    # --- projects --------------------------------------------------------
    projects_per_act: dict[object, int] = {}
    brief_owners: dict[str, str] = {}
    used_concepts: set[str] = set()
    for project in projects:
        pid = project.get("id")
        if project.get("act") not in act_ids:
            err(f"project {pid} points at unknown act {project.get('act')!r}")
        projects_per_act[project.get("act")] = projects_per_act.get(project.get("act"), 0) + 1
        if not isinstance(project.get("xp"), int) or project.get("xp", 0) <= 0:
            err(f"project {pid} needs a positive integer xp")
        for field in ("title", "mission", "proof", "shortcut", "reward", "pathway", "est", "role", "brief", "inputs", "done"):
            if not str(project.get(field) or "").strip():
                err(f"project {pid} is missing {field}")
        for field in ("deliverables", "tasks", "resources"):
            if not isinstance(project.get(field), list) or not project[field]:
                err(f"project {pid} needs a non-empty {field} list")
        tasks = project.get("tasks") or []
        if not 5 <= len(tasks) <= 8:
            err(f"project {pid} needs 5-8 tasks, found {len(tasks)}")
        seen_tasks = set()
        for index, task in enumerate(tasks):
            if not isinstance(task, dict) or not str(task.get("text") or "").strip():
                err(f"project {pid} task {index} needs text")
                continue
            text = str(task.get("text")).strip()
            if len(text) < 30:
                err(f"project {pid} task {index} is too vague: {text!r}")
            if text in seen_tasks:
                err(f"project {pid} repeats a task: {text[:40]!r}")
            seen_tasks.add(text)
            if len(str(task.get("detail") or "").strip()) < 20:
                err(f"project {pid} task {index} needs a detail explaining the check")
        for field, minimum in (("brief", 120), ("done", 40)):
            if len(str(project.get(field) or "").strip()) < minimum:
                err(f"project {pid} {field} is too short to be specific")
        brief = str(project.get("brief") or "").strip()
        if brief in brief_owners:
            err(f"project {pid} reuses the brief from {brief_owners[brief]}")
        brief_owners[brief] = str(pid)
        if len(project.get("deliverables") or []) < 2:
            err(f"project {pid} needs at least two deliverables")
        minutes = project.get("min_minutes")
        if not isinstance(minutes, int) or minutes <= 0:
            err(f"project {pid} needs a positive integer min_minutes")
        resources = project.get("resources") or []
        if not 2 <= len(resources) <= 4:
            err(f"project {pid} needs 2-4 resources, found {len(resources)}")
        if len([r for r in resources if isinstance(r, dict) and r.get("cost") != "paid"]) < 2:
            err(f"project {pid} needs at least two free resources")
        for resource in resources:
            if not isinstance(resource, dict):
                err(f"project {pid} has a malformed resource")
                continue
            if not str(resource.get("url") or "").startswith(("http://", "https://")):
                err(f"project {pid} resource needs an http(s) url: {resource.get('title')!r}")
            if resource.get("cost") not in (None, "free", "freemium", "paid"):
                err(f"project {pid} resource has unknown cost {resource.get('cost')!r}")
            if not str(resource.get("title") or "").strip() or not str(resource.get("use") or "").strip():
                err(f"project {pid} resource needs title and use")
        links = project.get("concepts") or []
        if not links:
            err(f"project {pid} forces no concepts")
        for cid in links:
            if cid not in concept_ids:
                err(f"project {pid} references unknown concept {cid!r}")
            used_concepts.add(cid)

    for act in acts:
        if projects_per_act.get(act.get("id"), 0) == 0:
            err(f"act {act.get('id')} ({act.get('name')}) has no projects")
    orphans = sorted(concept_ids - used_concepts)
    if orphans:
        warn(f"{len(orphans)} concepts are ladder-only (no project forces them): {', '.join(orphans)}")

    for concept in concepts:
        if not str(concept.get("self_test") or "").strip():
            err(f"concept {concept.get('id')} needs a self_test")

    # --- profiles --------------------------------------------------------
    groups = {c.get("group") for c in concepts if c.get("group")}
    if len(groups) != len({c.get("group") for c in concepts}):
        warn("some concepts have no group")
    for profile in profiles:
        pid = profile.get("id")
        if not profile.get("name") or not profile.get("who"):
            err(f"profile {pid} needs name and who")
        defaults = profile.get("defaults") or {}
        missing = sorted(groups - set(defaults))
        if missing:
            err(f"profile {pid} has no default level for group(s): {', '.join(missing)}")
        for group, level in defaults.items():
            if group not in groups:
                err(f"profile {pid} sets a default for unknown group {group!r}")
            if not isinstance(level, int) or not 0 <= level <= 4:
                err(f"profile {pid} default for {group} must be an integer 0-4")
        overrides = profile.get("overrides") or {}
        for cid, level in overrides.items():
            if cid not in concept_ids:
                err(f"profile {pid} overrides unknown concept {cid!r}")
            if not isinstance(level, int) or not 0 <= level <= 4:
                err(f"profile {pid} override for {cid} must be an integer 0-4")

    # --- ranks -----------------------------------------------------------
    if not ranks:
        err("ranks is empty")
    else:
        if ranks[0].get("xp") != 0:
            err("the first rank must start at 0 XP")
        last = -1
        for rank in ranks:
            xp = rank.get("xp")
            if not isinstance(xp, int) or xp < 0:
                err(f"rank {rank.get('title')!r} has an invalid xp value")
                continue
            if xp <= last:
                err(f"ranks must be strictly increasing; {rank.get('title')!r} at {xp} follows {last}")
            last = xp
            if not str(rank.get("title") or "").strip():
                err("every rank needs a title")

    # --- badges ----------------------------------------------------------
    for badge in badges:
        bid = badge.get("id")
        cond = badge.get("condition") or {}
        ctype = cond.get("type")
        if not str(badge.get("name") or "").strip():
            err(f"badge {bid} needs a name")
        if ctype not in CONDITION_TYPES:
            err(f"badge {bid} has unknown condition type {ctype!r}")
            continue
        value = cond.get("value")
        if ctype == "quest-ids":
            if not isinstance(value, list) or not value:
                err(f"badge {bid} needs a non-empty list of quest ids")
            else:
                for qid in value:
                    if qid not in project_ids:
                        err(f"badge {bid} references unknown quest {qid!r}")
        elif ctype == "boss":
            if value not in boss_ids:
                err(f"badge {bid} references unknown boss {value!r}")
        elif ctype in {"quest-count", "boss-count", "streak", "hours", "xp", "mastery-count"}:
            if not isinstance(value, (int, float)) or value <= 0:
                err(f"badge {bid} needs a positive numeric value")

    return errors, warnings


# --------------------------------------------------------------------- render


def js_literal(value: object) -> str:
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    # A literal </script> inside the payload would close the tag early.
    return text.replace("</", "<\\/")


def read_app_file(name: str) -> str:
    path = APP_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"missing app asset: {path}")
    text = path.read_text(encoding="utf-8")
    if name.endswith(".js") and "</script" in text.lower():
        raise ValueError(f"{name} contains a literal closing script tag and cannot be inlined")
    return text


def digest(data: dict) -> str:
    payload = json.dumps(data, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:12]


def build_html(data: dict) -> str:
    css = read_app_file(STYLES)
    scripts = "\n".join(read_app_file(name) for name in SCRIPTS)
    meta = data["meta"]
    revision = digest(data)
    name = meta.get("title", "Gradient Academy")
    title = f"{name} | Build-first AI engineering curriculum"
    description = (
        f"Build {meta.get('quest_total')} hands-on AI projects across "
        f"{meta.get('boss_total')} roles and revisit {meta.get('concept_total')} concepts. "
        "Free-first, works offline, no account required."
    )
    site_url = "https://hassanraza-ai.github.io/gradient-academy/"
    preview_url = f"{site_url}docs/dashboard.png"
    preview_alt = "Gradient Academy demo dashboard showing rank, progress, and the next quest."

    favicon = (
        "data:image/svg+xml,"
        "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
        "%3Crect width='64' height='64' rx='14' fill='%23b8f24a'/%3E"
        "%3Cpath d='M14 46c8-4 10-16 18-19s12-2 18-11' fill='none' stroke='%231a2606' "
        "stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E"
    )

    return f"""<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#0f1115">
<meta name="description" content="{escape_attr(description)}">
<title>{escape_attr(title)}</title>
<link rel="canonical" href="{site_url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{escape_attr(name)}">
<meta property="og:title" content="{escape_attr(title)}">
<meta property="og:description" content="{escape_attr(description)}">
<meta property="og:url" content="{site_url}">
<meta property="og:image" content="{preview_url}">
<meta property="og:image:alt" content="{escape_attr(preview_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{escape_attr(title)}">
<meta name="twitter:description" content="{escape_attr(description)}">
<meta name="twitter:image" content="{preview_url}">
<meta name="twitter:image:alt" content="{escape_attr(preview_alt)}">
<link rel="icon" href="{favicon}">
<!--
  Gradient Academy — generated file. Do not edit.
  Source: data/curriculum.yaml + app/*.js + app/styles.css
  Rebuild: python3 scripts/build.py
  Dataset revision: {revision}
-->
<style>
{css}
</style>
</head>
<body>
<noscript>
  <div style="max-width:44rem;margin:12vh auto;padding:0 1.5rem;font-family:system-ui,sans-serif;line-height:1.6">
    <h1 style="font-size:1.6rem">Gradient Academy needs JavaScript</h1>
    <p>The whole academy is one HTML file, but the campaign engine runs in your browser.
       Enable JavaScript and reload. Nothing is sent anywhere.</p>
  </div>
</noscript>
<script>window.CURRICULUM_DATA={js_literal(data)};</script>
<script>
{scripts}
</script>
</body>
</html>
"""


def escape_attr(value: str) -> str:
    return (
        str(value)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


# ----------------------------------------------------------------------- main


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the single-file Gradient Academy.")
    parser.add_argument("--check", action="store_true", help="fail if index.html is out of date")
    parser.add_argument("--report", action="store_true", help="print validation and exit")
    args = parser.parse_args(argv)

    try:
        data = load_data()
    except (OSError, ValueError, yaml.YAMLError) as exc:
        print(f"error: cannot read {DATA_FILE}: {exc}", file=sys.stderr)
        return 1

    errors, warnings = validate(data)
    for message in warnings:
        print(f"warn: {message}")
    for message in errors:
        print(f"error: {message}", file=sys.stderr)
    if errors:
        print(f"\n{len(errors)} error(s); index.html not written.", file=sys.stderr)
        return 1

    meta = data["meta"]
    print(
        f"dataset ok: {meta['quest_total']} quests, {meta['boss_total']} bosses, "
        f"{meta['concept_total']} concepts, {meta['xp_total']} XP, rev {digest(data)}"
    )
    if args.report:
        return 0

    html = build_html(data)
    if args.check:
        current = OUT_FILE.read_text(encoding="utf-8") if OUT_FILE.exists() else ""
        if current != html:
            print("error: index.html is stale; run python3 scripts/build.py", file=sys.stderr)
            return 1
        print("index.html is up to date")
        return 0

    OUT_FILE.write_text(html, encoding="utf-8")
    size = OUT_FILE.stat().st_size
    print(f"wrote {OUT_FILE.relative_to(ROOT)} ({size / 1024:.0f} KB, self-contained)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
