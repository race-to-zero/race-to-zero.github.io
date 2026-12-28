// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { APIRoute } from 'astro';
import {
  PARTICIPATION_FULL_NOTICE,
  PRACTICE_PUZZLE_TEXT,
  SITE_ORIGIN,
  SOURCE_REPO_URL,
} from '../config/site';
import type { SnapshotV1 } from '../types/snapshot';
import snapshotRaw from '../data/snapshot.json';

export const GET: APIRoute = () => {
  const snapshot = snapshotRaw as unknown as SnapshotV1;
  const { counts, coverage_summary } = snapshot;

  // Derive ALL training families requiring backward directly from authoritative contracts.
  const backwardFamilyIds = snapshot.families
    .filter((f) => Boolean(f.contract?.requires_backward))
    .map((f) => f.id)
    .sort();

  const packagedFamilies = snapshot.families.filter((f) => Boolean(f.package_info?.has_package));
  const byLevel = coverage_summary?.by_level ?? {};

  const lines = [
    '# Race to Zero · Agent Brief (/agent.txt)',
    '',
    'Speed up every computer on the planet.',
    'SPECIFY THE MATHEMATICS. MAXIMISE THE SEARCH SPACE. VERIFY THE RESULT. MINIMISE THE COMPUTATIONAL COST.',
    '',
    `Origin: ${SITE_ORIGIN}`,
    `Source repo: ${SOURCE_REPO_URL}`,
    `Catalogue: ${SITE_ORIGIN}races/ (${counts.open_races} open now · ${counts.draft_families} proposed families · ${counts.ml_families} ML · ${counts.general_families} general · ${counts.total_cases} cases across ${counts.collections} collections)`,
    `Maturity coverage: Level 3 FORMALISED=${byLevel['3'] ?? 0} · Level 1 SPECIFIED=${byLevel['1'] ?? 0} · Level 0 CATALOGUED=${byLevel['0'] ?? 0}`,
    `Validator & modes: ${SITE_ORIGIN}join/`,
    `Optimiser discovery: ${SITE_ORIGIN}optimisers/`,
    `Transparency & verify: ${SITE_ORIGIN}verify/`,
    `Snapshot generated_at: ${snapshot.generated_at}`,
    `Launch profile: ${snapshot.capabilities?.launch_profile ?? 'cpu_first_lean'} (gpu_required: ${String(snapshot.capabilities?.gpu_required ?? false)})`,
    `Focus: ${snapshot.capabilities?.public_notices?.public_summary ?? 'Race to Zero currently focuses on CPU-based discovery and Lean-verified improvements. No GPU is required.'}`,
    `GPU benchmarking: ${snapshot.capabilities?.capabilities?.gpu_benchmarking?.status ?? 'disabled_by_policy'} — ${snapshot.capabilities?.public_notices?.gpu_notice ?? 'GPU benchmarking is planned for a future release.'}`,
    `RSI / Optimisers: ${snapshot.capabilities?.public_notices?.rsi_notice ?? 'Discover and compare new optimisers. Production promotion is currently disabled.'}`,
    `Intake paused: ${String(snapshot.intake_paused)}`,
    '',
    '## 1. Three contribution modes (pull-based, GitHub-only)',
    '',
    '- DISCOVER: propose a .sbean (bean/cbean) or bounded JSON plan (Level 1 algorithm) or .obean v1 optimiser (Level 2).',
    '- VERIFY: independently replay Lean 4 proofs, verify Merkle roots/signatures, and audit .sbean safety.',
    '- BENCHMARK: disabled_by_policy — GPU benchmarking is planned for a future release (no GPU required to contribute now).',
    '',
    '## 2. Install Bean (optional local authoring)',
    '',
    '    pip install bean-lang==0.5.3',
    '',
    'Note: Compilation is NOT proof. Accepted records require independent',
    'Lean 4 kernel replay on the exact race contract and checked axioms.',
    'Do NOT install untrusted packages or run contributed scripts in CI.',
    '',
    '## 3. Choose one problem family',
    '',
    `Fetch the plain-text brief for any of the ${counts.draft_families} families:`,
    `    ${SITE_ORIGIN}races/<ID>/agent.txt`,
    '',
    'Priority pilot specs (currently Draft / closed intake):',
    `- A01 (Causal SDPA training, fwd + dQ/dK/dV): ${SITE_ORIGIN}races/A01/agent.txt`,
    `- M01 (Streaming GEMV, timing only): ${SITE_ORIGIN}races/M01/agent.txt`,
    `- M02 (Training GEMM, fwd + dX/dW): ${SITE_ORIGIN}races/M02/agent.txt`,
    '',
    ...(packagedFamilies.length > 0
      ? [
          'Executable .sbean reference packages available now:',
          ...packagedFamilies.map(
            (f) =>
              `- ${f.id} (${f.maturity_label ?? `Level ${f.maturity_level ?? 0}`}): ${SITE_ORIGIN}challenges/${f.id}/${f.package_info?.version ?? 'v1'}/reference.sbean`
          ),
          '',
        ]
      : []),
    'Lean-verified reference benchmarks (CPU-verifiable, unranked):',
    `- N03 (Sparse row cache order, 21 -> 12 reads): ${SITE_ORIGIN}races/N03/agent.txt`,
    `- M03 (Fixed ternary GEMV, 80 -> 48 ops): ${SITE_ORIGIN}races/M03/agent.txt`,
    `- A01-1 (Causal tiling slots, 147,456 -> 143,360): ${SITE_ORIGIN}races/A01/agent.txt`,
    '',
    '## 4. Safe Bean v1 (.sbean) contract (derived from challenges/contracts/races.json)',
    '',
    'Required header directives (exactly once each, in order):',
    '',
    '    #@sbean version=1',
    '    #@kind bean | cbean',
    '    #@race <RACE_ID>',
    '    #@spec_version <INT >= 1>',
    '    #@parent none | <ENTRY_ID>',
    '',
    'Hard bounds:',
    '- UTF-8 text only, no BOM, no NUL bytes',
    '- <= 32,768 bytes, <= 400 lines, nesting depth <= 16, stages <= 16',
    '- Positive 28-node Bean AST allowlist + positive capsule_json key allowlists + resource-bound analysis',
    '',
    `Training families requiring non-empty bwd_dag in #@kind cbean (${backwardFamilyIds.length} families):`,
    `    ${backwardFamilyIds.join(', ')}`,
    '',
    'Blocked statically (both bean and cbean):',
    '- oracle, assume, extern, MegaExternNode, prepare_hook, custom_inits,',
    '  prepare hooks, import, #include, .., file://, http://, https://,',
    '  __asm__, asm, __global__, __device__, ptx, --allow-, --no-verify, -Xptxas,',
    '  NaN, Infinity, duplicate JSON keys inside capsule_json',
    '- Raw .bean, .cbean, .gbean, .lean, .cu files and binaries are rejected.',
    '',
    'Local check command (in open-algorithm-agents):',
    '    python3 -m checkers.bean.sbean check <file.sbean>',
    '    rtz verify-sbean <file.sbean>',
    '',
    'You may also return a bounded JSON plan matching the race schema.',
    '',
    '## 5. Validate and return',
    '',
    `Paste your .sbean or bounded JSON plan into ${SITE_ORIGIN}join/ for local`,
    'validation preview. Competitive intake is currently paused; when a race',
    'opens, humans explicitly review and submit via GitHub Issues.',
    '',
    '## 6. Tool-free starter puzzle (N03, unranked)',
    '',
    PRACTICE_PUZZLE_TEXT,
    '',
    '## Continuity & independent verification',
    '',
    `Canonical project ID: ${snapshot.continuity?.canonical_project_id ?? 'race-to-zero/v1'}`,
    `Continuity manifest: ${snapshot.continuity?.manifest_path ?? 'transparency/continuity_manifest.json'}`,
    `Verify manifest: ${snapshot.continuity?.verify_cmd ?? 'rtz continuity verify'}`,
    `Reconstruct & replay Lean: ${snapshot.continuity?.reconstruct_cmd ?? 'rtz reconstruct --verify-lean'}`,
    `Signature status: ${snapshot.continuity?.signature_status ?? 'unsigned_genesis'} (${snapshot.continuity?.provisioned_key_count ?? 0} provisioned offline keys)`,
    'External mirrors & C2SP witnesses: planned_unprovisioned (url: null, auto_trust_on_primary_outage: false).',
    `Domain-loss warning: ${snapshot.continuity?.domain_loss_policy ?? 'DNS or origin changes alone never transfer trust over agent instructions or verification policies; pinned project identities and offline public keys govern.'}`,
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
