import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

function fixtureModule(relativePath) {
  return fileURLToPath(
    new URL(`./fixtures/react18/node_modules/${relativePath}`, import.meta.url),
  );
}

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^react\/jsx-dev-runtime$/,
        replacement: fixtureModule("react/jsx-dev-runtime.js"),
      },
      {
        find: /^react\/jsx-runtime$/,
        replacement: fixtureModule("react/jsx-runtime.js"),
      },
      {
        find: /^react-dom\/client$/,
        replacement: fixtureModule("react-dom/client.js"),
      },
      {
        find: /^react-dom\/test-utils$/,
        replacement: fixtureModule("react-dom/test-utils.js"),
      },
      {
        find: /^react$/,
        replacement: fixtureModule("react/index.js"),
      },
      {
        find: /^react-dom$/,
        replacement: fixtureModule("react-dom/index.js"),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["tests/react18.compat.tsx"],
  },
});
