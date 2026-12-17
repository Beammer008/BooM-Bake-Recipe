import assert from "node:assert/strict";
import { chromium } from "playwright";

// Verified primary recipe sources used as the four end-to-end fixtures:
// Paris-Brest: https://www.sosa.cat/wp-content/uploads/2026/05/RecipeBook-Julien-Alvarez-Sosa-Ingredients.pdf#page=22
// Bouche: https://www.cacao-barry.com/en-GB/chocolate-recipe/2679/bouche-entremet
// Source discrepancy retained verbatim: ingredient list states 15 g yeast; preparation text says baking powder.
// Amacuma: https://www.valrhona.asia/my-EN/our-recipes/all-our-recipes/amacuma-entremets
// Vanilla & Praline: https://www.treatshomemade.com/en/recipes/entremet-vanilla-praline/
const fixtures = [
{
name:"Paris-Brest Entremets — Julien Alvarez / Sosa",count:46,
components:["Crunchy Base","HAZELNUT SABLÉ","CHOUX PASTRY SPONGE","HAZELNUT CRÉMEUX","Homemade 70/30 Hazelnut Praline","LIGHT HAZELNUT PRALINE MOUSSE","Gelatine Mass","CARAMELIA AZELIA GLAZE","DECORATION"],
markers:["Melt the cocoa fat.","Bake for 20 minutes at 160 °C.","Bake for 9 to 11 minutes at 170 °C.","Bring to the boil.","Mix both products unheated."],
source:[
"Paris-Brest Entremets",
"COMPONENT 1: Crunchy Base","Ingredients",
"Hazelnut sablé 400 g","Homemade 70/30 hazelnut praline 75 g","Roasted hazelnut paste 75 g","Valrhona hazelnut praline 60% caramelized 2258 200 g","Sea salt 2.5 g","Sosa deodorized coconut fat 43295 25 g",
"HAZELNUT SABLÉ","Ingredients",
"Brown sugar 190 g","T55 flour 170 g","Almond flour Sosa 41409 95 g","Raw ground almonds 95 g","Sea salt 3.5 g","Water 30 g","Sosa deodorized coconut fat 43295 155 g","Sosa Procrunx 40413 18 g",
"CHOUX PASTRY SPONGE","Ingredients",
"Unsalted butter 45 g","Long-life whole milk 35 g","T55 flour 45 g","T45 flour 30 g","Liquid whole egg 90 g","Liquid egg yolk 75 g","Sosa Albuwhip Free Range 55028 13 g","600-micron granulated sugar 55 g","Water 130 g","Sosa Flaxfiber 42151 1 g",
"HAZELNUT CRÉMEUX","Ingredients",
"Sosa dark Muscovado sugar 53543 20 g","Sosa Inulin Cold 50063 4 g","Sosa acid-free pectin 41543 1 g","Almond-based plant drink 115 g","Roasted hazelnut paste 115 g","Sosa Flaxfiber 42151 0.75 g",
"COMPONENT 4: Homemade 70/30 Hazelnut Praline","Ingredients",
"Peeled Roman hazelnuts 13/15 500 g","600-micron granulated sugar 215 g",
"LIGHT HAZELNUT PRALINE MOUSSE","Ingredients",
"Water 135 g","Gelatine mass 30 g","Homemade 70/30 hazelnut praline 160 g","Sosa Flaxfiber 42151 1.75 g","35% fat long-life cream 100 g","Fresh liquid egg white 50 g","Sosa Oligofructose 41551 25 g",
"COMPONENT 7: Gelatine Mass","Ingredients",
"Sosa bovine gelatine 220 bloom 48655 8.3 g","Water 50 g",
"CARAMELIA AZELIA GLAZE","Ingredients",
"Valrhona Azelia 35% couverture 11603 430 g","Valrhona Caramelia 36% couverture 7098 430 g","Valrhona cocoa butter 160 43 g","Grape seed oil 87 g",
"DECORATION","Ingredients","Raw hazelnut 50 g",
"Method","Melt the cocoa fat. Add the hazelnut paste and the praline to obtain a uniform emulsion, then gently mix with the shortbread.","Bake for 20 minutes at 160 °C.","Bake for 9 to 11 minutes at 170 °C.","Bring to the boil.","Mix both products unheated."
].join("\n")
},
{
name:"Bouche - entremet — Francisco Migoya / Cacao Barry",count:29,
components:["Hazelnut praline cake (base)","Hazelnut Praline Shell","Caramel Insert","Dark Chocolate Mousse","Shiny Dark Chocolate Glaze"],
markers:["Add the flour and baking powder and mix to obtain a homogenous mix.","Bake at 180ºC/ 355ºF.","Add the gelatin and stir to melt completely.","Pasteurize Eggs and Sugar over a double boiler.","Whisk in cocoa powder"],
source:[
"Bouche - entremet",
"Hazelnut praline cake (base)","Used products",
"1000 g","Prn-ha50cby","490 g","Eggs yolks","10 g","Salt","195 g","Hazelnut oil","15 g","Yeast","300 g","Bread flour",
"Hazelnut Praline Shell","Used products",
"500 g","Prn-ha50cby","150 g","Tsk-gua01","300 g","Candied hazelnuts, coarsely chopped","150 g","Cocoa butter melted",
"Caramel Insert","Used products",
"10 g","Powdered gelatine (180 bloom)","60 g","Water","25 g","Maiz starch","145 g","Milk","290 g","35% cream","95 g","Glucose syrup","90 g","Sugar 1","2 pod(s)","Vanilla beans - 2 ea., split, seeds scraped","285 g","Sugar 2",
"Dark Chocolate Mousse","Used products",
"340 g","Eggs yolks","750 g","35% cream","450 g","Tsk-gua01","140 g","Sugar",
"Shiny Dark Chocolate Glaze","Used products",
"1020 g","Sugar","540 g","Water","310 g","Dcp-22exbru","310 g","Crème fraiche 38%","40 g","Gelatin sheets, silver. bloom in cold water; ring excess water off","225 g","Dark chocolate, coarsely chopped",
"Method","Add the flour and baking powder and mix to obtain a homogenous mix.","Bake at 180ºC/ 355ºF.","Add the gelatin and stir to melt completely.","Pasteurize Eggs and Sugar over a double boiler.","Whisk in cocoa powder"
].join("\n")
},
{
name:"Amacuma Entremets — Valrhona",count:29,
components:["ORANGE & TURMERIC CONFIT","CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX","MOIST VANILLA SPONGE CAKE","IVOIRE & VANILLA LIGHT MOUSSE","ABSOLU SPRAY GLAZE","Assembly and finishing"],
markers:["Heat to 115°F (45°C), add the sugar and pectin mixture and bring to a boil.","Leave to set in the refrigerator, ideally for 12 hours at 40°F (4°C).","When the mixture reaches 85°F (30°C), pour it into the whipped cream.","Use it immediately in a spray gun at approx. 175°F (80°C)."],
source:[
"Amacuma Entremets",
"ORANGE & TURMERIC CONFIT","470g Orange","470g Diced orange confit","10g Turmeric","235g Adamance 100% Moro & Tarocco blood orange purée","10g Sugar","10g Pectin NH",
"CARAMELIZED ALMOND & HAZELNUT PRALINÉ INTENSE CRÉMEUX","540g Semi-skimmed milk","10g Powdered gelatin 220 Bloom","50g Water for the gelatin","695g Caramelized 50% almond & hazelnut praliné","110g Cocoa butter",
"MOIST VANILLA SPONGE CAKE","340g Extra-fine almond flour","50g Corn starch","390g Sugar","5g Baking powder","30g Tahitian vanilla beans","340g Whipping cream","350g Eggs",
"IVOIRE & VANILLA LIGHT MOUSSE","745g Whole milk","10g Organic Madagascan vanilla beans","10g Powdered gelatin 220 Bloom","50g Water for the gelatin","955g IVOIRE 35%","1030g Whipping cream",
"ABSOLU SPRAY GLAZE","475g Absolu Cristal","25g Water",
"Assembly and finishing","20g Roasted chopped hazelnuts","10g Turmeric","Tempered white couverture",
"Method","Heat to 115°F (45°C), add the sugar and pectin mixture and bring to a boil.","Leave to set in the refrigerator, ideally for 12 hours at 40°F (4°C).","When the mixture reaches 85°F (30°C), pour it into the whipped cream.","Use it immediately in a spray gun at approx. 175°F (80°C)."
].join("\n")
},
{
name:"Vanilla & Praline Entremet — Treats Homemade",count:25,
components:["Vanilla Insert","Hazelnut-Almond Dacquoise","Crunch","Milk Chocolate & Praline Mousse","Mirror glaze"],
markers:["The mixture, which is crème anglaise, should reach 82°C.","Bake the daquoise for 10 minutes in a preheated oven at 180°C.","Let the mixture cool down to 35°C.","Put the water, glucose and sugar in a sauce pan and bring to 103°C."],
source:[
"Vanilla & Praline Entremet",
"Vanilla Insert (2 days before)","[Input]3 egg yolks","[Input]30g of sugar","[Input]50ml of milk","[Input]150g of double cream","[Input]1 tsp of vanilla extract","[Input]2g of gelatin",
"Rehydrate the gelatin. If you are using gelatin powder, rehydrate in 10ml of cold water for 10 minutes.","Bring the milk with double cream to a boil.","Mix the egg yolks and sugar, then add the boiling milk and cream gradually and whisk.","Add the vanilla extract.","Put the mixture on medium heat, and stir continuously.","The mixture, which is crème anglaise, should reach 82°C.","Remove from heat then add the rehydrated gelatin and mix well.",
"Hazelnut-Almond Dacquoise (1 day before)","[Input]3 egg whites","[Input]25g of sugar","[Input]50g of icing sugar","[Input]75g of hazelnut and almond powder (mixed)","[Input]15g (1 tbsp) of flour",
"Beat the egg whites then add sugar until soft peaks form.","In a separate bowl, sift the icing sugar with flour and hazelnut and almond powder.","Bake the daquoise for 10 minutes in a preheated oven at 180°C.",
"Crunch (1 day before)","[Input]30g of milk chocolate","[Input]75g of praline paste","[Input]50g of feuilletines",
"Milk Chocolate & Praline Mousse (1 day before)","[Input]200g of milk chocolate","[Input]125ml of milk","[Input]250g of double cream","[Input]4g of gelatin","[Input]25g of praline paste",
"Let the mixture cool down to 35°C.",
"Assembling and freezing (1 day before)","[Input]the chocolate mousse","[Input]the daquoise + the crunch","[Input]the vanilla insert",
"I used a 18cm round cake ring. I placed cling film in the bottom to avoid any possible leakage of my chocolate mousse. I also covered the internal edges with a rhodoid sheet for an easier and cleaner unmoulding.",
"I proceeded to an upside down assembling of the entremet, so that I have a perfect surface on top.",
"Cover the bottom of the cake ring with half of the praline and chocolate mousse.","Put the frozen vanilla insert.","Put the remaining chocolate mousse.","Place the frozen dacquoise and crunch as a final layer.","Let freeze for at least 6 hours in the freezer. I personally froze it overnight.",
"Mirror glaze (1 day before)","[Input]40ml of water","[Input]75g of glucose","[Input]75g of sugar","[Input]50g of sweetened condensed milk","[Input]75g of milk chocolate, finely chopped","[Input]5g of gelatin",
"Put the water, glucose and sugar in a sauce pan and bring to 103°C."
].join("\n")
}
];;

