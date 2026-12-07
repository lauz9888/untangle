import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// Integrated: guards over the Storybook visual-regression workflows/config (tracking #241).
// Checkers also run on mutated copies so a weakened guard cannot pass silently.

const root = path.resolve(__dirname, '../../..')
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8')
const ci = read('.github/workflows/ci.yml')
const baselinesPath = '.github/workflows/storybook-visual-baselines.yml'
const baselines = fs.existsSync(path.join(root, baselinesPath)) ? read(baselinesPath) : ''
const lock = JSON.parse(read('package-lock.json')) as {
  packages: Record<string, { version: string }>
}
const config = read('vitest.storybook.config.ts')

const JOB_HEADER = /^ {2}([A-Za-z0-9_-]+):\s*$/gm
function jobBlock(text: string, id: string): string | null {
  const headers = [...text.matchAll(JOB_HEADER)]
  const at = headers.findIndex((h) => h[1] === id)
  if (at === -1) return null
  const start = headers[at]!.index!
  const end = headers[at + 1]?.index ?? text.length
  return text.slice(start, end)
}

function imageTags(text: string): string[] {
  return [...text.matchAll(/mcr\.microsoft\.com\/playwright:v([0-9.]+)-noble/g)].map((m) => m[1]!)
}

function tagProblems(text: string): string[] {
  const tags = imageTags(text)
  if (tags.length === 0) return ['no pinned playwright image']
  const want = [
    lock.packages['node_modules/@playwright/test']!.version,
    lock.packages['node_modules/playwright']!.version,
  ]
  return tags.flatMap((t) => want.filter((w) => w !== t).map((w) => `tag ${t} != installed ${w}`))
}

function visualJobProblems(text: string): string[] {
  const job = jobBlock(text, 'storybook-visual')
  if (!job) return ['storybook-visual job missing']
  const p: string[] = []
  if (!/^\s+container:/m.test(job)) p.push('no container')
  if (!/UNTANGLE_VISUAL:\s*compare/.test(job)) p.push('UNTANGLE_VISUAL: compare not set')
  if (!/npm run test:storybook:visual\b/.test(job)) p.push('does not run test:storybook:visual')
  if (!/if:\s*failure\(\)/.test(job)) p.push('upload not if: failure()')
  if (!/name:\s*storybook-visual-diffs\s*$/m.test(job)) p.push('artifact name wrong')
  // [regression #256] .vitest-attachments/ is a hidden dir; upload-artifact@v4 skips it by default.
  if (!/include-hidden-files:\s*true\s*$/m.test(job)) p.push('include-hidden-files: true missing')
  if (/continue-on-error/.test(job)) p.push('continue-on-error')
  if (/retry|--retries/.test(job)) p.push('retry configured')
  if (/playwright install/.test(job)) p.push('playwright install step')
  if (!/node-version:\s*20\b/.test(job)) p.push('not node 20')
  return p
}

describe('pinned Playwright image (REQ-007)', () => {
  it('[#241:REQ-007] ci.yml tags equal the installed @playwright/test and playwright versions', () => {
    expect(tagProblems(ci)).toEqual([])
  })

  it('[#241:REQ-007] baselines workflow tags equal the installed versions', () => {
    expect(tagProblems(baselines)).toEqual([])
  })

  it('[#241:REQ-007] a bumped tag is detected', () => {
    expect(
      tagProblems(ci.replace(/playwright:v[0-9.]+-noble/g, 'playwright:v9.9.9-noble'))
    ).not.toEqual([])
  })
})

describe('ci.yml storybook-visual job (REQ-013..016, 018)', () => {
  it('[#241:REQ-013][#241:REQ-014][#241:REQ-015][#241:REQ-016][#241:REQ-018] has no problems', () => {
    expect(visualJobProblems(ci)).toEqual([])
  })

  it('[#241:REQ-016] mutated copies are each rejected', () => {
    expect(
      visualJobProblems(ci.replace(/^ {2}storybook-visual:/m, '  storybook-visual-x:'))
    ).not.toEqual([])
    expect(visualJobProblems(ci.replace(/storybook-visual-diffs/g, 'diffs'))).not.toEqual([])
    expect(visualJobProblems(ci.replace(/if:\s*failure\(\)/g, 'if: always()'))).not.toEqual([])
    expect(visualJobProblems(ci.replace(/UNTANGLE_VISUAL:\s*compare/g, 'X: 1'))).not.toEqual([])
  })

  it('[regression #256] include-hidden-files removed or false is rejected', () => {
    expect(visualJobProblems(ci)).toEqual([])
    expect(
      visualJobProblems(ci.replace(/^[ \t]*include-hidden-files:\s*true[ \t]*\r?\n/m, ''))
    ).not.toEqual([])
    expect(
      visualJobProblems(ci.replace(/include-hidden-files:\s*true/, 'include-hidden-files: false'))
    ).not.toEqual([])
  })

  it('[#241:REQ-009] storybook-tests job is unchanged: no container, no signal', () => {
    const job = jobBlock(ci, 'storybook-tests')!
    expect(job).not.toMatch(/container:/)
    expect(job).not.toMatch(/UNTANGLE_VISUAL/)
    expect(job).toMatch(/npm run build-storybook/)
    expect(job).toMatch(/npm run test:storybook\s*$/m)
    expect(job).toMatch(/npm run test:storybook:interactive/)
  })
})

