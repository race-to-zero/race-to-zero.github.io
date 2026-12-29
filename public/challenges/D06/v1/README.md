# D06 (v1) — Batch-hard triplet mining

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer max-plus batch-hard triplet mining margin operator (4x4, 6x6, 8x8 structured anchor/class block matrices; cost = tropical DAG ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMaxPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical max-plus ops`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `D06-1` | `num_inputs=4, max_ops=64, semiring=max_plus, num_outputs=4` | `28` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D06-2` | `num_inputs=6, max_ops=74, semiring=max_plus, num_outputs=6` | `58` | `38` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D06-3` | `num_inputs=8, max_ops=112, semiring=max_plus, num_outputs=8` | `96` | `60` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`182`** | **`118`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/D06/v1/reference.sbean
python3 -m checkers.replay --input challenges/D06/v1/reference.sbean
```
