// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Cross-repository contract: rtz-snapshot-v1
 * Exported by race-to-zero-engine into snapshots/public/ (production) and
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

export type MaturityLevel = 0 | 1 | 2 | 3 | 4 | 5;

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

export type SearchSpaceStatus =
  | 'open'
  | 'partially_verifier_limited'
  | 'potentially_verifier_limited'
  | 'verifier_limited'
  | 'formally_optimal'
  | 'globally_optimal'
  | 'closed';

export type HeadroomStatus =
  | 'PROVEN_OPTIMAL'
  | 'VERIFIER_LIMITED'
  | 'POTENTIALLY_VERIFIER_LIMITED'
  | 'HEADROOM_DEMONSTRATED'
  | 'HEADROOM_UNKNOWN';

export type ContractClassification =
  | 'complete_problem'
  | 'mathematical_subproblem'
  | 'scheduling_abstraction'
  | 'microbenchmark'
  | 'tutorial';

export interface ReadinessEntry {
  race_id: string;
  spec_version?: number;
  readiness_status: string;
  activation_status?: string;
  exclusion_reason?: string | null;
  required_repair?: string | null;
  summary?: string | null;
}

export type AuthorshipMode = 'human' | 'ai_assisted' | 'agent';

export interface AuthorshipSummary {
  total_entries: number;
  autonomous_agent_entries: number;
  ai_assisted_entries: number;
  human_entries: number;
  agent_points?: number;
  ai_assisted_points?: number;
  direct_human_points?: number;
}

export interface SaturationSummary {
  assignable_cases?: number;
  open_search_ready?: number;
  search_plateau?: number;
  lower_bound_pending?: number;
  verifier_limited?: number;
  formally_optimal?: number;
  unexplored?: number;
  unexplored_no_record?: number;
  unattempted?: number;
  active_search?: number;
  headroom_demonstrated?: number;
  headroom_unknown?: number;
  unique_verified_discoveries?: number;
  by_state?: Record<string, number>;
}

export interface InventoryHealth {
  tier_counts?: Record<string, number>;
  active_open?: number;
  assignable_cases?: number;
  staged_successors?: number;
  status?: string;
}

export interface EquivalenceGroup {
  group_id: string;
  canonical_race_id?: string | null;
  members: string[];
  shared_structure?: string | null;
  constraint_difference?: string | null;
  note?: string | null;
}

export interface CaseSpec {
  case_id: string;
  shape: Record<string, number | string>;
  search_space_status?: SearchSpaceStatus;
  search_space_note?: string | null;
  bot_eligible?: boolean;
  headroom_status?: HeadroomStatus | string | null;
  headroom_note?: string | null;
  lower_bound?: number | null;
  lower_bound_status?: LowerBoundStatus | string | null;
  lower_bound_theorem?: string | null;
  difficulty_tier?: number | null;
  difficulty?: DifficultyLevel | string | null;
  incumbent_provenance?: string | null;
  lower_bound_steps?: LowerBoundStep[] | null;
  saturation_flags?: string[];
  equivalence_group_id?: string | null;
}

export interface NumericalContract {
  model: string;
  exact_arithmetic: boolean;
  error_bound: string;
  notes?: string;
}

export interface ResourceLimits {
  max_sbean_bytes: number;
  max_sbean_lines: number;
  max_nesting_depth: number;
  max_ast_nodes: number;
  max_capsule_stages: number;
  max_expanded_ops: number;
  max_tensor_elements: number;
  max_intermediate_bytes: number;
  max_loop_trip_count: number;
  max_emitted_code_bytes: number;
  max_exec_seconds: number;
}

export interface CostMetricSpec {
  unit: string | null;
  direction: string;
  timing_only: boolean;
  description: string;
}

export interface VerificationRequirements {
  dimensions: string[];
  applicable_dimensions: string[];
  semantic_verifier_status: string;
  lean_checker_module: string | null;
  unproved_obligations: string[];
}

export interface BenchmarkRequirements {
  required_for_record: boolean;
  required_for_reproduced_gain: boolean;
  timing_only: boolean;
  protocol: string;
  requires_fresh_confirmation: boolean;
  requires_independent_replication: boolean;
}

export interface FamilyContract {
  race_id: string;
  spec_version: number;
  activation_status: string;
  domain: string;
  family: string;
  title: string;
  phase: string;
  accepted_kinds: string[];
  accepted_kinds_rationale: string;
  requires_backward: boolean;
  backward_rationale: string;
  required_inputs: string[];
  required_outputs: string[];
  required_gradients: string[];
  numerical_contract: NumericalContract;
  resource_limits: ResourceLimits;
  cost_metric: CostMetricSpec;
  verification_requirements: VerificationRequirements;
  benchmark_requirements: BenchmarkRequirements;
}

export interface PackageExampleSbean {
  name: string;
  path: string;
  sha256: string;
}

export interface PackageInfo {
  has_package: boolean;
  version?: string | null;
  public_base_path?: string | null;
  reference_sbean_path?: string | null;
  reference_sbean_sha256?: string | null;
  baseline_sbean_path?: string | null;
  baseline_sbean_sha256?: string | null;
  cases_json_path?: string | null;
  cases_json_sha256?: string | null;
  readme_path?: string | null;
  readme_sha256?: string | null;
  example_sbeans?: PackageExampleSbean[];
  reference_sbean_text?: string | null;
  baseline_sbean_text?: string | null;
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
  contract?: FamilyContract;
  maturity_level?: MaturityLevel;
  maturity_label?: string;
  missing_primitives?: string[];
  package_info?: PackageInfo;
  search_space_status?: SearchSpaceStatus;
  search_space_note?: string | null;
  headroom_status?: HeadroomStatus | string | null;
  headroom_note?: string | null;
  contract_classification?: ContractClassification | string | null;
  executable_scope_note?: string | null;
  readiness_status?: string | null;
  exclusion_reason?: string | null;
  required_repair?: string | null;
}

