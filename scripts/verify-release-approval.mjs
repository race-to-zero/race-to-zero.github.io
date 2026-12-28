#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Fail-closed release approval and deployable artifact parity verifier.
 * Pure Node 22 stdlib (zero external dependencies).
 *
 * Modes:
 *   --build-manifest <distDir> --out <manifestPath>
 *   --verify-pages-tar <artifactTar> --manifest <manifestPath>
 *   --verify-decision --decision <file> --pr <file> --reviews <file>
 *     --snapshot <file> --manifest <file> --site-sha <sha> --dispatcher <login>
 *     [--pages-tar-sha <sha>] [--now <iso-utc>]
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHA40_RE = /^[0-9a-f]{40}$/;
const SHA64_RE = /^[0-9a-f]{64}$/;
const REPO_SLUG_RE = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const AI_OR_BOT_TOKEN_RE =
  /(?:^|[-_])(bot|ai|agent|llm|claude|chatgpt|gpt|gemini|codex|antigravity)(?:$|[-_])/;
const UTC_ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const DECISION_REQUIRED_KEYS = [
  'schema_version',
  'stage',
  'eng_repo_commit_sha',
  'site_repo_commit_sha',
  'snapshot_sha256',
  'artifact_tar_sha256',
  'dist_manifest_sha256',
  'release_pr_repo',
  'release_pr_number',
  'authorized_human_reviewers',
  'test_evidence_sha256',
  'created_utc',
  'expires_utc',
];
const DECISION_ALLOWED_KEYS = new Set([...DECISION_REQUIRED_KEYS, 'notes']);
const REVIEWER_REQUIRED_KEYS = ['github_login', 'github_user_id', 'org_id'];
const REVIEWER_ALLOWED_KEYS = new Set(REVIEWER_REQUIRED_KEYS);

const MAX_DECISION_BYTES = 2 * 1024 * 1024;
const MAX_API_JSON_BYTES = 16 * 1024 * 1024;
const MAX_TAR_ENTRIES = 20_000;
const MAX_TAR_TOTAL_BYTES = 512 * 1024 * 1024; // 512 MiB

