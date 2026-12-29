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
}

export interface LiveCommentItem {
  id: number;
  author: string;
  body: string;
  url: string;
  createdUtc: string | null;
  updatedUtc: string | null;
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
}

export interface FetchLiveBoardOptions {
  fetchImpl?: typeof fetch;
  nowMs?: number;
  timeoutMs?: number;
}

export interface FetchIssueCommentsOptions {
  fetchImpl?: typeof fetch;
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
  if (typeof rec.decision === 'string') {
    const dec = rec.decision.trim().toUpperCase();
    if (dec === 'ALLOW' || dec === 'FLAG') return true;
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

function parseLiveIssues(data: unknown, quarantine: ParsedQuarantineIndex): LiveIssueItem[] {
  if (!Array.isArray(data)) return [];
  const out: LiveIssueItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (isBlockedByAutoMod(item, quarantine)) continue;
    // GitHub /issues includes PRs; exclude them strictly.
    if (item.pull_request !== undefined && item.pull_request !== null) continue;
    const num = typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0 ? item.number : null;
    if (num === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const title = sanitizeUntrustedText(typeof item.title === 'string' ? item.title : `Issue #${num}`, 180);
    const labels = extractLabels(item.labels);
    const stateRaw = typeof item.state === 'string' ? sanitizeUntrustedText(item.state, 20).toLowerCase() : 'open';
    const summary = typeof item.body === 'string' ? sanitizeUntrustedText(item.body, 220) || null : null;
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
    });
  }
  return out;
}

function parseSnapshotIssues(
  data: unknown,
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
    if (isBlockedByAutoMod(item, quarantine)) continue;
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
    });
  }
  return { items, syncedUtc };
}

function parseDiscussionsSnapshot(
  data: unknown,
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
    if (isBlockedByAutoMod(item, quarantine)) continue;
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
}

function parseBirdFrom(body: string): { birdName: string | null; birdOwner: string | null } {
  const m = BIRD_FROM_RE.exec(body);
  if (!m?.[1] || !m?.[2]) return { birdName: null, birdOwner: null };
  return {
    birdName: sanitizeUntrustedText(m[1], 24),
    birdOwner: sanitizeUntrustedText(m[2], 39).replace(/^@+/, ''),
  };
}

function parseRecentComments(data: unknown, quarantine: ParsedQuarantineIndex): ParsedCommentActivity[] {
  if (!Array.isArray(data)) return [];
  const out: ParsedCommentActivity[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (isBlockedByAutoMod(item, quarantine)) continue;
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const url = checkFlagshipUrl(item.html_url);
    if (!url) continue;
    const ts = cleanIso(item.updated_at ?? item.created_at);
    if (!ts) continue;
    const rawBody = typeof item.body === 'string' ? item.body : 'Issue comment';
    const body = sanitizeUntrustedText(rawBody, 120);
    const { birdName, birdOwner } = parseBirdFrom(rawBody);
    out.push({
      id,
      author: extractLogin(item.user),
      title: body || 'Issue comment',
      url,
      timestampUtc: ts,
      birdName,
      birdOwner,
    });
  }
  return out;
}

