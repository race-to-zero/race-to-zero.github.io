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
  const specVersion = approved?.spec_version ?? family.spec_version ?? 1;
  const isTraining = family.id === 'A01' || family.id === 'M02';
  const isTimingOnly = family.proposed_work_unit === null;
  const statusLabel = approved
    ? approved.status
    : family.status ?? (isTimingOnly ? 'timing_only' : 'draft');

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

  const lines = [
    `# Race to Zero · Family Brief · ${family.id}`,
    '',
    `Title: ${family.title}`,
    `Collection: ${family.family}`,
    `Domain: ${family.domain}`,
    `Phase: ${family.phase}`,
    `Status: ${statusLabel}${approved ? '' : ' (not open for competitive intake)'}`,
    `Spec version: ${specVersion}`,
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
    '',
    `## Workload cases (${family.cases.length})`,
    '',
    ...caseLines,
    '',
    '## Authoring with Bean / Safe Bean v1 (.sbean)',
    '',
    'Install Bean locally (optional):',
    '    pip install bean-lang==0.5.3',
    '',
    'Required .sbean header template:',
    '',
    '    #@sbean version=1',
    `    #@kind ${isTraining ? 'cbean' : 'bean'}`,
    `    #@race ${family.id}`,
    `    #@spec_version ${specVersion}`,
    '    #@parent none',
    '',
    'Bounds: UTF-8, no BOM, no NUL bytes, <= 32,768 bytes, <= 400 lines,',
    'nesting depth <= 16, stages <= 16.',
    'Blocked statically: oracle, assume, extern, MegaExternNode, prepare_hook,',
    'custom_inits, prepare hooks, import, #include, .., file://, http://, https://,',
    '__asm__, asm, __global__, ptx, --allow-, --no-verify, -Xptxas, NaN,',
    'Infinity, duplicate JSON keys inside capsule_json.',
    ...(isTraining
      ? [`NOTE: ${family.id} is a training race — #@kind cbean MUST include a non-empty bwd_dag.`]
      : []),
    'Raw .bean, .cbean, .gbean, .lean, .cu files and binaries are rejected.',
    '',
    'Local check command (in open-algorithm-agents):',
    '    python3 -m checkers.bean.sbean check <file.sbean>',
    '',
    'Compilation is NOT proof. Only a formally proved strict reduction in the',
    'frozen work metric earns a record after independent Lean 4 replay.',
    '',
    ...(approved
      ? []
      : ['## What blocks opening', '', ...blockers.map((b) => `- ${b}`), '']),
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
