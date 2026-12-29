# V07 (v1) — Capacity-limited expert routing

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete grouped tile-height packing schedule across 4, 6, and 8 expert groups (allowed_heights = [2, 4, 8, 16, 32]), minimizing padded tile-row slots; does not verify floating-point MoE routing or GEMM kernel equivalence.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkGroupedPacking_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Temporary bytes read and written under fixed local storage and recomputation limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V07-1` | `num_groups=4, total_items=84, allowed_heights=2,4,8,16,32` | `128` | `96` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V07-2` | `num_groups=6, total_items=85, allowed_heights=2,4,8,16,32` | `160` | `104` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V07-3` | `num_groups=8, total_items=56, allowed_heights=2,4,8,16,32` | `224` | `80` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`512`** | **`280`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V07/v1/reference.sbean
python3 -m checkers.replay --input challenges/V07/v1/reference.sbean
```
