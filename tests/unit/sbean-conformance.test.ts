// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import contractsRaw from '../../src/data/contracts/races.json';
import manifestRaw from '../fixtures/sbean-corpus/manifest.json';
import {
  getTrainingRacesRequiringBackward,
  raceRequiresBackward,
  validateSbean,
  type ResourceLimitsOverride,
} from '../../src/lib/sbean';

interface CorpusFixture {
  file: string;
  race: string;
  kind: 'alg' | 'bound' | 'bean' | 'cbean';
  sbean_version?: 1 | 2;
  expected_static_sbean?: 'pass' | 'fail';
  expected_alg_parse?: 'pass' | 'fail';
  expected_lowering?: 'pass' | 'fail';
  expected_rejection_category?: string | null;
  expected_resource_check?: 'pass' | 'fail' | 'not_run';
  expected_error_substring: string | null;
  limits_override?: ResourceLimitsOverride;
}

const contracts = contractsRaw as unknown as {
  training_backward_count: number;
  races: Record<string, { requires_backward?: boolean }>;
};
const manifest = manifestRaw as unknown as { fixtures: CorpusFixture[] };

const rawFixtureModules = import.meta.glob<string>(
  '../fixtures/sbean-corpus/*.sbean',
  { query: '?raw', import: 'default', eager: true },
);

function getFixtureSource(filename: string): string {
  for (const [modPath, text] of Object.entries(rawFixtureModules)) {
    if (modPath.endsWith(`/${filename}`)) return text;
  }
  throw new Error(`Missing synced corpus fixture: ${filename}`);
}

describe('.sbean v1 conformance corpus (dynamic contract + resource bounds)', () => {
  it('derives training backward races dynamically from synced contracts/races.json', () => {
    const expectedIds = Object.entries(contracts.races)
      .filter(([, entry]) => entry.requires_backward === true)
      .map(([id]) => id)
      .sort();
    const reqBwd = getTrainingRacesRequiringBackward();
    expect(expectedIds).toHaveLength(contracts.training_backward_count);
    expect(reqBwd).toEqual(expectedIds);
    expect(raceRequiresBackward('A01')).toBe(true);
    expect(raceRequiresBackward('M02')).toBe(true);
    expect(raceRequiresBackward('D05')).toBe(true);
    expect(raceRequiresBackward('K07')).toBe(false);
    expect(raceRequiresBackward('F01')).toBe(true);
    expect(raceRequiresBackward('C08')).toBe(true);
    expect(raceRequiresBackward('M03')).toBe(false);
    expect(raceRequiresBackward('M01')).toBe(false);
  });

  it('matches expected static/alg parse and resource checks across all 51 corpus fixtures (13 v1 + 38 v2)', () => {
    expect(manifest.fixtures).toHaveLength(51);

    for (const fx of manifest.fixtures) {
      const source = getFixtureSource(fx.file);
      const res = validateSbean(source, { limitsOverride: fx.limits_override });
      const isV2 = fx.sbean_version === 2;
      const expectedStatic = fx.expected_static_sbean ?? fx.expected_alg_parse;

      if (expectedStatic === 'pass') {
        if (isV2 && fx.expected_lowering === 'fail') {
          // TS static preview may reject semantic/lowering violations eagerly (fail-closed)
          // or pass static syntax before offline Python/Lean lowering rejects them.
          continue;
        }
        expect(
          res.ok,
          `${fx.file}: expected pass, got errors: ${res.errors.join(' | ')}`,
        ).toBe(true);
      } else {
        expect(res.ok, `${fx.file}: expected fail, got pass`).toBe(false);
        if (!isV2 && fx.expected_error_substring) {
          const joined = res.errors.join(' | ').toLowerCase();
          expect(
            joined.includes(fx.expected_error_substring.toLowerCase()),
            `${fx.file}: expected error containing "${fx.expected_error_substring}", got: ${joined}`,
          ).toBe(true);
        }
        if (isV2 && fx.expected_rejection_category) {
          expect(
            res.rejectionCategory,
            `${fx.file}: expected rejectionCategory ${fx.expected_rejection_category}, got ${res.rejectionCategory}`,
          ).toBe(fx.expected_rejection_category);
        }
      }

      if (fx.expected_resource_check === 'pass') {
        expect(
          res.resources.ok,
          `${fx.file}: expected resource pass, got: ${res.resources.violations.join(' | ')}`,
        ).toBe(true);
      } else if (fx.expected_resource_check === 'fail') {
        expect(res.resources.ok, `${fx.file}: expected resource fail`).toBe(false);
      }
    }
  });
});
