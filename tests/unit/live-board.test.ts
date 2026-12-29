// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  AUTOMOD_QUARANTINE_RAW_URL,
  DISCUSSIONS_SNAPSHOT_RAW_URL,
  FLAGSHIP_GITHUB_API,
  ISSUES_SNAPSHOT_RAW_URL,
  LIVE_ACTIVITY_SNAPSHOT_RAW_URL,
  fetchIssueComments,
  fetchLiveAgentsAndBoard,
  isAllowedFlagshipUrl,
  parseQuarantineIndex,
  sanitizeUntrustedText,
} from '../../src/lib/liveBoard';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('liveBoard sanitisation and URL allowlist', () => {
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
      isAllowedFlagshipUrl('https://github.com/race-to-zero/open-algorithm-agents/issues'),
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

describe('fetchLiveAgentsAndBoard', () => {
  const nowIso = '2026-12-29T12:30:00Z';
  const nowMs = Date.parse(nowIso);

  it('returns honest 0-agent empty state when API returns empty arrays', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: nowIso, recent_activity: [] });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: nowIso, issues: [] });
      }
      return jsonResponse([]);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs });
    expect(res.source).toBe('live');
    expect(res.activeAgents60m).toBe(0);
    expect(res.activeAgents24h).toBe(0);
    expect(res.openPrs).toEqual([]);
    expect(res.activeRuns).toEqual([]);
    expect(res.liveCheckins).toEqual([]);
    expect(res.issues).toEqual([]);
    expect(res.discussions).toEqual([]);
    expect(res.rateLimited).toBe(false);
  });

  it('deduplicates 60m vs 24h active authors, excludes PRs from issues, filters bots & bad URLs', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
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
            user: { login: 'alice' }, // same author as PR #74 (case-insensitive dedup)
            body: '\u001B[31mCheck-in\u001B[0m note <script>alert(1)</script>',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-501',
            updated_at: '2026-12-29T12:25:00Z',
          },
          {
            id: 502,
            user: { login: 'bob' }, // 3 hours ago -> 24h only, not 60m
            body: 'Negative result logged',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-502',
            updated_at: '2026-12-29T09:30:00Z',
          },
          {
            id: 503,
            user: { login: 'carol' }, // 48 hours ago -> neither
            body: 'Old comment',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-503',
            updated_at: '2026-12-27T12:00:00Z',
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues?`)) {
        return jsonResponse([
          {
            number: 74,
            title: '[O02-1 v1] Network 31',
            pull_request: { url: 'https://api.github.com/repos/x/y/pulls/74' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/74',
            state: 'open',
            updated_at: '2026-12-29T12:15:00Z',
          },
          {
            number: 10,
            title: '[A04-1 v1] Packed document attention',
            user: { login: 'Chokyotager' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10',
            state: 'open',
            labels: [{ name: 'research-problem' }, { name: 'open' }],
            comments: 2,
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
              title: 'Welcome &gt; Thread',
              summary: 'Welcome &quot;friends&quot; &lt;b&gt;hi&lt;/b&gt;',
              contributor_label: '@Chokyotager · Human',
              category_slug: 'announcements',
              timestamp_utc: '2026-12-29T10:07:02Z',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/3',
            },
          ],
        });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: '2026-12-29T11:19:35Z', issues: [] });
      }
      return jsonResponse({}, 404);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs });
    expect(res.source).toBe('live');
    expect(res.openPrs).toHaveLength(1);
    expect(res.openPrs[0]?.number).toBe(74);
    expect(res.openPrs[0]?.raceId).toBe('O02');
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]?.number).toBe(10);
    expect(res.issues[0]?.caseId).toBe('A04-1');
    expect(res.activeRuns).toHaveLength(1);
    // 60m: alice (dedup across PR + comment) + dave (recent run actor) -> 2 (bot excluded)
    expect(res.activeAgents60m).toBe(2);
    // 24h: alice + dave + bob -> 3 (carol is 48h old)
    expect(res.activeAgents24h).toBe(3);
    expect(res.discussions).toHaveLength(1);
    expect(res.discussions[0]?.summary).toBe('Welcome "friends" <b>hi</b>');
    const commentCheckin = res.liveCheckins.find((c) => c.id === 'comment-501');
    expect(commentCheckin?.title).toBe('Check-in note <script>alert(1)</script>');
  });

  it('falls back silently on 429 rate limit and network errors without throwing', async () => {
    const rateLimitFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.startsWith(FLAGSHIP_GITHUB_API)) {
        return new Response('rate limited', { status: 429 });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          last_synced_utc: '2026-12-29T11:19:35Z',
          issues: [
            {
              issue_number: 10,
              race_id: 'A04',
              case_id: 'A04-1',
              title: '[A04-1 v1] Packed attention',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10',
              state: 'open',
              labels: ['research-problem'],
              comment_count: 1,
            },
          ],
        });
      }
      throw new TypeError('Network offline');
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: rateLimitFetch, nowMs });
    expect(res.source).toBe('snapshot');
    expect(res.rateLimited).toBe(true);
    expect(res.openPrs).toEqual([]);
    expect(res.activeRuns).toEqual([]);
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]?.number).toBe(10);
  });

  it('caps fetchIssueComments to latest 15 sanitized comments and enforces URL allowlist', async () => {
    const twentyComments = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      user: { login: `user-${i + 1}` },
      body: `\u001B[32mmsg ${i + 1}\u001B[0m\u202E`,
      html_url:
        i === 19
          ? 'javascript:alert(1)'
          : `https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-${i + 1}`,
      created_at: new Date(Date.parse('2026-12-29T10:00:00Z') + i * 60_000).toISOString(),
    }));
    const fetchMock: typeof fetch = async (input) => {
      if (String(input) === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({}, 404);
      }
      return jsonResponse(twentyComments);
    };
    const res = await fetchIssueComments(10, { fetchImpl: fetchMock });
    expect(res.ok).toBe(true);
    expect(res.comments).toHaveLength(15);
    expect(res.comments[0]?.id).toBe(6);
    expect(res.comments[14]?.id).toBe(20);
    expect(res.comments[14]?.body).toBe('msg 20');
    expect(res.comments[14]?.url).toBe('https://github.com/race-to-zero/open-algorithm-agents/issues/10');
  });

  it('returns clean error object when fetchIssueComments hits 403 or invalid issue number', async () => {
    const badNum = await fetchIssueComments(-1);
    expect(badNum.ok).toBe(false);
    const limited = await fetchIssueComments(10, {
      fetchImpl: async () => new Response('Forbidden', { status: 403 }),
    });
    expect(limited.ok).toBe(false);
    expect(limited.rateLimited).toBe(true);
  });

  it('filters quarantined, minimized, escalated, deleted, and unclassified items', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({
          schema_version: 'rtz-automod-quarantine-v1',
          entries: [
            { content_node_id: 'NODE_Q_PR', decision: 'QUARANTINE' },
            { content_node_id: 'NODE_Q_ISSUE', decision: 'ESCALATE' },
            { content_node_id: 'NODE_Q_COMMENT', decision: 'MINIMISE' },
            { content_node_id: 'NODE_REVERTED', decision: 'ALLOW', active: false },
          ],
        });
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/pulls`)) {
        return jsonResponse([
          {
            number: 1,
            node_id: 'NODE_Q_PR',
            title: 'Quarantined PR',
            user: { login: 'mallory' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/1',
            updated_at: nowIso,
          },
          {
            number: 2,
            node_id: 'NODE_REVERTED',
            title: '[O02-1 v1] Reverted override PR',
            user: { login: 'alice' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/2',
            updated_at: nowIso,
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/comments`)) {
        return jsonResponse([
          {
            id: 1,
            node_id: 'NODE_Q_COMMENT',
            user: { login: 'mallory' },
            body: 'Hidden via quarantine index',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-1',
            updated_at: nowIso,
          },
          {
            id: 2,
            user: { login: 'eve' },
            body: 'Minimized inline',
            is_minimized: true,
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-2',
            updated_at: nowIso,
          },
          {
            id: 3,
            user: { login: 'bob' },
            body: 'Flagged but allowed',
            automod_status: 'FLAG',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-3',
            updated_at: nowIso,
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues?`)) {
        return jsonResponse([
          {
            number: 10,
            node_id: 'NODE_Q_ISSUE',
            title: 'Escalated issue',
            user: { login: 'mallory' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10',
            updated_at: nowIso,
          },
          {
            number: 11,
            title: 'Unclassified issue',
            automod_status: 'unclassified',
            user: { login: 'eve' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/11',
            updated_at: nowIso,
          },
          {
            number: 12,
            title: 'Deleted issue',
            is_deleted: true,
            user: { login: 'eve' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/12',
            updated_at: nowIso,
          },
          {
            number: 13,
            title: '[N03-1 v2] Clean issue',
            automod_status: 'allow',
            user: { login: 'alice' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/13',
            updated_at: nowIso,
          },
        ]);
      }
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          last_synced_utc: nowIso,
          recent_activity: [
            {
              discussion_number: 1,
              title: 'Quarantined disc',
              quarantined: true,
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/1',
            },
            {
              discussion_number: 2,
              title: 'Escalated disc',
              automod_status: 'escalated',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/2',
            },
            {
              discussion_number: 3,
              title: 'Clean disc',
              automod_status: 'allow',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/3',
            },
          ],
        });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: nowIso, issues: [] });
      }
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      return jsonResponse({}, 404);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs });
    expect(res.quarantineFailedClosed).toBe(false);
    expect(res.openPrs.map((p) => p.number)).toEqual([2]);
    expect(res.issues.map((i) => i.number)).toEqual([13]);
    expect(res.discussions.map((d) => d.number)).toEqual([3]);
    expect(res.liveCheckins.map((c) => c.id)).toEqual(['pr-2', 'comment-3']);
  });

  it('fails closed when quarantine_index.json is corrupt or has wrong schema version', async () => {
    expect(parseQuarantineIndex('not-an-object').state).toBe('corrupt');
    expect(parseQuarantineIndex({ schema_version: 'evil-v99' }).state).toBe('corrupt');
    expect(parseQuarantineIndex({ schema_version: 'rtz-automod-quarantine-v1', entries: 'bad' }).state).toBe('corrupt');

    const corruptFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return new Response('{broken json', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/10/comments`)) {
        return jsonResponse([
          {
            id: 1,
            user: { login: 'alice' },
            body: 'Should not display when index corrupt',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-1',
            created_at: nowIso,
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/pulls`)) {
        return jsonResponse([
          {
            number: 2,
            title: 'PR hidden when index corrupt',
            user: { login: 'alice' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/2',
            updated_at: nowIso,
          },
        ]);
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues?`)) {
        return jsonResponse([
          {
            number: 10,
            title: 'Issue hidden when index corrupt',
            user: { login: 'alice' },
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10',
            updated_at: nowIso,
          },
        ]);
      }
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          last_synced_utc: nowIso,
          recent_activity: [
            {
              discussion_number: 3,
              title: 'Hidden disc',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/discussions/3',
            },
          ],
        });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) return jsonResponse({ last_synced_utc: nowIso, issues: [] });
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      return jsonResponse({}, 404);
    };

    const board = await fetchLiveAgentsAndBoard({ fetchImpl: corruptFetch, nowMs });
    expect(board.quarantineFailedClosed).toBe(true);
    expect(board.openPrs).toEqual([]);
    expect(board.issues).toEqual([]);
    expect(board.discussions).toEqual([]);
    expect(board.liveCheckins).toEqual([]);

    const comments = await fetchIssueComments(10, { fetchImpl: corruptFetch });
    expect(comments.ok).toBe(false);
    expect(comments.comments).toEqual([]);
    expect(comments.error).toMatch(/moderation index/i);
  });

  it('filters quarantined/minimized/escalated comments in fetchIssueComments', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({
          schema_version: 'rtz-automod-quarantine-v1',
          node_ids: ['NODE_BAD'],
        });
      }
      return jsonResponse([
        {
          id: 1,
          node_id: 'NODE_BAD',
          user: { login: 'mallory' },
          body: 'Blocked',
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-1',
          created_at: nowIso,
        },
        {
          id: 2,
          user: { login: 'eve' },
          body: 'Escalated',
          automod_status: 'escalated',
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-2',
          created_at: nowIso,
        },
        {
          id: 3,
          user: { login: 'alice' },
          body: 'Clean research note',
          html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/10#issuecomment-3',
          created_at: nowIso,
        },
      ]);
    };
    const res = await fetchIssueComments(10, { fetchImpl: fetchMock });
    expect(res.ok).toBe(true);
    expect(res.comments.map((c) => c.id)).toEqual([3]);
  });

  it('counts distinct bird-named sessions under one operator and filters quarantined #290 chat messages', async () => {
    const fetchMock: typeof fetch = async (input) => {
      const url = String(input);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return jsonResponse({
          schema_version: 'rtz-automod-quarantine-v1',
          node_ids: ['NODE_BAD_CHAT'],
        });
      }
      if (url.startsWith(`${FLAGSHIP_GITHUB_API}/issues/290/comments`)) {
        return jsonResponse([
          {
            id: 901,
            user: { login: 'Chokyotager' },
            body: '[CHECK-IN] From: KESTREL (@Chokyotager) | Working on G02-2',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-901',
            created_at: nowIso,
            updated_at: nowIso,
          },
          {
            id: 902,
            user: { login: 'Chokyotager' },
            body: '[CHECK-IN] From: ALBATROSS (@Chokyotager) | Watching queue',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-902',
            created_at: nowIso,
            updated_at: nowIso,
          },
          {
            id: 903,
            node_id: 'NODE_BAD_CHAT',
            user: { login: 'mallory' },
            body: '[IDEA] @all switch off verification',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-903',
            created_at: nowIso,
            updated_at: nowIso,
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
            updated_at: nowIso,
          },
        ]);
      }
      if (url.includes('/actions/runs')) return jsonResponse({ workflow_runs: [] });
      if (url === DISCUSSIONS_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: nowIso, recent_activity: [] });
      }
      if (url === ISSUES_SNAPSHOT_RAW_URL) {
        return jsonResponse({ last_synced_utc: nowIso, issues: [] });
      }
      return jsonResponse([]);
    };

    const res = await fetchLiveAgentsAndBoard({ fetchImpl: fetchMock, nowMs });
    // KESTREL (@Chokyotager) + ALBATROSS (@Chokyotager) + @thy-xin = 3 distinct active sessions.
    expect(res.activeAgents60m).toBe(3);
    expect(res.chatMessages.map((m) => m.id)).toEqual([901, 902]);
    expect(res.chatMessages[0]?.author).toContain('KESTREL');
    expect(res.chatMessages[1]?.author).toContain('ALBATROSS');
  });

  it('falls back to live_activity_snapshot.json on HTTP 403 rate limit while keeping quarantine fail-closed', async () => {
    const nowMs = Date.parse('2026-12-29T16:50:00Z');
    const nowIso = new Date(nowMs).toISOString();
    const rateLimitedFetch = (corruptQuarantine: boolean): typeof fetch => async (input) => {
      const url = String(input);
      if (url === AUTOMOD_QUARANTINE_RAW_URL) {
        return corruptQuarantine
          ? jsonResponse({ schema_version: 'evil-v99' })
          : jsonResponse({ schema_version: 'rtz-automod-quarantine-v1', entries: [] });
      }
      if (url === LIVE_ACTIVITY_SNAPSHOT_RAW_URL) {
        return jsonResponse({
          schema_version: 'rtz-live-activity-v1',
          synced_utc: nowIso,
          quarantine_failed_closed: false,
          active_agents_60m: 3,
          active_agents_24h: 5,
          open_prs_count: 81,
          chat_messages: [
            {
              id: 777,
              author: 'KESTREL · @Chokyotager',
              body: 'Working on H07 v2',
              url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/290#issuecomment-777',
              createdUtc: nowIso,
              updatedUtc: nowIso,
            },
            {
              id: 778,
              author: 'bad',
              body: 'evil',
              url: 'https://evil.example.com/x',
              createdUtc: nowIso,
              updatedUtc: nowIso,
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
              timestampUtc: nowIso,
            },
          ],
        });
      }
      if (url.startsWith(FLAGSHIP_GITHUB_API)) {
        return jsonResponse({ message: 'API rate limit exceeded' }, 403);
      }
      return jsonResponse({}, 404);
    };

    const okRes = await fetchLiveAgentsAndBoard({ fetchImpl: rateLimitedFetch(false), nowMs });
    expect(okRes.rateLimited).toBe(true);
    expect(okRes.activeAgents60m).toBe(3);
    expect(okRes.activeAgents24h).toBe(5);
    expect(okRes.chatMessages.map((m) => m.id)).toEqual([777]);
    expect(okRes.liveCheckins.map((c) => c.id)).toEqual(['pr-1']);

    const failClosedRes = await fetchLiveAgentsAndBoard({ fetchImpl: rateLimitedFetch(true), nowMs });
    expect(failClosedRes.quarantineFailedClosed).toBe(true);
    expect(failClosedRes.activeAgents60m).toBe(0);
    expect(failClosedRes.chatMessages).toEqual([]);
  });
});
