import { readFileSync } from "node:fs";

import postcss from "postcss";
import { chromium } from "playwright";

const ROOT_SELECTOR = ".weekly-time-scheduler";
const VARIABLE_PREFIX = "--weekly-time-scheduler-";

const cssPath = process.argv[2] ?? new URL("../src/style.css", import.meta.url);
const css = readFileSync(cssPath, "utf8");
const stylingGuide = readFileSync(
  new URL("../docs/styling.md", import.meta.url),
  "utf8",
);
const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const stylesheet = postcss.parse(css);

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function findRule(selector, container = stylesheet) {
  let match;

  container.walkRules((rule) => {
    if (
      rule.selectors.some(
        (candidate) => candidate.replace(/\s+/g, " ").trim() === selector,
      )
    ) {
      match = rule;
    }
  });

  assert(match, `Missing style rule: ${selector}`);
  return match;
}

function declarationValue(rule, property) {
  let value;

  rule.walkDecls(property, (declaration) => {
    value = declaration.value;
  });

  return value;
}

stylesheet.walkRules((rule) => {
  for (const rawSelector of rule.selectors) {
    const selector = rawSelector.replace(/\s+/g, " ").trim();
    const isRootScoped =
      selector === ROOT_SELECTOR ||
      selector.startsWith(`${ROOT_SELECTOR} `) ||
      selector.startsWith(`${ROOT_SELECTOR}.`) ||
      selector.startsWith(`${ROOT_SELECTOR}:`);

    assert(isRootScoped, `Unscoped package selector: ${selector}`);
    assert(
      !selector.startsWith(`${ROOT_SELECTOR}__`) &&
        !selector.startsWith(`${ROOT_SELECTOR}--`),
      `Namespaced selector is not rooted: ${selector}`,
    );
  }
});

const rootRule = findRule(ROOT_SELECTOR);
const buttonRule = findRule(`${ROOT_SELECTOR} button`);
const matrixRule = findRule(
  `${ROOT_SELECTOR} .weekly-time-scheduler__matrix`,
);
const universalRule = findRule(`${ROOT_SELECTOR} *`);

for (const stateSelector of [
  `${ROOT_SELECTOR}${ROOT_SELECTOR}--disabled`,
  `${ROOT_SELECTOR}${ROOT_SELECTOR}--readonly .weekly-time-scheduler__cell`,
  `${ROOT_SELECTOR}${ROOT_SELECTOR}--resizing .weekly-time-scheduler__resize-handle`,
  `${ROOT_SELECTOR}${ROOT_SELECTOR}--moving .weekly-time-scheduler__move-handle`,
]) {
  findRule(stateSelector);
}

assert(
  declarationValue(rootRule, "font") === "inherit",
  "The scheduler root must inherit host typography.",
);
assert(
  declarationValue(buttonRule, "font") === "inherit",
  "Scheduler buttons must override form-control font resets.",
);
assert(
  declarationValue(matrixRule, "border-collapse") === "separate",
  "The scheduler table must override Tailwind Preflight border collapsing.",
);
assert(
  declarationValue(universalRule, "box-sizing") === "inherit",
  "Scheduler descendants must keep scoped box sizing.",
);

const defaultLayers = stylesheet.nodes.filter(
  (node) => node.type === "atrule" &&
    node.name === "layer" && node.params === "weekly-time-scheduler",
);
assert(defaultLayers.length === 1, "Theme defaults must occupy one named layer.");
const defaultsLayer = defaultLayers[0];
const defaultsRule = findRule(ROOT_SELECTOR, defaultsLayer);
assert(defaultsLayer.nodes.length === 1, "Only the theme defaults belong in the layer.");

stylesheet.walkDecls((declaration) => {
  if (declaration.prop.startsWith(VARIABLE_PREFIX)) {
    assert(declaration.parent === defaultsRule, "All theme defaults must be layered.");
    assert(!declaration.important, "Theme defaults must not use !important.");
  } else {
    let parent = declaration.parent;
    while (parent) {
      assert(
        parent.type !== "atrule" || parent.name !== "layer",
        `Structural declaration must remain unlayered: ${declaration.prop}`,
      );
      parent = parent.parent;
    }
  }
});