describe('storybook-visual-baselines.yml (REQ-010, REQ-021)', () => {
  it('[#241:REQ-010] exists with workflow_dispatch and push triggers', () => {
    expect(baselines).not.toBe('')
    expect(baselines).toMatch(/workflow_dispatch:/)
    expect(baselines).toMatch(/^\s+push:/m)
  })

  it('[#241:REQ-010][#241:REQ-021] permissions contents: read, no secrets, no commit/push', () => {
    expect(baselines).toMatch(/permissions:\s*\r?\n\s+contents:\s*read/)
    expect(baselines).not.toMatch(/secrets\./)
    expect(baselines).not.toMatch(/git (push|commit)/)
  })

  it('[#241:REQ-021] no workflow inputs interpolated in run: lines; head_commit.message only on if: lines', () => {
    const lines = baselines.split(/\r?\n/)
    for (const l of lines) {
      if (/^\s*(-\s*)?run:/.test(l)) expect(l).not.toMatch(/inputs\.|github\.event\.inputs/)
      if (/head_commit\.message/.test(l)) expect(l).toMatch(/^\s*if:/)
    }
  })

  it('[#241:REQ-010] uploads storybook-visual-baselines as the last step with if-no-files-found: error', () => {
    expect(baselines).toMatch(/name:\s*storybook-visual-baselines/)
    expect(baselines).toMatch(/if-no-files-found:\s*error/)
    const uploadAt = baselines.indexOf('upload-artifact')
    expect(uploadAt).toBeGreaterThan(-1)
    expect(baselines.slice(uploadAt)).not.toMatch(/^\s+-\s+(name|uses|run):/m)
    expect(baselines).not.toMatch(/if:\s*(always|failure)\(\)/)
  })

  it('[#241:REQ-010] has no top-level concurrency; render job uses cancel-in-progress: false', () => {
    expect(baselines).not.toMatch(/^concurrency:/m)
    const render = jobBlock(baselines, 'render')
    expect(render).not.toBeNull()
    expect(render).toMatch(/concurrency:/)
    expect(render).toMatch(/cancel-in-progress:\s*false/)
  })

  it('[#241:REQ-021] actions pinned to the same major tags as existing workflows', () => {
    for (const m of baselines.matchAll(/uses:\s*(\S+)/g)) {
      expect(m[1]).toMatch(/^actions\/(checkout|setup-node|upload-artifact)@v4$/)
    }
  })
})

describe('tolerance and determinism guards', () => {
  it('[#241:REQ-004] allowedMismatchedPixels: 50 appears exactly once in the config', () => {
    expect(config.match(/allowedMismatchedPixels:\s*50(?!\d)/g) ?? []).toHaveLength(1)
  })

  it('[#241:REQ-004] no allowedMismatchedPixelRatio in the config or any story', () => {
    expect(config).not.toMatch(/allowedMismatchedPixelRatio/)
    const dir = path.join(root, 'src/components')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.stories.ts'))) {
      expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(
        /allowedMismatchedPixelRatio/
      )
    }
  })

  it('[#241:REQ-004] no other tolerance override (threshold, includeAA) so pixelmatch defaults stay', () => {
    expect(config).not.toMatch(/\bthreshold\b/)
    expect(config).not.toMatch(/\bincludeAA\b/)
  })

  it('[#241:REQ-018] config sets no retry', () => {
    expect(config).not.toMatch(/\bretry\b/)
  })

  it('[#241:REQ-003] stories contain no Date/random/locale-dependent calls', () => {
    const dir = path.join(root, 'src/components')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.stories.ts'))) {
      const text = fs.readFileSync(path.join(dir, f), 'utf8')
      expect(text, f).not.toMatch(/new Date\(|Date\.now|Math\.random|toLocale/)
    }
  })

  it('[#241:REQ-003] reduced motion emulated globally and the signal is defined', () => {
    expect(config).toMatch(/reducedMotion:\s*'reduce'/)
    expect(config).toMatch(/__UNTANGLE_VISUAL__/)
  })

  it('[#241:REQ-015] package.json has test:storybook:visual with no pretest hook', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
    expect(pkg.scripts['test:storybook:visual']).toMatch(
      /vitest run --config vitest\.storybook\.config\.ts/
    )
    expect(pkg.scripts['pretest:storybook:visual']).toBeUndefined()
  })

  it('[#241:REQ-006] baseline directories and local-platform images are ignored by tooling', () => {
    expect(read('.gitignore')).toMatch(/\.vitest-attachments\//)
    expect(read('.gitignore')).toMatch(/\*-win32\.png/)
    expect(read('.prettierignore')).toMatch(/__screenshots__/)
  })
})
