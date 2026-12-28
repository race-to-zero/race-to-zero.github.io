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
    `Spec version: ${specVersion}`,
    `Accepted kinds: ${acceptedKinds.join(', ')}`,
    `Requires backward (bwd_dag in cbean): ${String(requiresBackward)}`,
    `Source repo: ${SOURCE_REPO_URL}`,
    `Family page: ${SITE_ORIGIN}races/${family.id}/`,
    `Validator: ${SITE_ORIGIN}join/?race=${encodeURIComponent(family.id)}&version=${specVersion}`,
    '',
    '## Task',
    '',
    family.task,
    '',
    '## Declared work metric',
    '',
    family.proposed_work_unit ?? 'Timing only · no record metric (proposed_work_unit: null)',
    '',
    '## Required result',
    '',
    family.required_result,
    ...(numerical
      ? [
          '',
          '## Numerical contract',
          '',
          `Model: ${numerical.model}`,
          `Exact arithmetic: ${String(numerical.exact_arithmetic)}`,
          `Error bound: ${numerical.error_bound}`,
          ...(numerical.notes ? [`Notes: ${numerical.notes}`] : []),
        ]
      : []),
    ...(contract && contract.required_gradients.length > 0
      ? ['', '## Required gradients', '', ...contract.required_gradients.map((g) => `- ${g}`)]
      : []),
    '',
    `## Workload cases (${family.cases.length})`,
    '',
    ...caseLines,
    ...(pkg?.has_package
      ? [
          '',
          '## Executable reference package',
          '',
          `Package version: ${pkg.version ?? 'v1'}`,
          ...(pkg.reference_sbean_path
            ? [`Reference .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/reference.sbean (sha256: ${pkg.reference_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.baseline_sbean_path
            ? [`Baseline .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/baseline.sbean (sha256: ${pkg.baseline_sbean_sha256 ?? 'unknown'})`]
            : []),
          ...(pkg.example_sbeans ?? []).map(
            (ex) => `Example .sbean: ${SITE_ORIGIN}challenges/${family.id}/${pkg.version ?? 'v1'}/examples/${ex.name} (sha256: ${ex.sha256})`
          ),
        ]
      : []),
    '',
    '## Authoring with Bean / Safe Bean v1 (.sbean)',
    '',
    'Install Bean locally (optional):',
    '    pip install bean-lang==0.5.3',
    '',
    'Required .sbean header template:',
    '',
    '    #@sbean version=1',
    `    #@kind ${defaultKind}`,
    `    #@race ${family.id}`,
    `    #@spec_version ${specVersion}`,
    '    #@parent none',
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
    '',
    'Local check command (in open-algorithm-agents):',
    '    python3 -m checkers.bean.sbean check <file.sbean>',
    '    rtz verify-sbean <file.sbean>',
    '',
    'Compilation is NOT proof. Only a formally proved strict reduction in the',
    'frozen work metric earns a record after independent Lean 4 replay.',
    ...(missingPrimitives.length > 0
      ? ['', '## Missing primitives / specs before activation', '', ...missingPrimitives.map((m) => `- ${m}`)]
      : []),
    ...(approved
      ? []
      : ['', '## What blocks opening', '', ...blockers.map((b) => `- ${b}`)]),
    '',
    '## Return & validation',
    '',
    `Validate locally at ${SITE_ORIGIN}join/?race=${encodeURIComponent(family.id)}&version=${specVersion}`,
    'No silent uploads. When intake opens, humans explicitly post reviewed',
    'plans via GitHub Issues.',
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
