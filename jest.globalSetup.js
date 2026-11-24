// Pin the timezone for the whole test run so date-based tests behave the same on
// every machine, whatever TZ the shell has. globalSetup runs in Jest's parent
// process before workers are spawned, so the workers inherit TZ=UTC.
module.exports = async () => {
  process.env.TZ = 'UTC';
};
