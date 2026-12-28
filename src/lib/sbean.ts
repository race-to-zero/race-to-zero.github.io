// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Client-side static validator for .sbean (Safe Bean v1) submissions.
 * Aligned with open-algorithm-agents/checkers/bean/sbean.py and SBEAN_SPEC.md.
 * Supports both `#@kind bean` and `#@kind cbean` (safe operator capsules).
 *
 * Trust boundary: Static client validation improves contributor feedback only.
 * Authoritative acceptance always requires offline server-side `checkers.bean.sbean`
 * validation and independent Lean 4 kernel replay. Compilation != proof.
 */

import { parseJsonStrict, JsonParseError } from './scoring';

export const SBEAN_MAX_BYTES = 32_768;
export const SBEAN_MAX_LINES = 400;
export const SBEAN_MAX_DEPTH = 16;
export const SBEAN_MAX_STAGES = 16;

export const SBEAN_TRAINING_RACES: readonly string[] = [
  'A01', 'A02', 'A03', 'B02', 'B03', 'B04', 'B06', 'C01', 'C05', 'C08',
  'D01', 'D02', 'D04', 'D07', 'D08', 'E02', 'E04', 'E07', 'F01', 'F02',
  'F03', 'F04', 'F05', 'M02', 'M05', 'P01', 'P06', 'P08', 'Q07', 'Q08',
  'R02', 'R06', 'S04', 'V02', 'V03',
];

export type SbeanKind = 'bean' | 'cbean';

export interface SbeanHeader {
  version: 1;
  kind: SbeanKind;
  race: string;
  specVersion: number;
  parent: string;
}

export interface SbeanValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  header: SbeanHeader | null;
  byteLength: number;
  lineCount: number;
  maxDepth: number;
  stageCount: number;
  hasBwdDag: boolean;
  capsuleJson: Record<string, unknown> | null;
}

const utf8Encoder = new TextEncoder();

interface BlockedPattern {
  label: string;
  regex: RegExp;
}

