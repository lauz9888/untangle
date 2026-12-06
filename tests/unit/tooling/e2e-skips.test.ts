import { describe, it, expect } from 'vitest'
import { findUnreasonedSkips } from './e2e-skips'

// [#227:REQ-008] A skip in tests/e2e must state a reason; a failing test is never skipped silently.

describe('findUnreasonedSkips', () => {
  it('[#227:REQ-008] accepts a conditional skip with a non-empty reason', () => {
    const src = `test.skip(({ isMobile }) => isMobile, 'asserts the >640px desktop layout')`
    expect(findUnreasonedSkips(src)).toEqual([])
  })

  it('[#227:REQ-008] accepts a reason split over several lines', () => {
    const src = `test.skip(
  ({ isMobile }) => isMobile,
  'asserts the >640px desktop layout',
)`
    expect(findUnreasonedSkips(src)).toEqual([])
  })

  it('[#227:REQ-008] accepts an arrow body that contains commas', () => {
    const src = `test.skip(({ isMobile, hasTouch }) => isMobile && hasTouch, 'hover needs a pointer')`
    expect(findUnreasonedSkips(src)).toEqual([])
  })

  it('[#227:REQ-008] accepts test.describe.skip with a condition and a reason', () => {
    const src = `test.describe.skip(({ isMobile }) => isMobile, 'desktop-only block')`
    expect(findUnreasonedSkips(src)).toEqual([])
  })

  it('[#227:REQ-008] accepts a file with no skips at all', () => {
    expect(findUnreasonedSkips(`test('a', async () => {})\n`)).toEqual([])
  })

  it('[#227:REQ-008] rejects an empty reason string', () => {
    expect(findUnreasonedSkips(`test.skip(({ isMobile }) => isMobile, '')`)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects a whitespace-only reason string', () => {
    expect(findUnreasonedSkips(`test.skip(({ isMobile }) => isMobile, '   ')`)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects an empty reason after a multi-line, comma-bearing arrow body', () => {
    const src = `test.skip(({ a, b }) => {
  return a || b
}, '')`
    expect(findUnreasonedSkips(src)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects a bare test.skip()', () => {
    expect(findUnreasonedSkips(`test.skip()`)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects a bare test.fixme()', () => {
    expect(findUnreasonedSkips(`test.fixme()`)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects the title form of a skip, which carries no reason', () => {
    expect(findUnreasonedSkips(`test.skip('flaky in webkit', async () => {})`)).toHaveLength(1)
  })

  it('[#227:REQ-008] rejects test.describe.skip with no reason', () => {
    expect(findUnreasonedSkips(`test.describe.skip('block', () => {})`)).toHaveLength(1)
  })

  it('[#227:REQ-008] reports every unreasoned skip, one entry each', () => {
    const src = `test.skip()
test.skip(({ isMobile }) => isMobile, 'fine')
test.fixme()`
    expect(findUnreasonedSkips(src)).toHaveLength(2)
  })

  it('[#227:REQ-008] ignores commented-out and prose mentions of .skip(', () => {
    const src = `// test.skip() was removed here
/*
 * do not use test.skip( without a reason
 */
test('a', async () => {})`
    expect(findUnreasonedSkips(src)).toEqual([])
  })
})
