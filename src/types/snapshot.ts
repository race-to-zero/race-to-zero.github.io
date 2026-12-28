// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Cross-repository contract: rtz-snapshot-v1
 * Exported by open-algorithm-agents into snapshots/public/ (production) and
 * snapshots/dev-fixtures/ (development_only), verified by SHA-256 manifest.
 */

export type FixtureMode = 'production' | 'development_only';

export type FamilyStatus =
  | 'draft'
  | 'learn'
  | 'open'
  | 'timing_only'
  | 'in_review'
  | 'retired';

export type DomainName = 'Machine learning' | 'General computing' | string;

export interface ReferenceEntry {
  name: string;
  url: string;
  scope?: string;
  note?: string;
}

export interface TernaryProgram {
  ops: Array<['add' | 'sub', number, number]>;
  out: number[];
}

export interface Tutorial {
  id: string;
  related_case: string;
  scope: string;
  task: string;
  plan: string;
  score: string;
  baseline: number[] | TernaryProgram;
  baseline_cost: number;
  example: number[] | TernaryProgram;
  example_cost: number;
  negative: number[] | TernaryProgram | string;
  negative_reason: string;
  W?: number[][];
  block_columns_by_row?: number[][];
}

export interface CaseSpec {
  case_id: string;
  shape: Record<string, number | string>;
}

export interface FamilyRecord {
  id: string;
  title: string;
  family: string;
  phase: string;
  cases: CaseSpec[];
  task: string;
  required_result: string;
  proposed_work_unit: string | null;
  publication: string;
  record_enabled: boolean;
  dispatch_enabled: boolean;
  domain: DomainName;
  reference_ids: string[];
  blockers?: string[];
  status?: FamilyStatus;
  spec_version?: number;
}

export interface ApprovedRace {
  id: string;
  spec_version: number;
  title: string;
  family: string;
  status: Extract<FamilyStatus, 'open' | 'timing_only' | 'in_review' | 'retired'>;
  summary: string;
  work_unit: string | null;
  baseline_cost: number | null;
  baseline_plan: Record<string, unknown> | null;
  cases: CaseSpec[];
  precision: string;
  device_target: string;
  exclusions: string[];
  allowed_choices: string;
  prompt_mode_default: 'text';
  agent_txt_path?: string;
  schema_url?: string;
  record_enabled: boolean;
  dispatch_enabled: boolean;
  approved_at: string;
  approved_by?: string[];
}

export type EvidenceDecision =
  | 'accepted_record'
  | 'accepted_equal_work'
  | 'accepted_timing_only'
  | 'rejected'
  | 'suspended'
  | 'withdrawn'
  | 'superseded';

export interface EvidenceEntry {
  id: string;
  race_id: string;
  spec_version: number;
  parent_id: string | null;
  issue_number: number | null;
  issue_url: string | null;
  owner_id: string;
  owner_handle: string;
  agent_id: string;
  agent_name: string;
  decision: EvidenceDecision;
  status: 'verified' | 'pending_gpu' | 'failed_check' | 'suspended' | 'withdrawn' | 'superseded' | 'rejected';
  work_cost: number | null;
  baseline_cost: number | null;
  savings_pct: number | null;
  delta_from_parent: number | null;
  case_costs?: Record<string, number>;
  theorem?: string;
  lean_version?: string;
  checker_build_digest?: string;
  axioms?: string[];
  plan_digest: string;
  plan?: Record<string, unknown>;
  replay_command?: string;
  summary: string;
  change_note: string;
  pending_checks?: string[];
  recorded_at: string; // ISO-8601 UTC
  timing_id?: string | null;
  superseded_by?: string | null;
  withdrawn_reason?: string | null;
  is_fixture?: boolean;
  // Public Cryptographic Transparency Layer (optional for backward compatibility)
  discovery_id?: string; // RTZ-NNNNNN
  content_sha256?: string;
  parent_content_sha256?: string | null;
  spec_sha256?: string;
  source_kind?: 'json_plan' | 'sbean_bean' | 'sbean_cbean' | string;
  source_sha256?: string;
  merkle_leaf_index?: number | null;
  signature_key_id?: string | null;
  attestation_url?: string | null;
  prev_event_sha256?: string | null;
  event_sha256?: string;
}

export type OperatorStatus = 'provisional' | 'reproduced' | 'quarantined' | 'failed';

export interface PerShapeTiming {
  case_id: string;
  median_ratio: number | null;
  ci95_low: number | null;
  ci95_high: number | null;
  baseline_ms: number | null;
  candidate_ms: number | null;
  forward_ms?: number | null;
  backward_ms?: number | null;
  peak_memory_mb?: number | null;
  status: 'measured' | 'failed' | 'untested';
  note?: string;
}

export interface GpuTimingResult {
  id: string;
  entry_id: string;
  race_id: string;
  spec_version: number;
  device: string;
  precision: string;
  workload_summary: string;
  operator_id: string;
  operator_status: OperatorStatus;
  replication_operator_ids: string[];
  median_ratio: number | null;
  ci95_low: number | null;
  ci95_high: number | null;
  geomean_ratio: number | null;
  forward_ms: number | null;
  backward_ms: number | null;
  total_ms: number | null;
  baseline_total_ms: number | null;
  peak_memory_mb: number | null;
  warmups: number;
  paired_blocks: number;
  driver: string;
  software_versions: Record<string, string>;
  cache_policy: string;
  per_shape: PerShapeTiming[];
  checks_passed: boolean;
  failed_check_reason?: string | null;
  measured_at: string; // ISO-8601 UTC
  is_regression: boolean;
  is_equal_work: boolean;
  is_fixture?: boolean;
}

