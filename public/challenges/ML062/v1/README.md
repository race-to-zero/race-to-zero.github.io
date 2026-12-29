# ML062 (v1) — Newton-Schulz polynomial discovery under tight spectral intervals

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Non-stationary Newton-Schulz odd-polynomial discovery under tight spectral intervals and sharp supremum tolerances ([0.20,1] eps=0.02; [0.12,1] eps=0.02; [0.06,1] eps=0.05). Minimizes exact matrix multiplications; does not verify floating-point rounding.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CertifiedPolyApprox.checkPolyApproxSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact rational continuous-domain scalar singular-value polynomial bound; does not verify floating-point rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact matrix multiplications (sum_t (deg(p_t)+1)/2)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML062-1` | `domain_scale=10000, domain_lo=2000, domain_hi=10000, eps_num=1, eps_den=50, max_steps=16, max_degree=9, max_matmuls=18, odd_only=true` | `12` | `10` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML062-2` | `domain_scale=10000, domain_lo=1200, domain_hi=10000, eps_num=1, eps_den=50, max_steps=16, max_degree=9, max_matmuls=20, odd_only=true` | `14` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML062-3` | `domain_scale=10000, domain_lo=600, domain_hi=10000, eps_num=1, eps_den=20, max_steps=16, max_degree=9, max_matmuls=24, odd_only=true` | `18` | `14` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`44`** | **`35`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML062/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML062/v1/reference.sbean
```
