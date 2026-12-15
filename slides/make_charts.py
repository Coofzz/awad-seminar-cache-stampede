"""Draws the slide charts from the committed measurement (results/<LATEST>/summary.json).
Every number on a chart comes from that file. Usage: python3 slides/make_charts.py"""
import json, pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = pathlib.Path(__file__).resolve().parent.parent
RUN = (ROOT / "results" / "LATEST").read_text().strip()
S = {s["config"]: s for s in json.loads((ROOT / "results" / RUN / "summary.json").read_text())}

INK, INK2, GRID, SURFACE = "#191919", "#666666", "#e6e6e6", "#ffffff"
BASE, SF = "#257de0", "#f47230"  # categorical slots 1 and 2 (validated reference palette)
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 15, "text.color": INK,
                     "axes.edgecolor": GRID, "axes.labelcolor": INK2, "xtick.color": INK2,
                     "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False})

def errs(stat):  # median with min-max whiskers
    m = stat["median"]
    return m, [[m - stat["min"]], [stat["max"] - m]]

# Chart 1: p95 latency by pool size, baseline vs single-flight
fig, ax = plt.subplots(figsize=(11, 5.2), facecolor=SURFACE)
pools = [("main", 10), ("pool50", 50), ("pool200", 200)]
w = 0.36
for i, (prefix, pool) in enumerate(pools):
    for j, (mode, color, label) in enumerate([("baseline", BASE, "Cache-aside (baseline)"),
                                               ("singleflight", SF, "Single-flight (change)")]):
        m, e = errs(S[f"{prefix}/{mode}"]["p95Ms"])
        x = i + (j - 0.5) * (w + 0.04)
        ax.bar(x, m, w, color=color, label=label if i == 0 else None, zorder=2)
        ax.errorbar(x, m, yerr=e, fmt="none", ecolor=INK, elinewidth=1.5, capsize=5, zorder=3)
        ax.text(x, m + 10, f"{m:.1f}", ha="center", va="bottom", fontsize=14, color=INK)
ax.set_xticks(range(len(pools)), [f"pool of {p} connections" for _, p in pools])
ax.set_ylabel("p95 request latency (ms)")
ax.grid(axis="y", color=GRID, zorder=0)
ax.set_ylim(0, 450)
ax.legend(frameon=False, loc="upper right")
ax.set_title("p95 latency of 200 concurrent requests after the key expires\nmedian of 7 runs, whiskers = min–max",
             fontsize=15, color=INK2, loc="left")
fig.tight_layout()
fig.savefig(ROOT / "slides" / "chart-latency-by-pool.png", dpi=160)
plt.close(fig)

# Chart 2: database queries per expiry vs number of app instances (single-flight)
fig, ax = plt.subplots(figsize=(11, 5.2), facecolor=SURFACE)
inst = [("main/singleflight", 1), ("instances2/singleflight", 2), ("instances4/singleflight", 4),
        ("instances8/singleflight", 8)]
vals = [S[c]["dbQueries"]["median"] for c, _ in inst]
ax.bar(range(len(inst)), vals, 0.5, color=SF, zorder=2)
for i, v in enumerate(vals):
    ax.text(i, v + 0.15, f"{v}", ha="center", va="bottom", fontsize=16, color=INK)
ax.set_xticks(range(len(inst)), [f"{n} instance{'s' if n > 1 else ''}" for _, n in inst])
ax.set_ylabel("database queries per expiry")
ax.set_ylim(0, 10)
ax.grid(axis="y", color=GRID, zorder=0)
base_q = S["main/baseline"]["dbQueries"]["median"]
ax.set_title(f"Single-flight with one shared database: one query per instance\n(cache-aside baseline: {base_q} queries in every case)",
             fontsize=15, color=INK2, loc="left")
fig.tight_layout()
fig.savefig(ROOT / "slides" / "chart-instances.png", dpi=160)
plt.close(fig)
print("charts written from", RUN)
