import assert from "node:assert/strict";
import { chromium } from "playwright";

const fixtures = [
{
name:"Entremets vanille",count:25,components:["Crémeux vanille","Biscuit caramel","Caramel beurre salé","Dacquoise noisettes","Croustillant speculoos"],markers:["Faire le crémeux.","Réserver au froid."],
source:[
"Entremets vanille","Crémeux vanille","Ingrédients","1g de gélatine (6g d'eau)","220g de crème liquide (80g à chauffer + 140g froide)","50g de chocolat blanc","1/2 gousse de vanille","Biscuit caramel","20g de sucre pour faire un caramel liquide (+10g d'eau chaude à la fin)","2 oeufs","75g de sucre en poudre","55g de farine","1 pincée de levure chimique","Caramel beurre salé","40g de crème liquide","1/2 gousse de vanille","10g de glucose","80g de sucre en poudre","60g de beurre","2g de fleur de sel","Dacquoise noisettes","70g de poudre de noisettes torréfiées","70g de sucre glace","10g de farine","110g de blancs d'oeufs","40g de sucre en poudre","Croustillant speculoos","50g de speculoos émiettés","10g de pâte de noisettes","10g de beurre de cacao fondu","45g de praliné noisettes","15g de feuilletine ou crêpes dentelle","Préparation","Faire le crémeux. Réserver au froid."
].join("\n")
},
{
name:"GLAZ — So'Choc, almond and lime entremet",count:41,components:["Almond Crumble","Almond Joconde Biscuit","Lime Cream","Lemon Simple Syrup","Almond and Almond Milk Mousse","So'Choc Chocolate Mousse","Mirror Glaze"],markers:["Mix the crumble base until cohesive.","Heat the citrus mixture to 103°C.","Cook the custard base to 83°C and strain.","Insert the frozen almond-lime centre into the chocolate mousse.","Freeze before glazing."],
source:[
"GLAZ — So'Choc, almond and lime entremet","Yield: six 16 cm entremets","COMPONENT 1: Almond Crumble","Ingredients","Butter 270 g","Sugar 300 g","White almond powder 300 g","Flour 360 g","Salt 12 g","Lemon zest 1 each","Preparation","Mix the crumble base until cohesive.","Roll the dough thinly and bake the discs.","COMPONENT 2: Almond Joconde Biscuit","Ingredients","White almond powder 380 g","Sugar 380 g","Whole eggs 500 g","Flour 100 g","Melted butter 80 g","Egg whites 330 g","Sugar 50 g","Preparation","Whip the almond mixture with eggs.","Fold in flour and cooled butter, then meringue.","COMPONENT 3: Lime Cream","Ingredients","Glucose 100 g","Lime juice 50 g","Lemon juice 50 g","Lime zest 2 each","Butter 135 g","Sugar 100 g","Whole eggs 170 g","Preparation","Heat the citrus mixture to 103°C.","Add the egg mixture and cook; strain and blend smooth.","COMPONENT 4: Lemon Simple Syrup","Ingredients","Water 100 g","Sugar 90 g","Lemon juice 50 g","Preparation","Boil water and sugar, then add lemon juice and cool.","COMPONENT 5: Almond and Almond Milk Mousse","Ingredients","Almond praline paste 120 g","Almond milk 120 g","Whole milk 120 g","Gelatin sheets 6 g","Whipping cream 360 g","Preparation","Warm the milks with praline.","Add hydrated gelatin, then fold in whipped cream.","COMPONENT 6: So'Choc Chocolate Mousse","Ingredients","Dark chocolate 320 g","Whole milk 80 g","Fresh cream 85 g","Egg yolks 180 g","Whole eggs 80 g","Invert sugar 170 g","Whipping cream 600 g","Preparation","Cook the custard base to 83°C and strain.","Emulsify with melted chocolate and fold through cream.","COMPONENT 7: Mirror Glaze","Ingredients","Dark chocolate 200 g","Milk chocolate 700 g","Neutral mirror glaze 1000 g","Whole milk 300 g","Glucose 500 g","Gelatin sheets 30 g","Preparation","Boil milk and glucose, then emulsify with chocolates.","Add gelatin and glaze; blend and sieve.","FINAL ASSEMBLY","Insert the frozen almond-lime centre into the chocolate mousse.","Freeze before glazing."
].join("\n")
},
{
name:"Double Chocolate Kouign Amann",count:16,measured:14,components:["Laminated Dough","72% Chocolate Ganache","Chocolate Kouign Amann Assembly"],ingredientComponents:["Laminated Dough","72% Chocolate Ganache"],markers:["Mix to moderate gluten development","Laminate with three single folds","Bring cream and glucose to a boil","Emulsify the hot liquid with chocolate","Enclose chocolate pieces","garnish with the 72% chocolate ganache"],
source:[
"Double Chocolate Kouign Amann","Total dough weight: 2660 g","Total détrempe weight: 1400 g","Yield: 24 pieces","COMPONENT 1: Laminated Dough","Ingredients","711 g bread flour","377 g water","21 g milk powder","16 g salt","14 g osmotolerant instant yeast","57 g granulated sugar","60 g salted butter","43 g prefermented dough","700 g roll-in salted butter","560 g roll-in sugar","Spreadable butter, as needed","Sugar, as needed","Method","Mix to moderate gluten development while keeping the dough extensible.","Ferment briefly at room temperature, then retard cold.","Laminate with three single folds, adding sugar during later folds.","Rest between turns, sheet to 4 mm, cut, proof and bake.","COMPONENT 2: 72% Chocolate Ganache","Ingredients","300 g heavy cream","50 g glucose syrup","300 g Guittard Coucher du Soleil 72% Dark Chocolate","50 g unsalted butter, softened","Method","Bring cream and glucose to a boil.","Emulsify the hot liquid with chocolate, then add butter.","COMPONENT 3: Chocolate Kouign Amann Assembly","Method","Enclose chocolate pieces in the laminated dough.","Cool completely, then garnish with the 72% chocolate ganache."
].join("\n")
},
{
name:"Royal Recipe: Gâteau Opéra",count:17,measured:16,components:["Joconde Sponge Sheets","Chocolate Ganache","Coffee Buttercream","Coffee Soaking Syrup"],markers:["Preheat the oven to 200°C.","Beat eggs, icing sugar, almonds and flour","Boil the cream and whisk it into the chocolate","Boil sugar and water to 120°C","Mix coffee with water and sugar","alternate ganache with buttercream","Trim with a hot dry knife"],
source:[
"Royal Recipe: Gâteau Opéra","Yield: one rectangular cake","Joconde Sponge Sheets","Ingredients","2 free-range eggs","60 g icing sugar","60 g ground almonds","25 g plain flour","20 g unsalted butter, melted","175 g free-range egg whites","40 g unrefined caster sugar","Chocolate Ganache","Ingredients","350 g dark chocolate 54% cocoa solids","350 ml whipping cream","Coffee Buttercream","Ingredients","3 free-range eggs","325 g unrefined caster sugar","500 g unsalted butter, diced and softened","6.5 tbsp water","Coffee extract to flavour","Coffee Soaking Syrup","Ingredients","150 ml fresh coffee","75 g unrefined caster sugar","75 ml water","Equipment","Electric mixer","Two Swiss roll baking trays","Palette knife","Thermometer","Method","Preheat the oven to 200°C.","Joconde Sponge Sheets","Beat eggs, icing sugar, almonds and flour until pale and aerated.","Whisk egg whites with caster sugar to stiff peaks, fold into the batter and bake.","Chocolate Ganache","Boil the cream and whisk it into the chocolate until smooth.","Coffee Buttercream","Boil sugar and water to 120°C, pour into whisking eggs, cool, then incorporate butter.","Coffee Soaking Syrup","Mix coffee with water and sugar, then allow it to cool.","Assembly","Cut the sponge into even strips, soak with syrup and alternate ganache with buttercream.","Chill until firm, release the frame and finish with a thin ganache layer.","Portion and Present","Trim with a hot dry knife and decorate with gold leaf."
].join("\n")
}
];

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
   assert.equal(parsed.ingredients.length,fixture.count,fixture.name+": full source ingredient count");
   if(fixture.measured!=null)assert.equal(parsed.ingredients.filter(x=>Number(x.used)>0).length,fixture.measured,fixture.name+": quantified rows");
   for(const c of fixture.components){assert.ok(parsed.components.includes(c),fixture.name+": parsed component "+c);assert.ok(parsed.method.includes(c),fixture.name+": method heading "+c);}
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
    choice:n.querySelector("select[data-smart-index]")?.value||""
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
     name:r.querySelector(".name-input").value.trim(),group:ingredientGroupForRow(r),source:r.dataset.sourceText||""
    })),
    libraryCount:db.ingredients.length
   }));
   assert.equal(applied.draft.name,parsed.name,fixture.name+": Apply recipe title");
   assert.equal(applied.rows.length,parsed.ingredients.length,fixture.name+": full Apply row count");
   assert.deepEqual(applied.rows.map(x=>x.name),parsed.ingredients.map(x=>x.name),fixture.name+": Apply names/order");
   assert.ok(applied.draft.instructions.length>0,fixture.name+": Apply Method");
   for(const marker of fixture.markers)assert.ok(applied.draft.instructions.includes(marker),fixture.name+": Apply Method marker "+marker);
   const positions=fixture.markers.map(m=>applied.draft.instructions.indexOf(m));
   assert.ok(positions.every((p,i)=>i===0||positions[i-1]<p),fixture.name+": Method source order after Apply");
   for(const c of fixture.ingredientComponents||fixture.components)assert.ok(applied.rows.some(x=>x.group===c),fixture.name+": Apply ingredient group "+c);
   assert.ok(applied.rows.every(x=>x.source),fixture.name+": applied source provenance");
   assert.equal(applied.libraryCount,libraryBefore,fixture.name+": recipe-only rows must not mutate Library");
   assert.deepEqual(errors,[],fixture.name+": no browser exceptions");
   console.log("PASS FULL RECIPE UI IMPORT + REVIEW + APPLY: "+fixture.name+" ("+applied.rows.length+" rows, "+fixture.components.length+" components, "+matched+" Library matches).");
  } finally {await context.close();}
 }
} finally {await browser.close();}
