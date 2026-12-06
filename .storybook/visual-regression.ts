import { expect } from 'vitest'
import { page } from 'vitest/browser'
import { keepsFocus, parseVisualMode, screenshotName, wantsMobile } from './visual-mode'
import { UNTANGLE_VIEWPORTS } from './viewports'

// Vitest-only (never imported by preview.ts: real Storybook must not load vitest/browser).
const mode = () => parseVisualMode(__UNTANGLE_VISUAL__)

const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

export const visualAnnotations = {
  // Constant Math.random only while the visual signal is set.
  beforeEach: () => {
    if (mode() === 'off') return
    const original = Math.random
    Math.random = () => 0.5
    return () => {
      Math.random = original
    }
  },
  afterEach: async (context: { id: string; parameters?: Record<string, unknown> }) => {
    if (mode() === 'off') return
    const prevWidth = window.innerWidth
    const prevHeight = window.innerHeight
    const style = document.createElement('style')
    style.textContent = 'html, body { min-height: 100vh; overflow: hidden; }'
    document.head.appendChild(style)
    try {
      if (!keepsFocus(context.parameters as { visual?: { keepFocus?: boolean } } | undefined)) {
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body) active.blur()
      }
      await document.fonts.ready
      await raf()
      await raf()
      const target = page.elementLocator(document.body)
      await page.viewport(1280, 800)
      await expect.element(target).toMatchScreenshot(screenshotName(context.id, 'desktop'))
      if (wantsMobile(context.parameters as { visual?: { mobile?: boolean } } | undefined)) {
        const m = UNTANGLE_VIEWPORTS.untangleMobile.styles
        await page.viewport(parseInt(m.width, 10), parseInt(m.height, 10))
        await expect.element(target).toMatchScreenshot(screenshotName(context.id, 'mobile'))
      }
    } finally {
      style.remove()
      await page.viewport(prevWidth, prevHeight)
    }
  },
}
