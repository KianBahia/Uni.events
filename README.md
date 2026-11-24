# Uni.Events

[![CI](https://github.com/KianBahia/Uni.events/actions/workflows/ci.yml/badge.svg)](https://github.com/KianBahia/Uni.events/actions/workflows/ci.yml)

Uni.Events is an Expo / React Native app for discovering, following and enrolling in university association events.

## Running tests

```bash
npm ci                 # install exact dependencies from the lockfile
npm test               # run the Jest test suite
npm run test:coverage  # run tests with coverage (fails if below the enforced threshold)
npx tsc --noEmit       # type check
```

The HTML coverage report is written to `coverage/index.html`.

## Testing documentation

See [docs/testing/](docs/testing/):
- [Coverage baseline](docs/testing/coverage-baseline.md)
- [CI pipeline](docs/testing/ci.md)
