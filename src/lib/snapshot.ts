// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type {
  ClassicalBacklog,
  ClassicalEvaluationTrack,
  ClassicalProposal,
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

export function buildFamilySearchText(snapshot: SnapshotV1, fam: FamilyRecord): string {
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
