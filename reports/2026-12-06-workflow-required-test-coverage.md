```metrics
tracking_issue: 227
started_at: 2026-12-06T12:25:49Z
completed_at: 2026-12-06T17:00:11Z
total_hours: 4.57
coverage_percent: 97.07
branch_coverage_percent: 96.07
coverage_method: v3
storybook_story_count: 48
storybook_interaction_test_count: 35
storybook_a11y_pass_rate: 48/48 stories
requirements_total: 26
requirements_verified: 26
critical_requirements_without_effective_assertions: 0
mutation_score: 90% on registerServiceWorker.ts (changed code); 100% on useBoardOrdering.ts (calibration); 0 survivors on changed lines in useTasks.ts and useCelebration.ts
perf_score: 100.0
bundle_kb: 44.9
unresolved_significant_risks: 7
manual_test: skipped
outcome: deployed
smoke: passed
bugs_by_stage:
  requirement: 0
  design: 4
  unit-test: 0
  bdd-test: 0
  e2e-test: 0
  storybook-test: 0
  qa: 2
  deploy-path: 0
  manual-test: 0
  ci: 4
  cd: 0
  smoke: 0
bugs_by_category:
  security: 0
  accessibility: 0
  performance: 1
```

# Post-change report: workflow-required-test-coverage

Tracking issue #227, PR #235 (merged as a4fa544), branch `feature/workflow-required-test-coverage`. CD run 47674829339: deployed, smoke passed. Change: implement the test and CI tooling the Waypoint workflow requires and the repo lacked (post-deploy smoke test, five-project browser/viewport matrix, performance budgets, mutation testing, property-based tests, and guards for all of them). No `src/` behaviour change, except two small defect fixes the new tooling exposed (#236, #238, #239).

Data-quality note: `requirements_total` is 26 because requirements are numbered REQ-001 to REQ-027 with no REQ-005. `requirements_verified` counts all 26 as QA-approved; four (REQ-012, REQ-018, REQ-026, REQ-027) are verified by review only. `mutation_score` has no single whole-codebase figure (the run mutated changed code only), so the per-file results are listed. `storybook_story_count` and `storybook_interaction_test_count` are counts of exported stories and `play:` functions in `src/components/*.stories.ts`; no story changed in this run.

## Assurance summary

| Area                                               | Result                                                                                                                                                |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                                       | 26 of 26 verified (22 by automated tests plus runs, 4 by review only)                                                                                 |
| Critical requirements without effective assertions | 0                                                                                                                                                     |
| Combined coverage (method v3)                      | 97.07% statements, 96.07% branches, both above the 90% thresholds, all validity checks ok                                                             |
| Mutation (changed code)                            | registerServiceWorker.ts 90% (1 cosmetic survivor); useTasks.ts and useCelebration.ts changed lines 0 survivors; useBoardOrdering.ts calibration 100% |
| Performance                                        | PERF_SCORE 100.0 against a floor of 90 (CI); BUNDLE_KB 44.9 against a ceiling of 80 (CI)                                                              |
| e2e matrix                                         | chromium, webkit, mobile-chrome, mobile-safari locally (724 passed, 12 skipped with reasons, 0 failed); firefox in CI only; CI green on all five      |
| Storybook                                          | 48 of 48 stories pass, a11y scan clean                                                                                                                |
| QA approval                                        | approved at 228d797 (revalidation 2), after revalidation 1 changes at aabda48                                                                         |
| Manual acceptance                                  | skipped by the user ("tooling only", no `src/` UI change)                                                                                             |
| Post-deploy                                        | deployed, smoke passed                                                                                                                                |

The QA-approved commit (228d797) differs from the commit recorded when manual testing was skipped (0fe337a), because CI fixes #236 to #239 landed afterwards (four commits: eec7592, 77a1168, aabda48, 228d797). Those commits were re-reviewed by QA and CI was green on all 11 jobs.

Unresolved significant risks (7):

