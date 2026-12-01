import { test, expect, type Page } from "@playwright/test";

const ROUTES = ["", "/dynamics", "/models", "/power", "/narrative", "/governance", "/ai", "/recurrence", "/history", "/counterfactual", "/research"];

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
};

test.describe("Civilization Runtime", () => {
  test("every laboratory route renders without runtime errors; sub-navigation works", async ({ page }) => {
    const errors = watchErrors(page);
    for (const r of ROUTES) {
      await page.goto(`/lab/civilization${r}`);
      await expect(page.locator("h1")).toBeVisible();
    }
    await page.getByTestId("civnav-power").click();
    await expect(page).toHaveURL(/\/lab\/civilization\/power$/);
    expect(errors).toEqual([]);
  });

  test("landing: observatory nodes and exploration areas open their labs", async ({ page }) => {
    await page.goto("/lab/civilization");
    await expect(page.locator('[data-testid^="civ-area-"]')).toHaveCount(8);
    await page.getByTestId("civ-node-power").click();
    await expect(page).toHaveURL(/\/power$/);
    await page.goto("/");
    await page.getByTestId("lab-card-civilization").click();
    await expect(page).toHaveURL(/\/lab\/civilization$/);
  });

  test("control panel: step, play/pause, scenario, mode switch, logs and CSV export", async ({ page }) => {
    await page.goto("/lab/civilization/dynamics");
    await page.getByTestId("civ-step").click();
    await page.getByTestId("civ-step").click();
    await expect(page.getByTestId("civ-cursor")).toHaveValue("2");
    await expect(page.getByTestId("civ-allocation")).toBeVisible();
    await page.getByTestId("civ-tab").getByRole("tab", { name: /运行日志|Runtime logs/ }).click();
    await expect(page.getByTestId("civ-logs")).toContainText("[ENV]");
    await expect(page.getByTestId("civ-logs")).toContainText("[POWERUP]");
    await page.getByTestId("civ-play").click();
    await page.waitForTimeout(700);
    await page.getByTestId("civ-play").click();
    expect(Number(await page.getByTestId("civ-cursor").inputValue())).toBeGreaterThan(2);
    await page.getByTestId("civ-scenario").selectOption("shock");
    await expect(page.getByTestId("civ-cursor")).toHaveValue("0");
    for (const name of [/权力架构|Power architecture/, /历史时间线|Timeline/, /反事实宇宙|Counterfactual universe/, /文明网络|Civilization network/]) {
      await page.getByTestId("civ-mode").getByRole("tab", { name }).click();
    }
    await expect(page.getByTestId("civ-network")).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("civ-export-csv").click()]);
    expect(dl.suggestedFilename()).toMatch(/^civilization-trajectory-.*\.csv$/);
  });

  test("power: stakeholder editing changes metrics; add/remove stakeholders", async ({ page }) => {
    await page.goto("/lab/civilization/power");
    const rows = page.getByTestId("power-metrics").locator("tbody tr");
    await expect(rows).toHaveCount(7);
    await page.getByTestId("sh-add").click();
    await expect(rows).toHaveCount(8);
    await page.getByTestId("sh-normalize").click();
    await page.getByTestId("sh-remove").click();
    await expect(rows).toHaveCount(7);
  });

  test("governance: mechanism changes the allocation; infeasible constraints show an error", async ({ page }) => {
    await page.goto("/lab/civilization/governance");
    const alloc = page.getByTestId("gov-allocation");
    const before = await alloc.textContent();
    await page.getByTestId("gov-mechanism").selectOption("resource");
    await expect(alloc).not.toHaveText(before ?? "");
    await expect(page.getByTestId("gov-eval").locator("tbody tr")).toHaveCount(5);
    await page.getByTestId("gov-constraints").check();
    await page.getByTestId("gov-min-innovationInvestment").fill("0.8");
    await page.getByTestId("gov-min-educationInvestment").fill("0.5");
    await expect(page.getByTestId("gov-error")).toContainText("infeasible");
  });

  test("narrative: network diffusion and agenda experiment respond to controls", async ({ page }) => {
    await page.goto("/lab/civilization/narrative");
    await expect(page.getByTestId("net-svg")).toBeVisible();
    await page.getByTestId("net-type").selectOption("star");
    await expect(page.getByTestId("net-coverage")).toBeVisible();
    await expect(page.getByTestId("agenda-table").locator("tbody tr")).toHaveCount(6);
    await page.getByTestId("agenda-rule").selectOption("equalAccess");
    await expect(page.getByTestId("agenda-selected")).not.toHaveText("—");
  });

  test("AI: presets update parameters and the two-society attribution table renders", async ({ page }) => {
    await page.goto("/lab/civilization/ai");
    await page.getByTestId("ai-preset-concentrated").click();
    await expect(page.getByTestId("ai-accounting")).toContainText(/e-|0\.0/);
    await expect(page.getByTestId("ai-attribution").locator("tbody tr")).toHaveCount(8);
  });

  test("recurrence: canvas renders and statistics update with ε", async ({ page }) => {
    await page.goto("/lab/civilization/recurrence");
    await expect(page.getByTestId("rec-canvas")).toBeVisible();
    const stats = page.getByTestId("rec-stats");
    await expect(stats).toContainText("%");
    await page.getByTestId("rec-kind").selectOption("ar1");
    await expect(stats).toContainText("AR(1)");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("rec-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/recurrence-matrix/);
  });

  test("history: CSV import, missing data, comparison and export", async ({ page }) => {
    await page.goto("/lab/civilization/history");
    const csv = "entityId,entityName,year,variable,value,unit,sourceId\nX,Example X,1800,v,1,idx,test\nX,Example X,1810,v,,idx,test\nX,Example X,1820,v,3,idx,test\nY,Example Y,1800,v,2,idx,test\nY,Example Y,1810,v,2.5,idx,test\nY,Example Y,1820,v,4,idx,test\n";
    await page.getByTestId("hist-file").setInputFiles({ name: "test.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.getByTestId("hist-status")).toContainText("6");
    await expect(page.getByTestId("hist-quality")).toContainText("2 / 3");
    await expect(page.getByTestId("hist-missing")).toBeVisible();
    await page.getByTestId("hist-series-b").selectOption("Y|v");
    await expect(page.getByTestId("hist-compare")).toContainText("Pearson");
    await page.getByTestId("hist-demo").click();
    await expect(page.getByTestId("hist-status")).toContainText("synthetic-demo.csv");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("hist-export").click()]);
    expect(dl.suggestedFilename()).toMatch(/historical-series/);
  });

  test("counterfactual: branches keep identical pre-intervention history", async ({ page }) => {
    await page.goto("/lab/civilization/counterfactual");
    await page.getByTestId("cf-run").click();
    await expect(page.getByTestId("cf-integrity")).toContainText("✓");
    await expect(page.getByTestId("cf-diff").locator("tbody tr")).toHaveCount(14);
    await page.getByTestId("civnav-dynamics").click(); // client navigation keeps the shared in-memory state
    await page.getByTestId("civ-mode").getByRole("tab", { name: /反事实宇宙|Counterfactual universe/ }).click();
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
  });

  test("research: Monte Carlo, methodology and encyclopedia; theme and language switch", async ({ page }) => {
    await page.goto("/lab/civilization/research");
    await expect(page.getByTestId("res-mc")).toBeVisible();
    await page.getByTestId("res-hypothesis").fill("Higher education floors reduce mean social pressure under these assumptions.");
    await page.getByTestId("res-save").click();
    await page.getByTestId("res-tab").getByRole("tab", { name: /方法检视器|Methodology/ }).click();
    await expect(page.getByTestId("res-coef")).toContainText("INSTITUTIONAL_DELAY");
    await page.getByTestId("res-tab").getByRole("tab", { name: /知识百科|Encyclopedia/ }).click();
    await page.getByTestId("enc-search").fill("Arrow");
    await expect(page.getByTestId("enc-socialchoice")).toBeVisible();
    await page.getByTestId("theme-toggle").click();
    await page.getByTestId("lang-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveText("Research Workspace");
    await page.goto("/notebook");
    await expect(page.getByText("civilization").first()).toBeVisible();
  });
});

