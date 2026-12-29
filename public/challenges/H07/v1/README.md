# H07 (v1) — Discrete cosine transform

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG bilinear DCT-butterfly subproblem (num_inputs = 6, 10, 14; outputs = 2, 4, 6; cost = scalar multiplications under fixed add/sub and op caps), not full floating-point 1D/2D DCT kernels.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 24). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H07-1` | `num_inputs=6, max_ops=26, max_muls=12, max_add_subs=18, cost_metric=muls, num_outputs=2` | `8` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| `H07-2` | `num_inputs=10, max_ops=40, max_muls=20, max_add_subs=24, cost_metric=muls, num_outputs=4` | `16` | `8` | `8` | `PROVEN_OPTIMAL` | `no` |
| `H07-3` | `num_inputs=14, max_ops=54, max_muls=28, max_add_subs=30, cost_metric=muls, num_outputs=6` | `24` | `12` | `12` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`48`** | **`24`** | **`24`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `H07-1` (`>= 4`): `RaceToZero.LowerBoundCerts.h07_1_mul_lower_bound`
- `H07-2` (`>= 8`): `RaceToZero.LowerBoundCerts.h07_2_mul_lower_bound`
- `H07-3` (`>= 12`): `RaceToZero.LowerBoundCerts.h07_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H07/v1/reference.sbean
python3 -m checkers.replay --input challenges/H07/v1/reference.sbean
```
