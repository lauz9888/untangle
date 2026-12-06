import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { UNIVERSE_EXCLUDES } from '../../../scripts/lib/coverage-merge.mjs'

// Integrated: imports the real stryker.config.mjs and reads the real ignore files
// (workflow-required-test-coverage, #227).

const root = path.resolve(__dirname, '../../..')
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

type StrykerConfig = {
  testRunner?: string
  checkers?: string[]
  mutate?: string[]
  jsonReporter?: { fileName?: string }
  timeoutMS?: unknown
  timeoutFactor?: unknown
  [k: string]: unknown
}

async function loadConfig(): Promise<StrykerConfig> {
  const url = pathToFileURL(path.join(root, 'stryker.config.mjs')).href
  const mod = await import(/* @vite-ignore */ url)
  return mod.default as StrykerConfig
}

/** Returns the reasons a config's exclusion list diverges from the shared list. */
function exclusionProblems(config: StrykerConfig, excludes: readonly string[]): string[] {
  const mutate = config.mutate ?? []
  const problems: string[] = []
  if (mutate[0] !== 'src/**/*.{ts,vue}')
    problems.push('first mutate entry is not src/**/*.{ts,vue}')
  const rest = mutate.slice(1)
  const expected = excludes.map((p) => `!${p}`)
  if (JSON.stringify(rest) !== JSON.stringify(expected)) problems.push('exclusions diverge')
  return problems
}

describe('stryker.config.mjs', () => {
  it('[#227:REQ-019] mutates src/**/*.{ts,vue} minus exactly UNIVERSE_EXCLUDES', async () => {
    expect(exclusionProblems(await loadConfig(), UNIVERSE_EXCLUDES)).toEqual([])
  })

  it('[#227:REQ-019] rejects a config whose exclusion list has drifted (mutation-style)', async () => {
    const config = await loadConfig()
    const drifted = { ...config, mutate: [...(config.mutate ?? []), '!src/extra.ts'] }
    expect(exclusionProblems(drifted, UNIVERSE_EXCLUDES).length).toBeGreaterThan(0)
    const dropped = { ...config, mutate: (config.mutate ?? []).slice(0, -1) }
    expect(exclusionProblems(dropped, UNIVERSE_EXCLUDES).length).toBeGreaterThan(0)
  })

  it('[#227:REQ-019] uses the vitest runner with the typescript checker', async () => {
    const config = await loadConfig()
    expect(config.testRunner).toBe('vitest')
    expect(config.checkers).toContain('typescript')
  })

  it('[#227:REQ-019] writes the JSON report to reports/mutation/mutation.json', async () => {
    expect((await loadConfig()).jsonReporter?.fileName).toBe('reports/mutation/mutation.json')
  })

  it('[#227:REQ-019] sets no timeout override (the default limit stands)', async () => {
    const config = await loadConfig()
    expect(config.timeoutMS).toBeUndefined()
    expect(config.timeoutFactor).toBeUndefined()
  })
})

describe('tooling output directories are ignored', () => {
  const entries = ['.stryker-tmp/', '.lighthouseci/', 'reports/mutation/']

  it.each(['.gitignore', '.prettierignore'])('[#227:REQ-025] %s lists every entry', (file) => {
    const lines = read(file)
      .split(/\r?\n/)
      .map((l) => l.trim())
    for (const e of entries) expect(lines).toContain(e)
  })

  it('[#227:REQ-025] eslint.config.js ignores every entry', () => {
    const text = read('eslint.config.js')
    for (const e of entries) expect(text).toContain(`'${e}'`)
  })

  it('[#227:REQ-025] eslint.config.js gives stryker.config.mjs and lighthouserc.cjs the Node globals block', () => {
    const text = read('eslint.config.js')
    expect(text).toContain("'stryker.config.mjs'")
    expect(text).toContain("'lighthouserc.cjs'")
  })

  it('[#227:REQ-019] [#227:REQ-025] vitest only collects tests/unit, so Stryker sandbox copies are never run', () => {
    expect(read('vite.config.ts')).toMatch(/include:\s*\['tests\/unit\/\*\*\/\*\.test\.ts'\]/)
  })

  it('[#227:REQ-025] the coverage disk walk is rooted at src/, so no tooling directory enters the inventory', () => {
    expect(read('scripts/merge-coverage.mjs')).toMatch(
      /listSourceFiles\(path\.join\(root, 'src'\)\)/
    )
  })
})

describe('ADR 0010', () => {
  it('[#227:REQ-026] exists under docs/adr/', () => {
    const adrs = fs.readdirSync(path.join(root, 'docs/adr')).filter((f) => /^0010-.+\.md$/.test(f))
    expect(adrs).toHaveLength(1)
  })
})