test.describe("Civilization Runtime — persistence, change points, bargaining, worker", () => {
  test("the shared configuration survives a reload; reset clears it", async ({ page }) => {
    await page.goto("/lab/civilization/dynamics");
    await page.getByTestId("civ-seed").fill("4242");
    await page.getByTestId("civ-mechanism").selectOption("equal");
    await page.reload();
    await expect(page.getByTestId("civ-seed")).toHaveValue("4242");
    await expect(page.getByTestId("civ-mechanism")).toHaveValue("equal");
    await page.getByTestId("civ-reset").click();
    await page.reload();
    await expect(page.getByTestId("civ-seed")).toHaveValue("20261130");
  });

  test("history: change-point detection marks years on the synthetic demo", async ({ page }) => {
    await page.goto("/lab/civilization/history");
    await page.getByTestId("hist-demo").click();
    await page.getByTestId("hist-cp-toggle").check();
    await expect(page.getByTestId("hist-cp-years")).toBeVisible();
    await expect(page.getByTestId("hist-cp")).toContainText(/σ̂/);
  });

  test("governance: Nash bargaining table and procedure feed the integrated simulation", async ({ page }) => {
    await page.goto("/lab/civilization/governance");
    await expect(page.getByTestId("gov-bargain").locator("tbody tr")).toHaveCount(7);
    await page.getByTestId("gov-procedure").selectOption("bargaining");
    await page.getByTestId("civnav-dynamics").click();
    await page.getByTestId("civ-step").click();
    await page.getByTestId("civ-tab").getByRole("tab", { name: /运行日志|Runtime logs/ }).click();
    await expect(page.getByTestId("civ-logs")).toContainText("procedure=bargaining");
  });

  test("research: Monte Carlo runs in a Web Worker and completes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/lab/civilization/research");
    await expect(page.getByTestId("res-mc-status")).toContainText(/完成|Done/, { timeout: 20000 });
    await expect(page.getByTestId("res-mc-status")).toContainText(/Web Worker/); // mode after completion: no fallback happened
    await expect(page.getByTestId("res-mc").locator("tbody td").first()).toHaveText("20");
    expect(errors).toEqual([]);
  });
});

