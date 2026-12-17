import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("smart-import-core.js", "utf8");
const library = [
  { id: "baking-powder", name: "ผงฟู", nameTh: "ผงฟู", nameEn: "Baking Powder", aliases: ["baking powder"] },
  { id: "milk", name: "Milk", nameTh: "นม", nameEn: "Milk", aliases: ["whole milk", "long-life whole milk", "semi-skimmed milk", "นมสด"] },
  { id: "cinnamon", name: "Cinnamon", nameTh: "อบเชย", nameEn: "Cinnamon", aliases: ["อบเชยผง"] },
  { id: "water", name: "Water", nameTh: "น้ำ", nameEn: "Water", aliases: ["น้ำเปล่า"] },
  { id: "granulated-sugar", name: "น้ำตาลทราย", nameTh: "น้ำตาลทราย", nameEn: "Granulated Sugar", aliases: ["น้ำตาล"] },
  { id: "palm-sugar", name: "น้ำตาลโตนด", nameTh: "น้ำตาลโตนด", nameEn: "Palm Sugar", aliases: ["น้ำตาลโตนด"] },
  { id: "almond", name: "Almond", nameTh: "อัลมอนด์", nameEn: "Almond", aliases: ["Almond", "อัลมอนด์"] },
  { id: "coffee", name: "Coffee", nameTh: "กาแฟ", nameEn: "Coffee", aliases: ["Coffee", "กาแฟ", "Espresso"] },
  { id: "sugar", name: "Sugar", nameTh: "น้ำตาล", nameEn: "Sugar", aliases: ["granulated sugar", "caster sugar", "brown sugar", "600-micron granulated sugar"] },
  { id: "salt", name: "Salt", nameTh: "เกลือ", nameEn: "Salt", aliases: ["sea salt"] },
  { id: "flour", name: "Flour", nameTh: "แป้ง", nameEn: "Flour", aliases: ["bread flour", "all-purpose flour", "T55 flour", "T45 flour"] },
  { id: "cream", name: "Cream", nameTh: "ครีม", nameEn: "Cream", aliases: ["whipping cream", "double cream", "35% cream", "35% fat long-life cream"] },
  { id: "egg", name: "Egg", nameTh: "ไข่", nameEn: "Egg", aliases: ["eggs", "egg yolk", "egg yolks", "egg white", "egg whites", "whole egg", "whole eggs", "liquid whole egg"] },
  { id: "gelatin", name: "Gelatin", nameTh: "เจลาติน", nameEn: "Gelatin", aliases: ["gelatine"] },
  { id: "orange", name: "Orange", nameTh: "ส้ม", nameEn: "Orange", aliases: ["fresh orange"] },
  { id: "vanilla", name: "Vanilla Extract", nameTh: "กลิ่นวานิลลา", nameEn: "Vanilla Extract", aliases: ["vanilla extract", "vanilla beans", "Tahitian vanilla beans", "Organic Madagascan vanilla beans"] }
];
const normalize = value => String(value || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}%]+/gu, " ").trim();
const ingredientCore = {
  parseName(value) {
    let base = String(value || "").trim();
    const note = [];
    base = base.replace(/\s+(?:approximately|approx\.?|about|around|roughly)$/i, "");
    if(/^water\s+for\s+(?:the\s+)?gelatin$/i.test(base))base="Water";
    if(/^(?:fresh\s+)?liquid\s+whole\s+eggs?$/i.test(base)||/^whole\s+eggs?$/i.test(base))base="Egg";
    base=base.replace(/\bfat\s+long[- ]life\s+cream\b/i,"Cream")
      .replace(/\blong[- ]life\s+(?=(?:(?:whole|semi[- ]skimmed|skimmed)\s+)?milk\b)/i,"")
      .replace(/\bsemi[- ]skimmed\s+milk\b/i,"Milk")
      .replace(/\bskimmed\s+milk\b/i,"Milk");
    base=base.replace(/\b\d{2,3}\s*bloom\b/i,"").trim();
    if(/\b(yolk|white)\b/i.test(base)&&/\begg\b/i.test(base)){note.push(/\byolk\b/i.test(base)?"Yolk":"White");base="Egg";}
    if(/^(?:powdered|powder)\s+gelatin(?:e)?$/i.test(base)||/^gelatin(?:e)?\s+sheets?$/i.test(base))base="Gelatin";
    const sugarPart=base.match(/^(sugar)\s*(?:n\s*)?([12])$/i);
    if(sugarPart){base="Sugar";note.push("N"+sugarPart[2]);}
    return { source: value, base, note };
  }
};
const window = {
  rbIngredientCore: ingredientCore,
  rbPureSmartCandidates(value) {
    const key = normalize(value);
    return library.filter(item => [item.name, item.nameTh, item.nameEn, ...(item.aliases || [])].some(name => normalize(name) === key));
  }
};
vm.runInNewContext(source, { window });
const parse = window.parseSmartRecipeContent;
assert.equal(typeof parse, "function", "Core parser must publish its parser");
assert.equal(parse.parserId, "rb-smart-import-core-unified", "The unified Core parser must be the active parser.");

