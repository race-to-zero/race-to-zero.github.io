# ML024 (v1) — Sliding-window attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact lower-band sliding-window attention mask tiling for 14x14 (bw=4), 18x18 (bw=5), and 22x22 (bw=6) contrasting fixed 4x4 block tiling against tight bounded-tile covers.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkExactMaskCover_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete tile-area cover plan only (tile_plan_only); does not verify floating-point softmax or GPU kernel latency.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Covered attention tile slots`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML024-1` | `rows=14, cols=14, band_width=4, max_tiles=30, mask_mode=lower_band` | `92` | `50` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML024-2` | `rows=18, cols=18, band_width=5, max_tiles=34, mask_mode=lower_band` | `124` | `80` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML024-3` | `rows=22, cols=22, band_width=6, max_tiles=38, mask_mode=lower_band` | `212` | `117` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`428`** | **`247`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML024/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML024/v1/reference.sbean
```
