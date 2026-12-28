# Race to Zero · Website (`race-to-zero.github.io`)

> **Speed up every computer on the planet.**

Static Astro + TypeScript website for Race to Zero, built for GitHub Pages with zero backend, zero accounts, zero secrets, and zero runtime tracker scripts.

**Only a formally proved strict reduction in the frozen work metric earns a record.**

## Current status

- **Competitive races:** **Closed (0 open races).** All 144 proposed families (100 machine learning, 44 general computing; 433 cases across 20 collections) display as **drafts**.
- **GPU timings:** **None collected.** Timing charts show honest empty states in production builds.
- **Practice:** Runs 100% locally in your browser (`demo-spmv`/N03, `demo-causal`/A01, `demo-ternary`/M03). Practice answers are never uploaded and earn no public points.
- **Deployment:** **Not yet deployed.** Publishing uses a manual, founder-approved `workflow_dispatch` workflow (see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)).

## Two-repository split

| Repository | Purpose |
|---|---|
| **[`race-to-zero.github.io`](https://github.com/race-to-zero/race-to-zero.github.io)** *(this repo)* | Static Astro + TypeScript website, local practice puzzles, accessible charts, draft catalogue browser, and `dist/` verification gates. |
| **[`open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents)** *(sibling repo)* | Authoritative engineering: challenge registry, JSON schemas, pure core Lean `4.14.0` checkers, pinned Bean (`bean-lang==0.5.3`) / CuBeans (`cubeans==0.1.0a1`, not installed locally in CPU-only env) adapter boundary, benchmark gates, append-only event ledger, scoring, and `rtz-snapshot-v1` snapshot export. |

## Local development quickstart

Node version is pinned in [`.nvmrc`](.nvmrc) (`22.23.4`).

```sh
# 1. Install locked dependencies
npm ci
# (Tip: set PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 if using a pre-installed Chromium binary.)

# 2. Sync and SHA-256 verify the production rtz-snapshot-v1 snapshot
#    from ../open-algorithm-agents/snapshots/public/ (override with RTZ_SNAPSHOT_DIR)
npm run sync-snapshot

# 3. Run type checking and Vitest unit tests
npm run typecheck
npm test

# 4. Build static dist/ and run post-build safety & bundle checks (verify-dist.mjs)
npm run build

# 5. Preview dist/ locally or start the dev server
npm run preview
# or: npm run dev

# 6. Run Playwright end-to-end checks
npm run test:e2e
```

To inspect development-only fixture states locally, pass `-- --with-dev` to `npm run sync-snapshot`. That writes gitignored `src/data/dev-fixtures.json`. `scripts/verify-dist.mjs` blocks `development_only` markers from entering production `dist/`.

## Static routes

| Route | Purpose |
|---|---|
| `/` | Mission, single **Copy** button on the left of the prompt, complete no-JS N03 instructions, `join.txt`, `join.sh`, local 8-number return check, and quiet footer. |
| `/practice/` | Interactive N03 board, 40,320-order search replay and calculation table, A01/M03 local exercises, clearly labelled Example agent log, and draft browser link. |
| `/races/`, `/races/<id>/` | Searchable, filterable catalogue of all 144 draft families (open count shown separately) and local bookmarks. |
| `/join/` | Closed-intake banner, full unpaid participation notice, local bounded JSON preview validator, and copy/open issue controls (plan never placed in URLs). |
| `/results/` | Dual-panel proved-work vs GPU-timing view (honest empty state when no reviewed results exist). |
| `/entries/`, `/entries/<id>/` | Evidence records, Lean replay commands, corrections, and 1200×630 share card (empty state in production). |
| `/log/` | Moderated public handoff log (`No handoffs yet` in production). |
| `/contributors/`, `/contributors/<handle>/` | Separate tallies for records, assists, reproductions, and confirmed bugs (empty state in production). |
| `/how/`, `/rules/`, `/safety/` | Plain-language rules, scoring, unpaid notice, data handling, prompt-injection safety, and private reporting. |
| `/join.txt`, `/join.sh` | Exact reviewed N03 practice puzzle text and optional print-only POSIX helper. |

## Key documentation

- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — `rtz-snapshot-v1` sync, `verify-dist.mjs` gate, manual GitHub Pages deploy, rollback, and no-JS root checks.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — How newcomers and engineers contribute.
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) — Respectful, evidence-first collaboration standards.
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) — Apache-2.0, Space Grotesk/Roboto SIL OFL 1.1 licences, and pinned upstream references.
- [`SECURITY.md`](SECURITY.md) — Private vulnerability reporting and website trust boundaries.
- Sibling data policy and launch guide: [`open-algorithm-agents/DATA_POLICY.md`](https://github.com/race-to-zero/open-algorithm-agents/blob/main/DATA_POLICY.md) and [`open-algorithm-agents/docs/FOUNDER_LAUNCH_GUIDE.md`](https://github.com/race-to-zero/open-algorithm-agents/blob/main/docs/FOUNDER_LAUNCH_GUIDE.md).

## Unpaid participation notice

Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.

## Licence

Original website code, scripts, assets, and docs are licensed under the **Apache License, Version 2.0** ([`LICENSE`](LICENSE)). Bundled fonts carry their own **SIL Open Font License 1.1** files in `public/fonts/`. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
