import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, css, app] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("styles.css", "utf8"),
  readFile("app.js", "utf8")
]);

assert.match(html, /id="ingredientRows"/, "Recipe editor must expose ingredient rows");
assert.doesNotMatch(html, /ADD ROW/, "Redundant manual Add Row control must stay removed");
const ingredientFormOrder = ['id="libNameTh"', 'id="libBrand"', 'id="libPackPrice"', 'id="libType"', 'id="ingredientPhotoPreview"'].map(value => html.indexOf(value));
assert.ok(ingredientFormOrder.every((value, index) => value >= 0 && (index === 0 || value > ingredientFormOrder[index - 1])), "Ingredient form must follow name, brand, purchase fields, type and photo order");
assert.match(html, /id="ingredientThaiOptions"/, "Thai ingredient autocomplete must exist");
assert.match(html, /id="ingredientEnglishOptions"/, "English ingredient autocomplete must exist");
assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+6ch\s+6ch\s+36px/, "Mobile ingredient selector, quantity, unit and remove control must share one row");
assert.match(app, /maxlength="4"/, "Recipe quantity field must cap entry at four characters");
assert.match(app, /addBtn\.textContent="＋"/, "Add-to-library action must remain compact");
assert.match(app, /aria-label","Add to Ingredient Library"/, "Inline add-to-library control must remain accessible");
assert.match(app, /legacyType\s*\|\|\s*window\.rbIngredientClassify\(field\.value\)/, "New ingredients must be classified into canonical category IDs using the shared matcher");
assert.match(app, /inferredType !== "others"/, "Unknown names must not overwrite a user's chosen category");
assert.match(app, /\{id:"fats_oils",en:"Fats & Oils"/, "Fats & Oils must be a supported ingredient category");
assert.match(app, /\{id:"eggs",en:"Eggs"/, "Eggs must remain a supported ingredient category");
assert.match(app, /if\(choice==='recipe'\)/, "Unmatched Smart Import items must remain recipe-only by default");
assert.match(app, /if\(choice==='create'\|\|choice==='new'\)/, "Explicit Create choice must create an Ingredient Library item");
assert.match(app, /window\.rbIngredientClassify\(rawName\)/, "Smart Import-created ingredients must use canonical category IDs");
assert.match(app, /selectedTargets\.set\(index,item\.matchId\)/, "Smart Import must remember only explicitly linked existing items for alias updates");
assert.match(app, /if\(!targetId\|\|!x\.originalName/, "Skipped and recipe-only items must not mutate Library aliases");
assert.match(app, /if\(c\)\{[\s\S]*queueRecipeDraftSave\(\)/, "Ingredient-only Smart Import must still autosave the recipe draft");
assert.match(app, /\["peanut_butter","เนยถั่ว","Peanut Butter","nuts_seeds"/, "Peanut Butter must be a distinct canonical ingredient, not a Butter alias");

assert.match(app, /\["caster_sugar","น้ำตาลป่นละเอียด","Caster Sugar"/, "Bakery Sugar must display as Caster Sugar / น้ำตาลป่นละเอียด");
console.log("PASS: mobile recipe ingredient row structure and compact library action.");

assert.ok(app.includes("pralin|mousse|joconde|jaconde|dacquoise"), "Advanced entremet components must be recognized as recipe sections");
assert.ok(app.includes("rbImportIngredientName"), "Smart Import must normalize ingredient labels before matching");
assert.ok(app.includes('if(/^bakery sugar$/i.test(name))return "Caster Sugar";'), "Bakery Sugar must resolve to the Caster Sugar Library record");
assert.ok(app.includes('if(/^ผงฟู$/i.test(name))return "Baking Powder";'), "ผงฟู with a trailing approximate qualifier must resolve to Baking Powder");
assert.ok(app.includes("rbIngredientHideScrollState"), "Hide must capture its scroll anchor before mutating and rendering the Library");
assert.ok(app.includes('overflowAnchor="none"'), "Ingredient Library hide must disable native scroll anchoring during restoration");