const ingredientContext = parse([
  "Ingredient Context",
  "Ingredients",
  "Warm milk 200 ml",
  "อบเชยผง 10 g",
  "ทาร์ตเชลล์ 1 ชิ้น",
  "Baking powder approximately"
].join("\n"));
assert.deepEqual(Array.from(ingredientContext.ingredients, item => item.name), [
  "Milk", "อบเชย", "ทาร์ตเชลล์", "Baking Powder"
], "Measured ingredient context must outrank action-like prefixes and canonicalize in the source language");
assert.equal(ingredientContext.ingredients[0].used, 200);
assert.equal(ingredientContext.ingredients[0].usageUnit, "ml");
assert.match(ingredientContext.ingredients[0].preparationNote, /Warm/);
assert.equal(ingredientContext.ingredients[1].used, 10);
assert.equal(ingredientContext.ingredients[2].used, 1);
assert.equal(ingredientContext.ingredients[3].name, "Baking Powder");

const thaiUnits = parse([
  "Thai Units",
  "ส่วนผสม",
  "แป้งเค้ก ๑๘๐ ก.",
  "น้ำตาล ๑/๒ ชช.",
  "น้ำมัน 1 ชต.",
  "วิธีทำ",
  "ร่อนแป้งและน้ำตาลเข้าด้วยกัน",
  "อบที่ 170°C ประมาณ 25 นาที"
].join("\n"));
assert.deepEqual(Array.from(thaiUnits.ingredients, item => item.used), [180, 0.5, 1]);
assert.deepEqual(Array.from(thaiUnits.ingredients, item => item.usageUnit), ["g", "tsp", "tbsp"]);
assert.match(thaiUnits.instructions, /ร่อนแป้งและน้ำตาล/);
assert.match(thaiUnits.instructions, /อบที่ 170°C/);
assert.equal(thaiUnits.ingredients.length, 3, "Thai method actions must not leak into ingredients");

const thaiLexicalNames = parse([
  "Thai Ingredient Names",
  "ส่วนผสม",
  "อบเชยผง",
  "ทาร์ตเชลล์",
  "วิธีทำ",
  "ทาเนยที่พิมพ์",
  "อบจนสุก"
].join("\n"));
assert.deepEqual(Array.from(thaiLexicalNames.ingredients, item => item.name), ["อบเชย", "ทาร์ตเชลล์"]);
assert.match(thaiLexicalNames.instructions, /ทาเนยที่พิมพ์/);
assert.match(thaiLexicalNames.instructions, /อบจนสุก/);

