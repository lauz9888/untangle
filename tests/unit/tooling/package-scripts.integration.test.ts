import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// Integrated: reads the real package.json (workflow-required-test-coverage, #227).
// The checker functions are also exercised on mutated copies so a weakened guard is caught.

const root = path.resolve(__dirname, '../../..')
type Pkg = { scripts: Record<string, string>; [k: string]: unknown }
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as Pkg

const REQUIRED_SCRIPTS = [
  'build',
  'typecheck',
  'lint',
  'dev',
  'test:unit',
  'test:bdd',
  'test:e2e',
  'test:smoke',
  'test:mutation',
  'test:perf',
  'test:coverage:merge',
  'storybook',
  'build-storybook',
  'test:storybook',
]

function missingScripts(p: Pkg): string[] {
  return REQUIRED_SCRIPTS.filter((name) => typeof p.scripts[name] !== 'string' || !p.scripts[name])
}

const MASKS = [/\|\|\s*true/, /;\s*exit\s+0/, /&&\s*true/, /\|\|\s*exit\s+0/, /\|\|\s*:/]

function smokeScriptProblems(script: string | undefined): string[] {
  if (!script) return ['test:smoke is missing']
  const problems: string[] = []
  if (!/--grep\s+@smoke\b/.test(script)) problems.push('missing --grep @smoke')
  if (!/--project=chromium\b/.test(script)) problems.push('missing --project=chromium')
  if (!/--retries=1\b/.test(script)) problems.push('missing --retries=1')
  if (/--pass-with-no-tests/.test(script)) problems.push('uses --pass-with-no-tests')
  for (const mask of MASKS) if (mask.test(script)) problems.push(`masks the exit code: ${mask}`)
  return problems
}

describe('package.json script contract', () => {
  it('[#227:REQ-023] defines every script the pipeline contract names', () => {
    expect(missingScripts(pkg)).toEqual([])
  })

  it('[#227:REQ-023] reports the missing script by name (mutated copy without test:smoke)', () => {
    const copy: Pkg = { ...pkg, scripts: { ...pkg.scripts } }
    delete copy.scripts['test:smoke']
    expect(missingScripts(copy)).toEqual(['test:smoke'])
  })
})

describe('test:smoke', () => {
  it('[#227:REQ-001] runs only @smoke tests, in chromium only, with at most one retry, and no masking', () => {
    expect(smokeScriptProblems(pkg.scripts['test:smoke'])).toEqual([])
  })

  it('[#227:REQ-001] does not swallow Playwright`s "no tests found" exit', () => {
    expect(pkg.scripts['test:smoke']).toBeDefined()
    expect(pkg.scripts['test:smoke']).not.toMatch(/--pass-with-no-tests/)
  })

  it('[#227:REQ-001] installs Chromium before running (pretest:smoke)', () => {
    expect(pkg.scripts['pretest:smoke']).toMatch(/playwright install chromium/)
  })

  const base = 'playwright test --grep @smoke --project=chromium --retries=1'
  it('[#227:REQ-001] accepts the intended script', () => {
    expect(smokeScriptProblems(base)).toEqual([])
  })

  it.each([
    ['--grep removed', 'playwright test --project=chromium --retries=1'],
    ['--project removed', 'playwright test --grep @smoke --retries=1'],
    ['--retries removed', 'playwright test --grep @smoke --project=chromium'],
    ['--pass-with-no-tests added', `${base} --pass-with-no-tests`],
    ['|| true', `${base} || true`],
    ['; exit 0', `${base}; exit 0`],
    ['&& true', `${base} && true`],
    ['|| exit 0', `${base} || exit 0`],
    ['|| :', `${base} || :`],
  ])('[#227:REQ-001] rejects a mutated script: %s', (_label, script) => {
    expect(smokeScriptProblems(script).length).toBeGreaterThan(0)
  })
})

describe('other scripts', () => {
  it('[#227:REQ-007] pretest:e2e installs chromium, firefox and webkit', () => {
    const s = pkg.scripts['pretest:e2e'] ?? ''
    expect(s).toMatch(/playwright install/)
    for (const engine of ['chromium', 'firefox', 'webkit']) expect(s).toContain(engine)
  })

  it('[#227:REQ-013] test:perf runs scripts/perf.mjs and package.json carries no budget numbers', () => {
    expect(pkg.scripts['test:perf']).toMatch(/scripts\/perf\.mjs/)
    expect(pkg.scripts['pretest:perf']).toMatch(/playwright install chromium/)
    const config = JSON.parse(
      fs.readFileSync(path.join(root, '.waypoint/config.json'), 'utf8')
    ) as { performance: { score: number; bundleKb: number } }
    const perfScripts = ['test:perf', 'pretest:perf'].map((n) => pkg.scripts[n] ?? '').join(' ')
    expect(perfScripts).not.toContain(String(config.performance.score))
    expect(perfScripts).not.toContain(String(config.performance.bundleKb))
  })

  it('[#227:REQ-019] test:mutation runs stryker run', () => {
    expect(pkg.scripts['test:mutation']).toMatch(/\bstryker run\b/)
  })

  it('[#227:REQ-022] fast-check is a devDependency', () => {
    const dev = pkg.devDependencies as Record<string, string>
    expect(dev['fast-check']).toBeDefined()
  })
})
