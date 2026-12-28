// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Local tutorial scorers and strict parsers matching Race-to-Zero-Problems.json.
 * Zero network calls, zero dynamic code execution, zero external dependencies.
 */

export const N03_BASELINE_ORDER: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7];
export const N03_EXAMPLE_ORDER: readonly number[] = [0, 2, 6, 3, 4, 7, 1, 5];
export const N03_BASELINE_COST = 21;
export const N03_TARGET_COST = 12;
export const N03_CACHE_CAPACITY = 3;

export const N03_BLOCK_COLUMNS_BY_ROW: readonly (readonly [number, number, number])[] = [
  [0, 3, 5],
  [1, 2, 7],
  [0, 2, 5],
  [3, 4, 6],
  [1, 3, 6],
  [2, 4, 7],
  [0, 4, 5],
  [1, 6, 7],
];

export const A01_BASELINE_BANDS: readonly number[] = [64, 64, 64, 64, 64, 64, 64, 64];
export const A01_EXAMPLE_BANDS: readonly number[] = [
  64, 64, 64, 64, 32, 32, 32, 32, 32, 32, 32, 32,
];
export const A01_BASELINE_COST = 147456;
export const A01_EXAMPLE_COST = 143360;
export const A01_TOTAL_ROWS = 512;
export const A01_MAX_BANDS = 12;
export const A01_ALLOWED_HEIGHTS: readonly number[] = [16, 32, 64];

export const M03_BASELINE_COST = 80;
export const M03_EXAMPLE_COST = 48;
export const M03_INPUTS = 32;
export const M03_OUTPUTS = 16;
export const M03_MAX_OPS = 96;