const methodMeasured = parse([
  "Method Measured",
  "Ingredients",
  "200 ml milk",
  "Method",
  "Warm milk 200 ml.",
  "อุ่นนม 200 มล.",
  "Whisk until smooth."
].join("\n"));
assert.equal(methodMeasured.ingredients.filter(item => normalize(item.name) === "milk").length, 1,
  "Method recovery must not duplicate an ingredient already listed in the recipe");
assert.match(methodMeasured.instructions, /Warm milk 200 ml/);
assert.match(methodMeasured.instructions, /อุ่นนม 200 มล/);

const methodBreakdown = parse([
  "Method Breakdown",
  "Ingredients",
  "46 g milk (26 g + 20 g)",
  "Method",
  "Add 26 g milk."
].join("\n"));
assert.equal(methodBreakdown.ingredients.filter(item => normalize(item.name) === "milk").length, 1,
  "A method amount already included in a parenthetical ingredient total must not be duplicated");

const recoveredOnly = parse([
  "Method Recovery",
  "Method",
  "Warm milk 200 ml.",
  "อุ่นน้ำ 50 มล.",
  "Whisk until smooth."
].join("\n"));
assert.ok(recoveredOnly.ingredients.some(item => normalize(item.name) === "milk" && item.used === 200),
  "An explicitly measured English ingredient in a Method sentence must be recovered");
assert.ok(recoveredOnly.ingredients.some(item => item.name === "น้ำ" && item.used === 50),
  "An explicitly measured Thai ingredient in a Method sentence must be recovered");
assert.match(recoveredOnly.instructions, /Warm milk 200 ml/);
assert.match(recoveredOnly.instructions, /อุ่นน้ำ 50 มล/);

const compactConnector = parse([
  "Palm Sugar Blend",
  "Ingredients",
  "น้ำตาล+น้ำตาลโตนด 50+50"
].join("\n"));
assert.deepEqual(Array.from(compactConnector.ingredients, item => item.used), [50, 50]);
assert.deepEqual(Array.from(compactConnector.ingredients, item => item.usageUnit), ["", ""]);
assert.equal(compactConnector.ingredients.length, 2);
assert.ok(compactConnector.ingredients.every(item => item.sourceText === "น้ำตาล+น้ำตาลโตนด 50+50"));

const storageNotes = parse([
  "Storage Notes",
  "Ingredients",
  "100 g flour",
  "Method",
  "Mix until combined.",
  "Storage",
  "* Keep refrigerated in an airtight container."
].join("\n"));
assert.match(storageNotes.notes, /^Storage/m);
assert.match(storageNotes.notes, /Keep refrigerated/);

const connectors = parse([
  "Connector Test",
  "Ingredients",
  "120 ml coconut milk or dairy milk",
  "50 g oats and black sesame",
  "Homemade Coconut & Almond Praline paste",
  "Method",
  "Mix the ingredients."
].join("\n"));
assert.ok(connectors.ingredients.some(item => item.choiceType === "one-of" &&
  item.alternatives.length === 2 && item.alternatives.some(name => /coconut milk/i.test(name)) &&
  item.alternatives.some(name => /dairy milk/i.test(name))),
"OR must preserve both choices as one selectable alternative group");
assert.ok(connectors.ingredients.some(item => item.name === "oats"));
assert.ok(connectors.ingredients.some(item => item.name === "black sesame"));
assert.ok(connectors.ingredients.some(item => item.name === "Coconut"));
assert.ok(connectors.ingredients.some(item => item.name === "Almond"),
  "AND connectors must preserve both unquantified ingredient names");

