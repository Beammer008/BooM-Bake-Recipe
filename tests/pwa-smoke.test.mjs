import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true
});
const pageErrors = [];
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
page.on("requestfailed", request => failedRequests.push({url: request.url(), error: request.failure()?.errorText || "request failed"}));
page.on("dialog", dialog => dialog.accept());

try {
  const response = await page.goto("http://127.0.0.1:4173/", {
    waitUntil: "networkidle"
  });
  assert.equal(response.status(), 200, "PWA shell should load");
  try {
    await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      readyState: document.readyState,
      gate: document.querySelector("#rbStartupGate")?.outerHTML,
      appScript: [...document.scripts].map(script => ({src: script.src, loaded: !!script.src})),
      appFunctions: {
        refresh: typeof window.refresh,
        renderLibrary: typeof window.renderLibrary,
        coreMode: window.rbCoreStorageMode,
        photoReady: !!window.rbIngredientPhotosReady
      },
      storageError: window.rbStorageError?.message || null,
      dataError: window.rbStartupDataError?.message || null
    }));
    throw new Error("Startup gate diagnostics: " + JSON.stringify({
      diagnostics, pageErrors, consoleErrors, failedRequests,
      original: error.message
    }));
  }

  assert.match(await page.title(), /REBEL BAKER/, "App title should be branded");
  const installedManifest=JSON.parse(await readFile("manifest.json","utf8"));
  assert.equal(installedManifest.version,"10.5.22",
    "The installed PWA manifest must advertise the same release as the app.");
  assert.match(await page.locator("#brandTopName").textContent(),/VERSION 10\.5\.22/,
    "The visible app version must match the installed PWA version.");
  assert.match(await readFile("sw.js","utf8"),/10\.5\.22/,
    "The service worker cache must be versioned with the same release.");

  // Regression: a failed IndexedDB initialization write selects localStorage.
  // A stale IndexedDB error must not block successful fallback persistence, but
  // a failure from the active localStorage backend must still reject the barrier.
  const fallbackContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true
  });
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.addInitScript(() => {
    const originalTransaction = IDBDatabase.prototype.transaction;
    let coreReadwriteTransactions = 0;
    IDBDatabase.prototype.transaction = function (storeNames, mode, options) {
      if (this.name === "rebel_baker_core_v1" && mode === "readwrite") {
        coreReadwriteTransactions++;
        if (coreReadwriteTransactions >= 2) {
          throw new DOMException("Simulated IndexedDB write failure", "UnknownError");
        }
      }
      return originalTransaction.call(this, storeNames, mode, options);
    };
  });
  await fallbackPage.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await fallbackPage.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
  const fallbackPersistence = await fallbackPage.evaluate(async () => {
    const modeAfterInitialization = window.rbCoreStorageMode;
    const staleIndexedDbError = !!window.rbStorageError;
    db.ingredients.push({
      id: "fallback-persistence-probe",
      name: "Fallback persistence probe",
      packQty: 0,
      packUnit: "g",
      packPrice: 0
    });
    persist();
    await window.rbWaitForCorePersistence();
    const saved = JSON.parse(localStorage.getItem("rebel_baker_v10_local") || "{}");
    const successfulFallbackWrite = (saved.ingredients || []).some(item =>
      item.id === "fallback-persistence-probe"
    );
    const originalSetItem = Storage.prototype.setItem;
    let activeBackendWriteRejected = false;
    let activeBackendBarrierRejected = false;
    try {
      Storage.prototype.setItem = function (key, value) {
        if (key === "rebel_baker_v10_local") {
          throw new Error("Simulated localStorage fallback write failure");
        }
        return originalSetItem.call(this, key, value);
      };
      try { persist(); } catch (error) { activeBackendWriteRejected = true; }
      try { await window.rbWaitForCorePersistence(); } catch (error) { activeBackendBarrierRejected = true; }
    } finally {
      Storage.prototype.setItem = originalSetItem;
    }
    return {
      modeAfterInitialization,
      staleIndexedDbError,
      successfulFallbackWrite,
      activeBackendWriteRejected,
      activeBackendBarrierRejected
    };
  });
  assert.equal(fallbackPersistence.modeAfterInitialization, "localStorage-fallback",
    "A failed startup IndexedDB write must select localStorage fallback.");
  assert.equal(fallbackPersistence.staleIndexedDbError, true,
    "The regression must retain a stale IndexedDB write error.");
  assert.equal(fallbackPersistence.successfulFallbackWrite, true,
    "A successful active localStorage write must pass the persistence barrier despite the stale IndexedDB error.");
  assert.equal(fallbackPersistence.activeBackendWriteRejected, true,
    "A failed write to the active localStorage backend must still be rejected.");
  assert.equal(fallbackPersistence.activeBackendBarrierRejected, true,
    "The persistence barrier must reject an active localStorage backend failure.");
  await fallbackContext.close();

  // Regression: a handoff must retain the outgoing editor draft and the
  // latest edits made after switching to a different recipe identity.
  await page.evaluate(() => {
    showPage("dashboard");
    localStorage.removeItem("rebel_baker_v10_recipe_draft");
    newRecipe();
    $("rName").value = "Deferred outgoing draft";
    const handoff = beginRecipeDraftSaveHandoff();
    saveRecipeDraft();
    newRecipe();
    $("rName").value = "Deferred current draft";
    queueRecipeDraftSave();
    finishRecipeDraftSaveHandoff(handoff, true);
  });
  const deferredDraftNames = await page.evaluate(() =>
    readRecipeDrafts().map(draft => draft.name)
  );
  assert.ok(deferredDraftNames.includes("Deferred outgoing draft"),
    "Navigation during a persistence handoff must retain the outgoing draft identity.");
  assert.ok(deferredDraftNames.includes("Deferred current draft"),
    "Edits made during a persistence handoff must be saved after persistence succeeds.");
  await page.evaluate(() => {
    showPage("dashboard");
    localStorage.removeItem("rebel_baker_v10_recipe_draft");
    activeDraftId = null;
    activeDraftDeleted = false;
  });


  const canonicalIngredients = await page.evaluate(() => ({
    unsaltedButter: window.rbIngredientFind("unsalted butter")?.systemId,
    unsaltedButterId: window.rbIngredientFind("unsalted butter")?.id,
    genericButter: window.rbIngredientFind("Butter")?.systemId,
    saltedButter: window.rbIngredientFind("Salted Butter")?.systemId,
    coffeeCategory: window.rbIngredientClassify("Espresso"),
    coffeeExtractCategory: window.rbIngredientClassify("Coffee Extract"),
    thaiTeaCategory: window.rbIngredientClassify("Thai Tea"),
    matchaCategory: window.rbIngredientClassify("Matcha"),
    ladyFingerCategory: window.rbIngredientClassify("Lady Finger"),
    ritzCrackerCategory: window.rbIngredientClassify("Ritz Salted Cracker"),
    eggYolk: window.rbIngredientFind("egg yolk")?.systemId,
    eggWhite: window.rbIngredientFind("egg white")?.systemId,
    peanutButter: window.rbIngredientFind("peanut butter")?.systemId,
    butterCategory: window.rbIngredientFind("butter")?.categoryId,
    peanutButterCategory: window.rbIngredientFind("peanut butter")?.categoryId,
    saltCategory: window.rbIngredientClassify("Salt"),
    cornstarchCategory: window.rbIngredientClassify("Cornstarch"),
    waterCategory: window.rbIngredientClassify("Water"),
    oliveOilCategory: window.rbIngredientClassify("Olive Oil")
  }));
  assert.equal(canonicalIngredients.unsaltedButter, "butter", "Unsalted Butter must retain the original stable system ID");
  assert.equal(canonicalIngredients.genericButter, "butter", "Generic Butter must default to Unsalted Butter");
  assert.equal(canonicalIngredients.saltedButter, "salted_butter", "Salted Butter must remain a separate ingredient");
  assert.equal(canonicalIngredients.coffeeCategory, "coffee_tea");
  assert.equal(canonicalIngredients.coffeeExtractCategory, "flavorings");
  assert.equal(canonicalIngredients.thaiTeaCategory, "coffee_tea");
  assert.equal(canonicalIngredients.matchaCategory, "coffee_tea");
  assert.equal(canonicalIngredients.ladyFingerCategory, "biscuits_crackers");
  assert.equal(canonicalIngredients.ritzCrackerCategory, "biscuits_crackers");
  assert.equal(canonicalIngredients.eggYolk, "egg", "Egg yolk must map to Egg");
  assert.equal(canonicalIngredients.eggWhite, "egg", "Egg white must map to Egg");
  assert.equal(canonicalIngredients.peanutButter, "peanut_butter", "Peanut Butter must remain distinct");
  assert.equal(canonicalIngredients.butterCategory, "fats_oils");
  assert.equal(canonicalIngredients.peanutButterCategory, "nuts_seeds");
  assert.equal(canonicalIngredients.saltCategory, "salt");
  assert.equal(canonicalIngredients.cornstarchCategory, "starches");
  assert.equal(canonicalIngredients.waterCategory, "water_liquids");
  assert.equal(canonicalIngredients.oliveOilCategory, "fats_oils");
  const thaiPreparationNames = await page.evaluate(() => {
    const parse = window.rbIngredientCore.parseName;
    return {
      softenedButter: { parsed: parse("เนยจืดนิ่ม"), match: window.rbResolveRecipeIngredient("เนยจืดนิ่ม")?.id },
      rollInButter: { parsed: parse("เนยจืดสำหรับรีด"), match: window.rbResolveRecipeIngredient("เนยจืดสำหรับรีด")?.id },
      iceColdChoice: parse("นมหรือน้ำเย็นจัด"),
      thickCoconutMilk: parse("หัวกะทิ"),
      thinCoconutMilk: parse("หางกะทิ"),
      alternativeSugarMatch: window.rbResolveRecipeIngredient("น้ำตาลทรายขาว หรือน้ำตาลมะพร้าว")?.id || null
    };
  });
  assert.equal(thaiPreparationNames.softenedButter.match, canonicalIngredients.unsaltedButterId);
  assert.ok(thaiPreparationNames.softenedButter.parsed.note.includes("Softened"),
    "เนยจืดนิ่ม must keep Softened as a preparation note.");
  assert.equal(thaiPreparationNames.rollInButter.match, canonicalIngredients.unsaltedButterId);
  assert.ok(thaiPreparationNames.rollInButter.parsed.note.includes("For lamination"),
    "เนยจืดสำหรับรีด must keep its lamination role as a preparation note.");
  assert.equal(thaiPreparationNames.iceColdChoice.base, "นมหรือน้ำเย็นจัด");
  assert.deepEqual(thaiPreparationNames.iceColdChoice.note, [],
    "Alternative ingredient wording must remain complete, including preparation words on each option.");
  assert.equal(thaiPreparationNames.thickCoconutMilk.base, "Coconut cream");
  assert.ok(thaiPreparationNames.thickCoconutMilk.note.some(x => /Thick coconut cream/.test(x)));
  assert.equal(thaiPreparationNames.thinCoconutMilk.base, "Coconut Milk");
  assert.ok(thaiPreparationNames.thinCoconutMilk.note.some(x => /Thin coconut milk/.test(x)));
  assert.equal(thaiPreparationNames.alternativeSugarMatch, null,
    "A phrase containing หรือ must never be auto-matched to only one alternative.");


  const recipeAliasMatches = await page.evaluate(() => ({
    meltedUnsaltedButter: window.rbResolveRecipeIngredient("melted unsalted butter")?.id,
    unsaltedButter: window.rbIngredientFind("unsalted butter")?.id,
    espresso: window.rbResolveRecipeIngredient("espresso")?.id,
    coffee: window.rbIngredientFind("coffee")?.id,
    darkChocolate: window.rbResolveRecipeIngredient("dark chocolate")?.id,
    darkChocolate60: window.rbResolveRecipeIngredient("Dark Chocolate 60%")?.id,
    darkChocolate60Parsed: window.rbIngredientCore.parseName("Dark Chocolate 60%"),
    darkChocolateLibrary: window.rbIngredientFind("dark chocolate")?.id,
    milkChocolate: window.rbResolveRecipeIngredient("milk chocolate")?.id,
    whiteChocolate: window.rbResolveRecipeIngredient("white chocolate")?.id,
    milkChocolateLibrary: window.rbIngredientFind("milk chocolate")?.id,
    almondMeal: window.rbResolveRecipeIngredient("almond meal")?.id,
    almondFlour: window.rbResolveRecipeIngredient("almond flour")?.id,
    almond: window.rbIngredientFind("almond")?.id,
    cocoaApprox: window.rbResolveRecipeIngredient("ผงโกโก้ประมาณ")?.id,
    cocoa: window.rbIngredientFind("Cocoa Powder")?.id,
    bakingSodaQualifier: window.rbResolveRecipeIngredient("baking soda less than 1/4")?.id,
    bakingSoda: window.rbIngredientFind("Baking Soda")?.id,
    nutmegQualifier: window.rbResolveRecipeIngredient("Nutmeg a little")?.id,
    nutmeg: window.rbIngredientFind("Nutmeg")?.id,
    meltedButter: window.rbResolveRecipeIngredient("melted butter")?.id,
    plainYogurt: window.rbResolveRecipeIngredient("plain unsweetened yogurt")?.id,
    yogurt: window.rbIngredientFind("Yogurt")?.id,
    neutralOil: window.rbResolveRecipeIngredient("neutral vegetable oil")?.id,
    vegetableOil: window.rbIngredientFind("Vegetable Oil")?.id,
    bakerySugar: window.rbResolveRecipeIngredient("Bakery Sugar")?.id,
    casterSugar: window.rbIngredientFind("Caster Sugar")?.id,
    eggYolkMatch: window.rbResolveRecipeIngredient("egg yolk")?.id,
    eggMatch: window.rbIngredientFind("Egg")?.id,
    cocoaName: window.rbIngredientCore.parseName("ผงโกโก้ประมาณ"),
    sodaName: window.rbIngredientCore.parseName("baking soda less than 1/4"),
    nutmegName: window.rbIngredientCore.parseName("Nutmeg a little"),
    autocompleteHasEspresso: [...document.querySelectorAll("#ingredientOptions option")].some(option => option.value.toLowerCase() === "espresso"),
    autocompleteHasDarkChocolate60: [...document.querySelectorAll("#ingredientOptions option")].some(option => option.value.toLowerCase() === "dark chocolate 60%")
  }));
  assert.equal(recipeAliasMatches.meltedUnsaltedButter, recipeAliasMatches.unsaltedButter,
    "Preparation wording must still resolve to the existing unsalted butter record");
  assert.equal(recipeAliasMatches.espresso, recipeAliasMatches.coffee,
    "Espresso must resolve to the existing Coffee record");
  assert.equal(recipeAliasMatches.darkChocolate, recipeAliasMatches.darkChocolateLibrary,
    "Dark chocolate must resolve to its existing canonical library record");
  assert.equal(recipeAliasMatches.darkChocolate60, undefined,
    "Dark Chocolate 60% must remain unmatched so the user can add the correct priced ingredient");
  assert.equal(recipeAliasMatches.darkChocolate60Parsed.base, "Dark Chocolate 60%",
    "Chocolate strength must remain part of the ingredient identity");
  assert.ok(!recipeAliasMatches.darkChocolate60Parsed.note.includes("60%"),
    "Chocolate percentage must not be stripped into a preparation note");
  assert.notEqual(recipeAliasMatches.whiteChocolate, recipeAliasMatches.darkChocolate,
    "White chocolate must remain distinct from Dark Chocolate");
  assert.equal(recipeAliasMatches.milkChocolate, recipeAliasMatches.milkChocolateLibrary,
    "Milk chocolate must remain linked to its own library record, not Dark Chocolate");
  assert.notEqual(recipeAliasMatches.darkChocolate, recipeAliasMatches.milkChocolate,
    "Dark and milk chocolate must never be merged into the same ingredient");
  assert.equal(recipeAliasMatches.almondMeal, recipeAliasMatches.almondFlour,
    "Almond meal and almond flour must resolve to the same Almond Flour Library item");
  assert.notEqual(recipeAliasMatches.almondFlour, recipeAliasMatches.almond,
    "Almond flour must remain distinct from whole Almond");
  assert.equal(recipeAliasMatches.cocoaApprox, recipeAliasMatches.cocoa,
    "Thai cocoa powder with an approximate qualifier must resolve to Cocoa Powder");
  assert.equal(recipeAliasMatches.bakingSodaQualifier, recipeAliasMatches.bakingSoda,
    "Baking soda with a less-than quantity note must resolve to Baking Soda");
  assert.equal(recipeAliasMatches.nutmegQualifier, recipeAliasMatches.nutmeg,
    "Nutmeg with an informal amount qualifier must resolve to Nutmeg");
  assert.equal(recipeAliasMatches.meltedButter, recipeAliasMatches.unsaltedButter,
    "Melted butter must resolve to the existing Butter Library record");
  assert.equal(recipeAliasMatches.plainYogurt, recipeAliasMatches.yogurt,
    "Plain unsweetened yogurt must resolve to Yogurt");
  assert.equal(recipeAliasMatches.neutralOil, recipeAliasMatches.vegetableOil,
    "Neutral vegetable oil must resolve to Vegetable Oil");
  assert.equal(recipeAliasMatches.bakerySugar, recipeAliasMatches.casterSugar,
    "Bakery Sugar must resolve to Caster Sugar");
  assert.equal(recipeAliasMatches.eggYolkMatch, recipeAliasMatches.eggMatch,
    "Egg yolk must resolve to Egg");
  assert.equal(recipeAliasMatches.cocoaName.base, "ผงโกโก้");
  assert.equal(recipeAliasMatches.sodaName.base, "baking soda");
  assert.deepEqual(recipeAliasMatches.sodaName.note, ["less than 1/4"]);
  assert.equal(recipeAliasMatches.nutmegName.base, "Nutmeg");
  assert.deepEqual(recipeAliasMatches.nutmegName.note, ["A little"]);
  assert.equal(recipeAliasMatches.autocompleteHasEspresso, true,
    "Recipe autocomplete must include dictionary aliases for available ingredients");
  assert.equal(recipeAliasMatches.autocompleteHasDarkChocolate60, false,
    "Generic Dark Chocolate must not offer 60% as an alias");

  // Complex Opera Cake fixture: each layer must keep its own ingredient group and method heading.
  const opera = await page.evaluate(() => {
    const source = `OPERA LAYER CAKE
Yield: 1 cake

Ingredients

Joconde Sponge
6 eggs
120 g almond flour
100 g caster sugar
30 g cake flour

Coffee Syrup
120 ml espresso
60 g granulated sugar

Coffee Buttercream
4 egg yolks
100 g caster sugar
150 g unsalted butter

Chocolate Ganache
150 g dark chocolate
120 ml heavy cream

Chocolate Glaze
100 g dark chocolate
20 g butter

Method

Joconde Sponge
Whip the eggs and sugar until thick and pale.
Fold in almond flour and cake flour, then bake in a thin sheet.

Coffee Syrup
Dissolve the sugar in hot espresso and cool completely.

Coffee Buttercream
Cook the yolks and sugar gently, then whip until cool. Beat in butter.

Chocolate Ganache
Pour hot cream over chocolate and stir until smooth.

Chocolate Glaze
Melt chocolate and butter together.

Assembly
Layer sponge, syrup, buttercream and ganache. Chill, glaze and cut cleanly.`;
    const parsed = window.parseSmartRecipeContent(source);
    return {
      name: parsed.recipeName,
      groups: Array.from(new Set(parsed.ingredients.map(item => item.groupName))),
      method: parsed.instructions,
      bakerySugarMatches: window.rebelSmartCandidates("Bakery Sugar").some(item =>
        [item.name, item.nameEn, item.nameTh].includes("Caster Sugar")
      ),
      bakingPowderName: window.parseSmartRecipeContent("Test Cake\nIngredients\n1 tsp Baking powder approximately").ingredients[0]?.name,
      thaiBakingPowderName: window.parseSmartRecipeContent("ทดสอบเค้ก\nส่วนผสม\n1 ช้อนชา ผงฟูประมาณ").ingredients[0]?.name
    };
  });
  assert.equal(opera.name, "OPERA LAYER CAKE");
  for (const component of ["Joconde Sponge", "Coffee Syrup", "Coffee Buttercream", "Chocolate Ganache", "Chocolate Glaze"]) {
    assert.ok(opera.groups.includes(component), `Opera ingredient component should remain separate: \${component}`);
    assert.ok(opera.method.includes(component), `Opera method should retain its component heading: \${component}`);
  }
  assert.ok(opera.method.includes("Layer sponge, syrup, buttercream and ganache."));
  assert.equal(opera.bakerySugarMatches, true, "Bakery Sugar must match Caster Sugar in the library");
  assert.equal(opera.bakingPowderName, "Baking Powder", "Trailing approximate qualifier must be removed from the ingredient name and use the Library canonical name");
  assert.equal(opera.thaiBakingPowderName, "ผงฟู", "Attached Thai approximate qualifier must be removed from the ingredient name");



  // Exact Thai Opera Cake source: numbered section titles, Assembly and Storage survive.
  const thaiOpera = await page.evaluate(() => {
    const source = `CLASSIC FRENCH OPERA CAKE
ขนาด: พิมพ์ 20 × 20 ซม.
Yield: ประมาณ 9–12 ชิ้น

1. Almond Joconde Sponge
ส่วนผสม
* อัลมอนด์ป่น 150 กรัม
* น้ำตาลไอซิ่ง 150 กรัม
* ไข่ไก่ 200 กรัม
* แป้งเค้ก 40 กรัม
* ไข่ขาว 120 กรัม
* น้ำตาลทราย 25 กรัม
* เนยจืดละลาย 30 กรัม
วิธีทำ
1. ตีอัลมอนด์ป่น น้ำตาลไอซิ่ง และไข่ไก่จนส่วนผสมฟู
2. ร่อนแป้งเค้กลงไป ตะล่อมให้เข้ากัน
2. Coffee Syrup
ส่วนผสม
* น้ำ 100 กรัม
* น้ำตาลทราย 60 กรัม
* Espresso 30 กรัม
วิธีทำ
1. ต้มน้ำกับน้ำตาลจนละลาย
2. ยกลง เติม Espresso
3. Coffee Buttercream
ส่วนผสม
* ไข่แดง 60 กรัม
* น้ำตาลทราย 100 กรัม
* น้ำ 30 กรัม
* เนยจืดนิ่ม 200 กรัม
* Espresso เข้มข้น 15 กรัม
วิธีทำ
1. ตีไข่แดงจนสีอ่อนและฟู
4. Chocolate Ganache
ส่วนผสม
* Dark Chocolate 60% 150 กรัม
* Whipping Cream 120 กรัม
* เนยจืด 20 กรัม
วิธีทำ
1. อุ่นครีมจนร้อนแต่ไม่เดือด
5. Chocolate Glaze
ส่วนผสม
* Dark Chocolate 60% 150 กรัม
* เนยจืด 30 กรัม
* น้ำมันพืช 10 กรัม
วิธีทำ
1. ละลายช็อกโกแลตด้วยวิธี Double Boiler
6. Assembly
เรียงชั้นตามลำดับ
1. Joconde Sponge แผ่นที่ 1
2. ทา Coffee Syrup ให้ทั่ว
3. ปาด Coffee Buttercream
Storage
* เก็บในตู้เย็นในภาชนะปิดสนิท
* ก่อนเสิร์ฟพักที่อุณหภูมิห้องประมาณ 10–15 นาที`;
    const parsed=window.parseSmartRecipeContent(source);
    return {groups:Array.from(new Set(parsed.ingredients.map(x=>x.groupName))),method:parsed.instructions,notes:parsed.notes,names:parsed.ingredients.map(x=>x.name)};
  });
  for (const section of ["Almond Joconde Sponge","Coffee Syrup","Coffee Buttercream","Chocolate Ganache","Chocolate Glaze"]) {
    assert.ok(thaiOpera.groups.includes(section), "Thai Opera ingredient section missing: "+section);
    assert.ok(thaiOpera.method.includes(section), "Thai Opera method heading missing: "+section);
  }
  assert.ok(thaiOpera.method.includes("Assembly"), "Assembly heading must remain in Method");
  assert.ok(!thaiOpera.groups.includes("เรียงชั้นตามลำดับ"), "Thai assembly instructions must not become ingredient components.");
  assert.match(thaiOpera.notes,/Storage/,"Storage heading and instructions must be preserved");
  assert.ok(thaiOpera.names.includes("Almond Flour"),"Ground almond must normalize to the canonical Almond Flour Library term.");
  assert.ok(thaiOpera.names.includes("Coffee"),"Espresso must normalize to the Coffee library term.");

  // End-to-end Smart Import: compact Thai connector quantities must stay separate,
  // match both canonical Library records, and keep an omitted unit blank in the editor.
  await page.evaluate(() => newRecipe());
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
  const reviewRows = await page.locator("#smartImportReviewList .smart-review-item").evaluateAll(nodes =>
    nodes.map(node => ({
      name: node.querySelector("b")?.textContent?.trim(),
      choice: node.querySelector("[data-smart-index]")?.value,
      match: node.querySelector(".smart-auto-match")?.textContent,
      text: node.textContent
    }))
  );
  assert.equal(reviewRows.length, 2, "Both ingredients joined by + must appear as separate review rows.");
  const matchDebug=await page.evaluate(()=>pendingSmartIngredients.map(item=>({
    name:item.name,category:window.rbIngredientClassify?.(item.name)||"",
    matchId:item.matchId||"",candidateIds:item.candidateIds||[],
    candidates:(window.rbPureSmartCandidates?.(item.name)||[]).map(lib=>({
      id:lib.id,name:lib.name,categoryId:lib.categoryId||"",type:lib.type||""
    }))
  })));
  assert.deepEqual(reviewRows.map(row => row.choice), ["matched", "matched"],
    "Granulated Sugar and Palm Sugar must both be pre-matched to the default Library. Debug: "+JSON.stringify(matchDebug));
  assert.ok(reviewRows.every(row => /พบชื่อหลักใน Library/.test(row.text || "")),
    "The real review UI must visibly show both successful Library matches.");
  await page.locator("#smartImportReview button.primary").click();
  const importedRows = await page.locator("#ingredientRows .ingredient-data-row").evaluateAll(nodes =>
    nodes.filter(node => node.querySelector(".name-input")?.value.trim()).map(node => ({
      name: node.querySelector(".name-input")?.value,
      quantity: node.querySelector(".used-qty")?.value,
      unit: node.querySelector(".used-unit")?.value,
      libraryId: node.dataset.libraryId,
      sourceText: node.dataset.sourceText
    }))
  );
  assert.equal(importedRows.length, 2, "The actual Import button flow must add both connected ingredients.");
  assert.deepEqual(importedRows.map(row => row.quantity), ["50", "50"]);
  assert.deepEqual(importedRows.map(row => row.unit), ["", ""],
    "A missing source unit must remain blank rather than being silently converted to grams.");
  assert.deepEqual(importedRows.map(row => row.libraryId), ["sys_granulated_sugar", "sys_palm_sugar"]);
  assert.ok(importedRows.every(row => row.sourceText === "น้ำตาล+น้ำตาลโตนด 50+50"),
    "Both imported rows must retain the exact original connector line.");
  assert.equal(await page.locator("#rName").inputValue(), "Palm Sugar Blend");
  assert.match(await page.locator("#rInstructions").inputValue(), /Mix together/,
    "The method must be carried into the recipe editor along with the ingredients.");

  // End-to-end nested subrecipe import: labels must survive review, row creation and Method grouping.
  await page.evaluate(() => {
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportModal").waitFor({ state: "visible" });
  const nestedSource = [
    "Nested Entremet UI",
    "[LAYER 1: Yuzu Insert]",
    "- Citrus Gel (Gelatin 8g + Yuzu juice 45g + sugar 12g)",
    ">> Method: Bloom gelatin and chill.",
    "[LAYER 2: Almond Crunch]",
    "- Almond Cream (Gelatin 8g & Almond milk 80g and sugar 8g)",
    ">> Method: Mix almond cream and set.",
    "[DECORATION & ASSEMBLY]",
    "- Assemble the layers and freeze."
  ].join("\n");
  await page.locator("#smartImportText").fill(nestedSource);
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  const nestedReview = await page.locator("#smartImportReviewList .smart-review-item").evaluateAll(nodes =>
    nodes.map(node => ({
      name: node.querySelector("b")?.textContent?.trim(),
      labels: [...node.querySelectorAll(".smart-review-group")].map(label => label.textContent.trim())
    }))
  );
  assert.equal(nestedReview.length, 6, "Both nested subrecipes must expand into their six measured ingredient rows.");
  assert.deepEqual(nestedReview.filter(row => row.name === "Gelatin").map(row => row.labels[1]),
    ["Citrus Gel", "Almond Cream"], "Repeated ingredients must keep the correct nested subrecipe label.");
  assert.ok(nestedReview.every(row => row.labels.length === 2),
    "Each nested ingredient must show both its parent layer and nested subrecipe in the review UI.");
  await page.locator("#smartImportReview button.primary").click();
  const nestedRows = await page.locator("#ingredientRows .ingredient-data-row").evaluateAll(nodes =>
    nodes.filter(node => node.querySelector(".name-input")?.value.trim()).map(node => ({
      name: node.querySelector(".name-input")?.value,
      quantity: node.querySelector(".used-qty")?.value,
      subRecipeName: node.dataset.subRecipeName
    }))
  );
  assert.equal(nestedRows.length, 6, "The actual Import button must add every nested ingredient.");
  assert.deepEqual(nestedRows.filter(row => /gelatin|เจลาติน/i.test(row.name)).map(row => row.subRecipeName),
    ["Citrus Gel", "Almond Cream"], "Nested grouping must persist on the actual recipe rows.");
  const nestedMethod = await page.locator("#rInstructions").inputValue();
  for (const heading of ["Yuzu Insert", "Almond Crunch", "Decoration & Assembly"]) {
    assert.ok(nestedMethod.includes(heading), "The imported Method must retain the heading " + heading);
  }
  assert.match(nestedMethod, /Bloom gelatin and chill/);
  assert.match(nestedMethod, /Mix almond cream and set/);
  assert.match(nestedMethod, /Assemble the layers and freeze/);


  // Smart Import review: Thai "whipped" preparation auto-matches Whipping Cream,
  // while an unmatched dairy ingredient gets an inline, category-scoped search.
  await page.evaluate(() => {
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportModal").waitFor({ state: "visible" });
  await page.locator("#smartImportText").fill([
    "Whipping Cream Review",
    "Ingredients",
    "วิปปิ้งครีมตี 100 กรัม",
    "Sheep Milk 80 ml"
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  const smartReview = page.locator("#smartImportReviewList .smart-review-item");
  assert.equal(await smartReview.count(), 2, "Both source ingredients must remain visible in review.");
  const whippedRow = smartReview.nth(0);
  const whippedSelect = whippedRow.locator("select[data-smart-index]");
  assert.equal(await whippedSelect.inputValue(), "matched",
    "วิปปิ้งครีมตี must automatically match the Whipping Cream Library item.");
  assert.match(await whippedRow.textContent(), /วิปปิ้งครีมตี/,
    "The original Thai preparation wording must remain visible in review.");
  const heavyOptions = await whippedSelect.locator("option").allTextContents();
  assert.ok(heavyOptions.some(x=>/Heavy Cream/.test(x)),"Heavy Cream must be present in the same-category alternatives.");
  const heavyAlternative = await whippedSelect.locator("option").filter({hasText:"Heavy Cream"}).first().getAttribute("value");
  assert.ok(heavyAlternative?.startsWith("lib:"), "An automatic match must still offer editable same-category alternatives.");
  await whippedSelect.selectOption(heavyAlternative);
  assert.equal(await whippedSelect.inputValue(), heavyAlternative, "The automatic match must be changeable.");
  await whippedSelect.selectOption("matched");
  assert.equal(await whippedSelect.inputValue(), "matched", "The automatic match must be restorable after changing it.");

  const sheepRow = smartReview.nth(1);
  const sheepSelect = sheepRow.locator("select[data-smart-index]");
  const librarySearch = sheepRow.locator("input.rb-smart-library-search");
  assert.equal(await sheepSelect.inputValue(), "recipe",
    "An unmatched ingredient must remain recipe-only until the user chooses a Library item.");
  assert.equal(await librarySearch.count(), 1,
    "An unmatched ingredient must have its own inline Library search field.");
  await librarySearch.fill("whipping");
  const whippingOption = sheepSelect.locator("option").filter({hasText:"Whipping Cream"}).first();
  assert.equal(await whippingOption.evaluate(option=>option.hidden), false,
    "Searching within the dairy category must show Whipping Cream.");
  const hiddenAlternatives = await sheepSelect.locator("option[data-search-name]").evaluateAll(options =>
    options.filter(option=>option.hidden).map(option=>option.textContent.trim())
  );
  assert.ok(hiddenAlternatives.every(label=>!label.toLowerCase().includes("whipping")),
    "Nonmatching options must be filtered while searching.");
  const whippingChoice = await whippingOption.getAttribute("value");
  await sheepSelect.selectOption(whippingChoice);
  assert.equal(await sheepSelect.inputValue(), whippingChoice, "A manual Library choice must be selectable.");
  await librarySearch.fill("heavy");
  const heavyChoice = await sheepSelect.locator("option").filter({hasText:"Heavy Cream"}).first().getAttribute("value");
  await sheepSelect.selectOption(heavyChoice);
  assert.equal(await sheepSelect.inputValue(), heavyChoice, "A manual choice must remain changeable after selection.");
  assert.equal(await sheepSelect.locator("option").filter({hasText:"Almond Flour"}).count(), 0,
    "Manual search options must stay within the ingredient's detected category.");
  await sheepSelect.selectOption("recipe");

  await page.locator("#smartImportReview button.primary").click();
  const whippedImportRows = await page.locator("#ingredientRows .ingredient-data-row").evaluateAll(nodes =>
    nodes.filter(node=>node.querySelector(".name-input")?.value.trim()).map(node=>({
      name:node.querySelector(".name-input")?.value,
      libraryId:node.dataset.libraryId||""
    }))
  );
  assert.equal(whippedImportRows.length, 2, "Neither the auto-matched nor unmatched source ingredient may disappear.");
  assert.equal(whippedImportRows[0].libraryId, "sys_whipping_cream",
    "วิปปิ้งครีมตี must import linked to the canonical Whipping Cream Library record.");
  assert.equal(whippedImportRows[1].libraryId, "",
    "An unmatched ingredient left as recipe-only must not silently create a Library record.");


  await page.evaluate(() => {
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    showPage("dashboard");
    clearRecipeDraft();
  });

  // Ingredient Library: reopening the page must restore its previous working scroll position.
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.evaluate(() => window.scrollTo(0, Math.min(620, document.documentElement.scrollHeight)));
  const libraryScrollBeforeSwitch = await page.evaluate(() => window.scrollY);
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.waitForTimeout(120);

  const libraryScrollAfterReturn = await page.evaluate(() => window.scrollY);
  assert.ok(Math.abs(libraryScrollAfterReturn - libraryScrollBeforeSwitch) < 8,
    "Reopening Ingredient Library must return to the previous scroll position");

  const reopenedFolderState = await page.evaluate(() => {
    const folders = [...document.querySelectorAll("#ingredientLibrary .ingredient-category-group")];
    if (folders[0]) folders[0].open = true;
    return folders.length;
  });
  assert.ok(reopenedFolderState > 0, "Ingredient categories should be rendered");
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  const foldersAfterFreshEntry = await page.evaluate(() =>
    [...document.querySelectorAll("#ingredientLibrary .ingredient-category-group")].every(folder => !folder.open)
  );
  assert.equal(foldersAfterFreshEntry, true,
    "Every ingredient category must start collapsed after leaving and re-entering Ingredients");


  // Ingredient Library: primary fields must be present in the agreed order.
  await page.locator("#ingredientAddButton").click();
  await page.locator("#libNameTh").fill("");
  await page.locator("#libNameEn").fill("Uncatalogued PWA Test Ingredient 947");
  assert.equal(await page.locator("#libNameTh").inputValue(), "",
    "Typing an English ingredient name must not auto-fill the Thai name field");
  await page.locator("#libNameEn").fill("");
  // Advanced disclosure should expand without jumping the viewport to the page top.
  const advancedSummary = page.locator(".ingredient-advanced-details > summary");
  await advancedSummary.scrollIntoViewIfNeeded();
  const advancedScrollBefore = await page.evaluate(() => window.scrollY);
  await advancedSummary.click();
  await page.waitForTimeout(120);
  const advancedScrollAfter = await page.evaluate(() => window.scrollY);
  assert.ok(Math.abs(advancedScrollAfter - advancedScrollBefore) < 8,
    "Opening Advanced Ingredients Data must preserve the current scroll position");
  await advancedSummary.click();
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

  // Default ingredients can be edited and hidden, but never deleted.
  await page.locator("#ingredientBackButton").click();
  const defaultButter = page.locator('.ingredient-library-row[data-ingredient-id="sys_butter"]');
  await defaultButter.waitFor({ state: "attached" });
  await defaultButter.locator("xpath=ancestor::details/summary").click();
  await defaultButter.waitFor({ state: "visible" });
  await defaultButter.locator(".edit-ingredient").click();
  await page.locator("#saveIngredientButton").waitFor();
  assert.equal(await page.locator("#saveIngredientButton").innerText(), "SAVE CHANGES");
  await page.locator("#libType").selectOption("sweeteners");
  const beforeDefaultSave = await page.evaluate(() => ({
    editingId: editingIngredientId,
    category: $("libType").value
  }));
  assert.equal(beforeDefaultSave.editingId, "sys_butter", "Editing must target the existing default record");
  assert.equal(beforeDefaultSave.category, "sweeteners", "Selected category must be captured before save");
  await page.locator("#saveIngredientButton").click();
  const editedDefaultState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  const butterDefault = editedDefaultState.ingredients.find(item => item.systemId === "butter");
  assert.ok(butterDefault?.systemDefault, "Default ingredient must remain a protected system record after edit");
  assert.equal(butterDefault.id, "sys_butter", "Editing a default ingredient must preserve its stable ID");
  assert.equal(butterDefault.categoryId, "sweeteners", "Editing a default ingredient must persist its selected category");
  assert.equal(butterDefault.type, "sweeteners", "The visible category and stored category ID must remain aligned");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  const categoryAfterReload = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local")).ingredients.find(item => item.systemId === "butter").categoryId
  );
  assert.equal(categoryAfterReload, "sweeteners", "Default ingredient category must survive reload");
  const visibleButter = page.locator('.ingredient-library-row[data-ingredient-id="sys_butter"]');
  await visibleButter.waitFor({ state: "attached" });
  await visibleButter.locator("xpath=ancestor::details/summary").click();
  await visibleButter.waitFor({ state: "visible" });
  await visibleButter.scrollIntoViewIfNeeded();
  const hideAnchor = await page.evaluate(() => {
    const row = document.querySelector('.ingredient-library-row[data-ingredient-id="sys_butter"]');
    const rows = [...row.closest(".ingredient-category-group").querySelectorAll(".ingredient-library-row")];
    const index = rows.indexOf(row);
    const anchor = rows[index + 1] || rows[index - 1];
    return anchor ? { id: anchor.dataset.ingredientId, top: anchor.getBoundingClientRect().top, rowHeight: row.getBoundingClientRect().height, scrollY: window.scrollY } : null;
  });
  await page.evaluate(() => document.querySelector('.ingredient-library-row[data-ingredient-id="sys_butter"] .ingredient-hide-button').click());
  await visibleButter.waitFor({ state: "detached" });
  await page.waitForTimeout(220); // include Safari's delayed scroll anchoring pass
  assert.ok((await page.locator("#ingredients").getAttribute("class")).includes("active"),
    "Hiding an ingredient must keep the Ingredient Library page open");
  assert.equal(
    await page.locator('.ingredient-category-group[data-category-id="sweeteners"]').evaluate(node => node.open),
    true,
    "Hiding an ingredient must keep its current category expanded"
  );
  await page.locator("#ingredientListToolbar").waitFor({ state: "visible" });
  if (hideAnchor) {
    const afterHideTop = await page.locator('.ingredient-library-row[data-ingredient-id="' + hideAnchor.id + '"]').evaluate(node => node.getBoundingClientRect().top);
    const afterHideScrollY = await page.evaluate(() => window.scrollY);
    assert.ok(Math.abs(afterHideScrollY - hideAnchor.scrollY) < 4,
      "Hiding an ingredient must not change the user's document scroll offset");
    assert.ok(Math.abs(afterHideTop - (hideAnchor.top - hideAnchor.rowHeight)) < 4,
      "The next ingredient row must move up into the removed row's place (before " + hideAnchor.top + "px, row height " + hideAnchor.rowHeight + "px, after " + afterHideTop + "px)");
  }
  const hiddenSaltSource = page.locator('.ingredient-library-row[data-ingredient-id="sys_table_salt"]');
  await hiddenSaltSource.waitFor({ state: "attached" });
  await hiddenSaltSource.evaluate(node => { const group = node.closest("details"); if (group) group.open = true; });
  await page.evaluate(() => document.querySelector('.ingredient-library-row[data-ingredient-id="sys_table_salt"] .ingredient-hide-button').click());
  await page.locator("#rbToggleHiddenIngredients").click();
  const hiddenButter = page.locator('.ingredient-library-row[data-ingredient-id="sys_butter"]');
  await hiddenButter.waitFor({ state: "attached" });
  await hiddenButter.evaluate(node => { const group = node.closest("details"); if (group) group.open = true; });
  await hiddenButter.waitFor({ state: "visible" });
  assert.equal(await hiddenButter.locator(".ingredient-hide-button").innerText(), "SHOW");
  // Manual SHOW keeps the hidden-items view open so users can restore several items in one pass.
  await hiddenButter.locator(".ingredient-hide-button").click();
  await hiddenButter.waitFor({ state: "detached" });
  assert.equal(await page.locator("#rbToggleHiddenIngredients").getAttribute("aria-pressed"), "true");
  const hiddenSalt = page.locator('.ingredient-library-row[data-ingredient-id="sys_table_salt"]');
  await hiddenSalt.waitFor({ state: "attached" });
  await hiddenSalt.evaluate(node => { const group = node.closest("details"); if (group) group.open = true; });
  await hiddenSalt.locator(".ingredient-hide-button").click();
  await hiddenSalt.waitFor({ state: "detached" });
  assert.equal(await page.locator("#rbToggleHiddenIngredients").getAttribute("aria-pressed"), "true",
    "Manual restore must keep the hidden-items view open for additional restores");
  await page.locator("#rbToggleHiddenIngredients").click();
  assert.equal(await page.locator("#rbToggleHiddenIngredients").getAttribute("aria-pressed"), "false");

  // Re-hide Butter, then verify that a recipe match automatically restores it to its original category.
  const visibleButterAgain = page.locator('.ingredient-library-row[data-ingredient-id="sys_butter"]');
  await visibleButterAgain.waitFor({ state: "attached" });
  await visibleButterAgain.evaluate(node => { const group=node.closest("details"); if(group)group.open=true; });
  await visibleButterAgain.waitFor({ state: "visible" });
  await visibleButterAgain.locator(".ingredient-hide-button").click();
  await visibleButterAgain.waitFor({ state: "detached" });
  await page.locator("#rbToggleHiddenIngredients").click();
  const autoRestore = await page.evaluate(() => {
    const item = window.rbIngredientFind("Butter");
    return { id:item?.id, systemId:item?.systemId, hidden:db.ingredients.find(x=>x.id==="sys_butter").hidden,
      category:db.ingredients.find(x=>x.id==="sys_butter").categoryId, hiddenView:window.rbShowHiddenIngredients };
  });
  assert.equal(autoRestore.id, "sys_butter", "A hidden ingredient must still match its existing Library record");
  assert.equal(autoRestore.systemId, "butter");
  assert.equal(autoRestore.hidden, false, "A confident match must automatically restore the hidden ingredient");
  assert.equal(autoRestore.category, "sweeteners", "Auto-restore must preserve the user's original folder");
  assert.equal(autoRestore.hiddenView, false, "Auto-restore must return to the normal Library view");
  await page.locator('.ingredient-library-row[data-ingredient-id="sys_butter"]').waitFor({ state: "visible" });

  // Egg purchase data is counted by piece, while recipe use is measured in grams.
  const eggRow = page.locator('.ingredient-library-row[data-ingredient-id="sys_egg"]');
  await eggRow.waitFor({ state: "attached" });
  await eggRow.evaluate(node => { const group = node.closest("details"); if (group) group.open = true; });
  await eggRow.locator(".edit-ingredient").click();
  await page.locator("#libPackPrice").fill("50");
  await page.locator("#libPackQty").fill("10");
  await page.locator("#libPackUnit").selectOption("pcs");
  await page.locator("#saveIngredientButton").click();
  await page.locator("#ingredientListToolbar").waitFor({ state: "visible" });

  // Empty numeric fields must stay empty, not display a misleading zero.
  assert.equal(await page.locator("#libPackPrice").inputValue(), "",
    "A new ingredient's purchase price must be blank");
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipes button.primary").click();
  assert.equal(await page.locator("#ingredientRows .used-qty").first().inputValue(), "",
    "A new recipe ingredient quantity must be blank rather than zero");
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.locator("#ingredientAddButton").click();
  await page.locator("#libNameEn").fill("Playwright Blank Price");
  await page.locator("#saveIngredientButton").click();
  const blankPriceState = await page.evaluate(() => JSON.parse(localStorage.getItem("rebel_baker_v10_local")));
  const blankPriceItem = blankPriceState.ingredients.find(item => item.nameEn === "Playwright Blank Price");
  assert.equal(blankPriceItem.packPrice, null, "Unentered purchase price must persist as blank/null");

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
  await firstRow.locator(".name-input").fill("Butter");
  await firstRow.locator(".used-qty").fill("100");
  await page.locator(".cost-missing-summary").waitFor({ state: "visible" });
  assert.match(await page.locator(".cost-missing-summary").innerText(), /Butter|เนย/);
  const directEdit = page.locator('.cost-missing-item[data-missing-ingredient="sys_butter"]');
  await directEdit.waitFor({ state: "visible" });
  await directEdit.click();
  await page.locator("#ingredientEditorHeading").waitFor({ state: "visible" });
  assert.equal(await page.locator("#libNameEn").inputValue(), "Unsalted Butter",
    "Generic Butter must open the canonical Unsalted Butter record for editing");
  await page.locator("#libPackPrice").fill("100");
  await page.locator("#libPackQty").fill("1000");
  await page.locator("#libPackUnit").selectOption("g");
  await page.locator("#saveIngredientButton").click();
  await page.locator("#editor.active").waitFor({ state: "visible" });
  assert.equal(await page.locator("#rName").inputValue(), "",
    "Saving the ingredient must return to the same in-progress recipe editor");
  assert.equal(await page.locator("#ingredientRows .name-input").first().inputValue(), "Butter",
    "Returning from Ingredient Library must preserve the original recipe ingredient label while saving Library purchase data");
  assert.equal(await page.locator(".cost-missing-summary").count(), 0,
    "The missing-purchase checklist must disappear after its purchase data is completed");
  assert.equal(await page.locator(".warning-line").filter({ hasText: "ข้อมูลซื้อไม่ครบ" }).count(), 0,
    "The duplicate red purchase-data warning must not be shown below the checklist");

  // Egg No. 2: 10 pieces contain an estimated 550 g edible egg, so 110 g costs 10 THB.
  const eggRecipeRow = page.locator("#ingredientRows .ingredient-data-row").nth(1);
  await eggRecipeRow.locator(".name-input").fill("Egg");
  await eggRecipeRow.locator(".name-input").press("Tab");
  await eggRecipeRow.locator(".used-qty").fill("110");
  await eggRecipeRow.locator(".used-unit").selectOption("g");
  await eggRecipeRow.locator(".used-qty").press("Tab");
  assert.match(await page.locator("#ingredientTotal").innerText(), /20\.00/,
    "Egg piece-to-gram conversion must calculate correctly alongside the butter cost");
  assert.match(await page.locator("#rbRecipeBatchWeight").innerText(), /210\s*g/,
    "Estimated recipe batch weight must include both butter and edible egg weight");
  await page.locator('[data-rb-scale="2"]').click();
  assert.equal(await page.locator("#rYield").inputValue(), "24",
    "2 scaling must double recipe yield");
  assert.equal(await firstRow.locator(".used-qty").inputValue(), "200");
  assert.equal(await eggRecipeRow.locator(".used-qty").inputValue(), "220");
  assert.match(await page.locator("#rbRecipeBatchWeight").innerText(), /420\s*g/);
  await page.locator("#rbRecipeScaleCustom").fill("10");
  await page.locator("#rbRecipeScaleCustom").press("Enter");
  assert.equal(await page.locator("#rYield").inputValue(), "120",
    "Custom 10 multiplier must scale recipe yield");
  assert.equal(await firstRow.locator(".used-qty").inputValue(), "1000");
  assert.equal(await eggRecipeRow.locator(".used-qty").inputValue(), "1100");
  assert.equal(await page.locator("#rbRecipeScaleCustom").inputValue(), "10");
  await page.locator('[data-rb-scale="1"]').click();
  assert.equal(await page.locator("#rYield").inputValue(), "12",
    "Returning to 1 must restore the base yield");
  assert.equal(await firstRow.locator(".used-qty").inputValue(), "100");
  assert.equal(await eggRecipeRow.locator(".used-qty").inputValue(), "110");
  assert.equal(await page.locator("#rbRecipeScaleCustom").inputValue(), "1");

  // Smart Import: an empty category-scoped search leaves the explicit fallback choices.
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("12 g dragonfruit powder");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  const dragonfruitRow=page.locator("#smartImportReviewList .smart-review-item").first();
  const dragonfruitSelect=dragonfruitRow.locator("select[data-smart-index]");
  await dragonfruitRow.locator("input.rb-smart-library-search").fill("dragonfruit powder");
  const dragonfruitChoices=await dragonfruitSelect.locator("option").evaluateAll(options =>
    options.filter(option=>!option.hidden).map(option=>option.value)
  );
  assert.deepEqual(dragonfruitChoices,["recipe","create","skip"],
    "An empty search must leave recipe-only, add-to-Library and skip choices.");
  await dragonfruitSelect.selectOption("recipe");
  await page.locator("#smartImportReview button.primary").click();
  await page.locator("#smartImportModal").waitFor({ state: "hidden" });
  const recipeOnlyState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.ok(!recipeOnlyState.ingredients.some(item =>
    String(item.name || "").toLowerCase() === "dragonfruit powder"
  ),"Recipe-only selection must not create an Ingredient Library record");
  assert.ok(await page.locator("#ingredientRows .name-input").evaluateAll(nodes =>
    nodes.some(node => node.value.trim().toLowerCase() === "dragonfruit powder")
  ),"Recipe-only ingredient must remain in the recipe");

  // The actual Import button must use the live multi-component parser, not the legacy parser.
  await page.locator(".smart-import-launch button").click();
  const liveSource = [
    "Runtime Parser UI Integration",
    "สูตรโดย: Chef Test",
    "Ingredients",
    "100 g butter and 50 g mascarpone cheese",
    "2% cocoa powder",
    "1% เกลือทะเลflake",
    "80 g น้ำตาลมะพร้าว ตรามิตรผล",
    "120 g เนยจืดคุณภาพสูง",
    "2 g Lime zest",
    "150 g กะทิหัวเข้มข้น",
    "Method",
    "1. Preheat the oven to 170°C.",
    "2. Mix the ingredients until combined."
  ].join("\n");
  await page.locator("#smartImportText").fill(liveSource);
  const directCredit = await page.evaluate(source => window.parseSmartRecipeContent(source).sourceCredit, liveSource);
  assert.equal(directCredit, "Chef Test", "The live parser must capture Thai สูตรโดย credit before the Import button is used.");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  assert.equal(await page.locator("#smartImportReviewList .smart-review-item").count(), 8,
    "The live Import button must split measured connectors and parse percentage units into eight ingredients.");
  const liveReview = await page.locator("#smartImportReviewList").innerText();
  for (const [name, pattern] of [
    ["Unsalted Butter", /unsalted butter|เนยจืด/i],
    ["Mascarpone", /mascarpone/i],
    ["Cocoa Powder", /cocoa powder/i],
    ["Flaky Sea Salt", /flaky sea salt|เกลือทะเลเกล็ด/i],
    ["Coconut Sugar", /coconut sugar|น้ำตาลมะพร้าว/i],
    ["Lime", /lime/i],
    ["Coconut Cream", /coconut cream|หัวกะทิเข้มข้น/i]
  ]) {
    assert.ok(pattern.test(liveReview), "Live Smart Import review must show canonical " + name + "; actual review: " + liveReview);
  }
  const coconutResolver = await page.evaluate(() => ({
    recognition: recognizeRebelIngredient("น้ำตาลมะพร้าว ตรามิตรผล"),
    candidates: rebelSmartCandidates("น้ำตาลมะพร้าว ตรามิตรผล").map(item => ({
      id: item.id, name: item.name, nameTh: item.nameTh, nameEn: item.nameEn, aliases: item.aliases
    })),
    libraryRows: db.ingredients.filter(item =>
      /coconut sugar|น้ำตาลมะพร้าว/i.test([item.name, item.nameTh, item.nameEn, ...(item.aliases || [])].join(" "))
    ).map(item => ({id:item.id,name:item.name,nameTh:item.nameTh,nameEn:item.nameEn,aliases:item.aliases}))
  }));
  const liveMatches = await page.evaluate(() => pendingSmartIngredients.map(item => ({
    name: item.name, coreName:item.coreName, categoryId:item.categoryId, originalName:item.originalName, sourceText:item.sourceText, matchReason:item.matchReason, matched: !!item.matchId, brand: item.suggestedBrand || "",
    candidateIds: item.candidateIds || [], aliases: item.suggestedAliases || []
  })));
  for (const [name, pattern] of [
    ["Mascarpone", /mascarpone/i],
    ["Flaky Sea Salt", /flaky sea salt|เกลือทะเลเกล็ด/i],
    ["Coconut Sugar", /coconut sugar|น้ำตาลมะพร้าว/i],
    ["Unsalted Butter", /unsalted butter|เนยจืด/i],
    ["Lime", /^lime$/i],
    ["Coconut Cream", /coconut cream|หัวกะทิเข้มข้น/i]
  ]) {
    const item = liveMatches.find(row => pattern.test(row.name));
    assert.ok(item?.matched, "Live Smart Import must match " + name + " to the Default Library; actual rows: " + JSON.stringify(liveMatches) + "; resolver: " + JSON.stringify(coconutResolver));
  }
  const coconutSugar = liveMatches.find(row => /coconut sugar|น้ำตาลมะพร้าว/i.test(row.name));
  assert.equal(coconutSugar?.brand, "ตรามิตรผล",
    "Brand recognition should identify the complete coconut sugar brand without silently writing it into Library data.");
  const pendingCredit = await page.evaluate(() => pendingSmartRecipeContent?.sourceCredit || "");
  assert.equal(pendingCredit, "Chef Test", "The Import button must retain source credit from the active parser.");
  const livePreview = await page.locator("#smartImportContentPreview").innerText();
  assert.match(livePreview, /Chef Test/, "Thai source credit must appear in the live import preview.");
  assert.match(livePreview, /Preheat the oven/, "Numbered method steps must appear in the live import preview.");
  await page.locator("#smartImportModal .smart-modal-close").click();
  await page.locator("#smartImportModal").waitFor({ state: "hidden" });

  // Smart Import ingredient core-alias matching from the banana bread acceptance case.
  const coreAliasFixture=await page.evaluate(()=>{
    const specs=[
      {id:"smoke-core-banana",name:"Banana"},
      {id:"smoke-core-salt",name:"Salt"},
      {id:"smoke-core-caster-sugar",name:"Caster Sugar"},
      {id:"smoke-core-sugar",name:"Sugar"}
    ];
    const ids={};
    specs.forEach(spec=>{
      let record=db.ingredients.find(item=>!item.hidden&&
        [item.name,item.nameEn,item.nameTh].some(value=>String(value||"").trim().toLowerCase()===spec.name.toLowerCase()));
      if(!record){
        const category=window.rbIngredientClassify(spec.name)||"";
        record={id:spec.id,name:spec.name,nameEn:spec.name,nameTh:"",aliases:[],categoryId:category,type:category,hidden:false};
        db.ingredients.push(record);
      }
      ids[spec.name]=String(record.id);
    });
    const wrongCategory={id:"smoke-core-wrong-category",name:"Banana Spice",nameEn:"Banana Spice",nameTh:"",aliases:["ripe bananas"],categoryId:"spices",type:"spices",hidden:false};
    db.ingredients.push(wrongCategory);
    ids.WrongCategory=String(wrongCategory.id);
    persist();
    return ids;
  });
  await page.locator(".smart-import-launch button").click();
  const bananaBreadAcceptance=[
    "Serves: 8–10","Prep time: 5 minutes","Website: https://example.com/banana-bread",
    "Chocolate Chip Banana Bread","Ingredients",
    '* "3 ripe bananas, peeled and mashed"',
    '* "A pinch of salt (ระบุในขั้นตอนวิธีทำ)"',
    '* "140g golden caster sugar"'
  ].join("\n");
  await page.locator("#smartImportText").fill(bananaBreadAcceptance);
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const bananaBreadRows=await page.evaluate(()=>pendingSmartIngredients.map(item=>({
    name:item.name,used:item.used,unit:item.usageUnit,matched:!!item.matchId,
    matchId:String(item.matchId||""),prep:item.preparationNote||"",quantityNote:item.quantityNote||"",group:item.groupName||""
  })));
  assert.equal(bananaBreadRows.length,3,"Banana bread import must produce exactly three ingredient rows; recipe header metadata must never become cards.");
  assert.ok(!bananaBreadRows.some(item=>/serves|prep time|website|8–10|5 minutes/i.test(item.name)),
    "Serving, timing and source metadata must not become ingredient cards.");
  const bananaRow=bananaBreadRows.find(item=>/banana/i.test(item.name));
  assert.ok(bananaRow,"The banana ingredient must be present.");
  assert.equal(Number(bananaRow.used),3,"Banana quantity must be 3.");
  assert.equal(bananaRow.unit,"pcs","Banana quantity unit must be pcs.");
  assert.match(bananaRow.prep,/peeled and mashed/i,"Banana preparation note must be retained.");
  const bananaDebug=await page.evaluate(()=>pendingSmartIngredients.map(item=>({
    name:item.name,originalName:item.originalName||"",sourceText:item.sourceText||"",preparationNote:item.preparationNote||"",
    category:window.rbIngredientClassify?.(String(item.originalName||item.sourceText||item.name||"").replace(/^(?:ripe|golden|unsalted|salted)\s+/i,""))||"",
    matchId:item.matchId||"",candidateIds:item.candidateIds||[],
    candidates:(window.rbPureSmartCandidates?.(item.name)||[]).map(lib=>({id:lib.id,name:lib.name,categoryId:lib.categoryId||"",systemCategoryId:lib.systemCategoryId||""}))
  })));
  assert.ok(bananaRow.matched&&bananaRow.matchId===coreAliasFixture.Banana,
    "Ripe bananas must auto-match the Banana Library record. Debug: "+JSON.stringify(bananaDebug));
  assert.notEqual(bananaRow.matchId,coreAliasFixture.WrongCategory,
    "A fuzzy or alias candidate from another category must never override the valid Banana match.");
  const saltRow=bananaBreadRows.find(item=>/salt/i.test(item.name));
  assert.ok(saltRow&&saltRow.matched&&saltRow.matchId===coreAliasFixture.Salt,"A pinch of salt must auto-match Salt.");
  assert.match(saltRow.quantityNote,/pinch/i,"Pinch must remain an approximate quantity note.");
  const casterSugarRow=bananaBreadRows.find(item=>/caster sugar/i.test(item.name));
  assert.ok(casterSugarRow&&casterSugarRow.matched&&casterSugarRow.matchId===coreAliasFixture["Caster Sugar"],
    "Golden caster sugar must prefer the longer Caster Sugar core alias over generic Sugar.");
  assert.ok(!bananaBreadRows.some(item=>/^mashed$/i.test(item.name)||/^mashed$/i.test(item.group)),
    "MASHED must not become a separate ingredient or category.");
  const bananaBreadReview=await page.locator("#smartImportReviewList").innerText();
  assert.doesNotMatch(bananaBreadReview,/^\s*MASHED\s*$/mi,"MASHED must not appear as a section label.");
  await page.evaluate(()=>closeSmartImport());
  await page.evaluate(()=>{db.ingredients=db.ingredients.filter(item=>!/^smoke-core-/.test(String(item.id)));persist();});

  // Recipe save and reload persistence.
  await page.locator("#rName").fill("Playwright Recipe Persistence");
  await page.locator("#rYield").fill("10");
  await page.locator('#editor button.primary[onclick="saveRecipe()"]').click();
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).waitFor();
  const savedState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  const savedRecipe = savedState.recipes.find(recipe =>
    recipe.name === "Playwright Recipe Persistence"
  );
  assert.ok(savedRecipe, "Recipe must be saved to the local database");
  const savedRecipeOnly=savedRecipe.ingredients.find(item=>String(item.name||"").toLowerCase()==="dragonfruit powder");
  assert.ok(savedRecipeOnly,"The recipe-only ingredient must persist with the saved recipe.");
  assert.equal(savedRecipeOnly.ingredientId||"","",
    "The recipe-only ingredient must remain unlinked from the Ingredient Library.");

  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).waitFor();


  // New recipe drafts must autosave when leaving the editor and resume without a popup.
  await page.locator("#recipes button.primary").click();
  await page.locator("#rName").fill("Playwright Draft Resume");
  await page.locator("#rInstructions").fill("Draft method survives navigation.");
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  const draftState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_recipe_draft") || "[]")
  );
  assert.ok(
    draftState.some(draft => draft.name === "Playwright Draft Resume"),
    "Leaving a new recipe editor must save its draft"
  );
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Draft Resume"
  }).waitFor();

  // A saved draft can be deleted directly from the Recipe collection.
  await page.locator("#recipes button.primary").click();
  await page.locator("#rName").fill("Playwright Draft Delete");
  await page.locator("#rInstructions").fill("This draft should be removable.");
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const deletableDraft = page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Draft Delete"
  });
  await deletableDraft.waitFor();
  assert.equal(await deletableDraft.locator(".recipe-delete-draft").count(), 1,
    "Every draft in the Recipe collection must expose a Delete action.");
  const revisionDraftId=await deletableDraft.locator(".recipe-delete-draft").getAttribute("data-draft-id");
  await page.evaluate(id=>{
    const original=window.confirm;
    window.confirm=()=>{
      const key="rebel_baker_v10_recipe_draft";
      const records=JSON.parse(localStorage.getItem(key)||"[]");
      const draft=records.find(item=>String(item.draftId)===String(id));
      draft.instructions="Newer revision written while delete confirmation was open.";
      localStorage.setItem(key,JSON.stringify(records));
      return true;
    };
    try{deleteRecipeDraftById(id);}finally{window.confirm=original;}
  },revisionDraftId);
  assert.equal(await page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Draft Delete"
  }).count(), 1, "A draft updated while confirmation is open must not be deleted.");
  assert.ok(await page.evaluate(id=>
    JSON.parse(localStorage.getItem("rebel_baker_v10_recipe_draft")||"[]")
      .some(draft=>String(draft.draftId)===String(id)&&
        draft.instructions==="Newer revision written while delete confirmation was open."),revisionDraftId),
    "The newer revision must remain intact when deletion detects a concurrent edit.");
  await deletableDraft.locator(".recipe-delete-draft").click();
  assert.equal(await page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Draft Delete"
  }).count(), 0, "Deleting a draft must remove it from the Recipe collection.");
  assert.equal(await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_recipe_draft") || "[]")
      .some(draft => draft.name === "Playwright Draft Delete")
  ), false, "Deleting a draft must remove its saved local draft data.");

  await page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Draft Resume"
  }).locator(".recipe-open-name").click();
  await page.locator("#rName").waitFor({ state: "visible" });
  assert.equal(await page.locator("#rName").inputValue(), "Playwright Draft Resume");
  assert.equal(await page.locator("#rInstructions").inputValue(), "Draft method survives navigation.");

  // An unsaved edit to an existing recipe is a deletable draft, not the saved recipe.
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const persistenceRow = page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  });
  await persistenceRow.locator(".recipe-open-name").click();
  await page.locator("#recipeViewContent button.primary").click();
  await page.locator("#rInstructions").fill("Temporary unsaved edit to remove.");
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const editDraftRow = page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  });
  assert.equal(await editDraftRow.locator(".recipe-delete-draft").count(), 1,
    "A saved recipe with unsaved changes must expose a separate Delete Draft action.");
  await editDraftRow.locator(".recipe-delete-draft").click();
  assert.equal(await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).count(), 1, "Deleting an edit draft must not delete its saved recipe.");
  assert.equal(await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).locator(".recipe-delete-draft").count(), 0,
    "Deleting an edit draft must remove only the unsaved revision.");

  // A fresh editing session for that saved recipe must be able to autosave again.
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).locator(".recipe-open-name").click();
  await page.locator("#recipeViewContent button.primary").click();
  await page.locator("#rInstructions").fill("A new edit after draft deletion.");
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const newEditDraftRow = page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  });
  assert.equal(await newEditDraftRow.locator(".recipe-delete-draft").count(), 1,
    "Starting a new edit after deleting a draft must not inherit the old deletion lock.");
  await newEditDraftRow.locator(".recipe-delete-draft").click();
  assert.equal(await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).count(), 1);

  // Cross-tab deletion must stop another open editor from recreating a deleted draft.
  await page.locator("#recipes button.primary").click();
  await page.locator("#rName").fill("Playwright Cross Tab Draft");
  await page.locator("#rInstructions").fill("Original cross-tab draft.");
  await page.locator('.bottom-nav button[data-page="ingredients"]').click();
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const crossTabRow = page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Cross Tab Draft"
  });
  await crossTabRow.waitFor();
  const secondPage = await context.newPage();
  secondPage.on("dialog", dialog => dialog.accept());
  await secondPage.setViewportSize({width:390,height:844});
  await secondPage.goto("http://127.0.0.1:4173/", {waitUntil:"networkidle"});
  await secondPage.locator("#rbStartupGate").waitFor({state:"hidden",timeout:15000});
  await secondPage.locator('.bottom-nav button[data-page="recipes"]').click();
  await secondPage.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Cross Tab Draft"
  }).locator(".recipe-open-name").click();
  await secondPage.locator("#rInstructions").fill("A stale tab must not restore this deleted draft.");
  await secondPage.waitForTimeout(350);
  const staleDraftSnapshot=await secondPage.evaluate(name=>
    JSON.parse(localStorage.getItem("rebel_baker_v10_recipe_draft")||"[]")
      .find(draft=>draft.name===name), "Playwright Cross Tab Draft");
  assert.ok(staleDraftSnapshot,"The second tab must have a real saved draft before deletion.");
  await crossTabRow.locator(".recipe-delete-draft").click();
  await secondPage.evaluate(() => saveRecipeDraft());
  // Simulate a tab on the previous app release that ignores tombstones and
  // writes its stale local draft back after the new app has deleted it.
  await page.evaluate(snapshot=>{
    const frame=document.createElement("iframe");
    frame.src="about:blank";
    document.body.appendChild(frame);
    const key="rebel_baker_v10_recipe_draft";
    const records=JSON.parse(frame.contentWindow.localStorage.getItem(key)||"[]");
    records.push(snapshot);
    frame.contentWindow.localStorage.setItem(key,JSON.stringify(records));
    frame.remove();
  },staleDraftSnapshot);
  await page.waitForFunction(()=>
    !readRecipeDrafts().some(draft=>draft.name==="Playwright Cross Tab Draft")
  );
  await secondPage.locator("#rInstructions").fill("Attempted autosave after deletion.");
  await secondPage.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  assert.equal(await page.locator("#recipeList .draft-item").filter({
    hasText: "Playwright Cross Tab Draft"
  }).count(), 0, "A stale open tab must not recreate a deleted draft.");
  assert.equal(await page.evaluate(() =>
    readRecipeDrafts().some(draft => draft.name === "Playwright Cross Tab Draft")
  ), false, "Cross-tab autosave must respect the deletion tombstone without rewriting a stale shared snapshot.");
  await secondPage.close();

  // Deleting a saved recipe must also block an edit session in another tab
  // even when that tab had not created a draft record before deletion.
  await page.locator("#recipes button.primary").click();
  await page.locator("#rName").fill("Playwright Saved Recipe Cross Tab Delete");
  await page.locator("#rInstructions").fill("Original saved method.");
  await page.locator('#editor button.primary[onclick="saveRecipe()"]').click();
  const savedCrossTabRow=page.locator("#recipeList .recipe-item").filter({
    hasText:"Playwright Saved Recipe Cross Tab Delete"
  });
  await savedCrossTabRow.waitFor();
  const savedCrossTabId=await savedCrossTabRow.locator(".recipe-delete-action[data-recipe-id]").getAttribute("data-recipe-id");
  const savedEditPage=await context.newPage();
  savedEditPage.on("dialog",dialog=>dialog.accept());
  await savedEditPage.setViewportSize({width:390,height:844});
  await savedEditPage.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
  await savedEditPage.locator("#rbStartupGate").waitFor({state:"hidden",timeout:15000});
  await savedEditPage.locator('.bottom-nav button[data-page="recipes"]').click();
  await savedEditPage.locator("#recipeList .recipe-item").filter({
    hasText:"Playwright Saved Recipe Cross Tab Delete"
  }).locator(".recipe-open-name").click();
  await savedEditPage.locator("#recipeViewContent button.primary").click();
  await savedCrossTabRow.locator(".recipe-delete-action[data-recipe-id]").click();
  await savedEditPage.locator("#rInstructions").fill("A stale editor must not recreate a deleted recipe draft.");
  await savedEditPage.evaluate(()=>saveRecipeDraft());
  assert.equal(await savedEditPage.evaluate(id=>
    readRecipeDrafts().some(draft=>String(draft.editing)===String(id)),savedCrossTabId),false,
    "A stale edit session with no pre-existing draft must not recreate a draft after its saved recipe is deleted.");
  await savedEditPage.close();

  // Editing a saved recipe must preserve a prior version before replacing it.
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).locator(".recipe-open-name").click();
  await page.locator("#recipeViewContent button.primary").click();
  await page.locator("#rbVersionNote").fill("Lifecycle regression test");
  await page.locator("#rInstructions").fill("Updated method for version history.");
  await page.locator('#editor button.primary[onclick="saveRecipe()"]').click();
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).waitFor();
  const versionState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.ok(
    versionState.recipeVersions.some(version =>
      version.recipeName === "Playwright Recipe Persistence" &&
      version.changeNote === "Lifecycle regression test" &&
      version.snapshot.instructions === ""
    ),
    "Saving an edited recipe must archive the previous version and its change note"
  );



  const restoredDraftState=await page.evaluate(()=>{
    const recipe=db.recipes.find(item=>item.name==="Playwright Recipe Persistence");
    const version=db.recipeVersions.find(item=>item.recipeName==="Playwright Recipe Persistence"&&item.changeNote==="Lifecycle regression test");
    editRecipe(recipe.id);
    $("rInstructions").value="Unsaved edits before restoring history.";
    saveRecipeDraft();
    const originalDraftId=activeDraftId;
    const originalConfirm=window.confirm;
    window.confirm=()=>true;
    try{rbRestoreRecipeVersion(version.id);}finally{window.confirm=originalConfirm;}
    saveRecipeDraft();
    const drafts=readRecipeDrafts().filter(item=>String(item.editing)===String(recipe.id));
    const result={originalDraftId,activeDraftId,instructions:$("rInstructions").value,draftCount:drafts.length,draftId:drafts[0]?.draftId,draftInstructions:drafts[0]?.instructions};
    clearRecipeDraft();
    showPage("dashboard");
    return result;
  });
  assert.equal(restoredDraftState.activeDraftId,restoredDraftState.originalDraftId,
    "Restoring a previous version must reuse the existing recipe edit draft ID.");
  assert.equal(restoredDraftState.draftId,restoredDraftState.originalDraftId,
    "The restored version must replace the existing draft rather than creating an unreachable second draft.");
  assert.equal(restoredDraftState.draftCount,1,
    "A recipe must have only one active edit draft after restoring a historical version.");
  assert.equal(restoredDraftState.instructions,"",
    "The historical version must load its original Method into the editor.");
  assert.equal(restoredDraftState.draftInstructions,"",
    "The restored Method must be saved back into the existing draft record.");

  // Recipe history must provide a true side-by-side comparison of prior and current saves.
  await page.evaluate(()=>showPage("recipes"));
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).locator(".recipe-open-name").click();
  await page.locator("#recipeViewContent button.primary").click();
  await page.locator("#rbRecipeHistoryDetails summary").click();
  await page.locator("#rbRecipeHistory [data-rb-compare]").first().click();
  await page.locator("#rbVersionCompare .rb-version-compare-column").nth(1).waitFor();
  assert.equal(
    await page.locator("#rbVersionCompare .rb-version-compare-column").count(),
    2,
    "Version comparison must show previous and current recipe columns"
  );
  assert.ok(
    await page.locator("#rbVersionCompare").innerText().then(value =>
      value.includes("Updated method for version history.") &&
      value.includes("Previous version") &&
      value.includes("Current saved recipe")
    ),
    "Version comparison must show the previous and current saved method"
  );
  await page.locator("[data-rb-close-compare]").click();

  // Production must consume the earliest-expiring lots first and preserve cost traceability.
  // Seed an inventory fixture directly; Smart Import no longer exposes a global Create action.
  const createdIngredient=await page.evaluate(recipeId=>{
    const item={
      id:"smoke-stock-ingredient",name:"Black Garlic Powder",nameEn:"Black Garlic Powder",nameTh:"",
      type:"others",categoryId:"others",source:"user",hidden:false,aliases:[],
      packQty:100,packUnit:"g",packPrice:100
    };
    db.ingredients.push(item);
    const recipe=db.recipes.find(x=>String(x.id)===String(recipeId));
    if(!recipe||!recipe.ingredients?.length)throw new Error("Saved test recipe needs an ingredient row for FEFO.");
    recipe.ingredients[0]={...recipe.ingredients[0],name:item.name,ingredientId:item.id,used:8,unit:"g",usageUnit:"g",buyUnit:"g"};
    recipe.cost=8;
    recipe.costStatus="complete";
    persist();
    return item;
  },savedRecipe.id);
  await page.locator('.bottom-nav button[data-page="studio"]').click();
  await page.locator('[data-studio-tab="stock"]').click();
  await page.locator("#rbStockIngredient").selectOption(createdIngredient.id);
  await page.locator("#rbStockBatch").fill("FEFO early lot");
  await page.locator("#rbStockQty").fill("5");
  await page.locator("#rbStockUnit").selectOption("g");
  await page.locator("#rbStockPrice").fill("50");
  await page.locator("#rbStockPurchaseDate").fill("2026-12-01");
  await page.locator("#rbStockExpiry").fill("2026-12-10");
  await page.locator("#studio-stock button.primary").filter({
    hasText: "RECEIVE STOCK"
  }).click();
  await page.locator("#rbStockIngredient").selectOption(createdIngredient.id);
  await page.locator("#rbStockBatch").fill("FEFO later lot");
  await page.locator("#rbStockQty").fill("10");
  await page.locator("#rbStockUnit").selectOption("g");
  await page.locator("#rbStockPrice").fill("100");
  await page.locator("#rbStockPurchaseDate").fill("2026-12-02");
  await page.locator("#rbStockExpiry").fill("2026-12-20");
  await page.locator("#studio-stock button.primary").filter({
    hasText: "RECEIVE STOCK"
  }).click();
  const receivedLots = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local")).stockLots
  );
  const earlyLot = receivedLots.find(lot => lot.batch === "FEFO early lot");
  const laterLot = receivedLots.find(lot => lot.batch === "FEFO later lot");
  assert.ok(earlyLot && laterLot, "Both stock lots must be recorded");

  await page.locator('.bottom-nav button[data-page="products"]').click();
  await page.locator("#rbProductName").fill("Playwright FEFO Batch");
  await page.locator("#rbProductRecipe").selectOption(savedRecipe.id);
  await page.locator("#rbProductQty").fill("10");
  await page.locator("#rbProductSold").fill("0");
  await page.locator("#rbProductDate").fill("2026-12-07");
  await page.locator("#rbProductBestBefore").fill("2026-12-14");
  await page.locator("#rbProductStorage").fill("Room temperature");
  await page.locator("#rbConsumeStock").check();
  await page.locator('#products button.primary[onclick="rbSaveProductBatch()"]').click();
  const producedState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  const producedBatch = producedState.productBatches.find(batch =>
    batch.name === "Playwright FEFO Batch"
  );
  assert.ok(producedBatch, "Production batch must be saved");
  assert.equal(producedBatch.stockTraceabilityStatus, "complete");
  assert.deepEqual(
    producedBatch.consumedLots.map(link => [link.lotId, link.quantity]),
    [[earlyLot.id, 5], [laterLot.id, 3]],
    "FEFO must exhaust the earliest expiry lot before using the later lot"
  );
  assert.equal(producedBatch.batchCost, 80);
  assert.equal(
    producedState.stockLots.find(lot => lot.id === earlyLot.id).remaining,
    0
  );
  assert.equal(
    producedState.stockLots.find(lot => lot.id === laterLot.id).remaining,
    7
  );

  // An insufficient second production must be rejected without partial stock deduction.
  await page.locator("#rbProductName").fill("Playwright FEFO Shortage");
  await page.locator("#rbProductRecipe").selectOption(savedRecipe.id);
  await page.locator("#rbProductQty").fill("10");
  await page.locator("#rbProductSold").fill("0");
  await page.locator('#products button.primary[onclick="rbSaveProductBatch()"]').click();
  const shortageState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.ok(
    !shortageState.productBatches.some(batch => batch.name === "Playwright FEFO Shortage"),
    "Insufficient stock must not create a production batch"
  );
  assert.deepEqual(
    shortageState.stockLots.map(lot => [lot.id, lot.remaining]),
    producedState.stockLots.map(lot => [lot.id, lot.remaining]),
    "Insufficient stock must not deduct any lot quantity"
  );

  // Deleting a recipe must remove the saved record after explicit confirmation.
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  await page.locator("#recipeList .recipe-item").filter({
    hasText: "Playwright Recipe Persistence"
  }).locator(".recipe-open-name").click();
  await page.locator("#recipeViewContent button.primary").click();
  await page.locator("#deleteRecipeButton").click();
  const afterDelete = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.ok(
    !afterDelete.recipes.some(recipe => recipe.name === "Playwright Recipe Persistence"),
    "Confirmed recipe deletion must remove the recipe"
  );
  assert.ok(
    afterDelete.recipeVersions.some(version =>
      version.recipeName === "Playwright Recipe Persistence"
    ),
    "Deleting a recipe must not erase its historical version record"
  );


  // Full backup must be exportable and checksum validation must reject tampering
  // without changing the currently stored database.
  await page.locator('.bottom-nav button[data-page="settings"]').click();
  const [backupDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#rbBackupExportButton").click()
  ]);
  const backupPath = await backupDownload.path();
  assert.ok(backupPath, "Full backup export must produce a file");
  const backup = JSON.parse(await readFile(backupPath, "utf8"));
  assert.equal(backup.integrity.algorithm, "SHA-256");
  assert.ok(backup.integrity.checksum);
  assert.ok(backup.payload.database && Array.isArray(backup.payload.database.recipes));
  assert.ok(backup.payload.database.recipeVersions, "Backup must include recipe version history");

  const beforeTamperRestore = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  const corruptedBackup = structuredClone(backup);
  if (corruptedBackup.payload.database.recipes.length) {
    corruptedBackup.payload.database.recipes[0].name += " CORRUPTED";
  } else {
    corruptedBackup.payload.database.ingredients.push({
      id: "tampered-backup-item", name: "Tampered ingredient"
    });
  }
  await page.locator("#rbBackupFileInput").setInputFiles({
    name: "corrupted-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(corruptedBackup))
  });
  await page.locator("#rbBackupStatus").filter({
    hasText: "Checksum"
  }).waitFor({ timeout: 10000 });
  const afterTamperRestore = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.deepEqual(
    afterTamperRestore.recipes,
    beforeTamperRestore.recipes,
    "A tampered backup must not overwrite current recipes"
  );
  assert.deepEqual(
    afterTamperRestore.ingredients,
    beforeTamperRestore.ingredients,
    "A tampered backup must not overwrite current ingredients"
  );

  // The untouched backup must pass integrity checks and restore successfully.
  await page.locator("#rbBackupFileInput").setInputFiles({
    name: "valid-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await page.locator("#rbBackupStatus").filter({
    hasText: "Restore สำเร็จ"
  }).waitFor({ timeout: 15000 });
  const afterValidRestore = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rebel_baker_v10_local"))
  );
  assert.deepEqual(
    afterValidRestore.recipes,
    backup.payload.database.recipes,
    "A valid backup must restore the exported recipe data"
  );


  // Complex external recipe regression: Honey Toffee Cake with two separately
  // grouped components, egg-yolk/egg-white subgroups, and full method retention.
  const honeySource = [
    "HONEY TOFFEE CAKE",
    "Yield: 8 pieces",
    "Part 1: Cake Batter",
    "Ingredients:",
    "Egg yolks:",
    "4 egg yolks",
    "80 g Bakery Sugar",
    "40 g milk",
    "60 g water",
    "75 g rice bran oil",
    "100 g cake flour",
    "about 15 g cocoa powder",
    "4 g baking powder",
    "1/4 tsp salt",
    "Egg whites:",
    "4 egg whites",
    "60 g Bakery Sugar",
    "Method 1-8:",
    "1. Prepare an 8x8 pan with baking paper.",
    "2. Mix egg yolks and sugar.",
    "3. Add milk, water and oil.",
    "4. Sift cake flour, cocoa, baking powder and salt, then mix smooth.",
    "5. Whip egg whites until foamy, add sugar gradually and whip to stiff peaks.",
    "6. Fold meringue into yolk mixture in 2-3 additions.",
    "7. Pour into the pan and level.",
    "8. Bake until cooked and cool before topping.",
    "Part 2: Toffee Topping",
    "Ingredients:",
    "96 g salted butter",
    "96 g Bakery Sugar",
    "10 g honey",
    "46 g milk (26 g + 20 g)",
    "10 g cake flour",
    "128 g cashews",
    "Method 1-8:",
    "1. Prepare cashews.",
    "2. Melt butter, sugar and honey together in a pot.",
    "3. Add 26 g milk.",
    "4. Mix cake flour with remaining 20 g milk.",
    "5. Add flour mixture into pot and stir.",
    "6. Add cashews and mix.",
    "7. Pour topping over the prepared cake and spread.",
    "8. Bake until topping is golden and cashews are fragrant.",
    "Notes:",
    "No SP, no coffee, no syrup. Use milk instead of evaporated milk. Use Bakery Sugar."
  ].join("\n");
  const honeyParsed = await page.evaluate(source => window.parseSmartRecipeContent(source), honeySource);
  assert.equal(honeyParsed.recipeName, "HONEY TOFFEE CAKE");
  assert.equal(honeyParsed.yieldValue, "8");
  assert.deepEqual(honeyParsed.components.map(x => x.title), ["Cake Batter", "Toffee Topping"]);
  assert.equal(honeyParsed.ingredients.length, 17, `All 17 cake and toffee ingredients must be retained; received ${honeyParsed.ingredients.map(x => `${x.name} [${x.groupName}]`).join(" | ")}`);
  assert.equal(honeyParsed.ingredients.filter(x => x.groupName === "Cake Batter").length, 11);
  assert.equal(honeyParsed.ingredients.filter(x => x.groupName === "Toffee Topping").length, 6);
  assert.match(honeyParsed.instructions, /Cake Batter[\s\S]*8\. Bake until cooked/);
  assert.match(honeyParsed.instructions, /Toffee Topping[\s\S]*8\. Bake until topping is golden/);
  assert.match(honeyParsed.notes, /No SP, no coffee, no syrup/);

  // External multi-part cake from Anna Olson: caramel, cake, crumble and frosting.
  const externalSource = [
    "Salted Caramel Layer Cake",
    "Makes one 8-inch (20 cm) 3-layer cake",
    "Salted Caramel:",
    "1/4 cup water",
    "2 cups granulated sugar",
    "1 tsp white vinegar",
    "1 cup whipping cream",
    "1/2 cup unsalted butter",
    "2 tsp flaked sea salt",
    "Cake:",
    "2 cups all-purpose flour",
    "3/4 cup granulated sugar",
    "1/2 tsp fine salt",
    "3/4 cup dark brown sugar",
    "1/2 cup unsalted butter",
    "2/3 cup buttermilk",
    "3 large eggs",
    "2 tsp vanilla extract",
    "1 Tbsp white vinegar",
    "1 tsp baking soda",
    "Crumble:",
    "1 cup all-purpose flour",
    "1/3 cup dark brown sugar",
    "1/4 cup granulated sugar",
    "6 Tbsp unsalted butter",
    "1/2 tsp flaked sea salt",
    "Frosting:",
    "1 lb unsalted butter",
    "1 1/2 packages cream cheese",
    "2 to 3 cups icing sugar",
    "1/4 cup salted caramel sauce",
    "Directions:",
    "1. Make the salted caramel and chill for at least 2 hours.",
    "2. Prepare three 8-inch cake pans.",
    "3. Mix the dry ingredients and blend in the butter.",
    "4. Add buttermilk, eggs and vanilla, then mix until fluffy.",
    "5. Divide batter between pans and bake for 25-30 minutes.",
    "6. Make the crumble and bake until golden.",
    "7. Beat butter and cream cheese, then add icing sugar and caramel.",
    "8. Assemble cake layers with frosting, caramel and crumble.",
    "9. Decorate the cake with caramel drips and remaining crumble.",
    "10. Chill for at least 2 hours before slicing."
  ].join("\n");
  const externalParsed = await page.evaluate(source => window.parseSmartRecipeContent(source), externalSource);
  assert.equal(externalParsed.recipeName, "Salted Caramel Layer Cake");
  assert.deepEqual(externalParsed.components.map(x => x.title), ["Salted Caramel", "Cake", "Crumble", "Frosting"]);
  assert.ok(externalParsed.ingredients.length >= 25, "External recipe parser must retain the multi-part ingredient list");
  const creamCheese=externalParsed.ingredients.find(x => /cream cheese/i.test(x.name));
  assert.ok(creamCheese, "Package quantities must not drop Cream Cheese.");
  assert.equal(creamCheese.used,1.5);
  assert.equal(creamCheese.usageUnit,"package");
  const icingSugar=externalParsed.ingredients.find(x => /icing sugar/i.test(x.originalName || x.name));
  assert.ok(icingSugar, "Ranged quantities must not drop ingredients when the Library uses a canonical synonym");
  assert.equal(icingSugar.used,2);
  assert.equal(icingSugar.usageUnit,"cup");
  assert.equal(icingSugar.quantityNote,"2–3 cups");
  assert.match(externalParsed.instructions, /10\. Chill for at least 2 hours/);

  // A second independent external source: Danish pastry with five components.
  const danishSource = [
    "Danish Pastry",
    "Dough",
    "32 tablespoons unsalted butter",
    "5 1/2 cups all-purpose flour",
    "1/3 cup granulated sugar",
    "4 teaspoons instant yeast",
    "2 1/2 teaspoons table salt",
    "1/2 teaspoon ground cardamom",
    "1 teaspoon vanilla extract",
    "1 cup milk",
    "1/3 to 1/2 cup water",
    "2 large eggs",
    "Cheese filling",
    "half an 8-ounce package cream cheese",
    "1/2 cup cottage cheese or ricotta cheese",
    "3 tablespoons granulated sugar",
    "1 large egg",
    "1/4 teaspoon table salt",
    "Fruit filling",
    "about 1 to 1 1/4 cups jam or fruit pie filling",
    "Topping",
    "1 large egg white",
    "Glaze",
    "1 1/2 cups confectioners sugar",
    "2 to 2 1/2 tablespoons water or milk",
    "Directions:",
    "1. Mix the dough ingredients and refrigerate overnight.",
    "2. Prepare the cheese filling until smooth.",
    "3. Shape the dough and add the selected fruit filling.",
    "4. Brush with egg wash and bake until golden.",
    "5. Mix the glaze and drizzle over cooled pastries."
  ].join("\n");
  const danishParsed = await page.evaluate(source => window.parseSmartRecipeContent(source), danishSource);
  assert.equal(danishParsed.recipeName, "Danish Pastry");
  assert.deepEqual(danishParsed.components.map(x => x.title), ["Dough", "Cheese filling", "Fruit filling", "Topping", "Glaze"]);
  assert.ok(danishParsed.ingredients.length >= 18, "Danish pastry ingredients must not collapse into one group or disappear");
  assert.ok(danishParsed.ingredients.every(x => x.groupName), "Each Danish ingredient must retain its component association");
  assert.match(danishParsed.instructions, /5\. Mix the glaze and drizzle over cooled pastries/);



  // Layer headings must survive the real Import -> Recipe save -> Recipe read flow.
  await page.evaluate(() => showPage("dashboard"));
  await page.evaluate(() => {
    db.ingredients.push(
      {
        id: "smoke-heavy-cream",
        name: "Heavy Cream",
        nameEn: "Heavy Cream",
        nameTh: "",
        aliases: ["Heavy whipping cream"],
        type: "dairy",
        categoryId: "dairy",
        packQty: 0, packUnit: "g", packPrice: 0,
        hidden: false
      },
      {
        id: "smoke-whole-milk",
        name: "Whole Milk",
        nameEn: "Whole Milk",
        nameTh: "",
        aliases: [],
        type: "dairy",
        categoryId: "dairy",
        packQty: 0, packUnit: "ml", packPrice: 0,
        hidden: false
      },
      {
        id: "smoke-almond-flour",
        name: "Almond Flour",
        nameEn: "Almond Flour",
        nameTh: "แป้งอัลมอนด์",
        aliases: ["Fine almond flour"],
        type: "flour_grains",
        categoryId: "flour_grains",
        packQty: 0, packUnit: "g", packPrice: 0,
        hidden: false
      }
    );
    persist();
    renderLibrary();
  });
  await page.locator("#dashboard .hero-copy button.primary").click();
  await page.locator("#editor").waitFor({ state: "visible" });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill([
    "Emerald Layer Category Acceptance",
    "[LAYER 1: Pandan Joconde Biscuit]",
    "Ingredients",
    "- Fine almond flour 90g",
    ">> วิธีทำ: Mix the almond flour into the joconde batter.",
    "[LAYER 2: Almond Crunch]",
    "Ingredients",
    "- Sheep Milk 50g",
    ">> Method: Fold the whipping cream into the mousse.",
    "[DECORATION & ASSEMBLY]",
    "- Assemble the layers and freeze overnight."
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({ state: "visible" });
  const almondRow=page.locator("#smartImportReviewList .smart-review-item").filter({hasText:"Fine almond flour"});
  const almondPicker=almondRow.locator("select[data-smart-index]");
  await almondRow.locator("input.rb-smart-library-search").fill("almond flour");
  await almondPicker.selectOption("lib:smoke-almond-flour");
  assert.equal(await almondPicker.inputValue(),"lib:smoke-almond-flour",
    "A category-scoped search must let the user choose the matching almond flour item.");
  const creamRow = page.locator("#smartImportReviewList .smart-review-item").filter({hasText:"Sheep Milk"});
  const creamPicker = creamRow.locator("select[data-smart-index]");
  assert.equal(await creamPicker.inputValue(),"recipe",
    "Sheep Milk must remain recipe-only until the user chooses a Library item.");
  const searchInput=creamRow.locator("input.rb-smart-library-search");
  await searchInput.fill("Heavy Cream");
  await creamPicker.selectOption("lib:smoke-heavy-cream");
  assert.equal(await creamPicker.inputValue(),"lib:smoke-heavy-cream",
    "Library search must link the selected existing ingredient.");
  await searchInput.fill("Whole Milk");
  await creamPicker.selectOption("lib:smoke-whole-milk");
  assert.equal(await creamPicker.inputValue(),"lib:smoke-whole-milk",
    "A manual Library selection must remain editable.");
  await searchInput.fill("Heavy Cream");
  await creamPicker.selectOption("lib:smoke-heavy-cream");
  assert.equal(await creamPicker.inputValue(),"lib:smoke-heavy-cream",
    "The user must be able to change the selection repeatedly before import.");
  await page.locator("#smartImportReview button.primary").click();
  const layerEditorState = await page.evaluate(() => ({
    groups: [...document.querySelectorAll("#ingredientRows .ingredient-group-row .ingredient-group-name")].map(x => x.value),
    rows: [...document.querySelectorAll("#ingredientRows .ingredient-data-row")].map(row => ({
      name: row.querySelector(".name-input")?.value,
      libraryId: row.dataset.libraryId
    })).filter(row => row.name)
  }));
  assert.ok(layerEditorState.groups.includes("Pandan Joconde Biscuit"), "Layer 1 heading must be visible in the Recipe editor.");
  assert.ok(layerEditorState.groups.includes("Almond Crunch"), "Layer 2 heading must be visible in the Recipe editor.");
  assert.ok(layerEditorState.rows.some(row => row.libraryId === "smoke-heavy-cream"),
    "Manual Library search must link the chosen existing Almond Flour record.");
  assert.equal(await page.evaluate(() => db.ingredients.filter(x => x.id === "smoke-heavy-cream").length), 1,
    "Choosing an existing Library result must not create a duplicate ingredient.");
  assert.deepEqual(await page.evaluate(() => db.ingredients.find(x=>x.id==="smoke-heavy-cream").aliases),
    ["Heavy whipping cream"],
    "A manual substitution must not teach the Library that Whipping Cream and Heavy Cream are synonyms.");
  await page.locator("#editor .recipe-actions button.primary").click();
  await page.locator("#recipes").waitFor({ state: "visible" });
  await page.locator("#recipeList .recipe-open-name").filter({ hasText: "Emerald Layer Category Acceptance" }).click();
  await page.locator("#recipeView").waitFor({ state: "visible" });
  const recipeHeadings = await page.locator("#recipeViewContent .recipe-view-group").allTextContents();
  assert.ok(recipeHeadings.includes("Pandan Joconde Biscuit"), "Layer 1 heading must remain visible in the saved Recipe.");
  assert.ok(recipeHeadings.includes("Almond Crunch"), "Layer 2 heading must remain visible in the saved Recipe.");
  const methodText = await page.locator("#recipeViewContent .recipe-method-prose").innerText();
  assert.match(methodText, /Pandan Joconde Biscuit/);
  assert.match(methodText, /Almond Crunch/);
  assert.match(methodText, /Assemble the layers and freeze overnight/);
  assert.match(methodText, /Fold the whipping cream into the mousse/);

  // When the detected category has no visible Library items, never leak options
  // from another category and never unhide the hidden records to force a match.
  await page.evaluate(() => {
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  // A previous successful batch must be cleared before a later failed parse.
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Previous Batch\nIngredients\nHeavy Cream 80 g");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  await page.evaluate(() => backToSmartImport());

  const hiddenDairyState = await page.evaluate(() => {
    const category=window.rbIngredientClassify("Heavy Cream");
    const records=db.ingredients.filter(item=>String(item.categoryId||item.type||"").toLowerCase()===String(category).toLowerCase());
    const previous=records.map(item=>({id:item.id,hidden:!!item.hidden}));
    records.forEach(item=>item.hidden=true);
    persist();
    return {category,previous};
  });
  assert.equal(hiddenDairyState.category, "dairy",
    "The test ingredient must be classified into Dairy before testing the empty-category case.");
  const noIngredientSource="A short paragraph about a cake with no ingredient list or quantities."; 
  assert.equal(await page.evaluate(source=>window.parseSmartRecipeContent(source).ingredients.length,noIngredientSource),0,
    "The stale-batch test source must genuinely parse to zero ingredients.");
  await page.locator("#smartImportText").fill(noIngredientSource);
  await page.locator("#smartImportEntry button.primary").click();
  assert.equal(await page.evaluate(()=>pendingSmartIngredients.length),0,
    "A failed/empty parse must not reuse the previous import batch.");
  assert.equal(await page.evaluate(()=>db.ingredients.filter(item=>String(item.categoryId||item.type||"").toLowerCase()==="dairy"&&!item.hidden).length),0,
    "A failed parse must not unhide or otherwise alter hidden Library records.");
  await page.locator("#smartImportText").fill("Empty Dairy Category\nIngredients\nHeavy Cream 80 g");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const emptyCategoryRow=page.locator("#smartImportReviewList .smart-review-item").first();
  const emptyCategorySelect=emptyCategoryRow.locator("select[data-smart-index]");
  const emptyCategoryValues=await emptyCategorySelect.locator("option").evaluateAll(options=>options.map(option=>option.value));
  assert.ok(!emptyCategoryValues.some(value=>value.startsWith("lib:")),
    "When no visible Dairy item exists, manual choices must not fall back to unrelated categories.");
  assert.match(await emptyCategoryRow.locator("input.rb-smart-library-search").getAttribute("placeholder"),/หมวดนี้/,
    "Search should remain category-scoped when classification is available.");
  await page.evaluate(()=>{
    const select=document.querySelector('#smartImportReviewList select[data-smart-index]');
    const option=document.createElement("option");
    option.value="lib:smoke-almond-flour";
    option.textContent="Almond Flour (injected stale/out-of-category option)";
    select.appendChild(option);
    select.value=option.value;
  });
  await page.locator("#smartImportReview button.primary").click();
  assert.equal(await page.locator("#ingredientRows .ingredient-data-row .name-input").first().inputValue(),"",
    "The final import handler must reject a stale or injected Library choice from another category.");
  const stillHidden=await page.evaluate(()=>db.ingredients.filter(item=>String(item.categoryId||item.type||"").toLowerCase()==="dairy"&&!item.hidden).map(item=>item.id));
  assert.deepEqual(stillHidden,[],
    "Smart Import must not unhide hidden Dairy records while attempting an automatic match.");
  await page.evaluate((previous)=>{
    closeSmartImport();
    showPage("dashboard");
    clearRecipeDraft();
    previous.forEach(entry=>{
      const item=db.ingredients.find(record=>String(record.id)===String(entry.id));
      if(item)item.hidden=entry.hidden;
    });
    persist();
    renderLibrary();
  },hiddenDairyState.previous);

  // Wild honey is a descriptor of Honey, not a separate Library ingredient.
  await page.evaluate(() => {
    let honey=window.rebelSmartCandidates("Honey").find(item=>!item.hidden&&
      [item.name,item.nameEn,item.nameTh].some(value=>String(value||"").toLowerCase()==="honey"||String(value||"")==="น้ำผึ้ง"));
    if(!honey){
      honey={id:"smoke-honey",name:"Honey",nameEn:"Honey",nameTh:"น้ำผึ้ง",
        type:"sweeteners",categoryId:"sweeteners",aliases:[],packQty:0,packUnit:"g",packPrice:0,hidden:false};
      db.ingredients.push(honey);
    }
    honey.hidden=false;
    persist();
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Wild Honey Test\nIngredients\nน้ำผึ้งป่า 20 g");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const wildHoneyRow=page.locator("#smartImportReviewList .smart-review-item").first();
  assert.equal(await wildHoneyRow.locator("select[data-smart-index]").inputValue(),"matched",
    "น้ำผึ้งป่า must automatically resolve to the canonical Honey Library record.");
  assert.match(await wildHoneyRow.textContent(),/Honey|น้ำผึ้ง/,
    "The selected Library identity must be Honey, not a new wild-honey ingredient.");
  assert.equal(await wildHoneyRow.locator("input.rb-smart-library-search").count(),0,
    "An automatic Honey match must not show a redundant search field.");
  assert.match(await wildHoneyRow.textContent(),/พบชื่อหลักใน Library/,
    "Wild Honey must visibly resolve to the canonical Honey Library item.");
  await page.locator("#smartImportReview button.primary").click();
  const honeyRowState=await page.locator("#ingredientRows .ingredient-data-row").evaluateAll(rows=>
    rows.filter(row=>row.querySelector(".name-input")?.value.trim()).map(row=>({
      name:row.querySelector(".name-input").value,
      libraryId:row.dataset.libraryId||""
    }))
  );
  assert.equal(honeyRowState.length,1);
  assert.ok(await page.evaluate(id=>db.ingredients.some(item=>String(item.id)===String(id)&&item.nameEn==="Honey"),honeyRowState[0].libraryId),
    "The imported wild-honey row must link to the canonical Honey record.");
  await page.evaluate(()=>{showPage("dashboard");clearRecipeDraft();});

  // A Smart Import preview must never unhide or persist a hidden Library item.
  const hiddenHoneyState=await page.evaluate(id=>{
    const item=db.ingredients.find(record=>String(record.id)===String(id));
    if(!item)throw new Error("Canonical Honey Library item missing from hidden-preview test.");
    const previous=!!item.hidden;
    item.hidden=true;
    persist();
    return {id:item.id,previous};
  },honeyRowState[0].libraryId);
  await page.evaluate(()=>newRecipe());
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Hidden Honey Preview\nIngredients\nน้ำผึ้งป่า 20 g");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const hiddenHoneyRow=page.locator("#smartImportReviewList .smart-review-item").first();
  assert.equal(await hiddenHoneyRow.locator("select[data-smart-index]").inputValue(),"recipe",
    "A hidden Honey record must not be offered as an automatic Smart Import match.");
  assert.equal(await hiddenHoneyRow.locator("input.rb-smart-library-search").count(),1,
    "A hidden match must remain unresolved and show the inline category-scoped search.");
  assert.equal(await page.evaluate(id=>!!db.ingredients.find(item=>String(item.id)===String(id))?.hidden,hiddenHoneyState.id),true,
    "Opening a Smart Import preview must not unhide the canonical Honey record.");
  await page.evaluate((state)=>{
    closeSmartImport();
    const item=db.ingredients.find(record=>String(record.id)===String(state.id));
    if(item)item.hidden=state.previous;
    persist();
    showPage("dashboard");
    clearRecipeDraft();
  },hiddenHoneyState);

  // Numeric Library IDs must survive rematching, review, and Apply unchanged.
  await page.evaluate(()=>{
    db.ingredients.push({id:987654321,name:"Numeric Match Test",nameTh:"",nameEn:"Numeric Match Test",categoryId:"others",type:"others",hidden:false});
    persist();
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Numeric ID Test\nIngredients\n10 g Numeric Match Test");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const numericMatchRow=page.locator("#smartImportReviewList .smart-review-item").first();
  assert.equal(await numericMatchRow.locator("select[data-smart-index]").inputValue(),"matched",
    "A numeric-ID Library record must remain automatically matched.");
  await page.locator("#smartImportReview button.primary").click();
  assert.equal(await page.locator("#ingredientRows .ingredient-data-row").first().getAttribute("data-library-id"),"987654321",
    "Apply must resolve a string matchId back to the original numeric Library ID.");
  await page.evaluate(()=>{
    db.ingredients=db.ingredients.filter(item=>String(item.id)!=="987654321");
    persist();
    showPage("dashboard");
    clearRecipeDraft();
  });

  // Uncertain ingredients search on demand; no Library-wide dropdown is shown.
  await page.evaluate(() => {
    newRecipe();
    window.__rbOriginalClassifyForTest=window.rbIngredientClassify;
    window.rbIngredientClassify=function(name){
      if(/mystery powder/i.test(String(name||"")))return "others";
      return window.__rbOriginalClassifyForTest(name);
    };
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Unknown Category\nIngredients\nMystery Powder 10 g");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const unknownCategoryRow=page.locator('#smartImportReviewList .smart-review-item[data-smart-review-index="0"]');
  const unknownCategorySelect=unknownCategoryRow.locator("select[data-smart-index]");
  const unknownCategoryValues=await unknownCategorySelect.locator("option").evaluateAll(options=>options.map(option=>option.value));
  const unknownCategoryIds=unknownCategoryValues.filter(value=>value.startsWith("lib:")).map(value=>value.slice(4));
  const onlySameCategory=await page.evaluate(ids=>ids.every(id=>{
    const item=db.ingredients.find(record=>String(record.id)===String(id));
    return item&&String(item.categoryId||item.type||"").toLowerCase()==="others";
  }),unknownCategoryIds);
  assert.equal(onlySameCategory,true,
    "Uncertain ingredients may show Library choices only from their detected category.");
  const unknownCategorySearch=unknownCategoryRow.locator("input.rb-smart-library-search");
  assert.equal(await unknownCategorySearch.count(),1,
    "An uncertain ingredient must offer an inline category-scoped search.");
  await unknownCategorySearch.fill("almond flour");
  await unknownCategorySelect.selectOption("lib:smoke-almond-flour");
  assert.equal(await unknownCategorySelect.inputValue(),"lib:smoke-almond-flour",
    "A category-scoped search must select the matching Library ingredient.");
  await page.locator("#smartImportReview button.primary").click();
  const appliedUnknownCategory=await page.locator("#ingredientRows .ingredient-data-row").first().evaluate(row=>({
    name:row.querySelector(".name-input").value,
    libraryId:row.dataset.libraryId||""
  }));
  assert.equal(appliedUnknownCategory.libraryId,"smoke-almond-flour",
    "Apply must accept a valid manual Library choice when the classifier returns its unknown Others fallback.");
  assert.equal(appliedUnknownCategory.name,await page.evaluate(()=>
    localStorage.getItem("rb_ingredient_display_language")==="en"?"Almond Flour":"แป้งอัลมอนด์"),
    "The selected Library item must display in the user's chosen language.");
  await page.evaluate(()=>{
    window.rbIngredientClassify=window.__rbOriginalClassifyForTest;
    delete window.__rbOriginalClassifyForTest;
    showPage("dashboard");
    clearRecipeDraft();
  });

  // If Library search returns no result, only the two agreed fallback choices appear.
  await page.evaluate(() => {
    newRecipe();
    const row=document.querySelector("#ingredientRows .ingredient-data-row");
    row.querySelector(".name-input").value="Water";
    row.querySelector(".used-qty").value="100";
    row.querySelector(".used-unit").value="g";
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill("Cancelled Create Test\nIngredients\n23 g rare pandan flour\n20 g Honey");
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const rareRow=page.locator('#smartImportReviewList .smart-review-item[data-smart-review-index="0"]');
  const rareSelect=rareRow.locator("select[data-smart-index]");
  await rareRow.locator("input.rb-smart-library-search").fill("rare pandan flour");
  const rareChoices=await rareSelect.locator("option").evaluateAll(options =>
    options.filter(option=>!option.hidden).map(option=>option.value)
  );
  assert.deepEqual(rareChoices,["recipe","create","skip"],
    "No Library match must leave only recipe-only, add-to-Library and skip choices.");
  await rareSelect.selectOption("recipe");
  assert.equal(await rareSelect.inputValue(),"recipe");
  await page.evaluate(() => {
    if(pendingSmartIngredients[1])pendingSmartIngredients[1].originalName="Synthetic Honey Alias";
    const original=window.confirm;
    window.confirm=()=>false;
    try{applySmartImportReview();}finally{window.confirm=original;}
  });
  assert.ok(await page.evaluate(()=>!db.ingredients.some(item=>String(item.name||"").toLowerCase()==="rare pandan flour")),
    "Using an ingredient only in this recipe must not create a Library item.");
  assert.ok(await page.evaluate(()=>!db.ingredients.find(item=>item.nameEn==="Honey").aliases.includes("Synthetic Honey Alias")),
    "Cancelling replacement must not persist a pending alias on an existing Library item.");
  assert.equal(await page.locator("#ingredientRows .ingredient-data-row .name-input").first().inputValue(),"Water",
    "Cancelling replacement must preserve the existing recipe ingredient rows.");
  await page.evaluate(()=>{closeSmartImport();showPage("dashboard");clearRecipeDraft();});

  // Smart Import must reject URL-only input and exclude source instructions from review cards.
  const urlOnlyImport = await page.evaluate(() => {
    const originalAlert=window.alert;
    window.__smartImportAlert="";
    window.alert=message=>{window.__smartImportAlert=String(message||"");};
    try{
      openSmartImport();
      $("smartImportText").value="https://example.com/recipes/chocolate-cake";
      importSmartIngredients();
      return {
        alert:window.__smartImportAlert,
        pending:pendingSmartIngredients.length,
        reviewHidden:$("smartImportReview").hidden,
        entryHidden:$("smartImportEntry").hidden
      };
    }finally{window.alert=originalAlert;}
  });
  assert.match(urlOnlyImport.alert,/ยังไม่รองรับการดึงสูตรจาก URL อัตโนมัติ/);
  assert.equal(urlOnlyImport.pending,0,"URL-only input must not create pending ingredient cards.");
  assert.equal(urlOnlyImport.reviewHidden,true,"URL-only input must stay out of the review screen.");

  const mixedCommandImport = await page.evaluate(() => {
    openSmartImport();
    $("smartImportText").value=[
      "Test Cake","Ingredients","100 g cake flour","80 g sugar",
      "ห้ามคัดลอกข้อความนี้","ให้ทดสอบผ่านแอปก่อน",
      "Method","Mix the ingredients and bake."
    ].join("\n");
    importSmartIngredients();
    return {
      names:pendingSmartIngredients.map(item=>item.name),
      instructions:pendingSmartRecipeContent?.instructions||"",
      reviewHidden:$("smartImportReview").hidden
    };
  });
  assert.equal(mixedCommandImport.names.length,2,"Only the two real ingredient rows should reach review.");
  assert.ok(!mixedCommandImport.names.some(name=>/ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป/.test(name)),
    "Operational instructions must never become ingredient cards.");
  assert.match(mixedCommandImport.instructions,/Mix the ingredients and bake/,
    "Method text must remain in the recipe content preview.");
  assert.equal(mixedCommandImport.reviewHidden,false,"A valid ingredient list should open the review screen.");
  await page.evaluate(()=>closeSmartImport());

  // Method text must remain outside ingredient cards, with and without headings.
  const methodIsolationSmoke = await page.evaluate(() => {
    const headed = window.parseSmartRecipeContent([
      "Header Method Test","Ingredients","100 g flour","Instructions:",
      "Mix until smooth.","Bake at 180°C for 20 minutes.","วิธีทำ:",
      "พักให้เย็นเป็นเวลา 15 นาที"
    ].join("\n"));
    const unheaded = window.parseSmartRecipeContent([
      "No Header Method Test","Ingredients","3 eggs","2 ripe bananas",
      "100 g chocolate chips","150 g blueberries",
      "Preheat the oven to 180°C for 10 minutes.",
      "Mix the ingredients until combined.","Bake for 25 minutes."
    ].join("\n"));
    return {headedNames:headed.ingredients.map(item=>item.name),headedInstructions:headed.instructions,
      unheadedNames:unheaded.ingredients.map(item=>item.name),unheadedInstructions:unheaded.instructions};
  });
  assert.deepEqual(methodIsolationSmoke.headedNames,["Flour"],
    "Instructions:/วิธีทำ: content must never become ingredient cards.");
  assert.match(methodIsolationSmoke.headedInstructions,/Mix until smooth/);
  assert.match(methodIsolationSmoke.headedInstructions,/พักให้เย็น/);
  assert.equal(methodIsolationSmoke.unheadedNames.length,4,
    "Only the four measured ingredients may become cards when method sentences have no heading.");
  assert.ok(!methodIsolationSmoke.unheadedNames.some(name=>/preheat|mix|bake|180|minutes/i.test(name)),
    "Unheaded method sentences must never become ingredient cards.");
  assert.match(methodIsolationSmoke.unheadedInstructions,/Preheat the oven/);
  assert.match(methodIsolationSmoke.unheadedInstructions,/Bake for 25 minutes/);

  const weightedMethodSmoke = await page.evaluate(() => {
    const parsed = window.parseSmartRecipeContent([
      "Weighted Method Smoke", "Ingredients", "150 g unsalted butter", "เนยจืด: 150 กรัม",
      "แบ่งแป้ง 150 g พักไว้", "รีดให้เหลือ 5 mm แล้วพัก 20 นาที",
      "divide dough into 200 g portions and chill",
      "Mix the dough with 60 ml water and rest.",
      "Bake at 350°F for 20 minutes."
    ].join("\n"));
    return { names: parsed.ingredients.map(item => item.name), instructions: parsed.instructions };
  });
  assert.deepEqual(weightedMethodSmoke.names, ["Unsalted Butter", "เนยจืด"],
    "PWA parser must stage only measured ingredients, not weighted Thai/English method sentences.");
  for (const phrase of ["แบ่งแป้ง 150 g พักไว้", "รีดให้เหลือ 5 mm แล้วพัก 20 นาที", "divide dough into 200 g portions and chill", "Mix the dough with 60 ml water and rest.", "Bake at 350°F for 20 minutes."]) {
    assert.ok(weightedMethodSmoke.instructions.includes(phrase),
      "PWA must preserve weighted Method text in recipe instructions: " + phrase);
  }

  const structuralGateSmoke = await page.evaluate(() => {
    const parsed=window.parseSmartRecipeContent([
      "Structural Gate Smoke","Ingredients","PHASE 1","PART 1B","Vanilla extract",
      "150 g flour","100 g unsalted butter, softened",
      "1/8 tsp coarse kosher salt","45 ml hot water",
      "Mix the dough with 60 ml water and rest.",
      "Bake at 180°C for 20 minutes.","Equipment","60 g sugar"
    ].join("\n"));
    return {coreNames:parsed.ingredients.map(item=>item.coreName),groups:parsed.ingredients.map(item=>item.groupName),
      instructions:parsed.instructions,header:window.rbClassifySmartImportLine("PHASE 1").type,
      method:window.rbClassifySmartImportLine("divide dough into 200 g portions and chill").type};
  });
  assert.deepEqual(structuralGateSmoke.coreNames,["flour","unsalted butter","kosher salt","water"],
    "PWA must stage only measured ingredient lines and reject headers/methods/out-of-section rows.");
  assert.notEqual(structuralGateSmoke.header,"ingredient_candidate","PHASE headers must not become ingredient cards.");
  assert.equal(structuralGateSmoke.method,"method","A method verb must override a numeric amount.");
  assert.match(structuralGateSmoke.instructions,/Mix the dough with 60 ml water and rest/);
  assert.match(structuralGateSmoke.instructions,/Bake at 180°C for 20 minutes/);
  const structuralGroupSmoke=await page.evaluate(()=>{
    const parsed=window.parseSmartRecipeContent([
      "Structural Group Smoke","[LAYER 1: Dough]","Ingredients","100 g flour",
      "[Equipment]","60 g sugar","Method","Mix the dough."
    ].join("\n"));
    return {rows:parsed.ingredients.map(item=>({coreName:item.coreName,groupName:item.groupName})),instructions:parsed.instructions};
  });
  assert.deepEqual(structuralGroupSmoke.rows,[{coreName:"flour",groupName:"Dough"}],
    "PWA must clear the previous group at Equipment and keep only the active component's ingredients.");
  assert.match(structuralGroupSmoke.instructions,/Mix the dough/);

  await page.evaluate(()=>newRecipe());

  const sourceMetadataImport = await page.evaluate(() => {
    openSmartImport();
    $("smartImportText").value=["Website: https://example.com/recipe","Chocolate Chip Banana Bread","Ingredients","200 g flour","80 g sugar","Method","Mix the ingredients and bake.","Website: https://example.com/footer"].join("\n");
    importSmartIngredients();
    return {name:$("rName").value,names:pendingSmartIngredients.map(item=>item.name),instructions:pendingSmartRecipeContent?.instructions||"",website:pendingSmartRecipeContent?.website||""};
  });
  assert.equal(sourceMetadataImport.name,"Chocolate Chip Banana Bread","A leading Website URL must not populate the recipe title.");
  assert.equal(sourceMetadataImport.names.length,2,"Only measured ingredients should reach review.");
  assert.doesNotMatch(sourceMetadataImport.instructions,/Website|https?:\/\//i,"Source metadata must not enter Method.");
  assert.equal(sourceMetadataImport.website,"https://example.com/recipe","The first source URL must remain available as recipe metadata.");
  await page.evaluate(()=>closeSmartImport());

  const timelineCheck = await page.evaluate(() => {
    const source = ["TEST RECIPE","Ingredients","100 g flour","Master Execution timeline","Day 1: Prepare the sponge and chill overnight.","Day 2: Whip the cream and assemble the cake.","Method","1. Mix flour with the remaining ingredients.","2. Bake until set and cool completely."].join("\n");
    const parsed = window.parseSmartRecipeContent(source);
    return {names:parsed.ingredients.map(item=>item.name),groups:parsed.ingredients.map(item=>item.groupName),instructions:parsed.instructions};
  });
  assert.ok(!timelineCheck.names.some(name => /master execution timeline/i.test(name)), "Master Execution timeline must never appear as an ingredient.");
  assert.ok(!timelineCheck.groups.some(group => /master execution timeline/i.test(group)), "Master Execution timeline must never be stored as an ingredient group.");
  assert.match(timelineCheck.instructions, /Master execution timeline/i, "Master Execution timeline heading must be retained in Method.");
  assert.match(timelineCheck.instructions, /Day 1: Prepare the sponge/);
  assert.match(timelineCheck.instructions, /Day 2: Whip the cream/);
  assert.ok(timelineCheck.instructions.indexOf("Day 1:") < timelineCheck.instructions.indexOf("Day 2:"), "Execution timeline steps must preserve source order.");

  // Four-layer Smart Import: grouped rows, metadata and prep notes stay isolated in Review.
  await page.evaluate(() => {
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  });
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill([
    "Four Layer Pipeline Smoke",
    "Serves: 8",
    "สำหรับถาด 8×8 นิ้ว ใช้กระดาษรองอบ",
    "[ส่วนผสมตัวแป้ง]",
    '* "3 ripe bananas, peeled and mashed"',
    "140 g golden caster sugar",
    "A pinch of salt",
    "หมายเหตุ",
    "เก็บในภาชนะปิดสนิทและหลีกเลี่ยงแสงแดด",
    "Storage",
    "Store in a cool, dry place away from direct sunlight.",
    "[ส่วนผสมทาถาดและแต่งหน้า]",
    "1 tsp butter, softened",
    "Method",
    "Mix the batter and bake until set."
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const pipelineCards = page.locator("#smartImportReviewList .smart-review-item");
  assert.equal(await pipelineCards.count(),4,"Only four real ingredient candidates should appear in Review.");
  const pipelineCardTexts = await pipelineCards.allTextContents();
  assert.match(pipelineCardTexts[0],/ripe bananas/,"The first card must retain its own source name.");
  assert.match(pipelineCardTexts[0],/peeled and mashed/i,"Prep notes must remain attached to the banana card.");
  assert.doesNotMatch(pipelineCardTexts[0],/butter|golden caster sugar/i,"A later card's name must not leak into the first card.");
  assert.match(pipelineCardTexts[3],/butter/i,"The last card must display its own ingredient name.");
  assert.match(pipelineCardTexts[3],/softened/i,"The last card must retain its own prep note.");
  assert.doesNotMatch(pipelineCardTexts.join(" "),/Serves:|8×8/i,"Metadata and pan dimensions must never become Review cards.");
  const pipelineGroups = await pipelineCards.locator(".smart-review-group").allTextContents();
  assert.ok(!pipelineGroups.some(group => /MASHED/i.test(group)),"A preparation word must never become a standalone group heading.");
  const pipelineBananaCard = pipelineCards.nth(0);
  const originalBananaChoice = await pipelineBananaCard.locator("select[data-smart-index]").inputValue();
  await pipelineBananaCard.locator("button.rb-smart-skip").click();
  assert.equal(await pipelineBananaCard.locator("select[data-smart-index]").inputValue(),"skip","Skip must immediately mark the selected row to be ignored on Apply.");
  assert.ok((await pipelineBananaCard.getAttribute("class")).includes("is-skipped"),"Skipped rows must be visibly isolated.");
  await pipelineBananaCard.locator("button.rb-smart-skip").click();
  assert.equal(await pipelineBananaCard.locator("select[data-smart-index]").inputValue(),originalBananaChoice,"Undo Skip must restore the row's original Review choice.");
  await page.evaluate(() => closeSmartImport());

  // Saved recipes expose a confirmed DELETE action directly in the Recipe Library.
  await page.evaluate(() => {
    const id = "smoke-delete-recipe";
    const sample = Object.assign({}, db.recipes[0] || {}, {
      id, name: "SMOKE DELETE RECIPE", category: "Other", yield: 1,
      ingredients: [], extras: [], instructions: "", notes: "", productionDetails: ""
    });
    db.recipes.push(sample);
    $("recipeSearch").value = "";
    $("recipeCategoryFilter").value = "all";
    persist();
    renderRecipes();
  });
  await page.locator('.bottom-nav button[data-page="recipes"]').click();
  const deleteSmokeRow = page.locator(".recipe-item").filter({ hasText: "SMOKE DELETE RECIPE" });
  await deleteSmokeRow.locator(".recipe-delete-action").click();
  await page.waitForFunction(() => !db.recipes.some(recipe => recipe.id === "smoke-delete-recipe"));
  assert.equal(await page.locator(".recipe-item").filter({ hasText: "SMOKE DELETE RECIPE" }).count(), 0,
    "Confirmed recipe deletion must remove the saved recipe from the list");


  // Import Ingredients matching: descriptors resolve to existing Library records,
  // specific salt/cocoa types remain distinct, and selected dropdown labels are clean.
  const matchingSmokeIds=["smoke-water-hot","smoke-butter-unsalted","smoke-kosher-salt","smoke-dutch-cocoa","smoke-generic-cocoa","smoke-chocolate-chips","smoke-dark-chocolate","smoke-chocolate-chip-singular"];
  await page.evaluate(ids=>{
    const matchingNames=new Set(["water","น้ำ","butter","unsalted butter","เนยจืด","kosher salt","dutch-process cocoa powder","cocoa powder","chocolate chips","chocolate chip","dark chocolate"]);
    const matchingFields=item=>[item.name,item.nameEn,item.nameTh,...(Array.isArray(item.aliases)?item.aliases:[]),...(Array.isArray(item.terms)?item.terms:[])]
      .some(value=>matchingNames.has(String(value||"").trim().toLowerCase()));
    window.__matchingOriginals=db.ingredients.filter(matchingFields);
    db.ingredients=db.ingredients.filter(item=>!ids.includes(String(item.id))&&!window.__matchingOriginals.some(original=>String(original.id)===String(item.id)));
    db.ingredients.push(
      {id:ids[0],name:"Water",nameEn:"Water",nameTh:"น้ำ",categoryId:"water_liquids",type:"water_liquids",hidden:false},
      {id:ids[1],name:"Unsalted Butter",nameEn:"Unsalted Butter",nameTh:"เนยจืด",categoryId:"fats_oils",type:"fats_oils",hidden:false},
      {id:ids[2],name:"Kosher Salt",nameEn:"Kosher Salt",categoryId:"salt",type:"salt",hidden:false},
      {id:ids[3],name:"Dutch-Process Cocoa Powder",nameEn:"Dutch-Process Cocoa Powder",categoryId:"chocolate_cocoa",type:"chocolate_cocoa",hidden:false},
      {id:ids[4],name:"Cocoa Powder",nameEn:"Cocoa Powder",nameTh:"ผงโกโก้",categoryId:"others",type:"others",hidden:false},
      {id:ids[5],name:"Chocolate Chips",nameEn:"Chocolate Chips",categoryId:"chocolate_cocoa",type:"chocolate_cocoa",hidden:false},
      {id:ids[6],name:"Dark Chocolate",nameEn:"Dark Chocolate",categoryId:"chocolate_cocoa",type:"chocolate_cocoa",hidden:false},
      {id:ids[7],name:"Chocolate Chip",nameEn:"Chocolate Chip",categoryId:"chocolate_cocoa",type:"chocolate_cocoa",hidden:false}
    );
    persist();
    showPage("dashboard");
    clearRecipeDraft();
    newRecipe();
  },matchingSmokeIds);
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill([
    "Ingredient Matching Smoke",
    "Ingredients",
    "45 ml hot water",
    "60 g water",
    "100 g Unsalted Butter, softened (room temperature)",
    "1/8 tsp coarse kosher salt",
    "12 g Dutch-Process Cocoa Powder",
    "60 g dark chocolate chips"
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const prepNoteSmoke=await page.evaluate(()=>pendingSmartIngredients.map(item=>item.prep_note||item.preparationNote||""));
  assert.match(prepNoteSmoke[2],/softened/i,"Core noun extraction must move comma modifiers into prep_note.");
  assert.match(prepNoteSmoke[2],/room temperature/i,"Parenthetical preparation text must be retained in prep_note.");
  const ingredientMatchRows=page.locator("#smartImportReviewList .smart-review-item");
  assert.equal(await ingredientMatchRows.count(),6,"All six ingredient matching cases must appear in Import Ingredients.");
  const expectedMatching=[
    ["smoke-water-hot",["Water","น้ำ"]],
    ["smoke-water-hot",["Water","น้ำ"]],
    ["smoke-butter-unsalted",["Unsalted Butter","เนยจืด"]],
    ["smoke-kosher-salt",["Kosher Salt"]],
    ["smoke-dutch-cocoa",["Dutch-Process Cocoa Powder"]],
    ["smoke-chocolate-chips",["Chocolate Chips"]]
  ];
  for(let i=0;i<expectedMatching.length;i++){
    const row=ingredientMatchRows.nth(i);
    const select=row.locator("select[data-smart-index]");
    assert.equal(await select.inputValue(),"matched","Expected an automatic Library match for "+expectedMatching[i][0]);
    const selectedLabel=(await select.locator("option:checked").textContent()).trim();
    assert.ok(expectedMatching[i][1].includes(selectedLabel),"Dropdown must display only the selected Library name.");
    assert.doesNotMatch(selectedLabel,/จับคู่แล้ว/,"Matched dropdown labels must not contain the status prefix.");
  }
  assert.equal(await page.evaluate(id=>db.ingredients.some(item=>String(item.id)===id),matchingSmokeIds[4]),true,
    "Generic Cocoa Powder remains present as a separate Library record.");
  await page.evaluate(ids=>{
    closeSmartImport();
    db.ingredients=db.ingredients.filter(item=>!ids.includes(String(item.id)));
    db.ingredients.push(...(window.__matchingOriginals||[]));
    delete window.__matchingOriginals;
    persist();
    showPage("dashboard");
    clearRecipeDraft();
  },matchingSmokeIds);

  // Plural English ingredient names must resolve to singular Library entries in Review.
  const pluralSmokeIds=["smoke-plural-egg","smoke-plural-banana","smoke-plural-chip","smoke-plural-blueberry","smoke-plural-berry"];
  await page.evaluate(ids=>{
    const names=new Set(["egg","eggs","banana","bananas","chocolate chip","chocolate chips","blueberry","blueberries","berry","berries"]);
    const hasPluralFixtureCollision=item=>
      [item.name,item.nameEn,item.nameTh,...(Array.isArray(item.aliases)?item.aliases:[]),...(Array.isArray(item.terms)?item.terms:[])]
        .some(value=>names.has(String(value||"").trim().toLowerCase()));
    window.__pluralOriginals=db.ingredients.filter(hasPluralFixtureCollision);
    db.ingredients=db.ingredients.filter(item=>!ids.includes(String(item.id))&&!hasPluralFixtureCollision(item));
    db.ingredients.push(
      {id:ids[0],name:"Egg",nameEn:"Egg",hidden:false},
      {id:ids[1],name:"Banana",nameEn:"Banana",hidden:false},
      {id:ids[2],name:"Chocolate Chip",nameEn:"Chocolate Chip",hidden:false},
      {id:ids[3],name:"Blueberry",nameEn:"Blueberry",hidden:false},
      {id:ids[4],name:"Berry",nameEn:"Berry",hidden:false}
    );
    persist();showPage("dashboard");clearRecipeDraft();newRecipe();
  },pluralSmokeIds);
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill([
    "Plural Matching Smoke","Ingredients","3 eggs","2 ripe bananas",
    "100 g chocolate chips","150 g blueberries","150 g berries"
  ].join("\n"));
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const pluralRows=page.locator("#smartImportReviewList .smart-review-item");
  assert.equal(await pluralRows.count(),5,"All five plural ingredient rows must reach Review.");
  const pluralExpected=[["smoke-plural-egg","Egg"],["smoke-plural-banana","Banana"],
    ["smoke-plural-chip","Chocolate Chip"],["smoke-plural-blueberry","Blueberry"],["smoke-plural-berry","Berry"]];
  for(let i=0;i<pluralExpected.length;i++){
    const select=pluralRows.nth(i).locator("select[data-smart-index]");
    assert.equal(await select.inputValue(),"matched","Plural source ingredient must automatically match "+pluralExpected[i][1]);
    assert.equal((await select.locator("option:checked").textContent()).trim(),pluralExpected[i][1]);
  }
  await page.evaluate(ids=>{
    closeSmartImport();db.ingredients=db.ingredients.filter(item=>!ids.includes(String(item.id)));
    db.ingredients.push(...(window.__pluralOriginals||[]));delete window.__pluralOriginals;
    persist();showPage("dashboard");clearRecipeDraft();
  },pluralSmokeIds);

  assert.deepEqual(pageErrors, [], "No uncaught JavaScript errors should occur");
  console.log("PASS: PWA loads; Ingredient Library purchase fields align; Recipe ingredient name, quantity and unit share one row.");
} finally {
  await browser.close();
}
