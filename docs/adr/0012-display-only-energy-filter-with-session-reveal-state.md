# 0012. Display-only energy filter with session-only reveal state

Status: Accepted
Date: 2026-12-08

Tracking issue #260.

## Context

When an energy level is selected, the board must hide active tasks whose energy level is higher than the selection, and offer one control to reveal (and re-hide) them. The filter must never alter task data or storage. The reveal control and the board are unrelated siblings in `App.vue`'s tree.

Alternatives considered:

- (a) Mutate or persist a `hidden` flag on tasks. Rejected: it would write to the store and `localStorage` on every selection change, and require migration.
- (b) Put the reveal state in `useEnergyLevel.ts`. Rejected: the selector's behaviour is out of scope for this change.
- (c) Keep the reveal state local to the board using the ADR 0001 factory pattern. Rejected: the toggle is a sibling of the board, so the "only one subtree needs it" criterion fails, and `useCelebration` also needs the visibility for completion focus.

## Decision

The filter is a pure derived view. The helpers (`energyRank`, `isHiddenByEnergy`, `countHiddenByEnergy`, `visibleTasks`) live in `useBoardOrdering.ts`. The reveal state lives in a new singleton, `useEnergyFilter.ts`, which is lazily initialised on first call, memoized, and built inside a detached `effectScope(true)` so its computeds and `flush: 'sync'` watchers survive the unmount of whichever component called first. Synchronous watchers reset the reveal state on every change of the selected level and when the hidden count reaches 0. Nothing is persisted. Unknown stored energy values rank as no energy and are never hidden.

## Consequences

- No data migration and nothing new in storage; reveal state is session-only by design.
- Any future consumer of the active task list that should respect the filter must go through `visibleTasks`.
- `useEnergyFilter` is function-only, so Storybook mocks it with `sb.mock(..., { spy: true })` (ADR 0008); stories that reach it must bind it explicitly.
