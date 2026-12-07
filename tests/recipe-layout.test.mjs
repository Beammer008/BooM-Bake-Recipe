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

console.log("PASS: mobile recipe ingredient row structure and compact library action.");
