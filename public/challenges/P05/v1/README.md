# P05 (v1) — Expert all-to-all

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete grouped tile-height bucket packing schedule for skewed expert all-to-all transfers (4, 6, 8 ranks; allowed_heights = [2, 4, 8, 16, 32]); does not verify NCCL transport.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ExactTilingSchedule.checkGroupedPacking_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact discrete work-slot/tile-schedule contract only; does not prove floating-point kernel numerical equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bytes over all directed links under fixed topology, round and local work caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `P05-1` | `num_groups=4, total_items=62, allowed_heights=2,4,8,16,32` | `128` | `80` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P05-2` | `num_groups=6, total_items=71, allowed_heights=2,4,8,16,32` | `160` | `96` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P05-3` | `num_groups=8, total_items=93, allowed_heights=2,4,8,16,32` | `224` | `120` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`512`** | **`296`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/P05/v1/reference.sbean
python3 -m checkers.replay --input challenges/P05/v1/reference.sbean
```
