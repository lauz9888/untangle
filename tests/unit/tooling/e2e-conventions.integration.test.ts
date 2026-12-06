import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { devices } from '@playwright/test'
import playwrightConfig from '../../../playwright.config'
import { findUnreasonedSkips } from './e2e-skips'

// Integrated: reads the real e2e specs, playwright.config.ts and scripts/merge-coverage.mjs
// (workflow-required-test-coverage, #227).

const root = path.resolve(__dirname, '../../..')
const e2eDir = path.join(root, 'tests/e2e')
const specFiles = fs.readdirSync(e2eDir).filter((f) => f.endsWith('.spec.ts'))
const read = (p: string) => fs.readFileSync(p, 'utf8')

describe('skips in tests/e2e', () => {
  it.each(specFiles)('[#227:REQ-008] %s has no skip or fixme without a stated reason', (file) => {
    expect(findUnreasonedSkips(read(path.join(e2eDir, file)))).toEqual([])
  })
})

describe('playwright.config.ts projects', () => {
  const projects = (playwrightConfig.projects ?? []) as {
    name: string
    use?: Record<string, unknown>
    [k: string]: unknown
  }[]

  it('[#227:REQ-006] defines exactly the five named projects, in order', () => {
    expect(projects.map((p) => p.name)).toEqual([
      'chromium',
      'firefox',
      'webkit',
      'mobile-chrome',
      'mobile-safari',
    ])
  })

  it.each([
    ['chromium', 'Desktop Chrome'],
    ['firefox', 'Desktop Firefox'],
    ['webkit', 'Desktop Safari'],
    ['mobile-chrome', 'Pixel 7'],
    ['mobile-safari', 'iPhone 14'],
  ])('[#227:REQ-006] %s uses the %s device descriptor', (name, device) => {
    const project = projects.find((p) => p.name === name)
    expect(project?.use).toMatchObject(devices[device]!)
  })

  it.each(['mobile-chrome', 'mobile-safari'])(
    '[#227:REQ-006] %s emulates a touch device (isMobile and hasTouch)',
    (name) => {
      const use = projects.find((p) => p.name === name)?.use
      expect(use).toMatchObject({ isMobile: true, hasTouch: true })
    }
  )

  it('[#227:REQ-009] no project narrows what runs (no testIgnore, grep or testMatch)', () => {
    for (const p of projects) {
      expect(p).not.toHaveProperty('testIgnore')
      expect(p).not.toHaveProperty('grep')
      expect(p).not.toHaveProperty('testMatch')
    }
  })
})

describe('a11y.spec.ts', () => {
  it('[#227:REQ-009] scans with exactly the wcagTags from .waypoint/config.json', () => {
    const config = JSON.parse(read(path.join(root, '.waypoint/config.json'))) as {
      wcagTags: string[]
    }
    const m = /const WCAG_TAGS = \[([^\]]*)\]/.exec(read(path.join(e2eDir, 'a11y.spec.ts')))
    expect(m).not.toBeNull()
    const tags = [...m![1]!.matchAll(/'([^']+)'/g)].map((x) => x[1])
    expect(tags).toEqual(config.wcagTags)
  })
})

describe('base-path safety', () => {
  const files = [...specFiles, 'helpers.ts']

  it.each(files)('[#227:REQ-011] %s uses no absolute-path goto and no hardcoded host', (file) => {
    const text = read(path.join(e2eDir, file))
    expect(text).not.toMatch(/goto\(\s*['"`]\//)
    expect(text).not.toMatch(/localhost|127\.0\.0\.1/)
  })
})

describe('smoke spec', () => {
  const smokeFile = path.join(e2eDir, 'post-deploy-smoke.spec.ts')
  const titleRe = /\btest\(\s*(['"`])((?:(?!\1).)*)\1/g
  const titles = (text: string) => [...text.matchAll(titleRe)].map((m) => m[2]!)

  it('[#227:REQ-002] post-deploy-smoke.spec.ts has at least three tests and every title carries @smoke', () => {
    expect(fs.existsSync(smokeFile)).toBe(true)
    const t = titles(read(smokeFile))
    expect(t.length).toBeGreaterThanOrEqual(3)
    for (const title of t) expect(title).toContain('@smoke')
  })

  it('[#227:REQ-002] no other spec carries an @smoke tag', () => {
    for (const file of specFiles.filter((f) => f !== 'post-deploy-smoke.spec.ts')) {
      expect(read(path.join(e2eDir, file)), file).not.toContain('@smoke')
    }
  })

  it('[#227:REQ-002] imports test and expect from ./coverage-fixture and uses only relative URLs', () => {
    const text = read(smokeFile)
    expect(text).toMatch(/from '\.\/coverage-fixture'/)
    expect(text).not.toMatch(/@playwright\/test'/)
    expect(text).toMatch(/goto\('\.\/'\)/)
  })
})

describe('touch interactions spec', () => {
  it('[#227:REQ-010] exists, is mobile-only, and taps the section toggle and the Add task button', () => {
    const file = path.join(e2eDir, 'touch-interactions.spec.ts')
    expect(fs.existsSync(file)).toBe(true)
    const text = read(file)
    expect(text).toMatch(/isMobile/)
    expect(text).toMatch(/\.tap\(\)/)
    expect(text).toMatch(/sectionToggle/)
    expect(text).toMatch(/addTaskButton/)
  })
})

describe('combined coverage leg', () => {
  it('[#227:REQ-020] scripts/merge-coverage.mjs runs the e2e leg with --project=chromium', () => {
    const line = read(path.join(root, 'scripts/merge-coverage.mjs'))
      .split(/\r?\n/)
      .find((l) => l.includes("'playwright'") && l.includes("'test'"))
    expect(line).toBeDefined()
    expect(line).toContain('--project=chromium')
  })
})
