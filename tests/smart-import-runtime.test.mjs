import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({headless:true});
const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
page.on("dialog",d=>d.accept());

const layered = [
  "Seven Layer Citrus Entremet","Original recipe: Test Kitchen","Composition",
  "Seven distinct components assembled into one dessert.",
  "Layer 1: Vanilla Sponge","Ingredients","120 g cake flour","Method","Whisk the eggs and sugar until ribbon stage.",
  "Layer 2: Almond Crunch","Ingredients","80 g almond meal","Method","Fold the toasted nuts through the crisp base.",
  "Layer 3: Berry Insert","Ingredients","100 g raspberry puree","Method","Cook the berry puree and set the insert.",
  "Layer 4: Citrus Jelly","Ingredients","150 g orange juice","Method","Heat the juice and set the jelly.",
  "Layer 5: Chocolate Cremeux","Ingredients","100 g dark chocolate","Method","Cook the cremeux and chill.",
  "Layer 6: Vanilla Mousse","Ingredients","200 g heavy cream","Method","Fold the whipped cream into the mousse.",
  "Layer 7: Neutral Glaze","Ingredients","120 g white chocolate","Method","Blend the glaze and pour over the frozen dessert.",
  "[DECORATION & ASSEMBLY]","Ingredients","12 pieces toasted hazelnuts","Method","Finish with toasted hazelnuts.",
  "Optional Ingredients","Ingredients","2 g lemon extract"
].join("\n");

const basic = [
  "Basic Bakery Test","Ingredients",
  "Baking Soda 1/2 tsp","น้ำตาลทรายแดงสำหรับเบเกอรี่ 60 g",
  "ผงกาแฟ 1 tbsp","น้ำอุ่น 30 ml",
  "Method","ชงผงกาแฟกับน้ำอุ่นให้ละลาย","พักส่วนผสมไว้ให้เย็น",
  "นำกาแฟที่เตรียมไว้ไปใช้ประกอบสูตร"
].join("\n");

