# ML026 (v1) — Variable-length and packed-document attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Causal packed variable-length multi-document attention masks with irregular document boundaries, local windows, and per-document global anchor keys (16x16, 20x20, 24x24).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.DynamicMaskCover.checkDynamicMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete attention-mask tile cover cost only; does not execute floating-point softmax or attention kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled tile area + build/metadata/partial-predicate overhead`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML026-1` | `max_tiles=256` | `204` | `114` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML026-2` | `max_tiles=400` | `244` | `145` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML026-3` | `max_tiles=512` | `352` | `187` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`800`** | **`446`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML026/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML026/v1/reference.sbean
```
