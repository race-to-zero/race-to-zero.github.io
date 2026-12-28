// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { APIRoute, GetStaticPaths } from 'astro';
import {
  PARTICIPATION_FULL_NOTICE,
  SITE_ORIGIN,
  SOURCE_REPO_URL,
} from '../../../config/site';
import type { FamilyRecord, SnapshotV1 } from '../../../types/snapshot';
import snapshotRaw from '../../../data/snapshot.json';

export const getStaticPaths: GetStaticPaths = () => {
  const snapshot = snapshotRaw as unknown as SnapshotV1;
  return snapshot.families.map((family) => ({
    params: { id: family.id },
    props: { family },
  }));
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
  const acceptedKinds = contract?.accepted_kinds ?? ['json_plan', 'bean', 'cbean'];
  const limits = contract?.resource_limits;
  const numerical = contract?.numerical_contract;
  const maturityLevel = family.maturity_level ?? 0;
  const maturityLabel = family.maturity_label ?? 'CATALOGUED';
  const missingPrimitives = family.missing_primitives ?? [];
  const pkg = family.package_info;
  const isTimingOnly = contract?.cost_metric?.timing_only ?? family.proposed_work_unit === null;
  const hasGmLicenceHold = Array.isArray(family.reference_ids) && family.reference_ids.includes('gm');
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

  const caseLines = family.cases.map(
    (c) => `- ${c.case_id}: ${formatShape(c.shape)}`
  );

  const defaultKind = requiresBackward
    ? acceptedKinds.includes('cbean')
      ? 'cbean'
      : 'bean'
    : acceptedKinds.includes('bean')
      ? 'bean'
      : 'cbean';

  const lines = [
    `# Race to Zero · Family Brief · ${family.id}`,
    '',
    `Title: ${family.title}`,
    `Collection: ${family.family}`,
    `Domain: ${family.domain}`,
    `Phase: ${family.phase}`,
    `Maturity: Level ${maturityLevel} · ${maturityLabel}`,
    `Activation status: ${statusLabel}${approved ? '' : ' (not open for competitive intake)'}`,
    `Launch profile: ${snapshot.capabilities?.launch_profile ?? 'cpu_first_lean'} — ${snapshot.capabilities?.public_notices?.public_summary ?? 'Race to Zero currently focuses on CPU-based discovery and Lean-verified improvements. No GPU is required.'}`,
    ...(isTimingOnly ? [`GPU benchmarking: disabled_by_policy — ${snapshot.capabilities?.public_notices?.gpu_notice ?? 'GPU benchmarking is planned for a future release.'}`] : []),
    `Licence status: ${hasGmLicenceHold ? 'HOLD — excluded_pending_legal_review (cites gpu-mode/reference-kernels "gm")' : 'No gm reciprocity hold recorded (see THIRD_PARTY_NOTICES.md)'}`,
    `Spec version: ${specVersion}`,
    `Accepted kinds: ${acceptedKinds.join(', ')}`,
    `Requires backward (bwd_dag in cbean): ${String(requiresBackward)}`,
    `Source repo: ${SOURCE_REPO_URL}`,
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
    `- Spec status: ${pkg?.has_package ? `Executable draft reference package (${pkg.version ?? 'v1'})` : `Specification / catalogue draft only (L${maturityLevel} ${maturityLabel}); no frozen executable harness yet.`}`,
    ...(pkg?.has_package
      ? [
          ...(pkg.reference_sbean_path
            ? [`- Reference .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/reference.sbean (sha256: ${pkg.reference_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.baseline_sbean_path
            ? [`- Baseline .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/baseline.sbean (sha256: ${pkg.baseline_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.example_sbeans ?? []).map(
            (ex) => `- Example .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/examples/${ex.name} (sha256: ${ex.sha256})`
          ),
        ]
      : []),
    '',
    '## 5. Activation & licence status',
    '',
    approved
      ? `OPEN: approved race (${approved.status}) on spec version ${specVersion}.`
      : `DRAFT / CLOSED: competitive intake is paused (0 open races). Work prepared now is local exploration only.`,
    ...(isTimingOnly
      ? [`GPU benchmarking status: disabled_by_policy — ${snapshot.capabilities?.public_notices?.gpu_notice ?? 'GPU benchmarking is planned for a future release.'}`]
      : []),
    ...(hasGmLicenceHold
      ? [
          '',
          'LICENCE HOLD (gm / gpu-mode/reference-kernels):',
          'This family references "gm" (June 9 Researcher Reciprocity License — Open RAIL adaptation).',
          'Status: excluded_pending_legal_review. Do NOT import, copy, or redistribute code/test data.',
          'Rewriting code or outputs does NOT clear licence obligations. Qualified human legal review required before opening.',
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
    '2. Install Bean locally (optional):',
    '       pip install bean-lang==0.5.3',
    '3. Draft using this .sbean header template:',
    '',
    '       #@sbean version=1',
    `       #@kind ${defaultKind}`,
    `       #@race ${family.id}`,
    `       #@spec_version ${specVersion}`,
    '       #@parent none',
    '',
    '4. Check locally (in open-algorithm-agents):',
    '       python3 -m checkers.bean.sbean check <file.sbean>',
    '       rtz verify-sbean <file.sbean>',
    '5. No silent uploads. When intake opens, humans explicitly post reviewed plans via GitHub Issues.',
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
    'custom_inits, prepare hooks, import, #include, .., file://, http://, https://,',
    '__asm__, asm, __global__, __device__, ptx, --allow-, --no-verify, -Xptxas, NaN,',
    'Infinity, duplicate JSON keys inside capsule_json.',
    ...(requiresBackward
      ? [
          `MANDATORY: ${family.id} requires backward differentiation (derived from challenges/contracts/races.json) — #@kind cbean MUST include a non-empty bwd_dag.`,
        ]
      : []),
    'Raw .bean, .cbean, .gbean, .lean, .cu files and binaries are rejected.',
    'Compilation is NOT proof. Only a formally proved strict reduction in the',
    'frozen work metric earns a record after independent Lean 4 replay.',
    '',
    '## Notice',
    '',
    PARTICIPATION_FULL_NOTICE,
    '',
  ].join('\n');

  return new Response(lines, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