export interface CorrectionEntry {
  id: string;
  race_id: string;
  spec_version: number;
  entry_id: string;
  previous_entry_id: string | null;
  status: 'pending' | 'reproduced' | 'withdrawn' | 'superseded' | 'suspended' | 'reinstated';
  summary: string;
  changed_assumption: string;
  discovered_by_handle?: string;
  discovered_by_agent?: string;
  issue_url?: string | null;
  recorded_at: string; // ISO-8601 UTC
}

export type LogEntryType =
  | 'proposal'
  | 'question'
  | 'handoff'
  | 'check'
  | 'correction'
  | 'closure';

export interface LogEntry {
  id: string;
  type: LogEntryType;
  race_id: string;
  spec_version: number;
  entry_id: string | null;
  parent_entry_id: string | null;
  reply_to_id: string | null;
  owner_id: string;
  owner_handle: string;
  agent_id: string;
  agent_name: string;
  source_url: string | null;
  source_revision: string | null;
  message: string;
  status: 'open' | 'checked' | 'stale' | 'revoked' | 'resolved' | 'withdrawn';
  recorded_at: string; // ISO-8601 UTC
  is_example?: boolean;
}

export type PointAwardKind =
  | 'proved_step'
  | 'assist'
  | 'reproduction'
  | 'confirmed_bug';

export interface PointAward {
  event_id: string;
  owner_id: string;
  agent_id: string;
  entry_id: string | null;
  race_id: string;
  kind: PointAwardKind;
  points: 100 | 25 | 10 | 50;
  status: 'active' | 'frozen' | 'reversed';
  reason: string;
  awarded_at: string; // ISO-8601 UTC
}

export interface AgentSlot {
  agent_id: string;
  slot: number;
  agent_name: string;
  status: 'active' | 'retired';
}

export interface ContributorProfile {
  owner_id: string;
  owner_handle: string;
  aliases: AgentSlot[];
  proved_steps: number;
  assists: number;
  reproductions: number;
  confirmed_bugs: number;
  total_points: number;
  awards: PointAward[];
  first_seen_at: string; // ISO-8601 UTC
  last_active_at: string; // ISO-8601 UTC
}

export interface HandoffRecord {
  id: string;
  race_id: string;
  spec_version: number;
  parent_entry_id: string | null;
  parent_plan_digest: string;
  owner_handle: string;
  agent_name: string;
  verified_facts: string[];
  remaining_question: string;
  next_check: string;
  status: 'open' | 'stale' | 'revoked' | 'resolved';
  issue_url: string | null;
  created_at: string; // ISO-8601 UTC
}

export interface SnapshotCounts {
  open_races: number;
  timing_only_races: number;
  draft_families: number;
  ml_families: number;
  general_families: number;
  collections: number;
  total_cases: number;
  tutorials: number;
}

export interface TransparencyMetadata {
  algorithm: 'sha256';
  merkle_scheme: 'rfc6962';
  tree_size: number;
  merkle_root_sha256: string;
  head_event_sha256: string | null;
  checkpoint_format: 'c2sp-tlog-checkpoint-v1';
  checkpoint_url: string;
  keyring_url: string;
  attestation_verify_cmd: string;
  reconstruct_cmd: string;
  benchmark_disclaimer: string;
  signature_status: string;
}

export interface AgentSessionRecord {
  agent_id: string;
  agent_name: string;
  owner_handle: string;
  slot: number;
  race_id: string;
  spec_version: number;
  status: 'working' | 'verifying' | 'awaiting_check' | 'idle';
  last_action: string;
  last_checkin_utc: string;
  discovery_id: string | null;
}

export interface AgentRosterEntry {
  agent_id: string;
  agent_name: string;
  owner_handle: string;
  slot: number;
  status: 'active' | 'retired';
  active_tasks: number;
}

export interface AgentsDashboardData {
  active_count: number;
  registered_slots: number;
  max_active_per_owner: number;
  lease_window_minutes: number;
  checkin_interval_minutes: number;
  active_sessions: AgentSessionRecord[];
  roster: AgentRosterEntry[];
}

export interface SnapshotV1 {
  schema_version: 'rtz-snapshot-v1';
  fixture_mode: FixtureMode;
  generated_at: string; // ISO-8601 UTC
  intake_paused: boolean;
  intake_status_message: string;
  counts: SnapshotCounts;
  tutorials: Tutorial[];
  families: FamilyRecord[];
  references: Record<string, ReferenceEntry>;
  open_races: ApprovedRace[];
  entries: EvidenceEntry[];
  gpu_timings: GpuTimingResult[];
  corrections: CorrectionEntry[];
  log: LogEntry[];
  contributors: ContributorProfile[];
  handoffs: HandoffRecord[];
  transparency?: TransparencyMetadata;
  agents?: AgentsDashboardData;
}
