// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Client-side static validator & resource-bounds analyzer for Safe Bean (.sbean v2 & v1).
 * Aligned with race-to-zero-engine/checkers/bean/sbean.py and SBEAN_SPEC.md.
 *
 * Discover however you want. Submit in Safe Bean. Everyone can verify.
 *
 * Trust boundary: Static client validation improves contributor feedback only.
 * Authoritative acceptance always requires offline server-side `checkers.bean.sbean`
 * validation, resource checks, semantic checks, and independent Lean 4 kernel replay.
 * Compilation != proof.
 */

import { parseJsonStrict, JsonParseError } from './scoring';

export const SBEAN_MAX_BYTES = 32_768;
export const SBEAN_MAX_LINES = 400;
export const SBEAN_V2_MAX_BYTES = 65_536;
export const SBEAN_V2_MAX_LINES = 1_200;
export const SBEAN_V2_MAX_AST_NODES = 8_192;
export const SBEAN_V2_MAX_WIRES = 4_096;
export const SBEAN_MAX_DEPTH = 16;
export const SBEAN_MAX_STAGES = 16;
export const DEFAULT_MAX_LOOP_NESTING_DEPTH = 4;
export const DEFAULT_MAX_LOOP_TRIP_COUNT = 1024;
export const DEFAULT_MAX_EXPANDED_OPS = 8192;
export const DEFAULT_SYMBOLIC_DIM_BOUNDS: Readonly<Record<string, number>> = { B: 16 };

export type SbeanKind = 'alg' | 'bound' | 'bean' | 'cbean';
export type SbeanRejectionCategory =
  | 'invalid_syntax'
  | 'resource_limit_exceeded'
  | 'certificate_mismatch'
  | 'unsupported_proof_strategy'
  | 'mathematically_incorrect'
  | 'lower_bound_verifier_disabled'
  | null;

export interface SbeanHeader {
  version: 1 | 2;
  kind: SbeanKind;
  race: string;
  specVersion: number;
  case?: string | null;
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

export interface BitDagSummary {
  inputs: number;
  outputs: number;
  costMode: 'total' | 'nonlinear';
  opCount: number;
  nonlinearOpCount: number;
  cost: number;
}

export interface TropDagSummary {
  inputs: number;
  outputs: number;
  semiring: 'min_plus' | 'max_plus';
  opCount: number;
  cost: number;
}

export interface MemSchedSummary {
  capacity: number;
  allowRecompute: boolean;
  instrCount: number;
}

export interface FusionRematDagSummary {
  name: string;
  capacity: number;
  allowRecompute: boolean;
  instrCount: number;
}

export interface DynMaskCoverSummary {
  name: string;
  numQ: number;
  numK: number;
  claimedCost: number | null;
  tileCount: number;
  residualCount: number;
}

export interface BilinTensorSummary {
  name: string;
  nA: number;
  nB: number;
  nC: number;
  denom: number;
  rank: number;
  addOps: number;
  cost: number;
}

export interface PolyApproxSummary {
  name: string;
  scale: number;
  stepCount: number;
  maxDegree: number;
  allStepsOdd: boolean;
  matmulsGeneral: number;
  matmulsOdd: number;
}

export interface QuantLinearSummary {
  name: string;
  inputs: number;
  outputs: number;
  opCount: number;
  depth: number;
  cost: number;
}

export interface PolyDagApproxSummary {
  name: string;
  outputs: number;
  nodeCount: number;
  mulCount: number;
}

export interface HierScheduleSummary {
  name: string;
  regCapacity: number;
  sramCapacity: number;
  allowRecompute: boolean;
  instrCount: number;
}

export interface CommCompScheduleSummary {
  name: string;
  ranks: number;
  chunks: number;
  tasks: number;
  eventCount: number;
}

export interface GraphElimSummary {
  name: string;
  mode: 'jacobian' | 'fill_in';
  orderLen: number;
}

export interface SbeanAlgSummary {
  bitdag?: BitDagSummary;
  tropdag?: TropDagSummary;
  memsched?: MemSchedSummary;
  fusionRematDag?: FusionRematDagSummary;
  dynMaskCover?: DynMaskCoverSummary;
  bilinTensor?: BilinTensorSummary;
  polyApprox?: PolyApproxSummary;
  quantLinear?: QuantLinearSummary;
  polyDagApprox?: PolyDagApproxSummary;
  hierSchedule?: HierScheduleSummary;
  commCompSchedule?: CommCompScheduleSummary;
  graphElim?: GraphElimSummary;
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
  caseId?: string | null;
  rejectionCategory?: SbeanRejectionCategory;
  algSummary?: SbeanAlgSummary;
}

export interface ContractLite {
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

export interface FamilyLite {
  id: string;
  contract?: ContractLite;
}

const contractByRaceId = new Map<string, ContractLite>();

export function registerRaceContracts(
  families: readonly FamilyLite[],
): void {
  contractByRaceId.clear();
  for (const fam of families) {
    if (fam && typeof fam.id === 'string' && fam.contract) {
      contractByRaceId.set(fam.id, fam.contract);
    }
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

const RACE_ID_RE = /^(?:[A-Z][0-9]{2}|(?:CL|AD|SP)[0-9]{2}|ML[0-9]{3}|demo-spmv|demo-causal|demo-ternary)$/;
const CASE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SPEC_VERSION_RE = /^[1-9][0-9]*$/;
const ENTRY_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const DIRECTIVE_RE = /^#@([a-z_]+)\s+(.*)$/;
const REQUIRED_DIRECTIVES = ['sbean', 'kind', 'race', 'spec_version', 'parent'] as const;
const ALLOWED_V2_DIRECTIVES = ['sbean', 'kind', 'race', 'spec_version', 'case', 'parent'] as const;
const BOUND_STRATEGIES = new Set([
  'exhaustive_finite',
  'inequality',
  'combinatorial',
  'sat_unsat',
  'compositional',
  'lean_theorem',
]);
const DAG_OPS = new Set(['neg', 'add', 'sub', 'mul', 'scale', 'min', 'max', 'xor', 'select']);
const MAX_SCALE_COEFF_ABS = 1_000_000;
const MAX_TILES_COUNT = 4_096;
const MAX_GROUPS_COUNT = 1_024;
const MAX_CODEC_LENGTH = 4_096;
const MAX_BITPACK_WORD = (1n << 64n) - 1n;
const BITDAG_MAX_INPUTS = 8;
const BITDAG_MAX_OUTPUTS = 16;
const BITDAG_MAX_OPS = 256;
const TROPDAG_MAX_INPUTS = 16;
const TROPDAG_MAX_OUTPUTS = 16;
const TROPDAG_MAX_OPS = 256;
const TROPDAG_MAX_CONST_ABS = 10_000;
const MEMSCHED_MAX_CAPACITY = 64;
const MEMSCHED_MAX_INSTRS = 512;
const MEMSCHED_MAX_ID = 255;
const FUSION_REMAT_MAX_CAPACITY = 256;
const FUSION_REMAT_MAX_INSTRS = 512;
const FUSION_REMAT_MAX_ID = 255;
const DYN_MASK_MAX_DIM = 64;
const DYN_MASK_MAX_TILES = 512;
const DYN_MASK_MAX_RESIDUAL = 4_096;
const DYN_MASK_MAX_COST = 1_000_000_000;
const BILIN_TENSOR_MAX_DIM = 64;
const BILIN_TENSOR_MAX_DENOM = 1_000_000;
const BILIN_TENSOR_MAX_TERMS = 128;
const BILIN_TENSOR_MAX_COEFF_ABS = 1_000_000;
const POLY_APPROX_MAX_SCALE = 1_000_000_000;
const POLY_APPROX_MAX_STEPS = 20;
const POLY_APPROX_MAX_COEFFS = 10;
const POLY_APPROX_MAX_COEFF_ABS = 1_000_000_000_000n;
const QUANT_LINEAR_MAX_DIM = 128;
const QUANT_LINEAR_MAX_OPS = 1_024;
const QUANT_LINEAR_MAX_SHIFT = 12;

function parseCanonSignedBigIntToken(tok: string): bigint | null {
  if (!/^(?:0|-?[1-9][0-9]*)$/.test(tok)) return null;
  try {
    return BigInt(tok);
  } catch {
    return null;
  }
}

function splitTopLevelBracketArgs(raw: string): string[] | null {
  const parts: string[] = [];
  let bracketDepth = 0;
  let parenDepth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '[') bracketDepth += 1;
    else if (ch === ']') {
      bracketDepth -= 1;
      if (bracketDepth < 0) return null;
    } else if (ch === '(') parenDepth += 1;
    else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth < 0) return null;
    } else if (ch === ',' && bracketDepth === 0 && parenDepth === 0) {
      parts.push(raw.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (bracketDepth !== 0 || parenDepth !== 0) return null;
  parts.push(raw.slice(start).trim());
  return parts;
}

function parseSparseTensorList(
  raw: string,
  dim: number,
  label: string,
  lc: string,
  errors: string[],
  markSyntax: () => void,
  markLimit: () => void,
): Array<[number, number]> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    errors.push(`${lc}: bilin_tensor ${label} must be a bracketed list [(idx, coeff), ...].`);
    markSyntax();
    return null;
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) {
    errors.push(`${lc}: bilin_tensor ${label} list must be non-empty.`);
    markSyntax();
    return null;
  }
  const pairTokens = splitTopLevelBracketArgs(inner);
  if (!pairTokens || pairTokens.some((t) => !t)) {
    errors.push(`${lc}: bilin_tensor ${label} has malformed tuple syntax.`);
    markSyntax();
    return null;
  }
  const pairs: Array<[number, number]> = [];
  let prevIdx = -1;
  for (const tok of pairTokens) {
    const pm = /^\(\s*([0-9]+)\s*,\s*(-?[0-9]+)\s*\)$/.exec(tok);
    if (!pm) {
      errors.push(`${lc}: bilin_tensor ${label} entry "${tok.slice(0, 32)}" must be (idx, coeff).`);
      markSyntax();
      return null;
    }
    const idx = parseCanonNatToken(pm[1]!);
    const coeffBig = parseCanonSignedBigIntToken(pm[2]!);
    if (idx === null || coeffBig === null) {
      errors.push(`${lc}: bilin_tensor ${label} entry "${tok.slice(0, 32)}" uses non-canonical integer.`);
      markSyntax();
      return null;
    }
    if (idx < 0 || idx >= dim) {
      errors.push(`${lc}: bilin_tensor ${label} index ${idx} out of bounds (expected 0..${Math.max(0, dim - 1)}).`);
      markSyntax();
      return null;
    }
    if (idx <= prevIdx) {
      errors.push(`${lc}: bilin_tensor ${label} indices must be strictly increasing (got ${idx} after ${prevIdx}).`);
      markSyntax();
      return null;
    }
    prevIdx = idx;
    if (coeffBig === 0n) {
      errors.push(`${lc}: bilin_tensor ${label} coeff must be non-zero at index ${idx}.`);
      markSyntax();
      return null;
    }
    if (coeffBig > BigInt(BILIN_TENSOR_MAX_COEFF_ABS) || coeffBig < -BigInt(BILIN_TENSOR_MAX_COEFF_ABS)) {
      errors.push(
        `${lc}: bilin_tensor ${label} coeff ${coeffBig.toString()} exceeds max abs ${BILIN_TENSOR_MAX_COEFF_ABS}.`,
      );
      markLimit();
      return null;
    }
    pairs.push([idx, Number(coeffBig)]);
  }
  return pairs;
}

function circuitRefDepth(ref: string, nInputs: number, opDepths: number[]): number | null {
  const xm = /^x(0|[1-9][0-9]*)$/.exec(ref);
  if (xm) {
    const idx = Number(xm[1]);
    return Number.isSafeInteger(idx) && idx >= 0 && idx < nInputs ? 0 : null;
  }
  const tm = /^t(0|[1-9][0-9]*)$/.exec(ref);
  if (tm) {
    const idx = Number(tm[1]);
    return Number.isSafeInteger(idx) && idx >= 0 && idx < opDepths.length ? (opDepths[idx] ?? null) : null;
  }
  return null;
}

function parseCanonNatToken(tok: string): number | null {
  if (!/^(?:0|[1-9][0-9]*)$/.test(tok)) return null;
  const val = Number(tok);
  return Number.isSafeInteger(val) ? val : null;
}

function isValidCircuitRef(
  ref: string,
  nInputs: number,
  definedOps: number,
): { ok: true } | { ok: false; reason: string } {
  const xm = /^x(0|[1-9][0-9]*)$/.exec(ref);
  if (xm) {
    const idx = Number(xm[1]);
    if (!Number.isSafeInteger(idx) || idx < 0 || idx >= nInputs) {
      return { ok: false, reason: `input "${ref}" out of bounds (expected x0..x${Math.max(0, nInputs - 1)})` };
    }
    return { ok: true };
  }
  const tm = /^t(0|[1-9][0-9]*)$/.exec(ref);
  if (tm) {
    const idx = Number(tm[1]);
    if (!Number.isSafeInteger(idx) || idx < 0 || idx >= definedOps) {
      return {
        ok: false,
        reason:
          definedOps === 0
            ? `forward/undefined temp "${ref}" (no earlier gates defined)`
            : `forward/undefined temp "${ref}" (expected earlier t0..t${definedOps - 1})`,
      };
    }
    return { ok: true };
  }
  return { ok: false, reason: `invalid operand "${ref}" (expected x<i> or earlier t<k>)` };
}

function scanSemicolonStmts(
  body: string,
  baseOffset: number,
  fullText: string,
  baseLine: number,
  label: string,
  errors: string[],
): Array<{ stmt: string; lc: string }> | null {
  const out: Array<{ stmt: string; lc: string }> = [];
  let pos = 0;
  while (pos < body.length) {
    while (pos < body.length && /\s/.test(body[pos]!)) pos += 1;
    if (pos >= body.length) break;
    const semi = body.indexOf(';', pos);
    const lc = lineColAt(fullText, baseOffset + pos, baseLine);
    if (semi < 0) {
      const rem = body.slice(pos).trim();
      errors.push(`${lc}: ${label} missing terminating ";" after "${rem.slice(0, 48)}".`);
      return null;
    }
    const stmt = body.slice(pos, semi).trim();
    if (stmt.length > 0) out.push({ stmt, lc });
    pos = semi + 1;
  }
  return out;
}

const WITNESS_ALLOWED_FIELDS: Readonly<Record<string, ReadonlySet<string>>> = {
  shortest_path: new Set(['path', 'pot']),
  apsp: new Set(['dist', 'parent']),
  bellman_ford: new Set(['mode', 'dist', 'parent', 'reachPath', 'cyclePath']),
  max_flow: new Set(['flow', 'cut']),
  bipartite_matching: new Set(['matching', 'coverLeft', 'coverRight']),
  scc: new Set(['comp', 'topo', 'compWalks']),
  triangle_count: new Set(['triangles']),
  mst: new Set(['treeEdgeIndices', 'depth', 'parentEdge', 'cyclePaths']),
  stable_sort: new Set(['perm']),
  edit_distance: new Set(['script', 'dp']),
};

function stripLineCommentsPreservePos(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      let inStr = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i - 1] !== '\\') inStr = !inStr;
        if (!inStr && ch === '/' && line[i + 1] === '/') {
          return line.slice(0, i) + ' '.repeat(line.length - i);
        }
      }
      return line;
    })
    .join('\n');
}

function lineColAt(text: string, offset: number, baseLine = 1): string {
  const slice = text.slice(0, Math.max(0, offset));
  const parts = slice.split('\n');
  const line = baseLine + parts.length - 1;
  const col = (parts[parts.length - 1]?.length ?? 0) + 1;
  return `${line}:${col}`;
}

