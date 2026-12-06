# Stack facts

## test-frameworks

Vitest 4 (unit, jsdom), Cucumber.js 11 (BDD, `.feature` files over a jsdom `World`, TypeScript through ts-node), Playwright (e2e), and Storybook 9 with `@storybook/addon-vitest` (component stories, run as a Vitest browser-mode suite in headless Chromium).

## unit-test

- Unit tests live under `tests/unit/<feature>/`, always as a pair (`CLAUDE.md`'s "Test organisation" section — never mix the two styles in one file):
  - `composable.test.ts` — resets the module between tests (`vi.resetModules()`) for fresh singleton state.
  - `components.test.ts` — mocks the composable entirely (`vi.mock(...)`) and mounts with `@vue/test-utils` to isolate rendering.
- Tests for the tooling itself (e.g. the coverage merge in `tests/unit/coverage-merge/`, the Storybook manual mocks in `tests/unit/storybook-mocks/`) live under `tests/unit/` too.
- Run with `npm run test:unit` (Vitest, `vite.config.ts`'s `test` block; one file: `npx vitest run <path>`).
- Match the naming/style of existing pairs (e.g. `tests/unit/energy-level/`) before writing new ones.
- **Accessibility**: `jest-axe` is wired up (`vitest.setup.ts` registers the `toHaveNoViolations` matcher). For any component/DOM-producing code you're covering, follow the pattern in `tests/unit/energy-level/components.test.ts`: mount, append the rendered root to `document.body`, run `axe(root, { runOnly: { type: 'tag', values: WCAG_TAGS }, rules: { 'color-contrast': { enabled: false } } })` for each meaningfully distinct DOM state (e.g. closed/open), and `expect(results).toHaveNoViolations()`. Existing test files declare `WCAG_TAGS` as a file-level const; its value must be exactly `.waypoint/config.json`'s `wcagTags`. Disable `color-contrast` here specifically — jsdom has no real rendering engine; contrast is covered at the e2e and Storybook layers instead. Remove the root from `document.body` in a `finally` afterward so it doesn't leak into later tests.

## bdd-test

- Feature files live under `features/*.feature`, step definitions under `features/step_definitions/<area>.steps.ts`, and the shared `World` in `features/support/world.ts`. Run with `npm run test:bdd` (Cucumber.js via `cucumber.cjs`, TypeScript through ts-node; one file: `npx cucumber-js features/<name>.feature`).
- Scenarios describe user-observable behavior in Gherkin (Given/When/Then), at a coarser grain than unit tests — driving a composable (`useTasks`, `useEnergyLevel`, `useTaskDetail`, …) or a mounted component through a multi-step journey without a real browser.
- Keep this layer to genuinely multi-step journeys with no unit-test equivalent at the same grain: a past trim removed every scenario that duplicated a `composable.test.ts` case (see `CLAUDE.md`'s "Test organisation"). Don't add a `.feature` file just because a new composable exists.
- Match the existing conventions (the `World`, hooks, step phrasing style) before writing new ones.
- **Accessibility**: this layer doesn't run automated WCAG scans (that's `jest-axe`, `@storybook/addon-a11y` and `@axe-core/playwright` at the unit, Storybook and e2e layers), but where a scenario covers behavior with an accessibility dimension in `requirements.md` (keyboard operability, focus management, accessible name/role), drive and assert it the way a keyboard-only/screen-reader user would, rather than reaching into implementation details.

## e2e-test

- E2e specs live under `tests/e2e/*.spec.ts`, with shared helpers in `tests/e2e/helpers.ts`. Run with `npm run test:e2e` (Playwright; `pretest:e2e` installs Chromium). With no `BASE_URL`, `playwright.config.ts` builds and serves the app itself (`npm run build && npm run preview`), so you don't need a separate dev server running.
- Every spec imports `test` and `expect` from `./coverage-fixture`, never directly from `@playwright/test` — the fixture collects the Istanbul counters the e2e coverage leg needs (see `coverage`). Follow `tests/e2e/a11y.spec.ts`.
- Every test clears `localStorage` and reloads before running, per the existing convention — new specs must do the same so they stay independent.
- These specs are also re-run against the live GitHub Pages deployment after merge (CD's `e2e-live` job, with `BASE_URL` set) and against a `GITHUB_PAGES=true` build in the base-path smoke check — the app is served under `/untangle/` there. Use relative paths resolved against `baseURL` (e.g. `page.goto('./')`), never absolute `/…` paths or a hardcoded `localhost`.
- **Accessibility**: `@axe-core/playwright` is installed. For any new or changed page/flow, follow the pattern in `tests/e2e/a11y.spec.ts`: `new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()`, then `expect(results.violations).toEqual([])`, with the file-level `WCAG_TAGS` const exactly equal to `.waypoint/config.json`'s `wcagTags`. Since this runs in a real browser, it catches color-contrast violations (deliberately skipped at the unit layer) — scan every meaningfully distinct visible state a real user would reach (e.g. a toast shown, a modal open), not just the page at load.

## storybook-test

- Stories are co-located as `src/components/<Component>.stories.ts` next to `<Component>.vue` (not under `tests/`), one file per component named in the design's Storybook story spec; `unit-test-author` writes them alongside the unit tests. Follow `src/components/AddTaskModal.stories.ts`.
- Composables are mocked through Storybook 9's `sb.mock`, registered once in `.storybook/preview.ts` (`{ spy: true }` for function-only modules; manual redirects in `src/composables/__mocks__/` for modules whose constants components read — `useEnergyLevel`, `useSectionCollapse`, `useTasks`, `useTaskDetail`; see `docs/adr/0008-storybook-sb-mock-module-mocking.md`). Each file seeds a module-scope `state` with the same shape as the sibling `components.test.ts` via `mocked(useX).mockReturnValue(state)` in its meta `beforeEach`, and per-story state through a CSF3 per-story `beforeEach`.
- Import only from `storybook/test` (`fn`, `expect`, `mocked`, `within`, `userEvent`, `waitFor`) — a lint rule forbids `vitest`/`vitest/browser` imports in stories. Set mobile widths with `globals.viewport` from `.storybook/viewports.ts`.
- Cover every meaningfully distinct state the sibling `components.test.ts` enumerates, and add a `play`-function interaction test for each single-action/single-assertion case.
- Run with `npm run test:storybook` (`vitest run --config vitest.storybook.config.ts`, headless Chromium; `pretest:storybook` installs it; one file: `npx vitest run --config vitest.storybook.config.ts <path>`). The full-suite step also runs `npm run build-storybook` first, and `npm run test:storybook:interactive` (Playwright over `storybook-static/`) checks every story renders/plays without an error event.
- **Accessibility**: `@storybook/addon-a11y` is configured once in `.storybook/preview.ts`, with `runOnly` scoped to a `WCAG_TAGS` const that must equal `.waypoint/config.json`'s `wcagTags`. It scans every story in real Chromium with `color-contrast` left enabled, so don't call axe inside stories, and never disable it for a story without a documented reason.

## coverage

Implemented by `scripts/merge-coverage.mjs` and `scripts/lib/coverage-merge.mjs` (`npm run test:coverage:merge`, combining logic unit-tested in `tests/unit/coverage-merge/`); the design and its evidence are in `docs/adr/0007-single-statement-universe-and-istanbul-e2e-for-combined-coverage.md`.

- **Unit**, **primary**: Vitest 4's `v8` provider (AST-based via `ast-v8-to-istanbul`), `vite.config.ts`'s `test.coverage`, writing `coverage/unit/coverage-final.json`. `coverage.include: ['src/**/*.{ts,vue}']` makes it report source files no unit test imports, at zero hits.
- **Storybook**, **primary**: Vitest 4's `v8` provider under browser mode (Playwright), `vitest.storybook.config.ts`'s `test.coverage`, writing `coverage/storybook/coverage-final.json`, with the same `include`.
- **BDD**, **secondary**: `nyc` (Istanbul) around `cucumber-js` (`npx nyc --reporter=json --report-dir=coverage/bdd cucumber-js`), instrumenting `src/` through ts-node's require hook, writing `coverage/bdd/coverage-final.json`. `.nyc_output/` is reset between the BDD and e2e phases.
- **e2e**, **secondary**: only under `COVERAGE=true`, `vite.config.ts` adds `vite-plugin-istanbul` to the build, so the preview server serves Istanbul-instrumented code. `tests/e2e/coverage-fixture.ts` reads `window.__coverage__` (counters survive reloads through a `sessionStorage` flush), and `tests/e2e/global-teardown.ts` remaps them to source coordinates with `istanbul-lib-source-maps` into `coverage/e2e/coverage-final.json`. The normal build (`npm run build`, and CD's `GITHUB_PAGES=true` build) is never instrumented. Never reintroduce V8 `page.coverage` over the minified bundle — the known trap ADR 0007 replaced.
- **Source root and exclusions** (the single list every layer's config and the merge script share): `src/**/*.{ts,vue}`, excluding `src/main.ts`, `src/**/*.stories.ts` and `src/**/__mocks__/**` — `UNIVERSE_EXCLUDES` in `scripts/lib/coverage-merge.mjs`, which must mirror `test.coverage.exclude` in `vite.config.ts` and `vitest.storybook.config.ts`.

- **Calibration statement**: the `return 0` in `coverageCalibrationUnreachable` in `src/composables/useBoardOrdering.ts`, found by its marker comment rather than its line number (ADR 0009).
- **Output**: besides the contract's final two `Combined` lines, the script prints `Coverage layer:`, `Coverage reconciliation: class <id>: <n>`, `Coverage check N: ok|FAILED` and `Coverage signal:` lines. `node scripts/merge-coverage.mjs --analyze-only` analyses an existing `coverage/` directory without re-running the layers. Coverage method version: `v3` (ADR 0009).

**Known secondary-only artefact classes** (each demonstrated, with evidence, in ADR 0007 and `docs/adr/0009-coverage-method-v3-calibration-and-class-reconciliation.md`). Each has a stable id, listed in `ARTEFACT_CLASSES` in `scripts/lib/coverage-merge.mjs` (a unit test asserts this list and that one agree):

1. `bdd-commonjs-emit` — **BDD CommonJS-emit statements**: ts-node's CommonJS emit attributes statements to `import …`, `export function …`, `export async function …` and `export const …` lines, which the AST-based primary layers don't treat as statements. Rule: layer `bdd`, kind statement, no inventory slot, trimmed source line begins with one of those prefixes.
2. `e2e-vue-template-branch` — **e2e production-compile `.vue` template branches**: the production SFC compile places template-derived branches at locations that differ from the development compile the primary layers see. Rule: layer `e2e`, kind branch, `.vue` file, no inventory slot, line strictly inside the top-level `<template>` block.
3. `unalignable-branch-arm` — **Unalignable branch arms**: a secondary branch whose arm count differs from the inventory's by more than an `if`'s implicit `else` (Istanbul layers drop that arm) is skipped rather than credited by index (which would mis-credit a `switch`).
4. `e2e-vue-template-expression` — **e2e production-compile `.vue` template expressions**: the same compile difference as class 2, for statements and functions generated from template attribute bindings (`ref=`, `id=`, inline handlers, v-model updaters). Rule: layer `e2e`, kind statement or function, `.vue` file, no inventory slot, line strictly inside `<template>`.

**Conformance gap** (known at Waypoint adoption, 2026-12-06): `ci.yml`'s `coverage-merge` job hard-codes `COVERAGE_THRESHOLD: 90` and `BRANCH_COVERAGE_THRESHOLD: 90` instead of reading them from `.waypoint/config.json`, so a threshold change in the config doesn't reach CI until that's fixed.
