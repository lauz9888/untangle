// Static detector for e2e skips that carry no stated reason (REQ-008, #227).
// Not a test file (the unit include glob is *.test.ts). Exercised by e2e-skips.test.ts
// (isolated) and, over the real specs, by e2e-conventions.integration.test.ts.

/**
 * Returns one entry (the offending call text) per `test.skip`, `test.fixme`,
 * `test.describe.skip` or `.skip(` call in `source` that has no non-empty reason string.
 * Comment lines are ignored. An empty array means every skip states its reason.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- stub until implemented
export function findUnreasonedSkips(_source: string): string[] {
  throw new Error('findUnreasonedSkips is not implemented yet')
}
