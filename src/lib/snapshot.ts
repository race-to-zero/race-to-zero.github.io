// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type {
  ClassicalBacklog,
  ClassicalEvaluationTrack,
  ClassicalProposal,
  ExpansionCatalogue,
  ExpansionProposal,
  FamilyAliasEntry,
  FamilyRecord,
  SnapshotV1,
} from '../types/snapshot';

export function getFamilyAliases(snapshot: SnapshotV1): Record<string, FamilyAliasEntry> {
  return snapshot.family_aliases?.aliases ?? {};
}

export function getFamilyAlias(snapshot: SnapshotV1, familyId: string): FamilyAliasEntry | null {
  return getFamilyAliases(snapshot)[familyId] ?? null;
}

export function getClassicalBacklog(snapshot: SnapshotV1): ClassicalBacklog | null {
  return snapshot.classical_backlog ?? null;
}

export function getClassicalProposals(snapshot: SnapshotV1): ClassicalProposal[] {
  return snapshot.classical_backlog?.proposals ?? [];
}

export function getOverlappingClassicalProposals(
  snapshot: SnapshotV1,
  familyId: string,
): ClassicalProposal[] {
  return getClassicalProposals(snapshot).filter((p) =>
    (p.overlaps_existing_families ?? []).some((ov) => ov.family_id === familyId),
  );
}

export function getExpansionProposals(catalogue: ExpansionCatalogue | null): ExpansionProposal[] {
  return catalogue?.proposal_map?.proposals ?? [];
}

export function buildFamilySearchText(
  snapshot: SnapshotV1,
  fam: FamilyRecord,
  expansion: ExpansionCatalogue | null = null,
): string {
  const parts: string[] = [
    fam.id,
    fam.title,
    fam.family,
    fam.domain,
    fam.task,
    fam.required_result,
    fam.proposed_work_unit ?? '',
    fam.maturity_label ?? '',
  ];

  const alias = getFamilyAlias(snapshot, fam.id);
  if (alias) {
    parts.push(...alias.display_aliases, ...alias.search_tokens);
    if (alias.partial_note) parts.push(alias.partial_note);
    parts.push(...alias.related_classical_ids);
  }

  for (const prop of getOverlappingClassicalProposals(snapshot, fam.id)) {
    parts.push(prop.id, prop.title, ...prop.starting_methods, ...prop.search_aliases);
  }

  if (expansion) {
    for (const ep of getExpansionProposals(expansion)) {
      if ((ep.related_existing_ids ?? []).includes(fam.id)) {
        parts.push(ep.proposal_id, ep.title, ...ep.aliases);
      }
    }
  }

  return parts.join(' ').toLowerCase();
}

export function buildClassicalSearchText(proposal: ClassicalProposal): string {
  const parts: string[] = [
    proposal.id,
    proposal.area_id,
    proposal.area,
    proposal.title,
    ...proposal.starting_methods,
    ...proposal.search_aliases,
    proposal.check_summary,
    proposal.proposed_work_unit ?? '',
    proposal.evaluation_track,
    proposal.bean_expressibility,
    ...proposal.missing_bean_primitives,
    ...(proposal.overlaps_existing_families ?? []).flatMap((ov) => [
      ov.family_id,
      ov.relationship,
      ov.note,
    ]),
    proposal.notes ?? '',
  ];
  return parts.join(' ').toLowerCase();
}

export function buildExpansionSearchText(proposal: ExpansionProposal): string {
  const parts: string[] = [
    proposal.proposal_id,
    proposal.canonical_key,
    proposal.duplicate_of ?? '',
    proposal.source_list,
    proposal.domain,
    proposal.area,
    proposal.title,
    proposal.priority,
    proposal.disposition,
    proposal.rationale,
    ...proposal.related_existing_ids,
    ...proposal.aliases,
    proposal.evaluation_track,
    ...proposal.phases,
    proposal.bean_expressibility,
    proposal.pilot_module ?? '',
    ...proposal.missing_dependencies,
  ];
  const text = parts.join(' ').toLowerCase();
  return text.includes('mixture-of-experts') && !text.includes('moe') ? `${text} moe` : text;
}

export function evaluationTrackMeta(track: ClassicalEvaluationTrack): {
  label: string;
  cls: string;
} {
  switch (track) {
    case 'exact_proved_work':
      return { label: 'Exact proved work', cls: 'badge badge-open' };
    case 'approximate_proved_bound':
      return { label: 'Approximate proved bound', cls: 'badge badge-review' };
    case 'quality_at_fixed_budget':
      return { label: 'Quality at fixed budget', cls: 'badge badge-timing' };
    case 'timing_only':
      return { label: 'Timing only', cls: 'badge badge-timing' };
    default:
      return { label: track, cls: 'badge badge-draft' };
  }
}

export function beanExpressibilityLabel(value: string): string {
  switch (value) {
    case 'requires_new_primitives':
      return 'Requires new primitives';
    case 'partial_bounded_kernel':
      return 'Partial bounded kernel';
    case 'supported':
      return 'Supported in .sbean v1';
    default:
      return value.replaceAll('_', ' ');
  }
}

export function coverageStatusMeta(status: string): { label: string; cls: string } {
  switch (status) {
    case 'covered':
      return { label: 'covered', cls: 'badge badge-open' };
    case 'partial':
      return { label: 'partial', cls: 'badge badge-timing' };
    case 'missing':
      return { label: 'missing', cls: 'badge badge-retired' };
    case 'inapplicable':
      return { label: 'inapplicable', cls: 'badge badge-draft' };
    default:
      return { label: status, cls: 'badge badge-draft' };
  }
}

export function priorityLabel(priority: string): string {
  switch (priority) {
    case 'pilot':
      return 'Pilot';
    case 'first':
      return 'First wave';
    case 'later':
      return 'Later wave';
    case 'research':
      return 'Research queue';
    default:
      return priority;
  }
}

export function dispositionLabel(disposition: string): string {
  return disposition.replaceAll('_', ' ');
}

export function phaseLabel(phase: string): string {
  return phase.replaceAll('_', ' ');
}
