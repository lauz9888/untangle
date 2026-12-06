import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// Integrated: reads .github/workflows/{ci,cd}.yml as text, in the style of
// tests/unit/coverage-merge/ci-workflow.test.ts (workflow-required-test-coverage, #227).
// Checker functions are also run on mutated copies so a weakened guard cannot pass silently.

const root = path.resolve(__dirname, '../../..')
const ci = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8')
const cd = fs.readFileSync(path.join(root, '.github/workflows/cd.yml'), 'utf8')
const config = JSON.parse(fs.readFileSync(path.join(root, '.waypoint/config.json'), 'utf8')) as {
  performance: { score: number; bundleKb: number }
  [k: string]: unknown
}

const JOB_HEADER = /^ {2}([A-Za-z0-9_-]+):\s*$/gm

/** The text of one job (header line included), or null when the job does not exist. */
function jobBlock(text: string, id: string): string | null {
  const headers = [...text.matchAll(JOB_HEADER)]
  const at = headers.findIndex((h) => h[1] === id)
  if (at === -1) return null
  const start = headers[at]!.index!
  const end = headers[at + 1]?.index ?? text.length
  return text.slice(start, end)
}

function jobIds(text: string): string[] {
  const jobsAt = text.search(/^jobs:\s*$/m)
  return [...text.slice(jobsAt).matchAll(JOB_HEADER)].map((m) => m[1]!)
}

function needsOf(block: string): string[] {
  const inline = /^\s+needs:\s*\[([^\]]*)\]/m.exec(block)
  if (inline) return inline[1]!.split(',').map((s) => s.trim())
  const single = /^\s+needs:\s*([A-Za-z0-9_-]+)\s*$/m.exec(block)
  if (single) return [single[1]!]
  const list = /^\s+needs:\s*\r?\n((?:\s+-\s*[A-Za-z0-9_-]+\s*\r?\n?)+)/m.exec(block)
  return list ? [...list[1]!.matchAll(/-\s*([A-Za-z0-9_-]+)/g)].map((m) => m[1]!) : []
}

function smokeJobProblems(text: string): string[] {
  const job = jobBlock(text, 'smoke')
  if (!job) return ['smoke job missing']
  const problems: string[] = []
  const name = /^\s+name:\s*(.+)$/m.exec(job)?.[1] ?? ''
  if (!/smoke/i.test(name)) problems.push('display name lacks "smoke"')
  if (!needsOf(job).includes('deploy')) problems.push('needs: deploy missing')
  if (!/npm run test:smoke\b/.test(job)) problems.push('does not run npm run test:smoke')
  if (!/BASE_URL:\s*\$\{\{\s*needs\.deploy\.outputs\.page_url\s*\}\}/.test(job)) {
    problems.push('BASE_URL not set from needs.deploy.outputs.page_url')
  }
  if (!/playwright install[^\n]*chromium/.test(job)) problems.push('does not install chromium')
  if (/continue-on-error/.test(job)) problems.push('continue-on-error masks failure')
  for (const id of jobIds(text)) {
    if (id !== 'smoke' && needsOf(jobBlock(text, id)!).includes('smoke')) {
      problems.push(`job ${id} needs smoke`)
    }
  }
  return problems
}