const chocolateVariants = parse([
  "Chocolate Variants",
  "Ingredients",
  "Dark Chocolate 60%",
  "60% dark chocolate",
  "Dark Chocolate 60% 150 g",
  "2% cocoa powder"
].join("\n"));
assert.deepEqual(Array.from(chocolateVariants.ingredients, item => item.name), [
  "Dark Chocolate 60%", "60% dark chocolate", "Dark Chocolate 60%", "cocoa powder"
]);
assert.equal(chocolateVariants.ingredients[0].used, "");
assert.equal(chocolateVariants.ingredients[1].used, "");
assert.equal(chocolateVariants.ingredients[2].used, 150);
assert.equal(chocolateVariants.ingredients[2].usageUnit, "g");
assert.equal(chocolateVariants.ingredients[3].used, 2);
assert.equal(chocolateVariants.ingredients[3].usageUnit, "%");

const separatelyMeasured = parse([
  "Measured Connectors",
  "Ingredients",
  "100 g butter and 50 g mascarpone cheese",
  "2% cocoa powder"
].join("\n"));
assert.deepEqual(Array.from(separatelyMeasured.ingredients, item => item.used), [100, 50, 2]);
assert.deepEqual(Array.from(separatelyMeasured.ingredients, item => item.usageUnit), ["g", "g", "%"]);
assert.equal(separatelyMeasured.ingredients.length, 3,
  "Each measured ingredient joined by AND must keep its own amount and unit");
assert.ok(!separatelyMeasured.instructions.includes("Ingredients") && !separatelyMeasured.instructions.includes("Method"),
  "Default section labels must not be injected into Method text");


const firstLineIngredient = parse("12 g dragonfruit powder");
assert.equal(firstLineIngredient.recipeName, "", "A quantity-first source line must not be mistaken for a recipe title");
assert.equal(firstLineIngredient.ingredients.length, 1, "A quantity-first source line must remain an ingredient");

const fineAlmondFlour = parse([
  "Fine Flour Test",
  "Ingredients",
  "Fine almond flour 90 g"
].join("\n"));
assert.equal(fineAlmondFlour.ingredients[0].name, "Fine almond flour");
assert.equal(fineAlmondFlour.ingredients[0].ingredientId, "",
  "A meaningful almond flour texture variant must remain unresolved for user choice");

const canonicalAliases = parse([
  "Thai Opera Ingredients",
  "Ingredients",
  "อัลมอนด์ป่น 150 g",
  "Espresso 30 g"
].join("\n"));
assert.deepEqual(Array.from(canonicalAliases.ingredients, item => item.name), ["Almond", "Coffee"],
  "Ground almond and espresso must use their canonical Library terms");
assert.deepEqual(Array.from(canonicalAliases.ingredients, item => item.ingredientId), ["almond", "coffee"]);

const parentheticalBreakdowns = parse([
  "Breakdown Test",
  "Ingredients",
  "1 g gelatin (6 g water)",
  "220 g cream (80 g to heat + 140 g cold)",
  "20 g sugar (+10 g hot water at the end)"
].join("\n"));
assert.equal(parentheticalBreakdowns.ingredients.length, 3,
  "Parenthetical quantity breakdowns must remain notes, not nested subrecipes");
assert.ok(parentheticalBreakdowns.ingredients.every(item => !item.subRecipeName));
assert.ok(parentheticalBreakdowns.ingredients.some(item => normalize(item.name) === "gelatin" && /6 g water/.test(item.preparationNote)));
assert.ok(parentheticalBreakdowns.ingredients.some(item => normalize(item.name) === "cream" && /80 g to heat/.test(item.preparationNote)));
assert.ok(parentheticalBreakdowns.ingredients.some(item => normalize(item.name) === "sugar" && /10 g hot water/.test(item.preparationNote)));

const nestedSubrecipes = parse([
  "Nested Entremet",
  "[LAYER 1: Yuzu Insert]",
  "- Citrus Gel (Gelatin 8g + Yuzu juice 45g + sugar 12g)",
  ">> Method: Bloom gelatin and chill.",
  "[LAYER 2: Almond Crunch]",
  "- Almond Cream (Gelatin 8g & Almond milk 80g and sugar 8g)",
  ">> Method: Mix almond cream and set.",
  "[DECORATION & ASSEMBLY]",
  "- Assemble the layers and freeze."
].join("\n"));
assert.equal(nestedSubrecipes.ingredients.length, 6,
  "Nested subrecipe ingredient lists must expand into separate ingredient rows");
