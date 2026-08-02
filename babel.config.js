module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    env: {
      // Production (TestFlight / release) builds strip console.log/info/debug from
      // the bundle so debug traces — including any that touch invite codes, uids,
      // or photo URLs — never reach device logs. console.error and console.warn
      // are kept for crash/error diagnostics.
      production: {
        plugins: [["transform-remove-console", { exclude: ["error", "warn"] }]],
      },
    },
  };
};
