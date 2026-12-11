# Contributing

Issues and pull requests are welcome. For interaction bugs, include the browser, input device, React version, starting schedule and steps to reproduce. Use sample schedules and remove personal information.

## Local development

Use Node.js 22.12 or newer on the 22.x line, or Node.js 24, with npm.

```sh
npm ci
npx playwright install chromium
npm run dev
```

The demo uses the source directly. The package consumer in `fixtures/package-consumer/` installs a built archive to check the same entry points that applications use.

## Before opening a pull request

Add a regression test for behavior changes. Keep public exports in `src/index.ts`, implementation details in `src/internal/` and demo-only features in `src/demo/`. Update the README and styling guide for user-facing changes.

Run `npm run verify:package`. This checks React 18 and 19, browser styling and interactions, the demo build, the exact archive contents and installation in a temporary consumer app. The consumer checks ESM imports, CSS, TypeScript Bundler and NodeNext resolution, and a production build.

For faster feedback, run `npm test` for unit, component and style checks or `npm run test:browser` for the built demo. `npm run build` creates the library in `dist/`.

## Releases

Update the version, lockfile, README install URL and changelog together. Verify from a clean checkout. Use a matching Git tag and attach the verified `artifacts/weekly-time-scheduler-VERSION.tgz` to the GitHub Release. Use a new version for each changed archive. Registry publishing is disabled.

The Pages job uses the GitHub Actions publishing source and the verified demo build from main. It can also be started manually on main.
