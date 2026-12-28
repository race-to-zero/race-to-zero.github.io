#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Syncs and verifies rtz-snapshot-v1 JSON snapshots from open-algorithm-agents.
 *
 * Usage:
 *   node scripts/sync-snapshot.mjs             # Sync production snapshot only
 *   node scripts/sync-snapshot.mjs --with-dev  # Also sync dev fixtures to gitignored src/data/dev-fixtures.json
 *
 * Environment:
 *   RTZ_SNAPSHOT_DIR  Path to snapshots root (default: ../open-algorithm-agents/snapshots)
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const withDev = args.has('--with-dev');

for (const arg of args) {
  if (arg !== '--with-dev') {
    console.error(`Unknown argument: ${arg}`);
    console.error('Usage: node scripts/sync-snapshot.mjs [--with-dev]');
    process.exit(1);
  }
}

const snapshotRoot = process.env.RTZ_SNAPSHOT_DIR
  ? path.resolve(process.env.RTZ_SNAPSHOT_DIR)
  : path.resolve(SITE_ROOT, '../open-algorithm-agents/snapshots');

const dataDir = path.join(SITE_ROOT, 'src', 'data');

const REQUIRED_TOP_KEYS = [
  'schema_version',
  'fixture_mode',
  'generated_at',
  'intake_paused',
  'intake_status_message',
  'counts',
  'tutorials',
  'families',
  'references',
  'open_races',
  'entries',
  'gpu_timings',
  'corrections',
  'log',
  'contributors',
  'handoffs',
];

function parseManifest(manifestText, expectedFileName) {
  const lines = manifestText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length === 0) {
    throw new Error('manifest.sha256 is empty');
  }

  for (const line of lines) {
    // Support standard sha256sum output ("<hash>  snapshot.json" or "<hash> *snapshot.json")
    // and single-hash manifests ("<hash>").
    const matchWithName = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (matchWithName) {
      const digest = matchWithName[1].toLowerCase();
      const fileName = path.basename(matchWithName[2].trim());
      if (fileName === expectedFileName) {
        return digest;
      }
      continue;
    }

    const matchDigestOnly = /^([0-9a-fA-F]{64})$/.exec(line);
    if (matchDigestOnly && lines.length === 1) {
      return matchDigestOnly[1].toLowerCase();
    }
  }

  throw new Error(`No valid SHA-256 entry for ${expectedFileName} found in manifest.sha256`);
}

function syncOne({ label, subDir, destFileName, expectedFixtureMode }) {
  const srcDir = path.join(snapshotRoot, subDir);
  const srcJson = path.join(srcDir, 'snapshot.json');
  const srcManifest = path.join(srcDir, 'manifest.sha256');
  const destJson = path.join(dataDir, destFileName);

  if (!existsSync(srcJson)) {
    throw new Error(
      `Missing ${label} snapshot at ${srcJson}. Export snapshots in open-algorithm-agents or set RTZ_SNAPSHOT_DIR.`
    );
  }
  if (!existsSync(srcManifest)) {
    throw new Error(`Missing ${label} SHA-256 manifest at ${srcManifest}.`);
  }

  const rawBytes = readFileSync(srcJson);
  const manifestText = readFileSync(srcManifest, 'utf8');
  const expectedDigest = parseManifest(manifestText, 'snapshot.json');
  const actualDigest = createHash('sha256').update(rawBytes).digest('hex');

  if (actualDigest !== expectedDigest) {
    throw new Error(
      `${label} snapshot SHA-256 mismatch for ${srcJson}: expected ${expectedDigest}, got ${actualDigest}`
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBytes.toString('utf8'));
  } catch (err) {
    throw new Error(`${label} snapshot is not valid JSON: ${err.message}`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label} snapshot root must be a JSON object`);
  }

  for (const key of REQUIRED_TOP_KEYS) {
    if (!(key in parsed)) {
      throw new Error(`${label} snapshot missing required field: ${key}`);
    }
  }

  if (parsed.schema_version !== 'rtz-snapshot-v1') {
    throw new Error(
      `${label} snapshot schema_version mismatch: expected "rtz-snapshot-v1", got ${JSON.stringify(parsed.schema_version)}`
    );
  }

  if (parsed.fixture_mode !== expectedFixtureMode) {
    throw new Error(
      `${label} snapshot fixture_mode mismatch: expected "${expectedFixtureMode}", got ${JSON.stringify(parsed.fixture_mode)}`
    );
  }

  if ('transparency' in parsed && parsed.transparency !== undefined && parsed.transparency !== null) {
    if (typeof parsed.transparency !== 'object' || Array.isArray(parsed.transparency)) {
      throw new Error(`${label} snapshot optional field "transparency" must be a JSON object`);
    }
  }

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(destJson, rawBytes);

  console.log(
    `[sync-snapshot] Verified ${label}: ${destJson} (${rawBytes.length} bytes, sha256=${actualDigest.slice(0, 12)}..., fixture_mode=${parsed.fixture_mode})`
  );
}

try {
  syncOne({
    label: 'production',
    subDir: 'public',
    destFileName: 'snapshot.json',
    expectedFixtureMode: 'production',
  });

  if (withDev) {
    syncOne({
      label: 'development_only',
      subDir: 'dev-fixtures',
      destFileName: 'dev-fixtures.json',
      expectedFixtureMode: 'development_only',
    });
  }
} catch (err) {
  console.error(`[sync-snapshot] ERROR: ${err.message}`);
  process.exit(1);
}