function fail(message) {
  throw new Error(message);
}

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  const fd = openSync(filePath, 'r');
  try {
    const chunk = Buffer.allocUnsafe(65536);
    while (true) {
      const read = readSync(fd, chunk, 0, chunk.length, null);
      if (read === 0) break;
      hash.update(chunk.subarray(0, read));
    }
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

function compareCodeUnits(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function canonicalJson(value) {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('Canonical JSON rejects non-finite number.');
    return JSON.stringify(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort(compareCodeUnits);
    const parts = [];
    for (const key of keys) {
      if (value[key] === undefined) fail(`Canonical JSON rejects undefined value at key "${key}".`);
      parts.push(`${JSON.stringify(key)}:${canonicalJson(value[key])}`);
    }
    return `{${parts.join(',')}}`;
  }
  fail(`Canonical JSON rejects unsupported type: ${typeof value}`);
}

/**
 * Strict RFC 8259 JSON parser rejecting duplicate object keys (including unicode
 * escapes), prototype-pollution keys, trailing data, oversized inputs, and deep nesting.
 */
function parseJsonStrict(rawBytes, label, maxBytes = MAX_DECISION_BYTES, maxDepth = 48) {
  if (rawBytes.length > maxBytes) {
    fail(`${label}: JSON exceeds max size (${rawBytes.length} > ${maxBytes} bytes).`);
  }
  const text = rawBytes.toString('utf8');
  let i = 0;

  function skipWs() {
    while (i < text.length) {
      const ch = text.charCodeAt(i);
      if (ch === 0x20 || ch === 0x0a || ch === 0x0d || ch === 0x09) {
        i += 1;
      } else {
        break;
      }
    }
  }

  function parseString() {
    if (text[i] !== '"') fail(`${label}: expected string at offset ${i}.`);
    const start = i;
    i += 1;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') {
        i += 1;
        if (i >= text.length) fail(`${label}: unterminated escape at offset ${i}.`);
        const esc = text[i];
        if (esc === 'u') {
          const hex = text.slice(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            fail(`${label}: invalid unicode escape at offset ${i}.`);
          }
          i += 5;
        } else {
          if (!'"\\/bfnrt'.includes(esc)) {
            fail(`${label}: invalid escape "\\${esc}" at offset ${i}.`);
          }
          i += 1;
        }
      } else if (ch === '"') {
        i += 1;
        return JSON.parse(text.slice(start, i));
      } else {
        if (text.charCodeAt(i) < 0x20) {
          fail(`${label}: unescaped control character at offset ${i}.`);
        }
        i += 1;
      }
    }
    fail(`${label}: unterminated string starting at offset ${start}.`);
  }

  function parseNumber() {
    const match = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(text.slice(i));
    if (!match) fail(`${label}: invalid number at offset ${i}.`);
    const num = Number(match[0]);
    if (!Number.isFinite(num)) fail(`${label}: non-finite number at offset ${i}.`);
    i += match[0].length;
    return num;
  }

  function parseValue(depth) {
    if (depth > maxDepth) fail(`${label}: JSON nesting depth exceeds ${maxDepth}.`);
    skipWs();
    if (i >= text.length) fail(`${label}: unexpected end of JSON input.`);
    const ch = text[i];
    if (ch === '{') {
      i += 1;
      const obj = Object.create(null);
      const seen = new Set();
      skipWs();
      if (text[i] === '}') {
        i += 1;
        return obj;
      }
      while (true) {
        skipWs();
        const key = parseString();
        if (FORBIDDEN_KEYS.has(key)) fail(`${label}: forbidden JSON key "${key}".`);
        if (seen.has(key)) fail(`${label}: duplicate JSON key "${key}".`);
        seen.add(key);
        skipWs();
        if (text[i] !== ':') fail(`${label}: expected ":" after key "${key}" at offset ${i}.`);
        i += 1;
        obj[key] = parseValue(depth + 1);
        skipWs();
        if (text[i] === '}') {
          i += 1;
          return obj;
        }
        if (text[i] !== ',') fail(`${label}: expected "," or "}" at offset ${i}.`);
        i += 1;
      }
    }
    if (ch === '[') {
      i += 1;
      const arr = [];
      skipWs();
      if (text[i] === ']') {
        i += 1;
        return arr;
      }
      while (true) {
        arr.push(parseValue(depth + 1));
        skipWs();
        if (text[i] === ']') {
          i += 1;
          return arr;
        }
        if (text[i] !== ',') fail(`${label}: expected "," or "]" at offset ${i}.`);
        i += 1;
      }
    }
    if (ch === '"') return parseString();
    if (ch === 't' && text.startsWith('true', i)) {
      i += 4;
      return true;
    }
    if (ch === 'f' && text.startsWith('false', i)) {
      i += 5;
      return false;
    }
    if (ch === 'n' && text.startsWith('null', i)) {
      i += 4;
      return null;
    }
    if (ch === '-' || (ch >= '0' && ch <= '9')) return parseNumber();
    fail(`${label}: unexpected token "${ch}" at offset ${i}.`);
  }

  const result = parseValue(0);
  skipWs();
  if (i !== text.length) fail(`${label}: unexpected trailing data at offset ${i}.`);
  return result;
}

function assertRegularFile(filePath, label) {
  if (!existsSync(filePath)) fail(`${label} does not exist: ${filePath}`);
  const st = lstatSync(filePath);
  if (st.isSymbolicLink()) fail(`${label} must not be a symlink: ${filePath}`);
  if (!st.isFile()) fail(`${label} must be a regular file: ${filePath}`);
  return st;
}

function assertRegularDirectory(dirPath, label) {
  if (!existsSync(dirPath)) fail(`${label} does not exist: ${dirPath}`);
  const st = lstatSync(dirPath);
  if (st.isSymbolicLink()) fail(`${label} must not be a symlink: ${dirPath}`);
  if (!st.isDirectory()) fail(`${label} must be a directory: ${dirPath}`);
}

function normalizeRelativePosixPath(rawPath, label) {
  if (typeof rawPath !== 'string' || rawPath.length === 0) {
    fail(`${label}: empty path.`);
  }
  if (rawPath.includes('\0')) fail(`${label}: NUL byte in path.`);
  if (rawPath.includes('\\')) fail(`${label}: backslash forbidden in path "${rawPath}".`);
  if (rawPath.startsWith('/')) fail(`${label}: absolute path forbidden "${rawPath}".`);
  let p = rawPath;
  while (p.startsWith('./')) p = p.slice(2);
  if (p === '' || p === '.') return '.';
  const trimmed = p.endsWith('/') ? p.slice(0, -1) : p;
  const parts = trimmed.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') {
      fail(`${label}: unsafe path segment "${part}" in "${rawPath}".`);
    }
  }
  return trimmed;
}

