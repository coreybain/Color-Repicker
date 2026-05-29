const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");

test("recolors an uploaded image and downloads a PNG", async ({ page }) => {
  const svgPath = path.join(os.tmpdir(), "color-repicker-test.svg");
  fs.writeFileSync(
    svgPath,
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><rect width="240" height="160" fill="#f6f0df"/><rect x="24" y="24" width="88" height="112" fill="#d65f42"/><circle cx="170" cy="80" r="48" fill="#7d8fbc"/></svg>',
  );

  await page.goto("http://127.0.0.1:5173/");
  await page.locator('input[type="file"]').setInputFiles(svgPath);
  await expect(page.getByText("color-repicker-test.svg")).toBeVisible();
  await expect(page.locator("canvas.is-ready")).toBeVisible();

  await expect
    .poll(async () =>
      page.locator("canvas").evaluate((canvas) => {
        const context = canvas.getContext("2d");
        return Array.from(context.getImageData(40, 40, 1, 1).data).slice(0, 3).join(",");
      }),
    )
    .toBe("73,163,123");

  await page.getByLabel("With this hex value").fill("#3366cc");
  await page.getByLabel("With this hex value").press("Enter");
  await expect
    .poll(async () =>
      page.locator("canvas").evaluate((canvas) => {
        const context = canvas.getContext("2d");
        return Array.from(context.getImageData(40, 40, 1, 1).data).slice(0, 3).join(",");
      }),
    )
    .toBe("51,102,204");

  await page.getByLabel("Color match tolerance").fill("0");
  await expect(page.locator("strong", { hasText: "0" })).toBeVisible();
  await page.getByLabel("Color match tolerance").fill("60");
  await expect(page.locator("strong", { hasText: "60" })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PNG" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("color-repicker-test-repicked.png");
});