export const M03_MATRIX_W: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1],
  [-1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0],
  [0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
  [1, 1, 0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
];

export const DEFAULT_MAX_JSON_BYTES = 12_000;
export const DEFAULT_MAX_JSON_DEPTH = 16;

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class JsonParseError extends ValidationError {
  constructor(message: string) {
    super(message);
    this.name = 'JsonParseError';
  }
}

const utf8Encoder = new TextEncoder();

/**
 * RFC 8259 strict JSON parser that rejects:
 * - payloads larger than maxBytes (UTF-8 encoded)
 * - duplicate object keys (including unicode-escaped duplicates)
 * - __proto__ object keys
 * - nesting deeper than maxDepth
 * - comments, trailing commas, leading zeros, unescaped control chars, trailing garbage
 */
export function parseJsonStrict(
  raw: string,
  maxBytes: number = DEFAULT_MAX_JSON_BYTES,
  maxDepth: number = DEFAULT_MAX_JSON_DEPTH,
): unknown {
  if (typeof raw !== 'string') {
    throw new JsonParseError('Paste a valid JSON value.');
  }
  const byteLength = utf8Encoder.encode(raw).length;
  if (byteLength > maxBytes) {
    throw new JsonParseError(`Plan too large (${byteLength} bytes; limit is ${maxBytes} bytes).`);
  }

  let pos = 0;
  const len = raw.length;

  const isWs = (code: number): boolean =>
    code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;

  const skipWs = (): void => {
    while (pos < len && isWs(raw.charCodeAt(pos))) pos++;
  };

  const fail = (message: string): never => {
    throw new JsonParseError(message);
  };

  const readHex4 = (): number => {
    if (pos + 4 > len) fail('Invalid unicode escape in JSON string.');
    let code = 0;
    for (let i = 0; i < 4; i++) {
      const ch = raw.charCodeAt(pos + i);
      let digit = -1;
      if (ch >= 0x30 && ch <= 0x39) digit = ch - 0x30;
      else if (ch >= 0x41 && ch <= 0x46) digit = ch - 0x37;
      else if (ch >= 0x61 && ch <= 0x66) digit = ch - 0x57;
      if (digit < 0) fail('Invalid unicode escape in JSON string.');
      code = (code << 4) | digit;
    }
    pos += 4;
    return code;
  };

  const parseString = (): string => {
    if (raw.charCodeAt(pos) !== 0x22) fail('Expected a JSON string.');
    pos++;
    let result = '';
    while (pos < len) {
      const ch = raw.charCodeAt(pos);
      if (ch === 0x22) {
        pos++;
        return result;
      }
      if (ch < 0x20) {
        fail('Unescaped control character in JSON string.');
      }
      if (ch === 0x5c) {
        pos++;
        if (pos >= len) fail('Unterminated escape sequence in JSON string.');
        const esc = raw.charCodeAt(pos);
        pos++;
        if (esc === 0x22) result += '"';
        else if (esc === 0x5c) result += '\\';
        else if (esc === 0x2f) result += '/';
        else if (esc === 0x62) result += '\b';
        else if (esc === 0x66) result += '\f';
        else if (esc === 0x6e) result += '\n';
        else if (esc === 0x72) result += '\r';
        else if (esc === 0x74) result += '\t';
        else if (esc === 0x75) {
          const code = readHex4();
          if (code >= 0xd800 && code <= 0xdbff) {
            if (raw.charCodeAt(pos) === 0x5c && raw.charCodeAt(pos + 1) === 0x75) {
              pos += 2;
              const low = readHex4();
              if (low >= 0xdc00 && low <= 0xdfff) {
                result += String.fromCharCode(code, low);
              } else {
                fail('Invalid low surrogate escape in JSON string.');
              }
            } else {
              fail('Unpaired high surrogate escape in JSON string.');
            }
          } else if (code >= 0xdc00 && code <= 0xdfff) {
            fail('Unpaired low surrogate escape in JSON string.');
          } else {
            result += String.fromCharCode(code);
          }
        } else {
          fail('Invalid escape sequence in JSON string.');
        }
      } else {
        result += raw[pos];
        pos++;
      }
    }
    return fail('Unterminated JSON string.');
  };

  const parseNumber = (): number => {
    const start = pos;
    if (raw.charCodeAt(pos) === 0x2d) pos++;
    if (pos >= len) fail('Invalid JSON number.');
    const first = raw.charCodeAt(pos);
    if (first === 0x30) {
      pos++;
    } else if (first >= 0x31 && first <= 0x39) {
      pos++;
      while (pos < len) {
        const c = raw.charCodeAt(pos);
        if (c >= 0x30 && c <= 0x39) pos++;
        else break;
      }
    } else {
      fail('Invalid JSON number.');
    }
    if (pos < len && raw.charCodeAt(pos) === 0x2e) {
      pos++;
      if (pos >= len || raw.charCodeAt(pos) < 0x30 || raw.charCodeAt(pos) > 0x39) {
        fail('Invalid fractional part in JSON number.');
      }
      while (pos < len) {
        const c = raw.charCodeAt(pos);
        if (c >= 0x30 && c <= 0x39) pos++;
        else break;
      }
    }
    if (pos < len && (raw.charCodeAt(pos) === 0x65 || raw.charCodeAt(pos) === 0x45)) {
      pos++;
      if (pos < len && (raw.charCodeAt(pos) === 0x2b || raw.charCodeAt(pos) === 0x2d)) {
        pos++;
      }
      if (pos >= len || raw.charCodeAt(pos) < 0x30 || raw.charCodeAt(pos) > 0x39) {
        fail('Invalid exponent in JSON number.');
      }
      while (pos < len) {
        const c = raw.charCodeAt(pos);
        if (c >= 0x30 && c <= 0x39) pos++;
        else break;
      }
    }
    const text = raw.slice(start, pos);
    const num = Number(text);
    if (!Number.isFinite(num)) fail('JSON number out of finite range.');
    return num;
  };

  const parseValue = (depth: number): unknown => {
    if (depth > maxDepth) {
      fail(`JSON nesting exceeds maximum depth of ${maxDepth}.`);
    }
    skipWs();
    if (pos >= len) fail('Paste a valid JSON plan without any other text.');
    const ch = raw.charCodeAt(pos);
    if (ch === 0x7b) {
      pos++;
      const obj: Record<string, unknown> = {};
      const seenKeys = new Set<string>();
      skipWs();
      if (pos < len && raw.charCodeAt(pos) === 0x7d) {
        pos++;
        return obj;
      }
      while (pos < len) {
        skipWs();
        if (pos >= len || raw.charCodeAt(pos) !== 0x22) {
          fail('Expected a quoted object key in JSON.');
        }
        const key = parseString();
        if (key === '__proto__') {
          fail('Forbidden key "__proto__" in JSON object.');
        }
        if (seenKeys.has(key)) {
          fail(`Duplicate JSON key "${key}".`);
        }
        seenKeys.add(key);
        skipWs();
        if (pos >= len || raw.charCodeAt(pos) !== 0x3a) {
          fail(`Expected ":" after key "${key}".`);
        }
        pos++;
        const value = parseValue(depth + 1);
        Object.defineProperty(obj, key, {
          value,
          enumerable: true,
          writable: true,
          configurable: true,
        });
        skipWs();
        if (pos >= len) fail('Unterminated JSON object.');
        const sep = raw.charCodeAt(pos);
        if (sep === 0x2c) {
          pos++;
          continue;
        }
        if (sep === 0x7d) {
          pos++;
          return obj;
        }
        fail('Expected "," or "}" in JSON object.');
      }
      return fail('Unterminated JSON object.');
    }
    if (ch === 0x5b) {
      pos++;
      const arr: unknown[] = [];
      skipWs();
      if (pos < len && raw.charCodeAt(pos) === 0x5d) {
        pos++;
        return arr;
      }
      while (pos < len) {
        arr.push(parseValue(depth + 1));
        skipWs();
        if (pos >= len) fail('Unterminated JSON array.');
        const sep = raw.charCodeAt(pos);
        if (sep === 0x2c) {
          pos++;
          continue;
        }
        if (sep === 0x5d) {
          pos++;
          return arr;
        }
        fail('Expected "," or "]" in JSON array.');
      }
      return fail('Unterminated JSON array.');
    }
    if (ch === 0x22) return parseString();
    if (ch === 0x74 && raw.startsWith('true', pos)) {
      pos += 4;
      return true;
    }
    if (ch === 0x66 && raw.startsWith('false', pos)) {
      pos += 5;
      return false;
    }
    if (ch === 0x6e && raw.startsWith('null', pos)) {
      pos += 4;
      return null;
    }
    if (ch === 0x2d || (ch >= 0x30 && ch <= 0x39)) return parseNumber();
    return fail('Paste a valid JSON plan without any other text.');
  };

  const result = parseValue(0);
  skipWs();
  if (pos !== len) {
    fail('Paste a valid JSON plan without any other text.');
  }
  return result;
}

/**
 * Computes percentage saved against a fixed starting baseline: 100 * (1 - cost / baseline).
 */
export function computeProgressPct(cost: number, baselineCost: number): number {
  if (!Number.isFinite(cost) || !Number.isFinite(baselineCost) || baselineCost <= 0) {
    return 0;
  }
  return 100 * (1 - cost / baselineCost);
}

/**
 * Parses an 8-number N03 permutation accepting spaces or commas and optional square brackets.
 * Rejects malformed syntax, out-of-range numbers, duplicates, and missing rows with one concrete error.
 */
export function parseN03Order(raw: string): number[] {
  if (typeof raw !== 'string') {
    throw new ValidationError('Enter eight numbers from 0 to 7, separated by spaces or commas.');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ValidationError('Enter eight numbers from 0 to 7, separated by spaces or commas.');
  }
  if (trimmed.length > 180) {
    throw new ValidationError('Input too long. Enter only eight numbers from 0 to 7.');
  }

  let inner = trimmed;
  const startsBracket = inner.startsWith('[');
  const endsBracket = inner.endsWith(']');
  if (startsBracket !== endsBracket) {
    throw new ValidationError('Match both square brackets, or remove them completely.');
  }
  if (startsBracket && endsBracket) {
    inner = inner.slice(1, -1).trim();
  }
  if (!inner) {
    throw new ValidationError('Enter eight numbers from 0 to 7, separated by spaces or commas.');
  }
  if (/^,|,$|,\s*,/.test(inner)) {
    throw new ValidationError('Remove empty comma slots and separate the eight numbers cleanly.');
  }

  const tokens = inner.split(/[\s,]+/);
  for (const token of tokens) {
    if (!/^-?\d+$/.test(token)) {
      throw new ValidationError('Enter only whole numbers from 0 to 7, separated by spaces or commas.');
    }
  }
  const nums = tokens.map((t) => Number(t));
  if (nums.length !== 8) {
    throw new ValidationError(
      `Expected 8 numbers from 0 to 7, received ${nums.length}.`,
    );
  }
  for (const n of nums) {
    if (!Number.isInteger(n) || n < 0 || n > 7) {
      throw new ValidationError(`Row ${n} is out of range. Use integers from 0 to 7.`);
    }
  }

  const counts = new Array<number>(8).fill(0);
  for (const n of nums) {
    counts[n] = (counts[n] ?? 0) + 1;
  }
  const repeated: number[] = [];
  const missing: number[] = [];
  for (let i = 0; i < 8; i++) {
    const c = counts[i] ?? 0;
    if (c > 1) repeated.push(i);
    if (c === 0) missing.push(i);
  }
  if (repeated.length > 0 || missing.length > 0) {
    throw new ValidationError(
      `Repeated row ${repeated.join(', ')}, missing row ${missing.join(', ')}. Use each of 0–7 once.`,
    );
  }
  return nums;
}

export interface N03AccessTrace {
  block: number;
  hit: boolean;
  evicted: number | null;
  cacheAfter: number[];
}

export interface N03RowTrace {
  step: number;
  row: number;
  blocks: number[];
  misses: number;
  cumulative: number;
  accesses: N03AccessTrace[];
}

export interface DemoSpmvScore {
  cost: number;
  baselineCost: number;
  savings: number;
  savingsPct: number;
  order: number[];
  rowMisses: number[];
  trace: N03RowTrace[];
}

/**
 * Exact N03 (demo-spmv) scorer.
 * Starts with an empty 3-block fully associative LRU cache and preserves block order within each row.
 */
export function scoreDemoSpmv(
  plan: unknown,
  blockColumnsByRow: readonly (readonly number[])[] = N03_BLOCK_COLUMNS_BY_ROW,
): DemoSpmvScore {
  if (!Array.isArray(plan)) {
    throw new ValidationError('Use a JSON array of eight row numbers from 0 to 7.');
  }
  if (plan.length !== 8) {
    throw new ValidationError(`Expected 8 row numbers from 0 to 7, received ${plan.length}.`);
  }
  const order: number[] = [];
  const seen = new Array<number>(8).fill(0);
  for (const item of plan) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item > 7) {
      throw new ValidationError('Use each row integer from 0 to 7 exactly once.');
    }
    seen[item] = (seen[item] ?? 0) + 1;
    order.push(item);
  }
  const repeated: number[] = [];
  const missing: number[] = [];
  for (let i = 0; i < 8; i++) {
    const c = seen[i] ?? 0;
    if (c > 1) repeated.push(i);
    if (c === 0) missing.push(i);
  }
  if (repeated.length > 0 || missing.length > 0) {
    throw new ValidationError(
      `Repeated row ${repeated.join(', ')}, missing row ${missing.join(', ')}. Use each of 0–7 once.`,
    );
  }

  const cache: number[] = [];
  const rowMisses: number[] = [];
  const trace: N03RowTrace[] = [];
  let totalMisses = 0;

  for (let step = 0; step < order.length; step++) {
    const row = order[step];
    if (row === undefined) throw new ValidationError('Missing row index.');
    const blocks = blockColumnsByRow[row];
    if (!blocks) throw new ValidationError(`Missing block definition for row ${row}.`);

    let misses = 0;
    const accesses: N03AccessTrace[] = [];
    for (const block of blocks) {
      const hitIdx = cache.indexOf(block);
      let evicted: number | null = null;
      const hit = hitIdx >= 0;
      if (hit) {
        cache.splice(hitIdx, 1);
      } else {
        misses++;
        totalMisses++;
      }
      cache.unshift(block);
      if (cache.length > N03_CACHE_CAPACITY) {
        evicted = cache.pop() ?? null;
      }
      accesses.push({ block, hit, evicted, cacheAfter: cache.slice() });
    }
    rowMisses.push(misses);
    trace.push({
      step: step + 1,
      row,
      blocks: blocks.slice(),
      misses,
      cumulative: totalMisses,
      accesses,
    });
  }

  return {
    cost: totalMisses,
    baselineCost: N03_BASELINE_COST,
    savings: N03_BASELINE_COST - totalMisses,
    savingsPct: computeProgressPct(totalMisses, N03_BASELINE_COST),
    order,
    rowMisses,
    trace,
  };
}

