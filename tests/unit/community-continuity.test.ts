// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import type { SnapshotV1 } from '../../src/types/snapshot';

const snapshot = rawSnapshot as unknown as SnapshotV1;

describe('snapshot.community and snapshot.continuity contracts', () => {
  it('enforces Issues vs Discussions separation and 3-layer safety invariants (0 execution triggers, 11 kinds)', () => {
    const c = snapshot.community as SnapshotV1['community'] & {
      last_synced_utc?: string | null;
      research_issues?: unknown;
      recent_activity?: unknown[];
      handoffs?: unknown[];
      open_questions?: unknown[];
      negative_results?: unknown[];
      reproduction_requests?: unknown[];
    };
    expect(c).toBeDefined();
    expect(c?.discussions_enabled).toBe(true);
    expect(c?.discussion_categories).toHaveLength(7);
    expect(c?.discussion_categories.every((cat) => cat.allow_execution_triggers === false)).toBe(true);
    expect(c?.contribution_kinds).toHaveLength(11);
    expect(c?.contribution_kinds).toContain('failed_experiment');
    expect(c?.moderation_capacity.map((m) => m.active_contributors)).toEqual([100, 1000, 10000]);
    expect(c?.moderation_capacity.every((m) => m.auto_llm_acceptance === false)).toBe(true);
    expect(c?.moderation_capacity.every((m) => m.moderator_scientific_authority === false)).toBe(true);
    if (c?.research_issues !== undefined && c.research_issues !== null) {
      expect(typeof c.research_issues).toBe('object');
    }
    if (c?.recent_activity !== undefined) expect(Array.isArray(c.recent_activity)).toBe(true);
    if (c?.open_questions !== undefined) expect(Array.isArray(c.open_questions)).toBe(true);
    if (c?.negative_results !== undefined) expect(Array.isArray(c.negative_results)).toBe(true);
    if (c?.reproduction_requests !== undefined) expect(Array.isArray(c.reproduction_requests)).toBe(true);
    if (c?.last_synced_utc !== undefined && c.last_synced_utc !== null) {
      expect(typeof c.last_synced_utc).toBe('string');
    }
  });

  it('reports honest unprovisioned continuity, mirrors, Lean pins, and gm licence hold', () => {
    const k = snapshot.continuity;
    expect(k).toBeDefined();
    expect(k?.canonical_project_id).toBe('race-to-zero/v1');
    expect(k?.canonical_origin).toBe('https://racetozero.dev/');
    expect(k?.signature_status).toBe('unsigned_genesis');
    expect(k?.provisioned_key_count).toBe(2);
    expect(k?.auto_trust_on_primary_outage).toBe(false);
    expect(k?.mirrors).toHaveLength(3);
    expect(k?.mirrors.every((m) => m.status === 'planned_unprovisioned' && m.url === null)).toBe(true);
    expect(k?.mirrors.every((m) => m.auto_trust_on_primary_outage === false)).toBe(true);
    expect(k?.lean_toolchains.active_checker_toolchain).toBe('leanprover/lean4:v4.14.0');
    expect(k?.lean_toolchains.silent_migration_allowed).toBe(false);
    expect(k?.licence_summary.gm_citing_families).toBe(8);
    expect(k?.licence_summary.gm_clearance).toBe('excluded_pending_legal_review');
    expect(k?.licence_summary.qualified_human_legal_reviews_completed).toBe(0);
  });
});
