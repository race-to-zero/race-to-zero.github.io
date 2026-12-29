# ML025 (v1) — Block-sparse attention with arbitrary fixed masks

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Non-causal block-sparse attention masks combining local sliding windows and fixed global sink keys (16x16, 20x20, 24x24). Exact full+partial tile cover verified pointwise in Lean 4.14.0.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.DynamicMaskCover.checkDynamicMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete attention-mask tile cover cost only; does not execute floating-point softmax or attention kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled tile area + build/metadata/partial-predicate overhead`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML025-1` | `max_tiles=256` | `492` | `195` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML025-2` | `max_tiles=400` | `800` | `356` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML025-3` | `max_tiles=512` | `992` | `443` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`2284`** | **`994`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML025/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML025/v1/reference.sbean
```
