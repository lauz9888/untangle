// Lighthouse CI `collect` settings for `npm run test:perf` (scripts/perf.mjs).
// Collection only: no assertions and no budget numbers live here. The URL is passed on
// the command line by the script, and budgets are read from .waypoint/config.json.
// Lighthouse's default mobile emulation and throttling apply (no overrides).
module.exports = {
  ci: {
    collect: {
      numberOfRuns: 3,
      settings: {
        chromeFlags: '--headless=new --no-sandbox',
      },
    },
  },
}
