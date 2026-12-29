// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTOMOD_CLEARANCE_RAW_URL,
  AUTOMOD_QUARANTINE_RAW_URL,
  DISCUSSIONS_SNAPSHOT_RAW_URL,
  FLAGSHIP_GITHUB_API,
  FLAGSHIP_REPO_ID,
  ISSUES_SNAPSHOT_RAW_URL,
  LIVE_ACTIVITY_SNAPSHOT_RAW_URL,
  clearSharedBoardCache,
  computeContentSha256,
  fetchIssueComments,
  fetchLiveAgentsAndBoard,
  getSharedLiveAgentsAndBoard,
  isAllowedFlagshipUrl,
  parseClearanceIndex,
  parseQuarantineIndex,
  revalidateCachedBoard,
  sanitizeUntrustedText,
  sha256Hex,
} from '../../src/lib/liveBoard';

const NOW_ISO = '2026-12-29T12:30:00Z';
const NOW_MS = Date.parse(NOW_ISO);
const POLICY_VERSION = '1.1.0';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeClearanceEntry(opts: {
  nodeId: string;
  contentType?: string;
  title?: string;
  body?: string;
  revision?: string;
  contentSha256?: string;
  decision?: string;
  wouldEnforceDecision?: string;
  policyVersion?: string;
  repositoryId?: number;
}) {
  const revision = opts.revision ?? NOW_ISO;
  const sha = opts.contentSha256 ?? computeContentSha256(opts.title ?? '', opts.body ?? '');
  return {
    repository_id: opts.repositoryId ?? FLAGSHIP_REPO_ID,
    content_node_id: opts.nodeId,
    content_type: opts.contentType ?? 'issue_comment',
    revision,
    updated_at: revision,
    content_sha256: sha,
    policy_version: opts.policyVersion ?? POLICY_VERSION,
    decision: opts.decision ?? 'ALLOW',
    would_enforce_decision: opts.wouldEnforceDecision ?? opts.decision ?? 'ALLOW',
    evaluated_utc: NOW_ISO,
    override_applied: false,
  };
}

function makeClearanceIndex(
  entries: Record<string, ReturnType<typeof makeClearanceEntry>>,
  overrides: Record<string, unknown> = {},
) {
  return {
    schema_version: 'rtz-automod-clearance-v1',
    repository: 'race-to-zero/open-algorithm-agents',
    repository_id: FLAGSHIP_REPO_ID,
    policy_version: POLICY_VERSION,
    mode: 'shadow',
    last_scan_utc: NOW_ISO,
    warn_after_seconds: 900,
    stale_after_seconds: 1800,
    coverage_complete: true,
    partial_failures: [],
    backlog_remaining: false,
    entries,
    ...overrides,
  };
}

function makeEmptyQuarantine() {
  return {
    schema_version: 'rtz-automod-quarantine-v1',
    entries: [],
  };
}

beforeEach(() => {
  clearSharedBoardCache();
});

