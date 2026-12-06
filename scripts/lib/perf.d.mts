// Hand-written declarations for perf.mjs so unit tests can import it under strict TypeScript.

export interface Budgets {
  score: number
  bundleKb: number
}

export interface BundleDeps {
  existsSync: (path: string) => boolean
  readdirSync: (path: string) => string[]
  readFileSync: (path: string) => Buffer
  gzip?: (buf: Uint8Array) => Uint8Array
}

export function readBudgets(config: unknown): Budgets
export function isCountedAsset(relPath: string): boolean
export function containsCoverageMarker(text: string): boolean
export function bytesToKb(bytes: number): number
export function formatKb(kb: number): string
export function sumGzipBytes(buffers: Uint8Array[], gzip?: (buf: Uint8Array) => Uint8Array): number
export function median(values: number[]): number
export function scoreFromLhr(lhr: unknown): number
export function lowestMedian(perPageScores: number[][]): number
export function formatScore(x: number): string
export function evaluateBudgets(
  measured: { score: number; bundleKb: number },
  budgets: Budgets
): { ok: boolean; failures: string[] }
export function measureBundle(distDir: string, deps: BundleDeps): { kb: number; files: string[] }