assert.deepEqual(Array.from(nestedSubrecipes.ingredients, item => item.subRecipeName),
  ["Citrus Gel", "Citrus Gel", "Citrus Gel", "Almond Cream", "Almond Cream", "Almond Cream"]);
assert.deepEqual(Array.from(nestedSubrecipes.ingredients.filter(item => item.name === "Gelatin"), item => item.groupName),
  ["Yuzu Insert", "Almond Crunch"]);
assert.ok(nestedSubrecipes.ingredients.every(item => item.sourceGroupText && item.sourceText));
assert.match(nestedSubrecipes.instructions, /Bloom gelatin and chill/);
assert.doesNotMatch(nestedSubrecipes.instructions, />>\s*Method:/);

const frenchRecipe = parse([
  "Entremets vanille",
  "Crémeux vanille",
  "Ingrédients",
  "1g de gélatine (6g d'eau)",
  "1/2 gousse de vanille",
  "Biscuit caramel",
  "2 oeufs",
  "1 pincée de levure chimique",
  "Croustillant speculoos",
  "15g de feuilletine ou crêpes dentelle",
  "Préparation",
  "Faire le crémeux. Réserver au froid."
].join("\n"));
assert.equal(frenchRecipe.ingredients.length, 5, "French ingredient headings and method headings must not become ingredients");
assert.deepEqual(Array.from(frenchRecipe.components, component => component.title), [
  "Crémeux vanille", "Biscuit caramel", "Croustillant speculoos"
]);
assert.ok(frenchRecipe.ingredients.some(item => item.name === "vanille" && item.used === 0.5 && item.usageUnit === "pcs"));
assert.ok(frenchRecipe.ingredients.some(item => item.name === "Egg" && item.used === 2 && item.usageUnit === "pcs"));
assert.ok(frenchRecipe.ingredients.some(item => item.name === "levure chimique" && item.usageUnit === "pinch"));
assert.ok(frenchRecipe.ingredients.some(item => item.choiceType === "one-of" &&
  item.alternatives.includes("feuilletine") && item.alternatives.includes("crêpes dentelle")));
for (const heading of ["Crémeux vanille", "Biscuit caramel", "Croustillant speculoos"]) {
  assert.ok(frenchRecipe.instructions.includes(heading), "French component heading must be retained in Method: " + heading);
}
assert.match(frenchRecipe.instructions, /Faire le crémeux/);
assert.match(frenchRecipe.instructions, /Réserver au froid/);

const preparationQualifier = parse([
  "Butter Test",
  "Ingredients",
  "500 g unsalted butter, diced and softened"
].join("\n"));
assert.equal(preparationQualifier.ingredients.length, 1,
  "Preparation qualifiers joined by 'and' must not be split into fake ingredients");

const equipmentAndAssembly = parse([
  "Opera Test",
  "Ingredients",
  "100 g flour",
  "Total dough weight: 100 g",
  "Equipment",
  "Electric mixer",
  "Palette knife",
  "Method",
  "Mix the flour.",
  "Assembly",
  "Assemble the cake."
].join("\n"));
assert.equal(equipmentAndAssembly.ingredients.length, 1, "Equipment items must not be imported as ingredients");
assert.ok(!equipmentAndAssembly.components.some(component => component.title === "Assembly"),
  "Plain Assembly is a Method heading, not an ingredient component");
assert.match(equipmentAndAssembly.instructions, /Assembly/);
assert.match(equipmentAndAssembly.instructions, /Assemble the cake/);
assert.match(equipmentAndAssembly.productionDetails, /Total/);


