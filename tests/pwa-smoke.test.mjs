import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true
});
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));

try {
  const response = await page.goto("http://127.0.0.1:4173/", {
    waitUntil: "networkidle"
  });
  assert.equal(response.status(), 200, "PWA shell should load");
  await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });

  assert.match(await page.title(), /REBEL BAKER/, "App title should be branded");

  // Ingredient Library: primary fields must be present in the agreed order.
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.locator("#ingredientAddButton").click();
  const fieldIds = [
    "#libNameTh", "#libNameEn", "#libBrand",
    "#libPackPrice", "#libPackQty", "#libPackUnit",
    "#libType", "#ingredientPhotoPreview"
  ];
  for (const selector of fieldIds) {
    await page.locator(selector).waitFor({ state: "visible" });
  }
  const purchaseBoxes = await Promise.all(
    ["#libPackPrice", "#libPackQty", "#libPackUnit"].map(selector =>
      page.locator(selector).boundingBox()
    )
  );
  assert.ok(purchaseBoxes.every(Boolean), "Purchase fields must be measurable");
  assert.ok(
    Math.max(...purchaseBoxes.map(box => box.width)) -
    Math.min(...purchaseBoxes.map(box => box.width)) < 5,
    "Price, Package Size and Unit fields must have equal widths"
  );
  assert.ok(
    purchaseBoxes[0].x < purchaseBoxes[1].x &&
    purchaseBoxes[1].x < purchaseBoxes[2].x,
    "Purchase fields must stay on one row in the agreed order"
  );

  // Recipe editor: selector, quantity and unit must share one horizontal row.
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipes button.primary").click();
  const firstRow = page.locator("#ingredientRows tr.ingredient-data-row").first();
  await firstRow.waitFor({ state: "visible" });
  const rowBoxes = await Promise.all(
    [".name-input", ".used-qty", ".used-unit"].map(selector =>
      firstRow.locator(selector).boundingBox()
    )
  );
  assert.ok(rowBoxes.every(Boolean), "Recipe ingredient fields must be visible");
  assert.ok(
    Math.max(...rowBoxes.map(box => box.y)) -
    Math.min(...rowBoxes.map(box => box.y)) < 3,
    "Ingredient name, quantity and unit must share one horizontal line"
  );
  assert.ok(
    rowBoxes[0].x < rowBoxes[1].x && rowBoxes[1].x < rowBoxes[2].x,
    "Recipe ingredient fields must appear in name, quantity, unit order"
  );

  assert.deepEqual(pageErrors, [], "No uncaught JavaScript errors should occur");
  console.log("PASS: PWA loads; Ingredient Library purchase fields align; Recipe ingredient name, quantity and unit share one row.");
} finally {
  await browser.close();
}
