import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  parseVisualMode,
  skipNotice,
  screenshotName,
  keepsFocus,
  wantsMobile,
} from '../../../.storybook/visual-mode'

// Isolated: pure helpers for the Storybook visual-regression hook (no browser imports).

describe('parseVisualMode', () => {
  it('[#241:REQ-008] treats unset and empty as off', () => {
    expect(parseVisualMode(undefined)).toBe('off')
    expect(parseVisualMode('')).toBe('off')
  })

  it('[#241:REQ-008] accepts compare and update', () => {
    expect(parseVisualMode('compare')).toBe('compare')
    expect(parseVisualMode('update')).toBe('update')
  })

  it('[#241:REQ-008] throws on a typo so the gate cannot be silently disabled', () => {
    expect(() => parseVisualMode('compar')).toThrow()
    expect(() => parseVisualMode('Compare')).toThrow()
    expect(() => parseVisualMode('true')).toThrow()
    expect(() => parseVisualMode(' compare')).toThrow()
  })

  it('[#241:REQ-008] property: any string outside {"", compare, update} throws', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !['', 'compare', 'update'].includes(s)),
        (s) => {
          expect(() => parseVisualMode(s)).toThrow()
        }
      )
    )
  })
})

describe('skipNotice', () => {
  it('[#241:REQ-008] returns the exact notice when the signal is off', () => {
    expect(skipNotice('off')).toBe('visual comparison skipped: UNTANGLE_VISUAL not set')
  })

  it('[#241:REQ-008] returns null when comparing or updating', () => {
    expect(skipNotice('compare')).toBeNull()
    expect(skipNotice('update')).toBeNull()
  })
})

describe('screenshotName', () => {
  it('[#241:REQ-002] names desktop and mobile captures distinctly', () => {
    expect(screenshotName('components-x--y', 'desktop')).toBe('components-x-y-desktop')
    expect(screenshotName('components-x--y', 'mobile')).toBe('components-x-y-mobile')
  })

  it('[#241:REQ-002] is stable under Vitest screenshot-name sanitizing (no runs of dashes)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z0-9-]{1,40}$/), (id) => {
        expect(screenshotName(id, 'desktop')).not.toMatch(/--/)
        expect(screenshotName(id, 'mobile')).not.toMatch(/--/)
      })
    )
  })

  it('[#241:REQ-002] property: viewports yield distinct names with no path separators', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z0-9-]{1,40}$/), (id) => {
        const d = screenshotName(id, 'desktop')
        const m = screenshotName(id, 'mobile')
        expect(d).not.toBe(m)
        expect(d).not.toMatch(/[\\/]/)
        expect(m).not.toMatch(/[\\/]/)
        expect(d.endsWith('-desktop')).toBe(true)
        expect(m.endsWith('-mobile')).toBe(true)
      })
    )
  })
})

describe('wantsMobile', () => {
  it('[#241:REQ-002] is false only when parameters.visual.mobile is false', () => {
    expect(wantsMobile({ visual: { mobile: false } })).toBe(false)
  })

  it('[#241:REQ-002] is true for undefined or unrelated parameters', () => {
    expect(wantsMobile(undefined)).toBe(true)
    expect(wantsMobile({})).toBe(true)
    expect(wantsMobile({ visual: {} })).toBe(true)
    expect(wantsMobile({ visual: { mobile: true } })).toBe(true)
  })
})

describe('keepsFocus', () => {
  it('[#241:REQ-001] is true only when parameters.visual.keepFocus is exactly true', () => {
    expect(keepsFocus({ visual: { keepFocus: true } })).toBe(true)
  })

  it('[#241:REQ-001] defaults to false so every other story is captured unfocused', () => {
    expect(keepsFocus(undefined)).toBe(false)
    expect(keepsFocus({})).toBe(false)
    expect(keepsFocus({ visual: {} })).toBe(false)
    expect(keepsFocus({ visual: { keepFocus: false } })).toBe(false)
    expect(keepsFocus({ visual: { mobile: false } })).toBe(false)
  })
})