const realRecipeIdFixtures = [
  {
    name: "Paris-Brest Entremets — Julien Alvarez / Sosa",
    source: [
      "PARIS BREST ENTREMETS",
      "CRUNCHY BASE",
      "Hazelnut sablé 400 g",
      "Homemade 70/30 hazelnut praline 75 g",
      "Roasted hazelnut paste 75 g",
      "Valrhona hazelnut praline 60% caramelized 200 g",
      "Sea salt 2.5 g",
      "Sosa deodorized coconut fat 25 g",
      "HAZELNUT SABLÉ",
      "Brown sugar 190 g",
      "T55 flour 170 g",
      "Almond flour Sosa 95 g",
      "Raw ground almonds 95 g",
      "Sea salt 3.5 g",
      "Water 30 g",
      "Sosa deodorized coconut fat 155 g",
      "Sosa Procrunx 18 g",
      "CHOUX PASTRY SPONGE",
      "Unsalted butter 45 g",
      "Long-life whole milk 35 g",
      "T55 flour 45 g",
      "T45 flour 30 g",
      "Liquid whole egg 90 g",
      "Liquid egg yolk 75 g",
      "Sosa Albuwhip Free Range 13 g",
      "600-micron granulated sugar 55 g",
      "Water 130 g",
      "Sosa Flaxfiber 1 g",
      "HAZELNUT CRÉMEUX",
      "Sosa dark Muscovado sugar 20 g",
      "Sosa Inulin Cold 4 g",
      "Sosa acid-free pectin 1 g",
      "Almond-based plant drink 115 g",
      "Roasted hazelnut paste 115 g",
      "Sosa Flaxfiber 0.75 g",
      "HOMEMADE 70/30 HAZELNUT PRALINE",
      "Peeled Roman hazelnuts 500 g",
      "600-micron granulated sugar 215 g",
      "LIGHT HAZELNUT PRALINE MOUSSE",
      "Water 135 g",
      "Gelatine mass 30 g",
      "Homemade 70/30 hazelnut praline 160 g",
      "Sosa Flaxfiber 1.75 g",
      "35% fat long-life cream 100 g",
      "Fresh liquid egg white 50 g",
      "Sosa Oligofructose 25 g",
      "GELATINE MASS",
      "Sosa bovine gelatine 8.3 g",
      "Water 50 g",
      "CARAMELIA AZELIA GLAZE",
      "Valrhona Azelia 35% couverture 430 g",
      "Valrhona Caramelia 36% couverture 430 g",
      "Valrhona cocoa butter 43 g",
      "Grape seed oil 87 g"
    ].join("\n"),
    expectedIds: ["salt", "water", "milk", "egg", "cream", "sugar"]
  },
  {
    name: "Bouche Entremet — Francisco Migoya / Cacao Barry",
    source: [
      "Bouche - entremet",
      "Hazelnut praline cake (base)",
      "Prn-ha50cby 1000 g",
      "Egg yolks 490 g",
      "Salt 10 g",
      "Hazelnut oil 195 g",
      "Yeast 15 g",
      "Bread flour 300 g",
      "Hazelnut Praline Shell",
      "Prn-ha50cby 500 g",
      "Tsk-gua01 150 g",
      "Candied hazelnuts, coarsely chopped 300 g",
      "Cocoa butter 150 g",
      "Caramel Insert",
      "Powdered gelatine 10 g",
      "Water 60 g",
      "Maiz starch 25 g",
      "Milk 145 g",
      "35% cream 290 g",
      "Glucose syrup 95 g",
      "Sugar 1 90 g",
      "Vanilla beans 2 pods",
      "Sugar 2 285 g",
      "Dark Chocolate Mousse",
      "Egg yolks 340 g",
      "35% cream 750 g",
      "Tsk-gua01 450 g",
      "Sugar 140 g",
      "Shiny Dark Chocolate Glaze",
      "Sugar 1020 g",
      "Water 540 g",
      "Dcp-22exbru 310 g",
      "Crème fraiche 38% 310 g",
      "Gelatin sheets 40 g",
      "Dark chocolate 225 g"
    ].join("\n"),
    expectedIds: ["egg", "salt", "flour", "water", "milk", "cream", "sugar", "vanilla", "gelatin"]
  },
  {
    name: "Amacuma Entremets — Valrhona",
    source: [
      "Amacuma Entremets",
      "ORANGE & TURMERIC CONFIT",
      "Orange 470 g",
      "Diced orange confit 470 g",
      "Turmeric 10 g",
      "Adamance 100% Moro & Tarocco blood orange purée 235 g",
      "Sugar 10 g",
      "Pectin NH 10 g",
      "CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX",
      "Semi-skimmed milk 540 g",
      "Powdered gelatin 220 Bloom 10 g",
      "Water for the gelatin 50 g",
      "Caramelized 50% almond & hazelnut praliné 695 g",
      "Cocoa butter 110 g",
      "MOIST VANILLA SPONGE CAKE",
      "Extra-fine almond flour 340 g",
      "Corn starch 50 g",
      "Sugar 390 g",
      "Baking powder 5 g",
      "Tahitian vanilla beans 30 g",
      "Whipping cream 340 g",
      "Eggs 350 g",
      "IVOIRE & VANILLA LIGHT MOUSSE",
      "Whole milk 745 g",
      "Organic Madagascan vanilla beans 10 g",
      "Powdered gelatin 220 Bloom 10 g",
      "Water for the gelatin 50 g",
      "IVOIRE 35% 955 g",
      "Whipping cream 1030 g",
      "ABSOLU SPRAY GLAZE",
      "Absolu Cristal 475 g",
      "Water 25 g",
      "Roasted chopped hazelnuts 20 g",
      "Tempered white couverture"
    ].join("\n"),
    expectedIds: ["orange", "sugar", "water", "milk", "egg", "cream", "vanilla", "gelatin"]
  },
  {
    name: "Vanilla & Praline Entremet — Treats Homemade",
    source: [
      "Vanilla & Praline Entremet",
      "Vanilla Insert",
      "3 egg yolks",
      "30g of sugar",
      "50ml of milk",
      "150g of double cream",
      "1 tsp of vanilla extract",
      "2g of gelatin",
      "Hazelnut-Almond Dacquoise",
      "3 egg whites",
      "25g of sugar",
      "50g of icing sugar",
      "75g of hazelnut and almond powder (mixed)",
      "15g (1 tbsp) of flour",
      "Crunch",
      "30g of milk chocolate",
      "75g of praline paste",
      "50g of feuilletines",
      "Milk Chocolate & Praline Mousse",
      "200g of milk chocolate",
      "125ml of milk",
      "250g of double cream",
      "4g of gelatin",
      "25g of praline paste",
      "Mirror glaze",
      "40ml of water",
      "75g of glucose",
      "75g of sugar",
      "50g of sweetened condensed milk",
      "75g of milk chocolate"
    ].join("\n"),
    expectedIds: ["egg", "sugar", "milk", "cream", "vanilla", "gelatin", "flour", "water"]
  }
];
for (const fixture of realRecipeIdFixtures) {
  const parsed = parse(fixture.source);
  const actualIds = Array.from(parsed.ingredients, item => item.ingredientId);
  for (const id of fixture.expectedIds) {
    assert.ok(actualIds.includes(id), fixture.name + ": expected Ingredient ID " + id + "; parsed=" + JSON.stringify(Array.from(parsed.ingredients, item => ({name:item.name,id:item.ingredientId,source:item.sourceText}))));
  }
}