function findMatchingBrace(text: string, openIdx: number): number {
  let depth = 0;
  let inStr = false;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && text[i - 1] !== '\\') inStr = !inStr;
    if (inStr) continue;
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseIntList(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (trimmed === '') return [];
  const parts = trimmed.split(',');
  const out: number[] = [];
  for (const part of parts) {
    const tok = part.trim();
    if (!/^(?:0|[1-9][0-9]*)$/.test(tok)) return null;
    const val = Number(tok);
    if (!Number.isSafeInteger(val)) return null;
    out.push(val);
  }
  return out;
}

function parseSintToken(tok: string): number | null {
  if (!/^-?(?:0|[1-9][0-9]*)$/.test(tok)) return null;
  const val = Number(tok);
  if (!Number.isSafeInteger(val)) return null;
  return val;
}

function parseSintList(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (trimmed === '') return [];
  const out: number[] = [];
  for (const part of trimmed.split(',')) {
    const val = parseSintToken(part.trim());
    if (val === null) return null;
    out.push(val);
  }
  return out;
}

function parseBigNatList(raw: string): bigint[] | null {
  const trimmed = raw.trim();
  if (trimmed === '') return [];
  const out: bigint[] = [];
  for (const part of trimmed.split(',')) {
    const tok = part.trim();
    if (!/^(?:0|[1-9][0-9]*)$/.test(tok)) return null;
    try {
      out.push(BigInt(tok));
    } catch {
      return null;
    }
  }
  return out;
}