export interface CausalBandTrace {
  index: number;
  start: number;
  end: number;
  height: number;
  slots: number;
}

export interface DemoCausalScore {
  cost: number;
  baselineCost: number;
  savings: number;
  savingsPct: number;
  bands: CausalBandTrace[];
}

/**
 * Exact A01 tutorial (demo-causal) scorer.
 * Requires up to 12 band heights in {16, 32, 64} summing strictly to 512.
 */
export function scoreDemoCausal(plan: unknown): DemoCausalScore {
  if (!Array.isArray(plan)) {
    throw new ValidationError('Use a JSON array of up to twelve band heights (16, 32 or 64).');
  }
  if (plan.length > A01_MAX_BANDS) {
    throw new ValidationError(
      `Use at most ${A01_MAX_BANDS} bands (received ${plan.length}).`,
    );
  }
  const heights: number[] = [];
  for (let i = 0; i < plan.length; i++) {
    const h = plan[i];
    if (
      typeof h !== 'number' ||
      !Number.isInteger(h) ||
      !A01_ALLOWED_HEIGHTS.includes(h)
    ) {
      throw new ValidationError(
        `Band ${i + 1} must be 16, 32 or 64.`,
      );
    }
    heights.push(h);
  }

  let end = 0;
  let cost = 0;
  const bands: CausalBandTrace[] = [];
  for (let i = 0; i < heights.length; i++) {
    const height = heights[i];
    if (height === undefined) continue;
    const start = end;
    end += height;
    const slots = end * height;
    cost += slots;
    bands.push({ index: i + 1, start, end, height, slots });
  }

  if (end < A01_TOTAL_ROWS) {
    throw new ValidationError(`Missing ${A01_TOTAL_ROWS - end} rows. Heights must sum to 512.`);
  }
  if (end > A01_TOTAL_ROWS) {
    throw new ValidationError(
      `Too many rows (${end - A01_TOTAL_ROWS} extra). Use exactly ${A01_TOTAL_ROWS}.`,
    );
  }

  return {
    cost,
    baselineCost: A01_BASELINE_COST,
    savings: A01_BASELINE_COST - cost,
    savingsPct: computeProgressPct(cost, A01_BASELINE_COST),
    bands,
  };
}

