import { test, expect } from "@playwright/test";

test.describe("navigation", () => {
  test("landing → every lab", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("observatory")).toBeVisible();
    await page.getByTestId("enter-lab").click();
    await expect(page).toHaveURL(/\/lab\/iching/);
    for (const [path, zh] of [
      ["/lab/wuxing", "五行"],
      ["/lab/ziwei", "紫微"],
      ["/lab/runtime", "运限"],
      ["/lab/agency", "自由意志"],
      ["/lab/cognition", "认知"],
      ["/notebook", "实验笔记"],
      ["/about", "方法"],
    ] as const) {
      await page.goto(path);
      await expect(page.locator("h1")).toContainText(zh);
    }
  });
});

test.describe("preferences", () => {
  test("theme switch persists across reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("language switch to English", async ({ page }) => {
    await page.goto("/lab/iching");
    await expect(page.locator("h1")).toContainText("易");
    await page.getByTestId("lang-toggle").click();
    await expect(page.locator("h1")).toContainText("Yi Engine");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Yi Engine", () => {
  test("edit changing lines, apply, undo, path", async ({ page }) => {
    await page.goto("/lab/iching");
    await expect(page.getByTestId("yi-current-name")).toHaveText("乾");
    await page.getByTestId("yi-glyph-line-1").click();
    await expect(page.getByTestId("yi-transformed-name")).toHaveText("姤");
    await page.getByTestId("yi-apply").click();
    await expect(page.getByTestId("yi-current-name")).toHaveText("姤");
    await expect(page.getByTestId("yi-binary")).toHaveText("111110");
    await page.getByTestId("yi-undo").click();
    await expect(page.getByTestId("yi-current-name")).toHaveText("乾");
    await page.getByTestId("yi-mode").getByRole("tab").nth(1).click();
    await expect(page.getByTestId("hypercube")).toBeVisible();
    await expect(page.getByTestId("yi-hamming")).toHaveText("6");
    await expect(page.getByTestId("yi-pathlen")).toHaveText("6");
  });

  test("export downloads JSON", async ({ page }) => {
    await page.goto("/lab/iching");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("yi-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/^yi-engine-.*\.json$/);
  });

  test("save to notebook, then delete", async ({ page }) => {
    await page.goto("/lab/iching");
    await page.getByRole("button", { name: /存入笔记/ }).click();
    await page.getByTestId("notebook-confirm").click();
    await page.goto("/notebook");
    await expect(page.getByTestId("nb-entry")).toHaveCount(1);
    await page.getByTestId("nb-delete").click();
    await page.getByTestId("nb-delete-confirm").click();
    await expect(page.getByTestId("nb-entry")).toHaveCount(0);
  });
});

test.describe("Wu Xing", () => {
  test("simulation steps and runs", async ({ page }) => {
    await page.goto("/lab/wuxing");
    await page.getByTestId("wx-preset").selectOption("recovery");
    const before = await page.getByTestId("wx-val-wood").textContent();
    await page.getByTestId("wx-step").click();
    await expect(page.getByTestId("wx-val-wood")).not.toHaveText(before ?? "");
    await page.getByTestId("wx-play").click();
    await page.waitForTimeout(600);
    await page.getByTestId("wx-play").click();
    await expect(page.getByTestId("wx-classification")).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("wx-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/\.csv$/);
  });
});

test.describe("Zi Wei & Runtime", () => {
  test("demo chart renders; new chart compiles; invalid date errors", async ({ page }) => {
    await page.goto("/lab/ziwei");
    await expect(page.getByTestId("chart-v2")).toBeVisible();
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: /规则追踪|Rule trace/ }).click();
    await expect(page.getByTestId("zw-trace")).toContainText("火六局");
    await page.getByTestId("zw-toggle-input").click();
    await page.getByTestId("zw-date").fill("2001-03-04");
    await page.getByTestId("zw-hour").selectOption("3");
    await page.getByTestId("zw-compile").click();
    await expect(page.getByTestId("ziwei-workspace")).toContainText("2001-03-04");
    await page.getByTestId("view-switch").getByRole("tab").nth(2).click();
    await expect(page.getByTestId("architecture-graph")).toBeVisible();
    await page.getByTestId("zw-toggle-input").click();
    await page.getByTestId("zw-date").fill("2001-02-30");
    await page.getByTestId("zw-compile").click();
    await expect(page.getByTestId("zw-error")).toBeVisible();
  });

  test("runtime date selection updates the yearly layer", async ({ page }) => {
    await page.goto("/lab/runtime");
    await expect(page.getByTestId("rt-date")).toBeVisible();
    await page.getByTestId("rt-month").selectOption("2");
    await expect(page.getByTestId("rt-date")).toContainText("-2-15");
    const y1 = await page.getByTestId("rt-yearly").textContent();
    await page.getByTestId("rt-step").click();
    await expect(page.getByTestId("rt-yearly")).not.toHaveText(y1 ?? "");
    await page.getByTestId("rt-view").getByRole("tab").nth(2).click();
    await expect(page.getByTestId("rt-changed")).toBeVisible();
  });
});

test.describe("Free Will Sandbox", () => {
  test("parallel lives, counterfactual integrity, Monte Carlo", async ({ page }) => {
    await page.goto("/lab/agency");
    await expect(page.getByTestId("ag-finals").locator("tbody tr")).toHaveCount(6);
    await page.getByTestId("ag-mode").getByRole("tab").nth(1).click();
    await expect(page.getByTestId("ag-cf-prefix")).toHaveText("true");
    await page.getByTestId("ag-mode").getByRole("tab").nth(2).click();
    await page.getByTestId("ag-run-mc").click();
    await expect(page.getByTestId("ag-mc-table").locator("tbody tr")).toHaveCount(6, { timeout: 20_000 });
  });
});

test.describe("Cognition Lab", () => {
  test("framing experiment records locally; dashboard reports n; delete all", async ({ page }) => {
    await page.goto("/lab/cognition");
    await page.getByTestId("cg-tab").getByRole("tab").nth(3).click();
    await expect(page.getByText(/尚无本地数据|No local data/)).toBeVisible();
    await page.getByTestId("cg-tab").getByRole("tab").nth(1).click();
    await page.getByTestId("cg-f-start").click();
    await page.getByTestId("cg-f-control").getByRole("button").nth(3).click();
    await page.getByTestId("cg-f-willingness").getByRole("button").nth(4).click();
    await page.getByTestId("cg-f-submit").click();
    await expect(page.getByTestId("cg-f-revealed")).toBeVisible();
    await page.getByTestId("cg-tab").getByRole("tab").nth(3).click();
    const counts = await Promise.all(["A", "B", "C"].map((c) => page.getByTestId(`cg-n-${c}`).textContent()));
    expect(counts.map(Number).reduce((a, b) => a + b, 0)).toBe(1);
    await expect(page.getByTestId("cg-insufficient")).toBeVisible();
    await page.getByTestId("cg-clear").click();
    await page.getByTestId("cg-clear-confirm").click();
    await expect(page.getByText(/尚无本地数据|No local data/)).toBeVisible();
  });
});