function splitTopLevelItems(raw: string): string[] | null {
  const trimmed = raw.trim();
  if (trimmed === '') return [];
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    if (ch === '[' || ch === '(') depth += 1;
    else if (ch === ']' || ch === ')') {
      depth -= 1;
      if (depth < 0) return null;
    } else if (ch === ',' && depth === 0) {
      items.push(trimmed.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (depth !== 0) return null;
  items.push(trimmed.slice(start).trim());
  return items.some((s) => s.length === 0) ? null : items;
}

function parseBracketList(raw: string): string[] | null {
  const t = raw.trim();
  if (!t.startsWith('[') || !t.endsWith(']')) return null;
  return splitTopLevelItems(t.slice(1, -1));
}

function parseOptNatList(raw: string): (number | null)[] | null {
  const items = parseBracketList(raw);
  if (!items) return null;
  const out: (number | null)[] = [];
  for (const item of items) {
    if (item === 'none') out.push(null);
    else if (/^(?:0|[1-9][0-9]*)$/.test(item) && Number.isSafeInteger(Number(item))) out.push(Number(item));
    else return null;
  }
  return out;
}

function parseOptSintList(raw: string): (number | null)[] | null {
  const items = parseBracketList(raw);
  if (!items) return null;
  const out: (number | null)[] = [];
  for (const item of items) {
    if (item === 'none') out.push(null);
    else {
      const v = parseSintToken(item);
      if (v === null) return null;
      out.push(v);
    }
  }
  return out;
}

function parseOptNatMatrix(raw: string): ((number | null)[])[] | null {
  const rows = parseBracketList(raw);
  if (!rows) return null;
  const out: ((number | null)[])[] = [];
  for (const r of rows) {
    const parsed = parseOptNatList(r);
    if (!parsed) return null;
    out.push(parsed);
  }
  return out;
}

function parseNatMatrix(raw: string): number[][] | null {
  const rows = parseBracketList(raw);
  if (!rows) return null;
  const out: number[][] = [];
  for (const r of rows) {
    if (!r.startsWith('[') || !r.endsWith(']')) return null;
    const parsed = parseIntList(r.slice(1, -1));
    if (!parsed) return null;
    out.push(parsed);
  }
  return out;
}

function parseBoolList(raw: string): boolean[] | null {
  const items = parseBracketList(raw);
  if (!items) return null;
  const out: boolean[] = [];
  for (const item of items) {
    if (item === 'true') out.push(true);
    else if (item === 'false') out.push(false);
    else return null;
  }
  return out;
}

function parseNatTupleList(raw: string, arity: 2 | 3): number[][] | null {
  const items = parseBracketList(raw);
  if (!items) return null;
  const out: number[][] = [];
  for (const item of items) {
    if (!item.startsWith('(') || !item.endsWith(')')) return null;
    const nums = parseIntList(item.slice(1, -1));
    if (!nums || nums.length !== arity) return null;
    out.push(nums);
  }
  return out;
}

function parseEditScript(raw: string): string[] | null {
  const items = parseBracketList(raw);
  if (!items) return null;
  for (const item of items) {
    if (item === 'match' || item === 'del') continue;
    if (/^(?:sub|ins)\(\s*(?:0|[1-9][0-9]*)\s*\)$/.test(item)) continue;
    return null;
  }
  return items;
}

function validateWitnessBlock(
  kind: string,
  inner: string,
  lc: string,
  errors: string[],
): { ok: boolean; astNodes: number } {
  const allowed = WITNESS_ALLOWED_FIELDS[kind];
  if (!allowed) {
    errors.push(`${lc}: Unsupported witness kind "${kind}".`);
    return { ok: false, astNodes: 1 };
  }
  const fields = new Map<string, string>();
  let astNodes = 1;
  for (const rawStmt of inner.split(';')) {
    const s = rawStmt.trim();
    if (!s) continue;
    const fm = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/.exec(s);
    if (!fm) {
      errors.push(`${lc}: Invalid statement inside witness "${kind}": "${s.slice(0, 48)}". Expected field = value;`);
      return { ok: false, astNodes };
    }
    const key = fm[1]!;
    const val = fm[2]!.trim();
    if (!allowed.has(key)) {
      errors.push(`${lc}: Disallowed field "${key}" in witness kind "${kind}".`);
      return { ok: false, astNodes };
    }
    if (fields.has(key)) {
      errors.push(`${lc}: Duplicate field "${key}" in witness kind "${kind}".`);
      return { ok: false, astNodes };
    }
    fields.set(key, val);
    astNodes += 1;
  }

  const requireExact = (req: string[]): boolean => {
    const got = [...fields.keys()].sort();
    const exp = [...req].sort();
    if (got.length !== exp.length || got.some((g, i) => g !== exp[i])) {
      errors.push(`${lc}: witness "${kind}" requires exact fields [${exp.join(', ')}] (got [${got.join(', ')}]).`);
      return false;
    }
    return true;
  };

  if (kind === 'shortest_path') {
    if (!requireExact(['path', 'pot'])) return { ok: false, astNodes };
    const path = fields.get('path')!;
    const pot = fields.get('pot')!;
    if (!path.startsWith('[') || !path.endsWith(']') || !parseIntList(path.slice(1, -1))) {
      errors.push(`${lc}: witness shortest_path "path" must be a non-negative integer list.`);
    }
    if (!pot.startsWith('[') || !pot.endsWith(']') || !parseIntList(pot.slice(1, -1))) {
      errors.push(`${lc}: witness shortest_path "pot" must be a non-negative integer list.`);
    }
  } else if (kind === 'apsp') {
    if (!requireExact(['dist', 'parent'])) return { ok: false, astNodes };
    const d = parseOptNatMatrix(fields.get('dist')!);
    const p = parseOptNatMatrix(fields.get('parent')!);
    if (!d || d.some((r) => r.length !== d.length)) errors.push(`${lc}: witness apsp "dist" must be a square matrix of nat|none.`);
    if (!p || p.some((r) => r.length !== p.length)) errors.push(`${lc}: witness apsp "parent" must be a square matrix of nat|none.`);
    if (d && p && d.length !== p.length) errors.push(`${lc}: witness apsp "dist" and "parent" dimensions must match.`);
  } else if (kind === 'bellman_ford') {
    const mode = fields.get('mode');
    if (mode === 'distances') {
      if (!requireExact(['mode', 'dist', 'parent'])) return { ok: false, astNodes };
      if (!parseOptSintList(fields.get('dist')!)) errors.push(`${lc}: witness bellman_ford "dist" must be a list of sint|none.`);
      if (!parseOptNatList(fields.get('parent')!)) errors.push(`${lc}: witness bellman_ford "parent" must be a list of nat|none.`);
    } else if (mode === 'neg_cycle') {
      if (!requireExact(['mode', 'reachPath', 'cyclePath'])) return { ok: false, astNodes };
      const rp = fields.get('reachPath')!;
      const cp = fields.get('cyclePath')!;
      if (!rp.startsWith('[') || !rp.endsWith(']') || !parseIntList(rp.slice(1, -1))) {
        errors.push(`${lc}: witness bellman_ford "reachPath" must be a non-negative integer list.`);
      }
      if (!cp.startsWith('[') || !cp.endsWith(']') || !parseIntList(cp.slice(1, -1))) {
        errors.push(`${lc}: witness bellman_ford "cyclePath" must be a non-negative integer list.`);
      }
    } else {
      errors.push(`${lc}: witness bellman_ford requires mode = distances | neg_cycle;`);
    }
  } else if (kind === 'max_flow') {
    if (!requireExact(['flow', 'cut'])) return { ok: false, astNodes };
    const fl = fields.get('flow')!;
    if (!fl.startsWith('[') || !fl.endsWith(']') || !parseIntList(fl.slice(1, -1))) {
      errors.push(`${lc}: witness max_flow "flow" must be a non-negative integer list.`);
    }
    if (!parseBoolList(fields.get('cut')!)) errors.push(`${lc}: witness max_flow "cut" must be a boolean list.`);
  } else if (kind === 'bipartite_matching') {
    if (!requireExact(['matching', 'coverLeft', 'coverRight'])) return { ok: false, astNodes };
    if (!parseNatTupleList(fields.get('matching')!, 2)) errors.push(`${lc}: witness bipartite_matching "matching" must be a list of (l, r) pairs.`);
    const cl = fields.get('coverLeft')!;
    const cr = fields.get('coverRight')!;
    if (!cl.startsWith('[') || !cl.endsWith(']') || !parseIntList(cl.slice(1, -1))) errors.push(`${lc}: witness bipartite_matching "coverLeft" must be a nat list.`);
    if (!cr.startsWith('[') || !cr.endsWith(']') || !parseIntList(cr.slice(1, -1))) errors.push(`${lc}: witness bipartite_matching "coverRight" must be a nat list.`);
  } else if (kind === 'scc') {
    if (!requireExact(['comp', 'topo', 'compWalks'])) return { ok: false, astNodes };
    const comp = fields.get('comp')!;
    const topo = fields.get('topo')!;
    if (!comp.startsWith('[') || !comp.endsWith(']') || !parseIntList(comp.slice(1, -1))) errors.push(`${lc}: witness scc "comp" must be a nat list.`);
    if (!topo.startsWith('[') || !topo.endsWith(']') || !parseIntList(topo.slice(1, -1))) errors.push(`${lc}: witness scc "topo" must be a nat list.`);
    if (!parseNatMatrix(fields.get('compWalks')!)) errors.push(`${lc}: witness scc "compWalks" must be a list of nat lists.`);
  } else if (kind === 'triangle_count') {
    if (!requireExact(['triangles'])) return { ok: false, astNodes };
    const tris = parseNatTupleList(fields.get('triangles')!, 3);
    if (!tris) {
      errors.push(`${lc}: witness triangle_count "triangles" must be a list of (a, b, c) triples.`);
    } else {
      for (const t of tris) {
        if (!(t[0]! < t[1]! && t[1]! < t[2]!)) {
          errors.push(`${lc}: triangle (${t.join(', ')}) vertices must be strictly increasing (a < b < c).`);
          break;
        }
      }
    }
  } else if (kind === 'mst') {
    if (!requireExact(['treeEdgeIndices', 'depth', 'parentEdge', 'cyclePaths'])) return { ok: false, astNodes };
    const te = fields.get('treeEdgeIndices')!;
    const dep = fields.get('depth')!;
    if (!te.startsWith('[') || !te.endsWith(']') || !parseIntList(te.slice(1, -1))) errors.push(`${lc}: witness mst "treeEdgeIndices" must be a nat list.`);
    if (!dep.startsWith('[') || !dep.endsWith(']') || !parseIntList(dep.slice(1, -1))) errors.push(`${lc}: witness mst "depth" must be a nat list.`);
    if (!parseOptNatList(fields.get('parentEdge')!)) errors.push(`${lc}: witness mst "parentEdge" must be a list of nat|none.`);
    if (!parseNatMatrix(fields.get('cyclePaths')!)) errors.push(`${lc}: witness mst "cyclePaths" must be a list of nat lists.`);
  } else if (kind === 'stable_sort') {
    if (!requireExact(['perm'])) return { ok: false, astNodes };
    const pr = fields.get('perm')!;
    const vals = pr.startsWith('[') && pr.endsWith(']') ? parseIntList(pr.slice(1, -1)) : null;
    if (!vals) {
      errors.push(`${lc}: witness stable_sort "perm" must be a non-negative integer list.`);
    } else {
      const seen = new Set<number>();
      for (const v of vals) {
        if (v < 0 || v >= vals.length || seen.has(v)) {
          errors.push(`${lc}: witness stable_sort "perm" must be a bijection of 0..${vals.length - 1}.`);
          break;
        }
        seen.add(v);
      }
    }
  } else if (kind === 'edit_distance') {
    if (!requireExact(['script', 'dp'])) return { ok: false, astNodes };
    if (!parseEditScript(fields.get('script')!)) errors.push(`${lc}: witness edit_distance "script" must contain match, del, ins(n), or sub(n).`);
    if (!parseNatMatrix(fields.get('dp')!)) errors.push(`${lc}: witness edit_distance "dp" must be a matrix of non-negative integers.`);
  }

  return { ok: true, astNodes };
}

function validateCmpBlock(
  body: string,
  baseOffset: number,
  fullText: string,
  baseLine: number,
  width: number,
  maxWires: number,
  label: string,
  errors: string[],
): number {
  const trimmed = body.trim();
  if (!trimmed) return 0;
  const stmts = trimmed.split(';');
  let count = 0;
  let cursor = 0;
  for (const stmt of stmts) {
    const rel = body.indexOf(stmt, cursor);
    cursor = rel >= 0 ? rel + stmt.length : cursor;
    const s = stmt.trim();
    if (!s) continue;
    const m = /^cmp\s*\(\s*([0-9]+)\s*,\s*([0-9]+)\s*\)$/.exec(s);
    const lc = lineColAt(fullText, baseOffset + Math.max(0, rel), baseLine);
    if (!m) {
      errors.push(`${lc}: Invalid statement inside ${label}: "${s.slice(0, 48)}". Expected cmp(i, j);`);
      continue;
    }
    const i = Number(m[1]);
    const j = Number(m[2]);
    if (!Number.isSafeInteger(i) || !Number.isSafeInteger(j) || i < 0 || j <= i || j >= width) {
      errors.push(`${lc}: Wire cmp(${i}, ${j}) out of bounds for width ${width} (require 0 <= i < j < ${width}).`);
    }
    count += 1;
    if (count > maxWires) {
      errors.push(`${lc}: Wire count inside ${label} exceeds limit of ${maxWires}.`);
      break;
    }
  }
  return count;
}

function validateSbeanAlg(
  rawBody: string,
  baseLine: number,
  header: SbeanHeader,
  errors: string[],
): {
  astNodes: number;
  wireCount: number;
  rejectionCategory: SbeanRejectionCategory;
  algSummary: SbeanAlgSummary;
} {
  let astNodes = 1;
  let wireCount = 0;
  let rejectionCategory: SbeanRejectionCategory = null;
  const algSummary: SbeanAlgSummary = {};
  const markLimit = () => {
    if (rejectionCategory === null) rejectionCategory = 'resource_limit_exceeded';
  };
  const markSyntax = () => {
    rejectionCategory = 'invalid_syntax';
  };
  const cleaned = stripLineCommentsPreservePos(rawBody);
  const firstNonWs = cleaned.search(/\S/);
  if (firstNonWs < 0) {
    errors.push(`${baseLine}:1: Empty #@kind alg body. Expected "alg <name> { ... }".`);
    return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
  }
  if (cleaned[firstNonWs] === '{' || cleaned[firstNonWs] === '[') {
    errors.push(`${lineColAt(cleaned, firstNonWs, baseLine)}: Raw JSON is not allowed inside .sbean. Use declarative "alg <name> { ... }" syntax.`);
    return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
  }
  if (hasForbiddenDotDot(cleaned, false)) {
    errors.push(`${baseLine}:1: Blocked path traversal sequence ("..") inside #@kind alg.`);
    rejectionCategory = 'invalid_syntax';
  }
  if (hasForbiddenExtern(cleaned, false)) {
    errors.push(`${baseLine}:1: Blocked token "extern" inside #@kind alg.`);
    rejectionCategory = 'invalid_syntax';
  }

  const modMatch = /^\s*alg\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(cleaned);
  if (!modMatch) {
    errors.push(`${lineColAt(cleaned, firstNonWs, baseLine)}: Expected "alg <name> { ... }" module declaration.`);
    return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
  }
  const openIdx = modMatch[0].length - 1;
  const closeIdx = findMatchingBrace(cleaned, openIdx);
  if (closeIdx < 0) {
    errors.push(`${lineColAt(cleaned, openIdx, baseLine)}: Unclosed "{" in alg module "${modMatch[1]}".`);
    return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
  }
  const trailing = cleaned.slice(closeIdx + 1).trim();
  if (trailing.length > 0) {
    const trIdx = cleaned.indexOf(trailing, closeIdx + 1);
    errors.push(`${lineColAt(cleaned, trIdx, baseLine)}: Unexpected trailing tokens after alg module: "${trailing.slice(0, 48)}".`);
    rejectionCategory = 'invalid_syntax';
  }

  const modInner = cleaned.slice(openIdx + 1, closeIdx);
  const perms = new Map<string, number>();
  const networks = new Map<string, { width: number; topK: number }>();
  let hasSchedule = false;
  let hasNetwork = false;
  let pos = 0;

  while (pos < modInner.length) {
    while (pos < modInner.length && /\s|;/.test(modInner[pos]!)) pos += 1;
    if (pos >= modInner.length) break;
    const lc = lineColAt(cleaned, openIdx + 1 + pos, baseLine);
    const rest = modInner.slice(pos);

    const permM = /^perm\s+([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([0-9]+)\s*\]\s*=\s*\[([^\]]*)\]\s*;/.exec(rest);
    if (permM) {
      const pname = permM[1]!;
      const n = Number(permM[2]);
      const vals = parseIntList(permM[3]!);
      if (perms.has(pname)) errors.push(`${lc}: Duplicate perm declaration "${pname}".`);
      if (!Number.isSafeInteger(n) || n < 1 || n > 4096) {
        errors.push(`${lc}: perm "${pname}" length ${n} must be in 1..4096.`);
      } else if (!vals || vals.length !== n) {
        errors.push(`${lc}: perm "${pname}" expected exactly ${n} non-negative integers.`);
      } else {
        const seen = new Set<number>();
        for (const v of vals) {
          if (v < 0 || v >= n || seen.has(v)) {
            errors.push(`${lc}: perm "${pname}" must be a bijection of 0..${n - 1} (invalid/duplicate index ${v}).`);
            break;
          }
          seen.add(v);
        }
      }
      perms.set(pname, n);
      astNodes += 1 + (vals?.length ?? 0);
      pos += permM[0].length;
      continue;
    }

    const schedM = /^schedule\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*rows\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
    if (schedM) {
      hasSchedule = true;
      const sname = schedM[1]!;
      const rows = Number(schedM[2]);
      const sOpen = openIdx + 1 + pos + schedM[0].length - 1;
      const sClose = findMatchingBrace(cleaned, sOpen);
      if (sClose < 0) {
        errors.push(`${lc}: Unclosed "{" in schedule "${sname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const sBody = cleaned.slice(sOpen + 1, sClose);
      const visitM = /\bvisit\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/.exec(sBody);
      const restoreM = /\brestore\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/.exec(sBody);
      if (!visitM) {
        errors.push(`${lc}: schedule "${sname}" missing "visit <perm>;".`);
      } else {
        const ref = visitM[1]!;
        if (!perms.has(ref)) errors.push(`${lc}: schedule "${sname}" references undefined perm "${ref}".`);
        else if (perms.get(ref) !== rows) {
          errors.push(`${lc}: schedule "${sname}" perm "${ref}" length ${perms.get(ref)} != rows ${rows}.`);
        }
      }
      if (!restoreM) {
        errors.push(`${lc}: schedule "${sname}" missing "restore identity | <perm>;".`);
      } else if (header.race === 'N03' && header.specVersion >= 2 && restoreM[1] !== 'identity') {
        errors.push(`${lc}: N03 v2 schedule "${sname}" requires "restore identity;".`);
      } else if (restoreM[1] !== 'identity' && !perms.has(restoreM[1]!)) {
        errors.push(`${lc}: schedule "${sname}" restore references undefined perm "${restoreM[1]}".`);
      }
      astNodes += 3;
      pos = sClose + 1 - (openIdx + 1);
      continue;
    }

    const netM = /^network\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*width\s*:\s*([0-9]+)\s*,\s*top_k\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
    if (netM) {
      hasNetwork = true;
      const nname = netM[1]!;
      const width = Number(netM[2]);
      const topK = Number(netM[3]);
      const nOpen = openIdx + 1 + pos + netM[0].length - 1;
      const nClose = findMatchingBrace(cleaned, nOpen);
      if (nClose < 0) {
        errors.push(`${lc}: Unclosed "{" in network "${nname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (networks.has(nname)) errors.push(`${lc}: Duplicate network "${nname}".`);
      if (width < 2 || topK < 1 || topK > width) {
        errors.push(`${lc}: network "${nname}" requires width >= 2 and 1 <= top_k <= width.`);
      }
      const wCount = validateCmpBlock(
        cleaned.slice(nOpen + 1, nClose),
        nOpen + 1,
        cleaned,
        baseLine,
        width,
        SBEAN_V2_MAX_WIRES,
        `network "${nname}"`,
        errors,
      );
      wireCount += wCount;
      astNodes += 1 + wCount;
      networks.set(nname, { width, topK });
      pos = nClose + 1 - (openIdx + 1);
      continue;
    }

    const dagM = /^dag\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*inputs\s*:\s*([0-9]+)\s*,\s*outputs\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
    if (dagM) {
      const dname = dagM[1]!;
      const nIn = Number(dagM[2]);
      const nOut = Number(dagM[3]);
      const dOpen = openIdx + 1 + pos + dagM[0].length - 1;
      const dClose = findMatchingBrace(cleaned, dOpen);
      if (dClose < 0) {
        errors.push(`${lc}: Unclosed "{" in dag "${dname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const dBody = cleaned.slice(dOpen + 1, dClose);
      const defined = new Set<string>();
      let sawOut = false;
      for (const rawStmt of dBody.split(';')) {
        const s = rawStmt.trim();
        if (!s) continue;
        const nm = /^node\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([a-z]+)\s*\(([^)]*)\)$/.exec(s);
        if (nm) {
          const nid = nm[1]!;
          const op = nm[2]!;
          if (defined.has(nid)) errors.push(`${lc}: dag "${dname}" duplicate node "${nid}".`);
          if (!DAG_OPS.has(op)) errors.push(`${lc}: dag "${dname}" unsupported op "${op}".`);
          const rawArgs = nm[3]!.split(',').map((t) => t.trim()).filter(Boolean);
          if (op === 'scale') {
            if (rawArgs.length !== 2) {
              errors.push(`${lc}: dag "${dname}" scale(coeff, arg) requires exactly 2 arguments.`);
            } else {
              const coeff = parseSintToken(rawArgs[0]!);
              if (coeff === null) {
                errors.push(`${lc}: dag "${dname}" scale coefficient "${rawArgs[0]}" must be a signed integer.`);
              } else if (Math.abs(coeff) > MAX_SCALE_COEFF_ABS) {
                errors.push(`${lc}: dag "${dname}" scale coefficient ${coeff} exceeds magnitude limit of ${MAX_SCALE_COEFF_ABS}.`);
                rejectionCategory = 'resource_limit_exceeded';
              }
              const arg = rawArgs[1]!;
              const inM = /^in\[([0-9]+)\]$/.exec(arg);
              if (inM) {
                const idx = Number(inM[1]);
                if (idx < 0 || idx >= nIn) errors.push(`${lc}: dag "${dname}" input in[${idx}] out of bounds (0..${nIn - 1}).`);
              } else if (!defined.has(arg)) {
                errors.push(`${lc}: dag "${dname}" node "${nid}" references undefined or cyclic operand "${arg}".`);
              }
            }
          } else {
            for (const arg of rawArgs) {
              const inM = /^in\[([0-9]+)\]$/.exec(arg);
              if (inM) {
                const idx = Number(inM[1]);
                if (idx < 0 || idx >= nIn) errors.push(`${lc}: dag "${dname}" input in[${idx}] out of bounds (0..${nIn - 1}).`);
              } else if (!defined.has(arg)) {
                errors.push(`${lc}: dag "${dname}" node "${nid}" references undefined or cyclic operand "${arg}".`);
              }
            }
          }
          defined.add(nid);
          astNodes += 1;
          continue;
        }
        const outM = /^out\s*\[([^\]]*)\]$/.exec(s);
        if (outM) {
          sawOut = true;
          const outs = outM[1]!.split(',').map((t) => t.trim()).filter(Boolean);
          if (outs.length !== nOut) errors.push(`${lc}: dag "${dname}" out has ${outs.length} items, expected ${nOut}.`);
          for (const o of outs) {
            const inM = /^in\[([0-9]+)\]$/.exec(o);
            if (inM) {
              if (Number(inM[1]) >= nIn) errors.push(`${lc}: dag "${dname}" out ${o} out of bounds.`);
            } else if (!defined.has(o)) {
              errors.push(`${lc}: dag "${dname}" out references undefined node "${o}".`);
            }
          }
          continue;
        }
        errors.push(`${lc}: Invalid statement inside dag "${dname}": "${s.slice(0, 48)}".`);
      }
      if (!sawOut) errors.push(`${lc}: dag "${dname}" missing "out [...];".`);
      pos = dClose + 1 - (openIdx + 1);
      continue;
    }

    const certM = /^cert\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest);
    if (certM) {
      const cname = certM[1]!;
      const cOpen = openIdx + 1 + pos + certM[0].length - 1;
      const cClose = findMatchingBrace(cleaned, cOpen);
      if (cClose < 0) {
        errors.push(`${lc}: Unclosed "{" in cert "${cname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const cInner = cleaned.slice(cOpen + 1, cClose);
      const nodeWidths = new Map<string, number>();
      let sawRoot = false;
      let cp = 0;
      while (cp < cInner.length) {
        while (cp < cInner.length && /\s|;/.test(cInner[cp]!)) cp += 1;
        if (cp >= cInner.length) break;
        const clc = lineColAt(cleaned, cOpen + 1 + cp, baseLine);
        const crest = cInner.slice(cp);

        const leafM = /^leaf\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*width\s*:\s*([0-9]+)\s*,\s*top_k\s*:\s*([0-9]+)\s*\)\s*\{/.exec(crest);
        if (leafM) {
          const lid = leafM[1]!;
          const lw = Number(leafM[2]);
          const lOpen = cOpen + 1 + cp + leafM[0].length - 1;
          const lClose = findMatchingBrace(cleaned, lOpen);
          if (lClose < 0) {
            errors.push(`${clc}: Unclosed "{" in leaf "${lid}".`);
            return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
          }
          if (nodeWidths.has(lid)) errors.push(`${clc}: Duplicate cert node "${lid}".`);
          if (lw < 1 || lw > 8) errors.push(`${clc}: cert leaf "${lid}" width ${lw} exceeds maximum of 8.`);
          const wCnt = validateCmpBlock(cleaned.slice(lOpen + 1, lClose), lOpen + 1, cleaned, baseLine, lw, 64, `leaf "${lid}"`, errors);
          nodeWidths.set(lid, lw);
          astNodes += 1 + wCnt;
          cp = lClose + 1 - (cOpen + 1);
          continue;
        }

        const emM = /^extract_max\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*width\s*:\s*([0-9]+)\s*,\s*top_k\s*:\s*([0-9]+)\s*\)\s*;/.exec(crest);
        if (emM) {
          const eid = emM[1]!;
          const ew = Number(emM[2]);
          if (nodeWidths.has(eid)) errors.push(`${clc}: Duplicate cert node "${eid}".`);
          nodeWidths.set(eid, ew);
          astNodes += 1;
          cp += emM[0].length;
          continue;
        }

        const mergeM = /^merge\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*left\s*:\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*right\s*:\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*top_k\s*:\s*([0-9]+)\s*\)\s*\{/.exec(crest);
        if (mergeM) {
          const mid = mergeM[1]!;
          const lRef = mergeM[2]!;
          const rRef = mergeM[3]!;
          const k = Number(mergeM[4]);
          const mOpen = cOpen + 1 + cp + mergeM[0].length - 1;
          const mClose = findMatchingBrace(cleaned, mOpen);
          if (mClose < 0) {
            errors.push(`${clc}: Unclosed "{" in merge "${mid}".`);
            return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
          }
          if (nodeWidths.has(mid)) errors.push(`${clc}: Duplicate cert node "${mid}".`);
          if (!nodeWidths.has(lRef) || !nodeWidths.has(rRef)) {
            errors.push(`${clc}: cert merge "${mid}" references undefined or cyclic child ("${lRef}", "${rRef}"). Cert DAGs must be strictly forward-only.`);
            rejectionCategory = 'invalid_syntax';
          }
          const lw = nodeWidths.get(lRef) ?? 0;
          const rw = nodeWidths.get(rRef) ?? 0;
          const mergeWidth = Math.min(lw, k) + Math.min(rw, k);
          const wCnt = validateCmpBlock(cleaned.slice(mOpen + 1, mClose), mOpen + 1, cleaned, baseLine, Math.max(mergeWidth, 2), 128, `merge "${mid}"`, errors);
          nodeWidths.set(mid, lw + rw);
          astNodes += 1 + wCnt;
          cp = mClose + 1 - (cOpen + 1);
          continue;
        }

        const pmergeM = /^partition_merge\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*left\s*:\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*right\s*:\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*left_wires\s*:\s*\[([^\]]*)\]\s*,\s*right_wires\s*:\s*\[([^\]]*)\]\s*,\s*top_k\s*:\s*([0-9]+)\s*\)\s*\{/.exec(crest);
        if (pmergeM) {
          const mid = pmergeM[1]!;
          const lRef = pmergeM[2]!;
          const rRef = pmergeM[3]!;
          const lWires = parseIntList(pmergeM[4]!);
          const rWires = parseIntList(pmergeM[5]!);
          const k = Number(pmergeM[6]);
          const mOpen = cOpen + 1 + cp + pmergeM[0].length - 1;
          const mClose = findMatchingBrace(cleaned, mOpen);
          if (mClose < 0) {
            errors.push(`${clc}: Unclosed "{" in partition_merge "${mid}".`);
            return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
          }
          if (nodeWidths.has(mid)) errors.push(`${clc}: Duplicate cert node "${mid}".`);
          if (!nodeWidths.has(lRef) || !nodeWidths.has(rRef)) {
            errors.push(`${clc}: cert partition_merge "${mid}" references undefined or cyclic child ("${lRef}", "${rRef}"). Cert DAGs must be strictly forward-only.`);
            rejectionCategory = 'invalid_syntax';
          }
          const lw = nodeWidths.get(lRef) ?? 0;
          const rw = nodeWidths.get(rRef) ?? 0;
          if (!lWires || !rWires || lWires.length !== lw || rWires.length !== rw) {
            errors.push(`${clc}: partition_merge "${mid}" left_wires/right_wires lengths must match child widths (${lw}, ${rw}).`);
          } else {
            const total = lw + rw;
            const isStrictAsc = (arr: number[]) => arr.every((v, idx) => idx === 0 || v > arr[idx - 1]!);
            const union = new Set([...lWires, ...rWires]);
            if (!isStrictAsc(lWires) || !isStrictAsc(rWires) || union.size !== total || Math.min(...union) !== 0 || Math.max(...union) !== total - 1) {
              errors.push(`${clc}: partition_merge "${mid}" requires disjoint strictly-increasing index subsets covering 0..${total - 1}.`);
            }
          }
          const mergeWidth = Math.min(lw, k) + Math.min(rw, k);
          const wCnt = validateCmpBlock(cleaned.slice(mOpen + 1, mClose), mOpen + 1, cleaned, baseLine, Math.max(mergeWidth, 2), 128, `partition_merge "${mid}"`, errors);
          nodeWidths.set(mid, lw + rw);
          astNodes += 1 + wCnt;
          cp = mClose + 1 - (cOpen + 1);
          continue;
        }

        const rootM = /^root\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/.exec(crest);
        if (rootM) {
          sawRoot = true;
          if (!nodeWidths.has(rootM[1]!)) {
            errors.push(`${clc}: cert "${cname}" root "${rootM[1]}" is undefined.`);
          }
          cp += rootM[0].length;
          continue;
        }

        errors.push(`${clc}: Unexpected statement inside cert "${cname}": "${crest.slice(0, 48)}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (!sawRoot) errors.push(`${lc}: cert "${cname}" missing "root <node>;".`);
      pos = cClose + 1 - (openIdx + 1);
      continue;
    }

    const tilesM = /^tiles\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*rows\s*:\s*([0-9]+)\s*,\s*cols\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
    if (tilesM) {
      const tname = tilesM[1]!;
      const rows = Number(tilesM[2]);
      const cols = Number(tilesM[3]);
      const tOpen = openIdx + 1 + pos + tilesM[0].length - 1;
      const tClose = findMatchingBrace(cleaned, tOpen);
      if (tClose < 0) {
        errors.push(`${lc}: Unclosed "{" in tiles "${tname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      let tileCount = 0;
      for (const rawStmt of cleaned.slice(tOpen + 1, tClose).split(';')) {
        const s = rawStmt.trim();
        if (!s) continue;
        const tm = /^tile\s*\(\s*([0-9]+)\s*,\s*([0-9]+)\s*,\s*([0-9]+)\s*,\s*([0-9]+)\s*\)$/.exec(s);
        if (!tm) {
          errors.push(`${lc}: Invalid statement inside tiles "${tname}": "${s.slice(0, 48)}". Expected tile(r0, r1, c0, c1);`);
          continue;
        }
        const [r0, r1, c0, c1] = [Number(tm[1]), Number(tm[2]), Number(tm[3]), Number(tm[4])];
        if (!(r0 >= 0 && r0 < r1 && r1 <= rows && c0 >= 0 && c0 < c1 && c1 <= cols)) {
          errors.push(`${lc}: tile(${r0}, ${r1}, ${c0}, ${c1}) must satisfy 0 <= r0 < r1 <= rows (${rows}) and 0 <= c0 < c1 <= cols (${cols}).`);
        }
        tileCount += 1;
        astNodes += 1;
      }
      if (tileCount > MAX_TILES_COUNT) {
        errors.push(`${lc}: tiles "${tname}" count ${tileCount} exceeds max ${MAX_TILES_COUNT}.`);
        rejectionCategory = 'resource_limit_exceeded';
      }
      pos = tClose + 1 - (openIdx + 1);
      continue;
    }

    const groupsM = /^groups\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*num_groups\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
    if (groupsM) {
      const gname = groupsM[1]!;
      const numGroups = Number(groupsM[2]);
      const gOpen = openIdx + 1 + pos + groupsM[0].length - 1;
      const gClose = findMatchingBrace(cleaned, gOpen);
      if (gClose < 0) {
        errors.push(`${lc}: Unclosed "{" in groups "${gname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (numGroups > MAX_GROUPS_COUNT) {
        errors.push(`${lc}: groups "${gname}" num_groups ${numGroups} exceeds max ${MAX_GROUPS_COUNT}.`);
        rejectionCategory = 'resource_limit_exceeded';
      }
      let seen = 0;
      for (const rawStmt of cleaned.slice(gOpen + 1, gClose).split(';')) {
        const s = rawStmt.trim();
        if (!s) continue;
        const gm = /^group\s*\(\s*([0-9]+)\s*,\s*actual\s*:\s*([0-9]+)\s*,\s*tile_height\s*:\s*([0-9]+)\s*,\s*tile_count\s*:\s*([0-9]+)\s*\)$/.exec(s);
        if (!gm) {
          errors.push(`${lc}: Invalid statement inside groups "${gname}": "${s.slice(0, 48)}".`);
          continue;
        }
        const [gid, actual, th, tc] = [Number(gm[1]), Number(gm[2]), Number(gm[3]), Number(gm[4])];
        if (gid !== seen) {
          errors.push(`${lc}: group id ${gid} must be sequential starting at 0 (expected ${seen}).`);
        }
        if (actual > th * tc) {
          errors.push(`${lc}: group(${gid}) actual rows (${actual}) exceeds padded rows (${th * tc}).`);
        }
        seen += 1;
        astNodes += 1;
      }
      if (seen !== numGroups) {
        errors.push(`${lc}: groups "${gname}" expected ${numGroups} entries, got ${seen}.`);
      }
      pos = gClose + 1 - (openIdx + 1);
      continue;
    }

    const codecM = /^codec\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/.exec(rest);
    if (codecM) {
      const cname = codecM[1]!;
      const cOpen = openIdx + 1 + pos + codecM[0].length - 1;
      const cClose = findMatchingBrace(cleaned, cOpen);
      if (cClose < 0) {
        errors.push(`${lc}: Unclosed "{" in codec "${cname}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const headerArgs = new Map<string, string>();
      for (const part of codecM[2]!.split(',')) {
        const p = part.trim();
        if (!p) continue;
        const kv = /^([a-z_]+)\s*:\s*([A-Za-z0-9_]+)$/.exec(p);
        if (!kv || headerArgs.has(kv[1]!)) {
          errors.push(`${lc}: Invalid or duplicate codec header arg "${p}".`);
          continue;
        }
        headerArgs.set(kv[1]!, kv[2]!);
      }
      const mode = headerArgs.get('mode');
      const lenStr = headerArgs.get('length') ?? '';
      const length = /^(?:0|[1-9][0-9]*)$/.test(lenStr) ? Number(lenStr) : -1;
      if (length < 0 || length > MAX_CODEC_LENGTH) {
        errors.push(`${lc}: codec "${cname}" length must be in 0..${MAX_CODEC_LENGTH}.`);
      }
      const cBody = cleaned.slice(cOpen + 1, cClose);
      if (mode === 'bitpack') {
        const bwStr = headerArgs.get('bit_width') ?? '';
        const bw = /^[1-9][0-9]*$/.test(bwStr) ? Number(bwStr) : 0;
        if (bw < 1 || bw > 64) errors.push(`${lc}: codec bitpack requires 1 <= bit_width <= 64.`);
        const wm = /^\s*words\s*\[([^\]]*)\]\s*;?\s*$/.exec(cBody);
        const words = wm ? parseBigNatList(wm[1]!) : null;
        if (!words) {
          errors.push(`${lc}: codec bitpack body must contain "words [w0, ...];".`);
        } else if (words.some((w) => w < 0n || w > MAX_BITPACK_WORD)) {
          errors.push(`${lc}: codec bitpack word exceeds 64-bit unsigned limit.`);
        } else {
          astNodes += 1 + words.length;
        }
      } else if (mode === 'delta') {
        let first: number | null = null;
        let deltas: number[] | null = null;
        for (const rawStmt of cBody.split(';')) {
          const s = rawStmt.trim();
          if (!s) continue;
          const fm = /^first\s+(-?(?:0|[1-9][0-9]*))$/.exec(s);
          const dm = /^deltas\s*\[([^\]]*)\]$/.exec(s);
          if (fm && first === null) first = parseSintToken(fm[1]!);
          else if (dm && deltas === null) deltas = parseSintList(dm[1]!);
          else errors.push(`${lc}: Invalid or duplicate statement in codec delta: "${s.slice(0, 48)}".`);
        }
        if (first === null || deltas === null) {
          errors.push(`${lc}: codec delta requires "first <sint>;" and "deltas [...];".`);
        } else if (length > 0 && deltas.length !== length - 1) {
          errors.push(`${lc}: codec delta deltas length (${deltas.length}) must equal length - 1 (${length - 1}).`);
        } else {
          astNodes += 2 + deltas.length;
        }
      } else if (mode === 'rle') {
        let total = 0;
        let runs = 0;
        for (const rawStmt of cBody.split(';')) {
          const s = rawStmt.trim();
          if (!s) continue;
          const rm = /^run\s*\(\s*(-?(?:0|[1-9][0-9]*))\s*,\s*([1-9][0-9]*)\s*\)$/.exec(s);
          if (!rm || parseSintToken(rm[1]!) === null) {
            errors.push(`${lc}: Invalid statement in codec rle: "${s.slice(0, 48)}". Expected run(sint, count>=1);`);
            continue;
          }
          total += Number(rm[2]);
          runs += 1;
          astNodes += 1;
        }
        if (total !== length) {
          errors.push(`${lc}: codec rle total run count (${total}) must equal length (${length}).`);
        }
        if (length > 0 && runs === 0) {
          errors.push(`${lc}: codec rle requires at least one run for positive length.`);
        }
      } else {
        errors.push(`${lc}: Unsupported codec mode "${mode ?? ''}" (expected bitpack | delta | rle).`);
      }
      pos = cClose + 1 - (openIdx + 1);
      continue;
    }

    const witM = /^witness\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*kind\s*:\s*([a-z_]+)\s*\)\s*\{/.exec(rest);
    if (witM) {
      const wOpen = openIdx + 1 + pos + witM[0].length - 1;
      const wClose = findMatchingBrace(cleaned, wOpen);
      if (wClose < 0) {
        errors.push(`${lc}: Unclosed "{" in witness "${witM[1]}".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const wr = validateWitnessBlock(witM[2]!, cleaned.slice(wOpen + 1, wClose), lc, errors);
      astNodes += wr.astNodes;
      pos = wClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^bitdag\b/.test(rest)) {
      const bm =
        /^bitdag\s+main\s*\(\s*inputs\s*:\s*([0-9]+)\s*,\s*outputs\s*:\s*([0-9]+)\s*,\s*cost_mode\s*:\s*(total|nonlinear)\s*\)\s*\{/.exec(
          rest,
        );
      if (!bm) {
        errors.push(
          `${lc}: Invalid bitdag header. Expected "bitdag main(inputs: <N>, outputs: <M>, cost_mode: <total|nonlinear>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const bOpen = openIdx + 1 + pos + bm[0].length - 1;
      const bClose = findMatchingBrace(cleaned, bOpen);
      if (bClose < 0) {
        errors.push(`${lc}: Unclosed "{" in bitdag main.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.bitdag) {
        errors.push(`${lc}: Duplicate bitdag main declaration inside alg module.`);
        markSyntax();
      }
      const nInputs = parseCanonNatToken(bm[1]!);
      const nOutputs = parseCanonNatToken(bm[2]!);
      const costMode = bm[3] as 'total' | 'nonlinear';
      if (nInputs === null || nInputs < 1 || nInputs > BITDAG_MAX_INPUTS) {
        errors.push(`${lc}: bitdag inputs (${bm[1]}) must be in 1..${BITDAG_MAX_INPUTS}.`);
        markLimit();
      }
      if (nOutputs === null || nOutputs < 1 || nOutputs > BITDAG_MAX_OUTPUTS) {
        errors.push(`${lc}: bitdag outputs (${bm[2]}) must be in 1..${BITDAG_MAX_OUTPUTS}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(bOpen + 1, bClose),
        bOpen + 1,
        cleaned,
        baseLine,
        'bitdag main',
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        const safeIn = nInputs ?? 0;
        const safeOut = nOutputs ?? 0;
        let opCount = 0;
        let nonlinearOpCount = 0;
        let sawOut = false;
        const assignedOuts = new Set<number>();
        for (const { stmt, lc: slc } of stmts) {
          const gateM = /^t(0|[1-9][0-9]*)\s*=\s*([a-z]+)\s*\(([^)]*)\)$/.exec(stmt);
          if (gateM) {
            if (sawOut) {
              errors.push(`${slc}: bitdag gate "${stmt.slice(0, 40)}" must appear before all out[...] assignments.`);
              markSyntax();
            }
            const idx = Number(gateM[1]);
            if (idx !== opCount) {
              errors.push(`${slc}: bitdag temp index t${idx} must be strictly sequential (expected t${opCount}).`);
              markSyntax();
            }
            const op = gateM[2]!;
            const rawArgs = gateM[3]!.trim();
            const args = rawArgs === '' ? [] : rawArgs.split(',').map((a) => a.trim());
            if (op === 'and' || op === 'or' || op === 'xor') {
              if (args.length !== 2) {
                errors.push(`${slc}: bitdag op "${op}" requires exactly 2 operands (got ${args.length}).`);
                markSyntax();
              } else {
                for (const arg of args) {
                  const rv = isValidCircuitRef(arg, safeIn, opCount);
                  if (!rv.ok) {
                    errors.push(`${slc}: bitdag t${idx} (${op}) ${rv.reason}.`);
                    markSyntax();
                  }
                }
              }
              if (op === 'and' || op === 'or') nonlinearOpCount += 1;
            } else if (op === 'not') {
              if (args.length !== 1) {
                errors.push(`${slc}: bitdag op "not" requires exactly 1 operand (got ${args.length}).`);
                markSyntax();
              } else {
                const rv = isValidCircuitRef(args[0]!, safeIn, opCount);
                if (!rv.ok) {
                  errors.push(`${slc}: bitdag t${idx} (not) ${rv.reason}.`);
                  markSyntax();
                }
              }
            } else if (op === 'const') {
              if (args.length !== 1 || (args[0] !== '0' && args[0] !== '1')) {
                errors.push(`${slc}: bitdag op "const" requires exactly 0 or 1 (got "${rawArgs}").`);
                markSyntax();
              }
            } else {
              errors.push(`${slc}: bitdag unsupported op "${op}" (allowed: and, or, xor, not, const).`);
              markSyntax();
            }
            opCount += 1;
            if (opCount > BITDAG_MAX_OPS) {
              errors.push(`${slc}: bitdag op count (${opCount}) exceeds max ${BITDAG_MAX_OPS}.`);
              markLimit();
              break;
            }
            continue;
          }
          const outM = /^out\[\s*(0|[1-9][0-9]*)\s*\]\s*=\s*([A-Za-z0-9_]+)$/.exec(stmt);
          if (outM) {
            sawOut = true;
            const outIdx = Number(outM[1]);
            const ref = outM[2]!;
            if (!Number.isSafeInteger(outIdx) || outIdx < 0 || outIdx >= safeOut) {
              errors.push(`${slc}: bitdag output out[${outIdx}] out of bounds (expected 0..${Math.max(0, safeOut - 1)}).`);
              markSyntax();
            } else if (assignedOuts.has(outIdx)) {
              errors.push(`${slc}: bitdag duplicate output assignment out[${outIdx}].`);
              markSyntax();
            } else {
              assignedOuts.add(outIdx);
            }
            const rv = isValidCircuitRef(ref, safeIn, opCount);
            if (!rv.ok) {
              errors.push(`${slc}: bitdag out[${outIdx}] ${rv.reason}.`);
              markSyntax();
            }
            continue;
          }
          errors.push(`${slc}: Invalid statement inside bitdag main: "${stmt.slice(0, 48)}".`);
          markSyntax();
        }
        if (nOutputs !== null && nOutputs >= 1 && nOutputs <= BITDAG_MAX_OUTPUTS) {
          const missing: number[] = [];
          for (let j = 0; j < nOutputs; j++) {
            if (!assignedOuts.has(j)) missing.push(j);
          }
          if (missing.length > 0) {
            errors.push(`${lc}: bitdag main missing output assignment(s): ${missing.map((j) => `out[${j}]`).join(', ')}.`);
            markSyntax();
          }
        }
        astNodes += 1 + opCount + assignedOuts.size;
        algSummary.bitdag = {
          inputs: safeIn,
          outputs: safeOut,
          costMode,
          opCount,
          nonlinearOpCount,
          cost: costMode === 'total' ? opCount : nonlinearOpCount,
        };
      }
      pos = bClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^tropdag\b/.test(rest)) {
      const tm =
        /^tropdag\s+main\s*\(\s*inputs\s*:\s*([0-9]+)\s*,\s*outputs\s*:\s*([0-9]+)\s*,\s*semiring\s*:\s*(min_plus|max_plus)\s*\)\s*\{/.exec(
          rest,
        );
      if (!tm) {
        errors.push(
          `${lc}: Invalid tropdag header. Expected "tropdag main(inputs: <N>, outputs: <M>, semiring: <min_plus|max_plus>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const tOpen = openIdx + 1 + pos + tm[0].length - 1;
      const tClose = findMatchingBrace(cleaned, tOpen);
      if (tClose < 0) {
        errors.push(`${lc}: Unclosed "{" in tropdag main.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.tropdag) {
        errors.push(`${lc}: Duplicate tropdag main declaration inside alg module.`);
        markSyntax();
      }
      const nInputs = parseCanonNatToken(tm[1]!);
      const nOutputs = parseCanonNatToken(tm[2]!);
      const semiring = tm[3] as 'min_plus' | 'max_plus';
      if (nInputs === null || nInputs < 1 || nInputs > TROPDAG_MAX_INPUTS) {
        errors.push(`${lc}: tropdag inputs (${tm[1]}) must be in 1..${TROPDAG_MAX_INPUTS}.`);
        markLimit();
      }
      if (nOutputs === null || nOutputs < 1 || nOutputs > TROPDAG_MAX_OUTPUTS) {
        errors.push(`${lc}: tropdag outputs (${tm[2]}) must be in 1..${TROPDAG_MAX_OUTPUTS}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(tOpen + 1, tClose),
        tOpen + 1,
        cleaned,
        baseLine,
        'tropdag main',
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        const safeIn = nInputs ?? 0;
        const safeOut = nOutputs ?? 0;
        let opCount = 0;
        let sawOut = false;
        const assignedOuts = new Set<number>();
        for (const { stmt, lc: slc } of stmts) {
          const gateM = /^t(0|[1-9][0-9]*)\s*=\s*([a-z]+)\s*\(([^)]*)\)$/.exec(stmt);
          if (gateM) {
            if (sawOut) {
              errors.push(`${slc}: tropdag gate "${stmt.slice(0, 40)}" must appear before all out[...] assignments.`);
              markSyntax();
            }
            const idx = Number(gateM[1]);
            if (idx !== opCount) {
              errors.push(`${slc}: tropdag temp index t${idx} must be strictly sequential (expected t${opCount}).`);
              markSyntax();
            }
            const op = gateM[2]!;
            const rawArgs = gateM[3]!.trim();
            const args = rawArgs === '' ? [] : rawArgs.split(',').map((a) => a.trim());
            if (op === 'add') {
              if (args.length !== 2) {
                errors.push(`${slc}: tropdag op "add" requires add(<ref>, <signed_int>) (got ${args.length} args).`);
                markSyntax();
              } else {
                const rv = isValidCircuitRef(args[0]!, safeIn, opCount);
                if (!rv.ok) {
                  errors.push(`${slc}: tropdag t${idx} (add) ${rv.reason}.`);
                  markSyntax();
                }
                const c = parseSintToken(args[1]!);
                if (c === null) {
                  errors.push(`${slc}: tropdag t${idx} add constant "${args[1]}" must be a signed integer.`);
                  markSyntax();
                } else if (c < -TROPDAG_MAX_CONST_ABS || c > TROPDAG_MAX_CONST_ABS) {
                  errors.push(
                    `${slc}: tropdag t${idx} add constant ${c} out of bounds (-${TROPDAG_MAX_CONST_ABS}..${TROPDAG_MAX_CONST_ABS}).`,
                  );
                  markLimit();
                }
              }
            } else if (op === 'min' || op === 'max') {
              if (op === 'min' && semiring !== 'min_plus') {
                errors.push(`${slc}: tropdag op "min" is disallowed in semiring "max_plus".`);
                markSyntax();
              } else if (op === 'max' && semiring !== 'max_plus') {
                errors.push(`${slc}: tropdag op "max" is disallowed in semiring "min_plus".`);
                markSyntax();
              }
              if (args.length !== 2) {
                errors.push(`${slc}: tropdag op "${op}" requires exactly 2 operands (got ${args.length}).`);
                markSyntax();
              } else {
                for (const arg of args) {
                  const rv = isValidCircuitRef(arg, safeIn, opCount);
                  if (!rv.ok) {
                    errors.push(`${slc}: tropdag t${idx} (${op}) ${rv.reason}.`);
                    markSyntax();
                  }
                }
              }
            } else {
              errors.push(`${slc}: tropdag unsupported op "${op}" (allowed: add, ${semiring === 'min_plus' ? 'min' : 'max'}).`);
              markSyntax();
            }
            opCount += 1;
            if (opCount > TROPDAG_MAX_OPS) {
              errors.push(`${slc}: tropdag op count (${opCount}) exceeds max ${TROPDAG_MAX_OPS}.`);
              markLimit();
              break;
            }
            continue;
          }
          const outM = /^out\[\s*(0|[1-9][0-9]*)\s*\]\s*=\s*([A-Za-z0-9_]+)$/.exec(stmt);
          if (outM) {
            sawOut = true;
            const outIdx = Number(outM[1]);
            const ref = outM[2]!;
            if (!Number.isSafeInteger(outIdx) || outIdx < 0 || outIdx >= safeOut) {
              errors.push(`${slc}: tropdag output out[${outIdx}] out of bounds (expected 0..${Math.max(0, safeOut - 1)}).`);
              markSyntax();
            } else if (assignedOuts.has(outIdx)) {
              errors.push(`${slc}: tropdag duplicate output assignment out[${outIdx}].`);
              markSyntax();
            } else {
              assignedOuts.add(outIdx);
            }
            const rv = isValidCircuitRef(ref, safeIn, opCount);
            if (!rv.ok) {
              errors.push(`${slc}: tropdag out[${outIdx}] ${rv.reason}.`);
              markSyntax();
            }
            continue;
          }
          errors.push(`${slc}: Invalid statement inside tropdag main: "${stmt.slice(0, 48)}".`);
          markSyntax();
        }
        if (nOutputs !== null && nOutputs >= 1 && nOutputs <= TROPDAG_MAX_OUTPUTS) {
          const missing: number[] = [];
          for (let j = 0; j < nOutputs; j++) {
            if (!assignedOuts.has(j)) missing.push(j);
          }
          if (missing.length > 0) {
            errors.push(`${lc}: tropdag main missing output assignment(s): ${missing.map((j) => `out[${j}]`).join(', ')}.`);
            markSyntax();
          }
        }
        astNodes += 1 + opCount + assignedOuts.size;
        algSummary.tropdag = {
          inputs: safeIn,
          outputs: safeOut,
          semiring,
          opCount,
          cost: opCount,
        };
      }
      pos = tClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^memsched\b/.test(rest)) {
      const mm =
        /^memsched\s+main\s*\(\s*capacity\s*:\s*([0-9]+)\s*,\s*allow_recompute\s*:\s*(true|false)\s*\)\s*\{/.exec(
          rest,
        );
      if (!mm) {
        errors.push(
          `${lc}: Invalid memsched header. Expected "memsched main(capacity: <C>, allow_recompute: <true|false>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const mOpen = openIdx + 1 + pos + mm[0].length - 1;
      const mClose = findMatchingBrace(cleaned, mOpen);
      if (mClose < 0) {
        errors.push(`${lc}: Unclosed "{" in memsched main.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.memsched) {
        errors.push(`${lc}: Duplicate memsched main declaration inside alg module.`);
        markSyntax();
      }
      const capacity = parseCanonNatToken(mm[1]!);
      const allowRecompute = mm[2] === 'true';
      if (capacity === null || capacity < 1 || capacity > MEMSCHED_MAX_CAPACITY) {
        errors.push(`${lc}: memsched capacity (${mm[1]}) must be in 1..${MEMSCHED_MAX_CAPACITY}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(mOpen + 1, mClose),
        mOpen + 1,
        cleaned,
        baseLine,
        'memsched main',
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        let instrCount = 0;
        const seenComputes = new Set<number>();
        for (const { stmt, lc: slc } of stmts) {
          const im = /^(load|compute|store|evict)\s*\(\s*([^)]*)\s*\)$/.exec(stmt);
          if (!im) {
            errors.push(
              `${slc}: Invalid statement inside memsched main: "${stmt.slice(0, 48)}". Expected load|compute|store|evict(<nat>);`,
            );
            markSyntax();
            continue;
          }
          const op = im[1]!;
          const rawId = im[2]!.trim();
          const id = parseCanonNatToken(rawId);
          if (id === null) {
            errors.push(`${slc}: memsched ${op}(${rawId}) requires a non-negative integer id in 0..${MEMSCHED_MAX_ID}.`);
            markSyntax();
          } else if (id > MEMSCHED_MAX_ID) {
            errors.push(`${slc}: memsched ${op}(${id}) id out of bounds (max ${MEMSCHED_MAX_ID}).`);
            markLimit();
          } else if (op === 'compute') {
            if (!allowRecompute && seenComputes.has(id)) {
              errors.push(`${slc}: memsched duplicate compute(${id}) disallowed when allow_recompute is false.`);
              markSyntax();
            }
            seenComputes.add(id);
          }
          instrCount += 1;
          if (instrCount > MEMSCHED_MAX_INSTRS) {
            errors.push(`${slc}: memsched instruction count (${instrCount}) exceeds max ${MEMSCHED_MAX_INSTRS}.`);
            markLimit();
            break;
          }
        }
        if (instrCount < 1) {
          errors.push(`${lc}: memsched main requires at least 1 instruction (1..${MEMSCHED_MAX_INSTRS}).`);
          markSyntax();
        }
        astNodes += 1 + instrCount;
        algSummary.memsched = {
          capacity: capacity ?? 0,
          allowRecompute,
          instrCount,
        };
      }
      pos = mClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^fusion_remat_dag\b/.test(rest)) {
      const fm =
        /^fusion_remat_dag\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*capacity\s*:\s*([0-9]+)\s*,\s*allow_recompute\s*:\s*(true|false)\s*\)\s*\{/.exec(
          rest,
        );
      if (!fm) {
        errors.push(
          `${lc}: Invalid fusion_remat_dag header. Expected "fusion_remat_dag <name>(capacity: <C>, allow_recompute: <true|false>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const fOpen = openIdx + 1 + pos + fm[0].length - 1;
      const fClose = findMatchingBrace(cleaned, fOpen);
      if (fClose < 0) {
        errors.push(`${lc}: Unclosed "{" in fusion_remat_dag ${fm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.fusionRematDag) {
        errors.push(`${lc}: Duplicate fusion_remat_dag declaration inside alg module.`);
        markSyntax();
      }
      const name = fm[1]!;
      const capacity = parseCanonNatToken(fm[2]!);
      const allowRecompute = fm[3] === 'true';
      if (capacity === null || capacity < 1 || capacity > FUSION_REMAT_MAX_CAPACITY) {
        errors.push(`${lc}: fusion_remat_dag capacity (${fm[2]}) must be in 1..${FUSION_REMAT_MAX_CAPACITY}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(fOpen + 1, fClose),
        fOpen + 1,
        cleaned,
        baseLine,
        `fusion_remat_dag ${name}`,
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        let instrCount = 0;
        const seenComputes = new Set<number>();
        for (const { stmt, lc: slc } of stmts) {
          const im = /^(load|compute|store|evict)\s*\(\s*([^)]*)\s*\)$/.exec(stmt);
          if (!im) {
            errors.push(
              `${slc}: Invalid statement inside fusion_remat_dag ${name}: "${stmt.slice(0, 48)}". Expected load|compute|store|evict(<nat>);`,
            );
            markSyntax();
            continue;
          }
          const op = im[1]!;
          const rawId = im[2]!.trim();
          const id = parseCanonNatToken(rawId);
          if (id === null) {
            errors.push(
              `${slc}: fusion_remat_dag ${op}(${rawId}) requires a non-negative integer id in 0..${FUSION_REMAT_MAX_ID}.`,
            );
            markSyntax();
          } else if (id > FUSION_REMAT_MAX_ID) {
            errors.push(`${slc}: fusion_remat_dag ${op}(${id}) id out of bounds (max ${FUSION_REMAT_MAX_ID}).`);
            markLimit();
          } else if (op === 'compute') {
            if (!allowRecompute && seenComputes.has(id)) {
              errors.push(
                `${slc}: fusion_remat_dag duplicate compute(${id}) disallowed when allow_recompute is false.`,
              );
              markSyntax();
            }
            seenComputes.add(id);
          }
          instrCount += 1;
          if (instrCount > FUSION_REMAT_MAX_INSTRS) {
            errors.push(
              `${slc}: fusion_remat_dag instruction count (${instrCount}) exceeds max ${FUSION_REMAT_MAX_INSTRS}.`,
            );
            markLimit();
            break;
          }
        }
        if (instrCount < 1) {
          errors.push(
            `${lc}: fusion_remat_dag ${name} requires at least 1 instruction (1..${FUSION_REMAT_MAX_INSTRS}).`,
          );
          markSyntax();
        }
        astNodes += 1 + instrCount;
        algSummary.fusionRematDag = {
          name,
          capacity: capacity ?? 0,
          allowRecompute,
          instrCount,
        };
      }
      pos = fClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^dyn_mask_cover\b/.test(rest)) {
      const dm =
        /^dyn_mask_cover\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*num_q\s*:\s*([0-9]+)\s*,\s*num_k\s*:\s*([0-9]+)(?:\s*,\s*claimed_cost\s*:\s*([0-9]+))?\s*\)\s*\{/.exec(
          rest,
        );
      if (!dm) {
        errors.push(
          `${lc}: Invalid dyn_mask_cover header. Expected "dyn_mask_cover <name>(num_q: <Q>, num_k: <K>[, claimed_cost: <C>]) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const dOpen = openIdx + 1 + pos + dm[0].length - 1;
      const dClose = findMatchingBrace(cleaned, dOpen);
      if (dClose < 0) {
        errors.push(`${lc}: Unclosed "{" in dyn_mask_cover ${dm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.dynMaskCover) {
        errors.push(`${lc}: Duplicate dyn_mask_cover declaration inside alg module.`);
        markSyntax();
      }
      const name = dm[1]!;
      const numQ = parseCanonNatToken(dm[2]!);
      const numK = parseCanonNatToken(dm[3]!);
      const claimedCost = dm[4] !== undefined ? parseCanonNatToken(dm[4]) : null;
      if (numQ === null || numQ < 1 || numQ > DYN_MASK_MAX_DIM) {
        errors.push(`${lc}: dyn_mask_cover num_q (${dm[2]}) must be in 1..${DYN_MASK_MAX_DIM}.`);
        markLimit();
      }
      if (numK === null || numK < 1 || numK > DYN_MASK_MAX_DIM) {
        errors.push(`${lc}: dyn_mask_cover num_k (${dm[3]}) must be in 1..${DYN_MASK_MAX_DIM}.`);
        markLimit();
      }
      if (dm[4] !== undefined && (claimedCost === null || claimedCost > DYN_MASK_MAX_COST)) {
        errors.push(`${lc}: dyn_mask_cover claimed_cost (${dm[4]}) must be in 0..${DYN_MASK_MAX_COST}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(dOpen + 1, dClose),
        dOpen + 1,
        cleaned,
        baseLine,
        `dyn_mask_cover ${name}`,
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        let tileCount = 0;
        let residualCount = 0;
        const safeQ = numQ ?? 0;
        const safeK = numK ?? 0;
        for (const { stmt, lc: slc } of stmts) {
          const tm = /^(full|partial)\s*\(\s*([^)]*)\s*\)\s*(\[[\s\S]*\])?$/.exec(stmt);
          if (!tm) {
            errors.push(
              `${slc}: Invalid statement inside dyn_mask_cover ${name}: "${stmt.slice(0, 48)}". Expected full(r0, c0, h, w); or partial(r0, c0, h, w) [(rq, rk), ...];`,
            );
            markSyntax();
            continue;
          }
          const kind = tm[1]!;
          const rawArgs = tm[2]!.split(',').map((s) => s.trim());
          const rawRes = tm[3];
          if (rawArgs.length !== 4) {
            errors.push(`${slc}: dyn_mask_cover ${kind}() requires exactly 4 arguments (r0, c0, h, w).`);
            markSyntax();
            continue;
          }
          if (kind === 'full' && rawRes !== undefined) {
            errors.push(`${slc}: dyn_mask_cover full() tile must not include a residual list.`);
            markSyntax();
            continue;
          }
          if (kind === 'partial' && rawRes === undefined) {
            errors.push(`${slc}: dyn_mask_cover partial() tile requires a residual list [(rq, rk), ...].`);
            markSyntax();
            continue;
          }
          const r0 = parseCanonNatToken(rawArgs[0]!);
          const c0 = parseCanonNatToken(rawArgs[1]!);
          const h = parseCanonNatToken(rawArgs[2]!);
          const w = parseCanonNatToken(rawArgs[3]!);
          if (r0 === null || c0 === null || h === null || w === null) {
            errors.push(`${slc}: dyn_mask_cover ${kind}() arguments must be canonical non-negative integers.`);
            markSyntax();
            continue;
          }
          tileCount += 1;
          if (tileCount > DYN_MASK_MAX_TILES) {
            errors.push(`${slc}: dyn_mask_cover tile count (${tileCount}) exceeds max ${DYN_MASK_MAX_TILES}.`);
            markLimit();
            break;
          }
          if (safeQ >= 1 && safeK >= 1) {
            if (r0 >= safeQ || h < 1 || r0 + h > safeQ) {
              errors.push(`${slc}: dyn_mask_cover ${name} tile row span [${r0}, ${r0 + h}) out of [0, ${safeQ}).`);
              markSyntax();
            }
            if (c0 >= safeK || w < 1 || c0 + w > safeK) {
              errors.push(`${slc}: dyn_mask_cover ${name} tile col span [${c0}, ${c0 + w}) out of [0, ${safeK}).`);
              markSyntax();
            }
          }
          if (kind === 'partial' && rawRes !== undefined) {
            const inner = rawRes.slice(1, -1).trim();
            if (inner.length > 0) {
              const pairs = splitTopLevelBracketArgs(inner);
              if (pairs === null) {
                errors.push(`${slc}: dyn_mask_cover ${name} malformed residual cell list.`);
                markSyntax();
              } else {
                let prevKey = -1;
                for (const pTok of pairs) {
                  const pm = /^\(\s*([0-9]+)\s*,\s*([0-9]+)\s*\)$/.exec(pTok);
                  if (!pm) {
                    errors.push(`${slc}: dyn_mask_cover ${name} residual entry "${pTok.slice(0, 32)}" must be (rq, rk).`);
                    markSyntax();
                    continue;
                  }
                  const rq = parseCanonNatToken(pm[1]!);
                  const rk = parseCanonNatToken(pm[2]!);
                  if (rq === null || rk === null) {
                    errors.push(`${slc}: dyn_mask_cover ${name} residual cell uses non-canonical integer.`);
                    markSyntax();
                    continue;
                  }
                  if (rq < r0 || rq >= r0 + h || rk < c0 || rk >= c0 + w) {
                    errors.push(`${slc}: dyn_mask_cover ${name} residual cell (${rq}, ${rk}) outside tile rect.`);
                    markSyntax();
                  }
                  const cellKey = rq * safeK + rk;
                  if (safeK >= 1 && cellKey <= prevKey) {
                    errors.push(
                      `${slc}: dyn_mask_cover ${name} residual cells must be strictly increasing row-major.`,
                    );
                    markSyntax();
                  }
                  prevKey = cellKey;
                  residualCount += 1;
                  if (residualCount > DYN_MASK_MAX_RESIDUAL) {
                    errors.push(
                      `${slc}: dyn_mask_cover ${name} total residual cells exceed limit ${DYN_MASK_MAX_RESIDUAL}.`,
                    );
                    markLimit();
                    break;
                  }
                }
              }
            }
          }
        }
        astNodes += 1 + tileCount + residualCount;
        algSummary.dynMaskCover = {
          name,
          numQ: safeQ,
          numK: safeK,
          claimedCost,
          tileCount,
          residualCount,
        };
      }
      pos = dClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^bilin_tensor\b/.test(rest)) {
      const bm =
        /^bilin_tensor\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*n_a\s*:\s*([0-9]+)\s*,\s*n_b\s*:\s*([0-9]+)\s*,\s*n_c\s*:\s*([0-9]+)\s*,\s*denom\s*:\s*([0-9]+)\s*\)\s*\{/.exec(
          rest,
        );
      if (!bm) {
        errors.push(
          `${lc}: Invalid bilin_tensor header. Expected "bilin_tensor <name>(n_a: <A>, n_b: <B>, n_c: <C>, denom: <D>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const bOpen = openIdx + 1 + pos + bm[0].length - 1;
      const bClose = findMatchingBrace(cleaned, bOpen);
      if (bClose < 0) {
        errors.push(`${lc}: Unclosed "{" in bilin_tensor ${bm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.bilinTensor) {
        errors.push(`${lc}: Duplicate bilin_tensor declaration inside alg module.`);
        markSyntax();
      }
      const name = bm[1]!;
      const nA = parseCanonNatToken(bm[2]!);
      const nB = parseCanonNatToken(bm[3]!);
      const nC = parseCanonNatToken(bm[4]!);
      const denom = parseCanonNatToken(bm[5]!);
      if (nA === null || nA < 1 || nA > BILIN_TENSOR_MAX_DIM) {
        errors.push(`${lc}: bilin_tensor n_a (${bm[2]}) must be in 1..${BILIN_TENSOR_MAX_DIM}.`);
        markLimit();
      }
      if (nB === null || nB < 1 || nB > BILIN_TENSOR_MAX_DIM) {
        errors.push(`${lc}: bilin_tensor n_b (${bm[3]}) must be in 1..${BILIN_TENSOR_MAX_DIM}.`);
        markLimit();
      }
      if (nC === null || nC < 1 || nC > BILIN_TENSOR_MAX_DIM) {
        errors.push(`${lc}: bilin_tensor n_c (${bm[4]}) must be in 1..${BILIN_TENSOR_MAX_DIM}.`);
        markLimit();
      }
      if (denom === null || denom < 1 || denom > BILIN_TENSOR_MAX_DENOM) {
        errors.push(`${lc}: bilin_tensor denom (${bm[5]}) must be in 1..${BILIN_TENSOR_MAX_DENOM}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(bOpen + 1, bClose),
        bOpen + 1,
        cleaned,
        baseLine,
        `bilin_tensor ${name}`,
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        let rank = 0;
        let uvAdds = 0;
        const faninC = new Map<number, number>();
        for (const { stmt, lc: slc } of stmts) {
          const tm = /^term\s*\(([\s\S]*)\)$/.exec(stmt);
          if (!tm) {
            errors.push(
              `${slc}: Invalid statement inside bilin_tensor ${name}: "${stmt.slice(0, 48)}". Expected term([...], [...], [...]);`,
            );
            markSyntax();
            continue;
          }
          rank += 1;
          if (rank > BILIN_TENSOR_MAX_TERMS) {
            errors.push(`${slc}: bilin_tensor term count (${rank}) exceeds max ${BILIN_TENSOR_MAX_TERMS}.`);
            markLimit();
            break;
          }
          const parts = splitTopLevelBracketArgs(tm[1]!.trim());
          if (!parts || parts.length !== 3) {
            errors.push(`${slc}: bilin_tensor term() requires exactly 3 sparse lists (u, v, w).`);
            markSyntax();
            continue;
          }
          const u = parseSparseTensorList(parts[0]!, nA ?? 0, 'u', slc, errors, markSyntax, markLimit);
          const v = parseSparseTensorList(parts[1]!, nB ?? 0, 'v', slc, errors, markSyntax, markLimit);
          const w = parseSparseTensorList(parts[2]!, nC ?? 0, 'w', slc, errors, markSyntax, markLimit);
          if (u && v && w) {
            uvAdds += Math.max(0, u.length - 1) + Math.max(0, v.length - 1);
            for (const [cIdx] of w) {
              faninC.set(cIdx, (faninC.get(cIdx) ?? 0) + 1);
            }
            astNodes += u.length + v.length + w.length;
          }
        }
        if (rank < 1) {
          errors.push(`${lc}: bilin_tensor ${name} requires at least 1 term (1..${BILIN_TENSOR_MAX_TERMS}).`);
          markSyntax();
        }
        let wAdds = 0;
        for (const f of faninC.values()) {
          wAdds += Math.max(0, f - 1);
        }
        const addOps = uvAdds + wAdds;
        astNodes += 1 + rank;
        algSummary.bilinTensor = {
          name,
          nA: nA ?? 0,
          nB: nB ?? 0,
          nC: nC ?? 0,
          denom: denom ?? 0,
          rank,
          addOps,
          cost: rank,
        };
      }
      pos = bClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^poly_approx\b/.test(rest)) {
      const pm = /^poly_approx\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*scale\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
      if (!pm) {
        errors.push(`${lc}: Invalid poly_approx header. Expected "poly_approx <name>(scale: <S>) { ... }".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const pOpen = openIdx + 1 + pos + pm[0].length - 1;
      const pClose = findMatchingBrace(cleaned, pOpen);
      if (pClose < 0) {
        errors.push(`${lc}: Unclosed "{" in poly_approx ${pm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.polyApprox) {
        errors.push(`${lc}: Duplicate poly_approx declaration inside alg module.`);
        markSyntax();
      }
      const name = pm[1]!;
      const scale = parseCanonNatToken(pm[2]!);
      if (scale === null || scale < 1 || scale > POLY_APPROX_MAX_SCALE) {
        errors.push(`${lc}: poly_approx scale (${pm[2]}) must be in 1..${POLY_APPROX_MAX_SCALE}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(pOpen + 1, pClose),
        pOpen + 1,
        cleaned,
        baseLine,
        `poly_approx ${name}`,
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        let stepCount = 0;
        let maxDegree = 0;
        let allStepsOdd = true;
        let matmulsGeneral = 0;
        let matmulsOdd = 0;
        for (const { stmt, lc: slc } of stmts) {
          const sm = /^step\s*\(([^)]*)\)$/.exec(stmt);
          if (!sm) {
            errors.push(
              `${slc}: Invalid statement inside poly_approx ${name}: "${stmt.slice(0, 48)}". Expected step(c0, c1, ...);`,
            );
            markSyntax();
            continue;
          }
          stepCount += 1;
          if (stepCount > POLY_APPROX_MAX_STEPS) {
            errors.push(`${slc}: poly_approx step count (${stepCount}) exceeds max ${POLY_APPROX_MAX_STEPS}.`);
            markLimit();
            break;
          }
          const rawArgs = sm[1]!.trim();
          const tokList = rawArgs === '' ? [] : rawArgs.split(',').map((a) => a.trim());
          if (tokList.length < 1 || tokList.length > POLY_APPROX_MAX_COEFFS) {
            errors.push(
              `${slc}: poly_approx step must have 1..${POLY_APPROX_MAX_COEFFS} coefficients (degree <= ${POLY_APPROX_MAX_COEFFS - 1}; got ${tokList.length}).`,
            );
            markLimit();
            continue;
          }
          const coeffs: bigint[] = [];
          let bad = false;
          for (const tok of tokList) {
            const c = parseCanonSignedBigIntToken(tok);
            if (c === null) {
              errors.push(`${slc}: poly_approx coefficient "${tok.slice(0, 24)}" must be a canonical signed integer.`);
              markSyntax();
              bad = true;
              break;
            }
            if (c > POLY_APPROX_MAX_COEFF_ABS || c < -POLY_APPROX_MAX_COEFF_ABS) {
              errors.push(`${slc}: poly_approx coefficient ${c.toString()} exceeds max abs 10^12.`);
              markLimit();
              bad = true;
              break;
            }
            coeffs.push(c);
          }
          if (bad) continue;
          if (coeffs[coeffs.length - 1] === 0n) {
            errors.push(`${slc}: poly_approx step trailing coefficient must be non-zero.`);
            markSyntax();
          }
          const deg = coeffs.length - 1;
          if (deg > maxDegree) maxDegree = deg;
          const isOddStep = deg % 2 === 1 && coeffs.every((c, idx) => (idx % 2 === 0 ? c === 0n : true));
          if (!isOddStep) allStepsOdd = false;
          matmulsGeneral += deg <= 1 ? 0 : deg - 1;
          matmulsOdd += isOddStep ? (deg <= 1 ? 0 : (deg + 1) / 2) : deg <= 1 ? 0 : deg - 1;
          astNodes += 1 + coeffs.length;
        }
        if (stepCount < 1) {
          errors.push(`${lc}: poly_approx ${name} requires at least 1 step (1..${POLY_APPROX_MAX_STEPS}).`);
          markSyntax();
        }
        astNodes += 1;
        algSummary.polyApprox = {
          name,
          scale: scale ?? 0,
          stepCount,
          maxDegree,
          allStepsOdd,
          matmulsGeneral,
          matmulsOdd,
        };
      }
      pos = pClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^quant_linear\b/.test(rest)) {
      const qm =
        /^quant_linear\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*inputs\s*:\s*([0-9]+)\s*,\s*outputs\s*:\s*([0-9]+)\s*\)\s*\{/.exec(
          rest,
        );
      if (!qm) {
        errors.push(
          `${lc}: Invalid quant_linear header. Expected "quant_linear <name>(inputs: <N>, outputs: <M>) { ... }".`,
        );
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const qOpen = openIdx + 1 + pos + qm[0].length - 1;
      const qClose = findMatchingBrace(cleaned, qOpen);
      if (qClose < 0) {
        errors.push(`${lc}: Unclosed "{" in quant_linear ${qm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.quantLinear) {
        errors.push(`${lc}: Duplicate quant_linear declaration inside alg module.`);
        markSyntax();
      }
      const name = qm[1]!;
      const nInputs = parseCanonNatToken(qm[2]!);
      const nOutputs = parseCanonNatToken(qm[3]!);
      if (nInputs === null || nInputs < 1 || nInputs > QUANT_LINEAR_MAX_DIM) {
        errors.push(`${lc}: quant_linear inputs (${qm[2]}) must be in 1..${QUANT_LINEAR_MAX_DIM}.`);
        markLimit();
      }
      if (nOutputs === null || nOutputs < 1 || nOutputs > QUANT_LINEAR_MAX_DIM) {
        errors.push(`${lc}: quant_linear outputs (${qm[3]}) must be in 1..${QUANT_LINEAR_MAX_DIM}.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(
        cleaned.slice(qOpen + 1, qClose),
        qOpen + 1,
        cleaned,
        baseLine,
        `quant_linear ${name}`,
        errors,
      );
      if (stmts === null) {
        markSyntax();
      } else {
        const safeIn = nInputs ?? 0;
        const safeOut = nOutputs ?? 0;
        let opCount = 0;
        let sawOut = false;
        const opDepths: number[] = [];
        const assignedOuts = new Set<number>();
        let maxDepth = 0;
        for (const { stmt, lc: slc } of stmts) {
          const gateM = /^t(0|[1-9][0-9]*)\s*=\s*([a-z]+)\s*\(([^)]*)\)$/.exec(stmt);
          if (gateM) {
            if (sawOut) {
              errors.push(`${slc}: quant_linear gate "${stmt.slice(0, 40)}" must appear before all out[...] assignments.`);
              markSyntax();
            }
            const idx = Number(gateM[1]);
            if (idx !== opCount) {
              errors.push(`${slc}: quant_linear temp index t${idx} must be strictly sequential (expected t${opCount}).`);
              markSyntax();
            }
            const op = gateM[2]!;
            const rawArgs = gateM[3]!.trim();
            const args = rawArgs === '' ? [] : rawArgs.split(',').map((a) => a.trim());
            let gateDepth = 0;
            if (op === 'add' || op === 'sub') {
              if (args.length !== 2) {
                errors.push(`${slc}: quant_linear op "${op}" requires exactly 2 operands (got ${args.length}).`);
                markSyntax();
              } else {
                for (const arg of args) {
                  const rv = isValidCircuitRef(arg, safeIn, opCount);
                  if (!rv.ok) {
                    errors.push(`${slc}: quant_linear t${idx} (${op}) ${rv.reason}.`);
                    markSyntax();
                  } else {
                    const d = circuitRefDepth(arg, safeIn, opDepths);
                    if (d !== null && d + 1 > gateDepth) gateDepth = d + 1;
                  }
                }
              }
            } else if (op === 'neg') {
              if (args.length !== 1) {
                errors.push(`${slc}: quant_linear op "neg" requires exactly 1 operand (got ${args.length}).`);
                markSyntax();
              } else {
                const rv = isValidCircuitRef(args[0]!, safeIn, opCount);
                if (!rv.ok) {
                  errors.push(`${slc}: quant_linear t${idx} (neg) ${rv.reason}.`);
                  markSyntax();
                } else {
                  const d = circuitRefDepth(args[0]!, safeIn, opDepths);
                  if (d !== null) gateDepth = d + 1;
                }
              }
            } else if (op === 'shl') {
              if (args.length !== 2) {
                errors.push(`${slc}: quant_linear op "shl" requires shl(<ref>, <shift>) (got ${args.length} args).`);
                markSyntax();
              } else {
                const rv = isValidCircuitRef(args[0]!, safeIn, opCount);
                if (!rv.ok) {
                  errors.push(`${slc}: quant_linear t${idx} (shl) ${rv.reason}.`);
                  markSyntax();
                } else {
                  const d = circuitRefDepth(args[0]!, safeIn, opDepths);
                  if (d !== null) gateDepth = d + 1;
                }
                const k = parseCanonNatToken(args[1]!);
                if (k === null) {
                  errors.push(`${slc}: quant_linear t${idx} shl shift "${args[1]}" must be a non-negative integer.`);
                  markSyntax();
                } else if (k > QUANT_LINEAR_MAX_SHIFT) {
                  errors.push(`${slc}: quant_linear t${idx} shl shift ${k} exceeds max ${QUANT_LINEAR_MAX_SHIFT}.`);
                  markLimit();
                }
              }
            } else {
              errors.push(`${slc}: quant_linear unsupported op "${op}" (allowed: add, sub, neg, shl).`);
              markSyntax();
            }
            opDepths.push(gateDepth);
            if (gateDepth > maxDepth) maxDepth = gateDepth;
            opCount += 1;
            if (opCount > QUANT_LINEAR_MAX_OPS) {
              errors.push(`${slc}: quant_linear op count (${opCount}) exceeds max ${QUANT_LINEAR_MAX_OPS}.`);
              markLimit();
              break;
            }
            continue;
          }
          const outM = /^out\[\s*(0|[1-9][0-9]*)\s*\]\s*=\s*([A-Za-z0-9_]+)$/.exec(stmt);
          if (outM) {
            sawOut = true;
            const outIdx = Number(outM[1]);
            const ref = outM[2]!;
            if (!Number.isSafeInteger(outIdx) || outIdx < 0 || outIdx >= safeOut) {
              errors.push(
                `${slc}: quant_linear output out[${outIdx}] out of bounds (expected 0..${Math.max(0, safeOut - 1)}).`,
              );
              markSyntax();
            } else if (assignedOuts.has(outIdx)) {
              errors.push(`${slc}: quant_linear duplicate output assignment out[${outIdx}].`);
              markSyntax();
            } else {
              assignedOuts.add(outIdx);
            }
            const rv = isValidCircuitRef(ref, safeIn, opCount);
            if (!rv.ok) {
              errors.push(`${slc}: quant_linear out[${outIdx}] ${rv.reason}.`);
              markSyntax();
            }
            continue;
          }
          errors.push(`${slc}: Invalid statement inside quant_linear ${name}: "${stmt.slice(0, 48)}".`);
          markSyntax();
        }
        if (nOutputs !== null && nOutputs >= 1 && nOutputs <= QUANT_LINEAR_MAX_DIM) {
          const missing: number[] = [];
          for (let j = 0; j < nOutputs; j++) {
            if (!assignedOuts.has(j)) missing.push(j);
          }
          if (missing.length > 0) {
            errors.push(
              `${lc}: quant_linear ${name} missing output assignment(s): ${missing.map((j) => `out[${j}]`).join(', ')}.`,
            );
            markSyntax();
          }
        }
        astNodes += 1 + opCount + assignedOuts.size;
        algSummary.quantLinear = {
          name,
          inputs: safeIn,
          outputs: safeOut,
          opCount,
          depth: maxDepth,
          cost: opCount,
        };
      }
      pos = qClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^poly_dag_approx\b/.test(rest)) {
      const pm = /^poly_dag_approx\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*outputs\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
      if (!pm) {
        errors.push(`${lc}: Invalid poly_dag_approx header. Expected "poly_dag_approx <name>(outputs: <K>) { ... }".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const pOpen = openIdx + 1 + pos + pm[0].length - 1;
      const pClose = findMatchingBrace(cleaned, pOpen);
      if (pClose < 0) {
        errors.push(`${lc}: Unclosed "{" in poly_dag_approx ${pm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.polyDagApprox) {
        errors.push(`${lc}: Duplicate poly_dag_approx declaration inside alg module.`);
        markSyntax();
      }
      const name = pm[1]!;
      const nOutputs = parseCanonNatToken(pm[2]!);
      if (nOutputs === null || nOutputs < 1 || nOutputs > 16) {
        errors.push(`${lc}: poly_dag_approx outputs (${pm[2]}) must be in 1..16.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(cleaned.slice(pOpen + 1, pClose), pOpen + 1, cleaned, baseLine, `poly_dag_approx ${name}`, errors);
      if (stmts === null) {
        markSyntax();
      } else {
        let nodeCount = 0;
        let mulCount = 0;
        const assignedOuts = new Set<number>();
        for (const { stmt, lc: slc } of stmts) {
          const nm = /^n(0|[1-9][0-9]*)\s*=\s*(var|const|mul|lincomb)\s*\(([\s\S]*)\)$/.exec(stmt);
          if (nm) {
            const idx = Number(nm[1]);
            const kind = nm[2]!;
            if (idx !== nodeCount) {
              errors.push(`${slc}: poly_dag_approx node index n${idx} must be sequential (expected n${nodeCount}).`);
              markSyntax();
            }
            if (kind === 'mul') mulCount += 1;
            if (kind === 'var' && nm[3]!.trim() !== '') {
              errors.push(`${slc}: poly_dag_approx var() takes no arguments.`);
              markSyntax();
            }
            nodeCount += 1;
            if (nodeCount > 256) {
              errors.push(`${slc}: poly_dag_approx node count exceeds max 256.`);
              markLimit();
              break;
            }
            continue;
          }
          const om = /^out\[\s*(0|[1-9][0-9]*)\s*\]\s*=\s*n(0|[1-9][0-9]*)$/.exec(stmt);
          if (om) {
            const oi = Number(om[1]);
            const ni = Number(om[2]);
            if (ni >= nodeCount) {
              errors.push(`${slc}: poly_dag_approx out[${oi}] references undefined node n${ni}.`);
              markSyntax();
            }
            if (assignedOuts.has(oi)) {
              errors.push(`${slc}: poly_dag_approx duplicate output out[${oi}].`);
              markSyntax();
            } else {
              assignedOuts.add(oi);
            }
            continue;
          }
          errors.push(`${slc}: Invalid statement inside poly_dag_approx ${name}: "${stmt.slice(0, 48)}".`);
          markSyntax();
        }
        astNodes += 1 + nodeCount + assignedOuts.size;
        algSummary.polyDagApprox = { name, outputs: nOutputs ?? 0, nodeCount, mulCount };
      }
      pos = pClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^hier_schedule\b/.test(rest)) {
      const hm = /^hier_schedule\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*reg_capacity\s*:\s*([0-9]+)\s*,\s*sram_capacity\s*:\s*([0-9]+)\s*,\s*allow_recompute\s*:\s*(true|false)\s*\)\s*\{/.exec(rest);
      if (!hm) {
        errors.push(`${lc}: Invalid hier_schedule header. Expected "hier_schedule <name>(reg_capacity: <R>, sram_capacity: <S>, allow_recompute: <true|false>) { ... }".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const hOpen = openIdx + 1 + pos + hm[0].length - 1;
      const hClose = findMatchingBrace(cleaned, hOpen);
      if (hClose < 0) {
        errors.push(`${lc}: Unclosed "{" in hier_schedule ${hm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.hierSchedule) {
        errors.push(`${lc}: Duplicate hier_schedule declaration inside alg module.`);
        markSyntax();
      }
      const name = hm[1]!;
      const regCap = parseCanonNatToken(hm[2]!) ?? 0;
      const sramCap = parseCanonNatToken(hm[3]!) ?? 0;
      const allowRecompute = hm[4] === 'true';
      if (regCap < 1 || sramCap < regCap || sramCap > 4096) {
        errors.push(`${lc}: hier_schedule requires 1 <= reg_capacity (${regCap}) <= sram_capacity (${sramCap}) <= 4096.`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(cleaned.slice(hOpen + 1, hClose), hOpen + 1, cleaned, baseLine, `hier_schedule ${name}`, errors);
      if (stmts === null) {
        markSyntax();
      } else {
        let instrCount = 0;
        for (const { stmt, lc: slc } of stmts) {
          const im = /^(hbm_load|hbm_store|sram_load|sram_store|compute|recompute|free_reg|free_sram)\s*\(\s*(0|[1-9][0-9]*)\s*\)$/.exec(stmt);
          if (!im) {
            errors.push(`${slc}: Invalid hier_schedule instruction: "${stmt.slice(0, 48)}".`);
            markSyntax();
            continue;
          }
          if (im[1] === 'recompute' && !allowRecompute) {
            errors.push(`${slc}: recompute() is forbidden when allow_recompute is false.`);
            markSyntax();
          }
          instrCount += 1;
          if (instrCount > 1024) {
            errors.push(`${slc}: hier_schedule instruction count exceeds max 1024.`);
            markLimit();
            break;
          }
        }
        astNodes += 1 + instrCount;
        algSummary.hierSchedule = { name, regCapacity: regCap, sramCapacity: sramCap, allowRecompute, instrCount };
      }
      pos = hClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^comm_comp_schedule\b/.test(rest)) {
      const cm = /^comm_comp_schedule\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*ranks\s*:\s*([0-9]+)\s*,\s*chunks\s*:\s*([0-9]+)\s*,\s*tasks\s*:\s*([0-9]+)\s*\)\s*\{/.exec(rest);
      if (!cm) {
        errors.push(`${lc}: Invalid comm_comp_schedule header. Expected "comm_comp_schedule <name>(ranks: <R>, chunks: <C>, tasks: <T>) { ... }".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const cOpen = openIdx + 1 + pos + cm[0].length - 1;
      const cClose = findMatchingBrace(cleaned, cOpen);
      if (cClose < 0) {
        errors.push(`${lc}: Unclosed "{" in comm_comp_schedule ${cm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.commCompSchedule) {
        errors.push(`${lc}: Duplicate comm_comp_schedule declaration inside alg module.`);
        markSyntax();
      }
      const name = cm[1]!;
      const ranks = parseCanonNatToken(cm[2]!) ?? 0;
      const chunks = parseCanonNatToken(cm[3]!) ?? 0;
      const tasks = parseCanonNatToken(cm[4]!) ?? 0;
      if (ranks < 1 || ranks > 32 || chunks < 1 || chunks > 64 || tasks > 256) {
        errors.push(`${lc}: comm_comp_schedule dimensions out of bounds (ranks<=32, chunks<=64, tasks<=256).`);
        markLimit();
      }
      const stmts = scanSemicolonStmts(cleaned.slice(cOpen + 1, cClose), cOpen + 1, cleaned, baseLine, `comm_comp_schedule ${name}`, errors);
      if (stmts === null) {
        markSyntax();
      } else {
        let eventCount = 0;
        for (const { stmt, lc: slc } of stmts) {
          const sm = /^send\s*\(\s*([0-9]+)\s*->\s*([0-9]+)\s*,\s*chunk\s*:\s*([0-9]+)\s*,\s*start\s*:\s*([0-9]+)\s*,\s*dur\s*:\s*([0-9]+)\s*\)$/.exec(stmt);
          const em = /^exec\s*\(\s*rank\s*:\s*([0-9]+)\s*,\s*task\s*:\s*([0-9]+)\s*,\s*start\s*:\s*([0-9]+)\s*,\s*dur\s*:\s*([0-9]+)\s*\)$/.exec(stmt);
          if (sm) {
            const src = Number(sm[1]);
            const dst = Number(sm[2]);
            const dur = Number(sm[5]);
            if (src === dst || src >= ranks || dst >= ranks || Number(sm[3]) >= chunks || dur < 1) {
              errors.push(`${slc}: comm_comp_schedule send() out of bounds or self-loop.`);
              markSyntax();
            }
          } else if (em) {
            const rk = Number(em[1]);
            const tid = Number(em[2]);
            const dur = Number(em[4]);
            if (tasks < 1 || rk >= ranks || tid >= tasks || dur < 1) {
              errors.push(`${slc}: comm_comp_schedule exec() out of bounds.`);
              markSyntax();
            }
          } else {
            errors.push(`${slc}: Invalid comm_comp_schedule event: "${stmt.slice(0, 48)}".`);
            markSyntax();
          }
          eventCount += 1;
          if (eventCount > 1024) {
            errors.push(`${slc}: comm_comp_schedule event count exceeds max 1024.`);
            markLimit();
            break;
          }
        }
        astNodes += 1 + eventCount;
        algSummary.commCompSchedule = { name, ranks, chunks, tasks, eventCount };
      }
      pos = cClose + 1 - (openIdx + 1);
      continue;
    }

    if (/^graph_elim\b/.test(rest)) {
      const gm = /^graph_elim\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(\s*mode\s*:\s*(jacobian|fill_in)\s*\)\s*\{/.exec(rest);
      if (!gm) {
        errors.push(`${lc}: Invalid graph_elim header. Expected "graph_elim <name>(mode: <jacobian|fill_in>) { order [v0, ...]; }".`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      const gOpen = openIdx + 1 + pos + gm[0].length - 1;
      const gClose = findMatchingBrace(cleaned, gOpen);
      if (gClose < 0) {
        errors.push(`${lc}: Unclosed "{" in graph_elim ${gm[1]}.`);
        return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
      }
      if (algSummary.graphElim) {
        errors.push(`${lc}: Duplicate graph_elim declaration inside alg module.`);
        markSyntax();
      }
      const name = gm[1]!;
      const mode = gm[2] as 'jacobian' | 'fill_in';
      const stmts = scanSemicolonStmts(cleaned.slice(gOpen + 1, gClose), gOpen + 1, cleaned, baseLine, `graph_elim ${name}`, errors);
      if (stmts === null || stmts.length !== 1) {
        errors.push(`${lc}: graph_elim ${name} must contain exactly one "order [...];" statement.`);
        markSyntax();
      } else {
        const om = /^order\s*\[\s*([^\]]*)\s*\]$/.exec(stmts[0]!.stmt);
        if (!om || !om[1]!.trim()) {
          errors.push(`${stmts[0]!.lc}: graph_elim ${name} requires a non-empty order [v0, v1, ...]; statement.`);
          markSyntax();
        } else {
          const toks = om[1]!.split(',').map((t) => t.trim());
          const seen = new Set<number>();
          for (const tk of toks) {
            const v = parseCanonNatToken(tk);
            if (v === null || v >= 256 || seen.has(v)) {
              errors.push(`${stmts[0]!.lc}: graph_elim ${name} invalid or duplicate vertex "${tk}".`);
              markSyntax();
              break;
            }
            seen.add(v);
          }
          astNodes += 1 + seen.size;
          algSummary.graphElim = { name, mode, orderLen: seen.size };
        }
      }
      pos = gClose + 1 - (openIdx + 1);
      continue;
    }

    errors.push(`${lc}: Unexpected declaration inside alg module: "${rest.slice(0, 48)}".`);
    return { astNodes, wireCount, rejectionCategory: 'invalid_syntax', algSummary };
  }

  if (astNodes > SBEAN_V2_MAX_AST_NODES) {
    errors.push(`${baseLine}:1: AST node count (${astNodes}) exceeds limit of ${SBEAN_V2_MAX_AST_NODES}.`);
    rejectionCategory = 'resource_limit_exceeded';
  }
  if (header.race === 'N03' && header.specVersion >= 2 && !hasSchedule) {
    errors.push(`${baseLine}:1: N03 v2 #@kind alg requires a perm and schedule declaration.`);
  }
  if (header.race === 'O02' && header.specVersion >= 1 && !hasNetwork) {
    errors.push(`${baseLine}:1: O02 v1 #@kind alg requires a network declaration.`);
  }
  return { astNodes, wireCount, rejectionCategory, algSummary };
}

function validateSbeanBound(
  rawBody: string,
  baseLine: number,
  errors: string[],
  warnings: string[],
): { rejectionCategory: SbeanRejectionCategory } {
  const cleaned = stripLineCommentsPreservePos(rawBody);
  const m = /^\s*bound\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(cleaned);
  if (!m) {
    errors.push(`${baseLine}:1: Expected "bound <name> { strategy ...; admissible_space \\"...\\"; lower_bound <nat>; }".`);
    return { rejectionCategory: 'invalid_syntax' };
  }
  const openIdx = m[0].length - 1;
  const closeIdx = findMatchingBrace(cleaned, openIdx);
  if (closeIdx < 0) {
    errors.push(`${lineColAt(cleaned, openIdx, baseLine)}: Unclosed "{" in bound "${m[1]}".`);
    return { rejectionCategory: 'invalid_syntax' };
  }
  const inner = cleaned.slice(openIdx + 1, closeIdx);
  const stratM = /\bstrategy\s+([a-z_]+)\s*;/.exec(inner);
  const spaceM = /\badmissible_space\s+"([^"]+)"\s*;/.exec(inner);
  const lbM = /\blower_bound\s+([0-9]+)\s*;/.exec(inner);
  if (!stratM || !BOUND_STRATEGIES.has(stratM[1]!)) {
    errors.push(`${baseLine}:1: bound "${m[1]}" requires valid strategy (${[...BOUND_STRATEGIES].join(' | ')}).`);
  }
  if (!spaceM) errors.push(`${baseLine}:1: bound "${m[1]}" missing admissible_space "<str>";.`);
  if (!lbM) errors.push(`${baseLine}:1: bound "${m[1]}" missing non-negative integer lower_bound <nat>;.`);
  if (errors.length > 0) {
    return { rejectionCategory: 'invalid_syntax' };
  }
  const disabledMsg =
    'Production lower-bound verifier is disabled_pending_reviewed_verifier (lower_bound_verifier_disabled). No optimality claim is accepted until an independently reviewed verifier is enabled.';
  warnings.push(disabledMsg);
  errors.push(disabledMsg);
  return { rejectionCategory: 'lower_bound_verifier_disabled' };
}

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
    errors.push('Submission is empty. Paste a Safe Bean payload starting with "#@sbean version=2" (or legacy "version=1").');
  }

  const normalized = rawSource.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const lineCount = lines.length;
  const isV2Hint = (lines[0] ?? '').trim() === '#@sbean version=2';
  const maxBytes = isV2Hint ? SBEAN_V2_MAX_BYTES : SBEAN_MAX_BYTES;
  const maxLines = isV2Hint ? SBEAN_V2_MAX_LINES : SBEAN_MAX_LINES;
  if (byteLength > maxBytes) {
    errors.push(
      `Payload exceeds byte cap (${byteLength.toLocaleString('en-US')} bytes; limit is ${maxBytes.toLocaleString('en-US')} bytes).`,
    );
  }
  if (lineCount > maxLines) {
    errors.push(`Payload exceeds line limit (${lineCount} lines; limit is ${maxLines} lines).`);
  }

  // Mandatory header block immediately at top (v1: 5 directives; v2: 5 + optional #@case).
  const directives = new Map<string, string>();
  const directiveOrder: string[] = [];
  let headerEnded = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim();
    if (!headerEnded && i === 0 && trimmed === '') {
      errors.push('Header must begin on line 1 with "#@sbean version=2" or "#@sbean version=1" (no leading blank lines).');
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
      const allowedList: readonly string[] = isV2Hint ? ALLOWED_V2_DIRECTIVES : REQUIRED_DIRECTIVES;
      if (!allowedList.includes(key)) {
        errors.push(`Unknown #@ directive "${key}" on line ${i + 1}.`);
        continue;
      }
      if (directives.has(key)) {
        errors.push(`Duplicate #@${key} directive on line ${i + 1}.`);
        continue;
      }
      directives.set(key, value);
      directiveOrder.push(key);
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
  const caseVal = directives.get('case');
  const parentVal = directives.get('parent');
  const isV2 = versionVal === 'version=2';

  if (versionVal !== undefined && versionVal !== 'version=1' && versionVal !== 'version=2') {
    errors.push(`Unsupported header "#@sbean ${versionVal}". Expected "#@sbean version=2" or "#@sbean version=1".`);
  }
  if (isV2) {
    const expectedOrder = directives.has('case')
      ? ['sbean', 'kind', 'race', 'spec_version', 'case', 'parent']
      : ['sbean', 'kind', 'race', 'spec_version', 'parent'];
    if (directiveOrder.length === expectedOrder.length && directiveOrder.some((k, idx) => k !== expectedOrder[idx])) {
      errors.push(`Safe Bean v2 header directives must appear in exact order: ${expectedOrder.map((k) => `#@${k}`).join(', ')}.`);
    }
    if (kindVal !== undefined && kindVal !== 'alg' && kindVal !== 'bound' && kindVal !== 'bean' && kindVal !== 'cbean') {
      errors.push(`Invalid v2 "#@kind ${kindVal}". Use "alg", "bound", "bean", or "cbean".`);
    }
    if (caseVal !== undefined && !CASE_ID_RE.test(caseVal)) {
      errors.push(`Invalid "#@case ${caseVal}". Expected a case identifier like N03-1 or O02-1.`);
    }
  } else if (kindVal !== undefined && kindVal !== 'bean' && kindVal !== 'cbean') {
    errors.push(`Invalid "#@kind ${kindVal}". Use "bean" or "cbean" (or "#@sbean version=2" for "alg"/"bound").`);
  }
  if (raceVal !== undefined && !RACE_ID_RE.test(raceVal)) {
    errors.push(
      `Invalid "#@race ${raceVal}". Expected a family ID (e.g. A01, M02, M03, N03, O02) or demo-spmv/demo-causal/demo-ternary.`,
    );
  }
  if (specVal !== undefined && !SPEC_VERSION_RE.test(specVal)) {
    errors.push(`Invalid "#@spec_version ${specVal}". Expected a positive integer >= 1.`);
  }
  const parentValid =
    parentVal !== undefined &&
    (parentVal === 'none' ||
      (isV2 && parentVal === 'baseline') ||
      (ENTRY_ID_RE.test(parentVal) && !parentVal.includes('..')));
  if (parentVal !== undefined && !parentValid) {
    errors.push(
      isV2
        ? `Invalid "#@parent ${parentVal}". Use "none", "baseline", or a valid entry ID without "..".`
        : `Invalid "#@parent ${parentVal}". Use "none" or a valid entry ID without "..".`,
    );
  }

  let header: SbeanHeader | null = null;
  if (
    (versionVal === 'version=1' || versionVal === 'version=2') &&
    ((isV2 && (kindVal === 'alg' || kindVal === 'bound' || kindVal === 'bean' || kindVal === 'cbean')) ||
      (!isV2 && (kindVal === 'bean' || kindVal === 'cbean'))) &&
    raceVal !== undefined &&
    RACE_ID_RE.test(raceVal) &&
    specVal !== undefined &&
    SPEC_VERSION_RE.test(specVal) &&
    parentValid &&
    (caseVal === undefined || CASE_ID_RE.test(caseVal))
  ) {
    header = {
      version: isV2 ? 2 : 1,
      kind: kindVal as SbeanKind,
      race: raceVal,
      specVersion: Number(specVal),
      ...(isV2 ? { case: caseVal ?? null } : {}),
      parent: parentVal!,
    };
  }

  const bodyStart = lines.findIndex((l) => !l.trim().startsWith('#@'));
  const bodyBaseLine = bodyStart >= 0 ? bodyStart + 1 : lines.length + 1;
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
  let rejectionCategory: SbeanRejectionCategory = null;
  let algSummary: SbeanAlgSummary | undefined;

  if (header?.kind === 'alg') {
    const algRes = validateSbeanAlg(bodyText, bodyBaseLine, header, errors);
    rejectionCategory = algRes.rejectionCategory;
    if (
      algRes.algSummary.bitdag ||
      algRes.algSummary.tropdag ||
      algRes.algSummary.memsched ||
      algRes.algSummary.fusionRematDag ||
      algRes.algSummary.dynMaskCover ||
      algRes.algSummary.bilinTensor ||
      algRes.algSummary.polyApprox ||
      algRes.algSummary.quantLinear ||
      algRes.algSummary.polyDagApprox ||
      algRes.algSummary.hierSchedule ||
      algRes.algSummary.commCompSchedule ||
      algRes.algSummary.graphElim
    ) {
      algSummary = algRes.algSummary;
    }
  } else if (header?.kind === 'bound') {
    const boundRes = validateSbeanBound(bodyText, bodyBaseLine, errors, warnings);
    rejectionCategory = boundRes.rejectionCategory;
  } else if (header?.kind === 'bean') {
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
    if (
      options?.acceptedKinds &&
      header.kind !== 'alg' &&
      header.kind !== 'bound' &&
      !options.acceptedKinds.includes(header.kind)
    ) {
      const msg = `Kind "${header.kind}" is not accepted for ${options.expectedRace ?? header.race} (accepted: ${options.acceptedKinds.join(', ')}).`;
      contractErrors.push(msg);
      errors.push(msg);
    }
  }

  const resources =
    header && (header.kind === 'bean' || header.kind === 'cbean')
      ? analyzeSbeanResources(header.kind, header.race, bodyText, stageCount, options?.limitsOverride)
      : header
        ? { ...emptyResources, ok: true }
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
    caseId: header?.case ?? null,
    rejectionCategory: errors.length > 0 ? (rejectionCategory ?? 'invalid_syntax') : rejectionCategory,
    ...(algSummary ? { algSummary } : {}),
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
 * Verified Safe Bean v2 `#@kind alg` example for N03 v2 (case N03-1).
 */
export const SAMPLE_SBEAN_N03_V2 = [
  '#@sbean version=2',
  '#@kind alg',
  '#@race N03',
  '#@spec_version 2',
  '#@case N03-1',
  '#@parent baseline',
  'alg n03_case1_example {',
  '  perm row_order[16] = [13, 1, 5, 9, 6, 10, 2, 14, 7, 3, 11, 15, 0, 12, 4, 8];',
  '  schedule spmv_sched(rows: 16) {',
  '    visit row_order;',
  '    restore identity;',
  '  }',
  '}',
].join('\n');

/**
 * Verified Safe Bean v2 `#@kind alg` example for O02 v1 (case O02-1).
 */
export const SAMPLE_SBEAN_O02_V1 = [
  '#@sbean version=2',
  '#@kind alg',
  '#@race O02',
  '#@spec_version 1',
  '#@case O02-1',
  '#@parent baseline',
  'alg o02_case1_example {',
  '  network topk_net(width: 16, top_k: 3) {',
  '    cmp(0, 1); cmp(2, 3); cmp(0, 2); cmp(1, 3); cmp(1, 2);',
  '    cmp(4, 5); cmp(6, 7); cmp(4, 6); cmp(5, 7); cmp(5, 6);',
  '    cmp(0, 4); cmp(2, 6); cmp(2, 4); cmp(1, 5); cmp(1, 2);',
  '    cmp(8, 9); cmp(10, 11); cmp(8, 10); cmp(9, 11); cmp(9, 10);',
  '    cmp(12, 13); cmp(14, 15); cmp(12, 14); cmp(13, 15); cmp(13, 14);',
  '    cmp(8, 12); cmp(10, 14); cmp(10, 12); cmp(9, 13); cmp(9, 10);',
  '    cmp(0, 8); cmp(2, 10); cmp(2, 8); cmp(1, 9); cmp(1, 2);',
  '  }',
  '  cert topk_cert {',
  '    leaf n0(width: 4, top_k: 3) {',
  '      cmp(0, 1); cmp(2, 3); cmp(0, 2); cmp(1, 3); cmp(1, 2);',
  '    };',
  '    merge n1(left: n0, right: n0, top_k: 3) {',
  '      cmp(0, 3); cmp(2, 5); cmp(2, 3); cmp(1, 4); cmp(1, 2);',
  '    };',
  '    merge n2(left: n1, right: n1, top_k: 3) {',
  '      cmp(0, 3); cmp(2, 5); cmp(2, 3); cmp(1, 4); cmp(1, 2);',
  '    };',
  '    root n2;',
  '  }',
  '}',
].join('\n');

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
