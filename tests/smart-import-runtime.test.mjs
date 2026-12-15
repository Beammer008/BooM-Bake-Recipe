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
  assert.deepEqual(layerResult.ingredients.filter(x=>x.used===""||x.used==null).map(x=>x.name).sort(),["Egg","Granulated Sugar"],
    "Only the two genuine ingredient entities recovered from Method may be added without quantities.");
  assert.ok(!layerResult.ingredients.some(x=>/Whisk the eggs|Fold the toasted nuts|Cook the berry puree|Heat the juice|Blend the glaze/.test(x.name)),
    "Procedural sentences must never be imported as ingredient names.");
  for(const title of ["Vanilla Sponge","Almond Crunch","Berry Insert","Citrus Jelly","Chocolate Cremeux","Vanilla Mousse","Neutral Glaze","Decoration & Assembly"]){
    const lines=layerResult.method.split(/\r?\n/).map(x=>x.trim());
    const count=lines.filter(line=>line===title||line.replace(/^Layer\s+\d+\s*[:：.-]\s*/i,"")===title).length;
    assert.equal(count,1,"Method must show the source component heading exactly once: "+title);
  }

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
