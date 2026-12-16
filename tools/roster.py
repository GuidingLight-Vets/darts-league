#!/usr/bin/env python3
"""Manual roster tool for the Lia Darts League site.

Usage (from anywhere):
  python tools/roster.py list
  python tools/roster.py add "Sam R." ["Dana K." ...]
  python tools/roster.py remove "Sam R."
  python tools/roster.py rename "Old Name" "New Name"
  python tools/roster.py            (interactive menu)

Every change pulls first, edits data/league.json, commits, and pushes,
so the live site updates within a minute or two. Removed or renamed-away
names are added to roster_exclude so the hourly auto-sync does not
re-import them from the signup inbox.
"""

import json
import shlex
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
DATA = REPO / "data" / "league.json"

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def git(*args, check=True):
    r = subprocess.run(["git", "-C", str(REPO)] + list(args),
                       capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit("git " + " ".join(args) + " failed:\n" +
                         (r.stderr or r.stdout).strip())
    return r


def load():
    with open(DATA, encoding="utf-8") as f:
        d = json.load(f)
    d.setdefault("players", [])
    d.setdefault("roster_exclude", [])
    return d


def save(d):
    with open(DATA, "w", encoding="utf-8", newline="\n") as f:
        json.dump(d, f, indent=2, ensure_ascii=False)
        f.write("\n")


def publish(message):
    git("add", "data/league.json")
    if not git("status", "--porcelain", check=False).stdout.strip():
        print("Nothing changed.")
        return
    git("commit", "-m", message)
    push = git("push", "origin", "main", check=False)
    if push.returncode != 0:
        git("pull", "--rebase", "origin", "main")
        git("push", "origin", "main")
    print("Pushed: " + message)
    print("The live site updates within a minute or two (plus up to 10 min of cache).")


def cmd_list():
    d = load()
    if not d["players"]:
        print("Roster is empty.")
    else:
        for i, p in enumerate(d["players"], 1):
            print(f"{i:2}. {p}")
    if d["roster_exclude"]:
        print("Excluded from auto-sync: " + ", ".join(d["roster_exclude"]))


def cmd_add(names):
    git("pull", "--rebase", "origin", "main")
    d = load()
    added = []
    for n in names:
        n = n.strip()
        if not n:
            continue
        if n in d["players"]:
            print(f"Already on the roster: {n}")
            continue
        d["players"].append(n)
        d["roster_exclude"] = [x for x in d["roster_exclude"] if x != n]
        added.append(n)
    if not added:
        print("Nothing to add.")
        return
    save(d)
    publish("Roster: add " + ", ".join(added))


def cmd_remove(names):
    git("pull", "--rebase", "origin", "main")
    d = load()
    removed = []
    for n in names:
        n = n.strip()
        if n not in d["players"]:
            print(f"Not on the roster: {n}")
            continue
        d["players"] = [x for x in d["players"] if x != n]
        if n not in d["roster_exclude"]:
            d["roster_exclude"].append(n)
        removed.append(n)
    if not removed:
        print("Nothing to remove.")
        return
    save(d)
    publish("Roster: remove " + ", ".join(removed))


def cmd_rename(old, new):
    old, new = old.strip(), new.strip()
    git("pull", "--rebase", "origin", "main")
    d = load()
    if old not in d["players"]:
        raise SystemExit(f"Not on the roster: {old}")
    if new in d["players"]:
        raise SystemExit(f"Already on the roster: {new}")
    d["players"] = [new if x == old else x for x in d["players"]]
    if old not in d["roster_exclude"]:
        d["roster_exclude"].append(old)
    d["roster_exclude"] = [x for x in d["roster_exclude"] if x != new]
    save(d)
    publish(f"Roster: rename {old} to {new}")


def run(argv):
    if not argv:
        return interactive()
    cmd, rest = argv[0].lower(), argv[1:]
    if cmd == "list":
        cmd_list()
    elif cmd == "add" and rest:
        cmd_add(rest)
    elif cmd == "remove" and rest:
        cmd_remove(rest)
    elif cmd == "rename" and len(rest) == 2:
        cmd_rename(rest[0], rest[1])
    else:
        print(__doc__)


def interactive():
    print("Lia Darts League roster tool. Commands:")
    print('  add "Name"   remove "Name"   rename "Old" "New"   list   quit')
    cmd_list()
    while True:
        try:
            line = input("roster> ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not line:
            continue
        if line.lower() in ("quit", "exit", "q"):
            break
        try:
            run(shlex.split(line))
        except SystemExit as e:
            print(e)


if __name__ == "__main__":
    run(sys.argv[1:])