const accentedComponentHeading = parse([
  "Paris-Brest Entremets",
  "HAZELNUT SABLÉ",
  "Ingredients",
  "100 g flour",
  "Method",
  "Mix flour until combined."
].join("\n"));
assert.equal(accentedComponentHeading.ingredients.length, 1,
  "An accented uppercase component heading must not become an ingredient.");
assert.ok(accentedComponentHeading.components.some(component => component.title === "HAZELNUT SABLÉ"),
  "Accented terminal component words such as Sablé must be recognized as component headings.");

const measuredAssembly = parse([
  "Amacuma Entremets",
  "Assembly and finishing",
  "20g Roasted chopped hazelnuts",
  "10g Turmeric",
  "Tempered white couverture",
  "Method",
  "Bake at 300°F for 15 minutes."
].join("\n"));
assert.deepEqual(Array.from(measuredAssembly.ingredients, item => item.used), [20, 10, ""],
  "Measured assembly inputs must remain ingredient rows under their own assembly component.");
assert.ok(measuredAssembly.components.some(component => component.title === "Assembly and finishing"),
  "An assembly heading followed by measured inputs must be treated as a component.");

const assemblyInstructions = parse([
  "Vanilla & Praline Entremet",
  "Assembling and freezing (1 day before)",
  "[Input]the chocolate mousse",
  "[Input]the daquoise + the crunch",
  "[Input]the vanilla insert",
  "I used a 18cm round cake ring.",
  "Cover the bottom of the cake ring with half of the mousse."
].join("\n"));
assert.equal(assemblyInstructions.ingredients.length, 0,
  "An assembly section containing only component references and method text must not become ingredient rows.");
