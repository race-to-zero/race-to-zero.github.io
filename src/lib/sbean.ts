// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Client-side static validator & resource-bounds analyzer for .sbean (Safe Bean v1).
 * Aligned with open-algorithm-agents/checkers/bean/sbean.py and SBEAN_SPEC.md.
 *
 * Dynamically derives race contracts (requires_backward, accepted_kinds, resource_limits)
 * from the authoritative `src/data/snapshot.json` (`families[].contract`) — zero hardcoded
 * training-race lists.
 *
 * Trust boundary: Static client validation improves contributor feedback only.
 * Authoritative acceptance always requires offline server-side `checkers.bean.sbean`
 * validation, resource checks, semantic checks, and independent Lean 4 kernel replay.
 * Compilation != proof.
 */

import rawSnapshot from '../data/snapshot.json';
import { parseJsonStrict, JsonParseError } from './scoring';

export const SBEAN_MAX_BYTES = 32_768;
export const SBEAN_MAX_LINES = 400;
export const SBEAN_MAX_DEPTH = 16;
export const SBEAN_MAX_STAGES = 16;
export const DEFAULT_MAX_LOOP_NESTING_DEPTH = 4;
export const DEFAULT_MAX_LOOP_TRIP_COUNT = 1024;
export const DEFAULT_MAX_EXPANDED_OPS = 8192;
export const DEFAULT_SYMBOLIC_DIM_BOUNDS: Readonly<Record<string, number>> = { B: 16 };

export type SbeanKind = 'bean' | 'cbean';

export interface SbeanHeader {
  version: 1;
  kind: SbeanKind;
  race: string;
  specVersion: number;
  parent: string;
}

export interface ResourceLimitsOverride {
  symbolic_dim_bounds?: Record<string, number>;
  max_loop_nesting_depth?: number;
  max_loop_trip_count?: number;
  max_expanded_ops?: number;
  max_capsule_stages?: number;
}

export interface SbeanResourceReport {
  ok: boolean;
  violations: string[];
  loopNestingDepth: number;
  maxLoopTripProduct: number | null;
  estimatedExpandedOps: number | null;
  unboundedSymbols: string[];
}

export interface SbeanValidateOptions {
  limitsOverride?: ResourceLimitsOverride;
  expectedRace?: string;
  expectedSpecVersion?: number;
  acceptedKinds?: readonly string[];
  requiresBackward?: boolean;
}

export interface SbeanValidationResult {
  ok: boolean;
  syntaxOk: boolean;
  contractOk: boolean;
  contractErrors: string[];
  errors: string[];
  warnings: string[];
  header: SbeanHeader | null;
  byteLength: number;
  lineCount: number;
  maxDepth: number;
  stageCount: number;
  hasBwdDag: boolean;
  capsuleJson: Record<string, unknown> | null;
  resources: SbeanResourceReport;
}

interface ContractLite {
  race_id?: string;
  requires_backward?: boolean;
  accepted_kinds?: string[];
  resource_limits?: {
    max_sbean_bytes?: number;
    max_sbean_lines?: number;
    max_nesting_depth?: number;
    max_capsule_stages?: number;
    max_expanded_ops?: number;
    max_loop_trip_count?: number;
  };
}

interface FamilyLite {
  id: string;
  contract?: ContractLite;
}

const snapshotFamilies: readonly FamilyLite[] =
  ((rawSnapshot as unknown as { families?: FamilyLite[] }).families) ?? [];

const contractByRaceId = new Map<string, ContractLite>();
for (const fam of snapshotFamilies) {
  if (fam && typeof fam.id === 'string' && fam.contract) {
    contractByRaceId.set(fam.id, fam.contract);
  }
}

/**
 * Returns whether the given race ID requires a non-empty `bwd_dag` in `.sbean cbean` mode,
 * derived strictly from the authoritative snapshot contract.
 */
export function raceRequiresBackward(raceId: string): boolean {
  return contractByRaceId.get(raceId)?.requires_backward === true;
}

/**
 * Returns all race IDs requiring backward paths according to the authoritative snapshot contract.
 */
export function getTrainingRacesRequiringBackward(): string[] {
  const out: string[] = [];
  for (const [id, c] of contractByRaceId.entries()) {
    if (c.requires_backward === true) out.push(id);
  }
  return out.sort();
}

export function getRaceContract(raceId: string): ContractLite | null {
  return contractByRaceId.get(raceId) ?? null;
}

