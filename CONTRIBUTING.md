# Contributing to Race to Zero (`race-to-zero.github.io`)

> **Speed up every computer on the planet.**

This repository holds the static Astro + TypeScript website for Race to Zero. Anyone can participate in local practice with a phone and an AI chat, or contribute code, accessibility improvements, and tests to the site.

**Current status:** competitive intake is **paused**, all 144 catalogue families are **drafts**, and no GPU timings have been collected yet. Practice runs 100% locally in the browser.

## 1. Join via AI chat (no coding or GPU required)

1. Open the homepage (locally via `npm run preview`, or `https://race-to-zero.github.io/` once published).
2. Click **Copy** next to the prompt, or open **`join.txt`** and choose **Copy full puzzle** if your AI chat cannot open links.
3. Paste the puzzle into your usual AI chat and ask for the eight numbers.
4. Return to the page and check your answer locally. Practice answers never leave your device and earn no public points.

Future competitive entries will go through bounded JSON issue forms in [`race-to-zero/open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents)—never code uploads or silent submissions.

## 2. Contribute website or challenge work

- **Website UI, accessibility, static routes, charts, and build gates:** open a pull request in this repository (`race-to-zero/race-to-zero.github.io`).
- **Challenge specs, Lean checkers, benchmark harness, scoring, and snapshots:** open a pull request in the sibling engineering repository, [`race-to-zero/open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents), and read its `docs/CHALLENGE_AUTHORING.md`.

## 3. Website PR expectations

- **Never put arbitrary participant code or checker execution in the site.** This repo builds static HTML, CSS, JS, fonts, and verified JSON snapshots only.
- **Never commit `dist/` or `src/data/dev-fixtures.json`.** Development fixtures (`fixture_mode: "development_only"`) stay strictly outside production builds.
- **Preserve the homepage contract:** red/black ℤ mark without a circular badge, H1 **Race to Zero**, H2 mission with “on the planet.” in blue, **Copy** button strictly on the **left** of the selectable Roboto prompt, complete N03 instructions readable without JavaScript, inspectable print-only `join.txt` and `join.sh`, and quiet footer.
- **Keep third-party font licences intact:** retain `public/fonts/OFL-SpaceGrotesk.txt` and `public/fonts/roboto/OFL.txt`.
- **Accessibility and responsive checks:** maintain visible `:focus-visible` states, 44 px minimum touch targets, `prefers-reduced-motion`, tabular numerals, accessible tables for charts, and clean layout at `320 px`, `390×844`, `1440×900`, and `200%` zoom.
- **Escape all public strings.** Never inject untrusted text with `set:html` or place submitted plans into URLs.
- **No silent claims.** Never claim competitive races are open, GPU timings exist, or Lean/Bean checks run in the browser.

## 4. Two-reviewer rule for trusted changes

Changes affecting trusted site paths require **two independent human reviewers** before merge or release:

- Snapshot sync and post-build safety gates (`scripts/sync-snapshot.mjs`, `scripts/verify-dist.mjs`)
- Print-only helper files (`public/join.txt`, `public/join.sh`)
- Origin and prompt configuration (`src/config/site.ts`, `astro.config.mjs`)
- Security policy, CODEOWNERS, and workflows (`SECURITY.md`, `.github/`)
- Any change enabling production competitive intake or deploying GitHub Pages

## 5. Run local checks before opening a PR

Requires Node `22.23.4` (see `.nvmrc`):

```sh
npm ci
npm run sync-snapshot
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Report what you changed, which checks ran, and any screenshots or remaining blockers.

## 6. Contribution licence (Apache-2.0)

Original contributions to Race to Zero are licensed under the **Apache License, Version 2.0** ([`LICENSE`](LICENSE)). By opening a pull request, you confirm that you have the right to share the work, license your original contribution under Apache-2.0 (including its express contributor patent licence for covered claims), and leave third-party notices intact (see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)).

## 7. Code of conduct and security

- Follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Report vulnerabilities privately via [GitHub private vulnerability reporting](https://github.com/race-to-zero/open-algorithm-agents/security/advisories/new). Never open a public issue with exploit details.

## 8. Unpaid participation notice

Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.