function performanceJobProblems(
  text: string,
  budgets: { score: number; bundleKb: number }
): string[] {
  const job = jobBlock(text, 'performance')
  if (!job) return ['performance job missing']
  const problems: string[] = []
  if (!/npm run test:perf\b/.test(job)) problems.push('does not run npm run test:perf')
  if (
    !/PERF_SCORE_THRESHOLD=\$\(node -p "require\('\.\/\.waypoint\/config\.json'\)\.performance\.score"\)/.test(
      job
    )
  ) {
    problems.push('PERF_SCORE_THRESHOLD not read from config performance.score')
  }
  if (
    !/BUNDLE_KB_BUDGET=\$\(node -p "require\('\.\/\.waypoint\/config\.json'\)\.performance\.bundleKb"\)/.test(
      job
    )
  ) {
    problems.push('BUNDLE_KB_BUDGET not read from config performance.bundleKb')
  }
  if (/continue-on-error/.test(job)) problems.push('continue-on-error masks failure')
  if (/(PERF_SCORE_THRESHOLD|BUNDLE_KB_BUDGET):\s*['"]?\d/.test(job)) {
    problems.push('budget hard-coded in env')
  }
  for (const n of [budgets.score, budgets.bundleKb]) {
    if (new RegExp(`(^|[^\\w.])${n}([^\\w.]|$)`).test(job)) {
      problems.push(`literal budget number ${n} appears in the job`)
    }
  }
  return problems
}

describe('cd.yml', () => {
  it('[#227:REQ-003] [#227:REQ-024] has a conforming smoke job that nothing depends on', () => {
    expect(smokeJobProblems(cd)).toEqual([])
  })

  it('[#227:REQ-004] keeps build, deploy, smoke-check, pwa-check and e2e-live under their ids', () => {
    const ids = jobIds(cd)
    for (const id of ['build', 'deploy', 'smoke-check', 'pwa-check', 'e2e-live']) {
      expect(ids).toContain(id)
    }
  })

  it('[#227:REQ-004] e2e-live installs all three engines with system libraries and sets BASE_URL from the deploy URL', () => {
    const job = jobBlock(cd, 'e2e-live')!
    expect(job).toMatch(/npx playwright install --with-deps chromium firefox webkit/)
    expect(job).toMatch(/BASE_URL:\s*\$\{\{\s*needs\.deploy\.outputs\.page_url\s*\}\}/)
  })

  describe('checker mutations', () => {
    const smoke = jobBlock(cd, 'smoke') ?? ''
    const without = (text: string) => cd.replace(smoke, text)

    it.each([
      ['job removed', () => cd.replace(smoke, '')],
      ['needs removed', () => without(smoke.replace(/^\s+needs:.*$/m, ''))],
      ['continue-on-error added', () => without(smoke + '    continue-on-error: true\n')],
      ['BASE_URL removed', () => without(smoke.replace(/BASE_URL:.*$/m, ''))],
      ['test:smoke renamed', () => without(smoke.replace('test:smoke', 'test:e2e'))],
      [
        'another job needs smoke',
        () => cd.replace(/(\n {2}pwa-check:[\s\S]*?needs:) deploy/, '$1 smoke'),
      ],
    ])('[#227:REQ-024] the smoke checker rejects: %s', (_label, mutate) => {
      expect(smokeJobProblems(mutate()).length).toBeGreaterThan(0)
    })
  })
})

describe('ci.yml', () => {
  it('[#227:REQ-007] [#227:REQ-024] e2e-tests installs every engine with deps before running the matrix', () => {
    const job = jobBlock(ci, 'e2e-tests')!
    expect(job).toBeTruthy()
    const install = job.indexOf('npx playwright install --with-deps chromium firefox webkit')
    expect(install).toBeGreaterThan(-1)
    expect(install).toBeLessThan(job.indexOf('npm run test:e2e'))
  })

  it.each(['coverage-merge', 'storybook-tests'])(
    '[#227:REQ-007] %s stays apt-free and Chromium-only',
    (id) => {
      const job = jobBlock(ci, id)!
      expect(job).toBeTruthy()
      // Comments may explain the apt-free choice; only executable lines count.
      const code = job
        .split(/\r?\n/)
        .filter((l) => !l.trim().startsWith('#'))
        .join('\n')
      expect(code).not.toMatch(/--with-deps/)
      expect(code).not.toMatch(/firefox|webkit/)
    }
  )

  it('[#227:REQ-016] [#227:REQ-024] has a conforming performance job reading both budgets from config', () => {
    expect(performanceJobProblems(ci, config.performance)).toEqual([])
  })

  describe('checker mutations', () => {
    const perf = jobBlock(ci, 'performance') ?? ''
    const swap = (text: string) => ci.replace(perf, text)

    it.each([
      ['job removed', () => ci.replace(perf, '')],
      ['test:perf not run', () => swap(perf.replace('npm run test:perf', 'npm run test:unit'))],
      [
        'budget hard-coded in env',
        () => swap(perf + '        env:\n          PERF_SCORE_THRESHOLD: 90\n'),
      ],
      ['wrong config key', () => swap(perf.replace('.performance.score', '.performance.scoreX'))],
      ['continue-on-error added', () => swap(perf + '    continue-on-error: true\n')],
    ])('[#227:REQ-016] the performance checker rejects: %s', (_label, mutate) => {
      expect(performanceJobProblems(mutate(), config.performance).length).toBeGreaterThan(0)
    })
  })

  it('[#227:REQ-021] no ci.yml job runs test:mutation', () => {
    expect(ci).not.toMatch(/test:mutation|stryker/)
  })
})

describe('mutation is not a gate', () => {
  it('[#227:REQ-021] .waypoint/config.json carries no mutation threshold key', () => {
    expect(Object.keys(config).filter((k) => /mutation/i.test(k))).toEqual([])
    expect(JSON.stringify(config)).not.toMatch(/mutation/i)
  })
})
