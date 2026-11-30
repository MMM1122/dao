import { test, expect, type Page } from "@playwright/test";

/** All tests use the fictional demo chart (1990-06-15, 午时, female parameter). */
const open = async (page: Page) => {
  await page.goto("/lab/ziwei");
  await expect(page.getByTestId("chart-v2")).toBeVisible();
};

test.describe("Zi Wei V2 workspace", () => {
  test("chart creation: twelve positions and an inspector for the Life palace", async ({ page }) => {
    await open(page);
    await expect(page.locator('[data-testid^="v2-palace-"]')).toHaveCount(12);
    await expect(page.getByTestId("inspector-title")).toHaveText("命宫");
    await expect(page.getByTestId("v2-palace-子")).toContainText("武曲");
  });

  test("scope switching remaps palace names while stars stay put", async ({ page }) => {
    await open(page);
    await page.getByTestId("tl-date").fill("2026-06-15");
    await expect(page.getByTestId("tl-yearly")).toHaveText("丙午");
    const wu = page.getByTestId("v2-palace-午");
    await expect(wu).toContainText("七杀");
    await page.getByTestId("scope-switch").getByRole("tab", { name: "流年" }).click();
    // 2026 is a 午 year: the yearly Life palace sits on 午
    await expect(wu.locator('[data-scope="yearly"]')).toHaveText(/命宫/);
    await expect(wu).toContainText("七杀");
    await page.getByTestId("scope-switch").getByRole("tab", { name: "大限" }).click();
    await expect(wu.locator('[data-scope="decadal"]')).toBeVisible();
    await expect(page.getByTestId("center-scope")).toContainText("大限");
  });

  test("timeline navigation: year, decade, before-birth state and ages", async ({ page }) => {
    await open(page);
    await page.getByTestId("tl-date").fill("2026-06-15");
    await expect(page.getByTestId("tl-nominal")).toHaveText("37");
    await expect(page.getByTestId("tl-chrono")).toHaveText("36");
    await page.getByTestId("tl-next-year").click();
    await expect(page.getByTestId("tl-solar")).toHaveText("2027-06-15");
    await expect(page.getByTestId("tl-yearly")).toHaveText("丁未");
    const before = await page.getByTestId("tl-decadal").textContent();
    await page.getByTestId("tl-next-decade").click();
    await expect(page.getByTestId("tl-decadal")).not.toHaveText(before ?? "");
    await page.getByTestId("tl-decade-1").click();
    await expect(page.getByTestId("tl-decadal")).toContainText("6–15");
    await page.getByTestId("tl-date").fill("1993-06-01");
    await expect(page.getByTestId("tl-readout")).toContainText("童限");
  });

  test("palace selection and inspector tabs", async ({ page }) => {
    await open(page);
    await page.getByTestId("v2-palace-午").click();
    await expect(page.getByTestId("inspector-title")).toHaveText("迁移宫");
    for (const name of ["传统含义", "星曜", "关系", "时间层", "计算类比", "原始数据"]) {
      await page.getByTestId("inspector-tabs").getByRole("tab", { name }).click();
    }
    await page.getByTestId("inspector-tabs").getByRole("tab", { name: "关系" }).click();
    await page.getByTestId("inspector-sanfang").click();
    await expect(page.getByTestId("sanfang-lines")).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), (async () => {
      await page.getByTestId("inspector-tabs").getByRole("tab", { name: "原始数据" }).click();
      await page.getByTestId("inspector-download").click();
    })()]);
    expect(dl.suggestedFilename()).toMatch(/^palace-4-.*\.json$/);
  });

  test("layer toggles change display only", async ({ page }) => {
    await open(page);
    const zi = page.getByTestId("v2-palace-子");
    await expect(zi).toContainText("武曲");
    await page.getByTestId("layer-natalMajor").click();
    await expect(zi).not.toContainText("武曲");
    await page.getByTestId("layer-natalMajor").click();
    await expect(zi).toContainText("武曲");
    await page.getByTestId("layer-natalMalefic").click();
    await expect(page.locator('[data-star="擎羊"]')).toHaveCount(1);
    await page.getByTestId("layer-preset").selectOption("debug");
    await expect(page.getByTestId("layer-yearlyTransit")).toHaveAttribute("aria-checked", "true");
    // JSON of the natal model is unchanged by layer state
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: "JSON" }).click();
    await page.getByTestId("json-panel").getByRole("tab", { name: "本命模型" }).click();
    await expect(page.getByTestId("json-panel")).toContainText('"natalName": "命宫"');
  });

  test("four-transformation matrix keeps layers separate", async ({ page }) => {
    await open(page);
    await page.getByTestId("tl-date").fill("2026-06-15");
    const matrix = page.getByTestId("mutagen-matrix");
    const taiyin = matrix.locator("tr", { hasText: "太阴" });
    await expect(taiyin).toContainText("生科");
    await expect(taiyin).toContainText("限忌");
    await page.getByTestId("mut-natal:忌").click();
    await expect(page.getByTestId("mutagen-record")).toContainText("天同");
    await expect(page.getByTestId("mutagen-record")).toContainText("庚");
  });

  test("star encyclopedia search", async ({ page }) => {
    await open(page);
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: "星曜百科" }).click();
    await page.getByTestId("enc-search").fill("擎羊");
    await expect(page.locator('[data-testid^="enc-"][data-testid$="羊"]')).toHaveCount(1);
    await page.getByTestId("enc-擎羊").getByRole("button").first().click();
    await expect(page.getByTestId("enc-擎羊")).toContainText("常见误解");
  });

  test("comparison mode diffs two years and exports JSON", async ({ page }) => {
    await open(page);
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: "比较" }).click();
    await page.getByTestId("compare-a").fill("2026-06-15");
    await page.getByTestId("compare-b").fill("2027-06-15");
    await expect(page.getByTestId("compare-diff")).toContainText("宫名变化（12）");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("compare-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/^ziwei-comparison-.*\.json$/);
  });

  test("guided learning mode and practice questions", async ({ page }) => {
    await open(page);
    await page.getByTestId("view-switch").getByRole("tab", { name: "学习" }).click();
    await expect(page.getByTestId("learning-mode")).toBeVisible();
    await page.getByTestId("lesson-4").click();
    await page.getByTestId("lesson4-午").click();
    await expect(page.getByTestId("sanfang-lines")).toBeVisible();
    await page.getByTestId("lesson-7").click();
    await page.getByTestId("reading-step-1").click();
    await page.locator('[data-testid^="practice-0-"][data-correct="true"]').click();
    await expect(page.getByTestId("practice-why-0")).toContainText("正确");
  });

  test("reading report exports Markdown and highlights evidence", async ({ page }) => {
    await open(page);
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: "读盘报告" }).click();
    await expect(page.getByTestId("report-limits")).toBeVisible();
    await page.getByTestId("report-life").getByRole("button").first().click();
    await expect(page.getByTestId("v2-palace-子")).toHaveClass(/outline/);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("report-md").click()]);
    expect(dl.suggestedFilename()).toMatch(/\.md$/);
  });

  test("runtime log records real operations", async ({ page }) => {
    await open(page);
    await page.getByTestId("tl-next-year").click();
    await page.getByTestId("bottom-tabs").getByRole("tab", { name: "运行日志" }).click();
    const log = page.getByTestId("runtime-log");
    await expect(log).toContainText("[INIT]");
    await expect(log).toContainText("[MUTAGEN]");
    await page.getByTestId("log-filter").selectOption("decadal");
    await expect(log).not.toContainText("[MUTAGEN]");
  });
});
