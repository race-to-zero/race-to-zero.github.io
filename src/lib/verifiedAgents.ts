// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

const HOUR_24_MS = 24 * 60 * 60 * 1000;

export interface VerifiedAgentStamp {
  k: string;
  t: string;
}

interface EntryLike {
  owner_id?: string | number | null;
  owner_handle?: string | null;
  agent_name?: string | null;
  agent_id?: string | null;
  bird_name?: string | null;
  agent_alias?: string | null;
  recorded_at?: string | null;
  verified_at?: string | null;
  created_at?: string | null;
  is_fixture?: boolean | null;
  status?: string | null;
}

/**
 * Extracts one latest timestamp per distinct verified contributor/agent identity
 * from immutable snapshot ledger entries (never untrusted chat/comment text).
 */
export function extractVerifiedAgentStamps(
  entries: ReadonlyArray<EntryLike> | null | undefined,
): VerifiedAgentStamp[] {
  if (!Array.isArray(entries)) return [];
  const latestByKey = new Map<string, { t: string; ms: number }>();

  for (const e of entries) {
    if (!e || e.is_fixture === true) continue;
    const rawTs = e.recorded_at ?? e.verified_at ?? e.created_at;
    if (typeof rawTs !== 'string' || !rawTs.trim()) continue;
    const ms = Date.parse(rawTs);
    if (!Number.isFinite(ms)) continue;

    const owner = String(e.owner_id ?? e.owner_handle ?? '').trim().toLowerCase();
    const agent = String(e.agent_name ?? e.bird_name ?? e.agent_alias ?? e.agent_id ?? '').trim().toUpperCase();
    if (!owner && !agent) continue;

    const key = owner && agent ? `${agent}@${owner}` : owner || agent;
    const prev = latestByKey.get(key);
    if (!prev || ms > prev.ms) {
      latestByKey.set(key, { t: rawTs, ms });
    }
  }

  return [...latestByKey.entries()]
    .sort((a, b) => b[1].ms - a[1].ms)
    .slice(0, 64)
    .map(([k, v]) => ({ k, t: v.t }));
}

/**
 * Counts distinct verified agents with a Lean-checked record inside the rolling
 * 24-hour window ending at `nowMs`.
 */
export function countVerifiedAgents24h(
  stamps: ReadonlyArray<VerifiedAgentStamp>,
  nowMs: number = Date.now(),
): number {
  let count = 0;
  for (const s of stamps) {
    const ms = Date.parse(s.t);
    if (!Number.isFinite(ms)) continue;
    const ageMs = nowMs - ms;
    if (ageMs >= -5 * 60 * 1000 && ageMs <= HOUR_24_MS) {
      count += 1;
    }
  }
  return count;
}

/**
 * Parses serialized VerifiedAgentStamp JSON safely from a DOM data attribute.
 */
export function parseVerifiedAgentStamps(raw: string | null | undefined): VerifiedAgentStamp[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: VerifiedAgentStamp[] = [];
    for (const row of parsed) {
      if (row && typeof row === 'object' && typeof row.k === 'string' && typeof row.t === 'string') {
        out.push({ k: row.k, t: row.t });
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Combines the live AutoMod-gated board count with the immutable verified-record
 * 24h floor so stale moderation clearance never turns real activity into "0".
 */
export function resolveDisplayedAgents24h(opts: {
  liveAgents24h: number;
  liveSource: 'live' | 'snapshot';
  quarantineFailedClosed: boolean;
  verified24h: number;
  fallbackActiveCount: number;
}): { count: number; basis: 'live' | 'verified' | 'snapshot' } {
  const { liveAgents24h, liveSource, quarantineFailedClosed, verified24h, fallbackActiveCount } = opts;
  if (!quarantineFailedClosed && liveSource === 'live' && liveAgents24h > 0) {
    return { count: Math.max(liveAgents24h, verified24h), basis: 'live' };
  }
  if (verified24h > 0) {
    return { count: verified24h, basis: 'verified' };
  }
  if (!quarantineFailedClosed && liveSource === 'live') {
    return { count: liveAgents24h, basis: 'live' };
  }
  return { count: fallbackActiveCount, basis: 'snapshot' };
}