try {
  const response=await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
  assert.equal(response.status(),200);
  await page.locator("#rbStartupGate").waitFor({state:"hidden",timeout:15000});

  const layerResult=await page.evaluate(source=>{
    const parsed=window.parseSmartRecipeContent(source);
    return {
      name:parsed.recipeName,
      ingredients:(parsed.ingredients||[]).map(x=>({name:x.name,used:x.used,unit:x.usageUnit,group:x.groupName})),
      components:(parsed.components||[]).map(x=>x.title),
      method:parsed.instructions,
      raw:parsed.rawSource===source
    };
  },layered);
  console.log("LIVE_RUNTIME_SEVEN_LAYER",JSON.stringify(layerResult));
  assert.equal(layerResult.name,"Seven Layer Citrus Entremet");
  assert.equal(layerResult.ingredients.length,11,"Live parser must retain nine declared rows and recover two separately named ingredients used in Method.");
  for(const title of ["Vanilla Sponge","Almond Crunch","Berry Insert","Citrus Jelly","Chocolate Cremeux","Vanilla Mousse","Neutral Glaze","Decoration & Assembly","Optional Ingredients"])
    assert.ok(layerResult.components.includes(title),"Live parser lost component "+title);
  for(const step of ["Whisk the eggs and sugar until ribbon stage.","Fold the toasted nuts through the crisp base.","Cook the berry puree and set the insert.","Heat the juice and set the jelly.","Cook the cremeux and chill.","Fold the whipped cream into the mousse.","Blend the glaze and pour over the frozen dessert.","Finish with toasted hazelnuts."])
    assert.ok(layerResult.method.includes(step),"Live parser lost Method step "+step);
  assert.equal(layerResult.raw,true);
  assert.equal(layerResult.ingredients.filter(x=>x.name==="Hazelnut").length,1,
    "A Finish method sentence must not create a duplicate Hazelnut ingredient.");
  assert.ok(!layerResult.method.includes("Optional Ingredients"),
    "An ingredient-only section heading must not leak into Method.");
  assert.deepEqual(layerResult.ingredients.filter(x=>x.used===""||x.used==null).map(x=>x.name).sort(),["Egg","Granulated Sugar"],
    "Only the two genuine ingredient entities recovered from Method may be added without quantities.");
  assert.ok(!layerResult.ingredients.some(x=>/Whisk the eggs|Fold the toasted nuts|Cook the berry puree|Heat the juice|Blend the glaze/.test(x.name)),
    "Procedural sentences must never be imported as ingredient names.");
  for(const title of ["Vanilla Sponge","Almond Crunch","Berry Insert","Citrus Jelly","Chocolate Cremeux","Vanilla Mousse","Neutral Glaze","Decoration & Assembly"]){
    const lines=layerResult.method.split(/\r?\n/).map(x=>x.trim());
    const count=lines.filter(line=>line.replace(/^\[(.*)\]$/,"$1").replace(/^Layer\s+\d+\s*[:：.-]\s*/i,"").trim().toLocaleLowerCase()===title.toLocaleLowerCase()).length;
    assert.equal(count,1,"Method must show the source component heading exactly once: "+title);
  }

  const parisBrestSource = [
    "Paris Brest Entremets",
    "Original recipe: Julien Alvarez",
    "MAIN RECIPE",
    "FOR 12 SERVINGS",
    "ASSEMBLY",
    "Spread the crunchy base to a thickness of 5 mm.",
    "Place the choux pastry sponge on top and freeze.",
    "CRUNCHY BASE",
    "Melt the cocoa fat. Add the hazelnut paste and praline to obtain a uniform emulsion.",
    "400 g hazelnut sablé",
    "75 g homemade hazelnut praline",
    "75 g roasted hazelnut paste",
    "200 g hazelnut praline 60%",
    "2.5 g sea salt",
    "25 g deodorized coconut fat",
    "HAZELNUT SABLÉ",
    "Mix the sugar with the other powdered ingredients.",
    "190 g brown sugar",
    "170 g T55 flour",
    "95 g almond flour",
    "CHOUX PASTRY SPONGE",
    "Prepare the choux pastry dough with butter, milk, flour and egg.",
    "45 g unsalted butter",
    "35 g whole milk",
    "45 g T55 flour",
    "30 g T45 flour",
    "90 g whole egg",
    "75 g egg yolk",
    "HAZELNUT CRÉMEUX",
    "Mix the sugar with inulin and pectin. Heat the almond drink and hazelnut paste.",
    "20 g muscovado sugar",
    "4 g inulin",
    "1 g acid-free pectin",
    "115 g almond drink",
    "115 g hazelnut paste",
    "LIGHT HAZELNUT PRALINE MOUSSE",
    "Heat the water and gelatin mass. Add praline and emulsify.",
    "135 g water",
    "30 g gelatin mass",
    "160 g hazelnut praline",
    "100 g cream",
    "50 g egg white",
    "CARAMELIA AZELIA GLAZE",
    "Melt the couvertures and cocoa butter at 40°C. Emulsify with oil.",
    "430 g Azelia 35% couverture",
    "430 g Caramelia 36% couverture",
    "43 g cocoa butter",
    "87 g grape seed oil",
    "DECORATION",
    "50 g raw hazelnut",
    "STORAGE",
    "2 days at 4°C."
  ].join("\n");
  const parisResult = await page.evaluate(source => {
    const parsed=window.parseSmartRecipeContent(source);
    return {
      sourceCredit:parsed.sourceCredit,
      ingredients:(parsed.ingredients||[]).map(x=>({name:x.name,used:x.used,unit:x.usageUnit,group:x.groupName})),
      instructions:parsed.instructions,
      notes:parsed.notes
    };
  },parisBrestSource);
  console.log("LIVE_RUNTIME_PARIS_BREST",JSON.stringify(parisResult));
  assert.equal(parisResult.sourceCredit,"Julien Alvarez");
  assert.ok(parisResult.ingredients.length>=25,
    "The live parser must retain the professional Paris Brest component ingredient list.");
  assert.ok(!parisResult.ingredients.some(x=>/^(?:Melt|Mix|Prepare|Spread|Place|Heat)\b/i.test(x.name)),
    "Paris Brest method paragraphs must never become ingredient names.");
  assert.equal(parisResult.ingredients.filter(x=>/^HAZELNUT SABLÉ$/i.test(x.name)&&!(Number(x.used)>0)).length,0,
    "Paris Brest component headings must not become unquantified ingredients.");
  for(const step of ["Melt the cocoa fat","Prepare the choux pastry dough","Emulsify with oil"])
    assert.ok(parisResult.instructions.includes(step),"Paris Brest Method text was lost: "+step);
  assert.ok(!/^\\d+(?:[.,]\\d+)?\\s*(?:g|kg|ml|l|tsp|tbsp|cup|oz|lb)\\s+.+$/im.test(parisResult.instructions),
    "Measured Paris Brest ingredient rows must not leak into the Method timeline.");
  assert.match(parisResult.notes,/2 days at 4°C/);

  const basicResult=await page.evaluate(source=>{
    const parsed=window.parseSmartRecipeContent(source);
    const terms=["Baking Soda","น้ำตาลทรายแดงสำหรับเบเกอรี่","ผงกาแฟ","น้ำอุ่น"];
    return {
      ingredients:(parsed.ingredients||[]).map(x=>({name:x.name,used:x.used,unit:x.usageUnit})),
      method:parsed.instructions,
      candidates:Object.fromEntries(terms.map(name=>[name,(window.rebelSmartCandidates?.(name)||[]).map(x=>x.name)]))
    };
  },basic);
  console.log("LIVE_RUNTIME_BASIC",JSON.stringify(basicResult));
  assert.equal(basicResult.ingredients.length,4,"Live parser must retain all four basic ingredient rows.");
  for(const step of ["ชงผงกาแฟกับน้ำอุ่นให้ละลาย","พักส่วนผสมไว้ให้เย็น","นำกาแฟที่เตรียมไว้ไปใช้ประกอบสูตร"])
    assert.ok(basicResult.method.includes(step),"Live parser lost Thai Method step "+step);

  // Exercise the actual Import, Review, and Apply controls in the browser.
  await page.evaluate(()=>{showPage("dashboard");clearRecipeDraft();newRecipe();});
  await page.locator(".smart-import-launch button").click();
  await page.locator("#smartImportText").fill(basic);
  await page.locator("#smartImportEntry button.primary").click();
  await page.locator("#smartImportReview").waitFor({state:"visible"});
  const review=await page.evaluate(()=>({
    items:(pendingSmartIngredients||[]).map(x=>({name:x.name,used:x.used,unit:x.usageUnit})),
    choices:[...document.querySelectorAll("#smartImportReviewList select[data-smart-index]")].map(x=>x.value),
    method:pendingSmartRecipeContent?.instructions||""
  }));
  console.log("LIVE_RUNTIME_REVIEW",JSON.stringify(review));
  assert.equal(review.items.length,4,"Real Import button must send all four ingredients to Review.");
  assert.equal(review.choices.length,4,"Every ingredient must have a Review decision.");
  assert.deepEqual(review.choices,["matched","matched","matched","matched"],
    "Baking Soda, bakery brown sugar, coffee powder and warm water must all auto-match in the actual Review UI.");
  assert.ok(review.method.includes("ชงผงกาแฟกับน้ำอุ่นให้ละลาย"));
  await page.locator("#smartImportReview button.primary").click();
  const applied=await page.evaluate(()=>({
    rows:[...document.querySelectorAll("#ingredientRows .ingredient-data-row")].map(row=>({
      name:row.querySelector(".name-input")?.value||"",
      quantity:row.querySelector(".used-qty")?.value||"",
      unit:row.querySelector(".used-unit")?.value||""
    })).filter(x=>x.name),
    method:document.querySelector("#rInstructions")?.value||""
  }));
  console.log("LIVE_RUNTIME_APPLIED",JSON.stringify(applied));
  assert.equal(applied.rows.length,4,"Apply must create all four recipe ingredient rows.");
  assert.deepEqual(applied.rows.map(x=>[x.quantity,x.unit]),[["0.5","tsp"],["60","g"],["1","tbsp"],["30","ml"]],
    "Apply must preserve every original quantity and unit in source order.");
  assert.ok(applied.method.includes("ชงผงกาแฟกับน้ำอุ่นให้ละลาย"));
  assert.deepEqual(errors,[]);
  console.log("PASS: actual browser Smart Import runtime and Import/Review/Apply flow.");
} finally {
  await browser.close();
}
