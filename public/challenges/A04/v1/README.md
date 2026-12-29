# A04 (v1) — Packed document attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete 2D exact mask-cover tiling schedule over frozen 8x8, 12x12, and 16x16 explicit document-block masks (max_tiles = 16, 24, 32). Minimizes total tile slots; does not verify floating-point attention kernel equivalence.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkExactMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Padded score slots under a fixed permutation budget`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `A04-1` | `rows=8, cols=8, max_tiles=16, mask_mode=explicit` | `64` | `32` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A04-2` | `rows=12, cols=12, max_tiles=24, mask_mode=explicit` | `144` | `48` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A04-3` | `rows=16, cols=16, max_tiles=32, mask_mode=explicit` | `256` | `64` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`464`** | **`144`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/A04/v1/reference.sbean
python3 -m checkers.replay --input challenges/A04/v1/reference.sbean
```
