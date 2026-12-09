import assert from "node:assert/strict";
import { webkit } from "playwright";

const browser = await webkit.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true
});
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.stack || error.message));

try {
  const response = await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  assert.equal(response.status(), 200);
  await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();

  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) {
      const id = "webkit-hide-scroll-" + String(i).padStart(2, "0");
      if (db.ingredients.some(item => item.id === id)) continue;
      db.ingredients.push({
        id,
        name: "ZZ WebKit Scroll Probe " + String(i).padStart(2, "0"),
        nameEn: "ZZ WebKit Scroll Probe " + String(i).padStart(2, "0"),
        nameTh: "",
        type: "sweeteners",
        categoryId: "sweeteners",
        source: "system",
        systemDefault: true,
        hidden: false,
        aliases: [],
        packQty: 1000,
        packUnit: "g",
        packPrice: 100
      });
    }
    persist();
    renderLibrary();
    const group = document.querySelector('.ingredient-category-group[data-category-id="sweeteners"]');
    if (group) group.open = true;
  });

  const target = page.locator('.ingredient-library-row[data-ingredient-id="webkit-hide-scroll-30"]');
  await target.waitFor({ state: "visible" });
  await target.evaluate(node => {
    const top = node.getBoundingClientRect().top;
    window.scrollTo(0, window.scrollY + top - 280);
  });

  const before = await page.evaluate(() => {
    const row = document.querySelector('.ingredient-library-row[data-ingredient-id="webkit-hide-scroll-30"]');
    const group = row.closest(".ingredient-category-group");
    const rows = [...group.querySelectorAll(".ingredient-library-row")];
    const index = rows.indexOf(row);
    const anchor = rows[index + 1] || rows[index - 1];
    return {
      anchorId: anchor?.dataset.ingredientId || "",
      anchorTop: anchor?.getBoundingClientRect().top ?? null,
      scrollY: window.scrollY,
      root: document.scrollingElement?.tagName,
      rootTop: document.scrollingElement?.scrollTop,
      htmlTop: document.documentElement.scrollTop,
      bodyTop: document.body.scrollTop,
      targetTop: row.getBoundingClientRect().top,
      groupOpen: group.open
    };
  });
  assert.ok(before.scrollY > 100, "Regression fixture must scroll well below the top of the page");
  assert.equal(before.groupOpen, true);

  await page.evaluate(() => document.querySelector('.ingredient-library-row[data-ingredient-id="webkit-hide-scroll-30"] .ingredient-hide-button').click());
  await target.waitFor({ state: "detached" });
  await page.waitForTimeout(500);

  const after = await page.evaluate(anchorId => {
    const anchor = document.querySelector('.ingredient-library-row[data-ingredient-id="' + anchorId + '"]');
    const group = document.querySelector('.ingredient-category-group[data-category-id="sweeteners"]');
    return {
      anchorTop: anchor?.getBoundingClientRect().top ?? null,
      scrollY: window.scrollY,
      root: document.scrollingElement?.tagName,
      rootTop: document.scrollingElement?.scrollTop,
      htmlTop: document.documentElement.scrollTop,
      bodyTop: document.body.scrollTop,
      groupOpen: group?.open ?? false,
      pageActive: document.querySelector("#ingredients").classList.contains("active"),
      spacerHeight: document.querySelector("#ingredientLibrary .rb-hide-scroll-spacer")?.style.height || "",
      listScrollHeight: document.querySelector("#ingredientLibrary")?.scrollHeight || 0,
      rootScrollHeight: document.scrollingElement?.scrollHeight || 0,
      rootMax: (document.scrollingElement?.scrollHeight || 0) - (document.scrollingElement?.clientHeight || 0)
    };
  }, before.anchorId);

  assert.equal(after.pageActive, true, "Hide must keep the Ingredient Library page active");
  assert.equal(after.groupOpen, true, "Hide must keep the current category expanded");
  assert.notEqual(after.anchorTop, null, "The neighboring row must remain in the list");
  assert.ok(
    Math.abs(after.anchorTop - before.anchorTop) < 4,
    "WebKit Hide must preserve the neighboring row's viewport position (before " +
      before.anchorTop + "px, after " + after.anchorTop + "px)"
  );
  assert.ok(after.scrollY > 100, "WebKit Hide must not jump the page back to the top");

  // Hiding the only item in a category removes that entire category. The
  // viewport must stay anchored to the nearest visible item in another folder.
  await page.evaluate(() => {
    const add = (id, name, categoryId) => db.ingredients.push({
      id, name, nameEn: name, nameTh: "", type: categoryId, categoryId,
      source: "system", systemDefault: true, hidden: false, aliases: [],
      packQty: 1000, packUnit: "g", packPrice: 100
    });
    for (let i = 0; i < 24; i++) {
      add("webkit-before-" + String(i).padStart(2, "0"), "Before Folder " + String(i).padStart(2, "0"), "a-webkit-before");
      add("webkit-after-" + String(i).padStart(2, "0"), "After Folder " + String(i).padStart(2, "0"), "z-webkit-after");
    }
    add("webkit-singleton-target", "WebKit Singleton Target", "m-webkit-single");
    persist();
    renderLibrary();
    document.querySelectorAll("#ingredientLibrary .ingredient-category-group").forEach(group => { group.open = true; });
  });

  const singleton = page.locator('.ingredient-library-row[data-ingredient-id="webkit-singleton-target"]');
  await singleton.waitFor({ state: "visible" });
  await singleton.evaluate(node => {
    const top = node.getBoundingClientRect().top;
    window.scrollTo(0, window.scrollY + top - 280);
  });
  const singletonBefore = await page.evaluate(() => {
    const row = document.querySelector('.ingredient-library-row[data-ingredient-id="webkit-singleton-target"]');
    const group = row.closest(".ingredient-category-group");
    const candidates = [
      ...[...document.querySelectorAll("#ingredientLibrary .ingredient-library-row")]
        .filter(node => node !== row && node.getClientRects().length)
        .map(node => ({kind:"row", key:node.dataset.ingredientId, top:node.getBoundingClientRect().top})),
      ...[...document.querySelectorAll("#ingredientLibrary .ingredient-category-group > summary")]
        .filter(node => node.parentElement !== group && node.getClientRects().length)
        .map(node => ({kind:"summary", key:node.parentElement.dataset.categoryId, top:node.getBoundingClientRect().top}))
    ].sort((a,b) => Math.abs(a.top-row.getBoundingClientRect().top)-Math.abs(b.top-row.getBoundingClientRect().top));
    return {anchor:candidates[0], scrollY:window.scrollY, targetTop:row.getBoundingClientRect().top};
  });
  assert.ok(singletonBefore.scrollY > 100, "Singleton regression fixture must be scrolled");
  await page.evaluate(() => document.querySelector('.ingredient-library-row[data-ingredient-id="webkit-singleton-target"] .ingredient-hide-button').click());
  await singleton.waitFor({ state: "detached" });
  await page.waitForTimeout(500);
  const singletonAfter = await page.evaluate(anchor => {
    const node = anchor.kind === "row"
      ? document.querySelector('.ingredient-library-row[data-ingredient-id="' + anchor.key + '"]')
      : document.querySelector('.ingredient-category-group[data-category-id="' + anchor.key + '"] > summary');
    return {top:node?.getBoundingClientRect().top ?? null, scrollY:window.scrollY};
  }, singletonBefore.anchor);
  assert.notEqual(singletonAfter.top, null, "A visible anchor outside the removed category must remain");
  assert.ok(
    Math.abs(singletonAfter.top - singletonBefore.anchor.top) < 4,
    "WebKit must preserve position when Hide removes the entire category (before " +
      singletonBefore.anchor.top + "px, after " + singletonAfter.top + "px)"
  );
  assert.ok(singletonAfter.scrollY > 100, "Removing a one-item category must not jump to page top");

  assert.deepEqual(pageErrors, [], "WebKit Hide must not throw browser errors");
  console.log("PASS: WebKit preserves Ingredient Library position after Hide.");
} finally {
  await browser.close();
}
