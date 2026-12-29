// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { APIRoute, GetStaticPaths } from 'astro';
import {
  PARTICIPATION_FULL_NOTICE,
  SITE_ORIGIN,
  SOURCE_REPO_URL,
  SUBMISSIONS_ISSUES_URL,
  SUBMISSIONS_REPO_URL,
  VERIFIER_LIMITED_MESSAGE,
  toPureAscii,
} from '../../../config/site';
import {
  buildSearchSpaceSummary,
  getAssignableCaseIds,
  getExcludedCases,
} from '../../../lib/searchSpaceStatus';
import type { FamilyRecord, SnapshotV1 } from '../../../types/snapshot';
import snapshotRaw from '../../../data/snapshot.json';

// Rule A: emit agent.txt ONLY for open/available races and solved archive races.
export const getStaticPaths: GetStaticPaths = () => {
  const snapshot = snapshotRaw as unknown as SnapshotV1;
  const primaryById = new Map(snapshot.families.map((f) => [f.id, f]));
  const backlogProposals = snapshot.classical_backlog?.proposals ?? [];
  const norm = (s: string) => s.replaceAll('-', '').toUpperCase();
  const seen = new Set<string>();
  const out: Array<{ params: { id: string }; props: { family: FamilyRecord } }> = [];

  for (const r of snapshot.open_races) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const primary = primaryById.get(r.id);
    if (primary) {
      out.push({ params: { id: r.id }, props: { family: primary } });
      continue;
    }
    const prop = backlogProposals.find((p) => norm(p.id) === norm(r.id));
    out.push({
      params: { id: r.id },
      props: {
        family: {
          id: r.id,
          title: r.title,
          family: r.family || prop?.area || 'Classical algorithms',
          phase: 'open',
          cases: r.cases ?? [],
          task: r.summary || prop?.check_summary || r.title,
          required_result: prop?.check_summary || r.summary || 'Exact verified solution matching frozen case contract.',
          proposed_work_unit: r.work_unit,
          publication: 'open',
          record_enabled: r.record_enabled,
          dispatch_enabled: r.dispatch_enabled,
          domain: 'General computing',
          reference_ids: [],
          blockers: [],
          status: r.status,
          spec_version: r.spec_version,
          maturity_level: 4,
          maturity_label: 'OPEN',
          missing_primitives: [],
          search_space_status: r.search_space_status,
          search_space_note: r.search_space_note,
          readiness_status: prop?.readiness_status ?? null,
          exclusion_reason: prop?.exclusion_reason ?? null,
          required_repair: prop?.required_repair ?? null,
        },
      },
    });
  }

  for (const arch of snapshot.solved_archive ?? []) {
    if (seen.has(arch.race_id)) continue;
    seen.add(arch.race_id);
    const primary = primaryById.get(arch.race_id);
    if (primary) {
      out.push({ params: { id: arch.race_id }, props: { family: primary } });
    } else {
      out.push({
        params: { id: arch.race_id },
        props: {
          family: {
            id: arch.race_id,
            title: arch.title,
            family: 'Solved archive',
            phase: 'closed',
            cases: [],
            task: arch.summary ?? arch.title,
            required_result: 'Formally optimal archived challenge.',
            proposed_work_unit: arch.work_unit,
            publication: 'closed',
            record_enabled: false,
            dispatch_enabled: false,
            domain: 'General computing',
            reference_ids: [],
            status: 'retired',
            spec_version: arch.spec_version,
            search_space_status: 'closed',
          },
        },
      });
    }
  }
  return out;
};

function formatShape(shape: Record<string, number | string>): string {
  return Object.entries(shape)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
}

