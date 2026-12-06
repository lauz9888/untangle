// Pure measurement helpers behind `npm run test:perf` (see scripts/perf.mjs and ADR 0010).
// No I/O except through the injected `deps` of measureBundle. Budgets are never defaulted here.
import { gzipSync } from 'node:zlib'

/** Reads the performance budgets from a parsed .waypoint/config.json. No defaults. */
export function readBudgets(config) {
  const perf = config && typeof config === 'object' ? config.performance : undefined
  if (perf === undefined || perf === null || typeof perf !== 'object') {
    throw new Error(
      'Missing "performance" key in config (expected performance.score and performance.bundleKb)'
    )
  }
  if (typeof perf.score !== 'number' || !Number.isFinite(perf.score)) {
    throw new Error('Config key performance.score is missing or not a number')
  }
  if (typeof perf.bundleKb !== 'number' || !Number.isFinite(perf.bundleKb)) {
    throw new Error('Config key performance.bundleKb is missing or not a number')
  }
  return { score: perf.score, bundleKb: perf.bundleKb }
}

/** True for .js/.css files under assets/ (source maps and root files such as sw.js are not counted). */
export function isCountedAsset(relPath) {
  const p = relPath.replaceAll('\\', '/')
  return p.startsWith('assets/') && /\.(js|css)$/.test(p)
}

export function containsCoverageMarker(text) {
  return text.includes('__coverage__')
}

export function bytesToKb(bytes) {
  return bytes / 1024
}

export function formatKb(kb) {
  return kb.toFixed(1)
}

/** Sums the gzipped byte length of each buffer. `gzip` is injectable for isolated tests. */
export function sumGzipBytes(buffers, gzip = gzipSync) {
  let total = 0
  for (const b of buffers) total += gzip(b).length
  return total
}

export function median(values) {
  if (values.length === 0) throw new Error('median of an empty list')
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Lighthouse performance category score (0..1) as a 0..100 number; throws when absent or null. */
export function scoreFromLhr(lhr) {
  const score = lhr?.categories?.performance?.score
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    throw new Error('Lighthouse run returned no performance score')
  }
  return score * 100
}

/** Minimum over pages of each page's median run score. */
export function lowestMedian(perPageScores) {
  if (perPageScores.length === 0) throw new Error('lowestMedian of an empty list of pages')
  return Math.min(...perPageScores.map((runs) => median(runs)))
}

export function formatScore(x) {
  return x.toFixed(1)
}

/** Compares unrounded values: score is a floor, bundle a ceiling; exactly at budget passes. */
export function evaluateBudgets({ score, bundleKb }, budgets) {
  const failures = []
  if (score < budgets.score) {
    failures.push(`PERF_SCORE ${score} is below the budget floor of ${budgets.score}`)
  }
  if (bundleKb > budgets.bundleKb) {
    failures.push(`BUNDLE_KB ${bundleKb} is above the budget ceiling of ${budgets.bundleKb}`)
  }
  return { ok: failures.length === 0, failures }
}

/**
 * Gzipped size of the .js/.css files under `<distDir>/assets`.
 * deps: { existsSync, readdirSync (names), readFileSync (Buffer), gzip? }.
 */
export function measureBundle(distDir, deps) {
  const gzip = deps.gzip ?? gzipSync
  const base = distDir.replaceAll('\\', '/').replace(/\/+$/, '')
  const assetsDir = `${base}/assets`
  if (!deps.existsSync(assetsDir)) {
    throw new Error(`No dist/assets directory found at ${assetsDir}; run the build first`)
  }
  const names = deps.readdirSync(assetsDir).filter((n) => isCountedAsset(`assets/${n}`))
  if (!names.some((n) => n.endsWith('.js'))) {
    throw new Error(`dist/assets at ${assetsDir} contains no .js file; refusing to report 0.0 KB`)
  }
  const buffers = []
  for (const name of names) {
    const buf = deps.readFileSync(`${assetsDir}/${name}`)
    if (containsCoverageMarker(buf.toString('utf8'))) {
      throw new Error(
        `dist/assets/${name} contains __coverage__: the build is instrumented; run the normal build (without COVERAGE=true)`
      )
    }
    buffers.push(buf)
  }
  return { kb: bytesToKb(sumGzipBytes(buffers, gzip)), files: names }
}