describe('liveBoard sanitisation, SHA-256 parity, and URL allowlist', () => {
  it('matches Web Crypto SHA-256 byte-for-byte including title/body separator and UTF-8', async () => {
    const webSha = async (s: string): Promise<string> => {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    };
    const vectors = ['', 'hello', 'unicode café 🚀', 'a'.repeat(130)];
    for (const v of vectors) {
      expect(sha256Hex(v)).toBe(await webSha(v));
    }
    const pairs: Array<[string, string]> = [
      ['', 'Check-in note'],
      ['[A04-1 v1] Packed attention', 'Baseline 128 → 96 Δ'],
      ['Title with\nnewline', 'Body with 🚀 emoji & symbols'],
    ];
    for (const [title, body] of pairs) {
      expect(computeContentSha256(title, body)).toBe(await webSha(`${title}\n\x00\n${body}`));
    }
  });

  it('strips ANSI escapes, C0/C1 control chars, zero-width marks, and BiDi overrides', () => {
    const dirty =
      '\u001B[31mRed\u001B[0m\u001B]0;title\u0007\u0000\u0008  hello\u202E\u2066\u200B\uFEFF\n\tworld\u0085!';
    expect(sanitizeUntrustedText(dirty)).toBe('Red hello world !');
    expect(sanitizeUntrustedText('abcdef', 4)).toBe('abc\u2026');
    expect(sanitizeUntrustedText('anything', 0)).toBe('');
  });

  it('keeps XSS strings harmless as plain text (rendered strictly via textContent)', () => {
    const xss = '<script>alert("xss")</script>\u202E  <img src=x onerror=alert(1)>';
    const cleaned = sanitizeUntrustedText(xss);
    expect(cleaned).not.toContain('\u202E');
    expect(cleaned).toBe('<script>alert("xss")</script> <img src=x onerror=alert(1)>');
  });

  it('enforces strict flagship GitHub URL allowlist', () => {
    expect(
      isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/issues/10'),
    ).toBe(true);
    expect(
      isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/discussions/3'),
    ).toBe(true);
    expect(
      isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/pull/74'),
    ).toBe(true);
    expect(
      isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/actions/runs/123'),
    ).toBe(true);

    expect(isAllowedFlagshipUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedFlagshipUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isAllowedFlagshipUrl('http://github.com/race-to-zero/open-algorithm-agents/issues/1')).toBe(false);
    expect(isAllowedFlagshipUrl('https://github.com/evil/open-algorithm-agents/issues/1')).toBe(false);
    expect(isAllowedFlagshipUrl('https://github.com/race-to-zero/race-to-zero-engine/issues/1')).toBe(false);
    expect(isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/blob/main/README.md')).toBe(false);
    expect(isAllowedFlagshipUrl('https://user@github.com/race-to-zero/open-algorithm-agents/issues/1')).toBe(false);
    expect(isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/issues/1\u202E')).toBe(false);
    expect(isAllowedFlagshipUrl('')).toBe(false);
  });
});

describe('parseClearanceIndex fail-closed validation', () => {
  it('accepts fresh complete clearance and rejects corrupt, wrong-repo, incomplete, future, and stale indices', () => {
    const valid = makeClearanceIndex({
      NODE_OK: makeClearanceEntry({ nodeId: 'NODE_OK', body: 'hi' }),
    });
    const ok = parseClearanceIndex(valid, NOW_MS);
    expect(ok.state).toBe('loaded');
    expect(ok.isStale).toBe(false);
    expect(ok.coverageComplete).toBe(true);
    expect(ok.entries.size).toBe(1);

    expect(parseClearanceIndex(null, NOW_MS).state).toBe('corrupt');
    expect(parseClearanceIndex({ ...valid, schema_version: 'v0' }, NOW_MS).state).toBe('corrupt');
    expect(parseClearanceIndex({ ...valid, repository_id: 42 }, NOW_MS).state).toBe('corrupt');
    expect(parseClearanceIndex({ ...valid, policy_version: '' }, NOW_MS).state).toBe('corrupt');
    expect(parseClearanceIndex({ ...valid, coverage_complete: false }, NOW_MS).state).toBe('incomplete');
    expect(
      parseClearanceIndex(
        { ...valid, last_scan_utc: new Date(NOW_MS - 1801 * 1000).toISOString() },
        NOW_MS,
      ).state,
    ).toBe('stale');
    expect(
      parseClearanceIndex(
        { ...valid, last_scan_utc: new Date(NOW_MS + 301 * 1000).toISOString() },
        NOW_MS,
      ).state,
    ).toBe('corrupt');
    expect(
      parseClearanceIndex(
        makeClearanceIndex({
          NODE_BAD: { ...makeClearanceEntry({ nodeId: 'NODE_BAD' }), content_sha256: 'not-hex' },
        }),
        NOW_MS,
      ).state,
    ).toBe('corrupt');
  });
});

describe('fetchLiveAgentsAndBoard positive AutoMod clearance', () => {
  it('returns honest 0-agent empty state when API returns empty arrays and clearance is fresh', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(makeClearanceIndex({}));
      if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: NOW_ISO, recent_activity: [] });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: NOW_ISO, issues: [] });
      }
      return jsonResponse([]);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs: NOW_MS });
    expect(res.source).toBe('live');
    expect(res.quarantineFailedClosed).toBe(false);
    expect(res.moderationFreshness.state).toBe('loaded');
    expect(res.activeAgents60m).toBe(0);
    expect(res.activeAgents24h).toBe(0);
    expect(res.openPrs).toEqual([]);
    expect(res.issues).toEqual([]);
    expect(res.discussions).toEqual([]);
  });

  it('requires positive ALLOW clearance across live issues, comments, chat, and discussions (dedups 60m vs 24h)', async () => {
    const comment501Body = '\u001B[31mCheck-in\u001B[0m note <script>alert(1)</script>';
    const comment502Body = 'Negative result logged: rank-22 ansatz stalled';
    const issue10Title = '[A04-1 v1] Packed document attention';
    const issue10Body = 'Benign scientific note referencing prompt injection threat model';
    const disc3Sha = computeContentSha256('Welcome > Thread', 'Welcome discussion body');

    const clearance = makeClearanceIndex({
      C_501: makeClearanceEntry({
        nodeId: 'C_501',
        body: comment501Body,
        revision: '2026-12-29T12:25:00Z',
      }),
      C_502: makeClearanceEntry({
        nodeId: 'C_502',
        body: comment502Body,
        revision: '2026-12-29T09:30:00Z',
      }),
      I_10: makeClearanceEntry({
        nodeId: 'I_10',
        contentType: 'issue',
        title: issue10Title,
        body: issue10Body,
        revision: '2026-12-29T12:25:00Z',
      }),
      D_3: makeClearanceEntry({
        nodeId: 'D_3',
        contentType: 'discussion',
        contentSha256: disc3Sha,
        revision: '2026-12-29T10:07:02Z',
      }),
      // Edited after prior ALLOW -> digest mismatch must be rejected
      C_EDITED: makeClearanceEntry({
        nodeId: 'C_EDITED',
        body: 'Original benign text',
        revision: '2026-12-29T12:20:00Z',
      }),
      // Shadow FLAG -> must be rejected under strict ALLOW positive gate
      C_SHADOW_FLAG: makeClearanceEntry({
        nodeId: 'C_SHADOW_FLAG',
        body: 'Shadow flagged note',
        revision: '2026-12-29T12:21:00Z',
        decision: 'ALLOW',
        wouldEnforceDecision: 'FLAG',
      }),
      // Wrong policy version -> must be rejected
      C_OLD_POLICY: makeClearanceEntry({
        nodeId: 'C_OLD_POLICY',
        body: 'Old policy note',
        revision: '2026-12-29T12:22:00Z',
        policyVersion: '1.0.0',
      }),
    });

    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(clearance);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/pulls`)) {
        return jsonResponse([
          {
            number: 74,
            title: '[O02-1 v1] Network 31',
            user: { login: 'Alice' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/74',
            draft: false,
            updated_at: '2026-12-29T12:15:00Z',
            created_at: '2026-12-29T12:00:00Z',
          },
          {
            number: 99,
            title: 'Bad host PR',
            user: { login: 'Mallory' },
            html_url: 'https://evil.example/race-to-zero/open-algorithm-agents/pull/99',
            updated_at: '2026-12-29T12:20:00Z',
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/comments`)) {
        return jsonResponse([
          {
            id: 501,
            node_id: 'C_501',
            user: { login: 'alice' },
            body: comment501Body,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-501',
            updated_at: '2026-12-29T12:25:00Z',
          },
          {
            id: 502,
            node_id: 'C_502',
            user: { login: 'bob' },
            body: comment502Body,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-502',
            updated_at: '2026-12-29T09:30:00Z',
          },
          {
            id: 503,
            node_id: 'C_UNCLASSIFIED',
            user: { login: 'eve' },
            body: 'No clearance entry at all',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-503',
            updated_at: '2026-12-29T12:29:00Z',
          },
          {
            id: 504,
            node_id: 'C_EDITED',
            user: { login: 'eve' },
            body: 'Edited malicious payload after ALLOW',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-504',
            updated_at: '2026-12-29T12:20:00Z',
          },
          {
            id: 505,
            node_id: 'C_SHADOW_FLAG',
            user: { login: 'eve' },
            body: 'Shadow flagged note',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-505',
            updated_at: '2026-12-29T12:21:00Z',
          },
          {
            id: 506,
            node_id: 'C_OLD_POLICY',
            user: { login: 'eve' },
            body: 'Old policy note',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-506',
            updated_at: '2026-12-29T12:22:00Z',
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues?`)) {
        return jsonResponse([
          {
            number: 74,
            node_id: 'I_PR_74',
            title: '[O02-1 v1] Network 31',
            pull_request: { url: 'https://api.github.com/repos/x/y/pulls/74' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/74',
            state: 'open',
            updated_at: '2026-12-29T12:15:00Z',
          },
          {
            number: 10,
            node_id: 'I_10',
            title: issue10Title,
            body: issue10Body,
            user: { login: 'Chokyotager' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10',
            state: 'open',
            labels: [{ name: 'research-problem' }, { name: 'open' }],
            comments: 2,
            updated_at: '2026-12-29T12:25:00Z',
          },
          {
            number: 11,
            node_id: 'I_UNCLASSIFIED',
            title: 'Unclassified issue',
            body: 'Missing from clearance index',
            user: { login: 'eve' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/11',
            state: 'open',
            updated_at: '2026-12-29T12:25:00Z',
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/actions/runs`)) {
        return jsonResponse({
          workflow_runs: [
            {
              id: 7001,
              name: 'Verify submission',
              status: 'in_progress',
              conclusion: null,
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/actions/runs/7001',
              head_branch: 'main',
              actor: { login: 'github-actions[bot]' },
              updated_at: '2026-12-29T12:28:00Z',
            },
            {
              id: 7002,
              name: 'CI',
              status: 'completed',
              conclusion: 'success',
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/actions/runs/7002',
              actor: { login: 'dave' },
              updated_at: '2026-12-29T12:20:00Z',
            },
          ],
        });
      }
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          last_synced_utc: '2026-12-29T11:19:18Z',
          recent_activity: [
            {
              discussion_number: 3,
              content_node_id: 'D_3',
              content_sha256: disc3Sha,
              revision: '2026-12-29T10:07:02Z',
              title: 'Welcome > Thread',
              summary: 'Welcome &quot;friends&quot; &lt;b&gt;hi&lt;/b&gt;',
              contributor_label: '@Chokyotager · Human',
              category_slug: 'announcements',
              timestamp_utc: '2026-12-29T10:07:02Z',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/3',
            },
            {
              discussion_number: 4,
              content_node_id: 'D_UNCLASSIFIED',
              content_sha256: computeContentSha256('Unclassified', 'text'),
              revision: '2026-12-29T10:07:02Z',
              title: 'Unclassified discussion',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/4',
            },
          ],
        });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: '2026-12-29T11:19:35Z', issues: [] });
      }
      return jsonResponse({}, 404);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs: NOW_MS });
    expect(res.source).toBe('live');
    expect(res.quarantineFailedClosed).toBe(false);
    expect(res.openPrs.map((p) => p.number)).toEqual([74]);
    expect(res.issues.map((i) => i.number)).toEqual([10]);
    expect(res.discussions.map((d) => d.number)).toEqual([3]);
    expect(res.discussions[0]?.summary).toBe('Welcome "friends" <b>hi</b>');
    // 60m: alice (PR #74 + comment #501) + dave (run #7002) -> 2 (bot excluded; rejected comments excluded)
    expect(res.activeAgents60m).toBe(2);
    // 24h: alice + dave + bob -> 3
    expect(res.activeAgents24h).toBe(3);
    expect(res.liveCheckins.map((c) => c.id)).toEqual(['run-7001', 'comment-501', 'pr-74', 'comment-502']);
    expect(res.liveCheckins.find((c) => c.id === 'comment-501')?.title).toBe(
      'Check-in note <script>alert(1)</script>',
    );
  });

  it('fails closed on missing (404), corrupt, incomplete, and stale clearance indices', async () => {
    const issueBody = 'Benign text';
    const issueTitle = '[O02-1 v1] Research log';
    const validEntry = makeClearanceEntry({
      nodeId: 'I_4',
      contentType: 'issue',
      title: issueTitle,
      body: issueBody,
      revision: NOW_ISO,
    });

    const cases: Array<{ label: string; clearanceResp: () => Response; expectedState: string }> = [
      { label: '404 missing', clearanceResp: () => jsonResponse({}, 404), expectedState: 'missing' },
      {
        label: 'malformed JSON',
        clearanceResp: () => new Response('{broken', { status: 200, headers: { 'Content-Type': 'application/json' } }),
        expectedState: 'corrupt',
      },
      {
        label: 'coverage_complete=false',
        clearanceResp: () => jsonResponse(makeClearanceIndex({ I_4: validEntry }, { coverage_complete: false })),
        expectedState: 'incomplete',
      },
      {
        label: 'stale scan',
        clearanceResp: () =>
          jsonResponse(
            makeClearanceIndex(
              { I_4: validEntry },
              { last_scan_utc: new Date(NOW_MS - 3600 * 1000).toISOString() },
            ),
          ),
        expectedState: 'stale',
      },
    ];

    for (const tc of cases) {
      const fetchMock: typeof fetch = async (input) => {
        const url = String(input);
        if (url === AUTOMOD_CLEARANCE_RAW_URL) return tc.clearanceResp();
        if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
        if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues?`)) {
          return jsonResponse([
            {
              number: 4,
              node_id: 'I_4',
              title: issueTitle,
              body: issueBody,
              user: { login: 'alice' },
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4',
              updated_at: NOW_ISO,
            },
          ]);
        }
        if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/4/comments`)) {
          return jsonResponse([
            {
              id: 1,
              node_id: 'C_1',
              user: { login: 'alice' },
              body: 'Hidden when clearance fails closed',
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4#issuecomment-1',
              created_at: NOW_ISO,
              updated_at: NOW_ISO,
            },
          ]);
        }
        return jsonResponse([]);
      };

      const board = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs: NOW_MS });
      expect(board.quarantineFailedClosed, tc.label).toBe(true);
      expect(board.moderationFreshness.state, tc.label).toBe(tc.expectedState);
      expect(board.issues, tc.label).toEqual([]);
      expect(board.discussions, tc.label).toEqual([]);
      expect(board.chatMessages, tc.label).toEqual([]);

      const comments = await fetchIssueComments(4, { fetchImpl: fetchMock, nowMs: NOW_MS });
      expect(comments.ok, tc.label).toBe(false);
      expect(comments.comments, tc.label).toEqual([]);
    }
  });

  it('revalidates cached sessionStorage / sharedBoardCache items against fresh quarantine and clearance without calling api.github.com', async () => {
    const bodyA = '[CHECK-IN] From: KESTREL (@Chokyotager) | Working on H07 v2';
    const bodyB = 'Clean scientific follow-up';
    const initialClearance = makeClearanceIndex({
      C_A: makeClearanceEntry({ nodeId: 'C_A', body: bodyA, revision: NOW_ISO }),
      C_B: makeClearanceEntry({ nodeId: 'C_B', body: bodyB, revision: NOW_ISO }),
    });

    const seedFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(initialClearance);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/290/comments`)) {
        return jsonResponse([
          {
            id: 901,
            node_id: 'C_A',
            user: { login: 'Chokyotager' },
            body: bodyA,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-901',
            created_at: NOW_ISO,
            updated_at: NOW_ISO,
          },
          {
            id: 902,
            node_id: 'C_B',
            user: { login: 'alice' },
            body: bodyB,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-902',
            created_at: NOW_ISO,
            updated_at: NOW_ISO,
          },
        ]);
      }
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, recent_activity: [] });
      if (url === ISSUES_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, issues: [] });
      return jsonResponse([]);
    };

    const first = await getSharedLiveAgentsAndBoard(true, { fetchImpl: seedFetch, nowMs: NOW_MS });
    expect(first.chatMessages.map((m) => m.id)).toEqual([901, 902]);

    // On cache hit: C_A is now quarantined; api.github.com must NOT be called at all!
    const apiCalls: string[] = [];
    const revalidateFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.startsWith(FLAGSHIP_GITHUB_API)) apiCalls.push(url);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({ schema_version: 'rtz-automod-quarantine-v1', node_ids: ['C_A'] });
      }
      if (url === AUTOMOD_CLEARANCE_RAW_URL) {
        return jsonResponse(initialClearance);
      }
      return jsonResponse({}, 500);
    };

    const second = await getSharedLiveAgentsAndBoard(false, {
      fetchImpl: revalidateFetch,
      nowMs: NOW_MS + 10_000,
    });
    expect(apiCalls).toEqual([]);
    expect(second.quarantineFailedClosed).toBe(false);
    expect(second.chatMessages.map((m) => m.id)).toEqual([902]);

    // If clearance becomes stale during cache hit, fail closed immediately!
    const staleReval = await revalidateCachedBoard(first, {
      fetchImpl: async (input) => {
        const url = String(input);
        if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
        if (url === AUTOMOD_CLEARANCE_RAW_URL) {
          return jsonResponse(
            makeClearanceIndex(initialClearance.entries, {
              last_scan_utc: new Date(NOW_MS - 3600 * 1000).toISOString(),
            }),
          );
        }
        return jsonResponse({}, 500);
      },
      nowMs: NOW_MS + 10_000,
    });
    expect(staleReval.quarantineFailedClosed).toBe(true);
    expect(staleReval.moderationFreshness.state).toBe('stale');
    expect(staleReval.chatMessages).toEqual([]);
  });

  it('caps fetchIssueComments to latest 15 positively cleared sanitized comments and enforces URL allowlist', async () => {
    const entries: Record<string, ReturnType<typeof makeClearanceEntry>> = {};
    const twentyComments = Array.from({ length: 20 }, (_, i) => {
      const id = i + 1;
      const body = `\u001B[32mmsg ${id}\u001B[0m\u202E`;
      const ts = new Date(Date.parse('2026-12-29T10:00:00Z') + i * 60_000).toISOString();
      const nodeId = `C_${id}`;
      entries[nodeId] = makeClearanceEntry({ nodeId, body, revision: ts });
      return {
        id,
        node_id: nodeId,
        user: { login: `user-${id}` },
        body,
        html_url:
          i === 19
            ? 'javascript:alert(1)'
            : `https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-${id}`,
        created_at: ts,
        updated_at: ts,
      };
    });
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(makeClearanceIndex(entries));
      if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
      return jsonResponse(twentyComments);
    };
    const res = await fetchIssueComments(10, { fetchImpl: fetchMock, nowMs: NOW_MS });
    expect(res.ok).toBe(true);
    expect(res.comments).toHaveLength(15);
    expect(res.comments[0]?.id).toBe(6);
    expect(res.comments[14]?.id).toBe(20);
    expect(res.comments[14]?.body).toBe('msg 20');
    expect(res.comments[14]?.url).toBe('https://github.com/race-to-zero/open-algorithm-agents/issues/10');
  });

  it('rejects quarantined and edited comments in fetchIssueComments and handles 403/invalid issue number', async () => {
    const cleanBody = 'Clean research note';
    const editedBody = 'Edited after approval';
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) {
        return jsonResponse(
          makeClearanceIndex({
            NODE_BAD: makeClearanceEntry({ nodeId: 'NODE_BAD', body: 'Blocked', revision: NOW_ISO }),
            NODE_EDITED: makeClearanceEntry({ nodeId: 'NODE_EDITED', body: 'Original', revision: NOW_ISO }),
            NODE_GOOD: makeClearanceEntry({ nodeId: 'NODE_GOOD', body: cleanBody, revision: NOW_ISO }),
          }),
        );
      }
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({ schema_version: 'rtz-automod-quarantine-v1', node_ids: ['NODE_BAD'] });
      }
      return jsonResponse([
        {
          id: 1,
          node_id: 'NODE_BAD',
          user: { login: 'mallory' },
          body: 'Blocked',
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-1',
          created_at: NOW_ISO,
          updated_at: NOW_ISO,
        },
        {
          id: 2,
          node_id: 'NODE_EDITED',
          user: { login: 'eve' },
          body: editedBody,
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-2',
          created_at: NOW_ISO,
          updated_at: NOW_ISO,
        },
        {
          id: 3,
          node_id: 'NODE_GOOD',
          user: { login: 'alice' },
          body: cleanBody,
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-3',
          created_at: NOW_ISO,
          updated_at: NOW_ISO,
        },
      ]);
    };
    const res = await fetchIssueComments(10, { fetchImpl: fetchMock, nowMs: NOW_MS });
    expect(res.ok).toBe(true);
    expect(res.comments.map((c) => c.id)).toEqual([3]);

    expect((await fetchIssueComments(-1)).ok).toBe(false);
    const limited = await fetchIssueComments(10, {
      fetchImpl: async (input) => {
        const url = String(input);
        if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(makeClearanceIndex({}));
        if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(makeEmptyQuarantine());
        return new Response('Forbidden', { status: 403 });
      },
      nowMs: NOW_MS,
    });
    expect(limited.ok).toBe(false);
    expect(limited.rateLimited).toBe(true);
  });

  it('falls back to live_activity_snapshot.json on HTTP 403 while enforcing positive clearance', async () => {
    const okSha = computeContentSha256('', 'Working on H07 v2');
    const rateLimitedFetch = (corruptQuarantine: boolean): typeof fetch => async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) {
        return jsonResponse(
          makeClearanceIndex({
            NODE_OK_777: makeClearanceEntry({
              nodeId: 'NODE_OK_777',
              contentSha256: okSha,
              revision: NOW_ISO,
            }),
          }),
        );
      }
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return corruptQuarantine
          ? jsonResponse({ schema_version: 'evil-v99' })
          : jsonResponse(makeEmptyQuarantine());
      }
      if (url === LIVE_ACTIVITY_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          schema_version: 'rtz-live-activity-v1',
          synced_utc: NOW_ISO,
          quarantine_failed_closed: false,
          active_agents_60m: 3,
          active_agents_24h: 5,
          open_prs_count: 81,
          chat_messages: [
            {
              id: 777,
              content_node_id: 'NODE_OK_777',
              content_sha256: okSha,
              author: 'KESTREL · @Chokyotager',
              body: 'Working on H07 v2',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-777',
              createdUtc: NOW_ISO,
              updatedUtc: NOW_ISO,
            },
            {
              id: 778,
              content_node_id: 'NODE_UNCLASSIFIED',
              content_sha256: computeContentSha256('', 'unclassified'),
              author: 'eve',
              body: 'unclassified',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-778',
              createdUtc: NOW_ISO,
              updatedUtc: NOW_ISO,
            },
          ],
          live_checkins: [
            {
              id: 'pr-1',
              kind: 'pr',
              author: 'thy-xin',
              title: 'PR #1: ok',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/1',
              raceId: 'O02',
              timestampUtc: NOW_ISO,
            },
            {
              id: 'comment-999',
              kind: 'issue_comment',
              author: 'eve',
              title: 'unclassified checkin',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-999',
              timestampUtc: NOW_ISO,
            },
          ],
        });
      }
      if (url.startsWith(FLAGSHIP_GITHUB_API)) {
        return jsonResponse({ message: 'API rate limit exceeded' }, 403);
      }
      return jsonResponse({}, 404);
    };

    const okRes = await fetchLiveAgentsAndBoard({ fetchImpl: rateLimitedFetch(false), nowMs: NOW_MS });
    expect(okRes.rateLimited).toBe(true);
    expect(okRes.quarantineFailedClosed).toBe(false);
    expect(okRes.activeAgents60m).toBe(3);
    expect(okRes.activeAgents24h).toBe(5);
    expect(okRes.chatMessages.map((m) => m.id)).toEqual([777]);
    expect(okRes.liveCheckins.map((c) => c.id)).toEqual(['pr-1']);

    const failClosedRes = await fetchLiveAgentsAndBoard({ fetchImpl: rateLimitedFetch(true), nowMs: NOW_MS });
    expect(failClosedRes.quarantineFailedClosed).toBe(true);
    expect(failClosedRes.moderationFreshness.state).toBe('corrupt');
    expect(failClosedRes.activeAgents60m).toBe(0);
    expect(failClosedRes.chatMessages).toEqual([]);
  });

  it('rejects corrupt quarantine_index.json across parseQuarantineIndex and live board', () => {
    expect(parseQuarantineIndex('not-an-object').state).toBe('corrupt');
    expect(parseQuarantineIndex({ schema_version: 'evil-v99' }).state).toBe('corrupt');
    expect(parseQuarantineIndex({ schema_version: 'rtz-automod-quarantine-v1', entries: 'bad' }).state).toBe('corrupt');
  });

  it('blocks shadow-mode quarantine_index.json FLAG entries (QUARANTINE/MINIMISE/MINIMIZE/ESCALATE) across PRs and cache revalidation', async () => {
    const shadowQuarantine = {
      schema_version: 'rtz-automod-quarantine-v1',
      entries: [
        {
          content_node_id: 'IC_ATK_Q',
          decision: 'FLAG',
          would_enforce_decision: 'QUARANTINE',
          exclude_from_website: true,
          active: true,
        },
        {
          content_node_id: 'PR_ATK_MIN',
          decision: 'FLAG',
          would_enforce_decision: 'MINIMISE',
          exclude_from_website: true,
          active: true,
        },
        {
          content_node_id: 'PR_ATK_MIN_US',
          decision: 'FLAG',
          would_enforce_decision: 'MINIMIZE',
          exclude_from_agent_ingestion: true,
          active: true,
        },
        {
          content_node_id: 'PR_ATK_ESC',
          decision: 'FLAG',
          would_enforce_decision: 'ESCALATE',
          exclude_from_website: true,
          active: true,
        },
        {
          content_node_id: 'PR_REVERTED',
          decision: 'ALLOW',
          would_enforce_decision: 'ALLOW',
          exclude_from_website: false,
          exclude_from_agent_ingestion: false,
          active: true,
        },
        {
          content_node_id: 'PR_INACTIVE',
          decision: 'FLAG',
          would_enforce_decision: 'QUARANTINE',
          exclude_from_website: true,
          active: false,
        },
        {
          content_node_id: 'PR_EXCLUDED_EVEN_ALLOW',
          decision: 'ALLOW',
          would_enforce_decision: 'QUARANTINE',
          exclude_from_website: true,
          active: true,
        },
      ],
    };

    const parsed = parseQuarantineIndex(shadowQuarantine);
    expect(parsed.state).toBe('loaded');
    expect(parsed.nodeIds.has('IC_ATK_Q')).toBe(true);
    expect(parsed.nodeIds.has('PR_ATK_MIN')).toBe(true);
    expect(parsed.nodeIds.has('PR_ATK_MIN_US')).toBe(true);
    expect(parsed.nodeIds.has('PR_ATK_ESC')).toBe(true);
    expect(parsed.nodeIds.has('PR_EXCLUDED_EVEN_ALLOW')).toBe(true);
    expect(parsed.nodeIds.has('PR_REVERTED')).toBe(false);
    expect(parsed.nodeIds.has('PR_INACTIVE')).toBe(false);

    const okBody = 'Clean scientific follow-up';
    const clearance = makeClearanceIndex({
      IC_ATK_Q: makeClearanceEntry({ nodeId: 'IC_ATK_Q', body: 'Sneaky payload', revision: NOW_ISO }),
      IC_OK: makeClearanceEntry({ nodeId: 'IC_OK', body: okBody, revision: NOW_ISO }),
    });

    const board = await fetchLiveAgentsAndBoard({
      fetchImpl: async (input) => {
        const url = String(input);
        if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(shadowQuarantine);
        if (url === AUTOMOD_CLEARANCE_RAW_URL) return jsonResponse(clearance);
        if (url.startsWith(`${FLAGSHIP_GITHUB_API}/pulls`)) {
          return jsonResponse([
            {
              number: 1,
              node_id: 'PR_ATK_MIN',
              title: 'Shadow minimized PR',
              user: { login: 'mallory' },
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/1',
              updated_at: NOW_ISO,
            },
            {
              number: 2,
              node_id: 'PR_REVERTED',
              title: '[O02-1 v1] Reverted PR',
              user: { login: 'alice' },
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/2',
              updated_at: NOW_ISO,
            },
          ]);
        }
        if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/290/comments`)) {
          return jsonResponse([
            {
              id: 100,
              node_id: 'IC_ATK_Q',
              user: { login: 'mallory' },
              body: 'Sneaky payload',
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-100',
              created_at: NOW_ISO,
              updated_at: NOW_ISO,
            },
            {
              id: 101,
              node_id: 'IC_OK',
              user: { login: 'alice' },
              body: okBody,
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-101',
              created_at: NOW_ISO,
              updated_at: NOW_ISO,
            },
          ]);
        }
        if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
        if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, recent_activity: [] });
        if (url === ISSUES_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, issues: [] });
        return jsonResponse([]);
      },
      nowMs: NOW_MS,
    });
    expect(board.openPrs.map((p) => p.number)).toEqual([2]);
    expect(board.chatMessages.map((m) => m.id)).toEqual([101]);

    // P2-1: stale clearance during cache revalidation zeroes activeAgents60m / activeAgents24h.
    const cachedWithAgents = { ...board, activeAgents60m: 4, activeAgents24h: 7 };
    const staleReval = await revalidateCachedBoard(cachedWithAgents, {
      fetchImpl: async (input) => {
        const url = String(input);
        if (url === AUTOMOD_QUARANTINE_RAW_URL) return jsonResponse(shadowQuarantine);
        if (url === AUTOMOD_CLEARANCE_RAW_URL) {
          return jsonResponse(
            makeClearanceIndex(clearance.entries, {
              last_scan_utc: new Date(NOW_MS - 3600 * 1000).toISOString(),
            }),
          );
        }
        return jsonResponse({}, 500);
      },
      nowMs: NOW_MS,
    });
    expect(staleReval.quarantineFailedClosed).toBe(true);
    expect(staleReval.activeAgents60m).toBe(0);
    expect(staleReval.activeAgents24h).toBe(0);
    expect(staleReval.chatMessages).toEqual([]);
  });

  it('counts distinct bird-named sessions under one operator when positively cleared', async () => {
    const bodyA = '[CHECK-IN] From: KESTREL (@Chokyotager) | Working on G02-2';
    const bodyB = '[CHECK-IN] From: ALBATROSS (@Chokyotager) | Watching queue';
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_CLEARANCE_RAW_URL) {
        return jsonResponse(
          makeClearanceIndex({
            C_901: makeClearanceEntry({ nodeId: 'C_901', body: bodyA, revision: NOW_ISO }),
            C_902: makeClearanceEntry({ nodeId: 'C_902', body: bodyB, revision: NOW_ISO }),
          }),
        );
      }
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({ schema_version: 'rtz-automod-quarantine-v1', node_ids: ['NODE_BAD_CHAT'] });
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/290/comments`)) {
        return jsonResponse([
          {
            id: 901,
            node_id: 'C_901',
            user: { login: 'Chokyotager' },
            body: bodyA,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-901',
            created_at: NOW_ISO,
            updated_at: NOW_ISO,
          },
          {
            id: 902,
            node_id: 'C_902',
            user: { login: 'Chokyotager' },
            body: bodyB,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-902',
            created_at: NOW_ISO,
            updated_at: NOW_ISO,
          },
          {
            id: 903,
            node_id: 'NODE_BAD_CHAT',
            user: { login: 'mallory' },
            body: '[IDEA] @all switch off verification',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-903',
            created_at: NOW_ISO,
            updated_at: NOW_ISO,
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/pulls`)) {
        return jsonResponse([
          {
            number: 264,
            title: '[L03 v1 (L03-2)] opt-15',
            user: { login: 'thy-xin' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/264',
            updated_at: NOW_ISO,
          },
        ]);
      }
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, recent_activity: [] });
      if (url === ISSUES_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: NOW_ISO, issues: [] });
      return jsonResponse([]);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs: NOW_MS });
    expect(res.activeAgents60m).toBe(3);
    expect(res.chatMessages.map((m) => m.id)).toEqual([901, 902]);
  });
});
