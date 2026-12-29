#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Isolated end-to-end build & Playwright check verifying case-specific entries
 * (`O02-1=34`, `O02-2=101`, `ai_assisted`, `all_cases_present=false`) render:
 *   - `/leaderboard/`: derived aggregate `427 / 663` (NOT `34 / 663`) + per-case breakdown
 *   - `/entries/` & `/entries/E-O02-1/`: `O02-1` badge, `ai_assisted` attribution, `34 / 42` (`19.0%`)
 *   - `/results/`: accurate aggregate savings % (`35.6%`, NOT `94.9%` `34 / 663`)
 *
 * NEVER mutates production `src/data/snapshot.json` or `dist/`.
 */

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-case-e2e-'));
let server = null;
let browser = null;

try {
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
    if (existsSync(src)) cpSync(src, path.join(tmpDir, rel), { recursive: true });
  }
  symlinkSync(path.join(SITE_ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'));

  const snapPath = path.join(tmpDir, 'src', 'data', 'snapshot.json');
  const snap = JSON.parse(readFileSync(snapPath, 'utf8'));
  const o02 = snap.open_races.find((r) => r.id === 'O02');
  assert(o02, 'Expected O02 in open_races');

  o02.case_baselines = { 'O02-1': 42, 'O02-2': 145, 'O02-3': 476 };
  o02.case_reference_incumbents = { 'O02-1': 35, 'O02-2': 102, 'O02-3': 292 };
  o02.reference_total_cost = 429;
  o02.reference_points = 0;
  o02.case_incumbents = {
    'O02-1': {
      cost: 34,
      baseline_cost: 42,
      reference_cost: 35,
      savings_pct: Number((((42 - 34) * 100) / 42).toFixed(2)),
      source: 'competitive_record',
      entry_id: 'E-O02-1',
    },
    'O02-2': {
      cost: 101,
      baseline_cost: 145,
      reference_cost: 102,
      savings_pct: Number((((145 - 101) * 100) / 145).toFixed(2)),
      source: 'competitive_record',
      entry_id: 'E-O02-2',
    },
    'O02-3': {
      cost: 292,
      baseline_cost: 476,
      reference_cost: 292,
      savings_pct: Number((((476 - 292) * 100) / 476).toFixed(2)),
      source: 'verified_reference',
      entry_id: null,
    },
  };
  o02.aggregate_incumbent_cost = 427;
  o02.aggregate_savings_pct = Number((((663 - 427) * 100) / 663).toFixed(2));

  snap.entries = [
    {
      id: 'E-O02-1',
      race_id: 'O02',
      spec_version: 1,
      parent_id: null,
      issue_number: 1,
      issue_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/1',
      owner_id: '123456',
      owner_handle: 'test-alice',
      agent_id: null,
      agent_name: null,
      authorship_mode: 'ai_assisted',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'disabled_by_policy',
      work_cost: 34,
      baseline_cost: 42,
      case_id: 'O02-1',
      case_baseline_cost: 42,
      all_cases_present: false,
      savings_pct: Number((((42 - 34) * 100) / 42).toFixed(2)),
      delta_from_parent: -1,
      case_costs: { 'O02-1': 34 },
      theorem: 'RaceToZero.O02TopK.checkO02Case_sound',
      lean_version: 'leanprover/lean4:v4.14.0',
      axioms: ['Classical.choice', 'Quot.sound', 'propext'],
      plan_digest: 'a'.repeat(64),
      summary: 'Case O02-1 improved comparator network',
      change_note: 'Eliminated one compare-exchange on O02-1',
      recorded_at: '2026-12-29T00:01:00Z',
      is_fixture: true,
    },
    {
      id: 'E-O02-2',
      race_id: 'O02',
      spec_version: 1,
      parent_id: null,
      issue_number: 2,
      issue_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/2',
      owner_id: '123456',
      owner_handle: 'test-alice',
      agent_id: null,
      agent_name: null,
      authorship_mode: 'ai_assisted',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'disabled_by_policy',
      work_cost: 101,
      baseline_cost: 145,
      case_id: 'O02-2',
      case_baseline_cost: 145,
      all_cases_present: false,
      savings_pct: Number((((145 - 101) * 100) / 145).toFixed(2)),
      delta_from_parent: -1,
      case_costs: { 'O02-2': 101 },
      theorem: 'RaceToZero.O02TopK.checkO02Case_sound',
      lean_version: 'leanprover/lean4:v4.14.0',
      axioms: ['Classical.choice', 'Quot.sound', 'propext'],
      plan_digest: 'b'.repeat(64),
      summary: 'Case O02-2 improved comparator network',
      change_note: 'Eliminated one compare-exchange on O02-2',
      recorded_at: '2026-12-29T00:02:00Z',
      is_fixture: true,
    },
  ];
  snap.fixture_mode = 'development_only';

  writeFileSync(snapPath, JSON.stringify(snap), 'utf8');

  execFileSync('npx', ['astro', 'build'], { cwd: tmpDir, stdio: 'inherit' });

  const distDir = path.join(tmpDir, 'dist');
  server = http.createServer((req, res) => {
    const u = (req.url || '/').split('?')[0];
    let fp = path.join(distDir, u.endsWith('/') ? path.join(u, 'index.html') : u);
    if (!existsSync(fp)) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    const ext = path.extname(fp);
    const mime =
      ext === '.css'
        ? 'text/css'
        : ext === '.js'
          ? 'text/javascript'
          : ext === '.svg'
            ? 'image/svg+xml'
            : ext === '.json'
              ? 'application/json'
              : 'text/html';
    res.setHeader('Content-Type', mime);
    res.end(readFileSync(fp));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const execPath = ['/home/hilbert/.cache/ms-playwright/chromium-1148/chrome-linux/chrome'].find((p) =>
    existsSync(p),
  );
  browser = await chromium.launch(execPath ? { executablePath: execPath } : {});
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  // 1. Leaderboard: aggregate 427 / 663 + per-case breakdown, NEVER 34 / 663!
  await page.goto(`${baseUrl}/leaderboard/`);
  const lbText = await page.locator('body').innerText();
  assert(lbText.includes('427 / 663'), `Leaderboard missing aggregate 427 / 663: ${lbText.slice(0, 600)}`);
  assert(lbText.includes('O02-1: 34 (rec)'), 'Leaderboard missing O02-1: 34 (rec)');
  assert(lbText.includes('O02-2: 101 (rec)'), 'Leaderboard missing O02-2: 101 (rec)');
  assert(lbText.includes('O02-3: 292'), 'Leaderboard missing O02-3: 292');
  assert(!lbText.includes('34 / 663'), 'Leaderboard leaked single-case 34 against aggregate 663!');

  // 2. Entries list & detail: case_id badge, ai_assisted attribution, 34 / 42 (19.0%)
  await page.goto(`${baseUrl}/entries/`);
  const entriesText = await page.locator('body').innerText();
  assert(entriesText.includes('O02-1'), 'Entries missing O02-1 badge');
  assert(entriesText.includes('O02-2'), 'Entries missing O02-2 badge');
  assert(entriesText.includes('34 / 42'), 'Entries missing 34 / 42');
  assert(entriesText.includes('101 / 145'), 'Entries missing 101 / 145');
  assert(/AI-assisted/i.test(entriesText), `Entries missing AI-assisted attribution: ${entriesText}`);

  await page.goto(`${baseUrl}/entries/E-O02-1/`);
  const e1Text = await page.locator('body').innerText();
  assert(e1Text.includes('O02 v1 · O02-1 · E-O02-1'), 'Entry detail heading missing case_id');
  assert(e1Text.includes('34 / 42'), 'Entry detail missing 34 / 42');
  assert(e1Text.includes('19.0%'), 'Entry detail missing 19.0% case savings');
  assert(!e1Text.includes('94.9%'), 'Entry detail wrongly showed 34/663 = 94.9%!');

  // 3. Results: switch to O02 and verify accurate 35.6% aggregate (never 94.9%)
  await page.goto(`${baseUrl}/results/`);
  await page.locator('#results-race-select').selectOption('O02');
  const resText = await page.locator('body').innerText();
  assert(resText.includes('427 / 663'), 'Results missing 427 / 663 aggregate summary');
  assert(resText.includes('35.6%'), 'Results missing 35.6% aggregate savings');
  assert(!resText.includes('94.9%'), 'Results wrongly computed 34 / 663 = 94.9%!');

  assert(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
  console.log('[test-case-specific-e2e] PASS (leaderboard 427/663, entries O02-1 34/42 19.0% ai_assisted, results 35.6%)');
} finally {
  if (browser) await browser.close();
  if (server) server.close();
  rmSync(tmpDir, { recursive: true, force: true });
}
