#!/usr/bin/env python3
"""Record replays of released Suite100 runs for the website's Live Execution section.

For each (cell, run, task) in tools/highlights_v3.json, the scored tree is executed again
through the harness's own run_eval.py against a running simulator server, with the same
task file, run index (so the same reset seed and skill-failure stream), realtime factor
and policy mode as the scoring run. The simulator records the run it executes: a video of
the world and every node's status after every tick, on the video's clock.

Path planning draws from an unseeded generator, so a replay need not end like the released
run. Each replay is compared with its released results.json row (execution status, goal,
success, first failing node, and which world changes fired); a mismatch is retried, and
nothing is published for a replay that never matches.

Start a simulator first, from the bt-eval-harness folder:
  python -m pyrobosim_bt_sim_runtime.sim_app.server --port 8090 \
      --world-file task_suites/worlds/suite100_base_world.yaml \
      --failures task_suites/failure_profiles/nominal.yaml
Then:
  python tools/record_replays.py [--only KEY ...] [--attempts 4]
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
WS = SITE.parent
HARNESS = WS / "bt-eval-harness"
RELEASE = HARNESS / "generated_suite100_final"
OUT = SITE / "docs" / "data" / "live"
MANIFEST = SITE / "tools" / "highlights_v3.json"
LOG = SITE / "tools" / "replays_log_v3.json"
COMPARE = ("exec_status", "goal_satisfied", "success", "failed_node")


def outcome(row: dict) -> dict:
    got = {k: row.get(k) for k in COMPARE}
    got["events_fired"] = sorted(e["id"] for e in row.get("events_fired") or [])
    return got


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--control-url", default="http://localhost:8090")
    ap.add_argument("--attempts", type=int, default=4)
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    log = {e["key"]: e for e in (json.loads(LOG.read_text()) if LOG.exists() else [])}
    for h in json.loads(MANIFEST.read_text()):
        key, cell, run, task_id = h["key"], h["cell"], h["run"], h["task_id"]
        if args.only and key not in args.only:
            continue
        suite, method = cell.split("_")[1], cell.split("_")[3]
        src = RELEASE / cell / run
        released = next(r for r in json.loads((src / "results.json").read_text()) if r["id"] == task_id)
        want = outcome(released)
        entry = {"key": key, "matched": False, "want": want, "attempts": []}
        for attempt in range(1, args.attempts + 1):
            with tempfile.TemporaryDirectory(prefix="replay_") as tmp:
                batch = Path(tmp) / "batch"  # run_eval rewrites results.json: never point it at the release
                batch.mkdir()
                shutil.copytree(src / "trees", batch / "trees")
                shutil.copy(src / "submissions.jsonl", batch / "submissions.jsonl")
                cmd = [sys.executable, "run_eval.py",
                       "--tasks-file", f"task_suites/task_spec/tasks_pyrobosim_suite100_{suite}.yaml",
                       "--batch-dir", str(batch), "--control-url", args.control_url,
                       "--realtime-factor", "5.0", "--run-index", str(int(run[3:])),
                       "--task-id", task_id, "--record-dir", "rec"]
                if method == "obtea":
                    cmd.append("--policy-mode")
                proc = subprocess.run(cmd, cwd=HARNESS, capture_output=True, text=True)
                rows = json.loads((batch / "results.json").read_text()) if (batch / "results.json").exists() else []
                if proc.returncode or len(rows) != 1:
                    entry["attempts"].append({"attempt": attempt, "error": proc.stdout[-600:] + proc.stderr[-600:]})
                    continue
                row = rows[0]
                got = outcome(row)
                same_seed = (row.get("layout_seed"), row.get("failure_seed")) == (released.get("layout_seed"), released.get("failure_seed"))
                matched = got == want and same_seed
                entry["attempts"].append({"attempt": attempt, "got": got, "matched": matched,
                                          "ticks": row.get("tick_count"), "same_seed": same_seed})
                print(f"{key}: attempt {attempt} {'MATCH' if matched else 'differs'} {got}", flush=True)
                if not matched:
                    continue
                trace = json.loads((batch / "rec" / f"{task_id}.json").read_text())
                # Smaller video for the web; frame times are unchanged, so the trace still lines up.
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(batch / "rec" / f"{task_id}.mp4"),
                                "-vf", "scale=960:-2", "-c:v", "libx264", "-crf", "30", "-preset", "slow",
                                "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(OUT / f"{key}.mp4")], check=True)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "0.5", "-i", str(OUT / f"{key}.mp4"),
                                "-frames:v", "1", "-q:v", "5", str(OUT / f"{key}.jpg")], check=True)
                trace["settings"].pop("run_id", None)
                trace.update({
                    "key": key, "cell": cell, "run": run, "task_id": task_id, "task_prompt": released["task_prompt"],
                    "bt_path": f"suite100/{cell}/{run}/trees/{Path(released['bt_path']).name}",
                    "video": f"{key}.mp4", "attempt": attempt,
                    "layout_seed": row.get("layout_seed"),
                    "replay": {**{k: row.get(k) for k in COMPARE}, "tick_count": row.get("tick_count")},
                    "recorded": {**{k: released.get(k) for k in COMPARE}, "tick_count": released.get("tick_count")},
                    "actions": [{"t": a.get("t"), "action": a.get("action"), "ok": bool(a.get("ok")),
                                 "params": a.get("params"), "message": a.get("message"), "node": a.get("node")}
                                for a in row.get("action_log") or []],
                })
                (OUT / f"{key}.json").write_text(json.dumps(trace, separators=(",", ":")))
                entry.update({"matched": True, "frames": trace.get("frames"), "node_count": trace.get("node_count")})
                break
        log[key] = entry
        LOG.write_text(json.dumps(list(log.values()), indent=1) + "\n")
    done = [e for e in log.values() if e["matched"]]
    print(f"{len(done)} of {len(log)} replays match their released run")


if __name__ == "__main__":
    main()
