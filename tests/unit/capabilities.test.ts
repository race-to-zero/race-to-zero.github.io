// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { readFileSync } from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import snapshotRaw from '../../src/data/snapshot.json';
import type { SnapshotV1 } from '../../src/types/snapshot';

const snapshot = snapshotRaw as unknown as SnapshotV1;

describe('CPU-first capabilities contract & honest public copy', () => {
  it('enforces disabled_by_policy for GPU benchmarking and autonomous optimiser promotion', () => {
    expect(snapshot.capabilities).toBeDefined();
    expect(snapshot.capabilities?.schema_version).toBe('rtz-capabilities-v1');
    expect(snapshot.capabilities?.launch_profile).toBe('cpu_first_lean');
    expect(snapshot.capabilities?.gpu_required).toBe(false);
    expect(snapshot.capabilities?.autonomous_production_promotion_allowed).toBe(false);
    expect(snapshot.capabilities?.capabilities.gpu_benchmarking?.status).toBe('disabled_by_policy');
    expect(snapshot.capabilities?.capabilities.gpu_benchmarking?.enabled_in_production).toBe(false);
    expect(snapshot.capabilities?.capabilities.autonomous_optimiser_promotion?.status).toBe('disabled_by_policy');
    expect(snapshot.capabilities?.capabilities.autonomous_optimiser_promotion?.enabled_in_production).toBe(false);
    expect(snapshot.capabilities?.public_notices.gpu_notice).toBe('GPU benchmarking is planned for a future release.');
    expect(snapshot.capabilities?.public_notices.rsi_notice).toBe(
      'Discover and compare new optimisers. Production promotion is currently disabled.',
    );
  });

  it('never uses "% faster" claims on work-reduction benchmarks in homepage or results components', () => {
    for (const rel of [
      'src/components/HomePrompt.astro',
      'src/components/HomeShowcase.astro',
      'src/components/ResultsCharts.astro',
    ]) {
      // @ts-expect-error -- process global type absent without @types/node
      const text = readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(text, `${rel} must not contain "% faster"`).not.toMatch(/%\s*faster/i);
    }
  });
});