export interface DemoTernaryScore {
  cost: number;
  baselineCost: number;
  savings: number;
  savingsPct: number;
  opsCount: number;
  outRegisters: number[];
}

/**
 * Exact M03 tutorial (demo-ternary) symbolic BigInt scorer.
 * Requires exact object keys {ops, out}, <=96 binary add/sub ops over earlier registers only,
 * and 16 output registers whose symbolic coefficient vectors match W exactly.
 */
export function scoreDemoTernary(
  plan: unknown,
  matrixW: readonly (readonly number[])[] = M03_MATRIX_W,
): DemoTernaryScore {
  if (plan === null || typeof plan !== 'object' || Array.isArray(plan)) {
    throw new ValidationError('Provide a JSON object with exact keys "ops" and "out".');
  }
  const keys = Object.keys(plan).sort();
  if (keys.length !== 2 || keys[0] !== 'ops' || keys[1] !== 'out') {
    throw new ValidationError(
      `Use exact keys "ops" and "out" (received: ${keys.length ? keys.join(', ') : 'none'}).`,
    );
  }
  const rec = plan as Record<string, unknown>;
  const ops = rec['ops'];
  const out = rec['out'];

  if (!Array.isArray(ops) || !Array.isArray(out)) {
    throw new ValidationError('Both "ops" and "out" must be JSON arrays.');
  }
  if (ops.length > M03_MAX_OPS) {
    throw new ValidationError(`Use at most ${M03_MAX_OPS} operations (received ${ops.length}).`);
  }
  if (out.length !== M03_OUTPUTS) {
    throw new ValidationError(`Return exactly ${M03_OUTPUTS} output indices (received ${out.length}).`);
  }
  if (matrixW.length !== M03_OUTPUTS) {
    throw new ValidationError(`Reference matrix must have ${M03_OUTPUTS} rows.`);
  }

  const regs: bigint[][] = [];
  for (let r = 0; r < M03_INPUTS; r++) {
    const vec = new Array<bigint>(M03_INPUTS).fill(0n);
    vec[r] = 1n;
    regs.push(vec);
  }

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (!Array.isArray(op) || op.length !== 3) {
      throw new ValidationError(
        `Operation ${i + 1} must be ["add"|"sub", left, right].`,
      );
    }
    const kind = op[0];
    const left = op[1];
    const right = op[2];
    if (kind !== 'add' && kind !== 'sub') {
      throw new ValidationError(`Operation ${i + 1} must use "add" or "sub".`);
    }
    if (
      typeof left !== 'number' ||
      !Number.isInteger(left) ||
      left < 0 ||
      left >= regs.length ||
      typeof right !== 'number' ||
      !Number.isInteger(right) ||
      right < 0 ||
      right >= regs.length
    ) {
      throw new ValidationError(
        `Operation ${i + 1} may only read earlier registers (0..${regs.length - 1}).`,
      );
    }
    const leftVec = regs[left];
    const rightVec = regs[right];
    if (!leftVec || !rightVec) {
      throw new ValidationError(`Operation ${i + 1} references a missing register.`);
    }
    const nextVec = new Array<bigint>(M03_INPUTS);
    for (let k = 0; k < M03_INPUTS; k++) {
      const a = leftVec[k] ?? 0n;
      const b = rightVec[k] ?? 0n;
      nextVec[k] = kind === 'add' ? a + b : a - b;
    }
    regs.push(nextVec);
  }

  const outRegisters: number[] = [];
  for (let j = 0; j < M03_OUTPUTS; j++) {
    const regIdx = out[j];
    if (
      typeof regIdx !== 'number' ||
      !Number.isInteger(regIdx) ||
      regIdx < 0 ||
      regIdx >= regs.length
    ) {
      throw new ValidationError(
        `Output ${j} index must be an integer in 0..${regs.length - 1}.`,
      );
    }
    const actual = regs[regIdx];
    const targetRow = matrixW[j];
    if (!actual || !targetRow || targetRow.length !== M03_INPUTS) {
      throw new ValidationError(`Output ${j} could not be compared with matrix row ${j}.`);
    }
    for (let k = 0; k < M03_INPUTS; k++) {
      const expectedCoeff = targetRow[k];
      if (expectedCoeff === undefined || actual[k] !== BigInt(expectedCoeff)) {
        throw new ValidationError(
          `Output ${j} (register ${regIdx}) does not match matrix row ${j} at column ${k}.`,
        );
      }
    }
    outRegisters.push(regIdx);
  }

  return {
    cost: ops.length,
    baselineCost: M03_BASELINE_COST,
    savings: M03_BASELINE_COST - ops.length,
    savingsPct: computeProgressPct(ops.length, M03_BASELINE_COST),
    opsCount: ops.length,
    outRegisters,
  };
}

