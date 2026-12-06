# 0010. Lighthouse CI, StrykerJS and the Playwright matrix install

Status: Accepted
Date: 2026-12-06

Tracking issue #227. Test and CI tooling only; nothing under `src/` changes.

## Context

Waypoint v2 requires a post-deploy smoke test, a browser and viewport matrix, performance budgets, mutation testing for changed code and property-based tests. The repo had none. Four choices were real decisions.

## Decision

1. **Performance: Lighthouse CI `collect` plus a small script, not `lhci assert`.** `@lhci/cli` runs Lighthouse three times against `/` of a local production preview (`lighthouserc.cjs` holds collection settings only). `scripts/perf.mjs` reads the `lhr-*.json` files, takes the median, and compares against `.waypoint/config.json`'s `performance` budgets. The budgets must live only in the config, and the same script computes the gzipped bundle figure (`scripts/lib/perf.mjs`, pure functions), so `lhci assert` budgets or `size-limit` would add a second place for the numbers. The comparison uses the unrounded median x 100 (89.6 fails a floor of 90; printing uses one decimal, display only). The script always rebuilds with `COVERAGE` and `GITHUB_PAGES` removed from the environment, and refuses a `dist/assets` that is empty or contains `__coverage__`. Alternatives rejected: `lhci autorun` with assertions, `size-limit`.
2. **Mutation: StrykerJS with the Vitest runner and TypeScript checker.** `stryker.config.mjs` imports `UNIVERSE_EXCLUDES` from `scripts/lib/coverage-merge.mjs` so the mutation scope and the coverage universe cannot drift. It runs against the unit suite only, writes `reports/mutation/mutation.json`, and is not a CI gate (it informs `qa-reviewer`). The TypeScript checker runs plain `tsc`, which cannot read `.vue` files, so it uses `tsconfig.stryker.json` plus `stryker-vue-shim.d.ts` (every `*.vue` import typed as a generic component): `.ts` code is type-checked against mutants, `.vue` files are mutated but not type-checked by the checker (`npm run typecheck` with `vue-tsc` stays the gate for them). Calibration on `src/composables/useBoardOrdering.ts`: 24 killed, 0 survived, 22 compile-error mutants discarded by the checker, score 100.00%.
3. **Matrix install.** Five named Playwright projects (`chromium`, `firefox`, `webkit`, `mobile-chrome`, `mobile-safari`). CI's `e2e-tests` and CD's `e2e-live` install all engines with `npx playwright install --with-deps chromium firefox webkit` (apt, in those two jobs only). `coverage-merge` and `storybook-tests` stay apt-free and Chromium-only. A pinned Docker image was rejected for now (the visual-regression follow-up will introduce one for Storybook). The coverage leg is pinned to `--project=chromium`: other engines add no source statements and only Chromium produces the Istanbul counters the layer is validated against, so combined-coverage method `v3` is unchanged.
4. **Naming.** Integrated unit tests are named `<topic>.integration.test.ts`; this change adds the first ones. `fast-check` is a dev-only dependency for property tests (routine test library, recorded here instead of its own ADR).

## Consequences

- CI gains a `performance` job and CD a browser-level `smoke` job (`needs: deploy`, nothing depends on it).
- CI e2e cost rises (five projects, apt installs). Accepted.
- `test:perf` depends on Chromium from Playwright (`CHROME_PATH`) for Lighthouse.
- `@lhci/cli` is pinned exactly to 0.15.1: 0.16.x declares `node >=22.19` (and its `@puppeteer/browsers` needs `>=22.12`), but the project and CI run Node 20. 0.15.1 declares no engines. Revisit on a Node upgrade.
- `scripts/perf.mjs` runs `lhci` with an async `spawn` (never `spawnSync`, which blocks the event loop serving the in-process preview and deadlocks), under a 5-minute kill-the-tree timeout; the CI job also has `timeout-minutes: 15`.
- Visual regression remains out of scope (residual risk).
