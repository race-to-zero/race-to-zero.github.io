// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { N03_BLOCK_COLUMNS_BY_ROW, scoreDemoSpmv } from './scoring';

export interface N03Milestone {
  trial: number;
  cost: number;
  saved: number;
  order: number[];
}

export interface N03SearchSummary {
  totalOrders: number;
  baselineCost: number;
  bestCost: number;
  remainingAfterBest: number;
  milestones: N03Milestone[];
  tiedOptimaCount: number;
  tiedOptimaOrders: number[][];
}

function scoreOrderFast(
  perm: readonly number[],
  rows: readonly (readonly number[])[],
): number {
  let c0 = -1;
  let c1 = -1;
  let c2 = -1;
  let misses = 0;
  for (let i = 0; i < 8; i++) {
    const rowIdx = perm[i];
    if (rowIdx === undefined) continue;
    const row = rows[rowIdx];
    if (!row) continue;
    for (let j = 0; j < row.length; j++) {
      const b = row[j];
      if (b === undefined) continue;
      if (b === c0) {
        continue;
      }
      if (b === c1) {
        c1 = c0;
        c0 = b;
      } else if (b === c2) {
        c2 = c1;
        c1 = c0;
        c0 = b;
      } else {
        misses++;
        c2 = c1;
        c1 = c0;
        c0 = b;
      }
    }
  }
  return misses;
}

function nextPermutation(arr: number[]): boolean {
  let i = arr.length - 2;
  while (i >= 0 && (arr[i] ?? 0) >= (arr[i + 1] ?? 0)) {
    i--;
  }
  if (i < 0) return false;
  let j = arr.length - 1;
  while ((arr[j] ?? 0) <= (arr[i] ?? 0)) {
    j--;
  }
  const tmp = arr[i]!;
  arr[i] = arr[j]!;
  arr[j] = tmp;
  let left = i + 1;
  let right = arr.length - 1;
  while (left < right) {
    const t = arr[left]!;
    arr[left] = arr[right]!;
    arr[right] = t;
    left++;
    right--;
  }
  return true;
}

/**
 * Exhaustively enumerates all 40,320 permutations of rows 0..7 in strict lexicographic order.
 * Computes exact best-so-far milestones and all tied optimal permutations.
 */
export function solveN03Exhaustive(
  blockColumnsByRow: readonly (readonly number[])[] = N03_BLOCK_COLUMNS_BY_ROW,
): N03SearchSummary {
  const perm = [0, 1, 2, 3, 4, 5, 6, 7];
  const baselineCost = scoreOrderFast(perm, blockColumnsByRow);
  let bestCost = baselineCost + 1;
  let totalOrders = 0;
  const milestones: N03Milestone[] = [];
  let tiedOptimaOrders: number[][] = [];

  do {
    totalOrders++;
    const cost = scoreOrderFast(perm, blockColumnsByRow);
    if (cost < bestCost) {
      bestCost = cost;
      milestones.push({
        trial: totalOrders,
        cost,
        saved: baselineCost - cost,
        order: perm.slice(),
      });
      tiedOptimaOrders = [perm.slice()];
    } else if (cost === bestCost) {
      tiedOptimaOrders.push(perm.slice());
    }
  } while (nextPermutation(perm));

  const lastMilestone = milestones[milestones.length - 1];
  const remainingAfterBest = lastMilestone ? totalOrders - lastMilestone.trial : 0;

  return {
    totalOrders,
    baselineCost,
    bestCost,
    remainingAfterBest,
    milestones,
    tiedOptimaCount: tiedOptimaOrders.length,
    tiedOptimaOrders,
  };
}

let cachedSummary: N03SearchSummary | null = null;

/**
 * Returns the cached exhaustive summary for the canonical N03 puzzle.
 * Always computes it dynamically on first access instead of hardcoding results.
 */
export function getN03SearchSummary(): N03SearchSummary {
  if (!cachedSummary) {
    cachedSummary = solveN03Exhaustive(N03_BLOCK_COLUMNS_BY_ROW);
  }
  return cachedSummary;
}

export interface N03Hint {
  message: string;
  swapA: number | null;
  swapB: number | null;
  resultingCost: number;
}

/**
 * Computes the best single pairwise swap hint from the player's current row order.
 */
export function getN03PairwiseHint(
  layout: readonly number[],
  blockColumnsByRow: readonly (readonly number[])[] = N03_BLOCK_COLUMNS_BY_ROW,
): N03Hint {
  const currentCost = scoreDemoSpmv(Array.from(layout), blockColumnsByRow).cost;
  if (currentCost === 12) {
    return {
      message: 'You already reached 12 reads. Try finding another tied order.',
      swapA: null,
      swapB: null,
      resultingCost: 12,
    };
  }

  let bestCost = currentCost;
  let bestA: number | null = null;
  let bestB: number | null = null;
  for (let l = 0; l < 7; l++) {
    for (let r = l + 1; r < 8; r++) {
      const candidate = layout.slice();
      const leftVal = candidate[l]!;
      const rightVal = candidate[r]!;
      candidate[l] = rightVal;
      candidate[r] = leftVal;
      const cost = scoreOrderFast(candidate, blockColumnsByRow);
      if (cost < bestCost) {
        bestCost = cost;
        bestA = l;
        bestB = r;
      }
    }
  }

  if (bestA !== null && bestB !== null) {
    return {
      message: `Swap rows ${layout[bestA]} and ${layout[bestB]} to reach ${bestCost} reads.`,
      swapA: bestA,
      swapB: bestB,
      resultingCost: bestCost,
    };
  }

  return {
    message: 'No single swap lowers the count from here. Try moving row 2 next to row 0, then row 6.',
    swapA: null,
    swapB: null,
    resultingCost: currentCost,
  };
}
