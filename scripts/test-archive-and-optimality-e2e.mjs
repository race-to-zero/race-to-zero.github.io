#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Isolated end-to-end build test verifying:
 *   1. Production /archive/ renders the honest empty state (0 archived, verbatim principle,
 *      open races with "Lower bound unknown" — zero fabricated optimality claims).
 *   2. An isolated /tmp Astro build with a synthetic sort3 optimal/closed race
 *      (upper=3, lower=3, gap=0.0%, OPTIMAL badge) renders BOTH:
 *        - /results/ dual-frontier SVG (#304BFF upper, #CF2936 lower), OPTIMAL badge, Gap: 0.0%
 *        - /archive/ solved-race card with discoverer/prover/closer, history, theorem & Lean replay
 *   3. An isolated /tmp Astro build with an open race carrying entries + lower_bound: null
 *      renders "Lower bound unknown" on /results/ and /archive/ (never fabricates a gap %).
 *   4. Production verify-dist.mjs strictly REFUSES non-production fixture snapshots.
 *   5. Production dist/ contains ZERO synthetic sort3 / archive-e2e fixture leaks.
 *
 * NEVER mutates production src/data/snapshot.json or dist/.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const PROD_SNAPSHOT = path.join(SITE_ROOT, 'src', 'data', 'snapshot.json');
const PRINCIPLE =
  'Every race has two frontiers. Discover what is possible. Prove what is necessary. When they meet, the race is won.';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&middot;/g, '·')
    .replace(/&#183;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ldquo;|&#8220;/g, '“')
    .replace(/&rdquo;|&#8221;/g, '”')
    .replace(/\s+/g, ' ')
    .trim();
}

function scanDirForForbidden(dirPath, needles) {
  const hits = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(html|js|mjs|json|txt|xml|css|svg)$/i.test(entry.name)) {
        const text = readFileSync(full, 'utf8');
        for (const n of needles) {
          if (text.includes(n)) hits.push(`${path.relative(dirPath, full)} contains "${n}"`);
        }
      }
    }
  };
  walk(dirPath);
  return hits;
}

