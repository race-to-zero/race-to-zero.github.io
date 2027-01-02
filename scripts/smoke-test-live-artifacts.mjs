#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Post-deploy (or local dist/) smoke test verifying EVERY advertised static
 * challenge artifact and agent.txt brief returns HTTP 200, non-HTML, valid UTF-8,
 * valid .sbean/.json/.md allowlisted content, and exact SHA-256 matches.
 *
 * Usage:
 *   node scripts/smoke-test-live-artifacts.mjs --origin https://racetozero.dev
 *   node scripts/smoke-test-live-artifacts.mjs --origin https://racetozero.dev --snapshot .data-lane-bundle/snapshot.json --retries 8 --retry-delay-ms 5000
 *   node scripts/smoke-test-live-artifacts.mjs --local-dir dist --snapshot src/data/snapshot.json
 */

import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');

const ALLOWED_EXTS = new Set(['.sbean', '.json', '.md']);
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

function parseArgs(argv) {
  const opts = {
    origin: '',
    snapshot: path.join(SITE_ROOT, 'src', 'data', 'snapshot.json'),
    localDir: '',
    retries: 6,
    retryDelayMs: 5000,
    timeoutMs: 15000,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--origin' && argv[i + 1]) opts.origin = argv[++i];
    else if (arg === '--snapshot' && argv[i + 1]) opts.snapshot = path.resolve(argv[++i]);
    else if (arg === '--local-dir' && argv[i + 1]) opts.localDir = path.resolve(argv[++i]);
    else if (arg === '--retries' && argv[i + 1]) opts.retries = Math.max(1, Number(argv[++i]) || 1);
    else if (arg === '--retry-delay-ms' && argv[i + 1]) opts.retryDelayMs = Math.max(0, Number(argv[++i]) || 0);
    else if (arg === '--timeout-ms' && argv[i + 1]) opts.timeoutMs = Math.max(1000, Number(argv[++i]) || 15000);
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/smoke-test-live-artifacts.mjs (--origin <url> | --local-dir <dir>) [--snapshot <path>] [--retries <n>] [--retry-delay-ms <ms>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!opts.origin && !opts.localDir) {
    throw new Error('Provide either --origin https://racetozero.dev or --local-dir dist');
  }
  if (opts.origin) {
    const parsed = new URL(opts.origin);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !isLocal) {
      throw new Error(`Refusing non-HTTPS origin: ${opts.origin}`);
    }
    opts.origin = parsed.origin + '/';
  }
  return opts;
}

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function normalizeChallengeRel(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    const parsed = new URL(cleaned);
    cleaned = parsed.pathname;
  }
  cleaned = cleaned.split('#')[0].split('?')[0].replace(/^\/+/, '');
  const idx = cleaned.indexOf('challenges/');
  if (idx > 0) cleaned = cleaned.slice(idx);
  if (!cleaned.startsWith('challenges/')) return null;
  return cleaned;
}

function validateChallengePath(relPath) {
  if (!relPath || !relPath.startsWith('challenges/')) {
    return `Path does not start with challenges/: ${relPath}`;
  }
  const segs = relPath.split('/');
  for (const s of segs) {
    if (!s || s === '.' || s === '..') {
      return `Invalid path segment in ${relPath}`;
    }
    if (s.startsWith('.')) {
      return `Hidden dotfile/dir forbidden in ${relPath}`;
    }
  }
  const ext = path.extname(relPath).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    return `Forbidden artifact extension "${ext}" in ${relPath} (allowed: .sbean, .json, .md)`;
  }
  return null;
}

function validateArtifactBytes(relPath, buf, expectedSha, contentType = '') {
  if (contentType && /text\/html/i.test(contentType)) {
    return `Unexpected HTML Content-Type (${contentType}) for ${relPath}`;
  }
  let text;
  try {
    text = utf8Decoder.decode(buf);
  } catch {
    return `Invalid UTF-8 bytes in ${relPath}`;
  }
  const head = text.trimStart().slice(0, 32).toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) {
    return `HTML payload returned instead of artifact for ${relPath}`;
  }
  if (text.length === 0) {
    return `Empty artifact payload for ${relPath}`;
  }
  const ext = path.extname(relPath).toLowerCase();
  if (ext === '.json') {
    try {
      JSON.parse(text);
    } catch (err) {
      return `Invalid JSON in ${relPath}: ${err.message}`;
    }
  } else if (ext === '.sbean') {
    if (!text.startsWith('#@sbean ')) {
      return `Missing #@sbean header in ${relPath}`;
    }
  }
  if (expectedSha) {
    const actual = sha256Hex(buf);
    if (actual !== expectedSha.toLowerCase()) {
      return `SHA-256 mismatch for ${relPath}: expected ${expectedSha.toLowerCase()}, got ${actual}`;
    }
  }
  return null;
}