const SHARED_BLOCKED_PATTERNS: readonly BlockedPattern[] = [
  { label: 'oracle / oracles', regex: /\boracles?\b/i },
  { label: 'assume', regex: /\bassume\b/i },
  { label: 'MegaExternNode', regex: /\bMegaExternNode\b/i },
  { label: 'prepare_hook', regex: /\bprepare_hook\b/i },
  { label: 'custom_inits', regex: /\bcustom_inits\b/i },
  { label: 'prepare hook', regex: /\bprepare\s*(?:hook|[:=(])/i },
  { label: 'import', regex: /\bimport\b/i },
  { label: '#include', regex: /#include\b/i },
  { label: 'file:// URI', regex: /file:\/\//i },
  { label: 'http:// URI', regex: /http:\/\//i },
  { label: 'https:// URI', regex: /https:\/\//i },
  { label: '__asm__', regex: /__asm__\b/i },
  { label: 'asm', regex: /\basm\b/i },
  { label: '__global__', regex: /__global__\b/i },
  { label: '__device__', regex: /__device__\b/i },
  { label: 'ptx', regex: /\bptx\b/i },
  { label: '--allow- flag', regex: /--allow-/i },
  { label: '--no-verify flag', regex: /--no-verify/i },
  { label: '-Xptxas flag', regex: /-Xptxas\b/i },
  { label: 'NaN', regex: /\bNaN\b/ },
  { label: 'Infinity', regex: /\bInfinity\b/ },
];

const RACE_ID_RE = /^(?:[A-Z][0-9]{2}|demo-spmv|demo-causal|demo-ternary)$/;
const SPEC_VERSION_RE = /^[1-9][0-9]*$/;
const ENTRY_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const DIRECTIVE_RE = /^#@([a-z_]+)\s+(.*)$/;
const REQUIRED_DIRECTIVES = ['sbean', 'kind', 'race', 'spec_version', 'parent'] as const;

function hasForbiddenDotDot(text: string, allowBeanRanges: boolean): boolean {
  if (!allowBeanRanges) return text.includes('..');
  // Strip valid Bean integer range syntax like 0..B or 0..16, then check for remaining ".."
  const stripped = text.replace(/\b\d+\.\.[A-Za-z0-9_]+\b/g, '');
  return stripped.includes('..');
}

function hasForbiddenExtern(text: string, isCapsuleJson: boolean): boolean {
  if (!isCapsuleJson) {
    return /\bextern\b/i.test(text);
  }
  // Allow only canonical empty JSON placeholders: "extern_kind": null and "extern_desc": {}
  const stripped = text
    .replace(/"extern_kind"\s*:\s*null/g, '')
    .replace(/"extern_desc"\s*:\s*\{\s*\}/g, '');
  return /\bextern\b/i.test(stripped);
}

function measureMaxDepth(text: string): number {
  let depth = 0;
  let maxDepth = 0;
  let inString: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inString !== null) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = ch;
    } else if (ch === '{' || ch === '[' || ch === '(') {
      depth++;
      if (depth > maxDepth) maxDepth = depth;
    } else if (ch === '}' || ch === ']' || ch === ')') {
      depth = Math.max(0, depth - 1);
    }
  }
  return maxDepth;
}

function auditCapsuleStages(
  dagName: string,
  dag: unknown,
  seenIds: Set<string>,
  errors: string[],
): number {
  if (dag === null || typeof dag !== 'object' || Array.isArray(dag)) {
    errors.push(`capsule_json "${dagName}" must be an object with a "stages" array.`);
    return 0;
  }
  const stages = (dag as Record<string, unknown>)['stages'];
  if (!Array.isArray(stages)) {
    errors.push(`capsule_json "${dagName}.stages" must be an array.`);
    return 0;
  }
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    if (stage === null || typeof stage !== 'object' || Array.isArray(stage)) {
      errors.push(`${dagName}.stages[${i}] must be an object.`);
      continue;
    }
    const rec = stage as Record<string, unknown>;
    const stageId = rec['stage_id'];
    if (typeof stageId !== 'string' || !stageId.trim()) {
      errors.push(`${dagName}.stages[${i}] requires a non-empty string "stage_id".`);
    } else if (seenIds.has(stageId)) {
      errors.push(`Duplicate stage_id "${stageId}" in capsule_json.`);
    } else {
      seenIds.add(stageId);
    }
    if (rec['kind'] !== 'gbean_v2') {
      errors.push(`${dagName}.stages[${i}] must have kind "gbean_v2" (received ${JSON.stringify(rec['kind'])}).`);
    }
    if (rec['extern_kind'] !== null) {
      errors.push(`${dagName}.stages[${i}] must have "extern_kind": null.`);
    }
    const externDesc = rec['extern_desc'];
    if (
      externDesc === null ||
      typeof externDesc !== 'object' ||
      Array.isArray(externDesc) ||
      Object.keys(externDesc).length > 0
    ) {
      errors.push(`${dagName}.stages[${i}] must have empty "extern_desc": {}.`);
    }
    if (rec['fallback_bean_spec'] !== null) {
      errors.push(`${dagName}.stages[${i}] must have "fallback_bean_spec": null.`);
    }
    const gbeanText = rec['gbean_v2_text'];
    if (typeof gbeanText !== 'string' || !gbeanText.trim()) {
      errors.push(`${dagName}.stages[${i}] requires non-empty "gbean_v2_text".`);
    }
  }
  return stages.length;
}

/**
 * Validates a `.sbean` v1 source string statically on the client.
 * Never executes submitted text or performs network I/O.
 */
export function validateSbean(rawSource: string): SbeanValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [
    'Client-side static check only. Final acceptance requires server-side checkers.bean.sbean validation and Lean 4 kernel replay. Compilation != proof.',
  ];

  if (typeof rawSource !== 'string') {
    return {
      ok: false,
      errors: ['Provide UTF-8 .sbean text.'],
      warnings,
      header: null,
      byteLength: 0,
      lineCount: 0,
      maxDepth: 0,
      stageCount: 0,
      hasBwdDag: false,
      capsuleJson: null,
    };
  }

  const byteLength = utf8Encoder.encode(rawSource).length;
  if (rawSource.startsWith('\uFEFF')) {
    errors.push('UTF-8 BOM is not allowed. Save without a byte-order mark.');
  }
  if (rawSource.includes('\u0000')) {
    errors.push('NUL bytes are not allowed in .sbean files.');
  }
  if (byteLength === 0 || rawSource.trim().length === 0) {
    errors.push('Submission is empty. Paste a .sbean v1 payload starting with "#@sbean version=1".');
  }
  if (byteLength > SBEAN_MAX_BYTES) {
    errors.push(
      `Payload exceeds byte cap (${byteLength.toLocaleString('en-US')} bytes; limit is ${SBEAN_MAX_BYTES.toLocaleString('en-US')} bytes).`,
    );
  }

  const normalized = rawSource.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const lineCount = lines.length;
  if (lineCount > SBEAN_MAX_LINES) {
    errors.push(`Payload exceeds line limit (${lineCount} lines; limit is ${SBEAN_MAX_LINES} lines).`);
  }

  // Mandatory 5-line header block immediately at top (no blank lines beforehand, no unknown/dup #@ directives).
  const directives = new Map<string, string>();
  let headerEnded = false;
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();
    if (!headerEnded && i === 0 && trimmed === '') {
      errors.push('Header must begin on line 1 with "#@sbean version=1" (no leading blank lines).');
      headerEnded = true;
      continue;
    }
    if (trimmed.startsWith('#@')) {
      if (headerEnded) {
        errors.push(`Unexpected #@ directive on line ${i + 1}; all directives must be in the top header.`);
        continue;
      }
      const match = DIRECTIVE_RE.exec(trimmed);
      if (!match) {
        errors.push(`Malformed header directive on line ${i + 1}: "${trimmed.slice(0, 48)}".`);
        continue;
      }
      const key = match[1]!;
      const value = match[2]!.trim();
      if (!(REQUIRED_DIRECTIVES as readonly string[]).includes(key)) {
        errors.push(`Unknown #@ directive "${key}" on line ${i + 1}.`);
        continue;
      }
      if (directives.has(key)) {
        errors.push(`Duplicate #@${key} directive on line ${i + 1}.`);
        continue;
      }
      directives.set(key, value);
    } else if (!headerEnded && directives.size < REQUIRED_DIRECTIVES.length) {
      headerEnded = true;
    } else {
      headerEnded = true;
    }
  }

  for (const key of REQUIRED_DIRECTIVES) {
    if (!directives.has(key)) {
      errors.push(`Missing required header directive "#@${key}".`);
    }
  }

  const versionVal = directives.get('sbean');
  const kindVal = directives.get('kind');
  const raceVal = directives.get('race');
  const specVal = directives.get('spec_version');
  const parentVal = directives.get('parent');

  if (versionVal !== undefined && versionVal !== 'version=1') {
    errors.push(`Unsupported header "#@sbean ${versionVal}". Expected "#@sbean version=1".`);
  }
  if (kindVal !== undefined && kindVal !== 'bean' && kindVal !== 'cbean') {
    errors.push(`Invalid "#@kind ${kindVal}". Use "bean" or "cbean".`);
  }
  if (raceVal !== undefined && !RACE_ID_RE.test(raceVal)) {
    errors.push(
      `Invalid "#@race ${raceVal}". Expected a family ID (e.g. A01, M02, M03) or demo-spmv/demo-causal/demo-ternary.`,
    );
  }
  if (specVal !== undefined && !SPEC_VERSION_RE.test(specVal)) {
    errors.push(`Invalid "#@spec_version ${specVal}". Expected a positive integer >= 1.`);
  }
  if (
    parentVal !== undefined &&
    parentVal !== 'none' &&
    (!ENTRY_ID_RE.test(parentVal) || parentVal.includes('..'))
  ) {
    errors.push(`Invalid "#@parent ${parentVal}". Use "none" or a valid entry ID without "..".`);
  }

  let header: SbeanHeader | null = null;
  if (
    versionVal === 'version=1' &&
    (kindVal === 'bean' || kindVal === 'cbean') &&
    raceVal !== undefined &&
    RACE_ID_RE.test(raceVal) &&
    specVal !== undefined &&
    SPEC_VERSION_RE.test(specVal) &&
    parentVal !== undefined &&
    (parentVal === 'none' || (ENTRY_ID_RE.test(parentVal) && !parentVal.includes('..')))
  ) {
    header = {
      version: 1,
      kind: kindVal,
      race: raceVal,
      specVersion: Number(specVal),
      parent: parentVal,
    };
  }

  // Body (after header directives)
  const bodyStart = lines.findIndex((l) => !l.trim().startsWith('#@'));
  const bodyText = bodyStart >= 0 ? lines.slice(bodyStart).join('\n') : '';

  for (const pat of SHARED_BLOCKED_PATTERNS) {
    if (pat.regex.test(bodyText)) {
      errors.push(`Blocked token or pattern detected: ${pat.label}.`);
    }
  }

  const maxDepth = measureMaxDepth(bodyText);
  if (maxDepth > SBEAN_MAX_DEPTH) {
    errors.push(`Nesting depth ${maxDepth} exceeds maximum allowed depth of ${SBEAN_MAX_DEPTH}.`);
  }

  let stageCount = 0;
  let hasBwdDag = false;
  let capsuleJson: Record<string, unknown> | null = null;

  if (header?.kind === 'bean') {
    if (hasForbiddenDotDot(bodyText, true)) {
      errors.push('Blocked path traversal sequence ("..") outside Bean range syntax (e.g. 0..B).');
    }
    if (hasForbiddenExtern(bodyText, false)) {
      errors.push('Blocked token detected: extern.');
    }
    if (!/\bbean\s+[A-Za-z_][A-Za-z0-9_]*\s*\(/.test(bodyText)) {
      errors.push('Bean submission must declare "bean <name>(...) -> (...) { ... }".');
    }
  }

  if (header?.kind === 'cbean') {
    if (!/^\s*cbean\s+1\b/m.test(bodyText)) {
      errors.push('cbean submission must declare "cbean 1".');
    }
    if (!/^\s*capsule\s+[a-zA-Z0-9_.-]+/m.test(bodyText)) {
      errors.push('cbean submission must declare a "capsule <name>" block.');
    }
    if (!/^\s*io_sig\b/m.test(bodyText)) {
      errors.push('cbean submission must declare "io_sig".');
    }
    if (!/^\s*state_sig\b/m.test(bodyText)) {
      errors.push('cbean submission must declare "state_sig".');
    }

    const heredocMatch = /capsule_json\s*<<EOF\n([\s\S]*?)\nEOF(?:\s|$)/.exec(bodyText);
    if (!heredocMatch || heredocMatch[1] === undefined) {
      errors.push('cbean submission must include a "capsule_json <<EOF ... EOF" block.');
      if (hasForbiddenDotDot(bodyText, false)) {
        errors.push('Blocked path traversal sequence ("..").');
      }
      if (hasForbiddenExtern(bodyText, false)) {
        errors.push('Blocked token detected: extern.');
      }
    } else {
      const preamble = bodyText.slice(0, heredocMatch.index);
      const jsonText = heredocMatch[1];
      if (hasForbiddenDotDot(preamble, false) || hasForbiddenDotDot(jsonText, false)) {
        errors.push('Blocked path traversal sequence ("..").');
      }
      if (hasForbiddenExtern(preamble, false) || hasForbiddenExtern(jsonText, true)) {
        errors.push('Blocked "extern" token (only empty "extern_kind": null / "extern_desc": {} are allowed).');
      }

      try {
        const parsed = parseJsonStrict(jsonText, SBEAN_MAX_BYTES, SBEAN_MAX_DEPTH);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          errors.push('capsule_json root must be a JSON object.');
        } else {
          capsuleJson = parsed as Record<string, unknown>;
          if (capsuleJson['version'] !== 1) {
            errors.push('capsule_json must declare "version": 1.');
          }
          if (capsuleJson['format'] !== undefined && capsuleJson['format'] !== 'cbean') {
            errors.push('capsule_json "format" must be "cbean".');
          }
          const assumptions = capsuleJson['assumptions'];
          if (assumptions !== undefined && (!Array.isArray(assumptions) || assumptions.length > 0)) {
            errors.push('Capsule "assumptions" must be empty [] in .sbean v1.');
          }
          const stateSig = capsuleJson['state_sig'];
          if (Array.isArray(stateSig)) {
            for (const s of stateSig) {
              if (s && typeof s === 'object' && (s as Record<string, unknown>)['init_kind'] === 'custom') {
                errors.push('state_sig entries may not use init_kind "custom".');
              }
            }
          }

          const seenStageIds = new Set<string>();
          const fwdCount = auditCapsuleStages('fwd_dag', capsuleJson['fwd_dag'], seenStageIds, errors);
          const bwdRaw = capsuleJson['bwd_dag'];
          let bwdCount = 0;
          if (bwdRaw !== undefined && bwdRaw !== null) {
            bwdCount = auditCapsuleStages('bwd_dag', bwdRaw, seenStageIds, errors);
            hasBwdDag = bwdCount > 0;
          }
          stageCount = fwdCount + bwdCount;
          if (stageCount > SBEAN_MAX_STAGES) {
            errors.push(
              `Total capsule stages (${stageCount} across fwd_dag + bwd_dag) exceeds maximum of ${SBEAN_MAX_STAGES}.`,
            );
          }
        }
      } catch (err) {
        if (err instanceof JsonParseError) {
          errors.push(`Invalid capsule_json: ${err.message}`);
        } else {
          errors.push('Invalid capsule_json payload.');
        }
      }
    }

    if (SBEAN_TRAINING_RACES.includes(header.race) && !hasBwdDag) {
      errors.push(
        `Training race ${header.race} requires a non-empty "bwd_dag" inside capsule_json (no forward-only shortcuts).`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    header,
    byteLength,
    lineCount,
    maxDepth,
    stageCount,
    hasBwdDag,
    capsuleJson,
  };
}

/**
 * Valid canonical `#@kind bean` payload matching checkers/bean/sbean.py.
 */
export const SAMPLE_SBEAN_BEAN = [
  '#@sbean version=1',
  '#@kind bean',
  '#@race M03',
  '#@spec_version 1',
  '#@parent none',
  'bean r2z_m03_sample(x: i32[B, 4]) -> (y: i32[B, 2]) {',
  '  par p in 0..B {',
  '    let x0 = x[p, 0]',
  '    let x1 = x[p, 1]',
  '    let x2 = x[p, 2]',
  '    let x3 = x[p, 3]',
  '    let s01 = x0 + x1',
  '    let d01_2 = s01 - x2',
  '    let s23 = x2 + x3',
  '    y[p, 0] := d01_2',
  '    y[p, 1] := s23',
  '  }',
  '}',
].join('\n');

const SAMPLE_CBEAN_JSON = JSON.stringify(
  {
    assumptions: [],
    bwd_dag: {
      explicit_edges: [],
      extra_io_inputs: [{ dtype: 'bf16', name: 'dy', shape: ['B', 'D'] }],
      extra_io_outputs: [{ dtype: 'bf16', name: 'dx', shape: ['B', 'D'] }],
      intermediates: [],
      name: 'bwd',
      stages: [
        {
          control: { cond_id: 0, first: null, kind: 'noop', max_iters: 1, second: null, smem_bytes: 0 },
          cute_layouts: [],
          dim_bindings: {},
          extern_desc: {},
          extern_kind: null,
          fallback_bean_spec: null,
          gbean_v2_text:
            'version 2\nsig bwd_copy(dy: bf16[B, D]) -> (dx: bf16[B, D])\nisa_dict 0:enter_par:1:1.2 1:load_tensor:1:1.6 2:store_out:1:1.5 3:end_block:1:1.4\nconsts 0.0 1.0 -1.0 0.5 2.0 -0.5 0.25 0.1 0.79788456 0.044715 0.70710678 1e-05 -1e+30 10.0 0.01 -2.0\niconsts 0 1 2 -1 4 8 16 32\ngene 0 0 0 0 6 0 0 0 0 1 7 0 1 0 10 0 0 0 2 0 10 0 0 0 3 0 0 0 0 0 3 0 0 0 0 0\n',
          grid_dims: ['auto', 'auto', 'auto'],
          inputs: { dy: 'dy' },
          kind: 'gbean_v2',
          outputs: { dx: 'dx' },
          regs_per_thread_est: 64,
          schedule_ir: null,
          smem_bytes_override: null,
          smem_fuse_group: null,
          stage_id: 'bwd_copy',
          workspace_bytes: 0,
        },
      ],
    },
    dim_args: [],
    format: 'cbean',
    fwd_dag: {
      explicit_edges: [],
      extra_io_inputs: [],
      extra_io_outputs: [],
      intermediates: [],
      name: 'fwd',
      stages: [
        {
          control: { cond_id: 0, first: null, kind: 'noop', max_iters: 1, second: null, smem_bytes: 0 },
          cute_layouts: [],
          dim_bindings: {},
          extern_desc: {},
          extern_kind: null,
          fallback_bean_spec: null,
          gbean_v2_text:
            'version 2\nsig fwd_copy(x: bf16[B, D]) -> (y: bf16[B, D])\nisa_dict 0:enter_par:1:1.2 1:load_tensor:1:1.6 2:store_out:1:1.5 3:end_block:1:1.4\nconsts 0.0 1.0 -1.0 0.5 2.0 -0.5 0.25 0.1 0.79788456 0.044715 0.70710678 1e-05 -1e+30 10.0 0.01 -2.0\niconsts 0 1 2 -1 4 8 16 32\ngene 0 0 0 0 6 0 0 0 0 1 7 0 1 0 10 0 0 0 2 0 10 0 0 0 3 0 0 0 0 0 3 0 0 0 0 0\n',
          grid_dims: ['auto', 'auto', 'auto'],
          inputs: { x: 'x' },
          kind: 'gbean_v2',
          outputs: { y: 'y' },
          regs_per_thread_est: 64,
          schedule_ir: null,
          smem_bytes_override: null,
          smem_fuse_group: null,
          stage_id: 'fwd_copy',
          workspace_bytes: 0,
        },
      ],
    },
    io_sig: {
      inputs: [{ dtype: 'bf16', name: 'x', shape: ['B', 'D'] }],
      outputs: [{ dtype: 'bf16', name: 'y', shape: ['B', 'D'] }],
    },
    metadata: {},
    mut_state: [],
    name: 'r2z_safe_pair',
    state_sig: [],
    version: 1,
  },
  null,
  2,
);

/**
 * Valid canonical `#@kind cbean` operator capsule matching checkers/bean/sbean.py.
 */
export const SAMPLE_SBEAN_CBEAN = [
  '#@sbean version=1',
  '#@kind cbean',
  '#@race A01',
  '#@spec_version 1',
  '#@parent none',
  'cbean 1',
  'capsule r2z_safe_pair',
  'io_sig (x:bf16[B,D]) -> (y:bf16[B,D])',
  'state_sig ()',
  'capsule_json <<EOF',
  SAMPLE_CBEAN_JSON,
  'EOF',
].join('\n');