const utf8Encoder = new TextEncoder();

// Exact positive capsule_json key allowlists aligned with checkers/bean/sbean.py.
const CBEAN_TOP_KEYS = new Set([
  'format', 'version', 'name', 'io_sig', 'state_sig', 'mut_state',
  'fwd_dag', 'bwd_dag', 'dim_args', 'assumptions', 'metadata',
]);
const CBEAN_IO_SIG_KEYS = new Set(['inputs', 'outputs']);
const CBEAN_PARAM_KEYS = new Set(['name', 'dtype', 'shape']);
const CBEAN_STATE_KEYS = new Set(['name', 'dtype', 'shape', 'init_kind', 'source_input', 'default_value']);
const CBEAN_MUT_STATE_KEYS = new Set(['name', 'dtype', 'shape', 'init_kind', 'reset_per_step', 'zero_init']);
const CBEAN_DAG_KEYS = new Set([
  'name', 'stages', 'intermediates', 'explicit_edges', 'extra_io_inputs', 'extra_io_outputs',
]);
const CBEAN_INTERMEDIATE_KEYS = new Set(['name', 'dtype', 'shape', 'alignment_bytes']);
const CBEAN_STAGE_KEYS = new Set([
  'stage_id', 'kind', 'inputs', 'outputs', 'gbean_v2_text', 'schedule_ir',
  'smem_fuse_group', 'extern_kind', 'extern_desc', 'workspace_bytes',
  'fallback_bean_spec', 'cute_layouts', 'control', 'regs_per_thread_est',
  'smem_bytes_override', 'dim_bindings', 'grid_dims',
]);
const CBEAN_CONTROL_KEYS = new Set(['kind', 'cond_id', 'first', 'second', 'max_iters', 'smem_bytes']);
const CBEAN_CUTE_LAYOUT_KEYS = new Set(['name', 'shape', 'stride', 'buf_len']);
const CBEAN_ALLOWED_METADATA_KEYS = new Set([
  'description', 'author_note', 'target_race', 'is_parser_fixture',
]);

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
  { label: 'inline_asm (__asm__)', regex: /__asm__\b/i },
  { label: 'inline_asm (asm)', regex: /\basm\b/i },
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
  const stripped = text.replace(/\b\d+\.\.[A-Za-z0-9_]+\b/g, '');
  return stripped.includes('..');
}

function hasForbiddenExtern(text: string, isCapsuleJson: boolean): boolean {
  if (!isCapsuleJson) return /\bextern\b/i.test(text);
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
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === inString) inString = null;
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

function checkAllowedKeys(
  obj: Record<string, unknown>,
  allowed: Set<string>,
  ctx: string,
  errors: string[],
): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      errors.push(`Disallowed key "${key}" in ${ctx}.`);
    }
  }
}

function resolveBoundToken(
  rawBound: string,
  dimBounds: Readonly<Record<string, number>>,
  unbounded: Set<string>,
): number | null {
  const trimmed = rawBound.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  if (trimmed in dimBounds) return dimBounds[trimmed] ?? null;
  unbounded.add(trimmed);
  return null;
}

/**
 * Pure-browser static resource-bounds check mirroring checkers/bean/sbean.py:analyze_sbean_resources().
 * Catches deeply nested loops and expanded compute bombs (e.g. par B x for 1024 x 1024 x 1024)
 * while allowing bounded sequential sibling loops (e.g. par B with sequential scan_fold/tile_fold/for N).
 */
