import { expect, test } from "@playwright/test";

test("the public landing page explains invoicing and opens the freelancer flow", async ({ page, isMobile }, testInfo) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Turn your work into an invoice.");
  await expect(page).toHaveTitle(/Get Invoice/);
  if (!isMobile) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.getByRole("link", { name: "Skip to content" }).evaluate((link) => link.blur());
  }

  const scene = page.locator("#invoice-motion");
  const pause = scene.getByRole("checkbox", { name: "Pause animation" });
  await expect(scene).toBeVisible();
  if (!isMobile) {
    await expect(pause).toBeVisible();
    await pause.focus();
    await page.keyboard.press("Space");
    await expect(pause).toBeChecked();
    await pause.evaluate((control) => control.blur());
  }

  const example = page.getByRole("region", { name: "Example invoice" });
  const preview = example.getByRole("tab", { name: "Preview" });
  const details = example.getByRole("tab", { name: "Details" });
  const layout = example.getByRole("tab", { name: "Layout" });
  await expect(preview).toHaveAttribute("aria-selected", "true");
  await expect(preview).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(example.getByRole("tabpanel", { name: "Preview" })).toContainText("$2,700.00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`landing-${testInfo.project.name}.png`), fullPage: true, scale: "css" });

  await page.getByRole("link", { name: "See an example" }).click();
  await expect(page).toHaveURL(/#invoice-example$/);
  if (isMobile) await details.tap();
  else {
    await preview.focus();
    await page.keyboard.press("Home");
    await expect(details).toBeFocused();
  }
  await expect(example.getByRole("tabpanel", { name: "Details" })).toContainText("Northline Goods");

  if (isMobile) await layout.tap();
  else await page.keyboard.press("ArrowRight");
  const layoutPanel = example.getByRole("tabpanel", { name: "Layout" });
  await expect(layoutPanel).toContainText("Ledger");
  if (isMobile) await expect(layoutPanel).toHaveCSS("animation-name", "none");

  const create = page.getByRole("link", { name: "Create an invoice", exact: true });
  if (isMobile) await create.tap();
  else await create.press("Enter");
  await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
  await expect(page.getByRole("heading", { name: "Create your first invoice" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Agency workspace" }).click();
  await expect(page).toHaveURL(/\/sign-in\/?$/);
  if (process.env.AGENCY_SIGN_IN_ENABLED === undefined || process.env.AGENCY_SIGN_IN_ENABLED === "true") {
    await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
    return;
  }

  await expect(page.getByRole("heading", { name: "Agency workspace is coming soon" })).toBeVisible();
  await expect(page.getByLabel("Work email")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const origin = new URL(page.url()).origin;
  const email = "agency-smoke@example.test";
  for (const [action, data] of [["code", { email }], ["verify", { email, code: "123456" }]]) {
    const response = await page.request.post(`/api/auth/${action}`, { data, headers: { Origin: origin } });
    expect(response.status()).toBe(403);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect((await response.json()).error.code).toBe("AGENCY_SIGN_IN_CLOSED");
  }
  const signOut = await page.request.post("/api/auth/sign-out", {
    data: {}, headers: { Origin: origin },
  });
  expect(signOut.ok()).toBe(true);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/sign-in\/?$/);
  await page.screenshot({ path: testInfo.outputPath(`agency-coming-soon-${testInfo.project.name}.png`), scale: "css", animations: "disabled" });
  const freelancer = page.getByRole("link", { name: "Continue to freelancer sign-in" });
  if (isMobile) await freelancer.tap();
  else await freelancer.press("Enter");
  await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
  await expect(page.getByRole("heading", { name: "Create your first invoice" })).toBeVisible();
});

test("the landing scene animates, supports pause, and respects reduced motion", async ({ page, isMobile }) => {
  await page.goto("/");
  const scene = page.locator("#invoice-motion");
  const pause = scene.getByRole("checkbox", { name: "Pause animation" });
  await scene.scrollIntoViewIfNeeded();

  const motionState = () => scene.evaluate((element) => {
    return element.getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation)
      .map((animation) => ({ state: animation.playState, time: animation.currentTime }));
  });

  if (isMobile) {
    await expect(pause).toBeHidden();
    await expect.poll(motionState).toEqual([]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }

  await expect.poll(async () => (await motionState()).some(({ state, time }) => state === "running" && time > 0)).toBe(true);
  await pause.press("Space");
  await expect(pause).toBeChecked();
  await expect.poll(async () => {
    const animations = await motionState();
    return animations.length > 0 && animations.every(({ state }) => state === "paused");
  }).toBe(true);
  await pause.press("Space");
  await expect(pause).not.toBeChecked();
  await expect.poll(async () => (await motionState()).some(({ state }) => state === "running")).toBe(true);
});