function walkRegularFiles(rootDir, relPrefix = '', out = []) {
  const entries = readdirSync(rootDir, { withFileTypes: true }).sort((a, b) =>
    compareCodeUnits(a.name, b.name),
  );
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const st = lstatSync(fullPath);
    if (st.isSymbolicLink()) {
      fail(`Symlink forbidden inside release directory: ${relPath}`);
    }
    if (st.isDirectory()) {
      walkRegularFiles(fullPath, relPath, out);
    } else if (st.isFile()) {
      out.push({
        path: normalizeRelativePosixPath(relPath, 'dist file'),
        sha256: sha256File(fullPath),
        bytes: st.size,
      });
    } else {
      fail(`Unsupported special file inside release directory: ${relPath}`);
    }
  }
  return out;
}

function parseManifestObject(obj, label) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    fail(`${label}: manifest must be a JSON object.`);
  }
  if (obj.schema_version !== 'rtz-dist-manifest-v1') {
    fail(`${label}: invalid schema_version "${obj.schema_version}".`);
  }
  if (!Array.isArray(obj.files)) {
    fail(`${label}: files must be an array.`);
  }
  const map = new Map();
  for (let idx = 0; idx < obj.files.length; idx += 1) {
    const entry = obj.files[idx];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      fail(`${label}: files[${idx}] must be an object.`);
    }
    const norm = normalizeRelativePosixPath(entry.path, `${label}: files[${idx}].path`);
    if (norm === '.') fail(`${label}: files[${idx}].path must name a file, not ".".`);
    if (map.has(norm)) fail(`${label}: duplicate manifest path "${norm}".`);
    if (typeof entry.sha256 !== 'string' || !SHA64_RE.test(entry.sha256)) {
      fail(`${label}: invalid sha256 for "${norm}".`);
    }
    if (!Number.isSafeInteger(entry.bytes) || entry.bytes < 0) {
      fail(`${label}: invalid byte count for "${norm}".`);
    }
    map.set(norm, { path: norm, sha256: entry.sha256, bytes: entry.bytes });
  }
  return map;
}

function parseUtcIso(raw, label) {
  if (typeof raw !== 'string' || !UTC_ISO_RE.test(raw)) {
    fail(`${label}: must be strict UTC ISO-8601 timestamp ending in Z (got ${JSON.stringify(raw)}).`);
  }
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) fail(`${label}: unparseable UTC timestamp "${raw}".`);
  const roundTrip = new Date(ms).toISOString();
  if (roundTrip.slice(0, 19) !== raw.slice(0, 19)) {
    fail(`${label}: invalid calendar date "${raw}".`);
  }
  return ms;
}

function isLikelyAiOrBotLogin(login) {
  const lower = login.toLowerCase();
  if (
    lower.includes('[bot]') ||
    lower.includes('copilot') ||
    lower.includes('dependabot') ||
    lower.includes('renovate') ||
    lower.includes('github-actions')
  ) {
    return true;
  }
  return AI_OR_BOT_TOKEN_RE.test(lower);
}

function isValidHumanLogin(login) {
  return typeof login === 'string' && HANDLE_RE.test(login) && !isLikelyAiOrBotLogin(login);
}

/**
 * @param {string} distDir
 * @param {string} outPath
 */
export function buildManifest(distDir, outPath) {
  assertRegularDirectory(distDir, 'distDir');
  const files = walkRegularFiles(distDir).sort((a, b) => compareCodeUnits(a.path, b.path));
  const manifestObj = {
    schema_version: 'rtz-dist-manifest-v1',
    files,
  };
  const jsonBytes = Buffer.from(canonicalJson(manifestObj), 'utf8');
  const distManifestSha256 = sha256Hex(jsonBytes);
  mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  writeFileSync(outPath, jsonBytes);
  return {
    ok: true,
    manifest_path: outPath,
    dist_manifest_sha256: distManifestSha256,
    file_count: files.length,
  };
}

/**
 * @param {string} artifactTar
 * @param {string} manifestPath
 */
