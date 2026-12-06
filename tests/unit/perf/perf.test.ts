import { describe, it, expect } from 'vitest'
import {
  readBudgets,
  isCountedAsset,
  containsCoverageMarker,
  bytesToKb,
  formatKb,
  sumGzipBytes,
  median,
  scoreFromLhr,
  lowestMedian,
  formatScore,
  evaluateBudgets,
  measureBundle,
} from '../../../scripts/lib/perf.mjs'

// Pure measurement logic behind `npm run test:perf` (workflow-required-test-coverage, #227).
// Isolated: plain data and in-process doubles only, no real fs, zlib, browser or server.

const budgets = { score: 90, bundleKb: 80 }

describe('readBudgets', () => {
  it('[#227:REQ-013] returns both numbers from a valid config', () => {
    expect(readBudgets({ performance: { score: 90, bundleKb: 80 } })).toEqual({
      score: 90,
      bundleKb: 80,
    })
  })

  it('[#227:REQ-013] throws naming "performance" when the key is missing, with no default', () => {
    expect(() => readBudgets({})).toThrow(/performance/)
  })

  it('[#227:REQ-013] throws naming performance.score when the score is missing', () => {
    expect(() => readBudgets({ performance: { bundleKb: 80 } })).toThrow(/performance\.score/)
  })

  it('[#227:REQ-013] throws naming performance.bundleKb when it is a string', () => {
    expect(() => readBudgets({ performance: { score: 90, bundleKb: '80' } })).toThrow(
      /performance\.bundleKb/
    )
  })

  it.each([
    ['performance: null', { performance: null }],
    ['performance: a string', { performance: 'x' }],
    ['a null config', null],
    ['an undefined config', undefined],
  ])(
    '[#227:REQ-013] throws a message naming "performance" (not a raw TypeError) for %s',
    (_l, cfg) => {
      let error: unknown
      try {
        readBudgets(cfg as never)
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(Error)
      expect(error).not.toBeInstanceOf(TypeError)
      expect((error as Error).message).toMatch(/Missing "performance" key in config/)
    }
  )

  it('[#227:REQ-013] throws an Error naming performance (not a raw TypeError) for performance: []', () => {
    let error: unknown
    try {
      readBudgets({ performance: [] } as never)
    } catch (e) {
      error = e
    }
    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(TypeError)
    expect((error as Error).message).toMatch(/performance/)
  })

  it('[#227:REQ-013] names performance.score and performance.bundleKb in their exact messages', () => {
    expect(() => readBudgets({ performance: { bundleKb: 80 } })).toThrow(
      'Config key performance.score is missing or not a number'
    )
    expect(() => readBudgets({ performance: { score: 90 } })).toThrow(
      'Config key performance.bundleKb is missing or not a number'
    )
    expect(() => readBudgets({ performance: { score: Infinity, bundleKb: 80 } })).toThrow(
      /performance\.score/
    )
  })

  it('[#227:REQ-013] throws when the score is non-numeric', () => {
    expect(() => readBudgets({ performance: { score: 'high', bundleKb: 80 } })).toThrow(
      /performance\.score/
    )
  })
})

describe('median', () => {
  it('[#227:REQ-015] returns the middle of an odd count', () => {
    expect(median([3, 1, 2])).toBe(2)
  })

  it('[#227:REQ-017] returns the mean of the two middles for an even count', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })

  it('[#227:REQ-017] returns the only value of a single-element list', () => {
    expect(median([88.5])).toBe(88.5)
  })

  it('[#227:REQ-017] handles unsorted input without mutating it', () => {
    const input = [9, 1, 5]
    expect(median(input)).toBe(5)
    expect(input).toEqual([9, 1, 5])
  })

  it('[#227:REQ-015] throws on an empty list rather than returning NaN', () => {
    expect(() => median([])).toThrow('median of an empty list')
  })
})

describe('lowestMedian', () => {
  it('[#227:REQ-015] returns the median of the only page', () => {
    expect(lowestMedian([[90, 80, 100]])).toBe(90)
  })

  it('[#227:REQ-017] returns the lower of two per-page medians', () => {
    expect(
      lowestMedian([
        [95, 96, 97],
        [70, 71, 99],
      ])
    ).toBe(71)
  })

  it('[#227:REQ-015] throws on an empty list of pages', () => {
    expect(() => lowestMedian([])).toThrow('lowestMedian of an empty list of pages')
  })
})

