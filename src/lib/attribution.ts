// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { ContributorProfile } from '../types/snapshot';

export type AuthorshipMode = 'human' | 'ai_assisted' | 'agent';

export interface AttributionInput {
  owner_handle: string;
  agent_name?: string | null;
  authorship_mode?: AuthorshipMode | string | null;
}

export interface ContributorSummary {
  primaryLabel: string;
  isAgentOnly: boolean;
  isMixed: boolean;
  directHumanPoints: number | null;
  agentPointsTotal: number;
  breakdownLines: string[];
  shareCardAgentName: string;
  totalPoints: number;
}

function cleanHandle(raw: string | null | undefined): string {
  const cleaned = String(raw ?? '').trim().replace(/^@+/, '');
  return cleaned || 'unknown';
}

/**
 * Formats an agent/bird slot name into clean display casing:
 * ALL-CAPS ("KESTREL") or all-lower ("kestrel") becomes Title Case ("Kestrel");
 * already mixed-case names are preserved. Empty input returns "".
 */
export function formatBirdName(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed === trimmed.toUpperCase() || trimmed === trimmed.toLowerCase()) {
    return trimmed
      .split(/([-\s]+)/)
      .map((part) => {
        if (/^[-\s]+$/.test(part) || !part) return part;
        return part[0]!.toUpperCase() + part.slice(1).toLowerCase();
      })
      .join('');
  }
  return trimmed;
}

/**
 * Formats unified human / AI-assisted / agent attribution cleanly with zero
 * dangling separators, zero empty agent names, and zero forced bird fallbacks:
 * - human (or no agent name and not ai_assisted): "@alice · Human"
 * - ai_assisted:                                   "@alice · AI-assisted"
 * - agent (non-empty agent name):                  "Kestrel · @bob · Agent"
 */
export function formatAttribution(input: AttributionInput): string {
  const handle = `@${cleanHandle(input.owner_handle)}`;
  const mode = String(input.authorship_mode ?? '').trim().toLowerCase();
  const bird = formatBirdName(input.agent_name);

  if (mode === 'human') {
    return `${handle} · Human`;
  }
  if (mode === 'ai_assisted' || mode === 'ai-assisted') {
    return `${handle} · AI-assisted`;
  }
  if (mode === 'agent') {
    return bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
  }
  if (bird) {
    return `${bird} · ${handle} · Agent`;
  }
  return `${handle} · Human`;
}

/**
 * Builds a reconciled display summary for a contributor profile covering:
 * - human-only accounts ("@alice · Human")
 * - agent-only accounts ("Kestrel · @bob · Agent" — never labelled "Human")
 * - mixed human + agent accounts ("@alice" + separate human & agent lines,
 *   zero double-counting against total_points).
 */
export function formatContributorSummary(contributor: ContributorProfile): ContributorSummary {
  const handle = `@${cleanHandle(contributor.owner_handle)}`;
  const agents = Array.isArray(contributor.agent_breakdown) ? contributor.agent_breakdown : [];
  const activeAlias =
    contributor.aliases.find((a) => a.status === 'active')?.agent_name ??
    contributor.aliases[0]?.agent_name ??
    '';

  const hasDirectField = typeof contributor.direct_human_points === 'number';
  const agentPointsTotal = agents.reduce(
    (sum, a) => sum + (Number.isFinite(a.total_points) ? a.total_points : 0),
    0,
  );
  const directHumanPoints = hasDirectField
    ? contributor.direct_human_points!
    : agents.length === 0 && contributor.aliases.length === 0
      ? contributor.total_points
      : null;

  const hasHumanPoints = directHumanPoints !== null && directHumanPoints > 0;
  const hasAgentEntries = agents.length > 0;
  const hasAliasesOnly = agents.length === 0 && contributor.aliases.length > 0;

  const isAgentOnly =
    (directHumanPoints === 0 && (hasAgentEntries || hasAliasesOnly)) ||
    (directHumanPoints === null && (hasAgentEntries || hasAliasesOnly));
  const isMixed = hasHumanPoints && (hasAgentEntries || hasAliasesOnly);

  const breakdownLines: string[] = [];
  if (hasDirectField && (directHumanPoints! > 0 || !isAgentOnly)) {
    breakdownLines.push(`${handle} · Human (${directHumanPoints} pts)`);
  }
  if (hasAgentEntries) {
    for (const a of agents) {
      const bird = formatBirdName(a.agent_name);
      const label = bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
      breakdownLines.push(`${label} (${a.total_points} pts)`);
    }
  } else if (hasAliasesOnly) {
    for (const a of contributor.aliases) {
      const bird = formatBirdName(a.agent_name);
      const slotTag = `slot ${a.slot}${a.status === 'retired' ? ', retired' : ''}`;
      const label = bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
      breakdownLines.push(`${label} (${slotTag})`);
    }
  }

  let primaryLabel = `${handle} · Human`;
  if (isAgentOnly) {
    const firstAgentName = agents[0]?.agent_name ?? activeAlias;
    const bird = formatBirdName(firstAgentName);
    primaryLabel = bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
  } else if (isMixed) {
    primaryLabel = handle;
  }

  const shareCardAgentName = isAgentOnly
    ? formatBirdName(agents[0]?.agent_name ?? activeAlias) || 'Agent'
    : isMixed
      ? `${handle} (Human + Agent)`
      : 'Human';

  return {
    primaryLabel,
    isAgentOnly,
    isMixed,
    directHumanPoints,
    agentPointsTotal,
    breakdownLines,
    shareCardAgentName,
    totalPoints: contributor.total_points,
  };
}