export function verifyPagesTar(artifactTar, manifestPath) {
  assertRegularFile(artifactTar, 'artifactTar');
  assertRegularFile(manifestPath, 'manifestPath');

  const manifestRaw = readFileSync(manifestPath);
  const manifestObj = parseJsonStrict(manifestRaw, 'manifest', MAX_API_JSON_BYTES, 16);
  const expectedMap = parseManifestObject(manifestObj, 'manifest');
  const pagesTarSha256 = sha256File(artifactTar);

  // Inspect entry types and paths BEFORE extraction using GNU tar safe listing.
  // --quoting-style=c-maybe escapes embedded newlines/control chars so entries stay 1-per-line.
  const listingBuf = execFileSync('tar', ['--quoting-style=c-maybe', '-tvf', artifactTar], {
    maxBuffer: 32 * 1024 * 1024,
  });
  const listingLines = listingBuf
    .toString('utf8')
    .split('\n')
    .filter((line) => line.length > 0);
  if (listingLines.length > MAX_TAR_ENTRIES) {
    fail(`artifactTar contains too many entries (${listingLines.length} > ${MAX_TAR_ENTRIES}).`);
  }

  const namesBuf = execFileSync('tar', ['--quoting-style=c-maybe', '-tf', artifactTar], {
    maxBuffer: 32 * 1024 * 1024,
  });
  const rawNames = namesBuf
    .toString('utf8')
    .split('\n')
    .filter((line) => line.length > 0);
  if (rawNames.length !== listingLines.length) {
    fail('artifactTar entry count mismatch between -tvf and -tf.');
  }

  const seenFiles = new Set();
  let totalBytes = 0;

  for (let idx = 0; idx < listingLines.length; idx += 1) {
    const line = listingLines[idx];
    const rawName = rawNames[idx];
    if (rawName.startsWith('"') || rawName.endsWith('"')) {
      fail(`artifactTar forbids control characters or quoted entry name: ${rawName}`);
    }
    const typeChar = line[0];
    if (typeChar !== '-' && typeChar !== 'd') {
      fail(`artifactTar forbids non-regular entry type "${typeChar}" for "${rawName}".`);
    }
    const norm = normalizeRelativePosixPath(rawName, 'artifactTar entry');
    if (typeChar === '-') {
      if (norm === '.') fail('artifactTar contains invalid regular file named ".".');
      if (seenFiles.has(norm)) fail(`artifactTar contains duplicate file entry "${norm}".`);
      seenFiles.add(norm);
      const sizeMatch = /^\S+\s+\S+\s+(\d+)\s+/.exec(line);
      if (!sizeMatch) fail(`artifactTar unable to parse byte size from listing line: ${line}`);
      totalBytes += Number(sizeMatch[1]);
      if (totalBytes > MAX_TAR_TOTAL_BYTES) {
        fail(`artifactTar uncompressed size exceeds ${MAX_TAR_TOTAL_BYTES} bytes.`);
      }
    }
  }

  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-pages-verify-'));
  try {
    execFileSync(
      'tar',
      ['-xf', artifactTar, '-C', tmpDir, '--no-same-owner', '--no-same-permissions'],
      { maxBuffer: 4 * 1024 * 1024 },
    );

    const extracted = walkRegularFiles(tmpDir).sort((a, b) => compareCodeUnits(a.path, b.path));
    if (extracted.length !== seenFiles.size) {
      fail(`artifactTar extracted file count (${extracted.length}) mismatches listed count (${seenFiles.size}).`);
    }
    const actualMap = new Map(extracted.map((f) => [f.path, f]));

    for (const [expectedPath, expectedMeta] of expectedMap.entries()) {
      const actual = actualMap.get(expectedPath);
      if (!actual) fail(`artifactTar missing expected file "${expectedPath}".`);
      if (actual.bytes !== expectedMeta.bytes || actual.sha256 !== expectedMeta.sha256) {
        fail(
          `artifactTar hash/size mismatch for "${expectedPath}" ` +
            `(expected ${expectedMeta.sha256}/${expectedMeta.bytes}B, got ${actual.sha256}/${actual.bytes}B).`,
        );
      }
    }

    for (const actualPath of actualMap.keys()) {
      if (!expectedMap.has(actualPath)) {
        fail(`artifactTar contains unexpected extra file "${actualPath}".`);
      }
    }

    return {
      ok: true,
      pages_tar_sha256: pagesTarSha256,
      file_count: expectedMap.size,
    };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * @param {{
 *   decisionPath: string,
 *   prPath: string,
 *   reviewsPath: string,
 *   snapshotPath: string,
 *   manifestPath: string,
 *   siteSha: string,
 *   dispatcher: string,
 *   pagesTarSha?: string | null,
 *   nowIso?: string | null,
 * }} opts
 */
export function verifyDecision({
  decisionPath,
  prPath,
  reviewsPath,
  snapshotPath,
  manifestPath,
  siteSha,
  dispatcher,
  pagesTarSha = null,
  nowIso = null,
}) {
  if (typeof siteSha !== 'string' || !SHA40_RE.test(siteSha)) {
    fail(`Invalid --site-sha (expected 40-char lowercase hex): ${JSON.stringify(siteSha)}`);
  }
  if (typeof dispatcher !== 'string' || !HANDLE_RE.test(dispatcher)) {
    fail(`Invalid --dispatcher GitHub handle: ${JSON.stringify(dispatcher)}`);
  }
  if (pagesTarSha !== null && (typeof pagesTarSha !== 'string' || !SHA64_RE.test(pagesTarSha))) {
    fail(`Invalid --pages-tar-sha (expected 64-char lowercase hex): ${JSON.stringify(pagesTarSha)}`);
  }
  const nowMs = nowIso === null ? Date.now() : parseUtcIso(nowIso, '--now');

  assertRegularFile(decisionPath, 'decision');
  assertRegularFile(prPath, 'pr');
  assertRegularFile(reviewsPath, 'reviews');
  assertRegularFile(snapshotPath, 'snapshot');
  assertRegularFile(manifestPath, 'manifest');

  const decision = parseJsonStrict(readFileSync(decisionPath), 'decision', MAX_DECISION_BYTES, 32);
  const pr = parseJsonStrict(readFileSync(prPath), 'pr', MAX_API_JSON_BYTES, 64);
  const reviews = parseJsonStrict(readFileSync(reviewsPath), 'reviews', MAX_API_JSON_BYTES, 64);
  const snapshotBytes = readFileSync(snapshotPath);
  const snapshot = parseJsonStrict(snapshotBytes, 'snapshot', MAX_API_JSON_BYTES, 48);
  const manifestBytes = readFileSync(manifestPath);
  const manifestObj = parseJsonStrict(manifestBytes, 'manifest', MAX_API_JSON_BYTES, 16);
  parseManifestObject(manifestObj, 'manifest');

  // 1. Validate rtz-release-decision-v1 structure (strict schema parity, additionalProperties: false).
  if (!decision || typeof decision !== 'object' || Array.isArray(decision)) {
    fail('decision must be a JSON object.');
  }
  for (const key of Object.keys(decision)) {
    if (!DECISION_ALLOWED_KEYS.has(key)) {
      fail(`decision contains unexpected field "${key}" (additionalProperties: false).`);
    }
  }
  for (const reqKey of DECISION_REQUIRED_KEYS) {
    if (!(reqKey in decision)) {
      fail(`decision missing required field "${reqKey}".`);
    }
  }
  if (decision.notes !== undefined && (typeof decision.notes !== 'string' || decision.notes.length > 500)) {
    fail('decision.notes must be a string of at most 500 characters.');
  }
  if (decision.schema_version !== 'rtz-release-decision-v1') {
    fail(`decision.schema_version must be "rtz-release-decision-v1" (got ${JSON.stringify(decision.schema_version)}).`);
  }
  if (decision.stage !== 'stage_0_static_website') {
    fail(`decision.stage must be "stage_0_static_website" (got ${JSON.stringify(decision.stage)}).`);
  }
  if (typeof decision.site_repo_commit_sha !== 'string' || !SHA40_RE.test(decision.site_repo_commit_sha)) {
    fail('decision.site_repo_commit_sha must be a 40-char lowercase hex SHA.');
  }
  if (decision.site_repo_commit_sha !== siteSha) {
    fail(`decision.site_repo_commit_sha (${decision.site_repo_commit_sha}) does not match --site-sha (${siteSha}).`);
  }
  if (typeof decision.eng_repo_commit_sha !== 'string' || !SHA40_RE.test(decision.eng_repo_commit_sha)) {
    fail('decision.eng_repo_commit_sha must be a 40-char lowercase hex SHA.');
  }
  if (
    typeof decision.release_pr_repo !== 'string' ||
    decision.release_pr_repo.length < 3 ||
    decision.release_pr_repo.length > 160 ||
    !REPO_SLUG_RE.test(decision.release_pr_repo)
  ) {
    fail('decision.release_pr_repo must match owner/repo (3-160 chars).');
  }
  if (!Number.isSafeInteger(decision.release_pr_number) || decision.release_pr_number < 1) {
    fail('decision.release_pr_number must be a positive integer.');
  }
  if (typeof decision.test_evidence_sha256 !== 'string' || !SHA64_RE.test(decision.test_evidence_sha256)) {
    fail('decision.test_evidence_sha256 must be a 64-char lowercase hex SHA-256.');
  }

  // Time window check (fail closed on expired or future-dated decisions).
  if (decision.created_utc.length < 20 || decision.created_utc.length > 32) {
    fail('decision.created_utc length must be 20..32 characters.');
  }
  if (decision.expires_utc.length < 20 || decision.expires_utc.length > 32) {
    fail('decision.expires_utc length must be 20..32 characters.');
  }
  const createdMs = parseUtcIso(decision.created_utc, 'decision.created_utc');
  const expiresMs = parseUtcIso(decision.expires_utc, 'decision.expires_utc');
  if (createdMs > expiresMs) {
    fail('decision.created_utc must be <= decision.expires_utc.');
  }
  if (nowMs < createdMs) {
    fail(`decision is not yet valid (now < created_utc ${decision.created_utc}).`);
  }
  if (nowMs > expiresMs) {
    fail(`decision expired at ${decision.expires_utc}.`);
  }

  // 2. Validate snapshot.json state and SHA-256 binding.
  const snapshotSha256 = sha256Hex(snapshotBytes);
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    fail('snapshot must be a JSON object.');
  }
  if (snapshot.schema_version !== 'rtz-snapshot-v1') {
    fail(`snapshot.schema_version must be "rtz-snapshot-v1" (got ${JSON.stringify(snapshot.schema_version)}).`);
  }
  if (snapshot.fixture_mode !== 'production') {
    fail(`snapshot.fixture_mode must be "production" (got ${JSON.stringify(snapshot.fixture_mode)}).`);
  }
  if (!Array.isArray(snapshot.open_races) || snapshot.open_races.length !== 0) {
    fail('snapshot.open_races must be empty under stage_0_static_website.');
  }
  if (typeof decision.snapshot_sha256 !== 'string' || !SHA64_RE.test(decision.snapshot_sha256)) {
    fail('decision.snapshot_sha256 must be a 64-char lowercase hex SHA-256.');
  }
  if (snapshotSha256 !== decision.snapshot_sha256) {
    fail(`snapshot SHA-256 mismatch (actual ${snapshotSha256} != decision ${decision.snapshot_sha256}).`);
  }

  // 3. Validate dist-manifest.json SHA-256 binding.
  const distManifestSha256 = sha256Hex(manifestBytes);
  if (
    typeof decision.dist_manifest_sha256 !== 'string' ||
    !SHA64_RE.test(decision.dist_manifest_sha256)
  ) {
    fail('decision.dist_manifest_sha256 must be a 64-char lowercase hex SHA-256.');
  }
  if (distManifestSha256 !== decision.dist_manifest_sha256) {
    fail(
      `dist-manifest SHA-256 mismatch (actual ${distManifestSha256} != decision ${decision.dist_manifest_sha256}).`,
    );
  }

  // 4. Validate artifact.tar SHA-256 (always required by schema; checked against live tar when passed).
  if (
    typeof decision.artifact_tar_sha256 !== 'string' ||
    !SHA64_RE.test(decision.artifact_tar_sha256)
  ) {
    fail('decision.artifact_tar_sha256 must be a 64-char lowercase hex SHA-256.');
  }
  if (pagesTarSha !== null && pagesTarSha !== decision.artifact_tar_sha256) {
    fail(
      `artifact.tar SHA-256 mismatch (actual ${pagesTarSha} != decision ${decision.artifact_tar_sha256}).`,
    );
  }

  // 5. Validate GitHub PR binding.
  if (!pr || typeof pr !== 'object' || Array.isArray(pr)) fail('pr must be a JSON object.');
  if (pr.number !== decision.release_pr_number) {
    fail(`pr.number (${pr.number}) does not match decision.release_pr_number (${decision.release_pr_number}).`);
  }
  const prBaseRepoFullName = pr.base?.repo?.full_name;
  if (prBaseRepoFullName !== undefined) {
    if (
      typeof prBaseRepoFullName !== 'string' ||
      prBaseRepoFullName.toLowerCase() !== decision.release_pr_repo.toLowerCase()
    ) {
      fail(
        `pr.base.repo.full_name (${prBaseRepoFullName}) does not match decision.release_pr_repo (${decision.release_pr_repo}).`,
      );
    }
  }
  const prHeadSha = pr.head?.sha;
  if (typeof prHeadSha !== 'string' || prHeadSha !== siteSha) {
    fail(`pr.head.sha (${prHeadSha}) does not match --site-sha (${siteSha}).`);
  }
  const prAuthorId = pr.user?.id;
  if (!Number.isSafeInteger(prAuthorId) || prAuthorId < 1) {
    fail('pr.user.id must be a positive integer.');
  }

  // 6. Validate authorized human reviewers allowlist ({ github_login, github_user_id, org_id }).
  if (
    !Array.isArray(decision.authorized_human_reviewers) ||
    decision.authorized_human_reviewers.length === 0
  ) {
    fail('decision.authorized_human_reviewers must be a non-empty array.');
  }
  const authorized = new Set();
  const seenReviewerTuples = new Set();
  for (let idx = 0; idx < decision.authorized_human_reviewers.length; idx += 1) {
    const rev = decision.authorized_human_reviewers[idx];
    if (!rev || typeof rev !== 'object' || Array.isArray(rev)) {
      fail(`decision.authorized_human_reviewers[${idx}] must be an object.`);
    }
    for (const key of Object.keys(rev)) {
      if (!REVIEWER_ALLOWED_KEYS.has(key)) {
        fail(
          `decision.authorized_human_reviewers[${idx}] contains unexpected field "${key}" (additionalProperties: false).`,
        );
      }
    }
    for (const reqKey of REVIEWER_REQUIRED_KEYS) {
      if (!(reqKey in rev)) {
        fail(`decision.authorized_human_reviewers[${idx}] missing required field "${reqKey}".`);
      }
    }
    if (!isValidHumanLogin(rev.github_login)) {
      fail(
        `decision.authorized_human_reviewers[${idx}].github_login must be a valid non-bot human GitHub handle.`,
      );
    }
    if (!Number.isSafeInteger(rev.github_user_id) || rev.github_user_id < 1) {
      fail(`decision.authorized_human_reviewers[${idx}].github_user_id must be a positive integer.`);
    }
    if (typeof rev.org_id !== 'string' || rev.org_id.length < 1 || rev.org_id.length > 128) {
      fail(`decision.authorized_human_reviewers[${idx}].org_id must be a non-empty string (<=128 chars).`);
    }
    const tupleKey = `${rev.github_login.toLowerCase()}:${rev.github_user_id}:${rev.org_id}`;
    if (seenReviewerTuples.has(tupleKey)) {
      fail(`decision.authorized_human_reviewers contains duplicate entry at index ${idx}.`);
    }
    seenReviewerTuples.add(tupleKey);
    authorized.add(`${rev.github_login.toLowerCase()}:${rev.github_user_id}`);
  }

  // 7. Evaluate authenticated GitHub PR reviews (latest substantive state per user on siteSha).
  if (!Array.isArray(reviews)) fail('reviews must be a JSON array.');
  const latestByUserOnCommit = new Map();
  const rejectionReasons = [];

  for (let idx = 0; idx < reviews.length; idx += 1) {
    const r = reviews[idx];
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const state = typeof r.state === 'string' ? r.state.toUpperCase() : '';
    if (state === 'COMMENTED' || state === 'PENDING') continue;

    if (r.commit_id !== siteSha) {
      if (state === 'APPROVED') {
        rejectionReasons.push(`review[${idx}]: stale commit_id ${r.commit_id}`);
      }
      continue;
    }

    const user = r.user;
    if (!user || typeof user !== 'object' || !Number.isSafeInteger(user.id) || user.id < 1) {
      if (state === 'APPROVED') rejectionReasons.push(`review[${idx}]: missing valid user object`);
      continue;
    }

    const submittedMs =
      typeof r.submitted_at === 'string' && UTC_ISO_RE.test(r.submitted_at)
        ? Date.parse(r.submitted_at)
        : idx;

    const prev = latestByUserOnCommit.get(user.id);
    if (!prev || submittedMs >= prev.submittedMs) {
      latestByUserOnCommit.set(user.id, { review: r, state, submittedMs, idx });
    }
  }

  const qualifying = [];
  const dispatcherLower = dispatcher.toLowerCase();
  for (const entry of latestByUserOnCommit.values()) {
    const { review, state, idx } = entry;
    if (state !== 'APPROVED') continue;
    const user = review.user;
    if (user.type !== 'User') {
      rejectionReasons.push(`review[${idx}]: user.type must be "User" (got ${JSON.stringify(user.type)})`);
      continue;
    }
    if (!isValidHumanLogin(user.login)) {
      rejectionReasons.push(`review[${idx}]: rejected bot/AI/invalid login "${user.login}"`);
      continue;
    }
    if (user.id === prAuthorId) {
      rejectionReasons.push(`review[${idx}]: author self-approval forbidden (user.id=${user.id})`);
      continue;
    }
    if (user.login.toLowerCase() === dispatcherLower) {
      rejectionReasons.push(`review[${idx}]: dispatcher self-approval forbidden (${user.login})`);
      continue;
    }
    const key = `${user.login.toLowerCase()}:${user.id}`;
    if (!authorized.has(key)) {
      rejectionReasons.push(`review[${idx}]: reviewer (${user.login}, id=${user.id}) not in authorized_human_reviewers`);
      continue;
    }
    qualifying.push({ login: user.login, id: user.id, commit_id: review.commit_id });
  }

  if (qualifying.length < 1) {
    const suffix = rejectionReasons.length > 0 ? ` Rejections: ${rejectionReasons.join('; ')}` : '';
    fail(
      `No qualifying independent human APPROVED GitHub PR review found for commit ${siteSha}.${suffix}`,
    );
  }

  return {
    ok: true,
    stage: decision.stage,
    release_pr_number: decision.release_pr_number,
    site_repo_commit_sha: decision.site_repo_commit_sha,
    eng_repo_commit_sha: decision.eng_repo_commit_sha,
    snapshot_sha256: snapshotSha256,
    dist_manifest_sha256: distManifestSha256,
    pages_tar_sha256: pagesTarSha,
    qualifying_human_approvers: qualifying,
  };
}

function parseFlags(argv) {
  const flags = new Map();
  const booleans = new Set(['verify-decision']);
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (!tok.startsWith('--')) fail(`Unexpected positional argument: ${tok}`);
    const name = tok.slice(2);
    if (booleans.has(name)) {
      flags.set(name, true);
    } else {
      const val = argv[i + 1];
      if (val === undefined || val.startsWith('--')) {
        fail(`Missing value for flag --${name}`);
      }
      flags.set(name, val);
      i += 1;
    }
  }
  return flags;
}

