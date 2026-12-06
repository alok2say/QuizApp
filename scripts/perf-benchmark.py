#!/usr/bin/env python3
"""Measure page load and page-switch times, and compare two runs.

A tracking tool, not a pass/fail gate: capture a baseline, make a
performance change, capture again, and compare the medians.

    npm run build && npm start          # always measure a production build
    python3 scripts/perf-benchmark.py capture baseline
    ...make the change, rebuild, restart...
    python3 scripts/perf-benchmark.py capture after
    python3 scripts/perf-benchmark.py compare baseline after

Two kinds of measurement, each repeated PERF_RUNS times (default 7) after
one discarded warm-up run; the median (p50) is what gets compared:

  load:<page>  a full page load (typed URL / refresh), browser cache warm.
               ttfb_ms  first byte from the server
               fcp_ms   first content painted
               lcp_ms   largest content painted
               load_ms  load event finished
               js_kb    JavaScript the page ran (decoded size)
  nav:<a->b>   clicking an in-app link (client-side navigation).
               commit_ms   click until the URL changes and new UI shows
                           (a loading skeleton counts)
               settled_ms  click until the page stops changing for 500 ms
                           (streamed content has arrived)

Uses the same page list, env vars and logins as visual-snapshots.py:
SNAP_BASE_URL, SNAP_USER_EMAIL/PASSWORD, SNAP_ADMIN_EMAIL/PASSWORD,
SNAP_QUIZ_ID, SNAP_TAKE_URL, SNAP_RESULT_URL. Unset ones are skipped.
Optional: PERF_RUNS, PERF_THROTTLE=1 (4x CPU slowdown + ~4G network).

Results go to .perf/<label>.json with the git commit. Non-GET /api/ calls
are aborted (except auth), so no attempt is submitted while measuring.
Compare runs from the same machine, data, accounts and throttle setting.
"""

import importlib.util
import json
import os
import statistics
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".perf"

# no __pycache__ next to the scripts
sys.dont_write_bytecode = True

# Reuse the snapshot script's page list, credentials, login and write guard
_spec = importlib.util.spec_from_file_location("visual_snapshots", ROOT / "scripts" / "visual-snapshots.py")
snap = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(snap)

BASE = snap.BASE
RUNS = int(os.environ.get("PERF_RUNS", "7"))
THROTTLE = os.environ.get("PERF_THROTTLE") == "1"
QUIET_MS = 500
NAV_TIMEOUT_MS = 20000

# Pages not worth timing as full loads (variants of another page)
SKIP_LOADS = {"login-created"}

# Client-side navigations: (name, start path, link selector, role).
# The first visible link matching the selector is clicked.
JOURNEYS = [
    ("home->library", "/", 'a[href="/library"]', None),
    ("library->doc", "/library", 'a[href^="/library/"]', None),
    ("home->contact", "/", 'a[href="/contact"]', None),
    ("home->quizzes", "/", 'a[href="/quizzes"]', "user"),
    ("quizzes->leaderboard", "/quizzes", 'a[href$="/leaderboard"]', "user"),
    ("quizzes->result", "/quizzes", 'a[href*="/result/"]', "user"),
    ("quizzes->profile", "/quizzes", 'a[href="/profile"]', "user"),
    ("home->admin", "/", 'a[href="/admin"]', "admin"),
    ("admin->quizzes", "/admin", 'a[href="/admin/quizzes"]', "admin"),
    ("admin->users", "/admin", 'a[href="/admin/users"]', "admin"),
    ("users->activity", "/admin/users", 'a[href$="/activity"]', "admin"),
]

LOAD_JS = """
() => new Promise((resolve) => {
  const nav = performance.getEntriesByType('navigation')[0]
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]
  let lcp = null
  new PerformanceObserver((list) => {
    const entries = list.getEntries()
    if (entries.length) lcp = entries[entries.length - 1].startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  const js = performance.getEntriesByType('resource')
    .filter((r) => r.initiatorType === 'script' || /\\.js(\\?|$)/.test(r.name))
    .reduce((sum, r) => sum + (r.decodedBodySize || 0), 0)
  // let the buffered LCP entries arrive
  setTimeout(() => resolve({
    ttfb_ms: nav.responseStart,
    fcp_ms: fcp ? fcp.startTime : null,
    lcp_ms: lcp,
    load_ms: nav.loadEventEnd,
    js_kb: js / 1024,
  }), 100)
})
"""

