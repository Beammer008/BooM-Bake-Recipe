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
async function dragWithTouchPointer(handleSelector,targetSelector,targetYRatio=0.8){
  const points=await page.evaluate(({handleSelector,targetSelector,targetYRatio})=>{
    const handle=document.querySelector(handleSelector),target=document.querySelector(targetSelector);
    if(!handle||!target)throw new Error("Drag handle or target is missing");
    const h=handle.getBoundingClientRect(),t=target.getBoundingClientRect();
    return {x:h.left+h.width/2,y:h.top+h.height/2,tx:t.left+t.width/2,ty:t.top+t.height*targetYRatio};
  },{handleSelector,targetSelector,targetYRatio});
  await page.evaluate(({x,y})=>{
    const options={bubbles:true,cancelable:true,pointerId:1,pointerType:"touch",isPrimary:true,clientX:x,clientY:y,buttons:1};
    document.elementFromPoint(x,y).dispatchEvent(new PointerEvent("pointerdown",options));
  },points);
  await page.waitForTimeout(220);
  await page.evaluate(({tx,ty})=>{
    window.dispatchEvent(new PointerEvent("pointermove",{bubbles:true,cancelable:true,pointerId:1,pointerType:"touch",isPrimary:true,clientX:tx,clientY:ty,buttons:1}));
    window.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,cancelable:true,pointerId:1,pointerType:"touch",isPrimary:true,clientX:tx,clientY:ty,buttons:0}));
  },points);
}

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
      targetHeight: row.getBoundingClientRect().height,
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
    Math.abs(after.scrollY - before.scrollY) < 4,
    "WebKit Hide must keep the user's scroll offset unchanged"
  );
  assert.ok(
    Math.abs(after.anchorTop - (before.anchorTop - before.targetHeight)) < 4,
    "WebKit Hide must move the next row up into the removed row's place (before " +
      before.anchorTop + "px, removed row " + before.targetHeight + "px, after " + after.anchorTop + "px)"
  );
  assert.ok(after.scrollY > 100, "WebKit Hide must not jump the page back to the top");

  await page.evaluate(() => window.scrollTo(0,0));
  await page.locator('.bottom-nav button[data-page="dashboard"]').click();
  await page.locator("#dashboard .hero-copy button.primary").click();
  await page.locator("#editor").waitFor({ state: "visible" });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportModal").waitFor({ state: "visible" });
  await page.locator("#smartImportText").fill([
    "Palm Sugar Blend",
    "Ingredients",
    "น้ำตาล+น้ำตาลโตนด 50+50",
    "Method",
    "Mix together."
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  const webkitReview = await page.locator("#smartImportReviewList .smart-review-item").evaluateAll(nodes =>
    nodes.map(node => ({
      choice: node.querySelector("[data-smart-index]")?.value,
      text: node.textContent
    }))
  );
  assert.equal(webkitReview.length,2,"WebKit Smart Import must show both connected ingredients separately.");
  assert.deepEqual(webkitReview.map(row=>row.choice),["matched","matched"]);
  assert.ok(webkitReview.every(row=>/พบชื่อหลักใน Library/.test(row.text||"")),
    "WebKit must visibly show both successful Library matches.");
  await page.locator("#smartImportReview button.primary").click();
  const webkitImported = await page.locator("#ingredientRows .ingredient-data-row").evaluateAll(nodes =>
    nodes.filter(node=>node.querySelector(".name-input")?.value.trim()).map(node=>({
      quantity:node.querySelector(".used-qty")?.value,
      unit:node.querySelector(".used-unit")?.value,
      libraryId:node.dataset.libraryId,
      sourceText:node.dataset.sourceText
    }))
  );
  assert.equal(webkitImported.length,2);
  assert.deepEqual(webkitImported.map(row=>row.quantity),["50","50"]);
  assert.deepEqual(webkitImported.map(row=>row.unit),["",""]);
  assert.deepEqual(webkitImported.map(row=>row.libraryId),["sys_granulated_sugar","sys_palm_sugar"]);
  assert.ok(webkitImported.every(row=>row.sourceText==="น้ำตาล+น้ำตาลโตนด 50+50"));
  assert.match(await page.locator("#rInstructions").inputValue(),/Mix together/);
  await page.evaluate(() => {
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    showPage("dashboard");
    clearRecipeDraft();
  });

  assert.deepEqual(pageErrors, [], "WebKit Hide and Smart Import must not throw browser errors");
  console.log("PASS: WebKit Hide scroll and actual Smart Import connector/matching flow.");
} finally {
  await browser.close();
}