function collectFromSnapshot(snapshot, artifactsMap, raceIds) {
  const familyById = new Map((snapshot.families ?? []).map((f) => [f.id, f]));
  const addPkg = (id, pkg) => {
    if (!pkg || !pkg.has_package) return;
    const ver = pkg.version || 'v1';
    const register = (rawPath, sha, fallbackName) => {
      const candidate = rawPath
        ? normalizeChallengeRel(rawPath)
        : fallbackName
          ? `challenges/${id}/${ver}/${fallbackName}`
          : null;
      if (!candidate) return;
      const existing = artifactsMap.get(candidate) ?? null;
      if (sha && existing && existing !== sha.toLowerCase()) {
        throw new Error(`Conflicting SHA-256 recorded in snapshot.json for ${candidate}: ${existing} vs ${sha}`);
      }
      artifactsMap.set(candidate, sha ? sha.toLowerCase() : existing);
    };
    if (pkg.reference_sbean_path) register(pkg.reference_sbean_path, pkg.reference_sbean_sha256, 'reference.sbean');
    if (pkg.baseline_sbean_path) register(pkg.baseline_sbean_path, pkg.baseline_sbean_sha256, 'baseline.sbean');
    if (pkg.cases_json_path) register(pkg.cases_json_path, pkg.cases_json_sha256, 'cases.json');
    if (pkg.readme_path) register(pkg.readme_path, pkg.readme_sha256, 'README.md');
    for (const ex of pkg.example_sbeans ?? []) {
      const exPath = ex.path || (ex.name ? `challenges/${id}/${ver}/examples/${ex.name}` : null);
      if (exPath) register(exPath, ex.sha256 ?? null, null);
    }
  };

  for (const r of snapshot.open_races ?? []) {
    raceIds.add(r.id);
    addPkg(r.id, r.package_info ?? familyById.get(r.id)?.package_info);
  }
  for (const s of snapshot.solved_archive ?? []) {
    raceIds.add(s.race_id);
    addPkg(s.race_id, s.package_info ?? familyById.get(s.race_id)?.package_info);
  }
}

function collectFromAgentText(text, artifactsMap, originUrl) {
  // Match same-origin or root-relative /challenges/... URLs (ignoring github.com/.../blob/main/challenges/... source links).
  const originNoSlash = originUrl ? originUrl.replace(/\/$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
  const prefix = originNoSlash ? `(?:${originNoSlash}|https?:\\/\\/racetozero\\.dev|(?<=[\\s("']))` : `(?:https?:\\/\\/racetozero\\.dev|(?<=[\\s("']))`;
  const re = new RegExp(
    `${prefix}\\/(challenges\\/[^\\s"')>,]+)(?:\\s*\\(sha256:\\s*([0-9a-f]{64})\\))?`,
    'gi',
  );
  for (const m of text.matchAll(re)) {
    const rel = m[1].replace(/[.,;:]+$/, '');
    if (!/\.(sbean|json|md)$/i.test(rel)) continue;
    const sha = m[2] ? m[2].toLowerCase() : null;
    const existing = artifactsMap.get(rel) ?? null;
    if (sha && existing && existing !== sha) {
      throw new Error(`Conflicting SHA-256 in agent.txt for ${rel}: ${existing} vs ${sha}`);
    }
    artifactsMap.set(rel, sha ?? existing);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, opts) {
  let lastErr = null;
  for (let attempt = 1; attempt <= opts.retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'rtz-artifact-smoke-test/1.0', 'Cache-Control': 'no-cache' },
      });
      clearTimeout(timer);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        return { buf, contentType: res.headers.get('content-type') || '', status: res.status };
      }
      lastErr = new Error(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
    if (attempt < opts.retries && opts.retryDelayMs > 0) {
      await sleep(opts.retryDelayMs);
    }
  }
  throw lastErr ?? new Error(`Failed to fetch ${url}`);
}