describe('scoreFromLhr', () => {
  it('[#227:REQ-015] multiplies the performance category score by 100', () => {
    expect(scoreFromLhr({ categories: { performance: { score: 0.97 } } })).toBeCloseTo(97, 10)
  })

  it('[#227:REQ-015] throws on a null score, never returning 0', () => {
    expect(() => scoreFromLhr({ categories: { performance: { score: null } } })).toThrow(
      'Lighthouse run returned no performance score'
    )
  })

  it('[#227:REQ-015] throws when the performance category is absent', () => {
    expect(() => scoreFromLhr({ categories: {} })).toThrow(
      'Lighthouse run returned no performance score'
    )
  })

  it('[#227:REQ-015] throws on a NaN score', () => {
    expect(() => scoreFromLhr({ categories: { performance: { score: NaN } } })).toThrow(
      'Lighthouse run returned no performance score'
    )
  })
})

describe('formatScore', () => {
  it('[#227:REQ-017] prints one decimal place', () => {
    expect(formatScore(89.64)).toBe('89.6')
    expect(formatScore(90)).toBe('90.0')
  })
})

describe('bytesToKb / formatKb', () => {
  it('[#227:REQ-014] converts bytes to KB by dividing by 1024', () => {
    expect(bytesToKb(1024)).toBe(1)
    expect(bytesToKb(45568)).toBe(44.5)
    expect(bytesToKb(0)).toBe(0)
  })

  it('[#227:REQ-017] formats to one decimal place', () => {
    expect(formatKb(1)).toBe('1.0')
    expect(formatKb(44.5)).toBe('44.5')
    expect(formatKb(0)).toBe('0.0')
  })

  it('[#227:REQ-017] rounds around the half-step boundary', () => {
    expect(formatKb(0.04)).toBe('0.0')
    expect(formatKb(0.06)).toBe('0.1')
  })
})

describe('sumGzipBytes', () => {
  it('[#227:REQ-014] sums the injected gzip function`s output lengths', () => {
    const gzip = (b: Uint8Array) => b.subarray(0, 3)
    const total = sumGzipBytes([new Uint8Array(100), new Uint8Array(200)], gzip)
    expect(total).toBe(6)
  })

  it('[#227:REQ-014] returns 0 for an empty list', () => {
    expect(sumGzipBytes([], (b: Uint8Array) => b)).toBe(0)
  })
})

describe('isCountedAsset', () => {
  it.each(['assets/index-abc.js', 'assets/style.css', 'assets/nested/chunk-1.js'])(
    '[#227:REQ-014] counts %s',
    (p) => {
      expect(isCountedAsset(p)).toBe(true)
    }
  )

  it.each([
    'assets/index-abc.js.map',
    'assets/style.css.map',
    'sw.js',
    'workbox-1a2b3c.js',
    'manifest.webmanifest',
    'icon.svg',
    'assets/logo.png',
  ])('[#227:REQ-014] does not count %s', (p) => {
    expect(isCountedAsset(p)).toBe(false)
  })
})

describe('containsCoverageMarker', () => {
  it('[#227:REQ-014] is true when the text mentions __coverage__', () => {
    expect(containsCoverageMarker('var c=window.__coverage__||{}')).toBe(true)
  })

  it('[#227:REQ-014] is false for ordinary text', () => {
    expect(containsCoverageMarker('console.log("hello")')).toBe(false)
  })
})

describe('evaluateBudgets', () => {
  it('[#227:REQ-013] passes when both values are within budget', () => {
    expect(evaluateBudgets({ score: 95, bundleKb: 44.5 }, budgets)).toMatchObject({ ok: true })
  })

  it('[#227:REQ-013] passes a score exactly at the floor', () => {
    expect(evaluateBudgets({ score: 90, bundleKb: 10 }, budgets).ok).toBe(true)
  })

  it('[#227:REQ-017] fails a score one step below the floor', () => {
    const r = evaluateBudgets({ score: 89.9, bundleKb: 10 }, budgets)
    expect(r.ok).toBe(false)
    expect(r.failures).toEqual(['PERF_SCORE 89.9 is below the budget floor of 90'])
  })

  it('[#227:REQ-017] fails 89.6 on the unrounded value even though it displays near 90', () => {
    expect(evaluateBudgets({ score: 89.6, bundleKb: 10 }, budgets).ok).toBe(false)
    expect(evaluateBudgets({ score: 89.99, bundleKb: 10 }, budgets).ok).toBe(false)
  })

  it('[#227:REQ-017] passes a score one step above the floor', () => {
    expect(evaluateBudgets({ score: 90.4, bundleKb: 10 }, budgets).ok).toBe(true)
  })

  it('[#227:REQ-013] passes a bundle exactly at the ceiling', () => {
    expect(evaluateBudgets({ score: 95, bundleKb: 80 }, budgets).ok).toBe(true)
  })

  it('[#227:REQ-017] fails a bundle one step (0.1 KB) over the ceiling', () => {
    const r = evaluateBudgets({ score: 95, bundleKb: 80.1 }, budgets)
    expect(r.ok).toBe(false)
    expect(r.failures).toEqual(['BUNDLE_KB 80.1 is above the budget ceiling of 80'])
  })

  it('[#227:REQ-017] passes a bundle one step under the ceiling', () => {
    expect(evaluateBudgets({ score: 95, bundleKb: 79.9 }, budgets).ok).toBe(true)
  })

  it('[#227:REQ-013] reports two failures when both budgets are missed', () => {
    const r = evaluateBudgets({ score: 50, bundleKb: 200 }, budgets)
    expect(r.ok).toBe(false)
    expect(r.failures).toEqual([
      'PERF_SCORE 50 is below the budget floor of 90',
      'BUNDLE_KB 200 is above the budget ceiling of 80',
    ])
  })
})

