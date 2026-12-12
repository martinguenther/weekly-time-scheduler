import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  page.setDefaultTimeout(5000);

  // Serve the built assets under a project path, as on GitHub Pages.
  const base = "https://demo.invalid/weekly-time-scheduler/";
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const file = url.slice(base.length) || "index.html";
    return route.fulfill({
      path: fileURLToPath(new URL("../demo-dist/" + file, import.meta.url)),
    });
  });
  await page.goto(base);
  const clear = page.getByRole("button", { name: "Clear", exact: true });
  const schedule = async () => JSON.parse(await page.locator("pre").textContent());
  await clear.click();
  const cell = (minute) => page.locator(
    `td[data-day="1"][data-start-minute="${minute}"] .weekly-time-scheduler__cell`,
  );
  const center = async (minute) => {
    const { x, y, width, height } = await cell(minute).boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  };
  const expected = [{ dayOfWeek: 1, startMinute: 60, endMinute: 135 }];
  const from = await center(60);
  const to = await center(120);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  assert.deepEqual(await schedule(), expected);

  const assertCleared = async () => {
    assert.deepEqual(await schedule(), []);
    assert.equal(await page.locator(
      'table [data-selected="true"], table [data-marked="true"], table :focus',
    ).count(), 0);
  };
  const middle = await center(90);
  await page.mouse.click(middle.x, middle.y);
  await page.keyboard.press("Delete");
  await assertCleared();
  assert.ok(await page.locator(".weekly-time-scheduler__scroll").evaluate(
    (element) => getComputedStyle(element).outlineStyle !== "none",
  ));
  await page.keyboard.press("ArrowRight");
  assert.ok(await page.locator("table button[data-slot]:focus-visible").count());

  await clear.click();
  const client = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [from]);
  await touch("touchMove", [to]);
  await touch("touchEnd", []);
  assert.deepEqual(await schedule(), expected);
  const tap = await center(75);
  await page.touchscreen.tap(tap.x, tap.y);
  await page.getByRole("button", { name: "Delete selected block" }).tap();
  await assertCleared();

  await cell(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  assert.deepEqual(await schedule(), [
    { dayOfWeek: 1, startMinute: 15, endMinute: 30 },
  ]);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator("table :focus").count(), 0);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.reload();
  await clear.waitFor();
  assert.ok(await page.locator(".weekly-time-scheduler__scroll").evaluate(
    (element) => element.scrollLeft > 0,
  ));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
  assert.deepEqual(errors, []);
  console.log("Demo passed mouse, touch, keyboard and narrow layout checks.");
} finally {
  await browser.close();
}
