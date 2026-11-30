import { test, expect } from "@playwright/test";

const noHorizontalOverflow = async (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("mobile: home, menu and labs render without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  expect(await noHorizontalOverflow(page)).toBe(true);
  await page.getByRole("button", { name: /目录|Menu/ }).click();
  await expect(page.locator("#mobile-nav")).toBeVisible();
  for (const path of ["/lab/iching", "/lab/wuxing", "/lab/ziwei", "/lab/runtime", "/lab/agency", "/lab/cognition", "/lab/civilization", "/lab/civilization/dynamics", "/lab/civilization/power", "/lab/civilization/governance", "/lab/civilization/history", "/notebook", "/about"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(await noHorizontalOverflow(page), path).toBe(true);
  }
});
