# B08 (v1) — Capsule routing

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact (max,+) tropical capsule-routing vote-agreement circuits over Z^N (6x6, 8x8, 10x10 matrices; cost = tropical operations).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMaxPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical (max,+) operations`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B08-1` | `num_inputs=6, max_ops=96, semiring=max_plus, num_outputs=6` | `42` | `37` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B08-2` | `num_inputs=8, max_ops=96, semiring=max_plus, num_outputs=8` | `58` | `52` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B08-3` | `num_inputs=10, max_ops=106, semiring=max_plus, num_outputs=10` | `74` | `65` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`174`** | **`154`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B08/v1/reference.sbean
python3 -m checkers.replay --input challenges/B08/v1/reference.sbean
```
