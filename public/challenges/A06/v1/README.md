# A06 (v1) — Attention with a fixed block mask

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete 2D exact mask-cover tiling schedule over frozen 8x8 (band 4), 12x12 (band 6), and 16x16 (band 8) lower-band masks (max_tiles = 16, 24, 32). Minimizes total tile slots; does not verify floating-point attention kernel equivalence.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkExactMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Dense scalar products after tiling`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `A06-1` | `rows=8, cols=8, band_width=4, max_tiles=16, mask_mode=lower_band` | `64` | `44` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A06-2` | `rows=12, cols=12, band_width=6, max_tiles=24, mask_mode=lower_band` | `144` | `84` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A06-3` | `rows=16, cols=16, band_width=8, max_tiles=32, mask_mode=lower_band` | `256` | `136` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`464`** | **`264`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/A06/v1/reference.sbean
python3 -m checkers.replay --input challenges/A06/v1/reference.sbean
```