function copyWorkspaceInto(tmpDir) {
  for (const rel of [
    'src',
    'public',
    'scripts',
    'astro.config.mjs',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
  ]) {
    const src = path.join(SITE_ROOT, rel);
    if (existsSync(src)) {
      cpSync(src, path.join(tmpDir, rel), { recursive: true });
    }
  }
  symlinkSync(path.join(SITE_ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');
}

function checkPageHygiene(text, rel) {
  assert(!/\bundefined\b/.test(text), `${rel} contains literal "undefined"`);
  assert(!/\bNaN\b/.test(text), `${rel} contains literal "NaN"`);
  assert(!/\bInfinity\b/.test(text), `${rel} contains literal "Infinity"`);
}

function makeSort3Fixture(baseSnap) {
  const snap = structuredClone(baseSnap);
  snap.fixture_mode = 'development_only';
  snap.intake_paused = false;
  snap.generated_at = '2026-12-29T00:00:00Z';

  const sort3Race = {
    id: 'SORT3',
    spec_version: 1,
    title: '3-wire comparator sorting network (reference optimality fixture)',
    family: 'sorting_network',
    status: 'open',
    lifecycle_state: 'closed',
    lower_bound: 3,
    lower_bound_status: 'proved',
    optimality_gap_pct: 0,
    solution_discoverer: '@archive-e2e-discoverer · Human',
    optimality_prover: 'Kestrel · @archive-e2e-prover · Agent',
    race_closer: '@archive-e2e-closer · Human',
    closed_at: '2026-12-29T00:00:00Z',
    summary: 'Exact 3-wire comparator network minimizing total comparators.',
    work_unit: 'comparators',
    baseline_cost: 4,
    aggregate_incumbent_cost: 3,
    aggregate_savings_pct: 25.0,
    baseline_plan: { comparators: [[0, 1], [1, 2], [0, 1], [1, 2]] },
    cases: [{ case_id: 'n3', shape: { wires: 3 } }],
    precision: 'exact_bool',
    device_target: 'CPU / Lean 4.14.0',
    exclusions: ['no_branching'],
    allowed_choices: 'Valid wire pairs (i, j) with 0 <= i < j < 3',
    prompt_mode_default: 'text',
    record_enabled: true,
    dispatch_enabled: false,
    approved_at: '2026-12-28T00:00:00Z',
  };

  const openUnknownRace = {
    id: 'OPEN_E2E',
    spec_version: 1,
    title: 'Open race with unknown lower bound',
    family: 'open_fixture',
    status: 'open',
    lifecycle_state: 'open',
    lower_bound: null,
    lower_bound_status: 'unknown',
    optimality_gap_pct: null,
    summary: 'Fixture race verifying unknown lower bound stays honestly unlabeled.',
    work_unit: 'reads',
    baseline_cost: 100,
    aggregate_incumbent_cost: 70,
    aggregate_savings_pct: 30.0,
    baseline_plan: null,
    cases: [{ case_id: 'c1', shape: { n: 8 } }],
    precision: 'exact_int',
    device_target: 'CPU / Lean 4.14.0',
    exclusions: [],
    allowed_choices: 'Admissible schedules',
    prompt_mode_default: 'text',
    record_enabled: true,
    dispatch_enabled: false,
    approved_at: '2026-12-28T00:00:00Z',
  };

  snap.open_races = [sort3Race, openUnknownRace];
  snap.counts = { ...snap.counts, open_races: 2, entries: 3 };
  snap.entries = [
    {
      id: 'sort3-ub-001',
      race_id: 'SORT3',
      spec_version: 1,
      parent_id: null,
      issue_number: null,
      issue_url: null,
      owner_id: '900001',
      owner_handle: 'archive-e2e-discoverer',
      authorship_mode: 'human',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'disabled_by_policy',
      entry_kind: 'upper_bound',
      work_cost: 3,
      baseline_cost: 4,
      savings_pct: 25.0,
      delta_from_parent: -1,
      theorem: 'sort3_optimal_3',
      lean_version: '4.14.0',
      axioms: [],
      plan_digest: 'sha256:0000000000000000000000000000000000000000000000000000000000000001',
      replay_command: 'cd checkers/lean && lake build RaceToZero.OptimalityDemo && python3 check_axioms.py',
      summary: 'Network [(0,1),(1,2),(0,1)] sorts all 3-wire inputs in 3 comparators.',
      change_note: 'Drops redundant 4th comparator.',
      recorded_at: '2026-12-28T10:00:00Z',
      is_fixture: true,
    },
    {
      id: 'sort3-lb-001',
      race_id: 'SORT3',
      spec_version: 1,
      parent_id: 'sort3-ub-001',
      issue_number: null,
      issue_url: null,
      owner_id: '900002',
      owner_handle: 'archive-e2e-prover',
      agent_name: 'Kestrel',
      authorship_mode: 'agent',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'disabled_by_policy',
      entry_kind: 'lower_bound',
      lower_bound_strategy: 'exhaustive_finite',
      work_cost: 3,
      baseline_cost: 4,
      savings_pct: 0,
      delta_from_parent: 0,
      theorem: 'sort3_lower_bound_3',
      lean_version: '4.14.0',
      axioms: [],
      plan_digest: 'sha256:0000000000000000000000000000000000000000000000000000000000000002',
      replay_command: 'cd checkers/lean && lake build RaceToZero.OptimalityDemo && python3 check_axioms.py',
      summary: 'All 13 comparator networks of length <= 2 fail TopK01Correct 3 3.',
      change_note: 'Proves lower bound 3 over full admissible space.',
      recorded_at: '2026-12-28T14:00:00Z',
      is_fixture: true,
    },
    {
      id: 'open-ub-001',
      race_id: 'OPEN_E2E',
      spec_version: 1,
      parent_id: null,
      issue_number: null,
      issue_url: null,
      owner_id: '900003',
      owner_handle: 'archive-e2e-open',
      authorship_mode: 'human',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'disabled_by_policy',
      entry_kind: 'upper_bound',
      work_cost: 70,
      baseline_cost: 100,
      savings_pct: 30.0,
      delta_from_parent: -30,
      theorem: 'open_e2e_ub_70',
      lean_version: '4.14.0',
      axioms: [],
      plan_digest: 'sha256:0000000000000000000000000000000000000000000000000000000000000003',
      summary: 'Improves baseline from 100 to 70 reads with no proved lower bound.',
      change_note: 'Upper bound only.',
      recorded_at: '2026-12-28T16:00:00Z',
      is_fixture: true,
    },
  ];

  snap.solved_archive = [
    {
      id: 'sort3-v1',
      race_id: 'SORT3',
      spec_version: 1,
      title: '3-wire comparator sorting network (sort3 fixture)',
      work_unit: 'comparators',
      baseline_cost: 4,
      optimal_cost: 3,
      lower_bound: 3,
      optimality_gap_pct: 0,
      lifecycle_state: 'closed',
      lower_bound_strategy: 'exhaustive_finite',
      admissible_space: 'All comparator networks on 3 wires (0,1), (0,2), (1,2)',
      solution_discoverer: '@archive-e2e-discoverer · Human',
      optimality_prover: 'Kestrel · @archive-e2e-prover · Agent',
      race_closer: '@archive-e2e-closer · Human',
      upper_entry_id: 'sort3-ub-001',
      lower_bound_entry_id: 'sort3-lb-001',
      theorem: 'sort3_lower_bound_3 / sort3_optimal_3',
      lean_version: '4.14.0',
      axioms: [],
      replay_command: 'cd checkers/lean && lake build RaceToZero.OptimalityDemo && python3 check_axioms.py',
      closed_at: '2026-12-29T00:00:00Z',
      summary: 'Global optimality proved by meeting upper bound 3 and exhaustive lower bound 3.',
      is_fixture: true,
      history: [
        { label: 'Frozen baseline', cost: 4, kind: 'baseline', recorded_at: '2026-12-28T00:00:00Z' },
        { label: '[(0,1),(1,2),(0,1)]', cost: 3, kind: 'upper_bound', owner_handle: 'archive-e2e-discoverer', recorded_at: '2026-12-28T10:00:00Z' },
        { label: 'All 13 nets len <= 2 fail', cost: 3, kind: 'lower_bound', owner_handle: 'archive-e2e-prover', recorded_at: '2026-12-28T14:00:00Z' },
        { label: 'Frontiers met (gap 0.0%)', cost: 3, kind: 'optimal', recorded_at: '2026-12-29T00:00:00Z' },
      ],
    },
  ];

  return snap;
}

const baseSnap = JSON.parse(readFileSync(PROD_SNAPSHOT, 'utf8'));
const prodDist = path.join(SITE_ROOT, 'dist');
assert(existsSync(prodDist), 'Production dist/ missing — run npm run build first');

// 1. Check REAL production dist/archive/index.html honest empty state & zero fixture leaks.
const prodArchivePath = path.join(prodDist, 'archive', 'index.html');
assert(existsSync(prodArchivePath), 'Missing production dist/archive/index.html');
const prodArchiveText = stripTags(readFileSync(prodArchivePath, 'utf8'));
checkPageHygiene(prodArchiveText, 'dist/archive/index.html');
assert(prodArchiveText.includes(PRINCIPLE), 'Production /archive/ missing verbatim optimality principle');
assert(prodArchiveText.includes('No races proved optimal yet'), 'Production /archive/ missing honest empty state');
assert(prodArchiveText.includes('0 archived'), 'Production /archive/ missing 0 archived badge');
assert(!prodArchiveText.includes('Synthetic non-production preview'), 'Production /archive/ leaked non-prod banner');
if (Array.isArray(baseSnap.open_races) && baseSnap.open_races.length > 0) {
  assert(
    prodArchiveText.includes('Lower bound unknown'),
    'Production /archive/ must label open races without proofs as "Lower bound unknown"',
  );
}
const prodLeaks = scanDirForForbidden(prodDist, [
  'archive-e2e-discoverer',
  'archive-e2e-prover',
  'archive-e2e-closer',
  'OPEN_E2E',
  'sort3-ub-001',
  'sort3-lb-001',
]);
assert(prodLeaks.length === 0, `Production dist/ leaked archive fixture markers:\n${prodLeaks.join('\n')}`);

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-archive-opt-e2e-'));
try {
  copyWorkspaceInto(tmpDir);

  // 2. Build #1: sort3 optimal/closed race first + OPEN_E2E second.
  const snapOptimal = makeSort3Fixture(baseSnap);
  writeFileSync(path.join(tmpDir, 'src', 'data', 'snapshot.json'), JSON.stringify(snapOptimal, null, 2));

  execFileSync('npx', ['astro', 'build'], {
    cwd: tmpDir,
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'production' },
  });

  // Security gate: verify-dist.mjs must REFUSE non-production fixture snapshot!
  const verifyProc = spawnSync('node', ['scripts/verify-dist.mjs'], {
    cwd: tmpDir,
    encoding: 'utf8',
  });
  assert(
    verifyProc.status !== 0,
    'SECURITY: verify-dist.mjs must reject non-production archive fixture builds!',
  );

  // Verify /archive/ solved card + open race row.
  const archiveHtml = readFileSync(path.join(tmpDir, 'dist', 'archive', 'index.html'), 'utf8');
  const archiveText = stripTags(archiveHtml);
  checkPageHygiene(archiveText, 'tmp/archive/index.html');
  assert(archiveText.includes('Synthetic non-production preview'), '/archive/ missing non-prod warning banner');
  assert(archiveText.includes(PRINCIPLE), '/archive/ missing verbatim optimality principle');
  assert(archiveText.includes('SORT3 v1'), '/archive/ missing SORT3 v1');
  assert(archiveText.includes('OPTIMAL'), '/archive/ missing OPTIMAL badge');
  assert(archiveText.includes('0.0%'), '/archive/ missing 0.0% optimality gap');
  assert(archiveText.includes('@archive-e2e-discoverer · Human'), '/archive/ missing solution discoverer');
  assert(archiveText.includes('Kestrel · @archive-e2e-prover · Agent'), '/archive/ missing optimality prover');
  assert(archiveText.includes('@archive-e2e-closer · Human'), '/archive/ missing race closer');
  assert(archiveText.includes('sort3_lower_bound_3 / sort3_optimal_3'), '/archive/ missing Lean theorems');
  assert(archiveText.includes('exhaustive_finite'), '/archive/ missing lower-bound strategy');
  assert(archiveText.includes('lake build RaceToZero.OptimalityDemo'), '/archive/ missing Lean replay command');
  assert(archiveText.includes('OPEN_E2E v1'), '/archive/ missing open race row');
  assert(archiveText.includes('Lower bound unknown'), '/archive/ missing "Lower bound unknown" for OPEN_E2E');

  // Verify /results/ dual-frontier rendering for optimal sort3 (first open race).
  const resultsOptHtml = readFileSync(path.join(tmpDir, 'dist', 'results', 'index.html'), 'utf8');
  const resultsOptText = stripTags(resultsOptHtml);
  checkPageHygiene(resultsOptText, 'tmp/results/index.html (optimal)');
  assert(resultsOptText.includes('OPTIMAL'), '/results/ missing OPTIMAL badge for sort3');
  assert(resultsOptText.includes('0.0%'), '/results/ missing 0.0% gap for sort3');
  assert(resultsOptText.includes('3 = 3'), '/results/ missing 3 = 3 frontier equality text');
  assert(resultsOptHtml.includes('#304BFF'), '/results/ missing blue #304BFF upper frontier');
  assert(resultsOptHtml.includes('#CF2936'), '/results/ missing red #CF2936 lower frontier');

  // 3. Build #2: OPEN_E2E first so /results/ SSR renders an open race with lower_bound: null.
  const snapOpenFirst = structuredClone(snapOptimal);
  snapOpenFirst.open_races = [snapOptimal.open_races[1], snapOptimal.open_races[0]];
  writeFileSync(path.join(tmpDir, 'src', 'data', 'snapshot.json'), JSON.stringify(snapOpenFirst, null, 2));

  execFileSync('npx', ['astro', 'build'], {
    cwd: tmpDir,
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'production' },
  });

  const resultsOpenHtml = readFileSync(path.join(tmpDir, 'dist', 'results', 'index.html'), 'utf8');
  const resultsOpenText = stripTags(resultsOpenHtml);
  checkPageHygiene(resultsOpenText, 'tmp/results/index.html (open)');
  assert(
    resultsOpenText.includes('Lower bound unknown'),
    '/results/ must display "Lower bound unknown" when lower_bound is null',
  );
  assert(!resultsOpenText.includes('Gap: 0.0%'), '/results/ must not fabricate Gap: 0.0% when lower bound is unknown');
  assert(!resultsOpenText.includes('OPTIMAL ('), '/results/ must not render OPTIMAL badge on open race');

  console.log(
    JSON.stringify(
      {
        ok: true,
        production_archive_empty_state: true,
        sort3_archive_card_verified: true,
        sort3_results_optimal_dual_frontier_verified: true,
        open_race_lower_bound_unknown_verified: true,
        verify_dist_rejected_dev_mode: true,
        production_dist_leaks: 0,
      },
      null,
      2,
    ),
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
