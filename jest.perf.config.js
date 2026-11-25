// Jest config for the R14 performance budget only (`npm run test:perf`).
// Reuses the app's jest config from package.json (jest-expo preset, mocks, TZ=UTC globalSetup), but
// runs ONLY __tests__/perf. The default `npm test` ignores __tests__/perf (testPathIgnorePatterns), and
// an ignore pattern can't be overridden with --testPathPattern, hence this separate config.
const base = require('./package.json').jest;

module.exports = {
  ...base,
  rootDir: __dirname,
  testMatch: ['<rootDir>/__tests__/perf/**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/'],
  collectCoverage: false,
  coverageThreshold: undefined,
  testSequencer: '<rootDir>/test-utils/alphabeticalSequencer.js',
};
