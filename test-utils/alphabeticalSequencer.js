// Runs the perf test files in a fixed (alphabetical) order, used by jest.perf.config.js only.
// r14Budget.perf.test.ts writes docs/testing/evidence/r14-perf.txt (with R14_WRITE_EVIDENCE=1) and
// r14FirstRender.perf.test.ts appends its row to it, so the second must run after the first.
'use strict';

const Sequencer = require('@jest/test-sequencer').default;

module.exports = class AlphabeticalSequencer extends Sequencer {
  sort(tests) {
    return [...tests].sort((a, b) => a.path.localeCompare(b.path));
  }
};