function walkLocalChallenges(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) {
      out.push({ path: full, symlink: true });
    } else if (st.isDirectory()) {
      walkLocalChallenges(full, out);
    } else if (st.isFile()) {
      out.push({ path: full, symlink: false });
    }
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const errors = [];
  const artifactsMap = new Map();
  const raceIds = new Set();

  if (existsSync(opts.snapshot)) {
    const snapshot = JSON.parse(readFileSync(opts.snapshot, 'utf8'));
    collectFromSnapshot(snapshot, artifactsMap, raceIds);
  } else {
    throw new Error(`Snapshot file not found: ${opts.snapshot}`);
  }

  let agentBriefsChecked = 0;

  if (opts.localDir) {
    // Check local dist/challenges/ filesystem safety too
    const chalRoot = path.join(opts.localDir, 'challenges');
    for (const item of walkLocalChallenges(chalRoot)) {
      if (item.symlink) {
        errors.push(`Symlink forbidden in local dist/challenges/: ${item.path}`);
        continue;
      }
      const rel = path.relative(opts.localDir, item.path).split(path.sep).join('/');
      const pathErr = validateChallengePath(rel);
      if (pathErr) errors.push(pathErr);
    }
    const rootAgent = path.join(opts.localDir, 'agent.txt');
    if (existsSync(rootAgent)) {
      collectFromAgentText(readFileSync(rootAgent, 'utf8'), artifactsMap, opts.origin);
      agentBriefsChecked += 1;
    }
    const rsiAgent = path.join(opts.localDir, 'rsi-at-home', 'agent.txt');
    if (existsSync(rsiAgent)) {
      collectFromAgentText(readFileSync(rsiAgent, 'utf8'), artifactsMap, opts.origin);
      agentBriefsChecked += 1;
    }
    for (const id of raceIds) {
      const p1 = path.join(opts.localDir, 'races', id, 'agent.txt');
      const p2 = path.join(opts.localDir, 'races', id, 'agent.txt', 'index.html');
      const found = existsSync(p1) && lstatSync(p1).isFile() ? p1 : existsSync(p2) ? p2 : null;
      if (!found) {
        errors.push(`Missing agent.txt for race ${id} under ${opts.localDir}`);
        continue;
      }
      collectFromAgentText(readFileSync(found, 'utf8'), artifactsMap, opts.origin);
      agentBriefsChecked += 1;
    }
  } else {
    const rootAgentUrl = new URL('agent.txt', opts.origin).toString();
    try {
      const { buf } = await fetchWithRetry(rootAgentUrl, opts);
      collectFromAgentText(utf8Decoder.decode(buf), artifactsMap, opts.origin);
      agentBriefsChecked += 1;
    } catch (err) {
      errors.push(`Root agent.txt check failed: ${err.message}`);
    }
    const rsiAgentUrl = new URL('rsi-at-home/agent.txt', opts.origin).toString();
    try {
      const { buf, contentType } = await fetchWithRetry(rsiAgentUrl, opts);
      if (/text\/html/i.test(contentType)) {
        errors.push(`Unexpected HTML Content-Type for ${rsiAgentUrl}`);
      } else {
        utf8Decoder.decode(buf);
        agentBriefsChecked += 1;
      }
    } catch (err) {
      errors.push(`RSI@home agent.txt check failed: ${err.message}`);
    }
    async function runBoundedPool(items, concurrency, fn) {
      let nextIdx = 0;
      const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
        while (true) {
          const idx = nextIdx++;
          if (idx >= items.length) break;
          await fn(items[idx]);
        }
      });
      await Promise.all(workers);
    }

    await runBoundedPool([...raceIds].sort(), 16, async (id) => {
      const briefUrl = new URL(`races/${encodeURIComponent(id)}/agent.txt`, opts.origin).toString();
      try {
        const { buf, contentType } = await fetchWithRetry(briefUrl, opts);
        if (/text\/html/i.test(contentType)) {
          errors.push(`Unexpected HTML Content-Type for ${briefUrl}`);
          return;
        }
        collectFromAgentText(utf8Decoder.decode(buf), artifactsMap, opts.origin);
        agentBriefsChecked += 1;
      } catch (err) {
        errors.push(`Brief check failed for ${briefUrl}: ${err.message}`);
      }
    });
  }

  let checkedCount = 0;
  const sortedArtifacts = [...artifactsMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (opts.localDir) {
    for (const [relPath, expectedSha] of sortedArtifacts) {
      const pathErr = validateChallengePath(relPath);
      if (pathErr) {
        errors.push(pathErr);
        continue;
      }
      checkedCount += 1;
      const full = path.join(opts.localDir, relPath);
      if (!existsSync(full)) {
        errors.push(`Missing artifact in dist/: ${relPath}`);
        continue;
      }
      const st = lstatSync(full);
      if (st.isSymbolicLink() || !st.isFile()) {
        errors.push(`Artifact is not a regular non-symlink file: ${relPath}`);
        continue;
      }
      const err = validateArtifactBytes(relPath, readFileSync(full), expectedSha);
      if (err) errors.push(err);
    }
  } else {
    let nextIdx = 0;
    const concurrency = 16;
    const workers = Array.from({ length: Math.min(concurrency, sortedArtifacts.length) }, async () => {
      while (true) {
        const idx = nextIdx++;
        if (idx >= sortedArtifacts.length) break;
        const [relPath, expectedSha] = sortedArtifacts[idx];
        const pathErr = validateChallengePath(relPath);
        if (pathErr) {
          errors.push(pathErr);
          continue;
        }
        checkedCount += 1;
        const url = new URL(relPath, opts.origin).toString();
        try {
          const { buf, contentType } = await fetchWithRetry(url, opts);
          const err = validateArtifactBytes(relPath, buf, expectedSha, contentType);
          if (err) errors.push(err);
        } catch (err) {
          errors.push(`Artifact fetch failed for ${url}: ${err.message}`);
        }
      }
    });
    await Promise.all(workers);
  }

  const report = {
    ok: errors.length === 0,
    mode: opts.localDir ? 'local' : 'live',
    target: opts.localDir || opts.origin,
    races_checked: raceIds.size,
    agent_briefs_checked: agentBriefsChecked,
    artifacts_checked: checkedCount,
    errors,
  };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, errors: [err instanceof Error ? err.message : String(err)] }, null, 2));
  process.exit(1);
});