# Clicks the link inside the page so the start time is exact. "commit" is
# when the URL changes (Next commits the new route, or its loading.tsx);
# "settled" is the last DOM change before QUIET_MS without any.
NAV_JS = """
async ({ selector, quietMs, timeoutMs }) => {
  const links = [...document.querySelectorAll(selector)]
  const link = links.find((el) => el.offsetParent !== null) ?? links[0]
  if (!link) return { missing: true }
  const startUrl = location.pathname + location.search
  return await new Promise((resolve) => {
    let commitAt = null
    let lastChange = null
    let done = false
    const t0 = performance.now()
    const changed = () => location.pathname + location.search !== startUrl
    const finish = (timedOut) => {
      if (done) return
      done = true
      observer.disconnect()
      clearInterval(poll)
      resolve({
        commit_ms: commitAt === null ? null : commitAt - t0,
        settled_ms: lastChange === null ? null : lastChange - t0,
        timedOut,
      })
    }
    const observer = new MutationObserver(() => {
      const now = performance.now()
      if (commitAt === null && changed()) commitAt = now
      if (commitAt !== null) lastChange = now
    })
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true })
    const poll = setInterval(() => {
      const now = performance.now()
      if (commitAt === null && changed()) { commitAt = now; lastChange = now }
      if (commitAt !== null && now - lastChange >= quietMs) finish(false)
      if (now - t0 > timeoutMs) finish(true)
    }, 16)
    link.click()
  })
}
"""


def git_commit():
    def run(*args):
        return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True).stdout.strip()

    return {"sha": run("rev-parse", "--short", "HEAD"), "branch": run("branch", "--show-current"), "dirty": bool(run("status", "--porcelain"))}


def throttle(context, page):
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.emulateNetworkConditions", {
        "offline": False,
        "latency": 150,
        "downloadThroughput": 1_600_000 / 8 * 10,  # ~16 Mbps
        "uploadThroughput": 750_000 / 8 * 10,
    })
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})


def summarize(samples):
    out = {}
    for key in samples[0]:
        values = [s[key] for s in samples if s.get(key) is not None]
        if values:
            out[key] = {"p50": round(statistics.median(values), 1), "min": round(min(values), 1), "max": round(max(values), 1), "n": len(values)}
    return out


def is_dev_server(page):
    return page.evaluate("() => !!document.querySelector('nextjs-portal')")


def measure_load(page, path):
    samples = []
    for i in range(RUNS + 1):
        response = page.goto(f"{BASE}{path}", wait_until="load")
        if response is not None and response.status == 404:
            return None
        page.wait_for_load_state("networkidle")
        metrics = page.evaluate(LOAD_JS)
        if i > 0:  # run 0 is the warm-up
            samples.append(metrics)
    return summarize(samples)


def measure_nav(page, start, selector):
    samples = []
    for i in range(RUNS + 1):
        page.goto(f"{BASE}{start}", wait_until="load")
        # let Link prefetches finish, as they would while a user reads the page
        page.wait_for_load_state("networkidle")
        result = page.evaluate(NAV_JS, {"selector": selector, "quietMs": QUIET_MS, "timeoutMs": NAV_TIMEOUT_MS})
        if result.get("missing"):
            return None
        if result.get("timedOut"):
            print(f"  run {i}: timed out after {NAV_TIMEOUT_MS} ms")
        if i > 0:
            samples.append({"commit_ms": result["commit_ms"], "settled_ms": result["settled_ms"]})
    return summarize(samples)


