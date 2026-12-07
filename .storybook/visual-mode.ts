// Pure helpers for the Storybook visual-regression hook (no browser imports).
export type VisualMode = 'off' | 'compare' | 'update'

export function parseVisualMode(raw: string | undefined): VisualMode {
  if (raw === undefined || raw === '') return 'off'
  if (raw === 'compare' || raw === 'update') return raw
  throw new Error(
    `Invalid UNTANGLE_VISUAL value ${JSON.stringify(raw)}: use "compare", "update" or leave unset`
  )
}

export function skipNotice(mode: VisualMode): string | null {
  return mode === 'off' ? 'visual comparison skipped: UNTANGLE_VISUAL not set' : null
}

export function screenshotName(storyId: string, viewport: 'desktop' | 'mobile'): string {
  // Vitest's toMatchScreenshot sanitizes names (collapsing '--' to '-'); normalize here so the
  // on-disk file name is exactly what this returns (single source of truth for the inventory test).
  return `${storyId}-${viewport}`.replace(/-{2,}/g, '-')
}

// Stories that deliberately capture a focus ring opt in; every other story is captured unfocused
// so a click in a play function (which leaves :focus-visible set) can't leak a ring into the baseline.
export function keepsFocus(
  parameters: { visual?: { keepFocus?: boolean; mobile?: boolean } } | undefined
): boolean {
  return parameters?.visual?.keepFocus === true
}

export function wantsMobile(parameters: { visual?: { mobile?: boolean } } | undefined): boolean {
  return parameters?.visual?.mobile !== false
}
