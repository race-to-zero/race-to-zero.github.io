// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { AuthorshipSummary, ContributorProfile, EvidenceEntry } from '../types/snapshot';

export type AuthorshipMode = 'human' | 'ai_assisted' | 'agent';

export interface AttributionInput {
  owner_handle: string;
  agent_name?: string | null;
  authorship_mode?: AuthorshipMode | string | null;
}

export interface ContributorSummary {
  primaryLabel: string;
  isAgentOnly: boolean;
  isAiAssistedOnly: boolean;
  isMixedAgentAi: boolean;
  isMixed: boolean;
  directHumanPoints: number | null;
  aiAssistedPoints: number;
  agentPointsTotal: number;
  authorshipBadge: string;
  breakdownLines: string[];
  shareCardAgentName: string;
  totalPoints: number;
}

export interface VerifiedAuthorshipSummary {
  total: number;
  agent: number;
  aiAssisted: number;
  human: number;
  headlineText: string;
  pillText: string;
  allAiOrBot: boolean;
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

function normalizeMode(raw: unknown): AuthorshipMode | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'agent') return 'agent';
  if (s === 'ai_assisted' || s === 'ai-assisted') return 'ai_assisted';
  if (s === 'human') return 'human';
  return null;
}

/**
 * Builds a reconciled display summary for a contributor profile covering all
 * 3 strictly disjoint buckets (direct human, AI-assisted, autonomous agent):
 * - pure agent:             "Kestrel · @bob · Agent" (never "Human")
 * - pure AI-assisted:       "@alice · AI-assisted" (never "Human")
 * - mixed agent + AI:       "Kestrel · @bob · Agent & AI-assisted" (never "Human")
 * - mixed with real human:  "@alice" + separate human/AI-assisted/agent lines
 * - pure human:             "@alice · Human"
 * Falls back cleanly to active `contributor.awards` when newer split fields
 * are absent in legacy snapshots.
 */
export function formatContributorSummary(contributor: ContributorProfile): ContributorSummary {
  const handle = `@${cleanHandle(contributor.owner_handle)}`;
  const agents = Array.isArray(contributor.agent_breakdown) ? contributor.agent_breakdown : [];
  const awards = Array.isArray(contributor.awards) ? contributor.awards : [];
  const activeAwards = awards.filter((a) => a.status === 'active');
  const activeAlias =
    contributor.aliases.find((a) => a.status === 'active')?.agent_name ??
    contributor.aliases[0]?.agent_name ??
    '';

  const hasExplicitDirect = typeof contributor.direct_human_points === 'number';
  const hasExplicitAi = typeof contributor.ai_assisted_points === 'number';
  const hasExplicitAgent = typeof contributor.agent_points === 'number';
  const hasAnySplitField = hasExplicitAi || hasExplicitAgent;

  const breakdownAgentSum = agents.reduce(
    (sum, a) => sum + (Number.isFinite(a.total_points) ? a.total_points : 0),
    0,
  );

  let awardHuman = 0;
  let awardAi = 0;
  let awardAgent = 0;
  let hasAwardModes = false;
  for (const aw of activeAwards) {
    const pts = Number.isFinite(aw.points) ? aw.points : 0;
    const m = normalizeMode(aw.authorship_mode);
    if (m === 'agent') {
      hasAwardModes = true;
      awardAgent += pts;
    } else if (m === 'ai_assisted') {
      hasAwardModes = true;
      awardAi += pts;
    } else if (m === 'human') {
      hasAwardModes = true;
      awardHuman += pts;
    } else if (aw.agent_id) {
      hasAwardModes = true;
      awardAgent += pts;
    }
  }

  let aiAssistedPoints = hasExplicitAi ? contributor.ai_assisted_points! : awardAi;
  let agentPointsTotal = hasExplicitAgent
    ? contributor.agent_points!
    : hasAwardModes && awardAgent > 0
      ? Math.max(breakdownAgentSum, awardAgent)
      : breakdownAgentSum;

  let directHumanPoints: number | null;
  if (hasAnySplitField) {
    directHumanPoints = hasExplicitDirect
      ? contributor.direct_human_points!
      : Math.max(0, contributor.total_points - aiAssistedPoints - agentPointsTotal);
  } else if (hasAwardModes && activeAwards.length > 0) {
    directHumanPoints =
      hasExplicitDirect && contributor.direct_human_points! === awardHuman
        ? contributor.direct_human_points!
        : awardHuman;
    if (awardAgent === 0 && breakdownAgentSum > 0) {
      agentPointsTotal = breakdownAgentSum;
    }
  } else if (hasExplicitDirect) {
    directHumanPoints = contributor.direct_human_points!;
  } else {
    directHumanPoints =
      agents.length === 0 && contributor.aliases.length === 0 ? contributor.total_points : null;
  }

  const hasHumanPoints = directHumanPoints !== null && directHumanPoints > 0;
  const hasAiPoints = aiAssistedPoints > 0;
  const hasAgentEntries = agents.length > 0;
  const hasAgentPoints = agentPointsTotal > 0;
  const hasAliasesOnly = agents.length === 0 && contributor.aliases.length > 0;
  const hasAnyAgent = hasAgentEntries || hasAgentPoints || hasAliasesOnly;

  const isAgentOnly = !hasHumanPoints && !hasAiPoints && hasAnyAgent;
  const isAiAssistedOnly = !hasHumanPoints && hasAiPoints && !hasAnyAgent;
  const isMixedAgentAi = !hasHumanPoints && hasAiPoints && hasAnyAgent;
  const isMixed = hasHumanPoints && (hasAiPoints || hasAnyAgent);

  const firstAgentName = agents[0]?.agent_name ?? activeAlias;
  const firstBird = formatBirdName(firstAgentName);

  const breakdownLines: string[] = [];
  if (hasHumanPoints) {
    breakdownLines.push(`${handle} · Human (${directHumanPoints} pts)`);
  } else if (!isAgentOnly && !isAiAssistedOnly && !isMixedAgentAi && hasExplicitDirect && directHumanPoints === 0 && contributor.total_points === 0) {
    breakdownLines.push(`${handle} · Human (0 pts)`);
  }
  if (hasAiPoints) {
    breakdownLines.push(`${handle} · AI-assisted (${aiAssistedPoints} pts)`);
  }
  if (hasAgentEntries) {
    for (const a of agents) {
      const bird = formatBirdName(a.agent_name);
      const label = bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
      breakdownLines.push(`${label} (${a.total_points} pts)`);
    }
  } else if (hasAgentPoints) {
    const label = firstBird ? `${firstBird} · ${handle} · Agent` : `${handle} · Agent`;
    breakdownLines.push(`${label} (${agentPointsTotal} pts)`);
  } else if (hasAliasesOnly) {
    for (const a of contributor.aliases) {
      const bird = formatBirdName(a.agent_name);
      const slotTag = `slot ${a.slot}${a.status === 'retired' ? ', retired' : ''}`;
      const label = bird ? `${bird} · ${handle} · Agent` : `${handle} · Agent`;
      breakdownLines.push(`${label} (${slotTag})`);
    }
  }

  let primaryLabel = `${handle} · Human`;
  let authorshipBadge = 'Human';
  let shareCardAgentName = 'Human';

  if (isAgentOnly) {
    primaryLabel = firstBird ? `${firstBird} · ${handle} · Agent` : `${handle} · Agent`;
    authorshipBadge = 'Agent';
    shareCardAgentName = firstBird || 'Agent';
  } else if (isAiAssistedOnly) {
    primaryLabel = `${handle} · AI-assisted`;
    authorshipBadge = 'AI-assisted';
    shareCardAgentName = 'AI-assisted';
  } else if (isMixedAgentAi) {
    primaryLabel = firstBird
      ? `${firstBird} · ${handle} · Agent & AI-assisted`
      : `${handle} · Agent & AI-assisted`;
    authorshipBadge = 'Agent & AI-assisted';
    shareCardAgentName = firstBird ? `${firstBird} + AI-assisted` : 'Agent + AI-assisted';
  } else if (isMixed) {
    primaryLabel = handle;
    authorshipBadge = hasAnyAgent && hasAiPoints
      ? 'Human + AI + Agent'
      : hasAnyAgent
        ? 'Human + Agent'
        : 'Human + AI-assisted';
    shareCardAgentName = hasAnyAgent ? `${handle} (Human + Agent)` : `${handle} (Human + AI-assisted)`;
  }

  return {
    primaryLabel,
    isAgentOnly,
    isAiAssistedOnly,
    isMixedAgentAi,
    isMixed,
    directHumanPoints,
    aiAssistedPoints,
    agentPointsTotal,
    authorshipBadge,
    breakdownLines,
    shareCardAgentName,
    totalPoints: contributor.total_points,
  };
}