function requireFlag(flags, name) {
  const val = flags.get(name);
  if (typeof val !== 'string' || val.length === 0) {
    fail(`Missing required flag --${name}`);
  }
  return val;
}

function main(argv) {
  const flags = parseFlags(argv);
  const modeCount =
    (flags.has('build-manifest') ? 1 : 0) +
    (flags.has('verify-pages-tar') ? 1 : 0) +
    (flags.has('verify-decision') ? 1 : 0);
  if (modeCount !== 1) {
    fail('Specify exactly one mode: --build-manifest, --verify-pages-tar, or --verify-decision.');
  }

  let result;
  if (flags.has('build-manifest')) {
    result = buildManifest(requireFlag(flags, 'build-manifest'), requireFlag(flags, 'out'));
  } else if (flags.has('verify-pages-tar')) {
    result = verifyPagesTar(requireFlag(flags, 'verify-pages-tar'), requireFlag(flags, 'manifest'));
  } else {
    result = verifyDecision({
      decisionPath: requireFlag(flags, 'decision'),
      prPath: requireFlag(flags, 'pr'),
      reviewsPath: requireFlag(flags, 'reviews'),
      snapshotPath: requireFlag(flags, 'snapshot'),
      manifestPath: requireFlag(flags, 'manifest'),
      siteSha: requireFlag(flags, 'site-sha'),
      dispatcher: requireFlag(flags, 'dispatcher'),
      pagesTarSha: flags.has('pages-tar-sha') ? requireFlag(flags, 'pages-tar-sha') : null,
      nowIso: flags.has('now') ? requireFlag(flags, 'now') : null,
    });
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