1. Local e2e load flakiness: axe-scan and confetti timing timeouts under 4-project parallel load, passing in isolation and green in CI. Resolved by running with fewer workers or on a faster machine.
2. One unrecorded unit-test flake (1 run of 2 failures in 1 file, then 10 consecutive full passes). Suspected `perf.integration.test.ts` `spawnSync` hitting Vitest's default 5s timeout. Resolved by raising that test's timeout and confirming.
3. Firefox cannot run on the local Windows machine (policy blocks the binary), so it is verified only by CI. Resolved by a local run on a permitted machine.
4. No visual regression for Storybook stories (#234, user-accepted, REQ-027). Resolved by implementing #234.
5. RISK-08: `--with-deps` apt install adds CI cost and could break on a runner image change. Accepted.
6. `registerServiceWorker` warning text is unasserted (one surviving mutant, cosmetic). Resolved by asserting the message.
7. The new `performance` and `smoke` jobs are not yet required status checks in branch protection. Resolved by the user adding them in GitHub settings.

## Requirements

| REQ     | Requirement                                           | Criticality | Covering tests                                                                        | QA verdict              |
| ------- | ----------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- | ----------------------- |
| REQ-001 | `test:smoke` script                                   | critical    | package-scripts.integration.test.ts; one-off no-match and unreachable `BASE_URL` runs | verified                |
| REQ-002 | `@smoke` specs (load, add, complete)                  | critical    | post-deploy-smoke.spec.ts; e2e-conventions.integration.test.ts                        | verified                |
| REQ-003 | `smoke` job in `cd.yml`                               | critical    | workflows.integration.test.ts                                                         | verified                |
| REQ-004 | Existing CD jobs keep names; `e2e-live` runs all five | standard    | workflows.integration.test.ts                                                         | verified                |
| REQ-006 | Five named Playwright projects                        | critical    | e2e-conventions.integration.test.ts; full matrix run                                  | verified                |
| REQ-007 | `test:e2e` runs the whole matrix; CI installs engines | critical    | workflows and package-scripts integration tests                                       | verified                |
| REQ-008 | Matrix green, no silent skips                         | critical    | e2e-skips.test.ts; e2e-conventions.integration.test.ts; full matrix run               | verified                |
| REQ-009 | a11y scans in every project                           | standard    | e2e-conventions.integration.test.ts; a11y.spec.ts in all projects                     | verified                |
| REQ-010 | Mobile and touch coverage                             | standard    | touch-interactions.spec.ts; e2e-conventions.integration.test.ts                       | verified                |
| REQ-011 | Base-path and live runs work with the matrix          | standard    | e2e-conventions.integration.test.ts; Step 13 base-path run                            | verified                |
| REQ-012 | Single-project reproduction documented                | standard    | documentation                                                                         | verified by review only |
| REQ-013 | `test:perf` contract                                  | critical    | perf.test.ts; perf.integration.test.ts; package-scripts guard                         | verified                |
| REQ-014 | Bundle size measurement                               | critical    | perf.test.ts; perf.integration.test.ts                                                | verified                |
| REQ-015 | Lighthouse score measurement                          | critical    | perf.test.ts; CI performance job; one-off evidence                                    | verified                |
| REQ-016 | `performance` job in `ci.yml`                         | critical    | workflows.integration.test.ts                                                         | verified                |
| REQ-017 | Pure measurement logic unit tested                    | standard    | perf.test.ts                                                                          | verified                |
| REQ-018 | Budget miss is a stop, not a fix                      | standard    | process rule                                                                          | verified by review only |
| REQ-019 | `test:mutation` and its configuration                 | critical    | stryker-config.integration.test.ts; calibration run                                   | verified                |
| REQ-020 | Combined coverage stays valid                         | critical    | e2e-conventions.integration.test.ts; `test:coverage:merge` at Step 12                 | verified                |
| REQ-021 | Mutation is not a CI gate                             | standard    | workflows.integration.test.ts                                                         | verified                |
| REQ-022 | fast-check property tests                             | standard    | tasks and add-task-modal composable.test.ts properties                                | verified                |
| REQ-023 | Package script contract guarded                       | critical    | package-scripts.integration.test.ts                                                   | verified                |
| REQ-024 | CI and CD workflow shapes guarded                     | standard    | workflows.integration.test.ts                                                         | verified                |
| REQ-025 | Tooling files pass hygiene checks                     | standard    | stryker-config.integration.test.ts; lint, format, typecheck                           | verified                |
| REQ-026 | `stack.md`, `CLAUDE.md`, ADR 0010                     | standard    | ADR existence guard; documentation                                                    | verified by review only |
| REQ-027 | Visual regression deliberately out                    | standard    | absence of a feature; follow-up #234                                                  | verified by review only |

Clarifications raised during the run:

- Material: REQ-018 (user decision, 2026-12-06). No authoritative Lighthouse score could be measured locally, because Windows policy blocks Playwright's Chromium and indicative Edge runs ranged 74 to 100. The user chose to let CI's `performance` job give the first real score, and to stop and ask before merge if it was under 90. CI measured 100.0, so no stop was needed.
- Non-material: `scripts/perf.mjs` deletes `GITHUB_PAGES` and `COVERAGE` from its own `process.env` at startup, so the in-process preview always serves from `/`.
- Non-material: the stryker-config guard reads `test.include` from the resolved `vitest.config.ts`.

## Manual testing

Skipped. The user's recorded reason was "tooling only" (no `src/` changes). The evidence relied on: the full local suites (unit, BDD, Storybook, e2e across four projects, and the `GITHUB_PAGES=true` base-path run), QA approval, and CI's performance and Firefox runs. The deployed `@smoke` tests then passed against the live site.

## Solution

Test and CI tooling only; nothing in the shipped bundle changed.

- Smoke: `tests/e2e/post-deploy-smoke.spec.ts` has three `@smoke` tests (app loads with no console or page errors, add task persists across reload, complete task persists across reload). `test:smoke` is `playwright test --grep @smoke --project=chromium --retries=1`. A new browser-level `smoke` job in `cd.yml` runs it against the deployed URL, beside the existing `smoke-check` and `pwa-check`.
- Matrix: `playwright.config.ts` defines chromium, firefox, webkit, mobile-chrome (Pixel 7) and mobile-safari (iPhone 14). `test:e2e` runs all five. CI's `e2e-tests` and CD's `e2e-live` install the engines with `--with-deps`. The coverage leg of `scripts/merge-coverage.mjs` is pinned to `--project=chromium`, so method `v3` is unchanged. Desktop-only blocks skip on mobile projects with stated reasons, and a new `touch-interactions.spec.ts` covers tap parity.
- Performance: `scripts/perf.mjs` with pure helpers in `scripts/lib/perf.mjs`. It rebuilds with the normal build, sums gzipped `.js` and `.css` under `dist/assets/` (with an instrumented-build guard), runs `@lhci/cli` collect three times against a preview server and takes the median. Budgets are read from `.waypoint/config.json` and compared unrounded. A `performance` job in `ci.yml` runs it on every push and PR.
- Mutation: `stryker.config.mjs` (Vitest runner, TypeScript checker) imports `UNIVERSE_EXCLUDES`, so its exclusions cannot drift from the coverage universe. It runs over the unit suite only and is not a CI gate.
- Properties: `fast-check` properties for `useTasks.ts` hydration validation and `useAddTaskModal.ts` estimate clamping.
- Guards: new `tests/unit/tooling/` and `tests/unit/perf/` folders, establishing the `.integration.test.ts` naming. ADR 0010 records the tool choices.

## Test changes

Unit:

- `tests/unit/perf/perf.test.ts` (isolated): pure measurement functions and boundaries.
- `tests/unit/perf/perf.integration.test.ts` (integrated): real script as a subprocess, fixture and real build figures.
- `tests/unit/tooling/package-scripts.integration.test.ts`: script contract and smoke script shape.
- `tests/unit/tooling/workflows.integration.test.ts`: `ci.yml` and `cd.yml` shapes.
- `tests/unit/tooling/e2e-skips.test.ts` (isolated): the unreasoned-skip detector.
- `tests/unit/tooling/e2e-conventions.integration.test.ts`: projects, skip reasons, relative URLs, smoke tags, chromium-only coverage leg.
- `tests/unit/tooling/stryker-config.integration.test.ts`: Stryker config, ignore entries, ADR existence.
- `tests/unit/tasks/composable.test.ts` and `tests/unit/add-task-modal/composable.test.ts`: property cases.
- Added during the run for defects: regression tests for `removeConfettiPiece` (#236), safe-integer ids (#238), and `registerServiceWorker` (#239), plus perf message assertions (#232, #233).

BDD: none (no user-observable behaviour change). Storybook: none (no story changes; `storybook-test-files: none`). Mocks gained `removeConfettiPiece`.

e2e:

- `tests/e2e/post-deploy-smoke.spec.ts`: three `@smoke` tests.
- `tests/e2e/touch-interactions.spec.ts`: mobile projects only.

Automated WCAG scanning: no new scans were needed. `a11y.spec.ts` (axe, scoped to the configured WCAG tags) now runs in all five projects.

## Accessibility

No UI-facing requirements in `requirements.md`; this change has no UI surface. REQ-009 extends the existing automated axe scan to every project in the matrix, and REQ-010 adds touch parity checks for the section toggle and Add Task button. No issue carries the `accessibility` label.

## Bugs raised

Design stage (4), all raised and closed during design review on 2026-12-06:

- #228 perf score rounding loosens the budget gate. Opened 12:35:40Z, closed 12:37:21Z. Design revised to compare the unrounded value.
- #229 perf real-build test depends on stale `dist/`. Opened 12:35:44Z, closed 12:37:26Z. Design revised to build to a temp dir.
- #230 smoke script masking check and one-off evidence location missing. Opened 12:35:51Z, closed 12:37:29Z. Design revised.
- #231 REQ-018 escalation uses an undefined status. Opened 12:35:54Z, closed 12:37:33Z. Design revised.

QA stage (2), raised at Step 12:

- #232 REQ-014 `measureBundle` missing-`dist/assets` guard not effectively asserted. Opened 14:03:14Z, closed 14:05:40Z. Exact-message test added (commit 0fe337a).
- #233 REQ-013 `readBudgets` null/non-object `performance` not asserted. Opened 14:03:16Z, closed 14:05:42Z. Assertions added.

CI stage (4), raised during Step 18 and all closed 16:43Z after CI went green:

- #236 Firefox e2e failures: confetti removal and a related timing case in `task-completion.spec.ts`, Firefox only. Opened 14:35:09Z, closed 16:43:52Z. Fixed in eec7592, with a `removeConfettiPiece` regression test later added.
- #237 (also labelled `performance`) Lighthouse hung because `spawnSync` blocked the event loop serving the in-process preview. Opened 14:41:03Z, closed 16:43:54Z. Fixed in 77a1168.
- #238 hydration property found duplicate ids for an unsafe-integer stored id. Opened 15:42:30Z, closed 16:43:57Z. Real app defect in `useTasks.ts`; fixed in aabda48 with regression tests.
- #239 Firefox console `InvalidStateError` on load, intermittent. Opened 15:42:32Z, closed 16:43:59Z. Fixed in aabda48 and 228d797 (service worker registration helper and tests).

Not a bug: #234 (visual regression for Storybook stories) is an open follow-up and was kept out of the metrics.

## Coverage

Combined statement coverage 97.07% and branch coverage 96.07%, against thresholds of 90% each, all validity checks ok, 27 of 27 files, unclassified 0. Coverage method version: `v3`, read from `.waypoint/stack.md`. The method is unchanged because the e2e leg stays chromium-only. No coverage investigations are open (`coverage-investigations` is empty).

## Test levels

- Mutation: changed code only. `registerServiceWorker.ts` 90% (9 killed, 1 survived: the warning message text, a cosmetic gap). Changed ranges in `useTasks.ts` 5 killed, 0 survivors; `useCelebration.ts` 6 timeouts counted as killed. Calibration on `useBoardOrdering.ts`: 100% (24 killed, 0 survivors). Earlier perf.mjs survivors were killed in 0fe337a, except equivalent mutants. The survivor above is classed as a minor gap and listed in the risks.
- Performance: PERF_SCORE 100.0 against a floor of 90, BUNDLE_KB 44.9 against a ceiling of 80, both measured in CI. No authoritative figure could be measured locally.
- e2e projects: chromium, firefox (CI only), webkit, mobile-chrome, mobile-safari. Locally 724 passed, 12 skipped, each with a stated reason; CI green on all five.
- Visual baselines: none added or changed. Visual regression is not set up in this project (#234).

## Outcome

Live (`deployed`), and the post-deploy smoke test passed (`smoke: passed`). CD run 47674829339.

## Time taken

4.57 hours (4h 34m), from 2026-12-06T12:25:49Z to 2026-12-06T17:00:11Z. This spans human wait time as well as active engineering time: approvals, the manual-test decision, CI and CD wait, and review turnaround. It is not pure implementation effort.
