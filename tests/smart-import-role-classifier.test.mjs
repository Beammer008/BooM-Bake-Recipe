import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile("app.js", "utf8");
const fixes = await readFile("smart-import-fixes.js", "utf8");
const intelligence = await readFile("smart-import-intelligence.js", "utf8");
const window = {};

const a12 = app.indexOf("/* REBEL BAKER 10.4.12 · multi-component recipe parser");
const cut12 = app.indexOf("const oldImport=importSmartIngredients;", a12);
assert.ok(a12 >= 0 && cut12 > a12, "Production multi-component parser must exist.");
let parse = new Function("window", app.slice(a12, cut12) + "})();return window.parseSmartRecipeContent;")(window);
window.parseSmartRecipeContent = parse;

const a17 = app.indexOf("/* REBEL BAKER 10.4.17 · numbered layered sections");
const e17 = app.indexOf("\n})();", a17) + 6;
assert.ok(a17 >= 0 && e17 > a17, "Production numbered-section parser must exist.");
const normalize = value => String(value || "").toLowerCase().replace(/[.,()]/g, " ").replace(/\\s+/g, " ").trim();
parse = new Function("window", "parseSmartRecipeContent", "rebelNormalize", "REBEL_INGREDIENT_DICTIONARY",
  app.slice(a17, e17) + ";return window.parseSmartRecipeContent;")(window, parse, normalize, []);
window.parseSmartRecipeContent = parse;

for (const marker of [
  "/* REBEL BAKER 10.4.68 · lossless multilingual components",
  "/* REBEL BAKER 10.4.74 · deterministic paired-quantity parsing",
  "/* REBEL BAKER 10.4.75 · preserve chocolate strength",
  "/* REBEL BAKER 10.4.76 · detect arbitrary layered component headings",
  "/* REBEL BAKER 10.4.78 · exact layered source normalization"
]) {
  const start = marker.includes("10.4.68") ? app.lastIndexOf(marker) : app.lastIndexOf(marker);
  const end = app.indexOf("\n})();", start) + 6;
  assert.ok(start >= 0 && end > start, "Missing production parser layer: " + marker);
  parse = new Function("window", "parseSmartRecipeContent", app.slice(start, end) + ";return window.parseSmartRecipeContent;")(window, parse);
  window.parseSmartRecipeContent = parse;
}

const document = {
  head: { appendChild() {} },
  createElement() { return { textContent: "" }; },
  querySelector() { return null; },
  getElementById() { return null; }
};
parse = new Function("window", "document", fixes + ";return window.parseSmartRecipeContent;")(window, document);
window.parseSmartRecipeContent = parse;

const db = { ingredients: [] };
parse = new Function("window", "db", intelligence + ";return window.parseSmartRecipeContent;")(window, db);
window.parseSmartRecipeContent = parse;

const source = [
  "Generated Test Formula",
  "Ingredients",
  "เนยละลาย 100 กรัม",
  "วิปปิ้งครีมตี 200 กรัม",
  "Whipping cream, whipped 150 g",
  "แป้งเค้ก 120 กรัม",
  "น้ำตาลทราย 80 กรัม",
  "นำเนยไปละลายด้วยไฟอ่อน",
  "ละลายเนยด้วยไฟอ่อน",
  "ตีวิปปิ้งครีมจนตั้งยอด",
  "อุ่นนมให้พอร้อน",
  "ผสมแป้งกับน้ำตาล",
  "จากนั้นนำส่วนผสมที่ได้ไปพักให้เย็น",
  "ค่อย ๆ เทส่วนผสมลงพิมพ์",
  "ให้พักแป้งจนขึ้นฟู",
  "Pour in 50 g of warm water and stir until dissolved.",
  "After the butter has melted, fold it into the batter.",
  "The mixture should be smooth before chilling."
].join("\n");

const result = window.parseSmartRecipeContent(source);
const ingredientNames = result.ingredients.map(item => String(item.name || item.sourceText || ""));
const ingredientSource = result.ingredients.map(item => String(item.sourceOriginalText || item.sourceText || ""));
const expectedIngredientPhrases = [
  "เนยละลาย 100 กรัม",
  "วิปปิ้งครีมตี 200 กรัม",
  "Whipping cream, whipped 150 g",
  "แป้งเค้ก 120 กรัม",
  "น้ำตาลทราย 80 กรัม"
];
for (const phrase of expectedIngredientPhrases) {
  assert.ok(ingredientSource.some(line => line.includes(phrase)) || ingredientNames.some(name => name.includes(phrase.replace(/\\s+\\d.*$/, ""))),
    "Prepared ingredient noun phrase must remain costable: " + phrase);
}

const expectedMethods = [
  "นำเนยไปละลายด้วยไฟอ่อน",
  "ละลายเนยด้วยไฟอ่อน",
  "ตีวิปปิ้งครีมจนตั้งยอด",
  "อุ่นนมให้พอร้อน",
  "ผสมแป้งกับน้ำตาล",
  "จากนั้นนำส่วนผสมที่ได้ไปพักให้เย็น",
  "ค่อย ๆ เทส่วนผสมลงพิมพ์",
  "ให้พักแป้งจนขึ้นฟู",
  "Pour in 50 g of warm water and stir until dissolved.",
  "After the butter has melted, fold it into the batter.",
  "The mixture should be smooth before chilling."
];
const methodText = String(result.instructions || "");
console.log("METHOD ORDER DIAGNOSTIC\\n" + methodText);
for (const phrase of expectedMethods) {
  assert.ok(methodText.includes(phrase), "Production parser must preserve method clause verbatim: " + phrase);
  assert.ok(!ingredientSource.some(line => line.includes(phrase)) && !ingredientNames.some(name => name.includes(phrase)),
    "Method clause leaked into costable ingredients: " + phrase);
}
const positions = expectedMethods.map(phrase => methodText.indexOf(phrase));
assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "Method clauses must retain original source order.");
assert.equal(result.rawSource, source, "Original source must remain available for audit.");
console.log("PASS: production parser pipeline distinguishes prepared ingredient noun phrases from varied Thai/English method clauses.");
