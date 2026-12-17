import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile("smart-import-core.js", "utf8");
const library = [
  { id: "baking-powder", name: "ผงฟู", nameTh: "ผงฟู", nameEn: "Baking Powder", aliases: ["baking powder"] },
  { id: "milk", name: "Milk", nameTh: "นม", nameEn: "Milk", aliases: ["whole milk", "นมสด"] },
  { id: "cinnamon", name: "Cinnamon", nameTh: "อบเชย", nameEn: "Cinnamon", aliases: ["อบเชยผง"] },
  { id: "water", name: "Water", nameTh: "น้ำ", nameEn: "Water", aliases: ["น้ำเปล่า"] },
  { id: "granulated-sugar", name: "น้ำตาลทราย", nameTh: "น้ำตาลทราย", nameEn: "Granulated Sugar", aliases: ["น้ำตาล"] },
  { id: "palm-sugar", name: "น้ำตาลโตนด", nameTh: "น้ำตาลโตนด", nameEn: "Palm Sugar", aliases: ["น้ำตาลโตนด"] },
  { id: "almond", name: "Almond", nameTh: "อัลมอนด์", nameEn: "Almond", aliases: ["Almond", "อัลมอนด์"] },
  { id: "coffee", name: "Coffee", nameTh: "กาแฟ", nameEn: "Coffee", aliases: ["Coffee", "กาแฟ", "Espresso"] }
];
const normalize = value => String(value || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}%]+/gu, " ").trim();
const ingredientCore = {
  parseName(value) {
    let base = String(value || "").trim();
    const note = [];
    base = base.replace(/\s+(?:approximately|approx\.?|about|around|roughly)$/i, "");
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
assert.equal(parse.parserId, "rb-smart-import-core-10.5.24", "The unified Core parser must be the active parser.");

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
assert.ok(parentheticalBreakdowns.ingredients.some(item => item.name === "gelatin" && /6 g water/.test(item.preparationNote)));
assert.ok(parentheticalBreakdowns.ingredients.some(item => item.name === "cream" && /80 g to heat/.test(item.preparationNote)));
assert.ok(parentheticalBreakdowns.ingredients.some(item => item.name === "sugar" && /10 g hot water/.test(item.preparationNote)));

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

const executionTimeline = parse([
  "Timeline Regression",
  "Ingredients",
  "100 g flour",
  "Master Execution timeline",
  "Day 1: Prepare the sponge and chill overnight.",
  "Day 2: Whip the cream and assemble the cake.",
  "Method",
  "1. Mix flour with the remaining ingredients.",
  "2. Bake until set and cool completely."
].join("\\n"));
assert.deepEqual(Array.from(executionTimeline.ingredients, item => item.name), ["flour"],
  "Execution timeline headings and Day steps must never become ingredients");
assert.ok(executionTimeline.ingredients.every(item => item.groupName !== "Master Execution timeline"),
  "Execution timeline headings must never become ingredient groups");
assert.match(executionTimeline.instructions, /Master Execution timeline/);
assert.match(executionTimeline.instructions, /Day 1: Prepare the sponge/);
assert.match(executionTimeline.instructions, /Day 2: Whip the cream/);
assert.ok(executionTimeline.instructions.indexOf("Day 1:") < executionTimeline.instructions.indexOf("Day 2:"),
  "Execution timeline steps must preserve source order");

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


// Real-source regression fixtures agreed with the user on 2026-12-16.
// These are representative verbatim source sections, not recipe-specific parser rules.
const onlineEntremetFixtures = [
  {
    name: "Paris-Brest Entremets — Julien Alvarez / Sosa",
    source: [
      "PARIS BREST ENTREMETS",
      "CRUNCHY BASE", "Ingredients",
      "400 g Hazelnut sablé", "75 g Homemade 70/30 hazelnut praline", "75 g Roasted hazelnut paste",
      "200 g Valrhona hazelnut praline 60% caramelized", "2.5 g Sea salt", "25 g Sosa deodorized coconut fat",
      "HAZELNUT SABLÉ", "Ingredients",
      "190 g Brown sugar", "170 g T55 flour", "95 g Almond flour Sosa", "95 g Raw ground almonds",
      "3.5 g Sea salt", "30 g Water", "155 g Sosa deodorized coconut fat", "18 g Sosa Procrunx",
      "CHOUX PASTRY SPONGE", "Ingredients",
      "45 g Unsalted butter", "35 g Long-life whole milk", "45 g T55 flour", "30 g T45 flour",
      "90 g Liquid whole egg", "75 g Liquid egg yolk", "13 g Sosa Albuwhip Free Range",
      "55 g Granulated sugar", "130 g Water", "1 g Sosa Flaxfiber",
      "HAZELNUT CRÉMEUX", "Ingredients",
      "20 g Sosa dark Muscovado sugar", "4 g Sosa Inulin Cold", "1 g Sosa acid-free pectin",
      "115 g Almond-based plant drink", "115 g Roasted hazelnut paste", "0.75 g Sosa Flaxfiber",
      "HOMEMADE 70/30 HAZELNUT PRALINE", "Ingredients",
      "500 g Peeled Roman hazelnuts", "215 g Granulated sugar",
      "LIGHT HAZELNUT PRALINE MOUSSE", "Ingredients",
      "135 g Water", "30 g Gelatine mass", "160 g Homemade 70/30 hazelnut praline",
      "1.75 g Sosa Flaxfiber", "100 g 35% fat long-life cream", "50 g Fresh liquid egg white",
      "25 g Sosa Oligofructose",
      "GELATINE MASS", "Ingredients", "8.3 g Sosa bovine gelatine 220 bloom", "50 g Water",
      "CARAMELIA AZELIA GLAZE", "Ingredients",
      "430 g Valrhona Azelia 35% couverture", "430 g Valrhona Caramelia 36% couverture",
      "43 g Valrhona cocoa butter", "87 g Grape seed oil",
      "Method",
      "Melt the cocoa fat. Add the hazelnut paste and the praline to obtain a uniform emulsion.",
      "Bake the hazelnut sablé for 20 minutes at 160 °C.",
      "Spread the choux pastry sponge across a tray and bake for 9 to 11 minutes at 170 °C.",
      "Heat the almond-based plant drink and hazelnut paste, then bring to the boil.",
      "Whip the egg whites and fold the meringue into the praline base.",
      "Melt the couvertures and cocoa butter at 40 °C, then emulsify with the oil.",
      "Freeze the assembled entremets before glazing."
    ].join("\n"),
    components: ["CRUNCHY BASE", "HAZELNUT SABLÉ", "CHOUX PASTRY SPONGE", "HAZELNUT CRÉMEUX", "HOMEMADE 70/30 HAZELNUT PRALINE", "LIGHT HAZELNUT PRALINE MOUSSE", "GELATINE MASS", "CARAMELIA AZELIA GLAZE"],
    markers: ["Melt the cocoa fat.", "Bake the hazelnut sablé", "Freeze the assembled entremets"]
  },
  {
    name: "Bouche Entremet — Francisco Migoya / Cacao Barry",
    source: [
      "Bouche - entremet",
      "Hazelnut praline cake (base)", "Ingredients",
      "1000 g PRN-HA50CBY", "490 g eggs yolks", "10 g salt", "195 g hazelnut oil", "15 g yeast", "300 g bread flour",
      "Hazelnut Praline Shell", "Ingredients",
      "500 g PRN-HA50CBY", "150 g TSK-GUA01", "300 g Candied hazelnuts, coarsely chopped", "150 g cocoa butter melted",
      "Caramel Insert", "Ingredients",
      "10 g powdered gelatine", "60 g water", "25 g maize starch", "145 g milk", "290 g 35% cream",
      "95 g glucose syrup", "90 g Sugar 1", "2 vanilla beans", "285 g Sugar 2",
      "Dark Chocolate Mousse", "Ingredients",
      "340 g eggs yolks", "750 g 35% cream", "450 g TSK-GUA01", "140 g Sugar",
      "Shiny Dark Chocolate Glaze", "Ingredients",
      "1020 g sugar", "540 g water", "310 g cocoa powder", "310 g Crème fraiche 38%",
      "40 g Gelatin sheets", "225 g Dark chocolate",
      "Assembly",
      "Add the praline into a mixer bowl. Incorporate the eggs in four additions.",
      "Combine the praline shell ingredients and reserve warm.",
      "Pour the caramel insert into the desired mold and freeze.",
      "Fold whipped cream into the dark chocolate and egg mixture.",
      "Freeze the entremet until completely hardened, then glaze."
    ].join("\n"),
    components: ["Hazelnut praline cake (base)", "Hazelnut Praline Shell", "Caramel Insert", "Dark Chocolate Mousse", "Shiny Dark Chocolate Glaze"],
    markers: ["Incorporate the eggs in four additions.", "Pour the caramel insert", "Freeze the entremet until completely hardened"]
  },
  {
    name: "Amacuma Entremets — Valrhona",
    source: [
      "Amacuma Entremets",
      "ORANGE & TURMERIC CONFIT", "Ingredients",
      "470 g Orange", "470 g Diced orange confit", "10 g Turmeric", "235 g Blood orange purée", "10 g Sugar", "10 g Pectin NH",
      "CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX", "Ingredients",
      "540 g Semi-skimmed milk", "10 g Powdered gelatin 220 Bloom", "50 g Water", "695 g Caramelized 50% almond & hazelnut praliné", "110 g Cocoa butter",
      "MOIST VANILLA SPONGE CAKE", "Ingredients",
      "340 g Extra-fine almond flour", "50 g Corn starch", "390 g Sugar", "5 g Baking powder",
      "30 g Tahitian vanilla beans", "340 g Whipping cream", "350 g Eggs",
      "IVOIRE & VANILLA LIGHT MOUSSE", "Ingredients",
      "745 g Whole milk", "10 g Organic Madagascan vanilla beans", "10 g Powdered gelatin",
      "50 g Water", "955 g IVOIRE 35%", "1030 g Whipping cream",
      "ABSOLU SPRAY GLAZE", "Ingredients", "475 g Absolu Cristal", "25 g Water",
      "Method",
      "Cut the orange into quarters and blanch the quarters in water three times.",
      "Heat the milk and add the bloomed gelatin.",
      "Combine the almond flour, corn starch, sugar, baking powder and vanilla beans.",
      "Leave the vanilla beans to infuse for 15 minutes, then strain.",
      "Emulsify the hot milk with the partially melted chocolate and fold into whipped cream.",
      "Bring the neutral glaze to a boil with the water and spray immediately."
    ].join("\n"),
    components: ["ORANGE & TURMERIC CONFIT", "CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX", "MOIST VANILLA SPONGE CAKE", "IVOIRE & VANILLA LIGHT MOUSSE", "ABSOLU SPRAY GLAZE"],
    markers: ["blanch the quarters in water three times.", "Combine the almond flour", "spray immediately."]
  },
  {
    name: "Vanilla & Praline Entremet — Treats Homemade",
    source: [
      "Vanilla & Praline Entremet",
      "Vanilla Insert", "Ingredients",
      "3 egg yolks", "30 g sugar", "50 ml milk", "150 g double cream", "1 tsp vanilla extract", "2 g gelatin",
      "Hazelnut-Almond Dacquoise", "Ingredients",
      "3 egg whites", "25 g sugar", "50 g icing sugar", "75 g hazelnut and almond powder", "15 g flour",
      "Crunch", "Ingredients", "30 g milk chocolate", "75 g praline paste", "50 g feuilletines",
      "Milk Chocolate & Praline Mousse", "Ingredients",
      "200 g milk chocolate", "125 ml milk", "250 g double cream", "4 g gelatin", "25 g praline paste",
      "Mirror glaze", "Ingredients",
      "40 ml water", "75 g glucose", "75 g sugar", "50 g sweetened condensed milk", "75 g milk chocolate", "5 g gelatin",
      "Assembling and freezing",
      "Bring the milk with double cream to a boil.",
      "The crème anglaise should reach 82°C.",
      "Beat the egg whites then add sugar until soft peaks form.",
      "Melt the chocolate with the praline paste together on a water bath.",
      "Whip your cream until lightly firm and fold into the chocolate mixture.",
      "Freeze for at least 6 hours, then unmold and pour the mirror glaze."
    ].join("\n"),
    components: ["Vanilla Insert", "Hazelnut-Almond Dacquoise", "Crunch", "Milk Chocolate & Praline Mousse", "Mirror glaze"],
    markers: ["The crème anglaise should reach 82°C.", "Beat the egg whites", "pour the mirror glaze."]
  }
];
for (const fixture of onlineEntremetFixtures) {
  const result = parse(fixture.source);
  assert.ok(result.ingredients.length >= 15, fixture.name + ": must retain the recipe's ingredient rows");
  for (const component of fixture.components) {
    assert.ok(result.components.some(item => item.title === component),
      fixture.name + ": missing component " + component);
  }
  for (const marker of fixture.markers) {
    assert.ok(result.instructions.includes(marker), fixture.name + ": missing Method text " + marker);
  }
  assert.ok(result.ingredients.every(item => item.sourceText),
    fixture.name + ": every ingredient must retain source provenance");
  assert.ok(!result.ingredients.some(item => /^(?:melt|bake|heat|whip|fold|freeze|cut|bring|combine|emulsify)\b/i.test(item.name)),
    fixture.name + ": Method action leaked into Ingredients");
  console.log("PASS real-source parser fixture: " + fixture.name + " (" + result.ingredients.length + " ingredients, " + result.components.length + " components)");
}

console.log("PASS: Smart Import core classification, four real-source entremet fixtures, Thai quantities, canonical matching, method recovery and connectors.");
