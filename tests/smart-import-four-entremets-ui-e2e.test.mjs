import assert from "node:assert/strict";
import { chromium } from "playwright";
import { onlineEntremetFixtures } from "./smart-import-core-regression.test.mjs";

const expectedCounts = [45, 29, 30, 28];
const browser = await chromium.launch({ headless: true });
const normalize = value => String(value ?? "").trim();

try {
  for (const [fixtureIndex, fixture] of onlineEntremetFixtures.entries()) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());

    try {
      const response = await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
      assert.equal(response.status(), 200, fixture.name + ": app shell");
      await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });

      const parsed = await page.evaluate(source => {
        const result = window.parseSmartRecipeContent(source);
        return {
          name: result.recipeName,
          ingredients: result.ingredients.map(item => ({
            name: item.name,
            used: item.used,
            usageUnit: item.usageUnit,
            groupName: item.groupName || "",
            subRecipeName: item.subRecipeName || "",
            sourceText: item.sourceText || "",
            choiceType: item.choiceType || "",
            alternatives: item.alternatives || []
          })),
          components: (result.components || []).map(item => item.title),
          method: result.instructions || ""
        };
      }, fixture.source);

      assert.equal(parsed.ingredients.length, expectedCounts[fixtureIndex],
        fixture.name + ": parser ingredient count");
      for (const component of fixture.components) {
        assert.ok(parsed.components.includes(component), fixture.name + ": parser component " + component);
        assert.ok(parsed.method.includes(component), fixture.name + ": Method component heading " + component);
      }
      for (const marker of fixture.markers) {
        assert.ok(parsed.method.includes(marker), fixture.name + ": parser Method text " + marker);
      }
      assert.ok(!parsed.ingredients.some(item =>
        /^(?:melt|bake|heat|whip|fold|freeze|cut|bring|combine|emulsify|ตี|ผสม|อบ|อุ่น|ละลาย)\\b/i.test(item.name)
      ), fixture.name + ": Method action leaked into parser ingredients");

      // Import through the real Recipe editor and Smart Import review UI.
      await page.evaluate(() => newRecipe());
      await page.locator("#editor").waitFor({ state: "visible" });
      await page.locator(".smart-import-launch button").click();
      await page.locator("#smartImportModal").waitFor({ state: "visible" });
      await page.locator("#smartImportText").fill(fixture.source);
      await page.locator("#smartImportEntry button.primary").click();
      await page.locator("#smartImportReview").waitFor({ state: "visible" });

      const review = await page.evaluate(() => pendingSmartIngredients.map(item => ({
        name: item.name,
        used: item.used,
        usageUnit: item.usageUnit,
        sourceText: item.sourceText || item.sourceOriginalText || item.sourceGroupText || "",
        groupName: item.groupName || "",
        choiceType: item.choiceType || "",
        alternatives: item.alternatives || [],
        matchId: item.matchId || "",
        libraryName: item.matchId ? (db.ingredients.find(lib => String(lib.id) === String(item.matchId))?.name || "") : ""
      })));
      assert.equal(review.length, parsed.ingredients.length, fixture.name + ": Review row count");
      assert.deepEqual(review.map(item => item.name), parsed.ingredients.map(item => item.name),
        fixture.name + ": Review names and order");
      assert.ok(review.every(item => item.sourceText), fixture.name + ": every Review row retains source trace");
      assert.ok(review.every(item => Number(item.used) === Number(parsed.ingredients[review.indexOf(item)].used) &&
        normalize(item.usageUnit) === normalize(parsed.ingredients[review.indexOf(item)].usageUnit)),
        fixture.name + ": Review quantities and units");
      const reviewChoices = await page.locator("#smartImportReviewList select[data-smart-index]").evaluateAll(nodes => nodes.map(node => node.value));
      assert.ok(reviewChoices.every(choice => choice === "matched" || choice === "recipe"),
        fixture.name + ": every ingredient remains selected for import");
      assert.ok(review.every(item => item.choiceType !== "skip"), fixture.name + ": no skipped ingredient metadata");
      for (const item of review.filter(value => value.choiceType === "one-of")) {
        assert.ok(item.alternatives.length >= 2, fixture.name + ": OR alternatives remain selectable");
      }

      const libraryBefore = await page.evaluate(() => db.ingredients.length);
      await page.locator("#smartImportReview button.primary").click();
      await page.waitForFunction(count =>
        [...document.querySelectorAll("#ingredientRows .ingredient-data-row")]
          .filter(row => row.querySelector(".name-input")?.value.trim()).length === count,
        parsed.ingredients.length
      );

      const applied = await page.evaluate(() => ({
        draft: getRecipeDraftData(),
        rows: [...document.querySelectorAll("#ingredientRows .ingredient-data-row")]
          .filter(row => row.querySelector(".name-input")?.value.trim())
          .map(row => ({
            name: row.querySelector(".name-input").value.trim(),
            used: row.querySelector(".used-qty").value,
            usageUnit: row.querySelector(".used-unit").value,
            groupName: ingredientGroupForRow(row),
            sourceText: row.dataset.sourceText || "",
            libraryId: row.dataset.libraryId || "",
            libraryName: (() => { const item = db.ingredients.find(value => String(value.id) === String(row.dataset.libraryId || "")); return item ? (item.nameTh || item.name) : ""; })()
          })),
        libraryCount: db.ingredients.length
      }));

      assert.equal(applied.draft.name, parsed.name, fixture.name + ": Apply recipe title");
      assert.equal(applied.rows.length, parsed.ingredients.length, fixture.name + ": Apply row count");
      assert.deepEqual(applied.rows.map(item => item.sourceText), parsed.ingredients.map(item => item.sourceText || ""),
        fixture.name + ": Apply must preserve each original ingredient line and its order");
      applied.rows.forEach((item, index) => {
        if (item.libraryId) {
          assert.ok(item.libraryName, fixture.name + ": matched row must reference an existing Library item");
          assert.equal(item.name, item.libraryName, fixture.name + ": displayed name must match its Library record");
        } else {
          assert.equal(item.name, parsed.ingredients[index].name,
            fixture.name + ": unmatched recipe-only name must remain unchanged");
        }
      });
      assert.deepEqual(applied.rows.map(item => normalize(item.used)), parsed.ingredients.map(item => normalize(item.used)),
        fixture.name + ": Apply ingredient quantities");
      const unitMismatches = applied.rows.map((item, index) => ({
        name: parsed.ingredients[index].name,
        sourceText: parsed.ingredients[index].sourceText || "",
        parsedUnit: normalize(parsed.ingredients[index].usageUnit),
        appliedUnit: normalize(item.usageUnit)
      })).filter(item => item.parsedUnit !== item.appliedUnit);
      assert.deepEqual(applied.rows.map(item => normalize(item.usageUnit)), parsed.ingredients.map(item => normalize(item.usageUnit)),
        fixture.name + ": Apply ingredient units; mismatches=" + JSON.stringify(unitMismatches));
      assert.ok(applied.rows.every(item => item.sourceText), fixture.name + ": Apply source trace");
      for (const component of fixture.components) {
        assert.ok(applied.rows.some(item => item.groupName === component),
          fixture.name + ": applied ingredient Component " + component);
      }
      for (const marker of fixture.markers) {
        assert.ok(applied.draft.instructions.includes(marker), fixture.name + ": Apply Method " + marker);
      }
      const methodPositions = fixture.markers.map(marker => applied.draft.instructions.indexOf(marker));
      assert.ok(methodPositions.every((position, index) => index === 0 || methodPositions[index - 1] < position),
        fixture.name + ": Method order after Apply");
      assert.equal(applied.libraryCount, libraryBefore, fixture.name + ": recipe-only import must not mutate Library");

      // Save the imported recipe, reload the app, then reopen the saved recipe.
      await page.locator('button[onclick="saveRecipe()"]').click();
      await page.waitForFunction(name => db.recipes.some(recipe => recipe.name === name), parsed.name);
      const savedBeforeReload = await page.evaluate(name => {
        const recipe = db.recipes.find(item => item.name === name);
        return {
          id: recipe.id,
          ingredients: recipe.ingredients.map(item => ({
            name: item.name, used: item.used, usageUnit: item.usageUnit,
            groupName: item.groupName || "", sourceText: item.sourceText || ""
          })),
          instructions: recipe.instructions
        };
      }, parsed.name);
      assert.equal(savedBeforeReload.ingredients.length, parsed.ingredients.length,
        fixture.name + ": saved ingredient count");

      await page.reload({ waitUntil: "networkidle" });
      await page.locator("#rbStartupGate").waitFor({ state: "hidden", timeout: 15000 });
      const afterReload = await page.evaluate(id => {
        const recipe = db.recipes.find(item => String(item.id) === String(id));
        return recipe ? {
          name: recipe.name,
          ingredients: recipe.ingredients.map(item => ({
            name: item.name, used: item.used, usageUnit: item.usageUnit,
            groupName: item.groupName || "", sourceText: item.sourceText || ""
          })),
          instructions: recipe.instructions
        } : null;
      }, savedBeforeReload.id);
      assert.ok(afterReload, fixture.name + ": saved recipe survives reload");
      assert.deepEqual(afterReload.ingredients, savedBeforeReload.ingredients,
        fixture.name + ": ingredient data survives reload");
      assert.equal(afterReload.instructions, savedBeforeReload.instructions,
        fixture.name + ": Method survives reload");

      await page.evaluate(id => editRecipe(id), savedBeforeReload.id);
      await page.locator("#editor").waitFor({ state: "visible" });
      const reopened = await page.evaluate(() => ({
        name: document.querySelector("#rName").value,
        method: document.querySelector("#rInstructions").value,
        rows: [...document.querySelectorAll("#ingredientRows .ingredient-data-row")]
          .filter(row => row.querySelector(".name-input")?.value.trim())
          .map(row => ({
            name: row.querySelector(".name-input").value.trim(),
            used: row.querySelector(".used-qty").value,
            usageUnit: row.querySelector(".used-unit").value,
            libraryId: row.dataset.libraryId || "",
            libraryName: (() => { const item = db.ingredients.find(value => String(value.id) === String(row.dataset.libraryId || "")); return item ? (item.nameTh || item.name) : ""; })(),
            sourceText: row.dataset.sourceText || ""
          }))
      }));
      assert.equal(reopened.name, parsed.name, fixture.name + ": reopened recipe title");
      assert.equal(reopened.rows.length, savedBeforeReload.ingredients.length, fixture.name + ": reopened ingredient row count");
      reopened.rows.forEach((item, index) => {
        if (item.libraryId) {
          assert.ok(item.libraryName, fixture.name + ": reopened matched row retains Library identity");
          assert.equal(item.name, item.libraryName, fixture.name + ": reopened row uses the current Thai Library display name");
        } else {
          assert.equal(item.name, savedBeforeReload.ingredients[index].name,
            fixture.name + ": reopened recipe-only ingredient name");
        }
        assert.equal(normalize(item.used), normalize(savedBeforeReload.ingredients[index].used),
          fixture.name + ": reopened ingredient quantity");
        assert.equal(normalize(item.usageUnit), normalize(savedBeforeReload.ingredients[index].usageUnit),
          fixture.name + ": reopened ingredient unit");
        assert.equal(item.sourceText, savedBeforeReload.ingredients[index].sourceText || "",
          fixture.name + ": reopened ingredient source trace");
      });
      assert.equal(reopened.method, savedBeforeReload.instructions,
        fixture.name + ": reopened Method");
      assert.deepEqual(errors, [], fixture.name + ": no browser exceptions");

      console.log("PASS MOBILE UI IMPORT → REVIEW → APPLY → SAVE → RELOAD: " +
        fixture.name + " (" + afterReload.ingredients.length + " ingredients, " +
        fixture.components.length + " components).");
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