assert.ok(!assemblyInstructions.components.some(component => /assembling and freezing/i.test(component.title)),
  "An unmeasured assembly section must remain a method heading even when later prose includes dimensions.");
assert.ok(!assemblyInstructions.components.some(component => /vanilla insert/i.test(component.title)),
  "An [Input] component reference inside assembly instructions must not create a new ingredient component.");
assert.ok(assemblyInstructions.instructions.includes("Cover the bottom of the cake ring"),
  "Unmeasured assembly text must remain in the method.");

const compoundProductNames = parse([
  "Amacuma Entremets",
  "Ingredients",
  "235g Adamance 100% Moro & Tarocco blood orange purée",
  "695g Caramelized 50% almond & hazelnut praliné",
  "75g of hazelnut and almond powder (mixed)",
  "Method",
  "Mix until smooth."
].join("\n"));
assert.deepEqual(Array.from(compoundProductNames.ingredients, item => item.used), [235, 695, 75],
  "A compound product name joined by '&' or 'and' must retain its single source quantity.");
assert.equal(compoundProductNames.ingredients.length, 3,
  "Compound purée, praliné and mixed powder names must not split into unmeasured ingredient fragments.");

const splitMetricPairs = parse([
  "Bouche - entremet",
  "Hazelnut praline cake",
  "Used products",
  "290 g",
  "35% cream",
  "310 g",
  "Crème fraiche 38%",
  "2 pod(s)",
  "Vanilla beans - 2 ea., split, seeds scraped",
  "Method",
  "Bake until set."
].join("\n"));
assert.deepEqual(Array.from(splitMetricPairs.ingredients, item => [item.used, item.usageUnit]), [
  [290, "g"], [310, "g"], [2, "pcs"]
], "Split source quantities must combine with percent-bearing ingredient names and pod(s) descriptors.");


const englishArticleIngredient = parse([
  "Vanilla & Praline Entremet",
  "Ingredients",
  "15g (1 tbsp) of flour",
  "Method",
  "Mix until combined."
].join("\n"));
assert.equal(englishArticleIngredient.ingredients.length, 1,
  "English source articles must not create a second ingredient row.");
assert.match(englishArticleIngredient.ingredients[0].name, /^flour$/i,
  "A source phrase such as 'of flour' must normalize to Flour.");
assert.equal(englishArticleIngredient.ingredients[0].used, 15);

console.log("PASS: Smart Import core classification, Thai quantities, canonical matching, method recovery and connectors.");