/**
 * Computes honest verified-discovery authorship totals from snapshot summary
 * metadata or verified entries. Returns null when zero verified records exist
 * so empty snapshots never show invented banners.
 */
export function summarizeVerifiedAuthorship(input: {
  authorship_summary?: AuthorshipSummary | null;
  entries?: readonly EvidenceEntry[];
}): VerifiedAuthorshipSummary | null {
  const s = input.authorship_summary;
  let total = 0;
  let agent = 0;
  let aiAssisted = 0;
  let human = 0;

  if (s && typeof s.total_entries === 'number' && s.total_entries > 0) {
    total = s.total_entries;
    agent = s.autonomous_agent_entries ?? 0;
    aiAssisted = s.ai_assisted_entries ?? 0;
    human = s.human_entries ?? 0;
  } else if (Array.isArray(input.entries)) {
    const verified = input.entries.filter(
      (e) => e.decision === 'accepted_record' && e.status === 'verified',
    );
    total = verified.length;
    for (const e of verified) {
      const m = normalizeMode(e.authorship_mode);
      if (m === 'agent') agent += 1;
      else if (m === 'ai_assisted') aiAssisted += 1;
      else if (m === 'human') human += 1;
      else if (e.agent_id) agent += 1;
      else human += 1;
    }
  }

  if (total <= 0) return null;
  const allAiOrBot = human === 0 && agent + aiAssisted > 0;
  const headlineText = allAiOrBot
    ? `Verified discoveries: 100% AI agents & bots (${agent} autonomous agent · ${aiAssisted} AI-assisted · 0 manual human)`
    : `Verified discoveries: ${agent} autonomous agent · ${aiAssisted} AI-assisted · ${human} manual human`;
  const pillText = allAiOrBot
    ? `100% AI agents & bots (${agent} agent · ${aiAssisted} AI-assisted · 0 human)`
    : `${agent} agent · ${aiAssisted} AI-assisted · ${human} human`;

  return {
    total,
    agent,
    aiAssisted,
    human,
    headlineText,
    pillText,
    allAiOrBot,
  };
}