export interface HandoffCheckResult {
  ok: boolean;
  expected: number[];
  total: number;
  error?: string;
  badStep?: number;
  badRow?: number;
}

/**
 * Verifies the 8 incremental per-row miss counts for an N03 practice handoff check.
 */
export function verifyN03MissCounts(
  raw: string,
  order: readonly number[] = N03_EXAMPLE_ORDER,
  blockColumnsByRow: readonly (readonly number[])[] = N03_BLOCK_COLUMNS_BY_ROW,
): HandoffCheckResult {
  const replay = scoreDemoSpmv(Array.from(order), blockColumnsByRow);
  const expected = replay.rowMisses;

  let parsed: unknown;
  try {
    parsed = parseJsonStrict(raw, 256, 4);
  } catch (err) {
    return {
      ok: false,
      expected,
      total: replay.cost,
      error: err instanceof Error ? err.message : 'Enter a JSON array of eight integers.',
    };
  }

  if (!Array.isArray(parsed) || parsed.length !== 8) {
    return {
      ok: false,
      expected,
      total: replay.cost,
      error: 'Enter a JSON array of eight integers, one per processed row.',
    };
  }
  for (let i = 0; i < 8; i++) {
    const val = parsed[i];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 3) {
      return {
        ok: false,
        expected,
        total: replay.cost,
        error: `Step ${i + 1} must be an integer between 0 and 3.`,
        badStep: i + 1,
        badRow: order[i],
      };
    }
    if (val !== expected[i]) {
      return {
        ok: false,
        expected,
        total: replay.cost,
        error: `Check step ${i + 1}, row ${order[i]}. Refresh recency after every hit.`,
        badStep: i + 1,
        badRow: order[i],
      };
    }
  }

  return { ok: true, expected, total: replay.cost };
}
