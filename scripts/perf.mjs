// `npm run test:perf`: gzipped bundle size and Lighthouse performance score, gated against
// the budgets in .waypoint/config.json (never defaulted, never duplicated here).
// Prints `BUNDLE_KB: <x.x>` then `PERF_SCORE: <x.x>` before the budget verdict.
// Flags: --config <path>, --dist <dir>, --bundle-only (skip build and Lighthouse; used by tests).
import fs from 'node:fs'
import net from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import {
  readBudgets,
  measureBundle,
  formatKb,
  scoreFromLhr,
  lowestMedian,
  formatScore,
  evaluateBudgets,
} from './lib/perf.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function arg(name, fallback) {
  const i = process.argv.indexOf(name)
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

function fail(message) {
  console.error(`perf: ${message}`)
  process.exit(1)
}

// The preview must always serve from `/` and the build must never be instrumented.
delete process.env.COVERAGE
delete process.env.GITHUB_PAGES

const configPath = path.resolve(arg('--config', path.join(root, '.waypoint/config.json')))
const distDir = path.resolve(arg('--dist', path.join(root, 'dist')))
const bundleOnly = process.argv.includes('--bundle-only')

let budgets
try {
  budgets = readBudgets(JSON.parse(fs.readFileSync(configPath, 'utf8')))
} catch (err) {
  fail(`cannot read budgets from ${configPath}: ${err.message}`)
}

if (!bundleOnly) {
  const build = spawnSync('npm run build', {
    cwd: root,
    shell: true,
    stdio: 'inherit',
    env: process.env,
  })
  if (build.status !== 0) fail('npm run build failed')
}

let bundleKb
try {
  bundleKb = measureBundle(distDir, {
    existsSync: fs.existsSync,
    readdirSync: (p) => fs.readdirSync(p),
    readFileSync: (p) => fs.readFileSync(p),
  }).kb
} catch (err) {
  fail(err.message)
}
console.log(`BUNDLE_KB: ${formatKb(bundleKb)}`)

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

async function waitForReady(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url)
      if (res.status === 200) return
    } catch {
      // not ready yet
    }
    await sleep(500)
  }
  throw new Error(`preview server did not become ready at ${url} within ${timeoutMs / 1000}s`)
}

const LIGHTHOUSE_TIMEOUT_MS = 5 * 60 * 1000

function killTree(child) {
  try {
    if (process.platform === 'win32') {
      spawnSync(`taskkill /pid ${child.pid} /T /F`, { shell: true, stdio: 'ignore' })
    } else {
      process.kill(-child.pid, 'SIGKILL')
    }
  } catch {
    child.kill('SIGKILL')
  }
}

function runLighthouse(command, env, timeoutMs = LIGHTHOUSE_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      cwd: root,
      shell: true,
      stdio: 'inherit',
      env,
      detached: process.platform !== 'win32',
    })
    const timer = setTimeout(() => {
      killTree(child)
      reject(new Error(`Lighthouse collection timed out after ${timeoutMs / 1000}s`))
    }, timeoutMs)
    child.once('error', (err) => {
      clearTimeout(timer)
      reject(new Error(`Lighthouse collection failed to start: ${err.message}`))
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error('Lighthouse collection failed (is Chrome installed?)'))
    })
  })
}

async function measureScore() {
  const { preview } = await import('vite')
  const { chromium } = await import('playwright')
  const port = await freePort()
  const server = await preview({
    root,
    preview: { port, strictPort: true, host: '127.0.0.1' },
  })
  try {
    const url = `http://127.0.0.1:${port}/`
    await waitForReady(url)
    const env = { ...process.env }
    if (!env.CHROME_PATH) env.CHROME_PATH = chromium.executablePath()
    const outDir = path.join(root, '.lighthouseci')
    fs.rmSync(outDir, { recursive: true, force: true })
    // Asynchronous on purpose: spawnSync would block the event loop that serves the
    // in-process preview server, deadlocking Lighthouse against it.
    await runLighthouse(`npx lhci collect --url=${url} --config=lighthouserc.cjs`, env)
    const files = fs.existsSync(outDir)
      ? fs.readdirSync(outDir).filter((f) => /^lhr-.*\.json$/.test(f))
      : []
    if (files.length !== 3) {
      throw new Error(`expected 3 Lighthouse runs, found ${files.length}`)
    }
    const scores = files.map((f) =>
      scoreFromLhr(JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')))
    )
    return lowestMedian([scores])
  } finally {
    await server.close()
  }
}

let score
if (!bundleOnly) {
  try {
    score = await measureScore()
  } catch (err) {
    fail(`Lighthouse measurement failed: ${err.message}`)
  }
  console.log(`PERF_SCORE: ${formatScore(score)}`)
}

const verdict = evaluateBudgets({ score: score ?? Number.POSITIVE_INFINITY, bundleKb }, budgets)
if (!verdict.ok) {
  for (const f of verdict.failures) console.error(`perf: ${f}`)
  process.exit(1)
}
// Vite's preview server can keep handles open; exit explicitly once measured.
process.exit(0)
