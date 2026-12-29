# A03 (v1) — Window plus prefix attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete 2D exact mask-cover tiling schedule for prefix-plus-window causal masks (8x8, 12x12, 16x16; max_tiles = 16, 24, 32). Does not verify FP32 attention forward/backward.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkExactMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Padded score slots evaluated`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `A03-1` | `rows=8, cols=8, max_tiles=16, mask_mode=explicit` | `64` | `44` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A03-2` | `rows=12, cols=12, max_tiles=24, mask_mode=explicit` | `144` | `96` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A03-3` | `rows=16, cols=16, max_tiles=32, mask_mode=explicit` | `256` | `168` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`464`** | **`308`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/A03/v1/reference.sbean
python3 -m checkers.replay --input challenges/A03/v1/reference.sbean
```
