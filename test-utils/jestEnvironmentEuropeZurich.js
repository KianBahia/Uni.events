// Jest test environment that runs ONE test file in the Europe/Zurich time zone.
//
// jest.globalSetup.js pins TZ=UTC for the whole run, which hides time-zone bugs. A test file can't
// change the zone itself: inside a test, `process.env` is a copy (jest-util createProcessObject), so
// assigning TZ there never reaches the real process. An environment runs in the real worker process,
// so it can: Node resets its time-zone cache whenever process.env.TZ is assigned, and the test's VM
// context shares that V8 isolate. teardown() restores the previous zone, so the next file the worker
// runs is back on UTC.
//
// Opt in per file with the docblock:  /** @jest-environment ./test-utils/jestEnvironmentEuropeZurich.js */
// The opting-in file must start with a guard test that checks the zone really changed.
'use strict';

const ReactNativeEnv = require('@react-native/jest-preset/jest/react-native-env.js');

// Stryker (npm run test:mutation) needs every test environment to report per-test coverage; a
// per-file @jest-environment bypasses its own wrapper, so the mixin is applied here. Outside a
// Stryker run it is inert (coverage analysis 'off'); without the package it is skipped.
let mixin = (Env) => Env;
try {
  mixin = require('@stryker-mutator/jest-runner').mixinJestEnvironment;
} catch {
  // @stryker-mutator/jest-runner not installed: plain environment
}

class EuropeZurichEnvironment extends ReactNativeEnv {
  async setup() {
    this.previousTZ = process.env.TZ;
    process.env.TZ = 'Europe/Zurich';
    await super.setup();
  }

  async teardown() {
    await super.teardown();
    if (this.previousTZ === undefined) delete process.env.TZ;
    else process.env.TZ = this.previousTZ;
  }
}

module.exports = mixin(EuropeZurichEnvironment);
