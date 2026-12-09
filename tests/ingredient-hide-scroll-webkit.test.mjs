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

  // Hiding the only item in a category removes that entire category. The
  // viewport must stay anchored to the nearest visible item in another folder.
  await page.evaluate(() => {
    const firstGroup=document.querySelector("#ingredientLibrary > .ingredient-category-group");
    const categoryId=firstGroup?.dataset.categoryId||"fats_oils";
    const existingIds=new Set(firstGroup?[...firstGroup.querySelectorAll(".ingredient-library-row")].map(node=>String(node.dataset.ingredientId)):[]);
    db.ingredients=db.ingredients.filter(item=>!existingIds.has(String(item.id)));
    db.ingredients.push({
      id:"webkit-singleton-target",name:"WebKit Singleton Target",nameEn:"WebKit Singleton Target",nameTh:"",
      type:categoryId,categoryId,source:"system",systemDefault:true,hidden:false,aliases:[],
      packQty:1000,packUnit:"g",packPrice:100
    });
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
    ];
    const targetTop=row.getBoundingClientRect().top,targetBottom=row.getBoundingClientRect().bottom;
    const below=candidates.filter(item=>item.top>=targetBottom).sort((a,b)=>a.top-b.top)[0];
    const above=candidates.filter(item=>item.top<targetTop).sort((a,b)=>b.top-a.top)[0];
    const anchor=below?{...below,direction:"below"}:above?{...above,direction:"above"}:null;
    return {anchor, scrollY:window.scrollY, targetTop, groupId:group.dataset.categoryId, groupHeight:group.getBoundingClientRect().height};
  });
  assert.ok(singletonBefore.scrollY > 100, "Singleton regression fixture must be scrolled");
  await page.evaluate(() => document.querySelector('.ingredient-library-row[data-ingredient-id="webkit-singleton-target"] .ingredient-hide-button').click());
  await singleton.waitFor({ state: "detached" });
  await page.waitForTimeout(500);
  const singletonAfter = await page.evaluate(anchor => {
    const node = anchor.kind === "row"
      ? document.querySelector('.ingredient-library-row[data-ingredient-id="' + anchor.key + '"]')
      : document.querySelector('.ingredient-category-group[data-category-id="' + anchor.key + '"] > summary');
    const group=document.querySelector('.ingredient-category-group[data-category-id="'+anchor.groupId+'"]');
    return {top:node?.getBoundingClientRect().top ?? null, scrollY:window.scrollY, groupExists:!!group};
  }, singletonBefore.anchor);
  assert.equal(singletonAfter.groupExists, false, "Hiding the only ingredient must remove its now-empty category folder");
  assert.notEqual(singletonAfter.top, null, "A visible anchor outside the removed category must remain");
  assert.ok(
    Math.abs(singletonAfter.scrollY - singletonBefore.scrollY) < 4,
    "Removing a one-item category must keep the user's scroll offset unchanged"
  );
  assert.ok(
    Math.abs(singletonAfter.top - (singletonBefore.anchor.top - (singletonBefore.anchor.direction==="below"?singletonBefore.groupHeight:0))) < 4,
    "Removing a one-item category must let the following folder or row move up into its place (before " +
      singletonBefore.anchor.top + "px, removed category " + singletonBefore.groupHeight + "px, after " + singletonAfter.top + "px)"
  );
  assert.ok(singletonAfter.scrollY > 100, "Removing a one-item category must not jump to page top");

  // Folder and ingredient ordering must work with a touch-style long press and drag.
  await page.evaluate(() => {
    const add=(id,name,categoryId)=>db.ingredients.push({
      id,name,nameEn:name,nameTh:"",type:categoryId,categoryId,
      source:"user",systemDefault:false,hidden:false,aliases:[],
      packQty:1000,packUnit:"g",packPrice:100
    });
    add("rb-sort-a-1","Sort A One","sweeteners");
    add("rb-sort-a-2","Sort A Two","sweeteners");
    add("rb-sort-b-1","Sort B One","sweeteners");
    add("rb-sort-b-2","Sort B Two","sweeteners");
    db.ingredientItemOrder=db.ingredientItemOrder||{};
    const existingOrder=Array.isArray(db.ingredientItemOrder.sweeteners)?db.ingredientItemOrder.sweeteners:[];
    db.ingredientItemOrder.sweeteners=["rb-sort-a-1","rb-sort-a-2","rb-sort-b-1","rb-sort-b-2",...existingOrder.filter(id=>!/^rb-sort-/.test(id))];
    persist();renderLibrary();
  });
  await page.evaluate(() => {
    document.querySelectorAll("#ingredientLibrary .ingredient-category-group").forEach(group=>{group.open=false;});
    window.scrollTo(0,0);
  });
  const firstFolder=page.locator("#ingredientLibrary > .ingredient-category-group").first();
  const secondFolder=page.locator("#ingredientLibrary > .ingredient-category-group").nth(1);
  const firstFolderId=await firstFolder.getAttribute("data-category-id");
  const secondFolderId=await secondFolder.getAttribute("data-category-id");
  await dragWithTouchPointer(
    '#ingredientLibrary > .ingredient-category-group[data-category-id="'+firstFolderId+'"] .rb-category-sort-handle',
    '#ingredientLibrary > .ingredient-category-group[data-category-id="'+secondFolderId+'"]',
    0.9
  );
  const folderOrderAfter=await page.locator("#ingredientLibrary > .ingredient-category-group").evaluateAll(nodes=>nodes.map(node=>node.dataset.categoryId));
  assert.equal(folderOrderAfter[0],secondFolderId,"Dragging a folder down must move it below the next folder");
  assert.equal(folderOrderAfter[1],firstFolderId,"The dragged folder must occupy the next position");
  await page.evaluate(()=>renderLibrary());
  const folderOrderPersisted=await page.locator("#ingredientLibrary > .ingredient-category-group").evaluateAll(nodes=>nodes.map(node=>node.dataset.categoryId));
  assert.deepEqual(folderOrderPersisted,folderOrderAfter,"Folder order must persist after re-render");

  const sortableGroup=page.locator('#ingredientLibrary > .ingredient-category-group[data-category-id="sweeteners"]');
  await sortableGroup.evaluate(node=>{node.open=true;});
  const firstIngredient=sortableGroup.locator(".ingredient-library-row").first();
  const secondIngredient=sortableGroup.locator(".ingredient-library-row").nth(1);
  await firstIngredient.scrollIntoViewIfNeeded();
  const firstIngredientId=await firstIngredient.getAttribute("data-ingredient-id");
  const secondIngredientId=await secondIngredient.getAttribute("data-ingredient-id");
  await dragWithTouchPointer(
    '#ingredientLibrary > .ingredient-category-group[data-category-id="sweeteners"] .ingredient-library-row[data-ingredient-id="'+firstIngredientId+'"] .rb-item-sort-handle',
    '#ingredientLibrary > .ingredient-category-group[data-category-id="sweeteners"] .ingredient-library-row[data-ingredient-id="'+secondIngredientId+'"]',
    0.9
  );
  const ingredientOrderAfter=await sortableGroup.locator(".ingredient-library-row").evaluateAll(nodes=>nodes.map(node=>node.dataset.ingredientId));
  assert.equal(ingredientOrderAfter[0],secondIngredientId,"Dragging an ingredient down must move it below the next ingredient");
  assert.equal(ingredientOrderAfter[1],firstIngredientId,"The dragged ingredient must occupy the next position");
  await page.evaluate(()=>renderLibrary());
  const ingredientOrderPersisted=await page.locator('#ingredientLibrary > .ingredient-category-group[data-category-id="sweeteners"] .ingredient-library-row').evaluateAll(nodes=>nodes.map(node=>node.dataset.ingredientId));
  assert.deepEqual(ingredientOrderPersisted,ingredientOrderAfter,"Ingredient order must persist after re-render");

  // Verify both sort orders survive a full app restart, not just a DOM redraw.
  await page.reload({waitUntil:"networkidle"});
  await page.locator("#rbStartupGate").waitFor({state:"hidden",timeout:15000});
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  const folderOrderAfterReload=await page.locator("#ingredientLibrary > .ingredient-category-group").evaluateAll(nodes=>nodes.map(node=>node.dataset.categoryId));
  assert.deepEqual(folderOrderAfterReload,folderOrderPersisted,"Folder order must survive app reload");
  const reloadedSweeteners=page.locator('#ingredientLibrary > .ingredient-category-group[data-category-id="sweeteners"]');
  await reloadedSweeteners.evaluate(node=>{node.open=true;});
  const ingredientOrderAfterReload=await reloadedSweeteners.locator(".ingredient-library-row").evaluateAll(nodes=>nodes.map(node=>node.dataset.ingredientId));
  assert.deepEqual(ingredientOrderAfterReload,ingredientOrderPersisted,"Ingredient order must survive app reload");

  assert.deepEqual(pageErrors, [], "WebKit Hide and drag sorting must not throw browser errors");
  console.log("PASS: WebKit Hide scroll and drag sorting.");
} finally {
  await browser.close();
}
