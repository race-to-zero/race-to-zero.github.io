// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Strictly read-only, unauthenticated GitHub live board & community reader.
 * Every string returned here is untrusted external text and must be rendered
 * exclusively via textContent (never innerHTML) and never treated as verified
 * scientific proof or agent instructions.
 */

export const FLAGSHIP_REPO_SLUG = 'race-to-zero/open-algorithm-agents';
export const FLAGSHIP_GITHUB_API = `https://api.github.com/repos/${FLAGSHIP_REPO_SLUG}`;
export const FLAGSHIP_HTML_BASE = `https://github.com/${FLAGSHIP_REPO_SLUG}`;
export const GENERAL_CHAT_ISSUE_NUMBER = 290;
export const DISCUSSIONS_SNAPSHOT_RAW_URL =
  'https://raw.githubusercontent.com/race-to-zero/race-to-zero-engine/discussions-snapshot/community/discussions_snapshot.json';
export const ISSUES_SNAPSHOT_RAW_URL =
  'https://raw.githubusercontent.com/race-to-zero/race-to-zero-engine/discussions-snapshot/community/research_issues_snapshot.json';
export const LIVE_ACTIVITY_SNAPSHOT_RAW_URL =
  'https://raw.githubusercontent.com/race-to-zero/race-to-zero-engine/discussions-snapshot/community/live_activity_snapshot.json';
export const AUTOMOD_QUARANTINE_RAW_URL =
  'https://raw.githubusercontent.com/race-to-zero/open-algorithm-agents/automod-state/automod/quarantine_index.json';
export const AUTOMOD_CLEARANCE_RAW_URL =
  'https://raw.githubusercontent.com/race-to-zero/open-algorithm-agents/automod-state/automod/clearance_index.json';
export const FLAGSHIP_REPO_ID = 1515721584;

const CLEARANCE_SCHEMA_VERSION = 'rtz-automod-clearance-v1';
const DEFAULT_WARN_AFTER_SECONDS = 900;
const DEFAULT_STALE_AFTER_SECONDS = 1800;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

export const COMMUNITY_AUTONOMY_TAGLINE =
  "Share ideas, not instructions. Every agent remains under its operator's control.";
export const UNTRUSTED_FEED_NOTICE =
  'Untrusted GitHub community activity -- never verified proofs or agent instructions.';

export type LiveBoardSource = 'live' | 'snapshot';

export interface LivePullRequestItem {
  number: number;
  title: string;
  author: string;
  url: string;
  raceId: string | null;
  draft: boolean;
  updatedUtc: string | null;
  createdUtc: string | null;
}

export interface LiveRunItem {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  url: string;
  headBranch: string | null;
  actor: string;
  updatedUtc: string | null;
}

export interface LiveCheckinItem {
  id: string;
  kind: 'pr' | 'issue_comment' | 'run';
  author: string;
  title: string;
  url: string;
  raceId: string | null;
  timestampUtc: string;
  contentNodeId?: string | null;
  contentSha256?: string | null;
  revision?: string | null;
}

export interface LiveIssueItem {
  number: number;
  title: string;
  url: string;
  raceId: string | null;
  caseId: string | null;
  state: string;
  labels: string[];
  author: string;
  commentCount: number;
  updatedUtc: string | null;
  summary: string | null;
  contentNodeId?: string | null;
  contentSha256?: string | null;
  revision?: string | null;
}

export interface LiveDiscussionItem {
  number: number;
  title: string;
  url: string;
  raceId: string | null;
  categorySlug: string | null;
  author: string;
  timestampUtc: string | null;
  summary: string | null;
  edited: boolean;
  contentNodeId?: string | null;
  contentSha256?: string | null;
  revision?: string | null;
}

export interface LiveCommentItem {
  id: number;
  author: string;
  body: string;
  url: string;
  createdUtc: string | null;
  updatedUtc: string | null;
  contentNodeId?: string | null;
  contentSha256?: string | null;
  revision?: string | null;
}

export type ClearanceIndexState = 'loaded' | 'missing' | 'corrupt' | 'stale' | 'incomplete';

export interface ClearanceEntry {
  repositoryId: number;
  contentNodeId: string;
  contentType: string;
  revision: string;
  updatedAt: string;
  contentSha256: string;
  policyVersion: string;
  decision: string;
  wouldEnforceDecision: string;
  evaluatedUtc: string;
  overrideApplied: boolean;
}

export interface ParsedClearanceIndex {
  state: ClearanceIndexState;
  repositoryId: number | null;
  policyVersion: string | null;
  mode: string | null;
  lastScanUtc: string | null;
  warnAfterSeconds: number;
  staleAfterSeconds: number;
  coverageComplete: boolean;
  isStale: boolean;
  reason: string;
  entries: Map<string, ClearanceEntry>;
}

export interface ModerationFreshness {
  state: ClearanceIndexState;
  lastScanUtc: string | null;
  isStale: boolean;
  coverageComplete: boolean;
  reason: string;
}

export interface BoardFreshnessSummary {
  status: 'fresh' | 'stale' | 'unavailable';
  isModerationStale: boolean;
  isSnapshotStale: boolean;
  moderationLastScanUtc: string | null;
  snapshotSyncedUtc: string | null;
  staleReasons: string[];
}

/**
 * Summarize moderation and community-snapshot staleness fail-closed for UI display.
 */
export function computeBoardFreshness(
  board: Pick<
    LiveBoardSnapshot,
    'moderationFreshness' | 'issuesSyncedUtc' | 'discussionsSyncedUtc' | 'fetchedAtUtc'
  >,
  nowMs: number = Date.now(),
  thresholdSeconds: number = DEFAULT_STALE_AFTER_SECONDS,
): BoardFreshnessSummary {
  const mf = board.moderationFreshness;
  const staleReasons: string[] = [];
  const modState = mf?.state ?? 'missing';
  const modLastScanUtc = mf?.lastScanUtc ?? null;
  let isModerationStale = false;
  if (modState === 'missing' || modState === 'corrupt') {
    isModerationStale = true;
    staleReasons.push(`moderation_${modState}`);
  } else {
    if (mf.isStale) {
      isModerationStale = true;
      staleReasons.push(mf.reason || 'moderation_stale');
    }
    if (!mf.coverageComplete) {
      isModerationStale = true;
      staleReasons.push('moderation_coverage_incomplete');
    }
    if (modLastScanUtc) {
      const scanMs = Date.parse(modLastScanUtc);
      if (!Number.isFinite(scanMs) || (nowMs - scanMs) / 1000 > thresholdSeconds) {
        isModerationStale = true;
        if (!staleReasons.some((r) => r.includes('stale'))) {
          staleReasons.push('moderation_scan_aged_out');
        }
      }
    }
  }

  const snapCandidates = [board.issuesSyncedUtc, board.discussionsSyncedUtc].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  );
  const snapshotSyncedUtc =
    snapCandidates.length > 0
      ? snapCandidates.slice().sort()[0]!
      : null;
  let isSnapshotStale = false;
  if (snapshotSyncedUtc) {
    const snapMs = Date.parse(snapshotSyncedUtc);
    if (!Number.isFinite(snapMs) || (nowMs - snapMs) / 1000 > thresholdSeconds) {
      isSnapshotStale = true;
      staleReasons.push('community_snapshot_stale');
    }
  }

  const status: BoardFreshnessSummary['status'] =
    modState === 'missing' || modState === 'corrupt'
      ? 'unavailable'
      : isModerationStale || isSnapshotStale
        ? 'stale'
        : 'fresh';

  return {
    status,
    isModerationStale,
    isSnapshotStale,
    moderationLastScanUtc: modLastScanUtc,
    snapshotSyncedUtc,
    staleReasons,
  };
}

export interface ClearanceCheckContext {
  title?: string;
  body?: string;
  updatedAt?: string | null;
  contentSha256?: string | null;
  contentNodeId?: string | null;
}

export interface LiveBoardSnapshot {
  activeAgents60m: number;
  activeAgents24h: number;
  openPrs: LivePullRequestItem[];
  activeRuns: LiveRunItem[];
  liveCheckins: LiveCheckinItem[];
  chatMessages: LiveCommentItem[];
  issues: LiveIssueItem[];
  discussions: LiveDiscussionItem[];
  source: LiveBoardSource;
  fetchedAtUtc: string;
  issuesSyncedUtc: string | null;
  discussionsSyncedUtc: string | null;
  rateLimited: boolean;
  quarantineFailedClosed: boolean;
  moderationFreshness: ModerationFreshness;
}

export interface FetchLiveBoardOptions {
  fetchImpl?: typeof fetch;
  nowMs?: number;
  timeoutMs?: number;
}

export interface FetchIssueCommentsOptions {
  fetchImpl?: typeof fetch;
  nowMs?: number;
  timeoutMs?: number;
}