test.describe("Civilization Runtime — coupling, worker views, wavelets", () => {
  test("information coupling feeds the integrated simulation", async ({ page }) => {
    await page.goto("/lab/civilization/narrative");
    await page.getByTestId("info-coupling-toggle").check();
    await page.getByTestId("info-coupling-type").selectOption("star");
    await page.getByTestId("civnav-dynamics").click();
    await page.getByTestId("civ-step").click();
    await page.getByTestId("civ-tab").getByRole("tab", { name: /运行日志|Runtime logs/ }).click();
    await expect(page.getByTestId("civ-logs")).toContainText("network coverage=");
  });

  test("heavy views finish in the Web Worker (governance, AI seeds, counterfactual sensitivity)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/lab/civilization/governance");
    await expect(page.getByTestId("gov-job")).toContainText(/完成|Done/, { timeout: 20000 });
    await expect(page.getByTestId("gov-job")).toContainText("Web Worker");
    await expect(page.getByTestId("gov-eval").locator("tbody tr")).toHaveCount(5);
    await page.getByTestId("civnav-ai").click();
    await expect(page.getByTestId("ai-seed-job")).toContainText(/完成|Done/, { timeout: 30000 });
    await expect(page.getByTestId("ai-seed-job")).toContainText("Web Worker");
    await page.getByTestId("civnav-counterfactual").click();
    await page.getByTestId("cf-run").click();
    await expect(page.getByTestId("cf-sens-job")).toContainText(/完成|Done/, { timeout: 30000 });
    expect(errors).toEqual([]);
  });

  test("recurrence: wavelet scalogram renders with peak periods", async ({ page }) => {
    await page.goto("/lab/civilization/recurrence");
    await expect(page.getByTestId("wavelet-canvas")).toBeVisible();
    await expect(page.getByTestId("wavelet-peaks").locator("tbody tr").first()).toBeVisible();
  });
});

test.describe("Civilization Runtime — voting power, wavelet significance, attribution worker", () => {
  test("power: coalition indices show a dictator under simple majority and change with the quota", async ({ page }) => {
    await page.goto("/lab/civilization/power");
    const table = page.getByTestId("coal-table");
    await expect(table).toContainText(/独裁者|dictator/);
    await page.getByTestId("coal-quota").fill("0.8");
    await expect(table).not.toContainText(/独裁者|dictator/);
    await expect(page.getByTestId("coal-mwc").locator("li").first()).toBeVisible();
  });

  test("recurrence: wavelet significance reports the red-noise α and a 95 % column", async ({ page }) => {
    await page.goto("/lab/civilization/recurrence");
    await expect(page.getByTestId("wavelet-alpha")).toContainText("AR(1) α =");
    await expect(page.getByTestId("wavelet-peaks")).toContainText(/超过|exceeds|未超过|below/);
  });

  test("AI: factor attribution completes in the Web Worker", async ({ page }) => {
    await page.goto("/lab/civilization/ai");
    await expect(page.getByTestId("ai-attr-job")).toContainText(/完成|Done/, { timeout: 30000 });
    await expect(page.getByTestId("ai-attr-job")).toContainText("Web Worker");
    await expect(page.getByTestId("ai-attribution")).not.toContainText("…", { timeout: 30000 });
  });
});