// In-memory fs double. Assumed contract (design.md section 4, `measureBundle(distDir, deps)`):
// deps = { existsSync(path), readdirSync(path) -> string[] of names, readFileSync(path) -> Buffer,
// gzip?(buf) }. Paths are joined with '/'.
function fsDouble(files: Record<string, string>) {
  const reads: string[] = []
  const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '')
  const dirs = new Set<string>()
  for (const f of Object.keys(files)) {
    const parts = f.split('/')
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'))
  }
  return {
    reads,
    deps: {
      existsSync: (p: string) => dirs.has(norm(p)) || norm(p) in files,
      readdirSync: (p: string) => {
        const prefix = norm(p) + '/'
        const names = new Set<string>()
        for (const f of Object.keys(files)) {
          if (f.startsWith(prefix)) names.add(f.slice(prefix.length).split('/')[0]!)
        }
        return [...names]
      },
      readFileSync: (p: string) => {
        reads.push(norm(p))
        return Buffer.from(files[norm(p)] ?? '')
      },
      // 10 bytes per counted file keeps the expected figure trivial.
      gzip: (b: Uint8Array) => b.subarray(0, Math.min(10, b.length)),
    },
  }
}

describe('measureBundle', () => {
  it('[#227:REQ-014] sums only .js/.css under dist/assets and ignores maps and root files', () => {
    const { deps, reads } = fsDouble({
      'dist/assets/index-a.js': 'x'.repeat(50),
      'dist/assets/style-b.css': 'y'.repeat(50),
      'dist/assets/index-a.js.map': 'm'.repeat(50),
      'dist/sw.js': 'self',
      'dist/workbox-1.js': 'wb',
      'dist/manifest.webmanifest': '{}',
    })
    const result = measureBundle('dist', deps)
    expect(result.kb).toBeCloseTo(20 / 1024, 10)
    expect(result.files).toHaveLength(2)
    expect(reads.some((p) => p.endsWith('.map') || p.endsWith('sw.js'))).toBe(false)
  })

  it('[#227:REQ-014] throws the missing-directory guard message, before listing, when dist/assets is absent', () => {
    const { deps } = fsDouble({ 'dist/index.html': '<html>' })
    const guarded = {
      ...deps,
      readdirSync: () => {
        throw new Error('READDIR-REACHED')
      },
    }
    expect(() => measureBundle('dist', guarded)).toThrow(
      /No dist\/assets directory found at dist\/assets/
    )
    expect(() => measureBundle('dist', guarded)).not.toThrow(/READDIR-REACHED/)
  })

  it('[#227:REQ-014] throws the no-.js message, rather than reporting 0.0, when there is no .js file', () => {
    const { deps } = fsDouble({ 'dist/assets/style.css': 'a{}' })
    expect(() => measureBundle('dist', deps)).toThrow(
      /contains no \.js file; refusing to report 0.0 KB/
    )
  })

  it('[#227:REQ-014] names the offending file in the instrumented-build message', () => {
    const { deps } = fsDouble({ 'dist/assets/index-a.js': 'window.__coverage__' })
    expect(() => measureBundle('dist', deps)).toThrow(
      /dist\/assets\/index-a\.js contains __coverage__: the build is instrumented/
    )
  })

  it('[#227:REQ-014] [#227:RISK-04] throws naming "instrumented" when a counted file holds the coverage marker', () => {
    const { deps } = fsDouble({
      'dist/assets/index-a.js': 'var c=window.__coverage__',
    })
    expect(() => measureBundle('dist', deps)).toThrow(/instrumented/i)
  })
})