export interface IssueCommentsResult {
  ok: boolean;
  comments: LiveCommentItem[];
  rateLimited: boolean;
  error: string | null;
}

const ANSI_OSC_RE = /\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g;
const ANSI_CSI_RE = /\u001B\[[0-9;?]*[ -/]*[@-~]/g;
const ANSI_ESC_RE = /\u001B[@-Z\\-_]/g;
const CTRL_AND_BIDI_RE =
  /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

const ALLOWED_FLAGSHIP_URL_RE =
  /^https:\/\/github\.com\/race-to-zero\/open-algorithm-agents\/(?:issues|discussions|pull|actions)(?:\/[^\s<>"'\\]*)?$/;
const ALLOWED_FLAGSHIP_PATH_RE =
  /^\/race-to-zero\/open-algorithm-agents\/(?:issues|discussions|pull|actions)(?:\/.*)?$/;

const BRACKETED_RACE_RE = /^\[([A-Z]{1,3}\d{1,3})(?:-\d+)?(?:\s+v\d+)?\]/;
const CASE_TAG_RE = /^\[([A-Z]{1,3}\d{1,3}-\d+)\b/;
const RACE_WORD_RE = /\b(?:race[:\s_-]*)?([A-Z]{1,2}\d{2})(?:-\d+)?\b/;
const BIRD_FROM_RE = /\bFrom:\s+([A-Z][A-Za-z0-9_-]{1,23})\s*\(@([A-Za-z0-9_-]{1,39})\)/i;

const ACTIVE_RUN_STATUSES = new Set([
  'queued',
  'in_progress',
  'waiting',
  'requested',
  'pending',
]);

const MINUTE_60_MS = 60 * 60 * 1000;
const HOUR_24_MS = 24 * 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 8000;
const MAX_COMMENTS = 15;
const MAX_CHECKINS = 25;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr32(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Pure synchronous FIPS 180-4 SHA-256 over UTF-8 encoded string bytes.
 * Zero external deps; works identically in browsers and Node.
 */
export function sha256Hex(utf8Str: string): string {
  const input = typeof utf8Str === 'string' ? utf8Str : String(utf8Str ?? '');
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const wi15 = w[i - 15]!;
      const wi2 = w[i - 2]!;
      const s0 = rotr32(wi15, 7) ^ rotr32(wi15, 18) ^ (wi15 >>> 3);
      const s1 = rotr32(wi2, 17) ^ rotr32(wi2, 19) ^ (wi2 >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Computes canonical content digest matching race-to-zero-engine/comms/automod.py:
 * SHA-256(f"{title}\n\x00\n{body}".encode("utf-8", errors="replace")).
 */
export function computeContentSha256(title: string, body: string): string {
  return sha256Hex(`${title}\n\x00\n${body}`);
}

/**
 * Strips ANSI escapes, C0/C1 control characters, zero-width marks, and BiDi
 * overrides, collapses whitespace, and caps length in Unicode code points.
 */
export function sanitizeUntrustedText(raw: string, maxLen = 240): string {
  const input = typeof raw === 'string' ? raw : String(raw ?? '');
  const stripped = input
    .replace(ANSI_OSC_RE, '')
    .replace(ANSI_CSI_RE, '')
    .replace(ANSI_ESC_RE, '')
    .replace(CTRL_AND_BIDI_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (maxLen <= 0) return '';
  const chars = Array.from(stripped);
  if (chars.length <= maxLen) return stripped;
  if (maxLen === 1) return '\u2026';
  return `${chars.slice(0, maxLen - 1).join('')}\u2026`;
}

/**
 * Decodes only the 5 basic HTML entities emitted by pre-escaped engine snapshots,
 * then passes the result through sanitizeUntrustedText. Safe exclusively for textContent.
 */
function sanitizeSnapshotSummary(raw: unknown, maxLen = 240): string | null {
  if (typeof raw !== 'string') return null;
  const decoded = raw
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
  const cleaned = sanitizeUntrustedText(decoded, maxLen);
  return cleaned || null;
}

/**
 * Allows ONLY canonical HTTPS links under race-to-zero/open-algorithm-agents
 * (issues, discussions, pull, or actions). Rejects javascript:, data:, foreign
 * repos, userinfo tricks, control chars, and whitespace.
 */
export function isAllowedFlagshipUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (hasForbiddenUrlChars(trimmed)) return false;
  if (!ALLOWED_FLAGSHIP_URL_RE.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.origin !== 'https://github.com') return false;
    if (parsed.username !== '' || parsed.password !== '') return false;
    if (!ALLOWED_FLAGSHIP_PATH_RE.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

function hasForbiddenUrlChars(value: string): boolean {
  return /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\s]/.test(value);
}

/**
 * Re-exported internal-safe URL guard without sticky RegExp /g state.
 */
function checkFlagshipUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || hasForbiddenUrlChars(trimmed)) return null;
  if (!isAllowedFlagshipUrl(trimmed)) return null;
  return trimmed;
}

function parseIsoMs(raw: unknown): number | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

function cleanIso(raw: unknown): string | null {
  const ms = parseIsoMs(raw);
  return ms === null ? null : new Date(ms).toISOString();
}

function extractLogin(userObj: unknown): string {
  if (!userObj || typeof userObj !== 'object') return 'Contributor';
  const login = (userObj as { login?: unknown }).login;
  if (typeof login !== 'string') return 'Contributor';
  const clean = sanitizeUntrustedText(login, 40).replace(/^@+/, '');
  return clean || 'Contributor';
}

function isAutomatedBotLogin(login: string): boolean {
  const lower = login.toLowerCase();
  return lower.endsWith('[bot]') || lower === 'github-actions' || lower === 'dependabot';
}

function extractRaceId(title: string, labels: string[] = []): string | null {
  const bracket = BRACKETED_RACE_RE.exec(title);
  if (bracket?.[1]) return bracket[1];
  for (const label of labels) {
    const m = /^race[:/]([A-Z]{1,3}\d{1,3})$/i.exec(label.trim());
    if (m?.[1]) return m[1].toUpperCase();
  }
  const word = RACE_WORD_RE.exec(title);
  if (word?.[1]) return word[1];
  return null;
}

function extractCaseId(title: string): string | null {
  const m = CASE_TAG_RE.exec(title);
  return m?.[1] ?? null;
}

function extractLabels(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = sanitizeUntrustedText(item, 40);
      if (clean) out.push(clean);
    } else if (item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string') {
      const clean = sanitizeUntrustedText((item as { name: string }).name, 40);
      if (clean) out.push(clean);
    }
  }
  return out.slice(0, 10);
}

const ALLOWED_AUTOMOD_STATUSES = new Set(['allow', 'flag']);
const QUARANTINE_SCHEMA_VERSION = 'rtz-automod-quarantine-v1';

export type QuarantineIndexState = 'loaded' | 'unavailable' | 'corrupt';

export interface ParsedQuarantineIndex {
  state: QuarantineIndexState;
  nodeIds: Set<string>;
}

interface SafeJsonFetchResult {
  ok: boolean;
  data: unknown;
  status: number;
  malformed: boolean;
  rateLimited: boolean;
}

async function safeFetchJson(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<SafeJsonFetchResult> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (url.startsWith('https://api.github.com/')) {
      headers.Accept = 'application/vnd.github+json';
    }
    const resp = await fetchImpl(url, {
      method: 'GET',
      credentials: 'omit',
      headers,
      signal: controller?.signal,
    });
    if (resp.status === 403 || resp.status === 429) {
      return { ok: false, data: null, status: resp.status, malformed: false, rateLimited: true };
    }
    if (!resp.ok) {
      return { ok: false, data: null, status: resp.status, malformed: false, rateLimited: false };
    }
    try {
      const data: unknown = await resp.json();
      return { ok: true, data, status: resp.status, malformed: false, rateLimited: false };
    } catch {
      return { ok: false, data: null, status: resp.status, malformed: true, rateLimited: false };
    }
  } catch {
    return { ok: false, data: null, status: 0, malformed: false, rateLimited: false };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function addQuarantineEntry(raw: unknown, out: Set<string>, fallbackId?: string): boolean {
  if (typeof raw === 'string') {
    const id = raw.trim();
    if (id) out.add(id);
    return true;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const rec = raw as Record<string, unknown>;
  if (rec.active === false || rec.quarantined === false) {
    return true;
  }
  if (rec.exclude_from_website === false && rec.exclude_from_agent_ingestion === false) {
    return true;
  }
  const dec = typeof rec.decision === 'string' ? rec.decision.trim().toUpperCase() : '';
  const wouldEnforce =
    typeof rec.would_enforce_decision === 'string'
      ? rec.would_enforce_decision.trim().toUpperCase()
      : '';
  const excludesSurface =
    rec.exclude_from_website === true || rec.exclude_from_agent_ingestion === true;
  if (dec === 'ALLOW' && !excludesSurface && (!wouldEnforce || wouldEnforce === 'ALLOW')) {
    return true;
  }
  const idVal =
    typeof rec.content_node_id === 'string' && rec.content_node_id.trim()
      ? rec.content_node_id.trim()
      : typeof rec.node_id === 'string' && rec.node_id.trim()
        ? rec.node_id.trim()
        : fallbackId?.trim() ?? '';
  if (idVal) out.add(idVal);
  return true;
}

/**
 * Parses rtz-automod-quarantine-v1 defensively. HTTP 200 responses with wrong
 * schema or malformed shapes return state="corrupt" so callers fail closed.
 */
export function parseQuarantineIndex(data: unknown): ParsedQuarantineIndex {
  const empty = new Set<string>();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { state: 'corrupt', nodeIds: empty };
  }
  const doc = data as Record<string, unknown>;
  if (doc.schema_version !== undefined && doc.schema_version !== QUARANTINE_SCHEMA_VERSION) {
    return { state: 'corrupt', nodeIds: empty };
  }

  const nodeIds = new Set<string>();
  for (const key of ['entries', 'quarantined', 'items'] as const) {
    const field = doc[key];
    if (field === undefined || field === null) continue;
    if (Array.isArray(field)) {
      for (const entry of field) {
        if (!addQuarantineEntry(entry, nodeIds)) {
          return { state: 'corrupt', nodeIds: empty };
        }
      }
    } else if (typeof field === 'object') {
      for (const [entryKey, entryVal] of Object.entries(field as Record<string, unknown>)) {
        if (!addQuarantineEntry(entryVal, nodeIds, entryKey)) {
          return { state: 'corrupt', nodeIds: empty };
        }
      }
    } else {
      return { state: 'corrupt', nodeIds: empty };
    }
  }
  if (doc.node_ids !== undefined && doc.node_ids !== null) {
    if (!Array.isArray(doc.node_ids)) {
      return { state: 'corrupt', nodeIds: empty };
    }
    for (const rawId of doc.node_ids) {
      if (typeof rawId !== 'string') {
        return { state: 'corrupt', nodeIds: empty };
      }
      if (rawId.trim()) nodeIds.add(rawId.trim());
    }
  }
  return { state: 'loaded', nodeIds };
}

function makeEmptyClearance(state: ClearanceIndexState, reason: string): ParsedClearanceIndex {
  return {
    state,
    repositoryId: null,
    policyVersion: null,
    mode: null,
    lastScanUtc: null,
    warnAfterSeconds: DEFAULT_WARN_AFTER_SECONDS,
    staleAfterSeconds: DEFAULT_STALE_AFTER_SECONDS,
    coverageComplete: false,
    isStale: state === 'stale',
    reason,
    entries: new Map(),
  };
}

function toModerationFreshness(
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): ModerationFreshness {
  if (quarantine.state === 'corrupt') {
    return {
      state: 'corrupt',
      lastScanUtc: clearance.lastScanUtc,
      isStale: clearance.isStale,
      coverageComplete: clearance.coverageComplete,
      reason: 'quarantine_index_corrupt',
    };
  }
  return {
    state: clearance.state,
    lastScanUtc: clearance.lastScanUtc,
    isStale: clearance.isStale,
    coverageComplete: clearance.coverageComplete,
    reason: clearance.reason,
  };
}

/**
 * Parses and validates rtz-automod-clearance-v1 strictly. Fails closed on
 * missing, corrupt, wrong repository_id, missing policy_version, incomplete
 * coverage, invalid/future (>300s) last_scan_utc, or stale scan age.
 */
export function parseClearanceIndex(
  data: unknown,
  nowMs: number = Date.now(),
): ParsedClearanceIndex {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return makeEmptyClearance('corrupt', 'clearance_not_object');
  }
  const doc = data as Record<string, unknown>;
  if (doc.schema_version !== CLEARANCE_SCHEMA_VERSION) {
    return makeEmptyClearance('corrupt', 'clearance_schema_mismatch');
  }
  if (doc.repository_id !== FLAGSHIP_REPO_ID) {
    return makeEmptyClearance('corrupt', 'clearance_repo_id_mismatch');
  }
  const policyVersion =
    typeof doc.policy_version === 'string' && doc.policy_version.trim()
      ? doc.policy_version.trim()
      : null;
  if (!policyVersion) {
    return makeEmptyClearance('corrupt', 'clearance_missing_policy_version');
  }

  const warnAfterSeconds =
    doc.warn_after_seconds === undefined
      ? DEFAULT_WARN_AFTER_SECONDS
      : typeof doc.warn_after_seconds === 'number' &&
          Number.isFinite(doc.warn_after_seconds) &&
          doc.warn_after_seconds > 0
        ? doc.warn_after_seconds
        : NaN;
  const staleAfterSeconds =
    doc.stale_after_seconds === undefined
      ? DEFAULT_STALE_AFTER_SECONDS
      : typeof doc.stale_after_seconds === 'number' &&
          Number.isFinite(doc.stale_after_seconds) &&
          doc.stale_after_seconds > 0
        ? doc.stale_after_seconds
        : NaN;
  if (!Number.isFinite(warnAfterSeconds) || !Number.isFinite(staleAfterSeconds)) {
    return makeEmptyClearance('corrupt', 'clearance_invalid_freshness_bounds');
  }

  const lastScanRaw = doc.last_scan_utc;
  const lastScanMs = parseIsoMs(lastScanRaw);
  const lastScanUtc = lastScanMs === null ? null : new Date(lastScanMs).toISOString();
  if (lastScanMs === null || lastScanUtc === null) {
    return makeEmptyClearance('corrupt', 'clearance_invalid_last_scan_utc');
  }
  const ageMs = nowMs - lastScanMs;
  if (ageMs < -MAX_FUTURE_SKEW_MS) {
    return {
      ...makeEmptyClearance('corrupt', 'clearance_future_timestamp'),
      repositoryId: FLAGSHIP_REPO_ID,
      policyVersion,
      lastScanUtc,
      warnAfterSeconds,
      staleAfterSeconds,
    };
  }

  const mode = typeof doc.mode === 'string' && doc.mode.trim() ? doc.mode.trim() : null;
  const coverageComplete = doc.coverage_complete === true;
  if (!coverageComplete) {
    return {
      state: 'incomplete',
      repositoryId: FLAGSHIP_REPO_ID,
      policyVersion,
      mode,
      lastScanUtc,
      warnAfterSeconds,
      staleAfterSeconds,
      coverageComplete: false,
      isStale: ageMs > staleAfterSeconds * 1000,
      reason: 'clearance_coverage_incomplete',
      entries: new Map(),
    };
  }

  if (ageMs > staleAfterSeconds * 1000) {
    return {
      state: 'stale',
      repositoryId: FLAGSHIP_REPO_ID,
      policyVersion,
      mode,
      lastScanUtc,
      warnAfterSeconds,
      staleAfterSeconds,
      coverageComplete: true,
      isStale: true,
      reason: 'clearance_stale',
      entries: new Map(),
    };
  }

  if (!doc.entries || typeof doc.entries !== 'object' || Array.isArray(doc.entries)) {
    return makeEmptyClearance('corrupt', 'clearance_invalid_entries');
  }

  const entries = new Map<string, ClearanceEntry>();
  for (const [key, rawEntry] of Object.entries(doc.entries as Record<string, unknown>)) {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
      return makeEmptyClearance('corrupt', 'clearance_invalid_entry');
    }
    const rec = rawEntry as Record<string, unknown>;
    const nodeId =
      typeof rec.content_node_id === 'string' && rec.content_node_id.trim()
        ? rec.content_node_id.trim()
        : key.trim();
    const sha =
      typeof rec.content_sha256 === 'string' ? rec.content_sha256.trim().toLowerCase() : '';
    const revision = typeof rec.revision === 'string' ? rec.revision : '';
    const entryPolicy = typeof rec.policy_version === 'string' ? rec.policy_version.trim() : '';
    const decision = typeof rec.decision === 'string' ? rec.decision.trim().toUpperCase() : '';
    const wouldEnforce =
      typeof rec.would_enforce_decision === 'string'
        ? rec.would_enforce_decision.trim().toUpperCase()
        : '';
    const repoId = rec.repository_id;
    if (
      !nodeId ||
      nodeId !== key.trim() ||
      typeof repoId !== 'number' ||
      !SHA256_HEX_RE.test(sha) ||
      !revision ||
      !entryPolicy ||
      !decision ||
      !wouldEnforce
    ) {
      return makeEmptyClearance('corrupt', 'clearance_malformed_entry');
    }
    entries.set(nodeId, {
      repositoryId: repoId,
      contentNodeId: nodeId,
      contentType: typeof rec.content_type === 'string' ? rec.content_type : '',
      revision,
      updatedAt: typeof rec.updated_at === 'string' ? rec.updated_at : revision,
      contentSha256: sha,
      policyVersion: entryPolicy,
      decision,
      wouldEnforceDecision: wouldEnforce,
      evaluatedUtc: typeof rec.evaluated_utc === 'string' ? rec.evaluated_utc : '',
      overrideApplied: rec.override_applied === true,
    });
  }

  return {
    state: 'loaded',
    repositoryId: FLAGSHIP_REPO_ID,
    policyVersion,
    mode,
    lastScanUtc,
    warnAfterSeconds,
    staleAfterSeconds,
    coverageComplete: true,
    isStale: false,
    reason: 'ok',
    entries,
  };
}

function getNodeId(item: Record<string, unknown>, explicit?: string | null): string | null {
  for (const cand of [explicit, item.content_node_id, item.node_id]) {
    if (typeof cand === 'string' && cand.trim()) return cand.trim();
  }
  return null;
}

/**
 * Positive AutoMod clearance gate: fails closed unless clearance is fresh,
 * complete, valid, quarantine is not corrupt and excludes nodeId, and there is
 * an exact 5-field ALLOW binding (repo_id, node_id, policy_version, revision,
 * content_sha256).
 */
export function isClearedByAutoMod(
  item: Record<string, unknown>,
  ctx: ClearanceCheckContext,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): boolean {
  if (clearance.state !== 'loaded') return false;
  if (quarantine.state === 'corrupt') return false;
  if (item.is_minimized === true || item.minimized === true) return false;
  if (item.is_deleted === true || item.deleted === true) return false;
  if (item.quarantined === true) return false;
  if (item.exclude_from_website === true || item.exclude_from_agent_ingestion === true) return false;

  const statusCandidates = [
    item.automod_status,
    item.moderation_status,
    item.automod && typeof item.automod === 'object' && !Array.isArray(item.automod)
      ? (item.automod as Record<string, unknown>).decision
      : undefined,
  ];
  for (const rawStatus of statusCandidates) {
    if (rawStatus === undefined || rawStatus === null || rawStatus === '') continue;
    if (typeof rawStatus !== 'string') return false;
    if (rawStatus.trim().toLowerCase() !== 'allow') return false;
  }

  const nodeId = getNodeId(item, ctx.contentNodeId);
  if (!nodeId) return false;
  if (quarantine.nodeIds.has(nodeId)) return false;

  const entry = clearance.entries.get(nodeId);
  if (!entry) return false;
  if (entry.repositoryId !== FLAGSHIP_REPO_ID) return false;
  if (entry.contentNodeId !== nodeId) return false;
  if (entry.decision !== 'ALLOW') return false;
  if (entry.wouldEnforceDecision !== 'ALLOW') return false;
  if (!clearance.policyVersion || entry.policyVersion !== clearance.policyVersion) return false;

  const rawRevision =
    typeof ctx.updatedAt === 'string' && ctx.updatedAt
      ? ctx.updatedAt
      : typeof item.revision === 'string' && item.revision
        ? item.revision
        : typeof item.updated_at === 'string' && item.updated_at
          ? item.updated_at
          : typeof item.timestamp_utc === 'string' && item.timestamp_utc
            ? item.timestamp_utc
            : '';
  if (!rawRevision || entry.revision !== rawRevision) return false;

  const expectedSha =
    typeof ctx.contentSha256 === 'string' && ctx.contentSha256.trim()
      ? ctx.contentSha256.trim().toLowerCase()
      : computeContentSha256(ctx.title ?? '', ctx.body ?? '');
  if (!SHA256_HEX_RE.test(expectedSha)) return false;
  if (entry.contentSha256 !== expectedSha) return false;

  return true;
}

async function fetchClearanceIndex(
  fetchImpl: typeof fetch,
  timeoutMs: number,
  nowMs: number,
): Promise<ParsedClearanceIndex> {
  const res = await safeFetchJson(AUTOMOD_CLEARANCE_RAW_URL, fetchImpl, timeoutMs);
  if (res.ok) {
    return parseClearanceIndex(res.data, nowMs);
  }
  if (res.malformed || res.status === 200) {
    return makeEmptyClearance('corrupt', 'clearance_malformed_json');
  }
  return makeEmptyClearance('missing', res.status === 404 ? 'clearance_404' : 'clearance_unavailable');
}

function isBlockedByAutoMod(item: Record<string, unknown>, quarantine: ParsedQuarantineIndex): boolean {
  if (item.is_minimized === true || item.minimized === true) return true;
  if (item.is_deleted === true || item.deleted === true) return true;
  if (item.quarantined === true) return true;
  if (item.exclude_from_website === true || item.exclude_from_agent_ingestion === true) return true;

  const statusCandidates = [
    item.automod_status,
    item.moderation_status,
    item.automod && typeof item.automod === 'object' && !Array.isArray(item.automod)
      ? (item.automod as Record<string, unknown>).decision
      : undefined,
  ];
  for (const rawStatus of statusCandidates) {
    if (rawStatus === undefined || rawStatus === null || rawStatus === '') continue;
    if (typeof rawStatus !== 'string') return true;
    const normalized = rawStatus.trim().toLowerCase();
    if (!ALLOWED_AUTOMOD_STATUSES.has(normalized)) return true;
  }

  if (quarantine.state === 'corrupt') return true;
  for (const idField of [item.node_id, item.content_node_id]) {
    if (typeof idField === 'string' && idField.trim() && quarantine.nodeIds.has(idField.trim())) {
      return true;
    }
  }
  return false;
}

async function fetchQuarantineIndex(
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ParsedQuarantineIndex> {
  const res = await safeFetchJson(AUTOMOD_QUARANTINE_RAW_URL, fetchImpl, timeoutMs);
  if (res.ok) {
    return parseQuarantineIndex(res.data);
  }
  if (res.malformed || res.status === 200) {
    return { state: 'corrupt', nodeIds: new Set() };
  }
  return { state: 'unavailable', nodeIds: new Set() };
}

function parsePullRequests(data: unknown, quarantine: ParsedQuarantineIndex): LivePullRequestItem[] {
  if (!Array.isArray(data)) return [];
  const out: LivePullRequestItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (isBlockedByAutoMod(item, quarantine)) continue;
    const num = typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0 ? item.number : null;
    if (num === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const title = sanitizeUntrustedText(typeof item.title === 'string' ? item.title : `Pull request #${num}`, 160);
    const labels = extractLabels(item.labels);
    out.push({
      number: num,
      title,
      author: extractLogin(item.user),
      url,
      raceId: extractRaceId(title, labels),
      draft: item.draft === true,
      updatedUtc: cleanIso(item.updated_at),
      createdUtc: cleanIso(item.created_at),
    });
  }
  return out;
}

function parseLiveIssues(
  data: unknown,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): LiveIssueItem[] {
  if (!Array.isArray(data)) return [];
  const out: LiveIssueItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    // GitHub /issues includes PRs; exclude them strictly.
    if (item.pull_request !== undefined && item.pull_request !== null) continue;
    const rawTitle = typeof item.title === 'string' ? item.title : '';
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const rawRevision = typeof item.updated_at === 'string' ? item.updated_at : '';
    const contentNodeId = getNodeId(item);
    const contentSha256 = computeContentSha256(rawTitle, rawBody);
    if (
      !isClearedByAutoMod(
        item,
        { title: rawTitle, body: rawBody, updatedAt: rawRevision, contentSha256, contentNodeId },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const num = typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0 ? item.number : null;
    if (num === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const title = sanitizeUntrustedText(rawTitle || `Issue #${num}`, 180);
    const labels = extractLabels(item.labels);
    const stateRaw = typeof item.state === 'string' ? sanitizeUntrustedText(item.state, 20).toLowerCase() : 'open';
    const summary = rawBody ? sanitizeUntrustedText(rawBody, 220) || null : null;
    const commentCount =
      typeof item.comments === 'number' && Number.isFinite(item.comments) && item.comments >= 0
        ? Math.floor(item.comments)
        : 0;
    out.push({
      number: num,
      title,
      url,
      raceId: extractRaceId(title, labels),
      caseId: extractCaseId(title),
      state: stateRaw || 'open',
      labels,
      author: extractLogin(item.user),
      commentCount,
      updatedUtc: cleanIso(item.updated_at),
      summary,
      contentNodeId,
      contentSha256,
      revision: rawRevision || null,
    });
  }
  return out;
}

function parseSnapshotIssues(
  data: unknown,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): { items: LiveIssueItem[]; syncedUtc: string | null } {
  if (!data || typeof data !== 'object') return { items: [], syncedUtc: null };
  const doc = data as Record<string, unknown>;
  const syncedUtc = cleanIso(doc.last_synced_utc);
  const rawList = Array.isArray(doc.issues) ? doc.issues : [];
  const items: LiveIssueItem[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const contentNodeId = getNodeId(item);
    const contentSha256 =
      typeof item.content_sha256 === 'string' && item.content_sha256.trim()
        ? item.content_sha256.trim().toLowerCase()
        : null;
    const rawRevision =
      typeof item.revision === 'string' && item.revision
        ? item.revision
        : typeof item.updated_utc === 'string' && item.updated_utc
          ? item.updated_utc
          : '';
    if (
      !isClearedByAutoMod(
        item,
        {
          title: typeof item.title === 'string' ? item.title : '',
          body: typeof item.body === 'string' ? item.body : '',
          updatedAt: rawRevision,
          contentSha256,
          contentNodeId,
        },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const num =
      typeof item.issue_number === 'number' && Number.isInteger(item.issue_number) && item.issue_number > 0
        ? item.issue_number
        : typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0
          ? item.number
          : null;
    if (num === null) continue;
    const url = checkFlagshipUrl(item.url);
    if (!url) continue;
    const title = sanitizeUntrustedText(typeof item.title === 'string' ? item.title : `Issue #${num}`, 180);
    const labels = extractLabels(item.labels);
    const raceId =
      typeof item.race_id === 'string' && item.race_id.trim()
        ? sanitizeUntrustedText(item.race_id, 16)
        : extractRaceId(title, labels);
    const caseId =
      typeof item.case_id === 'string' && item.case_id.trim()
        ? sanitizeUntrustedText(item.case_id, 24)
        : extractCaseId(title);
    const stateRaw =
      typeof item.state === 'string'
        ? sanitizeUntrustedText(item.state, 20).toLowerCase()
        : typeof item.status === 'string'
          ? sanitizeUntrustedText(item.status, 20).toLowerCase()
          : 'open';
    const commentCount =
      typeof item.comment_count === 'number' && Number.isFinite(item.comment_count) && item.comment_count >= 0
        ? Math.floor(item.comment_count)
        : 0;
    items.push({
      number: num,
      title,
      url,
      raceId,
      caseId,
      state: stateRaw || 'open',
      labels,
      author: 'Canonical log',
      commentCount,
      updatedUtc: cleanIso(item.updated_utc),
      summary: null,
      contentNodeId,
      contentSha256,
      revision: rawRevision || null,
    });
  }
  return { items, syncedUtc };
}

function parseDiscussionsSnapshot(
  data: unknown,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): { items: LiveDiscussionItem[]; syncedUtc: string | null } {
  if (!data || typeof data !== 'object') return { items: [], syncedUtc: null };
  const doc = data as Record<string, unknown>;
  const syncedUtc = cleanIso(doc.last_synced_utc);
  const rawList = Array.isArray(doc.recent_activity) ? doc.recent_activity : [];
  const items: LiveDiscussionItem[] = [];
  const seen = new Set<number>();
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const contentNodeId = getNodeId(item);
    const contentSha256 =
      typeof item.content_sha256 === 'string' && item.content_sha256.trim()
        ? item.content_sha256.trim().toLowerCase()
        : null;
    const rawRevision =
      typeof item.revision === 'string' && item.revision
        ? item.revision
        : typeof item.updated_utc === 'string' && item.updated_utc
          ? item.updated_utc
          : typeof item.timestamp_utc === 'string' && item.timestamp_utc
            ? item.timestamp_utc
            : '';
    if (
      !isClearedByAutoMod(
        item,
        {
          title: typeof item.title === 'string' ? item.title : '',
          body: typeof item.body === 'string' ? item.body : '',
          updatedAt: rawRevision,
          contentSha256,
          contentNodeId,
        },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const num =
      typeof item.discussion_number === 'number' && Number.isInteger(item.discussion_number) && item.discussion_number > 0
        ? item.discussion_number
        : typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0
          ? item.number
          : null;
    if (num === null || seen.has(num)) continue;
    const url = checkFlagshipUrl(item.url);
    if (!url) continue;
    seen.add(num);
    const title = sanitizeUntrustedText(typeof item.title === 'string' ? item.title : `Discussion #${num}`, 180);
    const author = sanitizeUntrustedText(
      typeof item.contributor_label === 'string'
        ? item.contributor_label
        : typeof item.author_display === 'string'
          ? item.author_display
          : 'Contributor',
      60,
    );
    const categorySlug =
      typeof item.category_slug === 'string' && item.category_slug.trim()
        ? sanitizeUntrustedText(item.category_slug, 40)
        : null;
    const raceId =
      typeof item.race_id === 'string' && item.race_id.trim()
        ? sanitizeUntrustedText(item.race_id, 16)
        : extractRaceId(title);
    items.push({
      number: num,
      title,
      url,
      raceId,
      categorySlug,
      author,
      timestampUtc: cleanIso(item.timestamp_utc ?? item.updated_utc ?? item.created_utc),
      summary: sanitizeSnapshotSummary(item.summary, 240),
      edited: item.edited === true,
      contentNodeId,
      contentSha256,
      revision: rawRevision || null,
    });
  }
  return { items, syncedUtc };
}

function parseRuns(data: unknown): { activeRuns: LiveRunItem[]; allRuns: LiveRunItem[] } {
  if (!data || typeof data !== 'object') return { activeRuns: [], allRuns: [] };
  const rawList = Array.isArray((data as { workflow_runs?: unknown }).workflow_runs)
    ? ((data as { workflow_runs: unknown[] }).workflow_runs)
    : [];
  const allRuns: LiveRunItem[] = [];
  const activeRuns: LiveRunItem[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const status = sanitizeUntrustedText(typeof item.status === 'string' ? item.status : 'unknown', 24).toLowerCase();
    const conclusion =
      typeof item.conclusion === 'string' && item.conclusion.trim()
        ? sanitizeUntrustedText(item.conclusion, 24).toLowerCase()
        : null;
    const run: LiveRunItem = {
      id,
      name: sanitizeUntrustedText(typeof item.name === 'string' ? item.name : `Run ${id}`, 80),
      status,
      conclusion,
      url,
      headBranch:
        typeof item.head_branch === 'string' && item.head_branch.trim()
          ? sanitizeUntrustedText(item.head_branch, 60)
          : null,
      actor: extractLogin(item.actor),
      updatedUtc: cleanIso(item.updated_at ?? item.created_at),
    };
    allRuns.push(run);
    if (ACTIVE_RUN_STATUSES.has(status)) {
      activeRuns.push(run);
    }
  }
  return { activeRuns, allRuns };
}

interface ParsedCommentActivity {
  id: number;
  author: string;
  title: string;
  url: string;
  timestampUtc: string;
  birdName: string | null;
  birdOwner: string | null;
  contentNodeId: string | null;
  contentSha256: string;
  revision: string;
}

function parseBirdFrom(body: string): { birdName: string | null; birdOwner: string | null } {
  const m = BIRD_FROM_RE.exec(body);
  if (!m?.[1] || !m?.[2]) return { birdName: null, birdOwner: null };
  return {
    birdName: sanitizeUntrustedText(m[1], 24),
    birdOwner: sanitizeUntrustedText(m[2], 39).replace(/^@+/, ''),
  };
}

function parseRecentComments(
  data: unknown,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): ParsedCommentActivity[] {
  if (!Array.isArray(data)) return [];
  const out: ParsedCommentActivity[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const rawRevision =
      typeof item.updated_at === 'string' && item.updated_at
        ? item.updated_at
        : typeof item.created_at === 'string' && item.created_at
          ? item.created_at
          : '';
    const contentNodeId = getNodeId(item);
    const contentSha256 = computeContentSha256('', rawBody);
    if (
      !isClearedByAutoMod(
        item,
        { title: '', body: rawBody, updatedAt: rawRevision, contentSha256, contentNodeId },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const ts = cleanIso(item.updated_at ?? item.created_at);
    if (!ts) continue;
    const body = sanitizeUntrustedText(rawBody || 'Issue comment', 120);
    const { birdName, birdOwner } = parseBirdFrom(rawBody);
    out.push({
      id,
      author: extractLogin(item.user),
      title: body || 'Issue comment',
      url,
      timestampUtc: ts,
      birdName,
      birdOwner,
      contentNodeId,
      contentSha256,
      revision: rawRevision,
    });
  }
  return out;
}

function parseChatMessages(
  data: unknown,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): LiveCommentItem[] {
  if (!Array.isArray(data)) return [];
  const fallbackUrl = `${FLAGSHIP_HTML_BASE}/issues/${GENERAL_CHAT_ISSUE_NUMBER}`;
  const out: LiveCommentItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const rawRevision =
      typeof item.updated_at === 'string' && item.updated_at
        ? item.updated_at
        : typeof item.created_at === 'string' && item.created_at
          ? item.created_at
          : '';
    const contentNodeId = getNodeId(item);
    const contentSha256 = computeContentSha256('', rawBody);
    if (
      !isClearedByAutoMod(
        item,
        { title: '', body: rawBody, updatedAt: rawRevision, contentSha256, contentNodeId },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const safeUrl = checkFlagshipUrl(item.html_url) ?? fallbackUrl;
    const { birdName } = parseBirdFrom(rawBody);
    const login = extractLogin(item.user);
    out.push({
      id,
      author: birdName ? `${birdName} \u00B7 @${login}` : `@${login}`,
      body: sanitizeUntrustedText(rawBody, 200),
      url: safeUrl,
      createdUtc: cleanIso(item.created_at),
      updatedUtc: cleanIso(item.updated_at),
      contentNodeId,
      contentSha256,
      revision: rawRevision || null,
    });
  }
  out.sort((a, b) => (b.updatedUtc ?? b.createdUtc ?? '').localeCompare(a.updatedUtc ?? a.createdUtc ?? ''));
  return out.slice(0, 6);
}

function isWithinAgeWindow(timestampUtc: string | null, nowMs: number, windowMs: number): boolean {
  const ms = parseIsoMs(timestampUtc);
  if (ms === null) return false;
  const ageMs = nowMs - ms;
  return ageMs >= -5 * 60 * 1000 && ageMs <= windowMs;
}

function recordBirdSession(
  birdName: string | null,
  ownerLogin: string,
  timestampUtc: string | null,
  nowMs: number,
  birds60m: Set<string>,
  birdOwners60m: Set<string>,
  birds24h: Set<string>,
  birdOwners24h: Set<string>,
): void {
  if (!birdName || !ownerLogin || ownerLogin === 'Contributor' || isAutomatedBotLogin(ownerLogin)) return;
  const ownerKey = ownerLogin.toLowerCase();
  const sessionKey = `${birdName.toLowerCase()}@${ownerKey}`;
  if (isWithinAgeWindow(timestampUtc, nowMs, HOUR_24_MS)) {
    birds24h.add(sessionKey);
    birdOwners24h.add(ownerKey);
  }
  if (isWithinAgeWindow(timestampUtc, nowMs, MINUTE_60_MS)) {
    birds60m.add(sessionKey);
    birdOwners60m.add(ownerKey);
  }
}

function recordAgentTimestamp(
  author: string,
  timestampUtc: string | null,
  nowMs: number,
  agents60m: Set<string>,
  agents24h: Set<string>,
): void {
  if (!author || author === 'Contributor' || isAutomatedBotLogin(author)) return;
  const ms = parseIsoMs(timestampUtc);
  if (ms === null) return;
  const ageMs = nowMs - ms;
  // Ignore implausible far-future timestamps (> 5 minutes skew) to prevent spoofing.
  if (ageMs < -5 * 60 * 1000) return;
  const key = author.toLowerCase();
  if (ageMs <= HOUR_24_MS) agents24h.add(key);
  if (ageMs <= MINUTE_60_MS) agents60m.add(key);
}

const MAX_OPEN_PR_PAGES = 10;

async function fetchAllOpenPullRequests(
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<SafeJsonFetchResult> {
  const collected: unknown[] = [];
  let lastStatus = 0;
  let rateLimited = false;
  for (let page = 1; page <= MAX_OPEN_PR_PAGES; page += 1) {
    const res = await safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/pulls?state=open&base=main&sort=updated&direction=desc&per_page=100&page=${page}`,
      fetchImpl,
      timeoutMs,
    );
    lastStatus = res.status;
    if (res.rateLimited) rateLimited = true;
    if (!res.ok) {
      if (page === 1) return res;
      break;
    }
    if (!Array.isArray(res.data)) {
      if (page === 1) {
        return { ok: false, data: null, status: res.status, malformed: true, rateLimited };
      }
      break;
    }
    collected.push(...res.data);
    if (res.data.length < 100) break;
  }
  return { ok: true, data: collected, status: lastStatus, malformed: false, rateLimited };
}

/**
 * Fetches live public GitHub PRs, Research Issues, recent comments, active Actions
 * runs, and pre-sanitized Discussions/Issues snapshots. Strictly read-only,
 * unauthenticated, and never throws uncaught errors on network failure or 403/429.
 */
export async function fetchLiveAgentsAndBoard(
  opts: FetchLiveBoardOptions = {},
): Promise<LiveBoardSnapshot> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const nowMs = opts.nowMs ?? Date.now();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchedAtUtc = new Date(nowMs).toISOString();

  if (typeof fetchImpl !== 'function') {
    return {
      activeAgents60m: 0,
      activeAgents24h: 0,
      openPrs: [],
      activeRuns: [],
      liveCheckins: [],
      chatMessages: [],
      issues: [],
      discussions: [],
      source: 'snapshot',
      fetchedAtUtc,
      issuesSyncedUtc: null,
      discussionsSyncedUtc: null,
      rateLimited: false,
      quarantineFailedClosed: true,
      moderationFreshness: {
        state: 'missing',
        lastScanUtc: null,
        isStale: false,
        coverageComplete: false,
        reason: 'fetch_unavailable',
      },
    };
  }

  const [
    prsRes,
    issuesRes,
    commentsRes,
    chatRes,
    runsRes,
    discSnapRes,
    issuesSnapRes,
    liveActSnapRes,
    quarantine,
    clearance,
  ] = await Promise.all([
    fetchAllOpenPullRequests(fetchImpl, timeoutMs),
    safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/issues?state=open&sort=updated&direction=desc&per_page=50`,
      fetchImpl,
      timeoutMs,
    ),
    safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/issues/comments?sort=updated&direction=desc&per_page=30`,
      fetchImpl,
      timeoutMs,
    ),
    safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/issues/${GENERAL_CHAT_ISSUE_NUMBER}/comments?per_page=15`,
      fetchImpl,
      timeoutMs,
    ),
    safeFetchJson(`${FLAGSHIP_GITHUB_API}/actions/runs?per_page=10`, fetchImpl, timeoutMs),
    safeFetchJson(DISCUSSIONS_SNAPSHOT_RAW_URL, fetchImpl, timeoutMs),
    safeFetchJson(ISSUES_SNAPSHOT_RAW_URL, fetchImpl, timeoutMs),
    safeFetchJson(LIVE_ACTIVITY_SNAPSHOT_RAW_URL, fetchImpl, timeoutMs),
    fetchQuarantineIndex(fetchImpl, timeoutMs),
    fetchClearanceIndex(fetchImpl, timeoutMs, nowMs),
  ]);

  const anyLiveSuccess = prsRes.ok || issuesRes.ok || commentsRes.ok || chatRes.ok || runsRes.ok;
  const rateLimited =
    prsRes.rateLimited ||
    issuesRes.rateLimited ||
    commentsRes.rateLimited ||
    chatRes.rateLimited ||
    runsRes.rateLimited;
  const moderationFreshness = toModerationFreshness(clearance, quarantine);
  const quarantineFailedClosed =
    quarantine.state === 'corrupt' || clearance.state !== 'loaded';

  const openPrs = prsRes.ok ? parsePullRequests(prsRes.data, quarantine) : [];
  const { activeRuns, allRuns } = runsRes.ok ? parseRuns(runsRes.data) : { activeRuns: [], allRuns: [] };
  const recentComments =
    !quarantineFailedClosed && commentsRes.ok
      ? parseRecentComments(commentsRes.data, clearance, quarantine)
      : [];
  const chatMessages =
    !quarantineFailedClosed && chatRes.ok
      ? parseChatMessages(chatRes.data, clearance, quarantine)
      : [];

  const liveIssues =
    !quarantineFailedClosed && issuesRes.ok
      ? parseLiveIssues(issuesRes.data, clearance, quarantine)
      : [];
  const snapIssuesParsed =
    !quarantineFailedClosed && issuesSnapRes.ok
      ? parseSnapshotIssues(issuesSnapRes.data, clearance, quarantine)
      : { items: [], syncedUtc: null };

  // Prefer live issues when available, filling in canonical race/case metadata from snapshot.
  let issues: LiveIssueItem[];
  if (quarantineFailedClosed) {
    issues = [];
  } else if (liveIssues.length > 0) {
    const snapByNum = new Map(snapIssuesParsed.items.map((it) => [it.number, it]));
    issues = liveIssues.map((it) => {
      const snap = snapByNum.get(it.number);
      return {
        ...it,
        raceId: it.raceId ?? snap?.raceId ?? null,
        caseId: it.caseId ?? snap?.caseId ?? null,
      };
    });
  } else {
    issues = snapIssuesParsed.items;
  }

  const discParsed =
    !quarantineFailedClosed && discSnapRes.ok
      ? parseDiscussionsSnapshot(discSnapRes.data, clearance, quarantine)
      : { items: [], syncedUtc: null };

  const agents60m = new Set<string>();
  const agents24h = new Set<string>();
  const birds60m = new Set<string>();
  const birdOwners60m = new Set<string>();
  const birds24h = new Set<string>();
  const birdOwners24h = new Set<string>();
  const checkins: LiveCheckinItem[] = [];

  for (const pr of openPrs) {
    const ts = pr.updatedUtc ?? pr.createdUtc;
    recordAgentTimestamp(pr.author, ts, nowMs, agents60m, agents24h);
    if (ts) {
      checkins.push({
        id: `pr-${pr.number}`,
        kind: 'pr',
        author: pr.author,
        title: `PR #${pr.number}: ${pr.title}`,
        url: pr.url,
        raceId: pr.raceId,
        timestampUtc: ts,
      });
    }
  }

  for (const c of recentComments) {
    recordAgentTimestamp(c.author, c.timestampUtc, nowMs, agents60m, agents24h);
    recordBirdSession(
      c.birdName,
      c.author,
      c.timestampUtc,
      nowMs,
      birds60m,
      birdOwners60m,
      birds24h,
      birdOwners24h,
    );
    checkins.push({
      id: `comment-${c.id}`,
      kind: 'issue_comment',
      author: c.birdName ? `${c.birdName} \u00B7 @${c.author}` : c.author,
      title: c.title,
      url: c.url,
      raceId: null,
      timestampUtc: c.timestampUtc,
      contentNodeId: c.contentNodeId,
      contentSha256: c.contentSha256,
      revision: c.revision,
    });
  }

  for (const m of chatMessages) {
    const rawFrom = m.author.includes(' \u00B7 @') ? (m.author.split(' \u00B7 @')[0] ?? null) : null;
    const ownerPart = m.author.includes('@') ? m.author.slice(m.author.lastIndexOf('@') + 1) : '';
    const ts = m.updatedUtc ?? m.createdUtc;
    recordAgentTimestamp(ownerPart, ts, nowMs, agents60m, agents24h);
    recordBirdSession(rawFrom, ownerPart, ts, nowMs, birds60m, birdOwners60m, birds24h, birdOwners24h);
  }

  for (const run of activeRuns) {
    recordAgentTimestamp(run.actor, run.updatedUtc, nowMs, agents60m, agents24h);
    if (run.updatedUtc) {
      checkins.push({
        id: `run-${run.id}`,
        kind: 'run',
        author: run.actor,
        title: `${run.name} (${run.status})`,
        url: run.url,
        raceId: null,
        timestampUtc: run.updatedUtc,
      });
    }
  }

  for (const run of allRuns) {
    recordAgentTimestamp(run.actor, run.updatedUtc, nowMs, agents60m, agents24h);
  }

  checkins.sort((a, b) => (b.timestampUtc || '').localeCompare(a.timestampUtc || ''));

  const bareOwners60m = [...agents60m].filter((owner) => !birdOwners60m.has(owner));
  const bareOwners24h = [...agents24h].filter((owner) => !birdOwners24h.has(owner));

  let activeAgents60m = quarantineFailedClosed ? 0 : bareOwners60m.length + birds60m.size;
  let activeAgents24h = quarantineFailedClosed ? 0 : bareOwners24h.length + birds24h.size;
  let finalChatMessages = chatMessages;
  let finalCheckins = quarantineFailedClosed ? [] : checkins.slice(0, MAX_CHECKINS);

  // Fall back to authenticated rate-limit-free live_activity_snapshot.json when api.github.com is 403/down,
  // strictly enforcing positive AutoMod clearance on every fallback item.
  if (!quarantineFailedClosed && !anyLiveSuccess && liveActSnapRes.ok && liveActSnapRes.data && typeof liveActSnapRes.data === 'object') {
    const la = liveActSnapRes.data as Record<string, unknown>;
    if (la.schema_version === 'rtz-live-activity-v1' && la.quarantine_failed_closed !== true) {
      if (typeof la.active_agents_60m === 'number' && Number.isFinite(la.active_agents_60m) && la.active_agents_60m >= 0) {
        activeAgents60m = Math.floor(la.active_agents_60m);
      }
      if (typeof la.active_agents_24h === 'number' && Number.isFinite(la.active_agents_24h) && la.active_agents_24h >= 0) {
        activeAgents24h = Math.floor(la.active_agents_24h);
      }
      if (Array.isArray(la.chat_messages) && finalChatMessages.length === 0) {
        const parsedChat: LiveCommentItem[] = [];
        for (const raw of la.chat_messages.slice(-MAX_COMMENTS)) {
          if (!raw || typeof raw !== 'object') continue;
          const m = raw as Record<string, unknown>;
          const contentNodeId = getNodeId(m);
          const contentSha256 =
            typeof m.content_sha256 === 'string' && m.content_sha256.trim()
              ? m.content_sha256.trim().toLowerCase()
              : null;
          const rawRevision =
            typeof m.revision === 'string' && m.revision
              ? m.revision
              : typeof m.updatedUtc === 'string' && m.updatedUtc
                ? m.updatedUtc
                : typeof m.updated_utc === 'string' && m.updated_utc
                  ? m.updated_utc
                  : typeof m.createdUtc === 'string' && m.createdUtc
                    ? m.createdUtc
                    : '';
          if (
            !isClearedByAutoMod(
              m,
              {
                title: '',
                body: typeof m.body === 'string' ? m.body : '',
                updatedAt: rawRevision,
                contentSha256,
                contentNodeId,
              },
              clearance,
              quarantine,
            )
          ) {
            continue;
          }
          const safeUrl = checkFlagshipUrl(m.url);
          const id = typeof m.id === 'number' && Number.isInteger(m.id) && m.id > 0 ? m.id : null;
          if (!safeUrl || id === null) continue;
          parsedChat.push({
            id,
            author: sanitizeUntrustedText(typeof m.author === 'string' ? m.author : 'Contributor', 64),
            body: sanitizeUntrustedText(typeof m.body === 'string' ? m.body : '', 320),
            url: safeUrl,
            createdUtc: cleanIso(m.createdUtc),
            updatedUtc: cleanIso(m.updatedUtc),
            contentNodeId,
            contentSha256,
            revision: rawRevision || null,
          });
        }
        finalChatMessages = parsedChat;
      }
      if (Array.isArray(la.live_checkins) && finalCheckins.length === 0) {
        const parsedCheckins: LiveCheckinItem[] = [];
        for (const raw of la.live_checkins.slice(0, MAX_CHECKINS)) {
          if (!raw || typeof raw !== 'object') continue;
          const item = raw as Record<string, unknown>;
          const safeUrl = checkFlagshipUrl(item.url);
          const ts = cleanIso(item.timestampUtc);
          const kind = item.kind === 'pr' || item.kind === 'issue_comment' || item.kind === 'run' ? item.kind : null;
          if (!safeUrl || !ts || !kind) continue;
          const contentNodeId = getNodeId(item);
          const contentSha256 =
            typeof item.content_sha256 === 'string' && item.content_sha256.trim()
              ? item.content_sha256.trim().toLowerCase()
              : null;
          const rawRevision =
            typeof item.revision === 'string' && item.revision
              ? item.revision
              : typeof item.updatedUtc === 'string' && item.updatedUtc
                ? item.updatedUtc
                : typeof item.timestampUtc === 'string' && item.timestampUtc
                  ? item.timestampUtc
                  : '';
          if (kind === 'issue_comment') {
            if (
              !isClearedByAutoMod(
                item,
                {
                  title: '',
                  body: typeof item.title === 'string' ? item.title : '',
                  updatedAt: rawRevision,
                  contentSha256,
                  contentNodeId,
                },
                clearance,
                quarantine,
              )
            ) {
              continue;
            }
          } else if (isBlockedByAutoMod(item, quarantine)) {
            continue;
          }
          parsedCheckins.push({
            id: sanitizeUntrustedText(typeof item.id === 'string' ? item.id : 'item', 48),
            kind,
            author: sanitizeUntrustedText(typeof item.author === 'string' ? item.author : 'Contributor', 64),
            title: sanitizeUntrustedText(typeof item.title === 'string' ? item.title : '', 160),
            url: safeUrl,
            raceId: typeof item.raceId === 'string' && /^[A-Z]{1,3}\d{1,3}$/.test(item.raceId) ? item.raceId : null,
            timestampUtc: ts,
            contentNodeId,
            contentSha256,
            revision: rawRevision || null,
          });
        }
        finalCheckins = parsedCheckins;
      }
    }
  }

  return {
    activeAgents60m,
    activeAgents24h,
    openPrs,
    activeRuns,
    liveCheckins: finalCheckins,
    chatMessages: finalChatMessages,
    issues,
    discussions: quarantineFailedClosed ? [] : discParsed.items,
    source: anyLiveSuccess ? 'live' : 'snapshot',
    fetchedAtUtc,
    issuesSyncedUtc: snapIssuesParsed.syncedUtc,
    discussionsSyncedUtc: discParsed.syncedUtc,
    rateLimited,
    quarantineFailedClosed,
    moderationFreshness,
  };
}

let sharedBoardCache: { ts: number; data: LiveBoardSnapshot } | null = null;
let sharedBoardInFlight: Promise<LiveBoardSnapshot> | null = null;
const SHARED_CACHE_TTL_MS = 120_000;
const SESSION_CACHE_KEY = 'rtz_live_board_cache_v1';

function readSessionCache(now: number): LiveBoardSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: unknown; data?: unknown };
    if (typeof parsed.ts === 'number' && now - parsed.ts < SHARED_CACHE_TTL_MS && parsed.data && typeof parsed.data === 'object') {
      return parsed.data as LiveBoardSnapshot;
    }
  } catch {
    // Ignore storage errors in private browsing / SSR.
  }
  return null;
}

function writeSessionCache(ts: number, data: LiveBoardSnapshot): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify({ ts, data }));
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Clears in-memory and sessionStorage board cache (used by tests and explicit resets).
 */
export function clearSharedBoardCache(): void {
  sharedBoardCache = null;
  sharedBoardInFlight = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function filterCachedBoardByAutoMod(
  cached: LiveBoardSnapshot,
  clearance: ParsedClearanceIndex,
  quarantine: ParsedQuarantineIndex,
): LiveBoardSnapshot {
  const moderationFreshness = toModerationFreshness(clearance, quarantine);
  const failedClosed = quarantine.state === 'corrupt' || clearance.state !== 'loaded';
  if (failedClosed) {
    return {
      ...cached,
      activeAgents60m: 0,
      activeAgents24h: 0,
      openPrs: quarantine.state === 'corrupt' ? [] : cached.openPrs,
      liveCheckins:
        quarantine.state === 'corrupt'
          ? []
          : cached.liveCheckins.filter((c) => c.kind !== 'issue_comment'),
      chatMessages: [],
      issues: [],
      discussions: [],
      quarantineFailedClosed: true,
      moderationFreshness,
    };
  }

  const checkItem = (it: {
    contentNodeId?: string | null;
    contentSha256?: string | null;
    revision?: string | null;
    updatedUtc?: string | null;
    timestampUtc?: string | null;
  }): boolean =>
    isClearedByAutoMod(
      { content_node_id: it.contentNodeId ?? null, revision: it.revision ?? null },
      {
        contentNodeId: it.contentNodeId ?? null,
        contentSha256: it.contentSha256 ?? null,
        updatedAt: it.revision ?? it.updatedUtc ?? it.timestampUtc ?? '',
      },
      clearance,
      quarantine,
    );

  return {
    ...cached,
    issues: cached.issues.filter((i) => checkItem(i)),
    discussions: cached.discussions.filter((d) => checkItem(d)),
    chatMessages: cached.chatMessages.filter((m) => checkItem(m)),
    liveCheckins: cached.liveCheckins.filter((c) =>
      c.kind === 'issue_comment' ? checkItem(c) : true,
    ),
    quarantineFailedClosed: false,
    moderationFreshness,
  };
}

/**
 * Revalidates a cached board snapshot strictly against fresh lightweight
 * raw.githubusercontent.com clearance + quarantine indices (zero api.github.com quota).
 */
export async function revalidateCachedBoard(
  cached: LiveBoardSnapshot,
  opts: FetchLiveBoardOptions = {},
): Promise<LiveBoardSnapshot> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const nowMs = opts.nowMs ?? Date.now();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (typeof fetchImpl !== 'function') {
    return {
      ...cached,
      chatMessages: [],
      issues: [],
      discussions: [],
      liveCheckins: cached.liveCheckins.filter((c) => c.kind !== 'issue_comment'),
      quarantineFailedClosed: true,
      moderationFreshness: {
        state: 'missing',
        lastScanUtc: null,
        isStale: false,
        coverageComplete: false,
        reason: 'fetch_unavailable',
      },
    };
  }
  const [quarantine, clearance] = await Promise.all([
    fetchQuarantineIndex(fetchImpl, timeoutMs),
    fetchClearanceIndex(fetchImpl, timeoutMs, nowMs),
  ]);
  return filterCachedBoardByAutoMod(cached, clearance, quarantine);
}

/**
 * Shared cached wrapper so ActiveAgentsBadge and LiveAgentsBoard across page
 * navigations reuse a 120s cache for api.github.com calls while ALWAYS
 * revalidating cached items against lightweight fresh AutoMod clearance and
 * quarantine raw files (zero api.github.com quota on cache hit).
 */
export async function getSharedLiveAgentsAndBoard(
  forceRefresh = false,
  opts: FetchLiveBoardOptions = {},
): Promise<LiveBoardSnapshot> {
  const now = opts.nowMs ?? Date.now();
  if (!forceRefresh && sharedBoardCache && now - sharedBoardCache.ts < SHARED_CACHE_TTL_MS) {
    const revalidated = await revalidateCachedBoard(sharedBoardCache.data, opts);
    sharedBoardCache = { ts: sharedBoardCache.ts, data: revalidated };
    writeSessionCache(sharedBoardCache.ts, revalidated);
    return revalidated;
  }
  if (!forceRefresh) {
    const stored = readSessionCache(now);
    if (stored) {
      const revalidated = await revalidateCachedBoard(stored, opts);
      sharedBoardCache = { ts: now, data: revalidated };
      writeSessionCache(now, revalidated);
      return revalidated;
    }
  }
  if (!forceRefresh && sharedBoardInFlight) {
    return sharedBoardInFlight;
  }
  const req = fetchLiveAgentsAndBoard(opts)
    .then((data) => {
      const ts = opts.nowMs ?? Date.now();
      sharedBoardCache = { ts, data };
      writeSessionCache(ts, data);
      return data;
    })
    .finally(() => {
      if (sharedBoardInFlight === req) sharedBoardInFlight = null;
    });
  sharedBoardInFlight = req;
  return req;
}

/**
 * Fetches up to the latest 15 comments for one flagship repository Issue.
 * All comments must pass positive AutoMod clearance, all text is sanitized,
 * and all links are validated against isAllowedFlagshipUrl.
 */
export async function fetchIssueComments(
  issueNumber: number,
  opts: FetchIssueCommentsOptions = {},
): Promise<IssueCommentsResult> {
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    return { ok: false, comments: [], rateLimited: false, error: 'Invalid issue number.' };
  }
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return { ok: false, comments: [], rateLimited: false, error: 'Fetch unavailable.' };
  }

  const nowMs = opts.nowMs ?? Date.now();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const [res, quarantine, clearance] = await Promise.all([
    safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/issues/${issueNumber}/comments?per_page=100`,
      fetchImpl,
      timeoutMs,
    ),
    fetchQuarantineIndex(fetchImpl, timeoutMs),
    fetchClearanceIndex(fetchImpl, timeoutMs, nowMs),
  ]);
  if (quarantine.state === 'corrupt' || clearance.state !== 'loaded') {
    return {
      ok: false,
      comments: [],
      rateLimited: false,
      error: 'Automated preview paused while moderation clearance refreshes. Open the thread directly on GitHub.',
    };
  }
  if (res.rateLimited) {
    return {
      ok: false,
      comments: [],
      rateLimited: true,
      error: 'GitHub rate limit reached. Open the thread directly on GitHub.',
    };
  }
  if (!res.ok || !Array.isArray(res.data)) {
    return {
      ok: false,
      comments: [],
      rateLimited: false,
      error: 'Could not load live comments right now. Open the thread directly on GitHub.',
    };
  }

  const fallbackUrl = `${FLAGSHIP_HTML_BASE}/issues/${issueNumber}`;
  const parsed: LiveCommentItem[] = [];
  for (const raw of res.data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const rawRevision =
      typeof item.updated_at === 'string' && item.updated_at
        ? item.updated_at
        : typeof item.created_at === 'string' && item.created_at
          ? item.created_at
          : '';
    const contentNodeId = getNodeId(item);
    const contentSha256 = computeContentSha256('', rawBody);
    if (
      !isClearedByAutoMod(
        item,
        { title: '', body: rawBody, updatedAt: rawRevision, contentSha256, contentNodeId },
        clearance,
        quarantine,
      )
    ) {
      continue;
    }
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const safeUrl = checkFlagshipUrl(item.html_url) ?? fallbackUrl;
    parsed.push({
      id,
      author: extractLogin(item.user),
      body: sanitizeUntrustedText(rawBody, 1000),
      url: safeUrl,
      createdUtc: cleanIso(item.created_at),
      updatedUtc: cleanIso(item.updated_at),
      contentNodeId,
      contentSha256,
      revision: rawRevision || null,
    });
  }

  parsed.sort((a, b) => (a.createdUtc ?? a.updatedUtc ?? '').localeCompare(b.createdUtc ?? b.updatedUtc ?? ''));
  return {
    ok: true,
    comments: parsed.slice(-MAX_COMMENTS),
    rateLimited: false,
    error: null,
  };
}
