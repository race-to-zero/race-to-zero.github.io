# ML081 (v1) — Expert dispatch and combine

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Grouped MoE expert token tile-packing schedule across 6, 10, and 12 skewed experts with allowed tile heights [4, 8, 16, 32, 64] minimizing padded rows.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkGroupedPacking_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete padded-row packing plan only (tile_plan_only); excludes GEMM arithmetic, floating-point rounding, and GPU all-to-all dispatch latency.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Total padded expert rows`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML081-1` | `num_groups=6, total_items=115, allowed_heights=4,8,16,32,64` | `224` | `120` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML081-2` | `num_groups=10, total_items=206, allowed_heights=4,8,16,32,64` | `352` | `220` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML081-3` | `num_groups=12, total_items=273, allowed_heights=4,8,16,32,64` | `448` | `292` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1024`** | **`632`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML081/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML081/v1/reference.sbean
```