export function analyzeSbeanResources(
  kind: SbeanKind,
  raceId: string,
  bodyText: string,
  capsuleStageCount: number,
  override?: ResourceLimitsOverride,
): SbeanResourceReport {
  const contractLimits = contractByRaceId.get(raceId)?.resource_limits ?? {};
  const dimBounds: Record<string, number> = {
    ...DEFAULT_SYMBOLIC_DIM_BOUNDS,
    ...(override?.symbolic_dim_bounds ?? {}),
  };
  const maxLoopDepth = override?.max_loop_nesting_depth ?? DEFAULT_MAX_LOOP_NESTING_DEPTH;
  const maxLoopTrip = override?.max_loop_trip_count ?? contractLimits.max_loop_trip_count ?? DEFAULT_MAX_LOOP_TRIP_COUNT;
  const maxExpandedOps = override?.max_expanded_ops ?? contractLimits.max_expanded_ops ?? DEFAULT_MAX_EXPANDED_OPS;
  const maxStages = override?.max_capsule_stages ?? contractLimits.max_capsule_stages ?? SBEAN_MAX_STAGES;

  const violations: string[] = [];
  const unboundedSet = new Set<string>();
  let maxDepthSeen = 0;
  let maxProduct: number | null = 1;
  let maxExpanded: number | null = 0;

  if (kind === 'cbean') {
    if (capsuleStageCount > maxStages) {
      violations.push(
        `Resource bounds exceeded: capsule stage count ${capsuleStageCount} exceeds max_capsule_stages=${maxStages}.`,
      );
    }
    return {
      ok: violations.length === 0,
      violations,
      loopNestingDepth: 0,
      maxLoopTripProduct: null,
      estimatedExpandedOps: capsuleStageCount,
      unboundedSymbols: [],
    };
  }

  // Track brace-scoped loop nesting for par / for / scan_fold / tile_fold
  const loopRe = /\b(?:par|for|scan_fold|tile_fold)\s+[A-Za-z_][A-Za-z0-9_]*\s+in\s+(\d+)\.\.([A-Za-z0-9_]+)/;
  const stack: Array<{ braceDepth: number; trip: number | null; bodyOps: number }> = [];
  let braceDepth = 0;
  let hasUnboundedLoop = false;

  const lines = bodyText.replace(/\r\n?/g, '\n').split('\n');
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) continue;

    const match = loopRe.exec(trimmed);
    const opensBefore = (trimmed.match(/\{/g) ?? []).length;
    const closesBefore = (trimmed.match(/\}/g) ?? []).length;

    if (match && match[1] !== undefined && match[2] !== undefined) {
      const startVal = Number(match[1]);
      const endVal = resolveBoundToken(match[2], dimBounds, unboundedSet);
      let trip: number | null = null;
      if (endVal === null) {
        hasUnboundedLoop = true;
      } else {
        trip = Math.max(0, endVal - startVal);
        if (trip > maxLoopTrip) {
          violations.push(
            `Resource bounds exceeded: loop trip count ${trip.toLocaleString('en-US')} exceeds max_loop_trip_count=${maxLoopTrip.toLocaleString('en-US')}.`,
          );
        }
      }
      braceDepth += opensBefore;
      stack.push({ braceDepth, trip, bodyOps: 0 });
      if (stack.length > maxDepthSeen) maxDepthSeen = stack.length;

      let prod: number | null = 1;
      for (const frame of stack) {
        if (frame.trip === null) {
          prod = null;
          break;
        }
        prod = Math.min(Number.MAX_SAFE_INTEGER, prod * Math.max(1, frame.trip));
      }
      if (prod === null) {
        maxProduct = null;
      } else if (maxProduct !== null && prod > maxProduct) {
        maxProduct = prod;
      }
      braceDepth = Math.max(0, braceDepth - closesBefore);
      while (stack.length > 0 && braceDepth < (stack[stack.length - 1]?.braceDepth ?? 0)) {
        stack.pop();
      }
      continue;
    }

    // Count rough arithmetic/assignment ops inside loops
    if (/\b(?:let|:=)\b/.test(trimmed) && stack.length > 0) {
      let prod: number | null = 1;
      for (const frame of stack) {
        if (frame.trip === null) {
          prod = null;
          break;
        }
        prod = Math.min(Number.MAX_SAFE_INTEGER, prod * Math.max(1, frame.trip));
      }
      if (prod !== null && maxExpanded !== null) {
        maxExpanded = Math.min(Number.MAX_SAFE_INTEGER, maxExpanded + prod);
      } else if (prod === null) {
        maxExpanded = null;
      }
    }

    braceDepth += opensBefore;
    braceDepth = Math.max(0, braceDepth - closesBefore);
    while (stack.length > 0 && braceDepth < (stack[stack.length - 1]?.braceDepth ?? 0)) {
      stack.pop();
    }
  }

  if (maxDepthSeen > maxLoopDepth) {
    violations.push(
      `Resource bounds exceeded: loop nesting depth ${maxDepthSeen} exceeds max_loop_nesting_depth=${maxLoopDepth}.`,
    );
  }
  if (hasUnboundedLoop && unboundedSet.size > 0) {
    violations.push(
      `Resource bounds exceeded: unbounded symbolic loop dimension(s): ${Array.from(unboundedSet).sort().join(', ')}.`,
    );
  }
  if (maxProduct !== null && maxProduct > maxExpandedOps) {
    violations.push(
      `Resource bounds exceeded: worst-case loop iteration product ${maxProduct.toLocaleString('en-US')} exceeds max_expanded_ops=${maxExpandedOps.toLocaleString('en-US')}.`,
    );
  }
  if (maxExpanded !== null && maxExpanded > maxExpandedOps) {
    violations.push(
      `Resource bounds exceeded: estimated expanded ops ${maxExpanded.toLocaleString('en-US')} exceeds max_expanded_ops=${maxExpandedOps.toLocaleString('en-US')}.`,
    );
  }

  return {
    ok: violations.length === 0,
    violations,
    loopNestingDepth: maxDepthSeen,
    maxLoopTripProduct: maxProduct,
    estimatedExpandedOps: maxExpanded,
    unboundedSymbols: Array.from(unboundedSet).sort(),
  };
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
  const dagObj = dag as Record<string, unknown>;
  checkAllowedKeys(dagObj, CBEAN_DAG_KEYS, `capsule_json.${dagName}`, errors);

  const intermediates = dagObj['intermediates'];
  if (Array.isArray(intermediates)) {
    intermediates.forEach((item, idx) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        checkAllowedKeys(
          item as Record<string, unknown>,
          CBEAN_INTERMEDIATE_KEYS,
          `capsule_json.${dagName}.intermediates[${idx}]`,
          errors,
        );
      }
    });
  }

  const stages = dagObj['stages'];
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
    checkAllowedKeys(rec, CBEAN_STAGE_KEYS, `capsule_json.${dagName}.stages[${i}]`, errors);

    if (rec['control'] && typeof rec['control'] === 'object' && !Array.isArray(rec['control'])) {
      checkAllowedKeys(
        rec['control'] as Record<string, unknown>,
        CBEAN_CONTROL_KEYS,
        `capsule_json.${dagName}.stages[${i}].control`,
        errors,
      );
    }
    if (Array.isArray(rec['cute_layouts'])) {
      (rec['cute_layouts'] as unknown[]).forEach((cl, j) => {
        if (cl && typeof cl === 'object' && !Array.isArray(cl)) {
          checkAllowedKeys(
            cl as Record<string, unknown>,
            CBEAN_CUTE_LAYOUT_KEYS,
            `capsule_json.${dagName}.stages[${i}].cute_layouts[${j}]`,
            errors,
          );
        }
      });
    }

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
export function validateSbean(
  rawSource: string,
  options?: SbeanValidateOptions,
): SbeanValidationResult {
  const errors: string[] = [];
  const contractErrors: string[] = [];
  const warnings: string[] = [
    'Client-side static check only. Final acceptance requires server-side checkers.bean.sbean validation, semantic checking, and independent Lean 4 kernel replay. Compilation != proof.',
  ];
  const emptyResources: SbeanResourceReport = {
    ok: false,
    violations: [],
    loopNestingDepth: 0,
    maxLoopTripProduct: null,
    estimatedExpandedOps: null,
    unboundedSymbols: [],
  };

  if (typeof rawSource !== 'string') {
    return {
      ok: false,
      syntaxOk: false,
      contractOk: true,
      contractErrors: [],
      errors: ['Provide UTF-8 .sbean text.'],
      warnings,
      header: null,
      byteLength: 0,
      lineCount: 0,
      maxDepth: 0,
      stageCount: 0,
      hasBwdDag: false,
      capsuleJson: null,
      resources: emptyResources,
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

  // Mandatory 5-line header block immediately at top.
  const directives = new Map<string, string>();
  let headerEnded = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim();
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
          checkAllowedKeys(capsuleJson, CBEAN_TOP_KEYS, 'capsule_json', errors);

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
          const metadata = capsuleJson['metadata'];
          if (metadata !== undefined) {
            if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) {
              errors.push('capsule_json "metadata" must be an object.');
            } else {
              checkAllowedKeys(
                metadata as Record<string, unknown>,
                CBEAN_ALLOWED_METADATA_KEYS,
                'capsule_json.metadata',
                errors,
              );
            }
          }
          const ioSig = capsuleJson['io_sig'];
          if (ioSig && typeof ioSig === 'object' && !Array.isArray(ioSig)) {
            const ioObj = ioSig as Record<string, unknown>;
            checkAllowedKeys(ioObj, CBEAN_IO_SIG_KEYS, 'capsule_json.io_sig', errors);
            for (const listName of ['inputs', 'outputs'] as const) {
              const items = ioObj[listName];
              if (Array.isArray(items)) {
                items.forEach((p, idx) => {
                  if (p && typeof p === 'object' && !Array.isArray(p)) {
                    checkAllowedKeys(
                      p as Record<string, unknown>,
                      CBEAN_PARAM_KEYS,
                      `capsule_json.io_sig.${listName}[${idx}]`,
                      errors,
                    );
                  }
                });
              }
            }
          }
          const stateSig = capsuleJson['state_sig'];
          if (Array.isArray(stateSig)) {
            stateSig.forEach((s, idx) => {
              if (s && typeof s === 'object' && !Array.isArray(s)) {
                const sObj = s as Record<string, unknown>;
                checkAllowedKeys(sObj, CBEAN_STATE_KEYS, `capsule_json.state_sig[${idx}]`, errors);
                if (sObj['init_kind'] === 'custom') {
                  errors.push('state_sig entries may not use init_kind "custom".');
                }
              }
            });
          }
          const mutState = capsuleJson['mut_state'];
          if (Array.isArray(mutState)) {
            mutState.forEach((m, idx) => {
              if (m && typeof m === 'object' && !Array.isArray(m)) {
                checkAllowedKeys(
                  m as Record<string, unknown>,
                  CBEAN_MUT_STATE_KEYS,
                  `capsule_json.mut_state[${idx}]`,
                  errors,
                );
              }
            });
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

    const needsBwd = Boolean(options?.requiresBackward) || raceRequiresBackward(header.race);
    if (needsBwd && !hasBwdDag) {
      const bwdMsg = `Training race ${header.race} requires a non-empty bwd_dag inside capsule_json (no forward-only shortcuts).`;
      contractErrors.push(bwdMsg);
      errors.push(bwdMsg);
    }
  }

  const syntaxErrorsCount = errors.length - contractErrors.length;
  const syntaxOk = syntaxErrorsCount === 0;

  if (header) {
    if (options?.expectedRace && header.race !== options.expectedRace) {
      const msg = `Header #@race "${header.race}" does not match selected target "${options.expectedRace}".`;
      contractErrors.push(msg);
      errors.push(msg);
    }
    if (options?.expectedSpecVersion !== undefined && header.specVersion !== options.expectedSpecVersion) {
      const msg = `Header #@spec_version ${header.specVersion} does not match current version ${options.expectedSpecVersion} for ${options.expectedRace ?? header.race}.`;
      contractErrors.push(msg);
      errors.push(msg);
    }
    if (options?.acceptedKinds && !options.acceptedKinds.includes(header.kind)) {
      const msg = `Kind "${header.kind}" is not accepted for ${options.expectedRace ?? header.race} (accepted: ${options.acceptedKinds.join(', ')}).`;
      contractErrors.push(msg);
      errors.push(msg);
    }
  }

  const resources = header
    ? analyzeSbeanResources(header.kind, header.race, bodyText, stageCount, options?.limitsOverride)
    : emptyResources;
  if (header && !resources.ok) {
    errors.push(...resources.violations);
  }

  const finalSyntaxOk = syntaxOk && (!header || resources.ok);
  const contractOk = contractErrors.length === 0;

  return {
    ok: finalSyntaxOk && contractOk && errors.length === 0,
    syntaxOk: finalSyntaxOk,
    contractOk,
    contractErrors,
    errors,
    warnings,
    header,
    byteLength,
    lineCount,
    maxDepth,
    stageCount,
    hasBwdDag,
    capsuleJson,
    resources,
  };
}

/**
 * Generates a minimal syntax-only `#@kind bean` skeleton (non-solution) for the exact target race ID and version.
 * Never embeds M03 or A01 payload text for other families.
 */
export function buildBeanSyntaxTemplate(raceId: string, specVersion: number): string {
  const safeName = `r2z_${raceId.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_template`;
  return [
    '#@sbean version=1',
    '#@kind bean',
    `#@race ${raceId}`,
    `#@spec_version ${specVersion}`,
    '#@parent none',
    `// Syntax-only template (non-solution) for ${raceId} v${specVersion}.`,
    `bean ${safeName}(x: i32[B, 2]) -> (y: i32[B, 2]) {`,
    '  par p in 0..B {',
    '    let x0 = x[p, 0]',
    '    let x1 = x[p, 1]',
    '    y[p, 0] := x0',
    '    y[p, 1] := x1',
    '  }',
    '}',
  ].join('\n');
}

/**
 * Generates a minimal syntax-only `#@kind cbean` skeleton (non-solution) for the exact target race ID and version.
 * Includes a labelled non-solution bwd_dag placeholder when `requiresBackward` is true.
 */
export function buildCbeanSyntaxTemplate(
  raceId: string,
  specVersion: number,
  requiresBackward: boolean,
): string {
  const safeName = `r2z_${raceId.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_template`;
  const bwdStages = requiresBackward
    ? [
        {
          control: { cond_id: 0, first: null, kind: 'noop', max_iters: 1, second: null, smem_bytes: 0 },
          cute_layouts: [],
          dim_bindings: {},
          extern_desc: {},
          extern_kind: null,
          fallback_bean_spec: null,
          gbean_v2_text:
            'version 2\nsig bwd_placeholder(dy: bf16[B, D]) -> (dx: bf16[B, D])\nisa_dict 0:enter_par:1:1.2 1:load_tensor:1:1.6 2:store_out:1:1.5 3:end_block:1:1.4\nconsts 0.0 1.0 -1.0 0.5 2.0 -0.5 0.25 0.1 0.79788456 0.044715 0.70710678 1e-05 -1e+30 10.0 0.01 -2.0\niconsts 0 1 2 -1 4 8 16 32\ngene 0 0 0 0 6 0 0 0 0 1 7 0 1 0 10 0 0 0 2 0 10 0 0 0 3 0 0 0 0 0 3 0 0 0 0 0\n',
          grid_dims: ['auto', 'auto', 'auto'],
          inputs: { dy: 'dy' },
          kind: 'gbean_v2',
          outputs: { dx: 'dx' },
          regs_per_thread_est: 64,
          schedule_ir: null,
          smem_bytes_override: null,
          smem_fuse_group: null,
          stage_id: 'bwd_placeholder_non_solution',
          workspace_bytes: 0,
        },
      ]
    : [];
  const capsulePayload = JSON.stringify(
    {
      assumptions: [],
      bwd_dag: {
        explicit_edges: [],
        extra_io_inputs: requiresBackward ? [{ dtype: 'bf16', name: 'dy', shape: ['B', 'D'] }] : [],
        extra_io_outputs: requiresBackward ? [{ dtype: 'bf16', name: 'dx', shape: ['B', 'D'] }] : [],
        intermediates: [],
        name: 'bwd',
        stages: bwdStages,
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
              'version 2\nsig fwd_placeholder(x: bf16[B, D]) -> (y: bf16[B, D])\nisa_dict 0:enter_par:1:1.2 1:load_tensor:1:1.6 2:store_out:1:1.5 3:end_block:1:1.4\nconsts 0.0 1.0 -1.0 0.5 2.0 -0.5 0.25 0.1 0.79788456 0.044715 0.70710678 1e-05 -1e+30 10.0 0.01 -2.0\niconsts 0 1 2 -1 4 8 16 32\ngene 0 0 0 0 6 0 0 0 0 1 7 0 1 0 10 0 0 0 2 0 10 0 0 0 3 0 0 0 0 0 3 0 0 0 0 0\n',
            grid_dims: ['auto', 'auto', 'auto'],
            inputs: { x: 'x' },
            kind: 'gbean_v2',
            outputs: { y: 'y' },
            regs_per_thread_est: 64,
            schedule_ir: null,
            smem_bytes_override: null,
            smem_fuse_group: null,
            stage_id: 'fwd_placeholder_non_solution',
            workspace_bytes: 0,
          },
        ],
      },
      io_sig: {
        inputs: [{ dtype: 'bf16', name: 'x', shape: ['B', 'D'] }],
        outputs: [{ dtype: 'bf16', name: 'y', shape: ['B', 'D'] }],
      },
      metadata: {
        description: `Syntax-only template (non-solution) for ${raceId} v${specVersion}.`,
        is_parser_fixture: true,
        target_race: raceId,
      },
      mut_state: [],
      name: safeName,
      state_sig: [],
      version: 1,
    },
    null,
    2,
  );
  return [
    '#@sbean version=1',
    '#@kind cbean',
    `#@race ${raceId}`,
    `#@spec_version ${specVersion}`,
    '#@parent none',
    'cbean 1',
    `capsule ${safeName}`,
    'io_sig (x:bf16[B,D]) -> (y:bf16[B,D])',
    'state_sig ()',
    'capsule_json <<EOF',
    capsulePayload,
    'EOF',
  ].join('\n');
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
