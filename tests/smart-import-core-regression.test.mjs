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

const percentageQualifier = parse([
  "Percentage Qualifier",
  "Ingredients",
  "35% fat long-life cream 100 g"
].join("\n"));
assert.equal(percentageQualifier.ingredients.length, 1);
assert.match(percentageQualifier.ingredients[0].name, /35% fat long-life cream/i,
  "A leading fat percentage must remain part of the ingredient identity");
assert.equal(percentageQualifier.ingredients[0].used, 100,
  "The trailing 100 g must be parsed as the recipe amount, not the leading 35%");
assert.equal(percentageQualifier.ingredients[0].usageUnit, "g",
  "The trailing measured unit must be preserved");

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
].join("\n"));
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
export const onlineEntremetFixtures = [
  {
    name: "Paris-Brest Entremets — Julien Alvarez / Sosa",
    source: [
      "PARIS BREST ENTREMETS",
      "CRUNCHY BASE",
      "Melt the cocoa fat. Add the hazelnut paste and the praline 4 to obtain a uniform emulsion, then gently mix with the shortbread.",
      "1.1",
      "4",
      "Hazelnut sablé 400 g",
      "Homemade 70/30 hazelnut praline 75 g",
      "Roasted hazelnut paste 75 g",
      "Valrhona hazelnut praline 60% caramelized 2258 200 g",
      "Sea salt 2.5 g",
      "Sosa deodorized coconut fat 43295 25 g",
      "HAZELNUT SABLÉ",
      "Mix the sugar with the other powdered ingredients. Mix the cocoa fat, warmed to 30 °C, with the water. Add all the powdered ingredients, and mix in a food mixer with a paddle until a uniform dough is achieved.",
      "Bake for 20 minutes at 160 °C, and then pass it through a mesh screen to get biscuit grains of the same size.",
      "Brown sugar 190 g",
      "T55 flour 170 g",
      "Almond flour Sosa 41409 95 g",
      "Raw ground almonds 95 g",
      "Sea salt 3.5 g",
      "Water 30 g",
      "Sosa deodorized coconut fat 43295 155 g",
      "Sosa Procrunx 40413 18 g",
      "CHOUX PASTRY SPONGE",
      "Prepare the choux pastry dough with the butter, milk, flours, egg and egg yolk.",
      "Separately, hydrate the Albuwhip Free Range and Flaxfiber with water, and whip to a soft meringue. Stir the meringue into the choux pastry dough very carefully.",
      "Make a base with one part of the meringue. Mix well and gradually add the rest.",
      "Spread across a tray. Bake for 9 to 11 minutes at 170 °C.",
      "Unsalted butter 45 g",
      "Long-life whole milk 35 g",
      "T55 flour 45 g",
      "T45 flour 30 g",
      "Liquid whole egg 90 g",
      "Liquid egg yolk 75 g",
      "Sosa Albuwhip Free Range 55028 13 g",
      "600-micron granulated sugar 55 g",
      "Water 130 g",
      "Sosa Flaxfiber 42151 1 g",
      "HAZELNUT CRÉMEUX",
      "Mix the sugar with the Inulin Cold and the pectin. Heat the almond-based plant drink and the hazelnut paste to 30 °C and add the sugar mixture. Bring to the boil. Add the Flaxfiber and blend.",
      "Sosa dark Muscovado sugar 53543 20 g",
      "Sosa Inulin Cold 50063 4 g",
      "Sosa acid-free pectin 41543 1 g",
      "Almond-based plant drink 115 g",
      "Roasted hazelnut paste 115 g",
      "Sosa Flaxfiber 42151 0.75 g",
      "HOMEMADE 70/30 HAZELNUT PRALINE",
      "Roast the hazelnuts for 15 minutes at 150 °C. Make a dry caramel and pour it over the hazelnuts. Leave to cool. Mix until a liquid praline is obtained.",
      "Peeled Roman hazelnuts 13/15 500 g",
      "600-micron granulated sugar 215 g",
      "LIGHT HAZELNUT PRALINE MOUSSE",
      "Mix the water and the melted gelatine mass. Heat to 50 °C. Add the hazelnut praline and the Flaxfiber and emulsify. At the same time, whip the cream gently.",
      "Prepare the meringue: whip the egg whites for 4 minutes at a medium speed. Add the Oligofructose and continue to whip it for six more minutes.",
      "Water 135 g",
      "Gelatine mass 30 g",
      "Homemade 70/30 hazelnut praline 160 g",
      "Sosa Flaxfiber 42151 1.75 g",
      "35% fat long-life cream 100 g",
      "Fresh liquid egg white 50 g",
      "Sosa Oligofructose 41551 25 g",
      "GELATINE MASS",
      "Mix both products unheated, and leave to rest for at least 30 minutes.",
      "Sosa bovine gelatine 220 bloom 48655 8.3 g",
      "Water 50 g",
      "CARAMELIA AZELIA GLAZE",
      "Melt the couvertures and cocoa butter at a temperature of 40 °C. Emulsify with the oil. It can be used as a spray or for bathing.",
      "Valrhona Azelia 35% couverture 11603 430 g",
      "Valrhona Caramelia 36% couverture 7098 430 g",
      "Valrhona cocoa butter 160 43 g",
      "Grape seed oil 87 g"
    ].join("\n"),
    components: ["CRUNCHY BASE", "HAZELNUT SABLÉ", "CHOUX PASTRY SPONGE", "HAZELNUT CRÉMEUX", "HOMEMADE 70/30 HAZELNUT PRALINE", "LIGHT HAZELNUT PRALINE MOUSSE", "GELATINE MASS", "CARAMELIA AZELIA GLAZE"],
    markers: ["Melt the cocoa fat.", "Bake for 20 minutes at 160 °C", "Melt the couvertures and cocoa butter"]
  },
  {
    name: "Bouche Entremet — Francisco Migoya / Cacao Barry",
    source: [
      "Bouche - entremet",
      "Hazelnut praline cake (base)",
      "Used products",
      "1000 g PRN-HA50CBY",
      "490 g eggs yolks",
      "10 g salt",
      "195 g hazelnut oil",
      "15 g yeast",
      "300 g bread flour",
      "Preparation",
      "Add the praline into a mixer bowl. Incorporate the eggs in 4 additions using the paddle attachment.",
      "Add the salt and hazelnut oil.",
      "Add the flour and baking powder and mix to obtain a homogenous mix.",
      "Pour into the desired frame",
      "Bake at 180ºC/ 355ºF.",
      "Allow to cool down completely.",
      "Cut into squares that will fit inside the entremets mold you are using.",
      "Reserve frozen.",
      "Once frozen, enrobe in the hazelnut praline shell. Reserve refrigerated.",
      "Hazelnut Praline Shell",
      "Used products",
      "500 g PRN-HA50CBY",
      "150 g TSK-GUA01",
      "300 g Candied hazelnuts, coarsely chopped",
      "150 g cocoa butter melted",
      "Preparation",
      "Combine all of the ingredients and reserve warm for use.",
      "Caramel Insert",
      "Used products",
      "10 g Powdered gelatine (180 bloom)",
      "60 g Water",
      "25 g Maiz starch",
      "145 g Milk",
      "290 g 35% cream",
      "95 g Glucose syrup",
      "90 g Sugar 1",
      "2 pods Vanilla beans - split, seeds scraped",
      "285 g Sugar 2",
      "Preparation",
      "Combine the water and gelatin powder in a small bowl and set aside",
      "Combine sugar 1 and cornstarch and set aside",
      "Combine the milk, heavy cream, glucose syrup and scraped vanilla seeds in a pot and bring to just under a simmer; reserve hot.",
      "Combine sugar 2 with enough water to make a wet sand consistency. Cook to a dark amber caramel color: 330ºF/165ºC",
      "Slowly whisk in the hot cream mix into the hot sugar.",
      "Pour in the second sugar and starch mix while whisking constantly. Bring to a boil.",
      "Add the gelatin and stir to melt completely",
      "Pour into the desired mold and freeze. In this case we used a large quenelle mold.",
      "Dark Chocolate Mousse",
      "Used products",
      "340 g Eggs yolks",
      "750 g 35% cream",
      "450 g TSK-GUA01",
      "140 g Sugar",
      "Preparation",
      "Melt dark chocolate. Let cool.",
      "Pasteurize Eggs and Sugar over a double boiler until mixture is slightly thick (keep stirring but not whipping). Temp shouldn’t exceed 145 degrees.",
      "Let mixture cool off, strain through a fine mesh sieve and whip to ribbon",
      "Whip Heavy Cream to medium/stiff peak (make sure it’s not over or under whipped)",
      "Combine dark Chocolate with the egg mixture. Fold in whipped cream.",
      "Extrude into molds immediately",
      "Shiny Dark Chocolate Glaze",
      "Used products",
      "1020 g Sugar",
      "540 g Water",
      "310 g Dcp-22exbru",
      "310 g Crème fraiche 38%",
      "40 g Gelatin sheets, silver. bloom in cold water; ring excess water off",
      "225 g Dark chocolate, coarsely chopped",
      "Preparation",
      "Heat sugar, water, and crème fraiche. Do not boil.",
      "Stir in the chocolate gently. Be careful not to overheat above 100ºF / 38ºC.",
      "Whisk in cocoa powder",
      "Add gelatin and strain.",
      "Cool down in an ice bath.",
      "To use, re-warm over double boiler, use between 95˚-100˚F / 35-38ºC.",
      "Assembly",
      "Have ready: frozen caramel inserts and the frozen hazelnut praline cake.",
      "Make the dark chocolate mousse. Fill the mold 1/3 of the way then place the caramel inserts into the mousse, pushing them in to displace the mousse and prevent air pockets from forming.",
      "Top with more mousse, almost to the top of the mold",
      "Place the hazelnut praline cake just at the surface of the molds and push it down so it is level with the top of the mold.",
      "Even out the top as needed with an offset spatula. Freeze the entremet until completely hardened.",
      "When ready to glaze, warm the shiny chocolate glaze as instructed in the recipe. Unmold the frozen entremet onto a glazing rack.",
      "Glaze the entremet completely, then move onto a cake base.",
      "Garnish as needed. In this case we used wafer paper butterflies that we airbrushed with gold cocoa butter color on both sides."
    ].join("\n"),
    components: ["Hazelnut praline cake (base)", "Hazelnut Praline Shell", "Caramel Insert", "Dark Chocolate Mousse", "Shiny Dark Chocolate Glaze"],
    markers: ["Incorporate the eggs in 4 additions", "Cook to a dark amber caramel color", "Freeze the entremet until completely hardened"]
  },
  {
    name: "Amacuma Entremets — Valrhona",
    source: [
      "Amacuma Entremets",
      "Step 01",
      "ORANGE & TURMERIC CONFIT",
      "470g Orange",
      "470g Diced orange confit",
      "10g Turmeric",
      "235g Adamance 100% Moro & Tarocco blood orange purée",
      "10g Sugar",
      "10g Pectin NH",
      "Cut the orange into quarters, blanch the quarters in water 3 times, then let them drain.",
      "Blend the orange cubes with the fresh orange and turmeric, then gradually stir in the blood orange purée.",
      "Heat to 115°F (45°C), add the sugar and pectin mixture and bring to a boil.",
      "Keep refrigerated.",
      "Step 02",
      "CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX",
      "540g Semi-skimmed milk",
      "10g Powdered gelatin 220 Bloom",
      "50g Water for the gelatin",
      "695g Caramelized 50% almond & hazelnut praliné",
      "110g Cocoa butter",
      "Heat the milk to 140/160°F (60/70°C) and add the bloomed gelatin.",
      "Pour a small amount into the praliné and cocoa butter.",
      "Emulsify them with a spatula, gradually pouring in the rest of the jellied milk.",
      "Blend vigorously as soon as possible until you have a perfect emulsion.",
      "Leave to set in the refrigerator, ideally for 12 hours at 40°F (4°C).",
      "Step 03",
      "MOIST VANILLA SPONGE CAKE",
      "340g Extra-fine almond flour",
      "50g Corn starch",
      "390g Sugar",
      "5g Baking powder",
      "30g Tahitian vanilla beans",
      "340g Whipping cream",
      "350g Eggs",
      "Combine the almond flour, corn starch, sugar, baking powder, and vanilla beans.",
      "Add the cream and eggs, mix them in and set aside.",
      "Step 04",
      "IVOIRE & VANILLA LIGHT MOUSSE",
      "745g Whole milk",
      "10g Organic Madagascan vanilla beans",
      "10g Powdered gelatin 220 Bloom",
      "50g Water for the gelatin",
      "955g IVOIRE 35%",
      "1030g Whipping cream",
      "Heat the milk along with the split and scraped vanilla beans.",
      "Leave to infuse for 15 minutes.",
      "Strain and correct the milk’s weight.",
      "Heat the milk and add the bloomed gelatin.",
      "Gradually pour the hot milk into the partially melted chocolate, carefully emulsifying the two.",
      "Blend as soon as possible until you have a perfect emulsion.",
      "When the mixture reaches 85°F (30°C), pour it into the whipped cream.",
      "Tip: During the assembly phase, make a turmeric mousse only (15/20g) for ease of use and a more intense turmeric flavor.",
      "Step 05",
      "ABSOLU SPRAY GLAZE",
      "475g Absolu Cristal",
      "25g Water",
      "Bring the Absolu Cristal neutral glaze to a boil with the water.",
      "Use it immediately in a spray gun at approx. 175°F (80°C).",
      "Assembly and finishing",
      "Step-by-step guide:",
      "Make the confit and the praliné crémeux and set them aside.",
      "To make the sponge, pour 110g into 14cm rings and sprinkle with 20g of roasted chopped hazelnuts.",
      "Bake at 300°F (150°C) for approx. 15 minutes. Using a piping bag without a nozzle, pipe 110g of crémeux onto the sponge once it has cooled, then freeze the assembly.",
      "Place 90g of confit on the crémeux and freeze again.",
      "Make the light mousse, divide it into two portions, and add the turmeric (10g) to one half.",
      "Stir the two mousses together to give them a marbled look, place 220g of mousse in the ring, and put the insert in place, then freeze.",
      "Turn out the dessert and spray it with a coating of Absolu neutral glaze.",
      "Decoration:",
      "Sprinkle some turmeric onto a guitar sheet and make a random shape of tempered white couverture on top of it.",
      "Place a second guitar sheet on top, press down with a flattener and place it in a U-shaped mold so it curves.",
      "Place 3 decorations and a few halved hazelnuts on the dessert."
    ].join("\n"),
    components: ["ORANGE & TURMERIC CONFIT", "CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX", "MOIST VANILLA SPONGE CAKE", "IVOIRE & VANILLA LIGHT MOUSSE", "ABSOLU SPRAY GLAZE"],
    markers: ["Cut the orange into quarters", "Combine the almond flour", "Use it immediately in a spray gun"]
  },
  {
    name: "Vanilla & Praline Entremet — Treats Homemade",
    source: [
      "Vanilla & Praline Entremet",
      "Vanilla Insert (2 days before)",
      "3 egg yolks",
      "30g of sugar",
      "50ml of milk",
      "150g of double cream",
      "1 tsp of vanilla extract",
      "2g of gelatin",
      "Rehydrate the gelatin. If you are using gelatin powder, rehydrate in 10ml of cold water for 10 minutes.",
      "Bring the milk with double cream to a boil.",
      "Mix the egg yolks and sugar, then add the boiling milk and cream gradually and whisk.",
      "Add the vanilla extract.",
      "Put the mixture on medium heat, and stir continuously.",
      "The mixture, which is crème anglaise, should reach 82°C.",
      "Remove from heat then add the rehydrated gelatin and mix well.",
      "Pour the vanilla cream in a round mould of 16cm diameter.",
      "Keep in the freezer for at least 2 hours.",
      "Hazelnut-Almond Dacquoise (1 day before)",
      "3 egg whites",
      "25g of sugar",
      "50g of icing sugar",
      "75g of hazelnut and almond powder (mixed)",
      "15g (1 tbsp) of flour",
      "180°C",
      "10min",
      "Beat the egg whites then add sugar until soft peaks form.",
      "In a separate bowl, sift the icing sugar with flour and hazelnut and almond powder.",
      "Add the dry ingredients to the beaten egg whites and mix gently until well combined.",
      "Put the mixture in a pastry bag.",
      "Pipe the mixture in a previously drawn circle on a parchment paper.",
      "The mixture should make 1 round dacquoise cake of 17cm.",
      "Bake the daquoise for 10 minutes in a preheated oven at 180°C.",
      "Once ready, let the daquoise cool down before removing the parchment paper. This way, it will not break.",
      "Crunch (1 day before)",
      "30g of milk chocolate",
      "75g of praline paste",
      "50g of feuilletines",
      "Melt the chocolate with the praline paste together on a water bath.",
      "Add the crushed feuilletine and mix until well combined.",
      "Spread the crunch immediately over the dacquoise.",
      "Put the dacquoise and crunch in the freezer for 30 minutes at least.",
      "Milk Chocolate & Praline Mousse (1 day before)",
      "200g of milk chocolate",
      "125ml of milk",
      "250g of double cream",
      "4g of gelatin",
      "25g of praline paste",
      "Rehydrate the gelatin. If you are using gelatin powder, rehydrate in 20ml of cold water for 10 minutes.",
      "Heat up the milk then add the hydrated gelatin.",
      "Melt the chocolate with the praline paste in a separate bowl.",
      "Gently pour the warm milk over the chocolate and mix.",
      "Let the mixture cool down to 35°C.",
      "Whip your cream until lightly firm.",
      "Add the whipped cream to the milk and chocolate mixture until well combined.",
      "Proceed to the assembling.",
      "Assembling and freezing (1 day before)",
      "the chocolate mousse",
      "the daquoise + the crunch",
      "the vanilla insert",
      "I used a 18cm round cake ring. I placed cling film in the bottom to avoid any possible leakage of my chocolate mousse.",
      "I also covered the internal edges with a rhodoid sheet for an easier and cleaner unmoulding.",
      "I proceeded to an upside down assembling of the entremet, so that I have a perfect surface on top.",
      "Cover the bottom of the cake ring with half of the praline and chocolate mousse.",
      "Put the frozen vanilla insert.",
      "Put the remaining chocolate mousse.",
      "Place the frozen dacquoise and crunch as a final layer.",
      "Let freeze for at least 6 hours in the freezer. I personally froze it overnight.",
      "Mirror glaze (1 day before)",
      "40ml of water",
      "75g of glucose",
      "75g of sugar",
      "50g of sweetened condensed milk",
      "75g of milk chocolate, finely chopped",
      "5g of gelatin",
      "Rehydrate the gelatin. If you are using gelatin powder, rehydrate in 25ml of cold water for 10 minutes.",
      "Put the water, glucose and sugar in a sauce pan and bring to 103°C.",
      "Pour it gently on the sweetened condensed milk.",
      "Add the rehydrated gelatin.",
      "Place the finely chopped chocolate in a tight and high container.",
      "Pour the previous mixture on the chocolate and leave it for 1 minute without stirring.",
      "Stir gently until well combined.",
      "Blend the mixture with a hand blender for 3 to 4 minutes. Try not to add air bubbles in the mixture.",
      "Pass the mixture through a fine sieve.",
      "Cover with a cling film. The film should be in contact with the mixture.",
      "Keep in the refrigerator overnight.",
      "The next day, heat up the mixture to 38°C, in a water bath or in the microwave.",
      "Unmold carefully the frozen entremet and pour the mirror glaze when its temperature reaches 28°C.",
      "Try to remove the excess of mirror glaze with a spatula.",
      "Place your entremet on a plate and decorate. Be creative and stay simple.",
      "Let the entremet defrost for 4 to 6 hours in the fridge before serving."
    ].join("\n"),
    components: ["Vanilla Insert", "Hazelnut-Almond Dacquoise", "Crunch", "Milk Chocolate & Praline Mousse", "Mirror glaze"],
    markers: ["The mixture, which is crème anglaise", "Beat the egg whites", "Let the entremet defrost for 4 to 6 hours"]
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