export type DifficultyLevel =
  | 'INTRODUCTORY'
  | 'INTERMEDIATE'
  | 'ADVANCED'
  | 'EXPERT'
  | 'FRONTIER'
  | 'OPEN_RESEARCH';

export interface LowerBoundStep {
  id?: string;
  bound: number;
  recorded_at?: string | null;
  label?: string | null;
  owner_handle?: string | null;
  agent_name?: string | null;
  authorship_mode?: AuthorshipMode | string | null;
  theorem?: string | null;
  strategy?: string | null;
  entry_id?: string | null;
  status?: 'verified' | 'suspended' | 'withdrawn' | 'quarantined' | string;
}

export interface LowerBoundEntry {
  id: string;
  race_id: string;
  spec_version: number;
  case_id?: string | null;
  bound: number;
  previous_bound?: number | null;
  strategy?: string | null;
  theorem?: string | null;
  owner_id?: string | null;
  owner_handle: string;
  agent_id?: string | null;
  agent_name?: string | null;
  authorship_mode?: AuthorshipMode | string | null;
  status: 'verified' | 'failed_check' | 'suspended' | 'withdrawn' | 'quarantined' | string;
  recorded_at?: string | null;
  is_shipped_reference?: boolean;
  entry_url?: string | null;
}

export interface GeneralisationEntry {
  id: string;
  race_id?: string | null;
  title: string;
  score: number | null;
  metric_unit?: string | null;
  held_out_cases?: number | null;
  owner_id?: string | null;
  owner_handle: string;
  agent_id?: string | null;
  agent_name?: string | null;
  authorship_mode?: AuthorshipMode | string | null;
  status: 'verified' | 'staged' | 'pending' | 'rejected' | 'withdrawn' | string;
  recorded_at?: string | null;
}

export interface CaseIncumbentSummary {
  cost: number;
  incumbent_cost?: number;
  baseline_cost: number;
  reference_cost?: number | null;
  savings_pct: number;
  source: 'competitive_record' | 'verified_reference' | 'frozen_baseline';
  entry_id: string | null;
  search_space_status?: SearchSpaceStatus;
  search_space_note?: string | null;
  bot_eligible?: boolean;
  headroom_status?: HeadroomStatus | string | null;
  headroom_note?: string | null;
  lower_bound?: number | null;
  verified_lower_bound?: number | null;
  remaining_provable_gap?: number | null;
  optimality_gap_pct?: number | null;
  historical_improvement_vs_baseline?: number | null;
  historical_improvement_vs_reference?: number | null;
  remaining_headroom_status?: 'proven_optimal' | 'bounded_gap' | 'unbounded_open' | string | null;
  lower_bound_status?: LowerBoundStatus | string | null;
  lower_bound_theorem?: string | null;
  difficulty_tier?: number | null;
  difficulty?: DifficultyLevel | string | null;
  incumbent_provenance?: string | null;
  lower_bound_steps?: LowerBoundStep[] | null;
  saturation_flags?: string[];
  equivalence_group_id?: string | null;
}

export type RaceLifecycleState = 'draft' | 'open' | 'optimal' | 'closed' | 'quarantined';
export type LowerBoundStatus = 'unknown' | 'proved' | 'quarantined';

export interface SolvedArchiveHistoryPoint {
  label: string;
  cost: number;
  kind: 'baseline' | 'upper_bound' | 'lower_bound' | 'optimal';
  owner_handle?: string;
  recorded_at?: string;
}

export interface SolvedArchiveRecord {
  id: string;
  race_id: string;
  spec_version: number;
  title: string;
  work_unit: string | null;
  baseline_cost: number | null;
  optimal_cost: number;
  lower_bound: number;
  optimality_gap_pct: number;
  lifecycle_state: RaceLifecycleState;
  is_shipped_reference?: boolean;
  solution_discoverer?: string | null;
  optimality_prover?: string | null;
  race_closer?: string | null;
  upper_entry_id?: string | null;
  lower_bound_entry_id?: string | null;
  theorem?: string | null;
  lean_version?: string | null;
  axioms?: string[];
  replay_command?: string | null;
  closed_at?: string | null;
  summary?: string;
  history?: SolvedArchiveHistoryPoint[];
  cases?: CaseSpec[];
  package_info?: PackageInfo;
  headroom_status?: HeadroomStatus | string | null;
  contract_classification?: ContractClassification | string | null;
  executable_scope_note?: string | null;
  reference_attribution?: string | null;
  lower_bound_theorem?: string | null;
  lower_bound_axioms?: string[];
  lower_bound_replay_command?: string | null;
}