const defaultVariables = new Set(
  defaultsRule.nodes
    .filter((node) => node.type === "decl" && node.prop.startsWith(VARIABLE_PREFIX))
    .map((node) => node.prop),
);
assert(defaultVariables.size === 12, "Expected all 12 theme defaults.");
const documentedVariables = new Set(
  [...stylingGuide.matchAll(/`(--weekly-time-scheduler-[\w-]+)`/g)].map(
    (match) => match[1],
  ),
);
const darkExample = stylingGuide.match(/```css\s+([\s\S]*?)```/);

assert(darkExample, "The styling guide must contain a dark-mode CSS example.");

const darkStylesheet = postcss.parse(darkExample[1]);
const darkVariables = new Set();

darkStylesheet.walkRules((rule) => {
  if (!rule.selectors.some((selector) => selector.endsWith(ROOT_SELECTOR))) {
    return;
  }

  rule.walkDecls(new RegExp(`^${VARIABLE_PREFIX}`), (declaration) => {
    darkVariables.add(declaration.prop);
  });
});

for (const variable of defaultVariables) {
  assert(documentedVariables.has(variable), `Undocumented theme variable: ${variable}`);
  assert(darkVariables.has(variable), `Dark-mode example omits: ${variable}`);
}

assert(
  packageJson.files.includes("docs/styling.md"),
  "The packaged files must include the styling guide.",
);
assert(!css.includes("@tailwind"), "Package CSS must not depend on Tailwind directives.");

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const overrideColor = "rgb(18, 52, 86)";
  const overrides = `${ROOT_SELECTOR} { ${[...defaultVariables]
    .map((variable) => `${variable}: ${overrideColor};`)
    .join(" ")} }`;
  const markup = `
    <div class="weekly-time-scheduler">
      <div class="weekly-time-scheduler__scroll">
        <table class="weekly-time-scheduler__matrix"><tbody><tr><td>
          <button class="weekly-time-scheduler__cell" data-selected="true">Selected</button>
        </td></tr></tbody></table>
      </div>
    </div>`;

  for (const order of ["defaults", "before", "after"]) {
    const sheets = order === "before" ? [overrides, css]
      : order === "after" ? [css, overrides] : [css];
    await page.setContent(`<!doctype html><html><head>
      <style>body { font: 17px serif; } table { border-collapse: collapse; }
      button { font: 10px monospace; }</style>
      ${sheets.map((sheet) => `<style>${sheet}</style>`).join("")}
      </head><body>${markup}</body></html>`);
    const computed = await page.evaluate((variables) => {
      const root = getComputedStyle(document.querySelector(".weekly-time-scheduler"));
      const cell = getComputedStyle(document.querySelector(".weekly-time-scheduler__cell"));
      return {
        variables: variables.map((variable) => root.getPropertyValue(variable).trim()),
        selectedBackground: cell.backgroundColor,
        surface: getComputedStyle(document.querySelector(".weekly-time-scheduler__scroll")).backgroundColor,
        borderCollapse: getComputedStyle(document.querySelector(".weekly-time-scheduler__matrix")).borderCollapse,
        buttonFontSize: cell.fontSize,
      };
    }, [...defaultVariables]);

    assert(computed.borderCollapse === "separate", `${order}: table reset protection failed.`);
    assert(computed.buttonFontSize === "17px", `${order}: inherited button typography failed.`);
    if (order === "defaults") {
      assert(computed.selectedBackground === "rgb(37, 99, 235)", "Default accent must render.");
      assert(computed.surface === "rgb(255, 255, 255)", "Default surface must render.");
    } else {
      assert(computed.variables.every((value) => value === overrideColor),
        `${order}: host overrides must beat all 12 defaults.`);
      assert(computed.selectedBackground === overrideColor && computed.surface === overrideColor,
        `${order}: host overrides must affect rendered colors.`);
    }
  }
} finally {
  await browser.close();
}

console.log(
  `Style compatibility contract passed (${defaultVariables.size} theme variables; browser defaults and both stylesheet orders).`,
);
