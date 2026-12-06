import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

// Integrated: runs the real scripts/perf.mjs as a subprocess against real files and real zlib
// (workflow-required-test-coverage, #227). The Lighthouse leg is not covered here (needs a real
// browser; verified by the CI `performance` job and the implementer's recorded first run).

const root = path.resolve(__dirname, '../../..')
const script = path.join(root, 'scripts/perf.mjs')
const realConfigPath = path.join(root, '.waypoint/config.json')
const realConfig = JSON.parse(fs.readFileSync(realConfigPath, 'utf8')) as {
  performance: { score: number; bundleKb: number }
}

const made: string[] = []
function tmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  made.push(dir)
  return dir
}
afterAll(() => {
  for (const d of made) fs.rmSync(d, { recursive: true, force: true })
})

function run(args: string[]) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' })
  return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

function writeConfig(performance: unknown): string {
  const dir = tmp('perf-cfg-')
  const file = path.join(dir, 'config.json')
  fs.writeFileSync(file, JSON.stringify(performance === undefined ? {} : { performance }))
  return file
}

function writeDist(files: Record<string, string>): string {
  const dir = tmp('perf-dist-')
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content)
  }
  return dir
}

function expectedKb(dist: string): number {
  const assets = path.join(dist, 'assets')
  let bytes = 0
  for (const name of fs.readdirSync(assets)) {
    if (/\.(js|css)$/.test(name))
      bytes += zlib.gzipSync(fs.readFileSync(path.join(assets, name))).length
  }
  return bytes / 1024
}

const bundleLine = (out: string) => /^BUNDLE_KB: (\d+\.\d)$/m.exec(out)

const fixtureFiles = {
  'assets/index-a1b2.js': 'const answer = 42;\n'.repeat(400) + 'export default answer;',
  'assets/style-c3d4.css': '.task { color: #123456; }\n'.repeat(300),
  'assets/index-a1b2.js.map': '{"version":3}'.repeat(500),
  'sw.js': 'self.skipWaiting();'.repeat(100),
  'index.html': '<html></html>',
}

describe('scripts/perf.mjs --bundle-only (fixture dist)', () => {
  it('[#227:REQ-014] [#227:REQ-017] prints BUNDLE_KB matching an independent gzip computation', () => {
    const dist = writeDist(fixtureFiles)
    const cfg = writeConfig({ score: 90, bundleKb: 80 })
    const r = run(['--bundle-only', '--dist', dist, '--config', cfg])
    expect(r.code).toBe(0)
    const m = bundleLine(r.stdout)
    expect(m).not.toBeNull()
    expect(Math.abs(Number(m![1]) - expectedKb(dist))).toBeLessThanOrEqual(0.1)
  })

  it('[#227:REQ-013] exits 0 when the bundle is exactly at the budget', () => {
    const dist = writeDist(fixtureFiles)
    const cfg = writeConfig({ score: 90, bundleKb: expectedKb(dist) })
    expect(run(['--bundle-only', '--dist', dist, '--config', cfg]).code).toBe(0)
  })

  it('[#227:REQ-013] exits non-zero one step over the budget, and still prints BUNDLE_KB', () => {
    const dist = writeDist(fixtureFiles)
    const cfg = writeConfig({ score: 90, bundleKb: expectedKb(dist) - 0.1 })
    const r = run(['--bundle-only', '--dist', dist, '--config', cfg])
    expect(r.code).not.toBe(0)
    expect(bundleLine(r.stdout)).not.toBeNull()
  })

  it('[#227:REQ-013] exits non-zero naming performance when the config has no performance key, printing no figures', () => {
    const dist = writeDist(fixtureFiles)
    const r = run(['--bundle-only', '--dist', dist, '--config', writeConfig(undefined)])
    expect(r.code).not.toBe(0)
    expect(r.stderr).toMatch(/performance/)
    expect(r.stdout).not.toMatch(/^(PERF_SCORE|BUNDLE_KB):/m)
  })

  it('[#227:REQ-013] exits non-zero naming performance.score when the score is non-numeric, with no fallback default', () => {
    const dist = writeDist(fixtureFiles)
    const r = run([
      '--bundle-only',
      '--dist',
      dist,
      '--config',
      writeConfig({ score: 'high', bundleKb: 80 }),
    ])
    expect(r.code).not.toBe(0)
    expect(r.stderr).toMatch(/performance\.score/)
    expect(r.stdout).not.toMatch(/^(PERF_SCORE|BUNDLE_KB):/m)
  })

  it('[#227:REQ-014] exits non-zero, never printing BUNDLE_KB: 0.0, for an empty dist/assets', () => {
    const dist = tmp('perf-empty-')
    fs.mkdirSync(path.join(dist, 'assets'))
    const r = run([
      '--bundle-only',
      '--dist',
      dist,
      '--config',
      writeConfig({ score: 90, bundleKb: 80 }),
    ])
    expect(r.code).not.toBe(0)
    expect(r.stdout).not.toMatch(/^BUNDLE_KB:/m)
  })

  it('[#227:REQ-014] exits non-zero for a dist with no assets directory', () => {
    const dist = writeDist({ 'index.html': '<html></html>' })
    const r = run([
      '--bundle-only',
      '--dist',
      dist,
      '--config',
      writeConfig({ score: 90, bundleKb: 80 }),
    ])
    expect(r.code).not.toBe(0)
    expect(r.stdout).not.toMatch(/^BUNDLE_KB:/m)
  })

  it('[#227:REQ-014] [#227:RISK-04] exits non-zero, saying the build is instrumented, when a counted file has __coverage__', () => {
    const dist = writeDist({
      'assets/index-a1b2.js': 'var c = window.__coverage__ || {};',
    })
    const r = run([
      '--bundle-only',
      '--dist',
      dist,
      '--config',
      writeConfig({ score: 90, bundleKb: 80 }),
    ])
    expect(r.code).not.toBe(0)
    expect(r.stderr + r.stdout).toMatch(/instrumented/i)
    expect(r.stdout).not.toMatch(/^BUNDLE_KB:/m)
  })
})

describe('scripts/perf.mjs --bundle-only (real production build)', () => {
  let outDir = ''

  beforeAll(() => {
    outDir = tmp('perf-real-build-')
    const env = { ...process.env }
    delete env.COVERAGE
    delete env.GITHUB_PAGES
    const r = spawnSync('npx', ['vite', 'build', '--outDir', outDir, '--emptyOutDir'], {
      cwd: root,
      env,
      shell: true,
      encoding: 'utf8',
    })
    if (r.status !== 0) throw new Error(`vite build failed:\n${r.stdout}\n${r.stderr}`)
  }, 180_000)

  it('[#227:REQ-014] [#227:RISK-04] matches an independent gzip recomputation and is below the real budget', () => {
    const r = run(['--bundle-only', '--dist', outDir, '--config', realConfigPath])
    expect(r.code).toBe(0)
    const m = bundleLine(r.stdout)
    expect(m).not.toBeNull()
    const printed = Number(m![1])
    expect(Math.abs(printed - expectedKb(outDir))).toBeLessThanOrEqual(0.1)
    expect(printed).toBeLessThanOrEqual(realConfig.performance.bundleKb)
    expect(printed).toBeGreaterThan(0)
  })
})