const browser=await chromium.launch({headless:true});
try {
 for(const fixture of fixtures){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",d=>d.accept());
  try{
   const response=await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
   assert.equal(response.status(),200,fixture.name+": app shell");
   await page.locator("#rbStartupGate").waitFor({state:"hidden",timeout:15000});
   const parsed=await page.evaluate(source=>{
    const p=window.parseSmartRecipeContent(source);
    return {name:p.recipeName,ingredients:p.ingredients.map(x=>({name:x.name,used:x.used})),components:(p.components||[]).map(x=>x.title),method:p.instructions||""};
   },fixture.source);
   assert.equal(parsed.ingredients.length,fixture.count,fixture.name+": full source ingredient count. Actual rows: "+JSON.stringify(parsed.ingredients.map(x=>({name:x.name,used:x.used,unit:x.usageUnit,group:x.groupName,source:x.sourceOriginalText||x.sourceText||"",note:x.preparationNote||""}))));
   if(fixture.measured!=null)assert.equal(parsed.ingredients.filter(x=>Number(x.used)>0).length,fixture.measured,fixture.name+": quantified rows");
   for(const c of fixture.components)assert.ok(parsed.components.includes(c),fixture.name+": parsed component "+c);
   for(const m of fixture.markers)assert.ok(parsed.method.includes(m),fixture.name+": parser method "+m);
   assert.ok(!parsed.ingredients.some(x=>/^(?:mix|whip|fold|boil|preheat|insert|assemble|ตี|ผสม|ตะล่อม|อุ่น|ละลาย)\b/i.test(x.name)),fixture.name+": method leaked into ingredients");

   await page.evaluate(()=>newRecipe());
   await page.locator("#editor").waitFor({state:"visible"});
   await page.locator(".smart-import-launch button").click();
   await page.locator("#smartImportModal").waitFor({state:"visible"});
   await page.locator("#smartImportText").fill(fixture.source);
   await page.locator("#smartImportEntry button.primary").click();
   await page.locator("#smartImportReview").waitFor({state:"visible"});
   const review=await page.locator("#smartImportReviewList .smart-review-item").evaluateAll(nodes=>nodes.map(n=>({
    name:n.querySelector("b")?.textContent?.trim()||"",
    source:n.querySelector(".smart-review-source")?.textContent||"",
    choice:n.querySelector("[data-smart-index]")?.value||""
   })));
   assert.equal(review.length,parsed.ingredients.length,fixture.name+": full review count");
   assert.deepEqual(review.map(x=>x.name),parsed.ingredients.map(x=>x.name),fixture.name+": review names/order");
   assert.ok(review.every(x=>x.source),fixture.name+": source trace for every review row");
   assert.ok(review.every(x=>x.choice==="matched"||x.choice==="recipe"),fixture.name+": no skipped rows");
   const matched=review.filter(x=>x.choice==="matched").length;
   assert.ok(matched>0,fixture.name+": known ingredients must match Library");
   const libraryBefore=await page.evaluate(()=>db.ingredients.length);
   await page.locator("#smartImportReview button.primary").click();
   await page.waitForFunction(n=>[...document.querySelectorAll("#ingredientRows .ingredient-data-row")].filter(r=>r.querySelector(".name-input")?.value.trim()).length===n,parsed.ingredients.length);
   const applied=await page.evaluate(()=>({
    draft:getRecipeDraftData(),
    rows:[...document.querySelectorAll("#ingredientRows .ingredient-data-row")].filter(r=>r.querySelector(".name-input")?.value.trim()).map(r=>({
     name:r.querySelector(".name-input").value.trim(),group:ingredientGroupForRow(r),source:r.dataset.sourceText||"",libraryId:r.dataset.libraryId||""
    })),
    library:db.ingredients.map(lib=>({id:String(lib.id),names:[lib.name,lib.nameTh,lib.nameEn].filter(Boolean)})),
    libraryCount:db.ingredients.length
   }));
   assert.equal(applied.draft.name,parsed.name,fixture.name+": Apply recipe title");
   assert.equal(applied.rows.length,parsed.ingredients.length,fixture.name+": full Apply row count");
   const libraryById=new Map(applied.library.map(item=>[item.id,item.names]));
   assert.ok(applied.rows.every((row,index)=>row.libraryId?libraryById.get(row.libraryId)?.includes(row.name):row.name===parsed.ingredients[index].name),fixture.name+": Apply must preserve source names for recipe-only rows and display the exact selected Library record for matched IDs");
   assert.ok(applied.draft.instructions.length>0,fixture.name+": Apply Method");
   for(const marker of fixture.markers)assert.ok(applied.draft.instructions.includes(marker),fixture.name+": Apply Method marker "+marker);
   const positions=fixture.markers.map(m=>applied.draft.instructions.indexOf(m));
   assert.ok(positions.every((p,i)=>i===0||positions[i-1]<p),fixture.name+": Method source order after Apply");
   for(const c of fixture.ingredientComponents||fixture.components)assert.ok(applied.rows.some(x=>x.group===c),fixture.name+": Apply ingredient group "+c);
   assert.ok(applied.rows.every(x=>x.source),fixture.name+": applied source provenance");
   assert.ok(applied.rows.every(x=>!x.libraryId||libraryById.has(x.libraryId)),fixture.name+": every stored Ingredient ID must resolve to a Library record");
   assert.deepEqual(applied.rows.map(x=>!!x.libraryId),review.map(x=>x.choice==="matched"),fixture.name+": matched review choices must persist their exact Ingredient IDs and recipe-only choices must not receive IDs");
   assert.equal(applied.libraryCount,libraryBefore,fixture.name+": recipe-only rows must not mutate Library");
   assert.deepEqual(errors,[],fixture.name+": no browser exceptions");
   console.log("PASS FULL RECIPE UI IMPORT + REVIEW + APPLY: "+fixture.name+" ("+applied.rows.length+" rows, "+fixture.components.length+" components, "+matched+" Library matches).");
  } finally {await context.close();}
 }
} finally {await browser.close();}
