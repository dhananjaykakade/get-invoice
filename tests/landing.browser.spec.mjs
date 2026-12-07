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
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Agency sign-in" }).click();
  await expect(page).toHaveURL(/\/sign-in\/?$/);
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
});