def capture(label):
    from playwright.sync_api import sync_playwright

    OUT.mkdir(exist_ok=True)
    results = {}
    dev = False
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for role in [None, "user", "admin"]:
            creds = snap.credentials(role)
            loads = [(n, p) for n, p, r in snap.pages() if r == role and n not in SKIP_LOADS]
            navs = [j for j in JOURNEYS if j[3] == role]
            if role is not None and creds is None:
                print(f"skipped {role} pages (no {role} credentials)")
                continue
            context = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
            context.route("**/*", snap.guard_writes)
            page = context.new_page()
            if THROTTLE:
                throttle(context, page)
            if creds:
                snap.log_in(page, creds)

            for name, path in loads:
                if path is None:
                    print(f"skipped load:{name} (no URL in env)")
                    continue
                print(f"load:{name} {path}")
                summary = measure_load(page, path)
                dev = dev or is_dev_server(page)
                if summary is None:
                    print("  skipped (404)")
                    continue
                results[f"load:{name}"] = summary

            for name, start, selector, _ in navs:
                print(f"nav:{name}")
                summary = measure_nav(page, start, selector)
                if summary is None:
                    print(f"  skipped (no link matching {selector} on {start})")
                    continue
                results[f"nav:{name}"] = summary
            context.close()
        browser.close()

    data = {
        "label": label,
        "capturedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "git": git_commit(),
        "baseUrl": BASE,
        "runs": RUNS,
        "throttle": THROTTLE,
        "devServer": dev,
        "results": results,
    }
    path = OUT / f"{label}.json"
    path.write_text(json.dumps(data, indent=2) + "\n")
    print(f"\nwrote {len(results)} measurements to {path}")
    if dev:
        print("WARNING: this was a dev server (next dev). Its timings include on-demand compiles; use `npm run build && npm start`.")
    print_table(data)


def print_table(data):
    print(f"\n{'measurement':<34}{'metric':<12}{'p50':>9}{'min':>9}{'max':>9}")
    for name, metrics in data["results"].items():
        for metric, v in metrics.items():
            print(f"{name:<34}{metric:<12}{v['p50']:>9}{v['min']:>9}{v['max']:>9}")


def compare(a, b):
    da = json.loads((OUT / f"{a}.json").read_text())
    db = json.loads((OUT / f"{b}.json").read_text())
    print(f"{a}: {da['git']['sha']}{' (dirty)' if da['git']['dirty'] else ''} {da['capturedAt']}")
    print(f"{b}: {db['git']['sha']}{' (dirty)' if db['git']['dirty'] else ''} {db['capturedAt']}")
    for key in ("throttle", "baseUrl", "runs", "devServer"):
        if da.get(key) != db.get(key):
            print(f"WARNING: runs differ in {key} ({da.get(key)} vs {db.get(key)}); the comparison is not like for like")
    if da.get("devServer") or db.get("devServer"):
        print("WARNING: a run used the dev server; numbers include compile time")

    print(f"\n{'measurement':<34}{'metric':<12}{a[:10]:>10}{b[:10]:>10}{'change':>10}{'%':>8}")
    for name in sorted(set(da["results"]) | set(db["results"])):
        ma, mb = da["results"].get(name, {}), db["results"].get(name, {})
        for metric in sorted(set(ma) | set(mb)):
            va, vb = ma.get(metric, {}).get("p50"), mb.get(metric, {}).get("p50")
            if va is None or vb is None:
                print(f"{name:<34}{metric:<12}{str(va):>10}{str(vb):>10}{'n/a':>10}")
                continue
            delta = vb - va
            pct = (delta / va * 100) if va else 0
            # under 10% is within normal run-to-run noise
            verdict = "" if abs(pct) < 10 else ("  better" if delta < 0 else "  worse")
            print(f"{name:<34}{metric:<12}{va:>10}{vb:>10}{delta:>+10.1f}{pct:>+7.0f}%{verdict}")
    return 0


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "capture":
        capture(sys.argv[2])
        return 0
    if len(sys.argv) == 4 and sys.argv[1] == "compare":
        return compare(sys.argv[2], sys.argv[3])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