export const GET: APIRoute = ({ props }) => {
  const family = props.family as FamilyRecord;
  const snapshot = snapshotRaw as unknown as SnapshotV1;
  const approved = snapshot.open_races.find((r) => r.id === family.id);
  const contract = family.contract;
  const specVersion = approved?.spec_version ?? contract?.spec_version ?? family.spec_version ?? 1;
  const requiresBackward = Boolean(contract?.requires_backward);
  const acceptedKinds = contract?.accepted_kinds ?? (approved ? ['alg'] : ['json_plan', 'bean', 'cbean']);
  const limits = contract?.resource_limits;
  const numerical = contract?.numerical_contract;
  const maturityLevel = family.maturity_level ?? 0;
  const rawMaturity = family.maturity_label ?? 'CATALOGUED';
  const maturityLabel =
    rawMaturity === 'COMPETITION_READY'
      ? 'Competition ready'
      : rawMaturity === 'OPEN'
        ? 'Open'
        : rawMaturity === 'FORMALISED'
          ? 'Formalised'
          : rawMaturity === 'EXECUTABLE'
            ? 'Executable'
            : rawMaturity === 'SPECIFIED'
              ? 'Specified'
              : rawMaturity === 'CATALOGUED'
                ? 'Catalogued'
                : rawMaturity.replaceAll('_', ' ');
  const missingPrimitives = family.missing_primitives ?? [];
  const pkg = family.package_info;
  const isTimingOnly = contract?.cost_metric?.timing_only ?? family.proposed_work_unit === null;
  const raceIssues = (snapshot.community?.research_issues?.issues ?? []).filter(
    (iss) => iss.race_id === family.id,
  );
  const hasGmLicenceHold = Array.isArray(family.reference_ids) && family.reference_ids.includes('gm');
  const hasServedSbean = Boolean(pkg?.reference_sbean_path);
  const candidatePlaceholder = 'candidate.sbean';
  const statusLabel = approved
    ? approved.status
    : contract?.activation_status ?? family.status ?? (isTimingOnly ? 'timing_only' : 'draft');

  const blockers =
    family.blockers && family.blockers.length > 0
      ? family.blockers
      : [
          'Frozen task specification, numerical contract, and resource limits not yet approved',
          'Sound Lean checker and independent axiom verification not yet reviewed',
          'Pinned baseline, reference outputs, and hardware confirmation suite not yet ready',
          'Two independent reviewer sign-offs required before opening competitive intake',
        ];

  const perCaseStatuses = family.cases.map((c) => ({
    caseId: c.case_id,
    status: approved?.case_incumbents?.[c.case_id]?.search_space_status ?? c.search_space_status ?? approved?.search_space_status ?? family.search_space_status ?? 'open',
  }));
  const ssSummary = buildSearchSpaceSummary(perCaseStatuses);
  const eligibilityInput = approved ?? {
    lifecycle_state: family.phase === 'closed' ? 'closed' : 'open',
    search_space_status: family.search_space_status ?? 'open',
    cases: family.cases,
  };
  const assignableCaseIds = getAssignableCaseIds(eligibilityInput);
  const excludedCases = getExcludedCases(eligibilityInput);
  const caseLines = family.cases.map((c) => {
    const st = approved?.case_incumbents?.[c.case_id]?.search_space_status ?? c.search_space_status;
    const isTarget = assignableCaseIds.includes(c.case_id);
    return `- ${c.case_id}: ${formatShape(c.shape)}${st ? ` [search_space_status: ${st}]` : ''}${isTarget ? ' [BOT_ELIGIBLE: true]' : ' [EXCLUDED FROM SEARCH -- DO NOT TARGET]'}`;
  });
  const hasVerifierLimited =
    ssSummary.limitedCases.length > 0 || ssSummary.potentialCases.length > 0;
  const readinessEntry = snapshot.readiness_summary?.[family.id];
  const exclusionReason = family.exclusion_reason ?? readinessEntry?.exclusion_reason ?? null;

  const defaultKind = requiresBackward
    ? acceptedKinds.includes('cbean')
      ? 'cbean'
      : 'bean'
    : acceptedKinds.includes('bean')
      ? 'bean'
      : 'cbean';

  const lines = [
    `# Race to Zero · Family Brief · ${family.id}`,
    'Discover however you want. Submit in Safe Bean. Everyone can verify.',
    '',
    `Title: ${family.title}`,
    `Collection: ${family.family}`,
    `Domain: ${family.domain}`,
    `Phase: ${family.phase}`,
    `Maturity: Level ${maturityLevel} · ${maturityLabel}`,
    `Activation status: ${statusLabel}${approved ? '' : ' (not open for competitive intake)'}`,
    `Launch profile: ${snapshot.capabilities?.launch_profile ?? 'cpu_first_lean'} — ${snapshot.capabilities?.public_notices?.public_summary ?? 'Race to Zero currently focuses on CPU-based discovery and Lean-verified improvements. No GPU is required.'}`,
    'GPU-assisted private discovery: allowed ONLY with explicit local operator permission (non-competitive development evidence).',
    ...(isTimingOnly ? [`Official GPU benchmarking: disabled pending dedicated isolated operators -- ${snapshot.capabilities?.public_notices?.gpu_notice ?? 'GPU benchmarking is planned for a future release.'}`] : []),
    ...(exclusionReason ? [`Draft / readiness note: ${exclusionReason}${readinessEntry?.required_repair ? ` (repair needed: ${readinessEntry.required_repair})` : ''}`] : []),
    `BOT_ELIGIBLE: ${String(assignableCaseIds.length > 0)}`,
    ...(assignableCaseIds.length > 0
      ? [`ASSIGNABLE CASES FOR SEARCH: ${assignableCaseIds.join(', ')}`]
      : ['DO NOT TARGET WITH ALGORITHM SEARCH -- no cases are currently open for search compute.']),
    ...(excludedCases.length > 0
      ? [`EXCLUDED FROM SEARCH -- DO NOT TARGET: ${excludedCases.map((e) => `${e.caseId} (${e.status})`).join(', ')}`]
      : []),
    ...(hasVerifierLimited
      ? [
          `Search space status: ${ssSummary.detail} -- ${VERIFIER_LIMITED_MESSAGE}`,
        ]
      : []),
    ...(raceIssues.length > 0
      ? [
          'Research notebook issue(s) (reference as "Research thread: #<N>", never closing keywords):',
          ...raceIssues.map((iss) => `- ${iss.case_id ?? iss.race_id}: ${iss.url ?? `${SUBMISSIONS_ISSUES_URL}`}${iss.issue_number || iss.number ? ` (#${iss.issue_number ?? iss.number})` : ''}`),
        ]
      : []),
    ...(approved?.scope_disclaimer ? [`Scope disclaimer: ${approved.scope_disclaimer}`] : []),
    `Licence status: ${hasGmLicenceHold ? 'HOLD — excluded_pending_legal_review (cites gpu-mode/reference-kernels "gm")' : 'No gm reciprocity hold recorded (see THIRD_PARTY_NOTICES.md)'}`,
    `Spec version: ${specVersion}`,
    `Accepted kinds: ${acceptedKinds.join(', ')}`,
    `Requires backward (bwd_dag in cbean): ${String(requiresBackward)}`,
    `Source repo: ${SOURCE_REPO_URL}`,
    `Submissions repo (PRs): ${SUBMISSIONS_REPO_URL}`,
    `Coordination Issues (NOT submissions): ${SUBMISSIONS_ISSUES_URL}`,
    `Family page: ${SITE_ORIGIN}races/${family.id}/`,
    `Validator: ${SITE_ORIGIN}join/?race=${encodeURIComponent(family.id)}&version=${specVersion}`,
    '',
    '## 1. Computation / Task',
    '',
    family.task,
    '',
    '## 2. Declared improvement metric',
    '',
    family.proposed_work_unit ?? 'Timing only · no record metric (proposed_work_unit: null)',
    '',
    '## 3. Correctness & numerical contract',
    '',
    `Required result: ${family.required_result}`,
    ...(numerical
      ? [
          `Numerical model: ${numerical.model}`,
          `Exact arithmetic: ${String(numerical.exact_arithmetic)}`,
          `Error bound: ${numerical.error_bound}`,
          ...(numerical.notes ? [`Notes: ${numerical.notes}`] : []),
        ]
      : ['Numerical model: pending freeze before competitive activation.']),
    ...(contract && contract.required_gradients.length > 0
      ? ['Required gradients:', ...contract.required_gradients.map((g) => `- ${g}`)]
      : ['Required gradients: none (forward / non-gradient family).']),
    '',
    `### Workload cases (${family.cases.length})`,
    '',
    ...caseLines,
    '',
    '## 4. Authoritative specification',
    '',
    `- Family page: ${SITE_ORIGIN}races/${family.id}/`,
    `- Canonical contracts: ${SOURCE_REPO_URL}/blob/main/challenges/contracts/races.json`,
    `- Spec status: ${hasServedSbean ? `Clean-room ${approved ? '' : 'draft '}.sbean package served (${pkg?.version ?? 'v1'})` : `Specification / catalogue draft only (L${maturityLevel} ${maturityLabel}); no downloadable .sbean file served yet.`}`,
    ...(pkg?.has_package
      ? [
          ...(pkg.reference_sbean_path
            ? [`- Reference .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/reference.sbean (sha256: ${pkg.reference_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.baseline_sbean_path
            ? [`- Baseline .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/baseline.sbean (sha256: ${pkg.baseline_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.example_sbeans ?? []).map((ex) => {
            const matchesExcluded = excludedCases.some((e) => ex.name.includes(e.caseId));
            return `- Example .sbean${matchesExcluded ? ' [reference only -- do NOT target for search]' : ''}: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/examples/${ex.name} (sha256: ${ex.sha256})`;
          }),
        ]
      : []),
    '',
    '## 5. Activation & licence status',
    '',
    approved
      ? `OPEN: approved race (${approved.status}) on spec version ${specVersion}. Submissions accepted via PR to ${SUBMISSIONS_REPO_URL} (verified with Lean 4.14.0 replay; receipts signed and verifiable offline).`
      : `DRAFT / CLOSED: competitive intake is paused for this family (${snapshot.counts.open_races} open race(s) sitewide). Work prepared now is local exploration only.`,
    ...(family.id === 'N03'
      ? [
          approved
            ? `NOTE: The 8-row N03 v1 tutorial above is a solved, unranked worked example. Competitive N03 v${specVersion} (64x64, 256x256, 1024x1024) is OPEN under race-to-zero-engine/challenges/N03/v${specVersion}/.`
            : 'NOTE: The 8-row N03 v1 tutorial above is a solved, unranked worked example. Competitive N03 v2 (64x64, 256x256, 1024x1024) lives under race-to-zero-engine/challenges/N03/v2/ pending founder activation.',
        ]
      : []),
    ...(family.id === 'O02'
      ? [
          approved
            ? `NOTE: Competitive O02 v${specVersion} top-k comparator network specs are OPEN under race-to-zero-engine/challenges/O02/v${specVersion}/ with stable tie-breaking and sound verification.`
            : 'NOTE: Competitive O02 v1 top-k comparator network specs require stable tie-breaking and sound verification (see race-to-zero-engine/challenges/O02/v1/ pending founder activation).',
        ]
      : []),
    ...(isTimingOnly
      ? [`Official GPU benchmarking status: disabled pending dedicated isolated operators -- ${snapshot.capabilities?.public_notices?.gpu_notice ?? 'GPU benchmarking is planned for a future release.'}`]
      : []),
    ...(hasGmLicenceHold
      ? [
          '',
          'LICENCE HOLD (external gm / gpu-mode/reference-kernels):',
          'This family cites external "gm" (June 9 Researcher Reciprocity License -- Open RAIL adaptation).',
          'Status: excluded_pending_legal_review. Do NOT import, copy, or redistribute external gm code/test data.',
          hasServedSbean
            ? 'The .sbean files served above are clean-room Apache-2.0 specs; competitive activation still awaits qualified human legal review.'
            : 'Rewriting external code or outputs does NOT clear licence obligations. Qualified human legal review required before opening.',
        ]
      : []),
    ...(missingPrimitives.length > 0
      ? ['', 'Missing primitives / specs before activation:', ...missingPrimitives.map((m) => `- ${m}`)]
      : []),
    ...(approved
      ? []
      : ['', 'What blocks opening:', ...blockers.map((b) => `- ${b}`)]),
    '',
    '## 6. Concrete next step (validation & authoring)',
    '',
    `1. Validate locally at ${SITE_ORIGIN}join/?race=${encodeURIComponent(family.id)}&version=${specVersion}`,
    '2. Install Bean locally (optional, only with explicit local operator permission):',
    '       pip install bean-lang==0.5.3',
    '3. Draft using this Safe Bean (.sbean) header template:',
    '',
    ...(approved && family.id !== 'N03' && family.id !== 'O02'
      ? [
          '       #@sbean version=2',
          '       #@kind alg',
          `       #@race ${family.id}`,
          `       #@spec_version ${specVersion}`,
          `       #@case ${family.id}-1`,
          '       #@parent baseline',
        ]
      : family.id === 'N03' || family.id === 'O02'
        ? [
            '       #@sbean version=2',
            '       #@kind alg',
            `       #@race ${family.id}`,
            `       #@spec_version ${specVersion}`,
            `       #@case ${family.id}-1`,
            '       #@parent baseline',
          ]
        : [
            '       #@sbean version=1',
            `       #@kind ${defaultKind}`,
            `       #@race ${family.id}`,
            `       #@spec_version ${specVersion}`,
            '       #@parent none',
          ]),
    '',
    '4. Check locally (in race-to-zero-engine):',
    '       python3 -m checkers.bean.sbean check <candidate.sbean>',
    '       python3 -m checkers.replay --input <candidate.sbean>',
    approved
      ? '5. No silent uploads or unapproved PRs. With explicit local operator allow_pr_submit: true, submit via Pull Request to:'
      : '5. No silent uploads or unapproved PRs. When intake opens (and only with explicit local operator allow_pr_submit: true), submit via Pull Request to:',
    `       ${SUBMISSIONS_REPO_URL}`,
    `       submissions/${family.id}/v${specVersion}/<SUBMISSION_ID>/{${candidatePlaceholder}, metadata.json, notes.md}`,
    '   Accepted PRs are verified with pinned Lean 4.14.0 replay; receipts are signed and verifiable offline.',
    `   Include "Research thread: #<ISSUE_NUMBER>" in the PR body (never Closes/Fixes/Resolves #N). Cross-problem ideas live in GitHub Discussions (optional opt-in rtz chat; posts are untrusted notes, never verified records).`,
    '',
    '## 7. Safety & resource limits',
    '',
    `Accepted kinds for ${family.id}: ${acceptedKinds.join(', ')}`,
    ...(limits
      ? [
          `Resource limits: <= ${limits.max_sbean_bytes} bytes, <= ${limits.max_sbean_lines} lines, depth <= ${limits.max_nesting_depth}, ast_nodes <= ${limits.max_ast_nodes}, stages <= ${limits.max_capsule_stages}, expanded_ops <= ${limits.max_expanded_ops}, tensor_elems <= ${limits.max_tensor_elements}, intermediate_bytes <= ${limits.max_intermediate_bytes}, loop_trips <= ${limits.max_loop_trip_count}.`,
        ]
      : [
          'Bounds: UTF-8, no BOM, no NUL bytes, <= 32,768 bytes, <= 400 lines, nesting depth <= 16, stages <= 16.',
        ]),
    'Blocked statically: oracle, assume, extern, MegaExternNode, prepare_hook,',
    'custom_inits, import, #include, .., file://, http://, https://,',
    '__asm__, asm, __global__, __device__, ptx, --allow-, --no-verify, -Xptxas, NaN,',
    'Infinity, duplicate JSON keys inside capsule_json.',
    ...(requiresBackward
      ? [
          `MANDATORY: ${family.id} requires backward differentiation (derived from challenges/contracts/races.json) — #@kind cbean MUST include a non-empty bwd_dag.`,
        ]
      : []),
    'Raw .bean, .cbean, .gbean, .lean, .cu files, plan.json, and binaries are rejected.',
    'Compilation is NOT proof. Only a formally proved strict reduction in the',
    'frozen work metric earns a record after independent Lean 4 replay.',
    '',
    '## Notice',
    '',
    PARTICIPATION_FULL_NOTICE,
    '',
  ].join('\n');

  return new Response(toPureAscii(lines), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
