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
assert.doesNotMatch(html, /id="libPackPrice"[^>]*placeholder="\\d+/i, "Ingredient purchase price must not show a fake example number");
assert.doesNotMatch(html, /id="libPackQty"[^>]*placeholder="\\d+/i, "Ingredient package size must not show a fake example number");
assert.match(html, /id="ingredientEnglishOptions"/, "English ingredient autocomplete must exist");
assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+6ch\s+6ch\s+36px/, "Mobile ingredient selector, quantity, unit and remove control must share one row");
assert.match(app, /maxlength="4"/, "Recipe quantity field must cap entry at four characters");
assert.match(
  app,
  /addBtn\.textContent\s*=\s*["']＋["']/,
  "Add-to-library action must remain compact"
);
assert.match(
  app,
  /setAttribute\("aria-label"\s*,\s*"Add to Ingredient Library"\)/,
  "Inline add-to-library control must remain accessible"
);
assert.match(app, /legacyType\s*\|\|\s*window\.rbIngredientClassify\(field\.value\)/, "New ingredients must be classified into canonical category IDs using the shared matcher");
assert.match(app, /inferredType !== "others"/, "Unknown names must not overwrite a user's chosen category");
assert.match(app, /\{id:"fats_oils",en:"Fats & Oils"/, "Fats & Oils must be a supported ingredient category");
assert.match(app, /\{id:"eggs",en:"Eggs"/, "Eggs must remain a supported ingredient category");
assert.match(app, /if\s*\(\s*choice\s*===\s*["']recipe["']\s*\)/, "Unmatched Smart Import items must remain recipe-only by default");
assert.match(app, /choice\s*===\s*["']create["']\s*\|\|\s*choice\s*===\s*["']new["']/, "Explicit Create choice must create an Ingredient Library item");
assert.match(
  app,
  /window\.rbSmartImportCategory\(cleanName,\s*entryObj\)[\s\S]{0,180}window\.rbIngredientClassify\(cleanName\)/,
  "Smart Import-created ingredients must use canonical category IDs"
);
assert.match(app, /selectedTargets\.set\(index,item\.matchId\)/, "Smart Import must remember only explicitly linked existing items for alias updates");
assert.match(app, /if\(!targetId\|\|!x\.originalName/, "Skipped and recipe-only items must not mutate Library aliases");
assert.match(app, /if\(c\)\{[\s\S]*queueRecipeDraftSave\(\)/, "Ingredient-only Smart Import must still autosave the recipe draft");
assert.match(app, /\["peanut_butter","เนยถั่ว","Peanut Butter","nuts_seeds"/, "Peanut Butter must be a distinct canonical ingredient, not a Butter alias");

assert.match(app, /\["caster_sugar","น้ำตาลป่นละเอียด","Caster Sugar"/, "Bakery Sugar must display as Caster Sugar / น้ำตาลป่นละเอียด");
assert.match(app, /bakery sugar\|น้ำตาลเบเกอรี่[\s\S]*caster sugar/, "Bakery Sugar must surface Caster Sugar as a Smart Import match candidate");
assert.match(app, /mode==="instructions"[\s\S]*isComponentHeading\(h\)/, "Layered recipe method headings must be separated from their steps");
assert.match(app, /approximately\|approx[\s\S]*ประมาณ/, "Approximate ingredient qualifiers must be stripped before matching");
assert.match(app, /recipe-delete-action/, "Saved recipes must expose a delete action in the recipe list");
assert.match(app, /window\.deleteRecipeById=function/, "Recipe deletion must confirm and remove the selected saved recipe");
console.log("PASS: mobile recipe ingredient row structure and compact library action.");

assert.match(app, /joconde\|sponge\|genoise\|dacquoise\|feuilletine\|praline/, "Layered pastry components must be recognized as separate sections");
assert.match(app, /item\.systemId === systemId \|\| item\.id === "sys_" \+ systemId/, "Smart matching must fall back to canonical system ingredient IDs");
assert.match(app, /hide\.dataset\.ingredientId[\s\S]*hide\.addEventListener\("click"[\s\S]*hideIngredient\(event,hide\)/, "Active shared Ingredient renderer must bind Hide to the scroll-safe handler");
assert.match(app, /function hideIngredient\(event,button\)[\s\S]*item\.hidden=!item\.hidden;[\s\S]*row\.remove\(\)[\s\S]*localStorage\.setItem\(KEY,JSON\.stringify\(db\)\)/, "Ingredient Hide must remove the row from flow, move following rows up, and save without a full app refresh");
assert.doesNotMatch(app.slice(app.indexOf("function hideIngredient(event,button){"), app.indexOf("window.rbIngredientFind=function(value){")), /persist\(\)|refresh\(\)|ingredient-hidden-slot/, "Ingredient Hide must not trigger a full refresh or leave an empty placeholder row");
assert.match(app.slice(app.indexOf("function hideIngredient(event,button){"), app.indexOf("window.rbIngredientFind=function(value){")), /const currentScroller=document\.scrollingElement[\s\S]*const savedTop=currentScroller\.scrollTop[\s\S]*window\.rbIngredientHideInProgress=true[\s\S]*button\.blur\(\)[\s\S]*row\.remove\(\)[\s\S]*const restoreListScroll=\(\)=>\{[\s\S]*currentScroller\.scrollTop=Math\.min\(savedTop/, "Ingredient Hide must suppress focusout scroll reset, remove the row and keep the user's scroll offset so the next row moves up");
assert.match(css, /ingredient-category-group>summary\{[\s\S]*grid-template-areas:"title count handle" "\. incomplete handle"/, "Ingredient folders must use the compact two-line header layout");
assert.match(app, /window\.scrollBy\(0,-Math\.max\(4,Math\.ceil\(\(edge-event\.clientY\)\/5\)\)\)/, "Touch drag sorting must auto-scroll upward near the viewport edge");
assert.match(app, /window\.scrollBy\(0,Math\.max\(4,Math\.ceil\(\(event\.clientY-\(viewportHeight-edge\)\)\/5\)\)\)/, "Touch drag sorting must auto-scroll downward near the viewport edge");
assert.match(app, /10\.4\.12 · final disclosure scroll correction[\s\S]*if\(window\.rbIngredientHideInProgress\)return/, "Delayed folder scroll correction must not override an Ingredient Hide operation");
assert.match(app, /replace\(\/\(\?:\\\\s\*ประมาณ/, "Attached Thai approximate qualifiers must be cleaned before matching");
