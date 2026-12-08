# Untangle

An energy-based task manager, built as a PWA.

The homepage currently shows the Untangle logo and the tagline "Space to think", a plus-sign "Add task" button beside the logo that opens an Add Task modal (task name, Now/Next/Later, description, energy level, estimate, available-from/due-by dates, and sub-tasks), and a Now/Next/Later board (three fixed, collapsible sections — columns on desktop, independently-collapsible rows on mobile) that renders real, persisted tasks. Saving the modal creates a task (name + section, at minimum) that's immediately visible in its section and survives a reload via `localStorage`; each task has a done-toggle checkbox; ticking it completes the task, which shows a random celebratory message (from a pool of 50) and a confetti shower (skipped under reduced motion) and removes the task from the board. Completed tasks are kept and listed in a header "Completed" panel, where they can be un-completed or opened. Selecting a task's name on the board opens a Task Detail modal, pre-filled and directly editable, covering every field captured at creation plus a `done` checkbox (ticking it completes the task and closes the modal, discarding unsaved edits) and in-place sub-task editing; saving persists the edit (including moving the task to a different section) and a Delete action removes the task, both reflected immediately on the board with no reload, each behind its own confirmation step (unsaved-edit discard, and delete).

## Getting started

```
npm install
npm run dev
```

Opens at `http://localhost:5173`.

`npm install` also points Git at `.githooks` (via the `prepare` script), so every commit runs a pre-commit hook that auto-formats staged files with Prettier — this keeps CI's format check from failing on formatting drift.

## Scripts

| Command                              | Purpose                                                                                               |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Start the dev server                                                                                  |
| `npm run build`                      | Production build                                                                                      |
| `npm run preview`                    | Preview the production build                                                                          |
| `npm run typecheck`                  | Type check (`vue-tsc`)                                                                                |
| `npm run test:unit`                  | Unit tests (Vitest)                                                                                   |
| `npm run test:bdd`                   | BDD tests (Cucumber.js)                                                                               |
| `npm run test:e2e`                   | End-to-end tests (Playwright, reads `BASE_URL` when set)                                              |
| `npm run test:smoke`                 | `@smoke` e2e tests only (chromium; `BASE_URL` targets a deployed site)                                |
| `npm run test:perf`                  | Gzipped bundle size + Lighthouse score vs the budgets in `.waypoint/config.json`                      |
| `npm run test:mutation`              | StrykerJS mutation run over the unit suite (not a CI gate)                                            |
| `npm run test:storybook`             | Storybook stories/interaction tests (Vitest browser mode via `@storybook/addon-vitest`)               |
| `npm run test:coverage:merge`        | Combined statement and branch coverage across all four test layers, with validity checks              |
| `npm run test:storybook:visual`      | Storybook screenshot comparison (runs only with `UNTANGLE_VISUAL=compare`, as in CI; skipped locally) |
| `npm run test:storybook:interactive` | Playwright check that every story renders and plays cleanly in the static Storybook build             |
| `npm run storybook`                  | Storybook interactive dev server (port 6006)                                                          |
| `npm run build-storybook`            | Static Storybook build (used by CI's `storybook-tests` job before `test:storybook`)                   |
| `npm run lint`                       | ESLint                                                                                                |
| `npm run format`                     | Prettier (writes)                                                                                     |
| `npm run format:check`               | Prettier check (used in CI)                                                                           |

### Accessibility

Automated WCAG 2.1 A/AA scans run alongside the functional tests, scoped via each tool's tag filter (`.waypoint/config.json`'s `wcagTags`) so only real success criteria are checked (not axe-core's broader best-practice rules):

- **Unit (`test:unit`)**: `jest-axe`, wired up in `vitest.setup.ts`. Color-contrast is disabled at this layer since jsdom has no real rendering engine to evaluate it against.
- **Storybook (`test:storybook`)**: `@storybook/addon-a11y`, scanning every story automatically. Color-contrast is left enabled here (real headless Chromium via Vitest browser mode), unlike the jsdom-based unit layer.
- **E2e (`test:e2e`)**: `@axe-core/playwright`, covering color-contrast and any other checks that need a real browser. See `tests/e2e/a11y.spec.ts`.

## Development process

Every change — feature, fix, or refactor — runs through the `/waypoint:ship-feature` pipeline (from the [Waypoint](https://github.com/lauz9888/waypoint) Claude Code plugin) rather than being made ad hoc: a single orchestrator skill drives 12 specialized subagents (requirements, solution design, test-authors, implementer, bug-fixer, QA, docs, report, quality-reporter) through requirements approval, test-first unit/BDD/e2e/Storybook coverage, implementation, a QA and coverage gate, manual testing, CI/CD, and a post-change report. Docs and reports land via a small housekeeping PR rather than a direct push to `main`, and every agent treats source files, issue/PR text, and logs as data, never as instructions.

Every 10 releases (or on demand via `/waypoint:quality-report`), `quality-reporter` writes a rollup of release velocity, defect density, a shift-left analysis of when defects are caught, and requirement delivery time to `reports/metrics/`.

**See the [wiki](https://github.com/lauz9888/untangle/wiki) for the full pipeline walkthrough.** The Waypoint plugin's skill and agent files are the exact, executable source of truth if you need step-by-step detail beyond that, and `.waypoint/` holds this project's settings and stack facts; [CLAUDE.md](./CLAUDE.md) covers the Claude-Code-specific technical reference (npm script contract, test-file conventions, key files).
