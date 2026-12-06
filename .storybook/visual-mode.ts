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
  return `${storyId}-${viewport}`
}

export function wantsMobile(parameters: { visual?: { mobile?: boolean } } | undefined): boolean {
  return parameters?.visual?.mobile !== false
}