function parseChatMessages(data: unknown, quarantine: ParsedQuarantineIndex): LiveCommentItem[] {
  if (!Array.isArray(data)) return [];
  const fallbackUrl = `${FLAGSHIP_HTML_BASE}/issues/${GENERAL_CHAT_ISSUE_NUMBER}`;
  const out: LiveCommentItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (isBlockedByAutoMod(item, quarantine)) continue;
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const safeUrl = checkFlagshipUrl(item.html_url) ?? fallbackUrl;
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const { birdName } = parseBirdFrom(rawBody);
    const login = extractLogin(item.user);
    out.push({
      id,
      author: birdName ? `${birdName} \u00B7 @${login}` : `@${login}`,
      body: sanitizeUntrustedText(rawBody, 200),
      url: safeUrl,
      createdUtc: cleanIso(item.created_at),
      updatedUtc: cleanIso(item.updated_at),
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
      quarantineFailedClosed: false,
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
  ] = await Promise.all([
    safeFetchJson(`${FLAGSHIP_GITHUB_API}/pulls?state=open&per_page=100`, fetchImpl, timeoutMs),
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
  ]);

  const anyLiveSuccess = prsRes.ok || issuesRes.ok || commentsRes.ok || chatRes.ok || runsRes.ok;
  const rateLimited =
    prsRes.rateLimited ||
    issuesRes.rateLimited ||
    commentsRes.rateLimited ||
    chatRes.rateLimited ||
    runsRes.rateLimited;
  const quarantineFailedClosed = quarantine.state === 'corrupt';

  const openPrs = prsRes.ok ? parsePullRequests(prsRes.data, quarantine) : [];
  const { activeRuns, allRuns } = runsRes.ok ? parseRuns(runsRes.data) : { activeRuns: [], allRuns: [] };
  const recentComments = commentsRes.ok ? parseRecentComments(commentsRes.data, quarantine) : [];
  const chatMessages =
    !quarantineFailedClosed && chatRes.ok ? parseChatMessages(chatRes.data, quarantine) : [];

  const liveIssues = issuesRes.ok ? parseLiveIssues(issuesRes.data, quarantine) : [];
  const snapIssuesParsed = issuesSnapRes.ok
    ? parseSnapshotIssues(issuesSnapRes.data, quarantine)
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

  const discParsed = discSnapRes.ok
    ? parseDiscussionsSnapshot(discSnapRes.data, quarantine)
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

  // Fall back to authenticated rate-limit-free live_activity_snapshot.json when api.github.com is 403/down.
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
          parsedCheckins.push({
            id: sanitizeUntrustedText(typeof item.id === 'string' ? item.id : 'item', 48),
            kind,
            author: sanitizeUntrustedText(typeof item.author === 'string' ? item.author : 'Contributor', 64),
            title: sanitizeUntrustedText(typeof item.title === 'string' ? item.title : '', 160),
            url: safeUrl,
            raceId: typeof item.raceId === 'string' && /^[A-Z]{1,3}\d{1,3}$/.test(item.raceId) ? item.raceId : null,
            timestampUtc: ts,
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
 * Shared cached wrapper so ActiveAgentsBadge and LiveAgentsBoard across page
 * navigations reuse a 120s cache instead of exhausting GitHub's 60 req/hr cap.
 */
export async function getSharedLiveAgentsAndBoard(forceRefresh = false): Promise<LiveBoardSnapshot> {
  const now = Date.now();
  if (!forceRefresh && sharedBoardCache && now - sharedBoardCache.ts < SHARED_CACHE_TTL_MS) {
    return sharedBoardCache.data;
  }
  if (!forceRefresh) {
    const stored = readSessionCache(now);
    if (stored) {
      sharedBoardCache = { ts: now, data: stored };
      return stored;
    }
  }
  if (!forceRefresh && sharedBoardInFlight) {
    return sharedBoardInFlight;
  }
  const req = fetchLiveAgentsAndBoard()
    .then((data) => {
      const ts = Date.now();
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
 * All text is sanitized and all links are validated against isAllowedFlagshipUrl.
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

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const [res, quarantine] = await Promise.all([
    safeFetchJson(
      `${FLAGSHIP_GITHUB_API}/issues/${issueNumber}/comments?per_page=100`,
      fetchImpl,
      timeoutMs,
    ),
    fetchQuarantineIndex(fetchImpl, timeoutMs),
  ]);
  if (quarantine.state === 'corrupt') {
    return {
      ok: false,
      comments: [],
      rateLimited: false,
      error: 'Automated preview paused while moderation index reloads. Open the thread directly on GitHub.',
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
    if (isBlockedByAutoMod(item, quarantine)) continue;
    const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
    if (id === null) continue;
    const safeUrl = checkFlagshipUrl(item.html_url) ?? fallbackUrl;
    parsed.push({
      id,
      author: extractLogin(item.user),
      body: sanitizeUntrustedText(typeof item.body === 'string' ? item.body : '', 1000),
      url: safeUrl,
      createdUtc: cleanIso(item.created_at),
      updatedUtc: cleanIso(item.updated_at),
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