export interface ApprovedRace {
  id: string;
  spec_version: number;
  title: string;
  family: string;
  status: Extract<FamilyStatus, 'open' | 'timing_only' | 'in_review' | 'retired'>;
  lifecycle_state?: RaceLifecycleState;
  lower_bound?: number | null;
  lower_bound_status?: LowerBoundStatus;
  optimality_gap_pct?: number | null;
  solution_discoverer?: string | null;
  optimality_prover?: string | null;
  race_closer?: string | null;
  closed_at?: string | null;
  quarantine_reason?: string | null;
  summary: string;
  work_unit: string | null;
  baseline_cost: number | null;
  baseline_plan: Record<string, unknown> | null;
  case_baselines?: Record<string, number>;
  case_reference_incumbents?: Record<string, number>;
  reference_total_cost?: number;
  reference_points?: number;
  case_incumbents?: Record<string, CaseIncumbentSummary>;
  search_space_status?: SearchSpaceStatus;
  search_space_note?: string | null;
  headroom_status?: HeadroomStatus | string | null;
  headroom_note?: string | null;
  contract_classification?: ContractClassification | string | null;
  executable_scope_note?: string | null;
  lower_bound_theorem?: string | null;
  lower_bound_axioms?: string[];
  lower_bound_replay_command?: string | null;
  package_info?: PackageInfo;
  bot_eligible?: boolean;
  assignable_case_ids?: string[];
  aggregate_incumbent_cost?: number;
  aggregate_savings_pct?: number;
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
  source?: 'primary' | 'classical' | 'ml_frontier';
  checker_family?: string;
  lean_module?: string;
  lean_theorem?: string;
  alg_block?: string;
  alg_submode?: string | null;
  scope_disclaimer?: string | null;
  difficulty_tier?: number | null;
  difficulty?: DifficultyLevel | string | null;
  incumbent_provenance?: string | null;
  lower_bound_steps?: LowerBoundStep[] | null;
  saturation_flags?: string[];
  equivalence_group_id?: string | null;
  milestone?: string | null;
  opened_in_milestone?: number | string | null;
  discovery_level?: string | null;
  is_unattempted?: boolean;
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
  agent_id?: string | null;
  agent_name?: string | null;
  authorship_mode?: 'human' | 'ai_assisted' | 'agent';
  decision: EvidenceDecision;
  status: 'verified' | 'failed_check' | 'suspended' | 'withdrawn' | 'superseded' | 'rejected';
  formal_status?: 'verified' | 'suspended' | 'withdrawn' | 'failed_check';
  performance_evidence?: 'T0' | 'T1' | 'T2' | 'T3';
  gpu_benchmarking?: string;
  work_cost: number | null;
  baseline_cost: number | null;
  case_id?: string | null;
  case_baseline_cost?: number | null;
  all_cases_present?: boolean;
  entry_kind?: 'upper_bound' | 'lower_bound';
  lower_bound_strategy?: string | null;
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
  discovery_id?: string;
  content_sha256?: string;
  parent_content_sha256?: string | null;
  spec_sha256?: string;
  source_sha256?: string;
  merkle_leaf_index?: number;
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

export type CorrectionLifecycleStatus =
  | 'requested'
  | 'pending_verification'
  | 'rejected'
  | 'successfully_revalidated'
  | 'reinstated'
  | 'withdrawn'
  | 'suspended';

export interface CorrectionEntry {
  id: string;
  race_id: string;
  spec_version: number;
  entry_id: string;
  previous_entry_id: string | null;
  status: CorrectionLifecycleStatus | 'pending' | 'reproduced' | 'superseded';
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
  agent_id?: string | null;
  agent_name?: string | null;
  authorship_mode?: 'human' | 'ai_assisted' | 'agent';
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
  authorship_mode?: AuthorshipMode | string | null;
}

export interface AgentSlot {
  agent_id: string;
  slot: number;
  agent_name: string;
  status: 'active' | 'retired';
}

export interface AgentBreakdownEntry {
  agent_id: string;
  agent_name: string;
  slot: number;
  total_points: number;
  proved_steps?: number;
  assists?: number;
  reproductions?: number;
  confirmed_bugs?: number;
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
  direct_human_points?: number;
  ai_assisted_points?: number;
  agent_points?: number;
  agent_breakdown?: AgentBreakdownEntry[];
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
  agent_name?: string | null;
  authorship_mode?: 'human' | 'ai_assisted' | 'agent';
  verified_facts: string[];
  remaining_question: string;
  next_check: string;
  status: 'open' | 'stale' | 'revoked' | 'resolved';
  issue_url: string | null;
  created_at: string; // ISO-8601 UTC
}

export interface ActiveAgentSession {
  session_id?: string;
  agent_id?: string;
  agent_name?: string | null;
  authorship_mode?: 'human' | 'ai_assisted' | 'agent';
  owner_id?: string;
  owner_handle: string;
  race_id: string;
  spec_version?: number;
  status: string;
  last_checkin_at?: string;
  expires_at?: string;
  discovery_id?: string | null;
}

export interface AgentsSummary {
  active_count: number;
  registered_slots: number;
  max_active_per_owner: number;
  lease_window_minutes: number;
  checkin_interval_minutes: number;
  active_sessions: ActiveAgentSession[];
  roster: AgentSlot[];
}

export interface TransparencySummary {
  algorithm: string;
  merkle_scheme: string;
  tree_size: number;
  merkle_root_sha256: string;
  head_event_sha256: string | null;
  checkpoint_format: string;
  checkpoint_url: string;
  keyring_url: string;
  attestation_verify_cmd: string;
  reconstruct_cmd: string;
  benchmark_disclaimer: string;
  signature_status: 'unsigned_genesis' | 'signed_verified' | string;
}

export interface VerificationDimensionEntry {
  status: string;
  label?: string;
  method?: string;
  evidence?: string;
  detail?: string;
}

export type VerificationDimensionsMap = Record<string, VerificationDimensionEntry>;

export type SaturationState =
  | 'UNEXPLORED'
  | 'ACTIVE_SEARCH'
  | 'HEADROOM_DEMONSTRATED'
  | 'HEADROOM_UNKNOWN'
  | 'SEARCH_PLATEAU'
  | 'LOWER_BOUND_PENDING'
  | 'COMPUTATIONALLY_EXHAUSTED'
  | 'VERIFIER_LIMITED'
  | 'PROVEN_OPTIMAL';

export interface TaskIndexEntry {
  race_id: string;
  spec_version: number;
  case_id?: string;
  task_id?: string;
  checker_family?: string;
  difficulty_tier?: number | null;
  activation_status?: string;
  status?: string;
  domain: string;
  family: string;
  accepted_kinds?: string[];
  requires_backward?: boolean;
  timing_only?: boolean;
  case_count?: number;
  saturation_state?: SaturationState;
  headroom_status?: string;
  headroom_note?: string | null;
  headroom_score?: number;
  baseline_cost?: number | null;
  reference_cost?: number | null;
  incumbent_cost?: number | null;
  verified_lower_bound?: number | null;
  remaining_provable_gap?: number | null;
  optimality_gap_pct?: number | null;
  historical_improvement_vs_reference?: number | null;
  remaining_headroom_status?: string | null;
  unique_verified_discoveries?: number;
  prior_unsuccessful_attempts?: number | null;
  recent_activity_count?: number | null;
  bot_eligible?: boolean;
  agent_txt_path?: string;
}

export type DiverseAssignmentCohort =
  | 'first_record_opportunities'
  | 'record_improvements'
  | 'frontier_research'
  | 'optimality_and_lower_bounds';

export interface DiverseRecommendationItem {
  task_id: string;
  race_id: string;
  case_id: string;
  spec_version: number;
  checker_family: string;
  family: string;
  domain: string;
  headroom_status: string;
  saturation_state: string;
  difficulty_tier?: number | null;
  unique_verified_discoveries: number;
  baseline_cost?: number | null;
  incumbent_cost?: number | null;
  verified_lower_bound?: number | null;
  remaining_provable_gap?: number | null;
  optimality_gap_pct?: number | null;
  prior_unsuccessful_attempts?: number | null;
  recent_activity_count?: number | null;
  attempt_telemetry: 'unknown' | 'observed' | string;
  cohort: DiverseAssignmentCohort | string;
  reason?: string;
  recommended_mode?: string;
  formal_optimality_claimed?: boolean;
}

export interface DiverseFamilyCoverage {
  total_eligible_cases: number;
  total_eligible_families: number;
  distinct_families_in_rotation: number;
  max_per_family: number;
  per_family_cap?: number;
  rotation_family_counts?: Record<string, number>;
  eligible_family_counts?: Record<string, number>;
  attempt_telemetry_policy: 'missing_treated_as_unknown' | string;
  inactivity_is_never_formal_optimality?: boolean;
}

export interface DiverseRecommendations {
  schema_version: string;
  generated_at: string;
  rotation_epoch: number;
  first_record_opportunities: DiverseRecommendationItem[];
  record_improvements: DiverseRecommendationItem[];
  frontier_research: DiverseRecommendationItem[];
  optimality_and_lower_bounds: DiverseRecommendationItem[];
  balanced_rotation: DiverseRecommendationItem[];
  family_coverage: DiverseFamilyCoverage;
}

export interface TaskIndex {
  schema_version: string;
  generated_at: string;
  snapshot_sha256: string;
  source_fixture_mode: string;
  intake_paused: boolean;
  tasks: TaskIndexEntry[];
  diverse_recommendations?: DiverseRecommendations;
}

export interface OptimiserLevel {
  level: number;
  name: string;
  artifact_kind: string;
  record_rule: string;
}

export interface ReferenceOptimiser {
  name: string;
  family: string;
  supported_spaces: string[];
  requires_population: boolean;
  requires_gradients: boolean;
  supports_batch: boolean;
  supports_checkpoint: boolean;
  availability: string;
  compute_notes: string;
  is_fallback: boolean;
}

export interface RsiAlphaRace {
  race_id: string;
  spec_version: number;
  title: string;
  category: string;
  space_types: string[];
  description: string;
  cost_metric: string;
  tracks: string[];
  is_proxy: boolean;
  proxy_disclaimer?: string;
  status: string;
}

export interface OptimiserEfficiencyPoint {
  recorded_at?: string;
  optimiser_id: string;
  race_id?: string;
  mean_nauc: number;
  nauc_per_second?: number | null;
  classification?: string | null;
  advances_incumbent?: boolean;
  incumbent_id?: string | null;
  incumbent_mean_nauc?: number | null;
  delta_vs_incumbent?: number | null;
  paired_delta_ci95?: [number, number] | null;
  total_evals_consumed?: number | null;
  pr_number?: number | null;
  owner_handle?: string | null;
  agent_name?: string | null;
}

export interface ComputeEfficiencyMilestone {
  label?: string;
  factor: number;
  status: 'achieved' | 'not_yet_achieved' | 'unmeasured' | string;
  measured_factor?: number | null;
  optimiser_id?: string | null;
  race_id?: string | null;
  basis?: string | null;
}

export interface RecursiveGenerationEntry {
  optimiser_id: string;
  generation: number;
  parent_id?: string | null;
  discovered_by?: string | null;
  classification?: string | null;
  advances_incumbent?: boolean;
  confirmation_nauc?: number | null;
  control_confirmation_nauc?: number | null;
  outer_evals_used?: number;
  inner_evals_used?: number;
  verdict?: string | null;
  recorded_at?: string | null;
}

export interface VerifiedDiscoveryEnabled {
  entry_id: string;
  race_id: string;
  case_id?: string | null;
  optimiser_id: string;
  work_cost: number | null;
  owner_handle?: string | null;
  recorded_at?: string | null;
}

export interface RealRtzTransferPairedDelta {
  mean_delta_nauc?: number | null;
  ci95_low?: number | null;
  ci95_high?: number | null;
  cohens_d?: number | null;
  n_pairs?: number | null;
}

export interface RealRtzTransferSummary {
  suite_digest?: string | null;
  tasks?: string[] | Record<string, unknown>[];
  budget_evals?: number | null;
  gen0_mean_nauc?: number | null;
  gen_final_mean_nauc?: number | null;
  delta_mean_nauc?: number | null;
  paired_delta?: RealRtzTransferPairedDelta | null;
  per_task_gen0?: Record<string, number | null>;
  per_task_gen_final?: Record<string, number | null>;
  note?: string | null;
}

export interface ResearchCampaignPoolIntegrity {
  disjoint?: boolean | null;
  dev_count?: number | null;
  validation_count?: number | null;
  confirmation_count?: number | null;
  dev_digest?: string | null;
  validation_digest?: string | null;
  confirmation_digest?: string | null;
}

export interface ResearchCampaignGeneration {
  generation: number;
  label?: string | null;
  canonical_sha256?: string | null;
  candidate_sha256?: string | null;
  parent_sha256?: string | null;
  discovered_by?: string | null;
  selection_decision?: string | null;
  candidate_dev_nauc?: number | null;
  val_mean_nauc?: number | null;
  confirmation_nauc?: number | null;
  outer_evals_used?: number | null;
  inner_evals_used?: number | null;
  wall_seconds?: number | null;
}

export interface ResearchCampaignConfirmationResult {
  label?: string | null;
  n_pairs?: number | null;
  mean_nauc?: number | null;
  median_nauc?: number | null;
  ci95?: [number, number] | null;
  mean_overhead_s?: number | null;
  total_evals?: number | null;
  total_wall_seconds?: number | null;
  per_family_nauc?: Record<string, number | null>;
}

export interface ResearchCampaignPairedComparison {
  comparison?: string | null;
  n_pairs?: number | null;
  mean_delta?: number | null;
  ci95_low?: number | null;
  ci95_high?: number | null;
  cohens_d?: number | null;
  wins?: number | null;
  ties?: number | null;
  losses?: number | null;
}

export interface ResearchCampaignFactorialEntry {
  label?: string | null;
  factor?: string | null;
  mean_delta?: number | null;
  ci95_low?: number | null;
  ci95_high?: number | null;
  ci95?: [number, number] | null;
  cohens_d?: number | null;
  n_pairs?: number | null;
  verdict?: string | null;
}

export interface ResearchCampaignComputeExpenditure {
  recursive_outer_evals?: number | null;
  recursive_inner_evals?: number | null;
  fixed_g0_outer_evals?: number | null;
  fixed_g0_inner_evals?: number | null;
  random_outer_evals?: number | null;
  random_inner_evals?: number | null;
  wall_seconds_total?: number | null;
}

export interface ResearchCampaignRecord {
  campaign_id?: string | null;
  title?: string | null;
  schema_version?: string | null;
  suite_revision?: string | null;
  generated_at_utc?: string | null;
  verdict?: string | null;
  wall_seconds_total?: number | null;
  non_production?: boolean | null;
  pool_integrity?: ResearchCampaignPoolIntegrity | null;
  generations?: ResearchCampaignGeneration[];
  untouched_confirmation_results?:
    | Record<string, ResearchCampaignConfirmationResult>
    | ResearchCampaignConfirmationResult[];
  paired_comparisons?:
    | Record<string, ResearchCampaignPairedComparison>
    | ResearchCampaignPairedComparison[];
  factorial_2x2?:
    | Record<string, ResearchCampaignFactorialEntry>
    | ResearchCampaignFactorialEntry[];
  factorial_deltas?:
    | Record<string, ResearchCampaignFactorialEntry>
    | ResearchCampaignFactorialEntry[];
  compute_expenditure?: ResearchCampaignComputeExpenditure | null;
  note?: string | null;
}

export interface OptimiserDiscoverySummary {
  fixture_mode: FixtureMode;
  banner: string | null;
  disclaimer: string;
  submission_format?: string;
  races?: RsiAlphaRace[];
  levels: OptimiserLevel[];
  reference_optimisers: ReferenceOptimiser[];
  reference_benchmarks?: Record<string, unknown> | null;
  recursive_experiment_summary?: (Record<string, unknown> & {
    real_rtz_transfer?: RealRtzTransferSummary | null;
  }) | null;
  research_campaigns?: ResearchCampaignRecord[];
  compute_efficiency_milestones?: ComputeEfficiencyMilestone[];
  discoveries: Record<string, unknown>[];
  confirmed_records?: Record<string, unknown>[];
  archived_candidates?: Record<string, unknown>[];
  confirmed_incumbents?: Record<string, Record<string, unknown>>;
  convergence_curves: Record<string, unknown>[];
  efficiency_over_time?: OptimiserEfficiencyPoint[];
  recursive_generations?: RecursiveGenerationEntry[];
  verified_discoveries_enabled?: VerifiedDiscoveryEnabled[];
  lineage: {
    nodes: Record<string, unknown>[];
    edges: Record<string, unknown>[];
  };
}

export interface PerformanceTierLegend {
  level: string;
  label: string;
  meaning: string;
}

export interface PerformanceEvidenceSummary {
  fixture_mode: FixtureMode;
  banner: string | null;
  protocol_version: string;
  disclaimer: string;
  levels_legend: PerformanceTierLegend[];
  entries: Record<string, unknown>[];
  hardware_boards: Record<string, unknown>[];
  scenarios_summary: Record<string, unknown>;
}

export interface CoverageSummary {
  schema_version: string;
  family_count: number;
  total_case_count: number;
  by_level: Record<string, number>;
  by_domain: Record<string, Record<string, number>>;
  counts: Record<string, number>;
}

export interface FamilyAliasEntry {
  display_aliases: string[];
  search_tokens: string[];
  scope_label: 'full' | 'partial' | string;
  partial_note: string | null;
  related_classical_ids: string[];
}

export interface FamilyAliasesMap {
  schema_version: string;
  aliases: Record<string, FamilyAliasEntry>;
}

export type ClassicalEvaluationTrack =
  | 'exact_proved_work'
  | 'approximate_proved_bound'
  | 'quality_at_fixed_budget'
  | 'timing_only'
  | string;

export interface ClassicalOverlap {
  family_id: string;
  relationship: string;
  note: string;
}

export interface ClassicalProposal {
  id: string;
  area_id: string;
  area: string;
  title: string;
  starting_methods: string[];
  search_aliases: string[];
  check_summary: string;
  proposed_work_unit: string | null;
  evaluation_track: ClassicalEvaluationTrack;
  publication: string;
  official_race_id: string | null;
  record_enabled: boolean;
  dispatch_enabled: boolean;
  overlaps_existing_families: ClassicalOverlap[];
  bean_expressibility: string;
  missing_bean_primitives: string[];
  pilot: boolean;
  pilot_package_path: string | null;
  research_queue: boolean;
  status: string;
  notes?: string;
  readiness_status?: string | null;
  exclusion_reason?: string | null;
  required_repair?: string | null;
}

export interface ClassicalAreaSummary {
  area_id: string;
  name: string;
  proposal_ids: string[];
}

export interface ClassicalBacklog {
  schema_version: string;
  title: string;
  proposal_count: number;
  area_count: number;
  pilot_ids: string[];
  research_queue_ids: string[];
  areas: ClassicalAreaSummary[];
  proposals: ClassicalProposal[];
}

export interface ExpansionSummary {
  schema_version: string;
  catalogue_file: string;
  catalogue_sha256: string;
  total_proposal_ids: number;
  unique_canonical_count: number;
  duplicate_count: number;
  backward_contracts: number;
  counts?: Record<string, Record<string, number>>;
}

export interface ExpansionProposal {
  proposal_id: string;
  canonical_key: string;
  duplicate_of: string | null;
  source_list: string;
  domain: string;
  area: string;
  title: string;
  priority: string;
  disposition: string;
  owner: string;
  rationale: string;
  related_existing_ids: string[];
  aliases: string[];
  evaluation_track: ClassicalEvaluationTrack;
  phases: string[];
  bean_expressibility: string;
  missing_dependencies: string[];
  pilot_module: string | null;
  maturity_level: number;
  test_evidence_status: string;
  publication: string;
  record_enabled: boolean;
  dispatch_enabled: boolean;
}

export interface ExpansionDedupPair {
  canonical_id: string;
  duplicate_id: string;
  reason: string;
}

export interface CoverageMatrixPhaseCell {
  status: string;
  linked_ids: string[];
  evidence: string;
}

export interface CoverageMatrixRow {
  model_family: string;
  phases: Record<string, CoverageMatrixPhaseCell>;
}

export interface OrientationGapArea {
  area: string;
  orientation_count: number;
  current_existing_or_proposed: string;
  note: string;
}

export interface ExpansionCatalogue {
  schema_version: string;
  proposal_map: {
    schema_version: string;
    title: string;
    total_proposal_ids: number;
    unique_canonical_count: number;
    duplicate_count: number;
    pilot_canonical_ids: string[];
    deduplication_pairs: ExpansionDedupPair[];
    counts: Record<string, Record<string, number>>;
    proposals: ExpansionProposal[];
  };
  coverage_audit: {
    schema_version: string;
    baseline?: Record<string, unknown>;
    phases: string[];
    model_family_matrix: CoverageMatrixRow[];
    external_references?: Array<{ name: string; url?: string; licence?: string; scope?: string }>;
    orientation_gaps: {
      label: string;
      target_orientation_total: number;
      areas: OrientationGapArea[];
    };
  };
}

export interface MlFrontierImpactArea {
  key: string;
  label: string;
  description: string;
  primary_family_count: number;
  total_related_family_count?: number;
  wave_a_open_ids: string[];
  wave_b_open_ids?: string[];
}

export interface MlFrontierDomain {
  domain_key: string;
  label: string;
  priority: string;
  range: string;
  count: number;
}

export interface MlFrontierMultiObjectiveMetrics {
  primary: string;
  secondary?: string[];
}

export type MlFrontierFamilyStatus = 'open' | 'needs_new_verifier' | 'research_draft' | string;

export interface MlFrontierFamily {
  ml_id: string;
  number: number;
  priority: string;
  wave: string;
  domain_key: string;
  impact_area: string;
  secondary_impact_areas?: string[];
  title: string;
  why_it_matters: string;
  status: MlFrontierFamilyStatus;
  verifier_family: string;
  needed_verifier_semantics?: string | null;
  existing_related_races?: string[];
  difficulty_tiers?: string[];
  discovery_levels?: string[];
  contract_classification?: ContractClassification | string | null;
  baseline_methods?: string[];
  multi_objective_metrics?: MlFrontierMultiObjectiveMetrics;
}

export interface MlFrontierRoadmap {
  schema_version: 'rtz-ml-frontier-roadmap-v1' | string;
  generated_by?: string;
  title?: string;
  invariant_note?: string;
  total_families: number;
  wave_a_open_count: number;
  wave_a_open_ids: string[];
  wave_b_open_count?: number;
  wave_b_open_ids?: string[];
  ml_frontier_open_count?: number;
  ml_frontier_open_ids?: string[];
  counts_by_status: Record<string, number>;
  counts_by_priority?: Record<string, number>;
  counts_by_wave?: Record<string, number>;
  counts_by_verifier_family?: Record<string, number>;
  impact_areas: MlFrontierImpactArea[];
  domains: MlFrontierDomain[];
  families: MlFrontierFamily[];
}

export interface SnapshotCounts {
  open_races: number;
  primary_families_total?: number;
  primary_open_families?: number;
  primary_draft_families?: number;
  primary_open_races?: number;
  classical_proposals_total?: number;
  classical_open_families?: number;
  classical_open_races?: number;
  classical_draft_proposals?: number;
  ml_frontier_open_count?: number;
  ml_frontier_open_families?: number;
  ml_frontier_total_families?: number;
  ml_frontier_roadmap_families?: number;
  ml_frontier_gen2_families?: number;
  open_competitive_cases?: number;
  solved_challenges?: number;
  formally_optimal_cases?: number;
  assignable_cases?: number;
  raw_catalogue_entries?: number;
  total_historical_races?: number;
  total_historical_cases?: number;
  archived_optimal_races?: number;
  open_cases_with_verified_record?: number;
  open_cases_pending_only?: number | null;
  open_cases_unattempted?: number | null;
  historical_discovery_bearing_races?: number;
  active_discovery_bearing_races?: number;
  historical_verified_discoveries?: number;
  verifier_limited_cases?: number;
  potentially_verifier_limited_cases?: number;
  aliases?: number;
  timing_only_races: number;
  draft_families: number;
  ml_families: number;
  general_families: number;
  collections: number;
  total_cases: number;
  tutorials: number;
}

export interface DiscussionCategory {
  slug: string;
  name: string;
  description: string;
  layer: 'PUBLIC_DISCUSSION' | 'STRUCTURED_HANDOFF' | string;
  allow_execution_triggers: boolean;
}

export interface ModerationCapacityTier {
  active_contributors: number;
  tier: string;
  estimated_posts_per_day: number;
  flagged_items_per_day: number;
  moderator_review_hours_per_day: number;
  recommended_moderator_headcount: number;
  rate_limits: {
    new_threads_per_user_day: number;
    comments_per_user_hour: number;
  };
  auto_llm_acceptance: boolean;
  moderator_scientific_authority: boolean;
}

export interface CommunityThreadRecord {
  race_id?: string;
  spec_version?: number;
  title?: string;
  discussion_node_id?: string | null;
  number?: number | null;
  url?: string | null;
  category?: string | null;
  desired_category_slug?: string | null;
  actual_category_slug?: string | null;
  status?: string;
  comment_count?: number;
  updated_utc?: string | null;
}

export interface CommunityActivityItem {
  id?: string;
  race_id?: string | null;
  case_id?: string | null;
  issue_number?: number | null;
  issue_url?: string | null;
  title?: string;
  summary?: string;
  body_excerpt?: string;
  body_preview?: string;
  author_display?: string;
  author_label?: string;
  author_handle?: string;
  owner_handle?: string;
  bird_name?: string | null;
  tag?: string | null;
  category?: string;
  url?: string | null;
  created_utc?: string | null;
  updated_utc?: string | null;
  recorded_at?: string | null;
  kind?: string;
}

export interface ResearchIssueRecord {
  race_id: string;
  spec_version: number;
  case_id?: string | null;
  issue_node_id?: string | null;
  issue_number?: number | null;
  number?: number | null;
  url?: string | null;
  title?: string;
  status?: string;
  comment_count?: number;
  updated_utc?: string | null;
}

export interface ResearchIssuesSummary {
  last_synced_utc?: string | null;
  issues?: ResearchIssueRecord[];
  recent_activity?: CommunityActivityItem[];
}

export interface CommunitySummary {
  discussions_enabled: boolean;
  requires_founder_authorisation: boolean;
  repository: string;
  issues_url?: string;
  discussions_url?: string;
  security_reporting_channel: string;
  thread_naming_pattern: string;
  discussion_categories: DiscussionCategory[];
  contribution_kinds: string[];
  moderation_capacity: ModerationCapacityTier[];
  community_handoffs: Array<Record<string, unknown>>;
  last_synced_utc?: string | null;
  live_activity_synced_utc?: string | null;
  moderation_state?: string | null;
  moderation_last_scan_utc?: string | null;
  moderation_coverage_complete?: boolean | null;
  safety_state_unavailable?: boolean;
  welcome_discussion?: CommunityActivityItem | null;
  race_threads?: CommunityThreadRecord[];
  recent_activity?: CommunityActivityItem[];
  research_issues?: ResearchIssuesSummary;
  handoffs?: CommunityActivityItem[];
  open_questions?: CommunityActivityItem[];
  negative_results?: CommunityActivityItem[];
  reproduction_requests?: CommunityActivityItem[];
}

export interface ContinuityMirrorSlot {
  id: string;
  role: string;
  status: string;
  url: string | null;
  auto_trust_on_primary_outage: boolean;
}

export interface ContinuityLeanToolchains {
  active_checker_toolchain: string;
  bean_strict_v1_toolchain: string;
  silent_migration_allowed: boolean;
}

export interface ContinuityLicenceSummary {
  total_registry_refs: number;
  gm_citing_families: number;
  gm_clearance: string;
  qualified_human_legal_reviews_completed: number;
}

export interface ContinuitySummary {
  canonical_project_id: string;
  canonical_origin: string;
  legacy_origin: string;
  manifest_path: string;
  signature_status: 'unsigned_genesis' | 'signed_verified' | string;
  provisioned_key_count: number;
  witnessed_by_external: boolean;
  auto_trust_on_primary_outage: boolean;
  mirrors: ContinuityMirrorSlot[];
  lean_toolchains: ContinuityLeanToolchains;
  licence_summary: ContinuityLicenceSummary;
  domain_loss_policy: string;
  verify_cmd: string;
  reconstruct_cmd: string;
}

export type CapabilityStatus =
  | 'available_locally'
  | 'awaiting_explicit_release_authorisation'
  | 'awaiting_infrastructure'
  | 'awaiting_implementation'
  | 'research_only'
  | 'disabled_by_policy';

export interface CapabilityEntry {
  status: CapabilityStatus | string;
  enabled_in_production: boolean;
  available_locally: boolean;
  gpu_required: boolean;
  dev_fixtures_isolated?: boolean;
  summary: string;
  blockers?: string[];
  future_release_note?: string;
}

export interface PublicNotices {
  public_summary: string;
  gpu_notice: string;
  rsi_notice: string;
  cpu_accessibility_tagline: string;
}

export interface CapabilitiesV1 {
  schema_version: 'rtz-capabilities-v1';
  effective_utc: string;
  governance_mode?: 'bootstrap_founder_governed' | 'established_decentralised' | string;
  target_governance_mode?: 'established_decentralised' | string;
  launch_profile: 'cpu_first_lean' | string;
  gpu_required: boolean;
  autonomous_production_promotion_allowed: boolean;
  public_notices: PublicNotices;
  capabilities: {
    static_website_launch?: CapabilityEntry;
    cpu_discovery?: CapabilityEntry;
    lean_verification?: CapabilityEntry;
    cpu_proof_reproduction?: CapabilityEntry;
    competitive_submission?: CapabilityEntry;
    competitive_scoring?: CapabilityEntry;
    gpu_benchmarking?: CapabilityEntry;
    optimiser_research?: CapabilityEntry;
    autonomous_optimiser_promotion?: CapabilityEntry;
    [key: string]: CapabilityEntry | undefined;
  };
}

export interface SnapshotV1 {
  schema_version: 'rtz-snapshot-v1';
  fixture_mode: FixtureMode;
  generated_at: string; // ISO-8601 UTC
  last_scientific_record_utc?: string | null;
  last_synced_utc?: string | null;
  intake_paused: boolean;
  intake_status_message: string;
  counts: SnapshotCounts;
  tutorials: Tutorial[];
  families: FamilyRecord[];
  references: Record<string, ReferenceEntry>;
  open_races: ApprovedRace[];
  solved_archive?: SolvedArchiveRecord[];
  readiness_summary?: Record<string, ReadinessEntry>;
  entries: EvidenceEntry[];
  lower_bound_entries?: LowerBoundEntry[] | null;
  generalisation_entries?: GeneralisationEntry[] | null;
  gpu_timings: GpuTimingResult[];
  corrections: CorrectionEntry[];
  log: LogEntry[];
  contributors: ContributorProfile[];
  handoffs: HandoffRecord[];
  transparency?: TransparencySummary;
  agents?: AgentsSummary;
  task_index?: TaskIndex;
  optimiser_discovery?: OptimiserDiscoverySummary;
  performance_evidence?: PerformanceEvidenceSummary;
  coverage_summary?: CoverageSummary;
  expansion_summary?: ExpansionSummary;
  family_aliases?: FamilyAliasesMap;
  classical_backlog?: ClassicalBacklog;
  ml_frontier?: MlFrontierRoadmap;
  community?: CommunitySummary;
  continuity?: ContinuitySummary;
  capabilities?: CapabilitiesV1;
  governance_mode?: 'bootstrap_founder_governed' | 'established_decentralised' | string;
  target_governance_mode?: 'established_decentralised' | string;
  submissions_repo_url?: string;
  activation_matrix_summary?: Record<string, unknown>;
  authorship_summary?: AuthorshipSummary;
  saturation_summary?: SaturationSummary;
  inventory_health?: InventoryHealth;
  equivalence_groups?: EquivalenceGroup[];
}
