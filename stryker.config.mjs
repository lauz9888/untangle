// StrykerJS mutation testing over the unit suite (REQ-019, ADR 0010).
// The exclusion list comes from the coverage universe so the two cannot drift.
import { UNIVERSE_EXCLUDES } from './scripts/lib/coverage-merge.mjs'

export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.ts' },
  checkers: ['typescript'],
  tsconfigFile: 'tsconfig.stryker.json',
  mutate: ['src/**/*.{ts,vue}', ...UNIVERSE_EXCLUDES.map((p) => `!${p}`)],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'json'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  tempDirName: '.stryker-tmp',
  cleanTempDir: true,
  ignorePatterns: [
    '.workflow',
    'coverage',
    'dist',
    'storybook-static',
    'reports',
    '.nyc_output',
    'test-results',
    'playwright-report',
    '.lighthouseci',
  ],
}
