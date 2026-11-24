// Jest config for DB integration tests against the LOCAL Supabase stack only.
// Run with `npm run test:db` after `supabase start` (see docs/testing/db-environment.md).
// The default `npm test` / `npm run test:coverage` ignore __tests__/db (package.json testPathIgnorePatterns).
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/db/**/*.test.ts'],
  transform: { '^.+\\.[jt]sx?$': 'babel-jest' },
  // Tests share one local database; run serially (the npm script also passes --runInBand).
  maxWorkers: 1,
  testTimeout: 30000,
  collectCoverage: false,
};
