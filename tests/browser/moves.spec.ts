import { expect, type Locator, type Page, test } from "@playwright/test";

/** Records everything written to the live regions, which are emptied again soon after. */
async function recordSpeech(page: Page): Promise<() => Promise<string>> {
  await page.evaluate(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    for (const region of document.querySelectorAll("[aria-live]")) {
      new MutationObserver(() => spoken.push(region.textContent ?? "")).observe(region, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  });
  return () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join("\n"));
}

const sliderValue = async (slider: Locator) => Number(await slider.getAttribute("aria-valuenow"));
const summary = (page: Page, text: string) => page.locator("p:not([aria-live])").filter({ hasText: text });

async function choose(page: Page, box: RegExp, option: string): Promise<void> {
  await page.getByRole("button", { name: box }).press("Enter");
  await page.getByRole("option", { name: option, exact: true }).press("Enter");
}

test("moved checkpoints, route points and the car are announced", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  await page.getByRole("slider", { name: "Time (s)", exact: true }).press("ArrowRight");
  await page.getByRole("button", { name: "Mark and check", exact: true }).press("Enter");
  const spoken = await recordSpeech(page);
  await page.getByText("Checkpoint b", { exact: true }).press("ArrowLeft");
  await expect.poll(spoken).toMatch(/b = 9\.75\. Average velocity\s+9\.75 m\/s/);
  await expect.poll(spoken).toContain("Mark cleared");
  await page.getByText("Car on the road", { exact: true }).press("ArrowRight");
  await expect.poll(spoken).toMatch(/t = 0\.3 s.*Instantaneous velocity\s+0\.6 m\/s/);
  await choose(page, /^Route/, "Your route: drag the points");
  await page.getByText("Route point at time 5 s", { exact: true }).press("ArrowUp");
  await expect.poll(spoken).toMatch(/s\(5\) = 39 m\. Average velocity/);
});

test("the arrow keys carry the car through a reversal", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  await choose(page, /^Route/, "Your route: drag the points");
  // From 15, 35, 80 m to 15, 75, 20 m: the car turns back at 5 s.
  for (let i = 0; i < 10; i++) {
    await page.getByText("Route point at time 5 s", { exact: true }).press("ArrowUp");
  }
  for (let i = 0; i < 15; i++) {
    await page.getByText("Route point at time 7.5 s", { exact: true }).press("ArrowDown");
  }
  const time = page.getByRole("slider", { name: "Time (s)", exact: true });
  const car = page.getByText("Car on the road", { exact: true });
  for (let i = 1; i <= 32; i++) {
    await car.press("ArrowRight");
    expect(await sliderValue(time)).toBeCloseTo(0.25 * i, 6);
  }
});

test("Shift+arrow never moves further than the arrow alone, and always moves", async ({ page }) => {
  await page.goto("/?ea&screens=2");
  const x = page.getByRole("slider", { name: "x", exact: true });
  const start = await sliderValue(x);
  await x.press("Shift+ArrowRight");
  expect(await sliderValue(x)).toBeCloseTo(start + 0.05, 6);
  await choose(page, /^Function/, "f(x) = 1 over x");
  await page.getByText("Checkpoint a", { exact: true }).press("Shift+ArrowRight");
  await expect(summary(page, "[a, b] = [-0.95, 1]")).toBeAttached();
});

test("the average line is drawn over the band on the lower graph", async ({ page }) => {
  await page.goto("/?ea&screens=1&predictFirst=false");
  await expect(page.getByRole("button", { name: "Reveal matches", exact: true })).toBeAttached();
  const order = await page.evaluate(() => {
    const shapes = [...document.querySelectorAll("svg path")];
    const band = shapes.findIndex((path) => /fill:\s*rgba\(79/.test(path.getAttribute("style") ?? ""));
    const line = shapes.findLastIndex((path) => /rgb\(253.*dasharray: 8/.test(path.getAttribute("style") ?? ""));
    return { band, line };
  });
  expect(order.band).toBeGreaterThan(-1);
  expect(order.line).toBeGreaterThan(order.band);
});

for (const [locale, button, interval] of [
  ["fr", /^Fonction/, "[a, b] = [0; 3,14]"],
  ["es", /^Función/, "[a, b] = [0; 3,14]"],
] as const) {
  test(`intervals are unambiguous with decimal commas (${locale})`, async ({ page }) => {
    await page.goto(`/?ea&screens=2&locale=${locale}`);
    await choose(page, button, locale === "fr" ? "f(x) = sinus de x" : "f(x) = seno de x");
    await expect(summary(page, interval)).toBeAttached();
  });
}
