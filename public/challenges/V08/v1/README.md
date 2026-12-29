# V08 (v1) — Expert output recombination

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete grouped tile-height packing schedule for expert output recombination (4, 6, 8 groups; allowed_heights = [2, 4, 8, 16, 32]); does not verify FP32 GEMM.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkGroupedPacking_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled slow-memory block transfers under fixed cache and recomputation limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V08-1` | `num_groups=4, total_items=68, allowed_heights=2,4,8,16,32` | `128` | `88` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V08-2` | `num_groups=6, total_items=85, allowed_heights=2,4,8,16,32` | `160` | `96` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V08-3` | `num_groups=8, total_items=90, allowed_heights=2,4,8,16,32` | `224` | `128` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`512`** | **`312`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V08/v1/reference.sbean
python3 -m checkers.replay --input challenges/V08/v1/reference.sbean
```
