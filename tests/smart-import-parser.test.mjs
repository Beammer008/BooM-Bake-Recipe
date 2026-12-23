import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile("app.js", "utf8");
const smartFixes = await readFile("smart-import-fixes.js", "utf8");
const smartIntelligence = await readFile("smart-import-intelligence.js", "utf8");
const smartPipeline = await readFile("smart-import-pipeline.js", "utf8");
const window = {};
const a12=app.indexOf("/* REBEL BAKER 10.4.12 · multi-component recipe parser");
const cut12=app.indexOf("const oldImport=importSmartIngredients;",a12);
assert.ok(a12>=0&&cut12>a12,"The live multi-component parser module must exist");
let parse=new Function("window",app.slice(a12,cut12)+"})();return window.parseSmartRecipeContent;")(window);
window.parseSmartRecipeContent=parse;
const a17=app.indexOf("/* REBEL BAKER 10.4.17 · numbered layered sections");
const e17=app.indexOf("\n})();",a17)+6;
assert.ok(a17>=0&&e17>a17,"The live numbered-section parser wrapper must exist");
const rebelNormalize=value=>String(value||"").toLowerCase().replace(/[.,()]/g," ").replace(/\s+/g," ").trim();
parse=new Function("window","parseSmartRecipeContent","rebelNormalize","REBEL_INGREDIENT_DICTIONARY",
  app.slice(a17,e17)+";return window.parseSmartRecipeContent;"
)(window,parse,rebelNormalize,[]);
window.parseSmartRecipeContent=parse;
const a68=app.lastIndexOf("/* REBEL BAKER 10.4.68 · lossless multilingual components");
const e68=app.indexOf("\n})();",a68)+6;
assert.ok(a68>=0&&e68>a68,"The live lossless multilingual parser wrapper must exist");
parse=new Function("window","parseSmartRecipeContent",
  app.slice(a68,e68)+";return window.parseSmartRecipeContent;"
)(window,parse);
window.parseSmartRecipeContent=parse;
const a72=app.lastIndexOf("/* REBEL BAKER 10.4.74 · deterministic paired-quantity parsing");
const e72=app.indexOf("\n})();",a72)+6;
assert.ok(a72>=0&&e72>a72,"The active connector/quantity parser wrapper must exist");
parse=new Function("window","parseSmartRecipeContent",
  app.slice(a72,e72)+";return window.parseSmartRecipeContent;"
)(window,parse);
window.parseSmartRecipeContent=parse;
const a75=app.lastIndexOf("/* REBEL BAKER 10.4.75 · preserve chocolate strength");
const e75=app.indexOf("\n})();",a75)+6;
assert.ok(a75>=0&&e75>a75,"The active chocolate-strength preservation wrapper must exist");
parse=new Function("window","parseSmartRecipeContent",app.slice(a75,e75)+";return window.parseSmartRecipeContent;")(window,parse);
window.parseSmartRecipeContent=parse;
const a76=app.lastIndexOf("/* REBEL BAKER 10.4.76 · detect arbitrary layered component headings");
const e76=app.indexOf("\n})();",a76)+6;
assert.ok(a76>=0&&e76>a76,"The active context-based component heading parser must exist");
parse=new Function("window","parseSmartRecipeContent",app.slice(a76,e76)+";return window.parseSmartRecipeContent;")(window,parse);
window.parseSmartRecipeContent=parse;
const a78=app.lastIndexOf("/* REBEL BAKER 10.4.78 · exact layered source normalization");
const e78=app.indexOf("\n})();",a78)+6;
assert.ok(a78>=0&&e78>a78,"The live exact-source ingredient and decoration parser wrapper must exist");
parse=new Function("window","parseSmartRecipeContent",app.slice(a78,e78)+";return window.parseSmartRecipeContent;")(window,parse);
window.parseSmartRecipeContent=parse;
assert.ok(app.includes("window.parseSmartRecipeContent=function(raw)"),"The live parser must be published for the actual Import button.");
const liveImportStart=app.indexOf("function importSmartIngredients()");
const liveImportEnd=app.indexOf("\nfunction renderSmartImportReview",liveImportStart);
assert.ok(liveImportStart>=0&&liveImportEnd>liveImportStart&&/window\.parseSmartRecipeContent/.test(app.slice(liveImportStart,liveImportEnd)),"The Import button must call the active parser, not the legacy parser.");
// URL-only input must never be interpreted as ingredient data.
const urlOnly=parse("https://example.com/recipes/chocolate-cake");
assert.equal(urlOnly.ingredients.length,0,"A URL alone must not create ingredient rows.");
assert.equal(urlOnly.website,"https://example.com/recipes/chocolate-cake","A source URL should remain metadata.");
const cleanSourceText=["Website: https://example.com/recipe","Chocolate Chip Banana Bread","Ingredients","200 g flour","Method","Mix and bake.","Website: https://example.com/footer"].map(line=>line.replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi," ").replace(/^\s*(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?\s*/i," ").replace(/\s*(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?\s*$/i," ").trim()).filter(Boolean).join("\n");
const sourceLabel=parse(cleanSourceText);
assert.equal(sourceLabel.recipeName,"Chocolate Chip Banana Bread","A leading Website URL must never become the recipe title.");
assert.doesNotMatch(sourceLabel.instructions,/Website|https?:\/\//i,"Website labels and URLs must not leak into Method.");
const leadingUrl=parse(["Banana Bread","Ingredients","200 g flour","Method","Mix and bake."].join("\n"));
assert.equal(leadingUrl.recipeName,"Banana Bread","A leading URL must be skipped when selecting the recipe title.");
assert.match(app,/replace\(\/\^\\s\*\(\?:website\|recipe\\s\*source\|source\|reference\|link\|url\|ที่มา\|ลิงก์\)/i,"The live import path must strip source labels before parsing.");

// Exercise the shared section splitter used by importSmartIngredients().
const splitterStart=smartFixes.indexOf("window.rbSplitSmartImportSections=function");
const splitterEnd=smartFixes.indexOf("\n  };",splitterStart)+5;
assert.ok(splitterStart>=0&&splitterEnd>splitterStart,"The shared Method/Ingredients splitter must be exported.");
const splitWindow={};
new Function("window",smartFixes.slice(splitterStart,splitterEnd))(splitWindow);
const mixedSplit=splitWindow.rbSplitSmartImportSections("fixture",()=>({
  ingredients:[
    {name:"Unsalted Butter"},
    {name:"Flour https://example.com/source"},
    {name:"ห้ามคัดลอกข้อความนี้"},
    {name:"ให้ทดสอบผ่านแอป"},
    {name:"น้ำตาลทราย"}
  ],
  instructions:"Mix the ingredients and bake."
}));
assert.deepEqual(mixedSplit.ingredients.map(item=>item.name),["Unsalted Butter","Flour","น้ำตาลทราย"],
  "URL fragments and instruction/source notes must be excluded before ingredient review.");
assert.match(mixedSplit.content.instructions,/Mix the ingredients/);
const structuralHeader=splitWindow.rbSplitSmartImportSections([
  "Serves: 8–10","Prep time: 5 minutes","Website: https://example.com/recipe",
  "Chocolate Chip Banana Bread","Ingredients","140g golden caster sugar",
  "Method","Mix and bake."
].join("\n"),parse);
assert.equal(structuralHeader.ingredients.length,1,"Only lines after the Ingredients heading may become ingredient candidates.");
assert.equal(structuralHeader.ingredients[0].name.toLowerCase(),"golden caster sugar");
assert.equal(structuralHeader.content.servings,"8–10","Serving range must remain recipe metadata.");
assert.equal(structuralHeader.content.prepTime,"5 minutes","Prep time must remain recipe metadata.");
assert.equal(structuralHeader.content.website,"https://example.com/recipe","Source URL must remain recipe metadata.");
assert.ok(!structuralHeader.ingredients.some(item=>/serves|prep time|website/i.test(item.name)));
const inlineMetadata=splitWindow.rbSplitSmartImportSections([
  "Chocolate Chip Banana Bread","Ingredients","Serves: 8–10","Prep time: 5 minutes",
  "Website: https://example.com/recipe","140g golden caster sugar","Method","Mix and bake."
].join("\n"),parse);
assert.deepEqual(inlineMetadata.ingredients.map(item=>item.name.toLowerCase()),["golden caster sugar"],
  "Metadata lines inside the ingredient section must be removed before parsing so they cannot poison the following ingredient group.");
assert.equal(inlineMetadata.content.servings,"8–10");
assert.equal(inlineMetadata.content.prepTime,"5 minutes");
const firstLayerSplit=splitWindow.rbSplitSmartImportSections([
  "Emerald Layer Cake","Serves: 8–10","Prep time: 5 minutes",
  "[LAYER 1: Pandan Joconde Biscuit]","Ingredients","100 g cake flour",
  "Method","Bake until set.","[LAYER 2: Almond Crunch]","Ingredients","80 g almond flour"
].join("\n"),parse);
assert.ok(firstLayerSplit.ingredients.some(item=>item.groupName==="Pandan Joconde Biscuit"),
  "The structural gate must preserve the first component heading without turning header lines into ingredients.");
assert.ok(firstLayerSplit.ingredients.some(item=>item.groupName==="Almond Crunch"),
  "Subsequent component headings must remain attached to their ingredient rows.");

const sectionHeaderIsolation=parse([
  "Section Header Isolation","Ingredients","[ส่วนผสมตัวแป้ง]","100 g cake flour",
  "[Equipment]","60 g caster sugar"
].join("\n"));
const casterSugarRow=sectionHeaderIsolation.ingredients.find(item=>String(item.sourceText||"").includes("60 g caster sugar"));
assert.ok(casterSugarRow,"The ingredient after the Equipment header must remain present.");
assert.equal(casterSugarRow.groupName,"",
  "An Equipment section header must not remain attached to the following ingredient outside the group.");
assert.ok(!sectionHeaderIsolation.ingredients.some(item=>/equipment/i.test(item.name||"")||/equipment/i.test(item.groupName||"")),
  "An Equipment section header must never become an ingredient or group label.");

const plainSectionHeaderIsolation=parse([
  "Plain Section Header Isolation","Ingredients","[ส่วนผสมตัวแป้ง]","100 g cake flour",
  "Equipment","60 g caster sugar"
].join("\n"));
const plainCasterSugarRow=plainSectionHeaderIsolation.ingredients.find(item=>String(item.sourceText||"").includes("60 g caster sugar"));
assert.ok(plainCasterSugarRow,"The ingredient after a plain Equipment header must remain present.");
assert.equal(plainCasterSugarRow.groupName,"",
  "A plain Equipment section header must not remain attached to an ingredient outside the group.");
assert.ok(!plainSectionHeaderIsolation.ingredients.some(item=>/equipment/i.test(item.name||"")||/equipment/i.test(item.groupName||"")),
  "A plain Equipment header must never become an ingredient or group label.");

// Real parser separation: ingredient rows remain distinct from Method instructions.
const methodIngredients=parse([
  "Test Cake","Ingredients","200 g cake flour","100 g sugar","2 eggs",
  "Method","ห้ามคัดลอกสูตรนี้","ให้ทดสอบผ่านแอปก่อน","Mix the batter and bake."
].join("\n"));
assert.equal(methodIngredients.ingredients.length,3,"Only the three measured ingredient rows should remain.");
assert.ok(!methodIngredients.ingredients.some(item=>/ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป/.test(item.name)), "Command text must not be staged as an ingredient.");
assert.match(methodIngredients.instructions,/Mix the batter and bake/);
assert.ok(app.includes("window.rbSplitSmartImportSections(parserInput,activeParser)"),
  "The Import button must call the shared splitter before pendingSmartIngredients is created.");
assert.match(app,/ยังไม่รองรับการดึงสูตรจาก URL อัตโนมัติ/,
  "URL-only input must show a clear unsupported automatic-fetch message.");

const simple=parse(["Chocolate Chip Cookies","Ingredients","225 g unsalted butter, softened","200 g brown sugar","100 g white sugar","2 eggs","350 g all-purpose flour","5 g baking soda","3 g salt","Method","Cream butter and sugars.","Add eggs one at a time.","Fold in dry ingredients.","Scoop and bake at 180°C for 12 minutes.","Yield: 18 cookies"].join("\n"));
assert.equal(simple.recipeName,"Chocolate Chip Cookies"); assert.equal(simple.ingredients.length,7); assert.equal(simple.yieldValue,"18"); assert.match(simple.instructions,/Cream butter and sugars/); assert.doesNotMatch(simple.instructions,/^Method\n/); assert.match(simple.instructions,/bake at 180°C for 12 minutes/);
const opera=parse(["Opera Cake","1. Almond Joconde Sponge","Ingredients","120 g almond flour","100 g icing sugar","3 eggs","30 g flour","2 egg whites","25 g sugar","25 g butter","2. Coffee Syrup","Ingredients","100 g coffee","80 g sugar","3. Coffee Buttercream","Ingredients","100 g sugar","30 g water","3 egg yolks","180 g butter","4. Chocolate Ganache","Ingredients","150 g dark chocolate","120 g cream","5. Chocolate Glaze","Ingredients","100 g chocolate","80 g cream","6. Assembly","Method","Layer sponge with syrup, buttercream and ganache.","Finish with chocolate glaze.","Storage","Refrigerate in an airtight container."].join("\n"));
const titles=opera.components.map(c=>c.title); for(const title of ["Almond Joconde Sponge","Coffee Syrup","Coffee Buttercream","Chocolate Ganache","Chocolate Glaze","Assembly"])assert.ok(titles.includes(title),"Missing Opera component "+title);
assert.equal(opera.ingredients.length,17); assert.match(opera.notes,/Storage/); assert.match(opera.notes,/Refrigerate in an airtight container/); assert.match(opera.instructions,/Layer sponge with syrup/); assert.match(opera.instructions,/Finish with chocolate glaze/);
const coffeeCake=parse(["Chocolate Chip Cookie Coffee Cake","Crumble","Ingredients","80 g flour","60 g brown sugar","50 g butter","Filling","Ingredients","100 g chocolate chips","40 g brown sugar","Cake","Ingredients","200 g flour","150 g sugar","2 eggs","120 g yogurt","Method","Make the crumble and set aside.","Spread filling over the batter.","Bake until a tester comes out clean."].join("\n"));
for(const title of ["Crumble","Filling","Cake"])assert.ok(coffeeCake.components.some(c=>c.title===title),"Missing coffee cake component "+title);
assert.equal(coffeeCake.ingredients.length,9); assert.match(coffeeCake.instructions,/Make the crumble/); assert.match(coffeeCake.instructions,/Bake until a tester/);

const nested=parse([
  "Raspberry Honey Sheet Cake","Frosting","Ingredients",
  "2 batches Swiss Buttercream, prepared","6 tablespoons honey","1 tablespoon vanilla bean paste",
  "Cake","Ingredients","2 batches of Hot Milk Cake, prepared as 13 x 18 inch half-sheet layers; cooled or frozen",
  "Method","Assemble the cake and chill until set."
].join("\n"));
assert.equal(nested.ingredients.length,4,"prepared sub-recipe batches must remain ingredient references");
assert.deepEqual(nested.ingredients.filter(x=>x.usageUnit==="batch").map(x=>x.name),["Swiss Buttercream","Hot Milk Cake"]);
assert.match(nested.instructions,/Assemble the cake/);
const thai=parse([
  "เค้กช็อกโกแลต","ขนาด 18 ซม.","ส่วนผสม",
  "แป้งเค้ก 180 กรัม","น้ำตาล 150 กรัม","ไข่ไก่ 2 ฟอง","นมสด 120 มล.","ผงโกโก้ 30 กรัม",
  "วิธีทำ","ร่อนแป้งและผงโกโก้เข้าด้วยกัน","ตีไข่กับน้ำตาลจนฟู","อบที่ 170°C ประมาณ 35 นาที"
].join("\n"));
assert.equal(thai.ingredients.length,5,"Thai abbreviated milliliter unit must be recognized");
assert.equal(thai.ingredients.find(x=>x.name==="นมสด")?.usageUnit,"ml");
assert.match(thai.instructions,/ร่อนแป้งและผงโกโก้/);

const thaiAbbreviations=parse([
  "บราวนี่สูตรบ้าน","ส่วนผสม",
  "เนยละลาย 100 ก.","ดาร์กช็อกโกแลต 150 กรัม","น้ำตาลทราย 120 ก.",
  "ไข่ไก่ ๒ ฟอง","แป้งอเนกประสงค์ 80 ก.","เกลือ ๑/๒ ชช.","กลิ่นวานิลลา 1 ชช.",
  "วิธีทำ","ละลายเนยและช็อกโกแลตให้เข้ากัน","ใส่น้ำตาลและไข่ ตีให้เข้ากัน","อบ 170 องศา 25 นาที"
].join("\n"));
assert.equal(thaiAbbreviations.ingredients.length,7,"Thai gram/tsp abbreviations and Thai numerals must be parsed");
assert.deepEqual(thaiAbbreviations.ingredients.map(x=>x.usageUnit),["g","g","g","pcs","g","tsp","tsp"]);
assert.equal(thaiAbbreviations.ingredients[5].used,0.5,"Thai-digit fractions must be normalized");
assert.match(thaiAbbreviations.instructions,/ละลายเนยและช็อกโกแลต/);
const thaiPrefix=parse([
  "เค้ก","ส่วนผสม","๑๘๐ กรัม แป้งเค้ก","๑๕๐ กรัม น้ำตาลทราย",
  "๒ ฟอง ไข่ไก่","๑๒๐ มล. นมสด","วิธีทำ","ผสมและอบ"
].join("\n"));
assert.equal(thaiPrefix.ingredients.length,4,"Thai digits and quantity-first ingredient lines must parse");
assert.deepEqual(thaiPrefix.ingredients.map(x=>x.usageUnit),["g","g","pcs","ml"]);

const thaiAdvanced=parse([
  "เค้กทดลอง","ส่วนประกอบ",
  "1.5 กรัม ผงโกโก้","แป้งเค้ก 125.5 กรัม","น้ำผึ้ง 1 ชต.",
  "วิธีการทำ","ผสมส่วนผสมและอบจนสุก"
].join("\n"));
assert.equal(thaiAdvanced.ingredients.length,3,"Thai component and method headings plus decimal quantities must parse");
assert.equal(thaiAdvanced.ingredients[0].used,1.5,"Decimal quantities must not be mistaken for numbered list markers");
assert.equal(thaiAdvanced.ingredients[1].used,125.5);
assert.match(thaiAdvanced.instructions,/ผสมส่วนผสมและอบ/);


const syntheticAlternative=parse([
  "Citrus Custard Cups", "Ingredients", "120 ml coconut milk or dairy milk", "20 g sugar", "2 eggs",
  "Method", "Prepare the cups before heating the oven.", "Once the custard base thickens, remove it from the heat.",
  "นำส่วนผสมที่ได้ไปพักให้เย็นก่อนเสิร์ฟ"
].join("\n"));
assert.ok(syntheticAlternative.ingredients.some(x=>/coconut milk|dairy milk/i.test(x.name)||x.choiceType==="one-of"), "Synthetic OR ingredient alternatives must remain selectable.");
assert.ok(syntheticAlternative.instructions.includes("Prepare the cups before heating the oven."));
assert.ok(syntheticAlternative.instructions.includes("Once the custard base thickens, remove it from the heat."));
assert.ok(syntheticAlternative.instructions.includes("นำส่วนผสมที่ได้ไปพักให้เย็นก่อนเสิร์ฟ"));
assert.ok(!syntheticAlternative.ingredients.some(x=>/Prepare the cups|Once the custard|นำส่วนผสมที่ได้ไปพัก/.test(x.name)), "Synthetic method clauses must not become ingredients.");

const dashBullet=parse(["Dash Bullet Test","[Ingredients]","- Base","* 100 g flour","* 20 g sugar","[Method]","1. Mix the ingredients."].join("\n"));
assert.equal(dashBullet.ingredients.length,2,"asterisk-prefixed measured rows must not be mistaken for dashed component headings");
assert.deepEqual(dashBullet.components.map(x=>x.title),["Base"]);
assert.match(dashBullet.instructions,/1\. Mix the ingredients/);

const metadataStart=app.indexOf("function stripRecipeMetadataLines(raw){");
const metadataEnd=app.indexOf("\n  const baseParser=parseSmartRecipeContent;",metadataStart);
assert.ok(metadataStart>=0&&metadataEnd>metadataStart,"Recipe metadata filter must exist");
const stripMetadata=new Function(app.slice(metadataStart,metadataEnd)+";return stripRecipeMetadataLines;")();
const sizedRecipe=parse(stripMetadata([
  "CHOCOLATE HAZELNUT RASPBERRY ENTREMETS",
  "ขนาด 18 ซม. · 8–10 ชิ้น",
  "Ingredients",
  "150 g raspberry puree",
  "35 g sugar"
].join("\n")));
assert.deepEqual(sizedRecipe.ingredients.map(x=>x.name),["raspberry puree","sugar"]);
assert.ok(!sizedRecipe.ingredients.some(x=>/18|ซม|ชิ้น/.test(x.name)),"Pan size and serving metadata must not become ingredients");
const englishSizedRecipe=parse(stripMetadata([
  "Chocolate Cake",
  "Pan size: 18 cm",
  "Ingredients",
  "200 g flour"
].join("\n")));
assert.deepEqual(englishSizedRecipe.ingredients.map(x=>x.name),["flour"]);
console.log("PASS: pan dimensions and serving-count metadata are excluded from Smart Import ingredients.");

const entremets=parse([
  "CHOCOLATE, HAZELNUT & RASPBERRY ENTREMETS",
  "Yield: 1 entremets, 18 cm diameter, 8–10 servings",
  "Difficulty: Advanced","Preparation: 2 days","Storage: Refrigerate at 2–4°C",
  "Assembly: 18 cm ring, 16 cm insert ring, acetate sheet",
  "COMPONENT 1: CHOCOLATE DACQUOISE","Ingredients",
  "100 g egg whites","80 g caster sugar","75 g hazelnut flour",
  "Method","Whip egg whites until foamy.",
  "COMPONENT 2: RASPBERRY INSERT","Ingredients",
  "180 g raspberry purée","35 g caster sugar","4 g NH pectin",
  "Method","Heat purée and add pectin.",
  "COMPONENT 3: HAZELNUT PRALINE CRUNCH","Ingredients",
  "70 g hazelnut praline paste","45 g milk chocolate","35 g feuilletine",
  "COMPONENT 4: CHOCOLATE CREMEUX","Ingredients",
  "120 g whole milk","120 g heavy cream","45 g egg yolks",
  "COMPONENT 5: HAZELNUT CHOCOLATE MOUSSE","Ingredients",
  "180 g whole milk","35 g egg yolks","320 g heavy cream",
  "COMPONENT 6: CHOCOLATE MIRROR GLAZE","Ingredients",
  "150 g caster sugar","150 g glucose syrup","75 g water",
  "COMPONENT 7: CHOCOLATE SPRAY MIX","Ingredients",
  "100 g dark chocolate","100 g cocoa butter",
  "COMPONENT 8: RASPBERRY GLAZE AND DECORATION","Ingredients",
  "100 g raspberry purée","25 g caster sugar","3 g NH pectin",
  "Raspberry Glaze Ingredients","100 g raspberry purée",
  "Decoration","80 g fresh raspberries",
  "Raspberry Glaze Method","Mix sugar and pectin.",
  "FINAL ASSEMBLY","1. Assemble the frozen inserts.",
  "STORAGE & SERVICE","Store at 2–4°C."
].join("\n"));
assert.equal(entremets.ingredients.length,25,"all measured ingredients across eight COMPONENT headings must be extracted");
assert.ok(!entremets.ingredients.some(x=>/^(?:Difficulty|Preparation|Storage|Assembly):/i.test(x.name)),"recipe metadata must never become ingredients");
assert.match(entremets.productionDetails,/Difficulty: Advanced/);
assert.match(entremets.productionDetails,/Preparation: 2 days/);
assert.match(entremets.notes,/Storage: Refrigerate at 2–4°C/);
assert.ok(entremets.ingredients.every(x=>x.used>0),"all extracted entremets ingredients must have parsed quantities");
const bullet=parse(["Bullet Test","COMPONENT 1: Test Layer","Ingredients","* 100 g caster sugar","* 25 g cocoa powder","Method","Mix ingredients."].join("\n"));
assert.equal(bullet.ingredients.length,2,"asterisk-prefixed ingredient lines must be parsed");
assert.deepEqual(bullet.ingredients.map(x=>x.name),["caster sugar","cocoa powder"]);
for(const title of ["CHOCOLATE DACQUOISE","RASPBERRY INSERT","HAZELNUT PRALINE CRUNCH","CHOCOLATE CREMEUX","HAZELNUT CHOCOLATE MOUSSE","CHOCOLATE MIRROR GLAZE","CHOCOLATE SPRAY MIX","RASPBERRY GLAZE AND DECORATION"])assert.ok(entremets.components.some(c=>c.title===title),"Missing entremets component "+title);
assert.match(entremets.instructions,/Whip egg whites/);
assert.match(entremets.instructions,/Heat purée/);
assert.match(entremets.instructions,/Mix sugar and pectin/,"nested component method must be retained");
assert.match(entremets.instructions,/FINAL ASSEMBLY\n1\. Assemble the frozen inserts/,"final assembly numbered steps must be retained as method text");
const assemblyOnly=parse(["Layer Cake","Cake","Ingredients","200 g flour","Assembly","1. Stack the layers.","2. Chill until firm."].join("\n"));
assert.match(assemblyOnly.instructions,/Stack the layers/,"standalone Assembly heading must switch to method mode");
assert.match(assemblyOnly.instructions,/Chill until firm/);
assert.match(entremets.notes,/Store at 2–4°C/,"storage and service notes must be retained");

const separator=parse(["Separator Test","Ingredients","100 g flour","———","50 g sugar","Method","Mix and bake."].join("\n"));
assert.deepEqual(separator.ingredients.map(x=>x.name),["flour","sugar"],"em-dash separators must never become ingredient rows");
assert.ok(!separator.ingredients.some(x=>/^[-—–_]+$/.test(x.name)),"separator-only text must be excluded");

const wrapperStart=app.indexOf("/* REBEL BAKER 10.4.17");
const assignmentStart=app.indexOf("window.parseSmartRecipeContent=function(raw){",wrapperStart);
const assignmentEnd=app.indexOf("\n  };",assignmentStart);
assert.ok(wrapperStart>=0&&assignmentStart>wrapperStart&&assignmentEnd>assignmentStart,"Final parser wrapper must exist");
const wrapperSource=app.slice(assignmentStart,assignmentEnd+5);
let receivedByBase="";
const wrappedParse=new Function("window","sectionNames","priorParser","rebelNormalize",
  wrapperSource+";return window.parseSmartRecipeContent;"
)({parseSmartRecipeContent:null},/^(?:almond joconde sponge|joconde sponge|coffee syrup|coffee buttercream|chocolate ganache|chocolate glaze|assembly|storage)$/i,
  raw=>{receivedByBase=raw;return {ingredients:[],components:[],rawSource:"",yieldValue:""};},
  value=>String(value||"").toLowerCase());
const dividerInput=["Hard Recipe","Ingredients","100 g flour","———","* * *","___","50 g sugar"].join("\n");
const wrappedResult=wrappedParse(dividerInput);
assert.ok(!receivedByBase.split("\n").some(line=>/^[\s\u00A0\uFEFF]*[\p{Pd}_=＝*•·]+[\s\u00A0\uFEFF]*$/u.test(line)),
  "The final active parser must strip em-dash, asterisk, and underscore divider lines before ingredient parsing");
assert.equal(wrappedResult.rawSource,dividerInput,"Original pasted source must remain preserved");

const sourceAndComposition=parse([
  "Paris Brest Entremets",
  "Original recipe: Julien Alvarez",
  "COMPOSITION :",
  "Crunchy base 778 g",
  "Choux pastry sponge 519 g",
  "Hazelnut cremeux 255 g",
  "Ingredients",
  "190 g brown sugar",
  "170 g T55 flour",
  "Method",
  "Mix and bake."
].join("\n"));
assert.equal(sourceAndComposition.sourceCredit,"Julien Alvarez","original recipe credit must be metadata, not an ingredient");
assert.match(sourceAndComposition.composition,/Crunchy base 778 g/);
assert.match(sourceAndComposition.composition,/Hazelnut cremeux 255 g/);
assert.deepEqual(sourceAndComposition.ingredients.map(x=>x.name),["brown sugar","T55 flour"],"Composition lines must never enter the ingredient list");
assert.match(sourceAndComposition.instructions,/Mix and bake/);
const specialNames=parse([
  "Specification Test","Ingredients",
  "100 g Sugar N1","50 g Sugar N2","12 g Gelatin 200 Bloom",
  "200 g Milk Chocolate 45%","8 g Orange Zest","Method","Mix."
].join("\n"));
assert.equal(specialNames.ingredients.length,5);
const wrapperAt=app.lastIndexOf("/* REBEL BAKER 10.4.17");
const prepAt=app.indexOf("const prepWords=",wrapperAt);
const termsAt=app.indexOf("function terms(item)",prepAt);
assert.ok(prepAt>0&&termsAt>prepAt,"Ingredient name parser dependencies must be extractable");
const parseNameSource=app.slice(prepAt,termsAt);
const parseName=new Function("norm","isThai",parseNameSource+";return parseName;")(
  value=>String(value||"").normalize("NFKC").toLowerCase().trim().replace(/\s+/g," "),
  value=>/[\u0E00-\u0E7F]/.test(String(value||""))
);
assert.equal(parseName("Sugar N1").base,"Sugar");
assert.equal(parseName("Sugar N2").base,"Sugar");
assert.ok(parseName("Sugar N1").note.includes("N1"));
assert.equal(parseName("Gelatin 200 Bloom").base,"Gelatin");
assert.ok(parseName("Gelatin 200 Bloom").note.includes("200 Bloom"));
assert.equal(parseName("Milk Chocolate 45%").base,"Milk Chocolate 45%");
assert.ok(!parseName("Milk Chocolate 45%").note.includes("45%"));
assert.equal(parseName("Orange Zest").base,"Orange");
assert.ok(parseName("Orange Zest").note.includes("Zest"));
assert.ok(app.includes('["flour_t55"'),"Default Library must include French T55 flour");
assert.ok(app.includes('["lime_puree"'),"Default Library must include Lime Purée");
assert.ok(app.includes('["cream","ครีม","Cream","dairy"'),"Generic Cream must be categorized as Dairy");
assert.ok(app.includes('["orange"')&&app.includes('"orange zest"'),"Orange Zest must resolve to Orange");
assert.ok(app.includes('["milk_chocolate"')&&app.includes('"milk chocolate 45%"'),"Milk Chocolate 45% must resolve to Milk Chocolate with cocoa specification");
const compositionWithoutIngredients=parse([
  "Nested Composition Test",
  "COMPOSITION",
  "Crunchy base 778 g",
  "Choux pastry sponge 519 g",
  "1. Hazelnut Crunchy Base",
  "Melt the cocoa fat and hazelnut paste.",
  "400 g hazelnut sablé"
].join("\n"));
assert.match(compositionWithoutIngredients.composition,/Crunchy base 778 g/);
assert.match(compositionWithoutIngredients.composition,/Choux pastry sponge 519 g/);
assert.ok(compositionWithoutIngredients.ingredients.some(x=>x.name==="hazelnut sablé"&&Number(x.used)===400),
  "component parsing must resume after Composition even when no Ingredients heading is present");
const parisBrest=parse([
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
].join("\n"));
assert.equal(parisBrest.sourceCredit,"Julien Alvarez");
assert.ok(parisBrest.ingredients.length>=25,"Paris Brest sub-recipes must yield a substantial measured ingredient list");
assert.ok(!parisBrest.ingredients.some(x=>/^(?:Melt|Mix|Prepare|Spread|Place|Heat)\\b/i.test(x.name)),"Method paragraphs must never become ingredient names");
assert.equal(parisBrest.ingredients.filter(x=>/^HAZELNUT SABLÉ$/i.test(x.name)&&!(Number(x.used)>0)).length,0,"component headings must not become unquantified ingredient rows");
assert.match(parisBrest.instructions,/Melt the cocoa fat/);
assert.match(parisBrest.instructions,/Prepare the choux pastry dough/);
assert.match(parisBrest.instructions,/Emulsify with oil/);
assert.match(parisBrest.notes,/2 days at 4°C/);
console.log("PASS: metadata separation, Composition exclusion, Sugar N1/N2, Bloom, chocolate cocoa %, Orange Zest, and prior parser regressions.");
const thaiMixedIngredients=parse([
  "Thai Bakery Test",
  "Ingredients",
  "ทาหน้า",
  "ไข่ไก่ 1 ฟอง ผสม น้ำหรือ นม 1 ช้อนโต๊ะ",
  "สีผสมอาหาร 1 หยด"
].join("\n"));
assert.deepEqual(thaiMixedIngredients.ingredients.map(x=>[x.name,x.used,x.usageUnit]),[
  ["ไข่ไก่",1,"pcs"],
  ["น้ำหรือ นม",1,"tbsp"],
  ["สีผสมอาหาร",1,"drops"]
],"A mixed egg wash line must split into two ingredient rows, and drop units must be recognized.");
assert.ok(thaiMixedIngredients.components.some(x=>x.title==="ทาหน้า"),"ทาหน้า must be a component heading, not an ingredient.");
assert.equal(thaiMixedIngredients.ingredients[0].groupName,"ทาหน้า");
assert.equal(thaiMixedIngredients.ingredients[1].groupName,"ทาหน้า");
assert.equal(thaiMixedIngredients.ingredients[2].groupName,"ทาหน้า");
const thaiAlternatives=parse([
  "Thai Choice Test",
  "Ingredients",
  "น้ำตาลทรายขาว หรือน้ำตาลมะพร้าว 100 กรัม",
  "หัวกะทิ 200 กรัม",
  "หางกะทิ 100 กรัม",
  "น้ำใบเตย 20 กรัม",
  "น้ำใบเตย หรือสีผสมอาหาร 1 ช้อนชา",
  "นมหรือน้ำเย็นจัด 50 กรัม",
  "เนยจืดนิ่ม 100 กรัม",
  "เนยจืดสำหรับรีด 200 กรัม"
].join("\n"));
assert.equal(thaiAlternatives.ingredients.length,8,"Thai alternatives and preparation descriptors must remain complete ingredient entries.");
assert.ok(thaiAlternatives.ingredients.some(x=>x.name==="น้ำตาลทรายขาว หรือน้ำตาลมะพร้าว"),"Sugar alternatives must remain intact, not be truncated.");
assert.deepEqual(thaiAlternatives.ingredients.find(x=>x.name==="น้ำตาลทรายขาว หรือน้ำตาลมะพร้าว").alternatives,["น้ำตาลทรายขาว","น้ำตาลมะพร้าว"],"Alternative ingredients must be represented as one-of choices.");
assert.equal(thaiAlternatives.ingredients.find(x=>x.name==="น้ำตาลทรายขาว หรือน้ำตาลมะพร้าว").choiceType,"one-of","Alternative ingredient rows must be explicitly marked as a one-of choice.");
assert.deepEqual(thaiAlternatives.ingredients.find(x=>x.name==="น้ำใบเตย หรือสีผสมอาหาร").alternatives,["น้ำใบเตย","สีผสมอาหาร"],"Different ingredient types in an or-choice must remain separate alternatives.");
assert.ok(thaiAlternatives.ingredients.some(x=>x.name==="นมหรือน้ำเย็นจัด"),"Cold milk/water alternative wording must remain intact in the parser source.");
console.log("PASS: Thai egg-wash splitting, drop units, Thai component labels, and alternative ingredient phrases.");

const thaiAdjacentMeasure=parse([
  "Thai Adjacent Measure Test",
  "Ingredients",
  "ทาหน้า",
  "ไข่ไก่1 ฟอง ผสม น้ำหรือ นม 1 ช้อนโต๊ะ"
].join("\n"));
assert.deepEqual(thaiAdjacentMeasure.ingredients.map(x=>[x.name,x.used,x.usageUnit]),[
  ["ไข่ไก่",1,"pcs"],
  ["น้ำหรือ นม",1,"tbsp"]
],"Thai names joined directly to quantities must still parse and split after ผสม.");
assert.deepEqual(thaiAdjacentMeasure.ingredients[1].alternatives,["น้ำ","นม"],
  "A mixed wash alternative must be retained as one-of, not treated as one ingredient name.");
assert.equal(thaiAdjacentMeasure.ingredients[1].choiceType,"one-of");
assert.match(app, /if\s*\(\s*choiceType\s*===\s*["']one-of["']\s*&&\s*!isExplicitLibraryChoice\s*&&\s*!isExplicitCreateChoice\s*\)/,
  "One-of choices must bypass automatic matching unless the user explicitly selects a Library item or Create.");
assert.match(app, /matchId:item\.choiceType==="one-of"&&choice==="matched"\?"":item\.matchId/,
  "One-of matched suggestions must clear the automatic match ID at the apply call site.");
assert.match(app, /!applied\.libraryItem&&!\(item\.choiceType==="one-of"&&choice==="matched"\)/,
  "A deliberately unmatched one-of row must not trigger invalid Library choice validation.");
assert.match(app, /const explicitId=String\(next\.ingredientId\|\|next\.libraryId\|\|""\)\.trim\(\);[\s\S]*?const item=explicitId[\s\S]*?list\.find/,
  "An explicit Library ID must still resolve before the one-of auto-match guard.");
assert.ok(app.includes("ใช้เฉพาะสูตรนี้ ไม่เพิ่ม Library"),
  "Unmatched and alternative ingredients must default to recipe-only, not auto-create Library records.");
assert.ok(app.includes("alternativeDetails:JSON.parse(tr.dataset.alternativeDetails||'[]')"),
  "Alternative metadata must survive recipe save and reload.");
assert.match(app, /const nextChoiceType=lib\?"":\(item\.choiceType\|\|""\);[\s\S]*?const nextAlternatives=lib\?\[\]:/, "An explicitly selected Library option must become a single canonical ingredient.");
assert.match(app, /if\(mapped\)\{[\s\S]*?db\.ingredients\.find\(function\(x\)\{return String\(x\.id\)===String\(parts\[2\]\)/, "Explicit Library selection must be linked even when the source was an alternative choice.");
console.log("PASS: Thai attached quantities, compound egg-wash lines, one-of choices, and safe Library defaults.");




const aliasStart=app.indexOf("/* Thai recipe aliases:");
const aliasEnd=app.indexOf("const REBEL_INGREDIENT_BRANDS =",aliasStart);
assert.ok(aliasStart>=0&&aliasEnd>aliasStart,"Thai ingredient alias map must exist");
const aliasDictionary=[
  {name:"Cake Flour",terms:["cake flour"]},
  {name:"Granulated Sugar",terms:["granulated sugar"]},
  {name:"Butter",terms:["butter"]},
  {name:"Vegetable Oil",terms:["vegetable oil"]},
  {name:"Water",terms:["water"]}
];
const aliasNormalize=value=>String(value||"").toLowerCase().replace(/[.,()]/g," ").replace(/\s+/g," ").trim();
new Function("REBEL_INGREDIENT_DICTIONARY","rebelNormalize",app.slice(aliasStart,aliasEnd))(
  aliasDictionary,aliasNormalize
);
for(const [canonical,alias] of [
  ["Cake Flour","แป้งเค้ก"],["Granulated Sugar","น้ำตาลทราย"],
  ["Butter","เนยละลาย"],["Vegetable Oil","น้ำมันพืช"],["Water","น้ำเปล่า"]
]){
  const entry=aliasDictionary.find(x=>x.name===canonical);
  assert.ok(entry.terms.some(term=>aliasNormalize(term)===aliasNormalize(alias)),
    "Thai alias "+alias+" must map to "+canonical);
}


const thaiFlourChoice=parse([
  "Thai Flour Choice",
  "Ingredients",
  "แป้งข้าวโพด หรือ แป้งสาลี 100 กรัม"
].join("\n"));
assert.equal(thaiFlourChoice.ingredients.length,1,"A Thai flour alternative must remain one recipe choice row.");
assert.deepEqual(thaiFlourChoice.ingredients[0].alternatives,["แป้งข้าวโพด","แป้งสาลี"]);
assert.equal(thaiFlourChoice.ingredients[0].choiceType,"one-of");

const thaiFlavorChoice=parse([
  "Thai Flavor Choice",
  "Ingredients",
  "กลิ่นวนิลา หรือ เหล้ากรองต์มานิเย 1 ช้อนชา"
].join("\n"));
assert.equal(thaiFlavorChoice.ingredients.length,1,"A flavoring alternative must remain one choice row.");
assert.deepEqual(thaiFlavorChoice.ingredients[0].alternatives,["กลิ่นวนิลา","เหล้ากรองต์มานิเย"]);
assert.equal(thaiFlavorChoice.ingredients[0].choiceType,"one-of");

const thaiPanButter=parse([
  "Thai Pan Butter",
  "Ingredients",
  "เนยจืด สำหรับทาพิมพ์ 20 กรัม"
].join("\n"));
assert.equal(thaiPanButter.ingredients.length,1);
assert.equal(thaiPanButter.ingredients[0].name,"เนยจืด สำหรับทาพิมพ์","The raw parser preserves the full source phrase before the shared ingredient resolver cleans it.");
console.log("PASS: Thai flour/flavor one-of alternatives and raw pan-butter source preservation.");

const normCore=value=>String(value||"").normalize("NFKC").toLowerCase()
  .replace(/[‐‑‒–—]/g,"-").replace(/[^\p{L}\p{N}%]+/gu," ").trim().replace(/\s+/g," ");
const isThaiCore=value=>/[\u0E00-\u0E7F]/.test(String(value||""));
const prepStart=app.indexOf("const prepWords=[");
const termsStart=app.indexOf("  function terms(item){",prepStart);
const shownStart=app.indexOf("  function shownName(item){",termsStart);
assert.ok(prepStart>=0&&termsStart>prepStart&&shownStart>termsStart,"Shared Ingredient Core parser and resolver must exist.");
const coreHelpers=new Function("norm","isThai",app.slice(prepStart,termsStart)+";return {parseName,forced};")(normCore,isThaiCore);
const coreItems=[
  {id:"granulated",name:"Granulated Sugar",nameTh:"น้ำตาลทราย",nameEn:"Granulated Sugar",aliases:["น้ำตาลทรายขาว"]},
  {id:"coconut-sugar",name:"Coconut Sugar",nameTh:"น้ำตาลมะพร้าว",nameEn:"Coconut Sugar",aliases:["น้ำตาลมะพร้าว"]},
  {id:"coconut-milk",name:"Coconut Milk",nameTh:"กะทิ",nameEn:"Coconut Milk",aliases:["หางกะทิ"]},
  {id:"coconut-cream",name:"Coconut Cream",nameTh:"หัวกะทิเข้มข้น",nameEn:"Coconut Cream",aliases:["หัวกะทิ","หัวกะทิเข้มข้น"]},
  {id:"coconut",name:"Coconut",nameTh:"มะพร้าว",nameEn:"Coconut",aliases:["coconut meat","fresh coconut meat","coconut flesh","เนื้อมะพร้าว","เนื้อมะพร้าวหั่นเต๋า"]},
  {id:"vanilla-bean",name:"Vanilla Bean",nameTh:"ฝักวานิลลา",nameEn:"Vanilla Bean"},
  {id:"dark-chocolate",name:"Dark Chocolate",nameTh:"ดาร์กช็อกโกแลต",nameEn:"Dark Chocolate"},
  {id:"flaky-salt",name:"Flaky Sea Salt",nameTh:"เกลือทะเลเกล็ด",nameEn:"Flaky Sea Salt",aliases:["sea salt flakes","flaky salt"]},
  {id:"pandan",name:"Pandan Juice",nameTh:"น้ำใบเตย",nameEn:"Pandan Juice",aliases:["น้ำใบเตย"]},
  {id:"color",name:"Food Coloring",nameTh:"สีผสมอาหาร",nameEn:"Food Coloring",aliases:["สีผสมอาหาร"]},
  {id:"milk",name:"Whole Milk",nameTh:"นมสด",nameEn:"Whole Milk",aliases:["นม"]},
  {id:"water",name:"Water",nameTh:"น้ำเปล่า",nameEn:"Water",aliases:["น้ำ","น้ำเปล่า"]},
  {id:"butter",name:"Unsalted Butter",nameTh:"เนยจืด",nameEn:"Unsalted Butter",aliases:["เนยจืด","เนย"]},
  {id:"cornstarch",name:"Cornstarch",nameTh:"แป้งข้าวโพด",nameEn:"Cornstarch",aliases:["แป้งข้าวโพด"]},
  {id:"wheat",name:"Wheat Flour",nameTh:"แป้งสาลี",nameEn:"Wheat Flour",aliases:["แป้งสาลี"]},
  {id:"vanilla",name:"Vanilla Extract",nameTh:"วานิลลาเอ็กซ์แทรกต์",nameEn:"Vanilla Extract",aliases:["กลิ่นวนิลา","กลิ่นวานิลลา","vanilla"]},
  {id:"grand-marnier",name:"Grand Marnier",nameTh:"เหล้ากรองต์มานิเยร์",nameEn:"Grand Marnier",aliases:["เหล้ากรองต์มานิเย","เหล้ากรองด์มาร์นิเยร์"]}
];
const coreDb={ingredients:coreItems};
const resolveCore=new Function("norm","parseName","forced","db","REBEL_INGREDIENT_DICTIONARY","window","$","persist",
  app.slice(termsStart,shownStart)+";return resolve;")(
    normCore,coreHelpers.parseName,coreHelpers.forced,coreDb,[],{},()=>null,()=>{}
  );
for(const [source,canonical] of [
  ["น้ำตาลทรายขาว","Granulated Sugar"],["น้ำตาลมะพร้าว","Coconut Sugar"],
  ["หัวกะทิ","Coconut Cream"],["หางกะทิ","Coconut Milk"],
  ["น้ำใบเตย","Pandan Juice"],["สีผสมอาหาร","Food Coloring"],
  ["นมเย็น","Whole Milk"],["น้ำเย็นจัด","Water"],
  ["เนยจืดนิ่ม","Unsalted Butter"],["เนยจืดสำหรับรีด","Unsalted Butter"],
  ["เนยจืด สำหรับทาพิมพ์","Unsalted Butter"],
  ["แป้งข้าวโพด","Cornstarch"],["แป้งสาลี","Wheat Flour"],
  ["กลิ่นวนิลา","Vanilla Extract"],["เหล้ากรองต์มานิเย","Grand Marnier"],
  ["เนื้อมะพร้าวหั่นเต๋า","Coconut"],["Vanilla bean","Vanilla Bean"],["Dark Chocolate","Dark Chocolate"],["1% fine sea salt flakes","Flaky Sea Salt"]
]){
  const match=resolveCore(source);
  assert.equal(match?.name,canonical,"Shared Library resolver must map "+source+" to "+canonical);
}
assert.equal(coreHelpers.parseName("หัวกะทิ").note[0],"Thick coconut cream (first extraction)");
assert.equal(coreHelpers.parseName("หางกะทิ").note[0],"Thin coconut milk (second extraction)");
assert.equal(coreHelpers.parseName("Dark Chocolate 70%").base,"Dark Chocolate 70%");
assert.deepEqual(coreHelpers.parseName("Dark Chocolate 70%").note,[]);
assert.equal(resolveCore("Dark Chocolate 70%"),null,"A 70% chocolate must not be priced as generic dark chocolate.");
const variantDb={ingredients:[...coreItems,{id:"dark-chocolate-70",name:"Dark Chocolate 70%",nameTh:"ดาร์กช็อกโกแลต 70%",nameEn:"Dark Chocolate 70%"}]};
const resolveVariantCore=new Function("norm","parseName","forced","db","REBEL_INGREDIENT_DICTIONARY","window","$","persist",app.slice(termsStart,shownStart)+";return resolve;")(normCore,coreHelpers.parseName,coreHelpers.forced,variantDb,[],{},()=>null,()=>{});
assert.equal(resolveVariantCore("Dark Chocolate 70%")?.id,"dark-chocolate-70","A percentage variant may match only the same Library variant.");
assert.ok(coreHelpers.parseName("นมเย็น").note.includes("Cold"));
assert.ok(coreHelpers.parseName("น้ำเย็นจัด").note.includes("Ice-cold"));
assert.ok(coreHelpers.parseName("เนยจืดนิ่ม").note.includes("Softened"));
assert.ok(coreHelpers.parseName("เนยจืดสำหรับรีด").note.includes("For lamination"));
assert.ok(coreHelpers.parseName("เนยจืด สำหรับทาพิมพ์").note.includes("For greasing pan"));
assert.ok(coreHelpers.parseName("เนื้อมะพร้าวหั่นเต๋า").note.includes("Diced"),"Thai diced preparation is separated from Coconut identity");
assert.ok(app.includes('["coconut","มะพร้าว","Coconut","nuts_seeds"'),"Coconut must exist as a seeded Library ingredient");
assert.ok(app.includes(`value="alternative:'+optionIndex+'">เลือก `),
  "Review must offer each alternative as a separately selectable ingredient.");
assert.ok(app.includes('choice.indexOf("alternative-lib:")===0'),
  "Review must allow a generic wheat-flour alternative to be mapped to a specific flour Library item.");
assert.ok(app.includes('choice.indexOf("alternative-new:")===0'),
  "A genuinely new alternative can be added only by explicit user choice.");
for(const id of ["wheat_flour","coconut_sugar","coconut_milk","pandan_juice","grand_marnier"]){
  assert.ok(app.includes('["'+id+'"'),"Missing seeded default Library ingredient "+id);
}
console.log("PASS: independent Thai alternative matching, coconut milk types, cold modifiers, butter preparation notes, and new default Library coverage.");

const reviewStart=app.indexOf("renderSmartImportReview=function(){",230000);
const reviewEnd=app.indexOf("\n  applySmartImportReview=function(){",reviewStart);
assert.ok(reviewStart>=0&&reviewEnd>reviewStart,"Alternative review renderer must exist.");
const reviewList={innerHTML:""},reviewPreview={innerHTML:"",hidden:false};
const reviewPending=[{
  name:"หัวกะทิ หรือ หางกะทิ",choiceType:"one-of",alternatives:["หัวกะทิ","หางกะทิ"],used:200,usageUnit:"g",
  alternativeDetails:[
    {source:"หัวกะทิ",name:"หัวกะทิเข้มข้น",ingredientId:"coconut-cream",preparationNote:"Thick coconut cream (first extraction)"},
    {source:"หางกะทิ",name:"กะทิ",ingredientId:"coconut",preparationNote:"Thin coconut milk (second extraction)"}
  ]
}];
const reviewDb={ingredients:[{id:"coconut",name:"Coconut Milk",nameTh:"กะทิ",nameEn:"Coconut Milk"},{id:"coconut-cream",name:"Coconut Cream",nameTh:"หัวกะทิเข้มข้น",nameEn:"Coconut Cream"}]};
const escapeHtml=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const reviewDisplayName=item=>item.nameTh||item.name;
const reviewRenderer=new Function("$","pendingSmartIngredients","db","window","esc","displayName","pendingSmartRecipeContent",
  "let renderSmartImportReview;"+app.slice(reviewStart,reviewEnd)+";return renderSmartImportReview;")(
    id=>id==="smartImportReviewList"?reviewList:reviewPreview,
     reviewPending,reviewDb,{},escapeHtml,reviewDisplayName,{});
reviewRenderer();
assert.ok(reviewList.innerHTML.includes('value="alternative:0"')&&reviewList.innerHTML.includes('value="alternative:1"'),
  "Each alternative must have its own selectable review option.");
assert.ok(reviewList.innerHTML.includes("หัวกะทิ (Thick coconut cream")&&reviewList.innerHTML.includes("หางกะทิ (Thin coconut milk"),
  "Alternatives that map to the same Library item must retain their distinct preparation notes.");

const applyStart=app.indexOf("applySmartImportReview=function(){",reviewStart);
const applyEnd=app.indexOf("\n  // Mark manually created Library records",applyStart);
assert.ok(applyStart>=0&&applyEnd>applyStart,"Alternative apply handler must exist.");
function runAlternativeApply(selection){
  const selected={dataset:{smartIndex:"0"},value:selection},added=[];
  const elements={
    smartImportReviewList:{querySelectorAll:()=>[selected]},
    ingredientRows:{rows:[],set innerHTML(value){this._html=value;}},
    rName:{value:""},rYield:{value:"12"},rInstructions:{value:""},rNotes:{value:""},
    rProductionDetails:{value:""},rWebsite:{value:""},rYoutube:{value:""}
  };
  const rbUiFakeDb={ingredients:reviewDb.ingredients.map(x=>({...x}))};
  const rbUiFakeWindow={rbIngredientClassify:()=>"dairy"};
  const applyFn=new Function("$","pendingSmartIngredients","db","displayName","norm","recipeNameMatch","uid","window",
    "addIngredientRow","persist","renderLibrary","calculate","closeSmartImport","queueRecipeDraftSave","alert","confirm","rbAppendUniqueAlias",
    "let pendingSmartRecipeContent={};"+app.slice(applyStart,applyEnd)+";return applySmartImportReview;")(
      id=>elements[id]||null,reviewPending,rbUiFakeDb,reviewDisplayName,normCore,
      name=>rbUiFakeDb.ingredients.find(x=>normCore(x.name)===normCore(name)),()=>"test-new-id",rbUiFakeWindow,
       item=>{if(item&&item.name)added.push(item);},()=>{},()=>{},()=>{},()=>{},()=>{},()=>{},()=>true,(lib,alias)=>{lib.aliases=Array.isArray(lib.aliases)?lib.aliases:[];if(!lib.aliases.includes(alias))lib.aliases.push(alias);});
  applyFn();
  return added[0];
}
const selectedTail=runAlternativeApply("alternative:1");
assert.equal(selectedTail.name,"กะทิ");
assert.equal(selectedTail.ingredientId,"coconut");
assert.equal(selectedTail.preparationNote,"Thin coconut milk (second extraction)");
assert.equal(selectedTail.choiceType,"");
const keptChoice=runAlternativeApply("recipe");
assert.equal(keptChoice.choiceType,"one-of");
assert.deepEqual(keptChoice.alternatives,["หัวกะทิ","หางกะทิ"]);
assert.ok(Array.isArray(keptChoice.alternativeDetails)&&keptChoice.alternativeDetails.length===2,
  "Keeping the original choice must preserve its alternative metadata.");
console.log("PASS: alternative review rendering, explicit option selection, distinct coconut-milk notes, and recipe-only choice preservation.");


const thaiAlternativesNoSpace=parse(["Thai choice","Ingredients","100 g น้ำใบเตยหรือสีผสมอาหาร"].join("\n"));
assert.equal(thaiAlternativesNoSpace.ingredients.length,1);
assert.equal(thaiAlternativesNoSpace.ingredients[0].choiceType,"one-of","Thai alternatives must split even without spaces around หรือ.");
assert.deepEqual(thaiAlternativesNoSpace.ingredients[0].alternatives,["น้ำใบเตย","สีผสมอาหาร"]);
const stepByStep=parse(["Instruction heading","Ingredients","100 g flour","Step by step instruction","Mix the batter.","Bake until golden."].join("\n"));
assert.equal(stepByStep.ingredients.length,1,"Step by step instruction must never become an ingredient.");
assert.match(stepByStep.instructions,/Mix the batter/);
assert.match(stepByStep.instructions,/Bake until golden/);
const compoundFilling=parse(["Compound filling","Ingredients","150 g ไส้ฝอยทองกรอบ ผสมแป้ง"].join("\n"));
assert.equal(compoundFilling.ingredients.length,1);
assert.match(compoundFilling.ingredients[0].name,/ไส้ฝอยทองกรอบ ผสมแป้ง/,"Prepared compound fillings must retain their full identity.");
console.log("PASS: Thai alternative syntax, step-by-step method heading, and compound filling preservation.");

const mixedName=parse([
  "Mixed language flour test","Ingredients",
  "180 g แป้งอเนกประสงค์ (All purpose flour)",
  "90 g น้ำตาลทราย + 90 g น้ำตาลโตนด",
  "น้ำตาลทรายแดงไม่ขัดสี 45 g",
  "Black sesame seed 12 g"
].join("\n"));
assert.equal(mixedName.ingredients.length,5,"Mixed-language and plus-separated ingredient lines must remain parseable.");
assert.match(mixedName.ingredients[0].name,/แป้งอเนกประสงค์/);
assert.match(mixedName.ingredients[0].name,/All purpose flour/,"Parenthetical English alias must not be discarded.");
assert.deepEqual(mixedName.ingredients.slice(1,3).map(x=>x.name),["น้ำตาลทราย","น้ำตาลโตนด"]);
assert.deepEqual(mixedName.ingredients.slice(1,3).map(x=>x.used),[90,90]);
assert.equal(mixedName.ingredients[1].usageUnit,"g");
assert.equal(mixedName.ingredients[2].usageUnit,"g");
assert.equal(mixedName.ingredients[4].name,"Black sesame seed");
console.log("PASS: bilingual parenthetical names and mixed-language / plus-separated ingredient rows.");


const secondBlindBatch=parse([
  "Another recipe from a different author",
  "สูตรโดย: Chef Test",
  "Ingredients",
  "100 g butter และ 50 g mascarpone cheese",
  "2% cocoa powder",
  "1% fine sea salt flakes",
  "80 g น้ำตาลมะพร้าว ตรามิตรผล",
  "120 g เนยจืดคุณภาพสูง",
  "2 g Lime zest",
  "150 g กะทิหัวเข้มข้น",
  "Method",
  "1. Preheat the oven to 170°C.",
  "2. Cream the butter and sugar until pale.",
  "3. Add mascarpone cheese and mix until smooth.",
  "4. Fold in the dry ingredients.",
  "5. Bake until the center is set."
].join("\n"));
assert.equal(secondBlindBatch.sourceCredit,"Chef Test","Thai สูตรโดย metadata must be stored as recipe credit, not an ingredient.");
assert.equal(secondBlindBatch.ingredients.length,8,"Connector, percentage and qualified ingredient rows must all be parsed.");
assert.deepEqual(secondBlindBatch.ingredients.slice(0,2).map(x=>x.name),["butter","mascarpone cheese"],"และ must split two separately measured ingredients.");
assert.deepEqual(secondBlindBatch.ingredients.slice(0,2).map(x=>x.used),[100,50]);
assert.equal(secondBlindBatch.ingredients[2].usageUnit,"%","Percentage quantities must be recognized as a unit.");
assert.match(secondBlindBatch.ingredients[4].name,/น้ำตาลมะพร้าว/);
assert.match(secondBlindBatch.ingredients[5].name,/เนยจืดคุณภาพสูง/);
assert.match(secondBlindBatch.ingredients[6].name,/Lime zest/i);
assert.match(secondBlindBatch.ingredients[7].name,/กะทิหัวเข้มข้น/);
assert.match(secondBlindBatch.instructions,/Preheat the oven/,"Numbered English method steps must be recognized.");
assert.match(secondBlindBatch.instructions,/Bake until the center is set/);
console.log("PASS: Thai author credit, measured 'and/และ' connector splitting, percentage quantities, qualified ingredients, and numbered method steps.");
const parentheticalMeasure=parse([
  "Parenthetical quantity note","Ingredients",
  "46 g milk (26 g + 20 g)",
  "100 g butter and 50 g mascarpone cheese"
].join("\n"));
assert.equal(parentheticalMeasure.ingredients.length,3,
  "A plus sign inside parentheses is a quantity note, while measured top-level connectors split ingredients.");
assert.deepEqual(parentheticalMeasure.ingredients.map(x=>x.name),["milk","butter","mascarpone cheese"]);
assert.deepEqual(parentheticalMeasure.ingredients.map(x=>x.used),[46,100,50]);
console.log("PASS: parenthetical quantity notes remain one ingredient; measured top-level connectors split safely.");


/* 10.4.63 regression: the real Import wrapper must split measured ampersand rows,
   retain percentage amounts, and ignore connectors inside parenthetical notes. */
const patchedParse=parse;
assert.ok(app.includes("sourceConnectorBefore=index?pair.connector"),"The active parser must retain the source connector for a split pair.");
const connectorRegression=patchedParse([
  "Connector regression","Ingredients",
  "100 g butter & 50 g mascarpone cheese",
  "Flour 50% & Almond Flour 50%",
  "46 g milk (26 g + 20 g)",
  "100 g brown sugar + 100 g coconut sugar",
  "Method","Mix the ingredients.","Bake until set."
].join("\n"));
assert.equal(connectorRegression.ingredients.length,7,
  "Ampersand, percent, plus, and parenthetical quantities must produce seven ingredients.");
assert.deepEqual(connectorRegression.ingredients.map(x=>x.name),
  ["butter","mascarpone cheese","Flour","Almond","milk","brown sugar","coconut sugar"]);
assert.deepEqual(connectorRegression.ingredients.map(x=>x.used),
  [100,50,50,50,46,100,100]);
assert.ok(connectorRegression.ingredients.filter(x=>["butter","mascarpone cheese","Flour","Almond Flour","brown sugar","coconut sugar"].includes(x.name)).every(x=>x.reviewRequired));
assert.deepEqual(connectorRegression.ingredients.slice(2,4).map(x=>x.usageUnit),["%","%"]);
assert.match(connectorRegression.instructions,/Mix the ingredients/);
assert.match(connectorRegression.instructions,/Bake until set/);
const partlyMeasured=patchedParse(["Mixed quantity connector","Ingredients","100 g flour & sugar"].join("\n"));
assert.deepEqual(partlyMeasured.ingredients.map(x=>x.name),["flour","sugar"]);
assert.equal(partlyMeasured.ingredients[1].used,"");
assert.ok(partlyMeasured.ingredients.every(x=>x.reviewRequired));
console.log("PASS: active Smart Import parser splits measured connector rows and preserves parenthetical quantities.");
const frenchEntremet=patchedParse([
  "Entremets vanille","Crémeux vanille","Ingrédients",
  "1g de gélatine (6g d'eau)","220g de crème liquide (80g à chauffer + 140g froide)",
  "50g de chocolat blanc","1/2 gousse de vanille","Biscuit caramel",
  "20g de sucre pour faire un caramel liquide (+10g d'eau chaude à la fin)",
  "2 oeufs","75g de sucre en poudre","55g de farine","1 pincée de levure chimique",
  "Caramel beurre salé","40g de crème liquide","1/2 gousse de vanille","10g de glucose",
  "80g de sucre en poudre","60g de beurre","2g de fleur de sel","Dacquoise noisettes",
  "70g de poudre de noisettes torréfiées","70g de sucre glace","10g de farine",
  "110g de blancs d'oeufs","40g de sucre en poudre","Croustillant speculoos",
  "50g de speculoos émiettés","10g de pâte de noisettes","10g de beurre de cacao fondu",
  "45g de praliné noisettes","15g de feuilletine ou crêpes dentelle",
  "Préparation","Faire le crémeux. Réserver au froid."
].join("\n"));
assert.equal(frenchEntremet.ingredients.length,25,"Three-day French entremet retains every ingredient");
assert.deepEqual(frenchEntremet.components.map(x=>x.title),["Crémeux vanille","Biscuit caramel","Caramel beurre salé","Dacquoise noisettes","Croustillant speculoos"]);
assert.ok(!frenchEntremet.ingredients.some(x=>/Crémeux vanille|Croustillant speculoos/.test(x.name)),"French components never leak into ingredients");
assert.equal(frenchEntremet.ingredients.find(x=>x.name==="Vanilla Bean")?.used,0.5,"Half gousse de vanille becomes half Vanilla Bean");
assert.equal(frenchEntremet.ingredients.find(x=>x.name==="oeufs")?.usageUnit,"pcs");
assert.equal(frenchEntremet.ingredients.find(x=>x.name==="levure chimique")?.usageUnit,"pinch");
assert.deepEqual(frenchEntremet.ingredients.at(-1).alternatives,["feuilletine","crêpes dentelle"]);
assert.match(frenchEntremet.ingredients.find(x=>x.name==="sucre").preparationNote,/Purpose:/);
assert.match(frenchEntremet.instructions,/Faire le crémeux/);

const thaiOddTranslation=patchedParse([
  "เค้กมะพร้าวสามวัน","ส่วนที่ 1: เค้ก","ส่วนผสม",
  "แป้งเค้ก 180 กรัม และ น้ำตาลมะพร้าว 90 กรัม",
  "100 กรัม เนื้อมะพร้าวหั่นเต๋า","Vanilla bean 1/2 ฝัก",
  "กะทิ 200 มล. + น้ำมะพร้าว 80 มล.","Method","ผสมทุกอย่าง"
].join("\n"));
assert.deepEqual(thaiOddTranslation.components.map(x=>x.title),["เค้ก"]);
assert.equal(thaiOddTranslation.ingredients.length,6);
assert.equal(thaiOddTranslation.ingredients.find(x=>x.name==="Vanilla bean")?.used,0.5);
assert.equal(thaiOddTranslation.ingredients.find(x=>x.name==="เนื้อมะพร้าวหั่นเต๋า")?.used,100);
assert.ok(thaiOddTranslation.ingredients.filter(x=>x.sourceGroupText).length>=4,"Thai connector source phrases must remain visible");
assert.ok(thaiOddTranslation.ingredients.find(x=>x.name==="แป้งเค้ก").sourceText.includes("และ"),"Original connector text must persist on the saved ingredient row");
assert.ok(app.includes("tr.dataset.preparationNote=v.preparationNote||'';"),"Preparation notes must persist in recipe rows");
assert.ok(app.includes("if(selected==='')units.unshift('')"),"Unmeasured ingredients must have a blank unit option");

const threeDayCroissant=patchedParse([
  "Three-day French Croissants","Day 1","Détrempe","Ingrédients",
  "500 g bread flour","270 g cold whole milk","55 g sugar","10 g instant yeast",
  "11 g salt","40 g soft butter","Beurrage","280 g European butter 82%",
  "Day 2","Lamination","Lock in the butter and fold twice.",
  "Day 3","Shape and proof the croissants.","Egg wash","1 egg + 1 tablespoon cream",
  "Preparation","Brush and bake until golden."
].join("\n"));
assert.deepEqual(threeDayCroissant.components.map(x=>x.title),["Détrempe","Beurrage","Egg wash"]);
assert.equal(threeDayCroissant.ingredients.length,9);
assert.ok(!threeDayCroissant.ingredients.some(x=>/détrempe|Beurrage/i.test(x.name)));
assert.match(threeDayCroissant.instructions,/Lock in the butter/);
assert.match(threeDayCroissant.instructions,/Brush and bake/);

const nameFirstParallel=patchedParse(["Sugar mix","Ingredients","น้ำตาลทราย + น้ำตาลโตนด 50 g + 30 g"].join("\n"));
assert.deepEqual(nameFirstParallel.ingredients.map(x=>x.used),[50,30]);
assert.ok(nameFirstParallel.ingredients.every(x=>x.reviewRequired&&x.sourceGroupText.includes("+")));

const unmeasuredJoin=patchedParse(["Simple","Ingredients","Flour & Sugar","Butter and Mascarpone","Method","Mix and fold."].join("\n"));
assert.deepEqual(unmeasuredJoin.ingredients.map(x=>x.name),["Flour","Sugar","Butter","Mascarpone"]);
assert.ok(unmeasuredJoin.ingredients.every(x=>x.reviewRequired&&x.usageUnit===""));

const percentageIdentity=patchedParse(["Chocolate","Ingredients","Dark Chocolate 70%","Dark Chocolate 70% 100 g","Flour 50%"].join("\n"));
assert.equal(percentageIdentity.ingredients[0].used,"");
assert.equal(percentageIdentity.ingredients[1].used,100);
assert.equal(percentageIdentity.ingredients[2].usageUnit,"%");

const unsupportedUnit=patchedParse(["Odd units","Ingredients","1 bunch fresh thyme"].join("\n"));
assert.equal(unsupportedUnit.ingredients.length,1,"Unsupported quantity rows must be retained for manual review");
assert.equal(unsupportedUnit.ingredients[0].sourceOriginalText,"1 bunch fresh thyme");
assert.ok(unsupportedUnit.ingredients[0].reviewRequired);
const unsupportedComponent=patchedParse(["Danish Pastry","Ingredients","Cheese filling","half an 8-ounce package cream cheese","1/2 cup cottage cheese or ricotta cheese"].join("\n"));
assert.equal(unsupportedComponent.components[0].title,"Cheese filling");
assert.ok(unsupportedComponent.ingredients.every(x=>x.groupName==="Cheese filling"),"Unsupported amount formats must retain their Component association");
const numberedMethod=patchedParse(["Honey cake","Ingredients","1 egg","Method 1-8:","1. Prepare the pan.","2. Mix the batter."].join("\n"));
assert.equal(numberedMethod.ingredients.length,1,"Numbered Method steps must never be recovered as ingredients");
assert.match(numberedMethod.instructions,/1\. Prepare the pan/);
assert.ok(app.includes('class="smart-review-source"'),"Smart Import review must display the original connected source line");
console.log("PASS: French and Thai 3-day recipes, complex units, component grouping, connector provenance, percentage identity, and unknown-unit recovery.");


/* 10.4.69: a successful Library match must remain selected even when the
   source line was split from a connector and is flagged for review. */
const activeReviewStart=app.indexOf("A connector requires checking the split");
assert.ok(activeReviewStart>=0,"The live Smart Import renderer must explicitly preserve matched connector rows.");
const activeReview=app.slice(activeReviewStart,activeReviewStart+900);
assert.ok(activeReview.includes('value="matched" selected'),"Matched connector rows must default to their actual Library match.");
assert.ok(!activeReview.includes("matched&&!item.reviewRequired"),"Connector review flags must not silently switch a valid Library match to recipe-only.");
assert.ok(app.includes("แยกจากรายการเชื่อมแล้ว และพบวัตถุดิบใน Library"),"The review UI must distinguish a matched connector row from an unmatched one.");
console.log("PASS: connector-split ingredients retain their matched Library selection in the actual review UI.");


/* 10.4.70: the shared French alias normalizer must use real Unicode and whitespace rules. */
assert.ok(app.includes('replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^\\p{L}\\p{N}%]+/gu," ").trim().replace(/\\s+/g," ")'),
  "French accents and multilingual ingredient tokens must normalize consistently.");

/* 10.4.74: test the exact final runtime parser, not a detached parser helper. */
for (const [label,source,expectedNames,expectedQty,expectedUnits,connector] of [
  ["plus compact","น้ำตาล+น้ำตาลโตนด 50+50",["น้ำตาล","น้ำตาลโตนด"],[50,50],["",""],"+"],
  ["ampersand compact","น้ำตาล & น้ำตาลโตนด 50+50",["น้ำตาล","น้ำตาลโตนด"],[50,50],["",""],"&"],
  ["English and","น้ำตาล and น้ำตาลโตนด 50+50",["น้ำตาล","น้ำตาลโตนด"],[50,50],["",""],"and"],
  ["Thai และ","น้ำตาลและน้ำตาลโตนด 50+50",["น้ำตาล","น้ำตาลโตนด"],[50,50],["",""],"และ"],
  ["units compact","น้ำตาล+น้ำตาลโตนด 50g+50g",["น้ำตาล","น้ำตาลโตนด"],[50,50],["g","g"],"+"],
  ["shared trailing unit","น้ำตาล+น้ำตาลโตนด 50+50 g",["น้ำตาล","น้ำตาลโตนด"],[50,50],["g","g"],"+"],
  ["separate rows","น้ำตาล 50g & น้ำตาลโตนด 50g",["น้ำตาล","น้ำตาลโตนด"],[50,50],["g","g"],"&"]
]) {
  const parsed=patchedParse(["Pair test","Ingredients",source,"Method","Mix."].join("\n"));
  assert.deepEqual(parsed.ingredients.map(x=>x.name),expectedNames,label+" must produce exactly two canonical ingredient names.");
  assert.deepEqual(parsed.ingredients.map(x=>x.used),expectedQty,label+" must preserve each quantity.");
  assert.deepEqual(parsed.ingredients.map(x=>x.usageUnit),expectedUnits,label+" must preserve or leave blank the source units.");
  assert.ok(parsed.ingredients.every(x=>x.reviewRequired),label+" must flag the split for review.");
  assert.ok(parsed.ingredients.every(x=>x.sourceText===source),label+" must preserve the exact original source line.");
  assert.equal(parsed.ingredients[1].sourceConnectorBefore,connector,label+" must retain the actual connector.");
  assert.ok(!parsed.ingredients.some(x=>/^(?:50|100)$/.test(x.name)),label+" must never create a quantity as an ingredient.");
}
const oneSharedQuantity=patchedParse(["Combined ingredient","Ingredients","น้ำตาล & น้ำตาลโตนด 100 g"].join("\n"));
assert.equal(oneSharedQuantity.ingredients.length,1,"A single combined quantity must not be guessed into two separate quantities.");
assert.equal(oneSharedQuantity.ingredients[0].name,"น้ำตาล & น้ำตาลโตนด");
assert.equal(oneSharedQuantity.ingredients[0].used,100);
assert.ok(oneSharedQuantity.ingredients[0].reviewRequired);
const eggAndCream=patchedParse(["Egg wash","Ingredients","1 egg + 1 tablespoon cream"].join("\n"));
assert.deepEqual(eggAndCream.ingredients.map(x=>x.name),["egg","cream"]);
assert.deepEqual(eggAndCream.ingredients.map(x=>x.usageUnit),["pcs","tbsp"],
  "An unmarked countable item must retain its own count unit, not inherit the neighbouring volume unit.");
const tightThaiMix=patchedParse(["Egg wash","Ingredients","ไข่ไก่1 ฟองผสมน้ำหรือ นม1 ช้อนโต๊ะ","สีผสมอาหาร 1 หยด"].join("\n"));
assert.deepEqual(tightThaiMix.ingredients.map(x=>x.name),["ไข่ไก่","น้ำหรือ นม","สีผสมอาหาร"]);
assert.deepEqual(tightThaiMix.ingredients.map(x=>x.used),[1,1,1]);
assert.deepEqual(tightThaiMix.ingredients.map(x=>x.usageUnit),["pcs","tbsp","drops"],
  "A no-space Thai ผสม connector must split two measured items without splitting สีผสมอาหาร.");
assert.ok(!patchedParse(["Method","Mix sugar and butter 50+50."].join("\n")).ingredients.some(x=>x.name==="Mix sugar"));
assert.ok(patchedParse(["Bilingual","Ingredients","แป้งอเนกประสงค์ (All purpose flour) 100 g"].join("\n")).ingredients[0].name.includes("(All purpose flour)"));
assert.ok(app.includes('["palm_sugar","น้ำตาลโตนด","Palm Sugar","sweeteners"'),"Palm Sugar must remain a distinct default Library item.");
assert.ok(app.includes('"sea salt flake"'),"Singular Sea Salt Flake must be a Library alias.");
const finalReviewStart=app.lastIndexOf("function renderSmartImportReview()");
const finalApplyStart=app.lastIndexOf("function applySmartImportReview()");
const finalReview=app.slice(finalReviewStart,finalApplyStart);
assert.ok(finalReview.includes('type="hidden" data-smart-index')&&finalReview.includes('value="matched"'),
  "The actual final review renderer must keep successful matches selected.");
assert.ok(finalReview.includes("smart-auto-match"),"The actual review must visibly show the matched Library item.");
console.log("PASS: actual runtime parser handles +, &, and, Thai และ, compact quantities, shared units, countable units, and safe ambiguous-line retention.");



/* 10.4.75: chocolate strength is ingredient identity; baker's percentage is quantity. */
const percentIdentity75=parse([
  "Chocolate percentage distinction","Ingredients",
  "Dark Chocolate 70%",
  "Dark Chocolate 70% 100 g",
  "70% Milk Chocolate 50 g",
  "Flour 50%",
  "Cocoa powder 2.5%",
  "Method","Mix and temper."
].join("\n"));
assert.deepEqual(percentIdentity75.ingredients.map(x=>x.name),
  ["Dark Chocolate 70%","Dark Chocolate 70%","70% Milk Chocolate","Flour","Cocoa powder"]);
assert.equal(percentIdentity75.ingredients[0].used,"","A standalone chocolate strength must remain part of the name, not quantity.");
assert.equal(percentIdentity75.ingredients[1].used,100);
assert.equal(percentIdentity75.ingredients[2].used,50);
assert.deepEqual(percentIdentity75.ingredients.slice(3).map(x=>x.used),[50,2.5]);
assert.deepEqual(percentIdentity75.ingredients.slice(3).map(x=>x.usageUnit),["%","%"]);
assert.equal(percentIdentity75.rawSource.includes("Dark Chocolate 70%"),true);
console.log("PASS: chocolate strength percentages stay in ingredient identity while baker's percentages remain quantities.");

/* Synthetic seven-component fixture: unrelated layer names and generic ingredients. */
const sevenLayer=parse([
  "Seven Layer Citrus Entremet",
  "Original recipe: Test Kitchen",
  "Composition",
  "Seven distinct components assembled into one dessert.",
  "Layer 1: Vanilla Sponge",
  "Ingredients",
  "120 g cake flour",
  "Method",
  "Whisk the eggs and sugar until ribbon stage.",
  "Layer 2: Almond Crunch",
  "Ingredients",
  "80 g almond meal",
  "Method",
  "Fold the toasted nuts through the crisp base.",
  "Layer 3: Berry Insert",
  "Ingredients",
  "100 g raspberry puree",
  "Method",
  "Cook the berry puree and set the insert.",
  "Layer 4: Citrus Jelly",
  "Ingredients",
  "150 g orange juice",
  "Method",
  "Heat the juice and set the jelly.",
  "Layer 5: Chocolate Cremeux",
  "Ingredients",
  "100 g dark chocolate",
  "Method",
  "Cook the cremeux and chill.",
  "Layer 6: Vanilla Mousse",
  "Ingredients",
  "200 g heavy cream",
  "Method",
  "Fold the whipped cream into the mousse.",
  "Layer 7: Neutral Glaze",
  "Ingredients",
  "120 g white chocolate",
  "Method",
  "Blend the glaze and pour over the frozen dessert.",
  "Decoration",
  "Ingredients",
  "12 pieces toasted hazelnuts",
  "Optional Ingredients",
  "Ingredients",
  "2 g lemon extract"
].join("\n"));
assert.deepEqual(sevenLayer.components.map(x=>x.title),[
  "Vanilla Sponge", "Almond Crunch", "Berry Insert", "Citrus Jelly",
  "Chocolate Cremeux", "Vanilla Mousse", "Neutral Glaze", "Decoration", "Optional Ingredients"
],"All seven generated component names plus Decoration and Optional Ingredients must be preserved.");
assert.equal(sevenLayer.ingredients.length,9,"Every generated measured ingredient must be retained.");
assert.ok(!sevenLayer.ingredients.some(x=>/Test Kitchen|Composition|Seven distinct components/.test(x.name)),
  "Recipe credit and Composition overview must never become ingredients.");
for(const step of [
  "Whisk the eggs and sugar until ribbon stage.",
  "Fold the toasted nuts through the crisp base.",
  "Cook the berry puree and set the insert.",
  "Heat the juice and set the jelly.",
  "Cook the cremeux and chill.",
  "Fold the whipped cream into the mousse.",
  "Blend the glaze and pour over the frozen dessert."
])assert.ok(sevenLayer.instructions.includes(step),"Missing generated method step: "+step);
assert.equal(sevenLayer.rawSource.includes("Layer 1: Vanilla Sponge"),true,
  "The untouched generated source must remain available for audit.");
console.log("PASS: generated seven-component parser stress test preserves groups, metadata and all method steps.");



const a80=app.lastIndexOf("/* REBEL BAKER 10.4.80 · split shared-quantity compound ingredients without double-counting");
const e80=app.indexOf("\n})();",a80)+6;
assert.ok(a80>=0&&e80>a80,"Shared-quantity compound ingredient parser must exist");
parse=new Function("window","parseSmartRecipeContent",app.slice(a80,e80)+";return window.parseSmartRecipeContent;")(window,parse);
window.parseSmartRecipeContent=parse;
const a81=app.lastIndexOf("/* REBEL BAKER 10.4.81 · retain unquantified decoration ingredients as reviewable rows");
const e81=app.indexOf("\n})();",a81)+6;
assert.ok(a81>=0&&e81>a81,"The unquantified decoration ingredient extension must exist");
parse=new Function("window","parseSmartRecipeContent",app.slice(a81,e81)+";return window.parseSmartRecipeContent;")(window,parse);
window.parseSmartRecipeContent=parse;

/* Load the same final runtime fix bundle as index.html before testing final parser behavior. */
const testDocument={
  head:{appendChild(){}},
  createElement(){return {textContent:""};},
  querySelector(){return null;},
  getElementById(){return null;}
};
parse=new Function("window","document",smartFixes+";return window.parseSmartRecipeContent;")(window,testDocument);
window.parseSmartRecipeContent=parse;
/* Load the same final intelligence layer as index.html; do not test a partial parser. */
const parserTestDb={ingredients:[]};
parse=new Function("window","db",smartIntelligence+";return window.parseSmartRecipeContent;")(window,parserTestDb);
window.parseSmartRecipeContent=parse;

/* Synthetic multi-component acceptance fixture. Generated wording and generic ingredients only.
   Expected behavior is asserted by role and source order, not a user recipe's exact rows. */
const generatedLayerSource = [
  "Citrus Tea Cake",
  "[LAYER 1: Sponge]", "Ingredients", "180 g cake flour", "90 g caster sugar", "2 eggs",
  "Method", "Whisk the eggs and sugar until pale.", "Fold the flour into the mixture.",
  "[LAYER 2: Syrup]", "Ingredients", "60 ml water", "45 g honey",
  "Method", "Warm the water, dissolve the honey, then let it cool.",
  "[DECORATION & ASSEMBLY]", "Method", "Brush the sponge with syrup.", "Finish with toasted seeds."
].join("\n");
const generatedLayerResult = parse(generatedLayerSource);
assert.equal(generatedLayerResult.ingredients.length, 5, "Only the five declared measured rows are ingredients.");
assert.deepEqual(generatedLayerResult.components.map(x=>x.title).filter(Boolean).slice(0,2), ["Sponge", "Syrup"]);
for (const step of ["Whisk the eggs and sugar until pale.", "Fold the flour into the mixture.", "Warm the water, dissolve the honey, then let it cool.", "Brush the sponge with syrup.", "Finish with toasted seeds."]) {
  assert.ok(generatedLayerResult.instructions.includes(step), "Generated method clause was lost: "+step);
  assert.ok(!generatedLayerResult.ingredients.some(x=>String(x.sourceText||x.sourceOriginalText||"").includes(step)), "Method source leaked into ingredient rows: "+step);
}
console.log("PASS: generated multi-component source keeps ingredients and method roles distinct.");

/* 10.4.88 regression: Thai method prose without a Method heading or >> marker.
   Thai verbs do not create JavaScript ASCII word boundaries, so detect them explicitly. */
const caramelTowerMethod = [
  "เคี่ยวคาราเมลและขึ้นรูปหอคอย (จุดวัดใจที่สุด)",
  "เตรียมกรวยกระดาษแข็งทรงสูง หุ้มด้วยกระดาษไขทาเนยบางๆ"
];
const caramelTowerResult = parse(caramelTowerMethod.join("\n"));
for (const line of caramelTowerMethod) {
  assert.ok(caramelTowerResult.instructions.includes(line),
    "Unnumbered Thai method line must be recovered into Method: "+line);
}
assert.ok(!caramelTowerResult.ingredients.some(item =>
  /คาราเมลและขึ้นรูปหอคอย|กรวยกระดาษแข็งทรงสูง/.test(item.name) ||
  caramelTowerMethod.includes(String(item.sourceText||item.sourceOriginalText||"").trim()) ||
  caramelTowerMethod.includes(String(item.sourceGroupText||"").trim())),
  "Thai caramel tower method/equipment lines must not create ingredient review rows from their source text.");
const caramelTowerAfterIngredients = parse([
  "Ingredients", "Butter 100 g", "Sugar 80 g",
  ...caramelTowerMethod
].join("\n"));
assert.ok(caramelTowerAfterIngredients.instructions.includes(caramelTowerMethod[0]) &&
  caramelTowerAfterIngredients.instructions.includes(caramelTowerMethod[1]),
  "Thai caramel tower method lines after measured ingredients must be moved to Method.");
assert.ok(!caramelTowerAfterIngredients.ingredients.some(item =>
  /กรวยกระดาษแข็งทรงสูง|กระดาษไข|เตรียมกรวย/.test(item.name) ||
  /เตรียมกรวยกระดาษแข็งทรงสูง/.test(String(item.sourceOriginalText||"")) ||
  /เตรียมกรวยกระดาษแข็งทรงสูง/.test(String(item.sourceText||""))),
  "The Thai preparation line and every extracted fragment (paper cone, wax paper, butter coating) must be excluded from ingredient review.");
assert.ok(caramelTowerAfterIngredients.ingredients.every(item =>
  !caramelTowerMethod.includes(String(item.sourceText||item.sourceOriginalText||"").trim()) &&
  !caramelTowerMethod.includes(String(item.sourceGroupText||"").trim())),
  "No ingredient review row may be sourced from either Thai method line.");
assert.ok(caramelTowerAfterIngredients.ingredients.some(item => /Butter/i.test(item.name)) &&
  caramelTowerAfterIngredients.ingredients.some(item => /Sugar/i.test(item.name)),
  "Measured ingredients preceding Thai method lines must be preserved.");
const thaiMethodOnly = "ตีเนยกับน้ำตาลทรายแดงจนเข้ากัน ใส่แป้งนวดให้เป็นก้อน";
const thaiMethodResult = parse(thaiMethodOnly);
assert.ok(thaiMethodResult.instructions.includes(thaiMethodOnly),
  "A Thai method sentence beginning with ตี and containing ingredient names must be placed in Recipe Method.");
assert.ok(!thaiMethodResult.ingredients.some(x=>/ตีเนยกับน้ำตาลทรายแดง/.test(x.name)),
  "A Thai method sentence must not remain in the ingredient list.");
const thaiMethodWithIngredients = parse([
  "Ingredients",
  "Butter 100 g",
  "Brown sugar 80 g",
  "Flour 150 g",
  thaiMethodOnly
].join("\n"));
assert.ok(thaiMethodWithIngredients.instructions.includes(thaiMethodOnly),
  "Thai method text following a measured ingredient list must be recovered into Method.");
assert.ok(thaiMethodWithIngredients.ingredients.length>0,
  "Actual measured ingredients must remain intact when Thai Method text is separated.");

/* Generic nested-formula stress case: no recipe-specific ingredient names or amounts. */
const genericNested=parse([
  "Citrus Entremet",
  "[LAYER 1: Yuzu Insert]",
  "- Citrus Gel (ผงเจลาติน 8g + น้ำส้มยูซุ 45g + น้ำตาล 12g)",
  "- Almond Cream (ผงเจลาติน 8g + นมอัลมอนด์ 80g + น้ำตาล 8g)",
  "- Praline Layer (Almond paste 50g & Feuilletine 30g and Dark chocolate 60g)",
  "- Thai Sugar Blend (น้ำตาลทราย 10g และน้ำตาลโตนด 20g)",
  "- 72% Dark Chocolate 90g",
  "- 72% Dark Chocolate (single origin) 90g",
  "- Callebaut Dark Chocolate 70% 85g",
  "- แป้งอเนกประสงค์ (All-purpose flour) 100g",
  ">> วิธีทำ: Bloom gelatin, warm the juice and dissolve sugar.",
  "[LAYER 2: Almond Crunch]",
  "- Almond praline paste 55g + feuilletine 30g",
  ">> Method: Fold crisp feuilletine into praline.",
  "[DECORATION & ASSEMBLY]",
  "- Assemble the insert inside the mousse ring.",
  "- Glaze at 32°C and decorate."
].join("\n"));
for(const [name,amount] of [["ผงเจลาติน",8],["น้ำส้มยูซุ",45],["น้ำตาล",12],["72% Dark Chocolate",90],["72% Dark Chocolate (single origin)",90],["Callebaut Dark Chocolate 70%",85],["แป้งอเนกประสงค์ (All-purpose flour)",100],["Almond praline paste",55],["feuilletine",30],["Almond paste",50],["Feuilletine",30],["Dark chocolate",60],["น้ำตาลทราย",10],["น้ำตาลโตนด",20]]){
  assert.ok(genericNested.ingredients.some(x=>x.name===name&&Number(x.used)===amount),
    "Generic nested formula must extract "+name+" "+amount+" without recipe-specific rules.");
}
assert.deepEqual(genericNested.ingredients.filter(x=>x.name==="ผงเจลาติน").map(x=>x.subRecipeName),["Citrus Gel","Almond Cream"],"Duplicate ingredient names in separate subrecipes must keep their own subrecipe labels.");
assert.ok(genericNested.ingredients.some(x=>x.groupName==="Yuzu Insert"&&x.name==="ผงเจลาติน"),
  "Nested formula ingredients must remain attached to their parent component.");
assert.ok(genericNested.instructions.includes("Yuzu Insert\nBloom gelatin"),"The parent component title must precede its first Method instruction.");
assert.match(genericNested.instructions,/Bloom gelatin/);
assert.match(genericNested.instructions,/Assemble the insert inside the mousse ring/);
assert.match(genericNested.instructions,/^Yuzu Insert$/m,"The source component heading must remain with its method.");
assert.ok(!genericNested.ingredients.some(x=>/Assemble the insert|Glaze at 32/.test(x.name)),
  "Assembly directions must not leak into the ingredient list.");
console.log("PASS: generic nested formula and unrelated stress recipe.");
const sharedEnglish=parse([
  "English Praline Crunch","Ingredients",
  "- Oats and black sesame, coarsely ground 50g",
  "- Homemade Coconut & Almond Praline paste 60g",
  "Method","Fold the ingredients together."
].join("\n"));
assert.deepEqual(sharedEnglish.ingredients.slice(0,2).map(x=>x.name),["Oats","black sesame"],"English shared-quantity connectors must expose both ingredients.");
assert.ok(sharedEnglish.ingredients.slice(0,2).every(x=>x.used===""&&x.quantityNote.includes("50 g")&&x.preparationNote.includes("Coarsely ground")),"English shared quantity and preparation note must be retained without double-counting.");
assert.deepEqual(sharedEnglish.ingredients.slice(2,4).map(x=>x.name),["Coconut","Almond"],"English Homemade Coconut & Almond must expose both ingredient identities.");
const separateCountable=parse(["Countable Ingredient Test","Ingredients","- 2 eggs and caster sugar 100g"].join("\n"));
assert.deepEqual(separateCountable.ingredients.map(x=>x.name),["Egg","caster sugar"],"A leading countable egg amount and a trailing sugar amount must become two ingredients.");
assert.ok(Number(separateCountable.ingredients[0].used)===2&&separateCountable.ingredients[0].usageUnit==="pcs","The egg count must remain 2 pieces.");
assert.ok(Number(separateCountable.ingredients[1].used)===100&&separateCountable.ingredients[1].usageUnit==="g","The caster sugar amount must remain 100g.");
assert.ok(separateCountable.ingredients.every(x=>!(x.quantityNote||"").includes("ปริมาณรวม")),"Independent quantities must never be converted into a shared-quantity note.");
console.log("PASS: English shared-quantity compounds, shared preparation notes, and countable-unit guard.");

assert.ok(app.includes("tr.dataset.subRecipeName=v.subRecipeName||''"),"Nested subrecipe labels must survive row creation and draft restore.");
assert.ok(app.includes("subRecipeName:tr.dataset.subRecipeName||''"),"Nested subrecipe labels must be saved with recipe ingredients.");
assert.ok(app.includes("item.subRecipeName?'<small class=\"smart-review-group\">"),"Nested subrecipe labels must be visible during import review.");
assert.ok(app.includes("x.subRecipeName?'<small class=\"recipe-prep-note\">"),"Nested subrecipe labels must remain visible in the saved recipe.");


// Exercise the final browser-loaded Smart Import layer, not only the legacy parser.
const fixes = await readFile("smart-import-fixes.js", "utf8");
const rbUiFakeDocument = { createElement: () => ({ textContent: "" }), head: { appendChild() {} } };
new Function("window", "document", "db", "pendingSmartIngredients", fixes)(window, rbUiFakeDocument, { ingredients: [] }, []);
parse = window.parseSmartRecipeContent;
const proceduralStress = parse([
  "Seven Layer Citrus Entremet",
  "Layer 1: Yuzu Insert",
  "Ingredients",
  "45 g yuzu juice",
  "12 g caster sugar",
  "8 g gelatin",
  "Method",
  "Bloom gelatin in cold water.",
  "Warm the yuzu juice and dissolve the sugar.",
  "Pour into the insert mold and freeze for 4 hours.",
  "Layer 2: Almond Crunch",
  "Ingredients",
  "55 g almond praline paste",
  "30 g feuilletine",
  "Method",
  "Fold the feuilletine into the praline paste.",
  "Press into a thin layer and chill until firm.",
  "Layer 3: Chocolate Mousse",
  "Ingredients",
  "180 g dark chocolate",
  "240 g cream",
  "3 egg yolks",
  "Method",
  "Heat the cream to a simmer.",
  "Pour over chocolate and emulsify.",
  "Fold in whipped cream once the mixture cools.",
  "Decoration & Assembly",
  "Glaze at 32°C and decorate with chocolate shards.",
  "Assemble the frozen insert inside the mousse ring.",
  "Notes",
  "Store frozen and thaw before serving."
].join("\n"));
assert.equal(proceduralStress.ingredients.length, 8, "All measured ingredients across components must remain ingredients.");
assert.ok(proceduralStress.ingredients.every(x => !/Bloom gelatin|Warm the yuzu|Pour into the insert|Fold the feuilletine|Press into a thin layer|Heat the cream|Pour over chocolate|Fold in whipped cream|Glaze at 32|Assemble the frozen/.test(x.name)), "No procedural sentence may remain in ingredient rows.");
for (const method of ["Bloom gelatin", "Warm the yuzu juice", "Pour into the insert mold", "Fold the feuilletine", "Press into a thin layer", "Heat the cream", "Pour over chocolate", "Fold in whipped cream", "Glaze at 32°C", "Assemble the frozen insert"]) {
  assert.ok(proceduralStress.instructions.includes(method), "Method must be preserved: " + method);
}
assert.match(proceduralStress.notes, /Store frozen/);
const thaiProceduralStress = parse([
  "เค้กมะพร้าว",
  "ส่วนผสม",
  "แป้งเค้ก 180 กรัม",
  "น้ำตาลทราย 120 กรัม",
  "ไข่ไก่ 2 ฟอง",
  "กะทิ 150 มล.",
  "วิธีทำ",
  "ร่อนแป้งและพักไว้",
  "ตีไข่กับน้ำตาลจนขึ้นฟู",
  "เทกะทิลงไปแล้วคนให้เข้ากัน",
  "เทใส่พิมพ์และอบที่ 170°C 35 นาที"
].join("\n"));
assert.equal(thaiProceduralStress.ingredients.length, 4, "Thai procedural lines must not become ingredients.");
assert.match(thaiProceduralStress.instructions, /ร่อนแป้งและพักไว้/);
assert.match(thaiProceduralStress.instructions, /เทใส่พิมพ์และอบที่ 170°C/);
assert.ok(!thaiProceduralStress.ingredients.some(x => /ร่อนแป้ง|ตีไข่|เทกะทิ|เทใส่พิมพ์/.test(x.name)));
const noMethodHeadingStress = parse([
  "No Heading Cake",
  "Cake",
  "200 g flour",
  "150 g sugar",
  "2 eggs",
  "Preheat the oven to 175°C.",
  "Cream butter and sugar until pale.",
  "Add eggs one at a time.",
  "Bake for 30 minutes."
].join("\n"));
assert.equal(noMethodHeadingStress.ingredients.length, 3, "A component heading and following methods without a Method label must be separated.");
assert.match(noMethodHeadingStress.instructions, /Preheat the oven/);
assert.match(noMethodHeadingStress.instructions, /Bake for 30 minutes/);
assert.ok(!noMethodHeadingStress.ingredients.some(x => /Preheat|Cream butter|Add eggs|Bake for/.test(x.name)));




console.log("PASS: final Smart Import layer, generated multi-component, Thai method separation, and implicit-method stress tests.");



// Smart Import Library matching: bilingual-only records, exact ingredient forms,
// and parenthetical source translations must resolve without cross-matching.
const matcherAnchor = app.indexOf("// Smart Recipe: match both names, aliases and dictionary terms.");
const matcherStart = app.indexOf("  rebelSmartCandidates = function(name)", matcherAnchor);
const matcherEnd = app.indexOf("\n  findRebelSmartMatch = function(name)", matcherStart);
assert.ok(matcherStart >= 0 && matcherEnd > matcherStart, "The active Library matcher must be available for regression tests.");
const dictionaryStart = app.indexOf("const REBEL_INGREDIENT_DICTIONARY = [");
const dictionaryEnd = app.indexOf("\n];", dictionaryStart) + 3;
assert.ok(dictionaryStart >= 0 && dictionaryEnd > dictionaryStart, "The ingredient synonym dictionary must be available.");
const dictionary = new Function(app.slice(dictionaryStart, dictionaryEnd) + ";return REBEL_INGREDIENT_DICTIONARY;")();
const matcherSource = app.slice(matcherStart, matcherEnd);
const normalizeMatch = value => String(value || "").toLowerCase().normalize("NFKC").replace(/[.,()]/g, " ").replace(/\s+/g, " ").trim();
const dictionaryMatch = value => dictionary.find(entry => entry.terms.some(term => normalizeMatch(term) === normalizeMatch(value))) || null;
const matchTerms = item => [item.name, item.nameTh, item.nameEn, ...(item.aliases || [])].map(normalizeMatch).filter(Boolean);
const mockLibrary = { ingredients: [
  { id: "almond-th", name: "อัลมอนด์", nameTh: "อัลมอนด์", nameEn: "" },
  { id: "cream-th", name: "ครีม", nameTh: "ครีม", nameEn: "" },
  { id: "whipping-th", name: "วิปปิ้งครีม", nameTh: "วิปปิ้งครีม", nameEn: "" },
  { id: "honey-th", name: "น้ำผึ้ง", nameTh: "น้ำผึ้ง", nameEn: "Honey" },
  { id: "glucose-powder-th", name: "กลูโคสผง", nameTh: "กลูโคสผง", nameEn: "" },
  { id: "glucose-syrup-th", name: "กลูโคสไซรัป", nameTh: "กลูโคสไซรัป", nameEn: "" },
  { id: "sweet-wine-th", name: "ไวน์ขาวหวาน", nameTh: "ไวน์ขาวหวาน", nameEn: "" },
  { id: "apple-cider-th", name: "น้ำแอปเปิ้ลไซเดอร์", nameTh: "น้ำแอปเปิ้ลไซเดอร์", nameEn: "" },
  { id: "compound-praline", name: "พราลีนงาดำและเฮเซลนัต", nameTh: "พราลีนงาดำและเฮเซลนัต", nameEn: "" },
  { id: "hazelnut-th", name: "เฮเซลนัต", nameTh: "เฮเซลนัต", nameEn: "" }
]};
const testMatcher = new Function(
  "db", "rbTerms", "rbDictionaryMatch", "recognizeRebelIngredient",
  "rebelNormalize", "rebelIsGenericButter", "rebelIsButterTerm", "rebelIngredientMatchVariants",
  "let rebelSmartCandidates;\n" + matcherSource + "\nreturn rebelSmartCandidates;"
)(
  mockLibrary, matchTerms, dictionaryMatch,
  value => { const entry = dictionaryMatch(value); return entry ? { canonical: entry.name, aliases: entry.terms } : null; },
  normalizeMatch,
  value => ["butter", "เนย", "เนยสด"].includes(normalizeMatch(value)),
  value => /butter/.test(normalizeMatch(value)) || normalizeMatch(value).includes("เนย"),
  value => { const normalized = normalizeMatch(value); const aliases = { "วิปปิ้งครีมตี":"วิปปิ้งครีม", "น้ำผึ้งป่า":"น้ำผึ้ง", "wild honey":"honey", "forest honey":"honey" }; return [normalized, normalized.replace(/\b\d{1,3}\s*%/g, "").trim(), aliases[normalized] || ""].filter(Boolean); }
);
const assertSingleMatch = (query, id) => assert.deepEqual(testMatcher(query).map(item => item.id), [id], "Expected exact Library match for " + query);
assertSingleMatch("Almond", "almond-th");
assertSingleMatch("วิปปิ้งครีม", "whipping-th");
assertSingleMatch("Whipping Cream", "whipping-th");
assertSingleMatch("Whipping Cream 35%", "whipping-th");
assertSingleMatch("Whipping Cream Frozen", "whipping-th");
assertSingleMatch("วิปปิ้งครีมแช่แข็ง", "whipping-th");
assertSingleMatch("วิปปิ้งครีมตี", "whipping-th");
assertSingleMatch("น้ำผึ้งป่า", "honey-th");
assertSingleMatch("Wild Honey", "honey-th");
assertSingleMatch("Forest Honey", "honey-th");
assertSingleMatch("Glucose Powder", "glucose-powder-th");
assertSingleMatch("ไวน์ขาวหวาน", "sweet-wine-th");
assertSingleMatch("น้ำแอปเปิ้ลไซเดอร์ (Sweet Wine / Cider) (Sweet Wine / Cider)", "apple-cider-th");
assertSingleMatch("Black Sesame Hazelnut Praline", "compound-praline");
assert.ok(!testMatcher("Glucose Powder").some(item => item.id === "glucose-syrup-th"), "Glucose Powder must never match Glucose Syrup.");
assert.ok(!testMatcher("Black Sesame Hazelnut Praline").some(item => item.id === "almond-th"), "A compound sesame-hazelnut praline must never be reduced to Almond.");
console.log("PASS: bilingual Library matching for Almond, Whipping Cream, Glucose Powder, Sweet Wine, Apple Cider, and compound praline.");


// 10.4.95 regression: method continuations and result-style sentences must not
// be imported as ingredient names even when a recipe omits a Method heading.
const methodFixStart=smartFixes.indexOf("/* REBEL BAKER 10.4.86");
assert.ok(methodFixStart>=0,"The live lossless method recovery wrapper must exist.");
const methodFixWindow={parseSmartRecipeContent:patchedParse};
const methodFixDocument={createElement:()=>({textContent:""}),head:{appendChild:()=>{}}};
const fixedMethodParser=new Function("window","document",
  smartFixes.slice(methodFixStart)+";return window.parseSmartRecipeContent;"
)(methodFixWindow,methodFixDocument);
const implicitMethodEnglish=fixedMethodParser([
  "Vanilla Layer Cake","Ingredients",
  "250 g cake flour","180 g sugar","3 eggs","120 g milk",
  "The dough should be smooth and elastic.",
  "Continue mixing until the batter is fully combined.",
  "Once the batter is ready, pour it into the prepared pan.",
  "Bake until a tester comes out clean."
].join("\n"));
assert.equal(implicitMethodEnglish.ingredients.length,4,"English method continuation sentences must not remain as ingredient rows.");
for(const step of ["The dough should be smooth and elastic.","Continue mixing until the batter is fully combined.","Once the batter is ready, pour it into the prepared pan.","Bake until a tester comes out clean."]){
  assert.ok(implicitMethodEnglish.instructions.includes(step),"English method recovery must preserve: "+step);
}
assert.ok(!implicitMethodEnglish.ingredients.some(x=>/dough should|continue mixing|once the batter|bake until/i.test(x.name)));
const implicitMethodThai=fixedMethodParser([
  "ขนมปังนุ่ม","ส่วนผสม",
  "แป้งขนมปัง 300 กรัม","น้ำตาล 40 กรัม","นมสด 200 มล.","ยีสต์ 5 กรัม",
  "จากนั้นพักแป้งไว้ 20 นาที",
  "จนแป้งขึ้นเป็นสองเท่า",
  "ค่อย ๆ แบ่งแป้งและขึ้นรูป",
  "อบจนผิวเป็นสีน้ำตาลทอง"
].join("\n"));
assert.equal(implicitMethodThai.ingredients.length,4,"Thai continuation/result sentences must not remain as ingredient rows.");
for(const step of ["จากนั้นพักแป้งไว้ 20 นาที","จนแป้งขึ้นเป็นสองเท่า","ค่อย ๆ แบ่งแป้งและขึ้นรูป","อบจนผิวเป็นสีน้ำตาลทอง"]){
  assert.ok(implicitMethodThai.instructions.includes(step),"Thai method recovery must preserve: "+step);
}
assert.ok(!implicitMethodThai.ingredients.some(x=>/จากนั้นพัก|จนแป้ง|ค่อย ๆ แบ่ง|อบจนผิว/.test(x.name)));
const methodSafety=fixedMethodParser([
  "Fruit Tart","Ingredients",
  "100 g mango","80 g sugar","2 eggs","Vanilla extract"
].join("\n"));
assert.equal(methodSafety.ingredients.length,4,"Legitimate unmeasured ingredient names must not be removed by method detection.");
console.log("PASS: English/Thai method continuations are recovered without dropping legitimate ingredient names.");


// 10.5.1 regression: Thai instructions must not leak into ingredient rows.
const thaiActionRecovery=fixedMethodParser([
  "ขนมอบ","ส่วนผสม",
  "300 g bread flour","80 g sugar","1 lemon",
  "ข้าวต้มอุ่น 3 ชั่วโมง",
  "ตีมะนาวเข้าไป"
].join("\n"));
assert.equal(thaiActionRecovery.ingredients.length,3,
  "Thai heating-duration and verb-first method phrases must not become ingredients.");
assert.ok(thaiActionRecovery.instructions.includes("ข้าวต้มอุ่น 3 ชั่วโมง"),
  "A Thai heating step with a duration must be preserved in Method.");
assert.ok(thaiActionRecovery.instructions.includes("ตีมะนาวเข้าไป"),
  "A Thai action sentence must be preserved in Method.");
assert.ok(!thaiActionRecovery.ingredients.some(x=>/ข้าวต้มอุ่น|ตีมะนาว/.test(x.name)));
console.log("PASS: Thai duration and verb-first method lines are recovered without dropping real ingredients.");
 
// 10.5.5 regression: whipped-cream preparation belongs in Method, while
// measured whipping cream remains an ingredient and maps to the Library base.
const whippedCreamMethod=fixedMethodParser([
  "Whipped Cream Cake","ส่วนผสม",
  "วิปปิ้งครีม 200 กรัม","น้ำตาลไอซิ่ง 20 กรัม",
  "ตีวิปปิ้งครีมจนตั้งยอด",
  "พักในตู้เย็น 3 ชั่วโมง",
  "บีบตกแต่งหน้าเค้ก"
].join("\n"));
assert.equal(whippedCreamMethod.ingredients.length,2,
  "Measured whipping cream and icing sugar must remain ingredients.");
for(const step of ["ตีวิปปิ้งครีมจนตั้งยอด","พักในตู้เย็น 3 ชั่วโมง","บีบตกแต่งหน้าเค้ก"]){
  assert.ok(whippedCreamMethod.instructions.includes(step),
    "Whipped-cream preparation must remain in Method: "+step);
}
assert.ok(!whippedCreamMethod.ingredients.some(x=>/ตีวิปปิ้งครีม|พักในตู้เย็น|บีบตกแต่ง/.test(x.name)));
console.log("PASS: whipping-cream ingredient matching and Thai preparation steps remain separated.");


// 10.5.5 regression: Method must be complete and remain in exact source order.
const orderedMethod=fixedMethodParser([
  "Layered Honey Cake","Ingredients","200 g flour","100 g sugar","2 eggs",
  "Method",
  "1. Prepare the pan and preheat the oven.",
  "2. Cream the butter and sugar until pale.",
  "3. Add the eggs one at a time.",
  "4. Fold in the flour gently.",
  "5. Pour the batter into the pan.",
  "6. Bake for 35 minutes.",
  "7. Cool completely before decorating.",
  "Storage","Keep refrigerated."
].join("\n"));
const expectedOrdered=[
  "1. Prepare the pan and preheat the oven.",
  "2. Cream the butter and sugar until pale.",
  "3. Add the eggs one at a time.",
  "4. Fold in the flour gently.",
  "5. Pour the batter into the pan.",
  "6. Bake for 35 minutes.",
  "7. Cool completely before decorating."
];
assert.deepEqual(orderedMethod.instructions.split("\n"),expectedOrdered,
  "Every Method step must be preserved exactly once and in the same order as the source.");
assert.ok(!orderedMethod.instructions.includes("Keep refrigerated."),
  "Storage notes must not leak into Method.");
const interleaved=parse([
  "Multi Component Cake",
  "Component 1: Sponge","Ingredients","100 g flour","2 eggs",
  "Method","1. Whisk the eggs.","2. Fold in flour.",
  "Component 2: Cream","Ingredients","200 g whipping cream","30 g sugar",
  "Method","1. Whip the cream.","2. Spread over the sponge."
].join("\n"));
assert.deepEqual(interleaved.instructions.split("\n"),[
  "Sponge","1. Whisk the eggs.","2. Fold in flour.",
  "Cream","1. Whip the cream.","2. Spread over the sponge."
],"Component headings and Method steps from multiple components must remain in source order.");
console.log("PASS: complete Method reconstruction preserves exact source order across steps and components.");


// 10.5.11 regression: Master execution timeline is Method content, never an ingredient.
// Preserve every day heading and step exactly in source order.
const masterTimeline=fixedMethodParser([
  "Timeline Choux Pastry","Ingredients",
  "250 g water","100 g butter","150 g bread flour","4 eggs",
  "Master execution timeline",
  "Day 1: Prepare the panade",
  "1. Heat the water and butter until steaming.",
  "2. Add the flour and stir until a smooth ball forms.",
  "3. Cool the panade before adding eggs.",
  "Day 2: Pipe and bake",
  "4. Add eggs gradually until the dough falls in a V shape.",
  "5. Pipe the choux and bake until deeply golden.",
  "6. Cool completely before filling.",
  "Storage",
  "Keep refrigerated."
].join("\n"));
assert.equal(masterTimeline.ingredients.length,4,
  "Master execution timeline and its steps must never be imported as ingredients.");
assert.deepEqual(masterTimeline.instructions.split("\n"),[
  "Master execution timeline",
  "Day 1: Prepare the panade",
  "1. Heat the water and butter until steaming.",
  "2. Add the flour and stir until a smooth ball forms.",
  "3. Cool the panade before adding eggs.",
  "Day 2: Pipe and bake",
  "4. Add eggs gradually until the dough falls in a V shape.",
  "5. Pipe the choux and bake until deeply golden.",
  "6. Cool completely before filling."
],"The complete Master execution timeline must remain in its original source order.");
assert.ok(!masterTimeline.ingredients.some(item=>/master execution timeline|day 1|day 2|heat the water|pipe the choux/i.test(item.name)),
  "Timeline headings and action lines must not leak into ingredient rows.");
console.log("PASS: Master execution timeline is retained as ordered Method content, not ingredients.");




// 10.5.4 regressions: real-world Thai method phrases stay in Method,
// and automatically matched Library rows must remain editable in review.
const thaiMethodStress=fixedMethodParser([
  "สูตรทดสอบวิธีทำภาษาไทย","ส่วนผสม",
  "เนย 100 กรัม","น้ำตาลทรายแดง 80 กรัม","แป้ง 120 กรัม","วิปปิ้งครีมแช่แข็ง 100 กรัม",
  "ตีเนย 100 กรัมจนเนียน",
  "ตีเนยกับน้ำตาลทรายแดงจนเข้ากัน ใส่แป้งนวดให้เป็นก้อน",
  "เคี่ยวคาราเมลและขึ้นรูปหอคอย",
  "เตรียมกรวยกระดาษแข็งทรงสูง หุ้มด้วยกระดาษไขทาเนยบางๆ",
  "พักส่วนผสมไว้ 3 ชั่วโมง",
  "ข้าวต้มอุ่น 3 ชั่วโมง",
  "ตีมะนาวเข้าไป"
].join("\n"));
assert.equal(thaiMethodStress.ingredients.length,4,
  "Thai action sentences and preparation instructions must never become ingredient rows.");
for(const step of [
  "ตีเนย 100 กรัมจนเนียน",
  "ตีเนยกับน้ำตาลทรายแดงจนเข้ากัน ใส่แป้งนวดให้เป็นก้อน",
  "เคี่ยวคาราเมลและขึ้นรูปหอคอย",
  "เตรียมกรวยกระดาษแข็งทรงสูง หุ้มด้วยกระดาษไขทาเนยบางๆ",
  "พักส่วนผสมไว้ 3 ชั่วโมง",
  "ข้าวต้มอุ่น 3 ชั่วโมง",
  "ตีมะนาวเข้าไป"
]) assert.ok(thaiMethodStress.instructions.includes(step),"Missing preserved Thai method line: "+step);
assert.ok(!thaiMethodStress.ingredients.some(x=>/ตีเนย|เคี่ยวคาราเมล|เตรียมกรวย|พักส่วนผสม/.test(x.name)));
assert.ok(thaiMethodStress.ingredients.some(x=>/วิปปิ้งครีมแช่แข็ง/.test(x.name)), "Frozen whipping cream must remain an ingredient, not a method step.");

// A timeline plus Production Details must not crash the parser, and duplicate
// text outside the timeline must survive occurrence-aware cleanup.
const timelineProductionWindow={parseSmartRecipeContent:()=>({
  ingredients:[],components:[],instructions:"",
  productionDetails:"Equipment: 8-inch ring mold\nMaster execution timeline\nDay 1: Mix ingredients\nDay 1: Mix ingredients"
})};
const timelineProductionParser=new Function("window","document",
  smartFixes.slice(methodFixStart)+";return window.parseSmartRecipeContent;"
)(timelineProductionWindow,methodFixDocument);
const timelineProduction=timelineProductionParser([
  "Cake test","Master execution timeline","Day 1: Mix ingredients"
].join("\n"));
assert.match(timelineProduction.productionDetails,/Equipment: 8-inch ring mold/,
  "Production equipment metadata must survive timeline cleanup.");
assert.equal((timelineProduction.productionDetails.match(/Day 1: Mix ingredients/g)||[]).length,1,
  "Only the timeline occurrence should be removed from Production Details.");
assert.doesNotMatch(timelineProduction.productionDetails,/Master execution timeline/,
  "The timeline heading must not leak into Production Details.");
console.log("PASS: timeline cleanup preserves Production Details and duplicate non-timeline text.");

// Timeline rows must also be removed from cloned component ingredient arrays,
// while real component ingredients remain intact.
const timelineComponentWindow={parseSmartRecipeContent:()=>({
  ingredients:[
    {name:"cream cheese",sourceText:"100 g cream cheese"},
    {name:"flour",sourceText:"1. Add flour 20 g to filling"}
  ],
  components:[{title:"Filling",ingredients:[
    {name:"cream cheese",sourceText:"100 g cream cheese"},
    {name:"flour",sourceText:"1. Add flour 20 g to filling"}
  ]}],
  instructions:"",productionDetails:""
})};
const timelineComponentParser=new Function("window","document",
  smartFixes.slice(methodFixStart)+";return window.parseSmartRecipeContent;"
)(timelineComponentWindow,methodFixDocument);
const timelineComponent=timelineComponentParser([
  "Layered Cake","Component 1: Filling","Ingredients","100 g cream cheese",
  "Master execution timeline","1. Add flour 20 g to filling"
].join("\n"));
assert.equal(timelineComponent.ingredients.length,1,
  "Timeline ingredient-shaped lines must be removed from the top-level ingredient list.");
assert.equal(timelineComponent.components[0].ingredients.length,1,
  "Cloned timeline rows must also be removed from the component ingredient list.");
assert.equal(timelineComponent.components[0].ingredients[0].name,"cream cheese",
  "The real measured component ingredient must remain.");
console.log("PASS: timeline source occurrences are removed from top-level and cloned component ingredient arrays.");

assert.ok(smartFixes.includes('class="rb-smart-library-search"'),
  "Unmatched or uncertain review rows must provide an inline Library search field.");
assert.ok(smartFixes.includes("ค้นหาใน Library หมวดนี้...")&&!smartFixes.includes("ค้นหาใน Library ทั้งหมด..."),
  "Library search must stay inline and category-scoped; never fall back to a Library-wide search.");
assert.ok(smartFixes.includes('value="matched" selected'),
  "Automatic matches must remain editable through the row select.");
assert.ok(!smartFixes.includes("window.rbSmartSearchLibrary"),
  "Smart Import must retain the original review controls without a second search UI.");
assert.ok(app.includes("const categoryCandidates=category?db.ingredients.filter"),
  "Manual Library alternatives must be restricted to the detected ingredient category.");
assert.ok(app.includes("Keep automatic matches editable"),
  "An automatic Library match must remain editable.");
console.log("PASS: original Smart Import review layout, category-limited alternatives, and editable automatic matches.");


// Numbered recipe component titles are recognized only when followed by an
// Ingredients heading, so numbered Method steps remain ordinary instructions.
const numberedOpera=fixedMethodParser([
  "Classic Opera Cake",
  "1. Almond Joconde Sponge","ส่วนผสม","อัลมอนด์ป่น 100 กรัม","ไข่ไก่ 2 ฟอง",
  "วิธีทำ","1. ตีอัลมอนด์กับไข่จนฟู","2. ร่อนแป้งและตะล่อมให้เข้ากัน",
  "2. Coffee Syrup","ส่วนผสม","น้ำ 100 กรัม","น้ำตาล 60 กรัม",
  "วิธีทำ","1. ต้มน้ำกับน้ำตาลจนละลาย","2. ยกลงแล้วพักให้เย็น"
].join("\n"));
assert.ok(numberedOpera.instructions.includes("Almond Joconde Sponge\n1. ตีอัลมอนด์กับไข่จนฟู"),
  "A numbered component title must precede its Method steps.");
assert.ok(numberedOpera.instructions.includes("Coffee Syrup\n1. ต้มน้ำกับน้ำตาลจนละลาย"),
  "The next numbered component title must remain in Method.");
assert.equal((numberedOpera.instructions.match(/1\. ตีอัลมอนด์/g)||[]).length,1,
  "Numbered Method steps must not be reclassified as component titles.");
console.log("PASS: numbered Thai Opera component headings stay with their ordered Method steps.");

// 10.5.14: source-line verb homographs must not erase measured ingredients.
const creamCheeseMeasured=fixedMethodParser([
  "Cream Cheese Cake",
  "1. Filling",
  "Ingredients",
  "Cream Cheese 100 g",
  "100 g flour",
  "2. Cheesecake",
  "Ingredients",
  "100 g Cream Cheese",
  "100 g sugar",
  "Method",
  "Mix until smooth."
].join("\n"));
const creamCheeseNames=creamCheeseMeasured.ingredients.map(item=>String(item.name||"").toLowerCase());
assert.ok(creamCheeseMeasured.ingredients.some(item=>/cream cheese/i.test(item.name)&&item.groupName==="Filling"&&item.sourceOriginalText==="Cream Cheese 100 g"),
  "Name-first Cream Cheese 100 g must remain in the Filling group.");
assert.ok(creamCheeseMeasured.ingredients.some(item=>/cream cheese/i.test(item.name)&&item.groupName==="Cheesecake"&&item.sourceOriginalText==="100 g Cream Cheese"),
  "Quantity-first Cream Cheese must remain in the Cheesecake group.");
assert.ok(creamCheeseMeasured.ingredients.some(item=>/flour/i.test(item.name)),
  "Measured flour must remain an ingredient.");
const fillingComponent=creamCheeseMeasured.components.find(item=>/filling/i.test(item.title));
const cheesecakeComponent=creamCheeseMeasured.components.find(item=>/cheesecake/i.test(item.title));
assert.ok(fillingComponent&&fillingComponent.ingredients.some(item=>/cream cheese/i.test(item.name)),
  "Name-first Cream Cheese must survive in its component ingredient list.");
assert.ok(cheesecakeComponent&&cheesecakeComponent.ingredients.some(item=>/cream cheese/i.test(item.name)),
  "Quantity-first Cream Cheese must survive in its component ingredient list.");
assert.match(creamCheeseMeasured.instructions,/Mix until smooth/);
console.log("PASS: measured Cream Cheese in both quantity orders survives top-level and component ingredient filtering.");

const creamOfTartarMeasured=fixedMethodParser([
  "Test Cake",
  "1. First Component",
  "Ingredients",
  "Cream of Tartar 2 g",
  "2. Second Component",
  "Ingredients",
  "2 g Cream of Tartar",
  "Method",
  "Cream the butter until smooth."
].join("\n"));
assert.equal(creamOfTartarMeasured.ingredients.filter(item=>/cream of tartar/i.test(item.name)).length,2,
  "Cream of Tartar must survive as a measured ingredient in both quantity orders.");
assert.ok(creamOfTartarMeasured.components.find(item=>item.title==="First Component")?.ingredients.some(item=>/cream of tartar/i.test(item.name)),
  "Name-first Cream of Tartar must remain in its component ingredient list.");
assert.ok(creamOfTartarMeasured.components.find(item=>item.title==="Second Component")?.ingredients.some(item=>/cream of tartar/i.test(item.name)),
  "Quantity-first Cream of Tartar must remain in its component ingredient list.");
assert.match(creamOfTartarMeasured.instructions,/Cream the butter until smooth/,
  "Cream used as a verb must remain a Method instruction.");
console.log("PASS: Cream of Tartar noun rows are preserved while Cream-the-butter remains Method.");

// Timeline cleanup must never treat component/group labels as source lines.
const timelineGroupSafety=fixedMethodParser([
  "Sponge Layer Cake",
  "Ingredients",
  "100 g flour",
  "2 eggs",
  "Master Execution timeline",
  "100 g Cake Flour",
  "Day 1: Mix and bake the sponge.",
  "Sponge",
  "Ingredients",
  "100 g flour",
  "2 eggs",
  "100 g Cake Flour",
  "Method",
  "Fold the sponge into the mousse."
].join("\n"));
assert.ok(timelineGroupSafety.ingredients.some(item=>/flour/i.test(item.name)&&item.groupName==="Sponge"),
  "The later measured flour row in the Sponge group must survive timeline cleanup.");
assert.ok(timelineGroupSafety.ingredients.some(item=>/egg/i.test(item.name)&&item.groupName==="Sponge"),
  "The later measured egg row in the Sponge group must survive timeline cleanup.");
assert.ok(timelineGroupSafety.ingredients.some(item=>/cake flour/i.test(item.name)&&item.groupName==="Sponge"),
  "A measured Cake Flour line duplicated inside the timeline must still survive as a later Sponge ingredient.");
assert.ok(!timelineGroupSafety.ingredients.some(item=>/cake flour/i.test(item.name)&&!item.groupName),
  "The timeline-only measured Cake Flour occurrence must not leak into Ingredients.");
const spongeComponent=timelineGroupSafety.components.find(item=>/sponge/i.test(item.title));
assert.ok(spongeComponent&&spongeComponent.ingredients.some(item=>/flour/i.test(item.name)),
  "The Sponge component ingredient list must retain its measured flour row.");
assert.ok(timelineGroupSafety.ingredients.every(item=>!/^master execution timeline$/i.test(item.name)),
  "The timeline heading itself must still be excluded from Ingredients.");
assert.match(timelineGroupSafety.instructions,/Day 1: Mix and bake the sponge/);
assert.match(timelineGroupSafety.instructions,/Fold the sponge into the mousse/);
console.log("PASS: timeline/group-name collisions do not delete measured ingredients.");



// 10.5.17 integration: recover separately costable ingredients from Method clauses
// only after the established multilingual parser and final runtime fix bundle.
const intelligenceSource = await readFile("smart-import-intelligence.js", "utf8");
const reasoningDb = {ingredients:[
  {id:"coffee",name:"Coffee",nameTh:"กาแฟ",nameEn:"Coffee",aliases:["กาแฟผง","ผงกาแฟ","instant coffee"]},
  {id:"water",name:"Water",nameTh:"น้ำเปล่า",nameEn:"Water",aliases:["น้ำ","น้ำอุ่น","น้ำร้อน"]},
  {id:"milk",name:"Milk",nameTh:"นม",nameEn:"Milk",aliases:["นม","นมสด"]},
  {id:"flour",name:"All-Purpose Flour",nameTh:"แป้งอเนกประสงค์",nameEn:"All-Purpose Flour",aliases:["flour","แป้ง"]},
  {id:"oat",name:"Oat",aliases:["oats","ข้าวโอ๊ต"]},
  {id:"sesame",name:"Black Sesame",aliases:["black sesame","งาดำ"]},
  {id:"pandan",name:"Pandan Juice",aliases:["pandan juice","น้ำใบเตย"]},
  {id:"color",name:"Food Coloring",aliases:["food coloring","สีผสมอาหาร"]}
]};
const reasoningWindow={parseSmartRecipeContent:fixedMethodParser};
const reasoningParser=new Function("window","db",
  intelligenceSource+";return window.parseSmartRecipeContent;"
)(reasoningWindow,reasoningDb);
const methodCompound=reasoningParser([
  "[LAYER 1: Sponge]",
  "Ingredients",
  "100 g milk",
  "Method",
  "ผสมนมกับแป้ง 20 กรัม"
].join("\n"));
assert.ok(methodCompound.ingredients.some(x=>/milk/i.test(x.name)),
  "Method recovery must not duplicate or remove an ingredient already listed.");
assert.ok(methodCompound.ingredients.some(x=>/flour/i.test(x.name)&&Number(x.used)===20&&x.usageUnit==="g"),
  "A distinct flour mention and its adjacent quantity must be recovered from the Thai Method clause.");
assert.match(methodCompound.instructions,/ผสมนมกับแป้ง 20 กรัม/,
  "The complete original mixing relation must remain in Method.");
const methodAlternative=reasoningParser([
  "[LAYER 1: Sponge]",
  "Method",
  "Fold in pandan juice or food coloring."
].join("\n"));
assert.ok(methodAlternative.ingredients.some(x=>x.choiceType==="one-of"&&
  x.alternatives.includes("Pandan Juice")&&x.alternatives.includes("Food Coloring")),
  "OR alternatives in Method must remain a one-of choice, never become two simultaneous ingredients.");
const thaiMethodChoice=reasoningParser([
  "[LAYER 1: Sponge]",
  "Method",
  "ใช้ น้ำใบเตยหรือสีผสมอาหาร"
].join("\n"));
assert.ok(thaiMethodChoice.ingredients.some(x=>x.choiceType==="one-of"&&
  x.alternatives.includes("Pandan Juice")&&x.alternatives.includes("Food Coloring")),
  "The production parser must classify Thai ใช้ as Method before resolving its OR alternatives.");


const coffeeWaterStress=reasoningParser([
  "Coffee Sponge",
  "Ingredients",
  "ผงกาแฟ 5 กรัม",
  "น้ำอุ่น 30 มล.",
  "Method",
  "1. ชงผงกาแฟกับน้ำอุ่นให้ละลาย",
  "2. พักส่วนผสมไว้ให้เย็น",
  "3. นำกาแฟที่เตรียมไว้ไปใช้ประกอบสูตร"
].join("\n"));
assert.equal(coffeeWaterStress.ingredients.length,2,
  "Coffee powder and warm water mentioned again in Method must not create duplicate cost rows.");
assert.ok(coffeeWaterStress.ingredients.some(x=>["Coffee","ผงกาแฟ"].includes(x.name)),
  "ผงกาแฟ must remain a separately costable ingredient that can resolve to Coffee in the Library.");
assert.ok(coffeeWaterStress.ingredients.some(x=>["Water","น้ำอุ่น"].includes(x.name)),
  "น้ำอุ่น must remain a separately costable ingredient that can resolve to Water in the Library.");
assert.deepEqual(coffeeWaterStress.instructions.split("\n"),[
  "1. ชงผงกาแฟกับน้ำอุ่นให้ละลาย",
  "2. พักส่วนผสมไว้ให้เย็น",
  "3. นำกาแฟที่เตรียมไว้ไปใช้ประกอบสูตร"
],"All three Thai Method steps must remain complete, exact, and in source order.");
assert.ok(!coffeeWaterStress.ingredients.some(x=>/ชงผงกาแฟ|พักส่วนผสม|นำกาแฟ/.test(x.name)),
  "Method instructions must never leak into ingredient rows.");

console.log("PASS: 10.5.17 integrated Method-to-ingredient recovery preserves method text and separates costable ingredients.");


// 10.5.19 source-first classification: mixed-language ingredient rows and
// Method blocks are reconciled against the original section order.
const roleRecovery=fixedMethodParser([
  "Mixed Source Recovery Cake",
  "1. Sponge",
  "Ingredients",
  "200 g cake flour",
  "100 g caster sugar",
  "5 g Coffee Powder",
  "30 ml warm water",
  "Method",
  "Mix coffee powder with warm water until dissolved.",
  "Fold the mixture into the batter.",
  "2. Filling",
  "Ingredients",
  "100 g whipping cream frozen",
  "20 g icing sugar",
  "Method",
  "ตีวิปปิ้งครีมแช่แข็งกับน้ำตาลไอซิ่งจนตั้งยอดอ่อน",
  "Storage",
  "Keep chilled."
].join("\n"));
assert.equal(roleRecovery.ingredients.length,6,
  "All measured ingredients from both component sections must survive source-first reconciliation.");
assert.deepEqual(roleRecovery.components.map(x=>x.title).filter(x=>["Sponge","Filling"].includes(x)),["Sponge","Filling"],
  "Component headings must remain intact and ordered.");
assert.equal(roleRecovery.components.find(x=>x.title==="Sponge")?.ingredients.length,4,
  "All Sponge ingredients must remain grouped under Sponge.");
assert.equal(roleRecovery.components.find(x=>x.title==="Filling")?.ingredients.length,2,
  "All Filling ingredients must remain grouped under Filling.");
assert.deepEqual(roleRecovery.instructions.split("\n").filter(line=>/Mix coffee|Fold the mixture|ตีวิปปิ้ง/.test(line)),[
  "Mix coffee powder with warm water until dissolved.",
  "Fold the mixture into the batter.",
  "ตีวิปปิ้งครีมแช่แข็งกับน้ำตาลไอซิ่งจนตั้งยอดอ่อน"
],"Thai/English Method steps must remain complete and in source order.");
assert.ok(!roleRecovery.ingredients.some(x=>/Mix coffee|Fold the mixture|ตีวิปปิ้ง/.test(x.name)),
  "Method sentences must never appear as ingredient rows.");
assert.doesNotMatch(roleRecovery.instructions,/Keep chilled/,
  "Storage notes must not leak into Method.");
console.log("PASS: 10.5.19 source-first Thai/English ingredient-versus-Method classification.");


// Independent real-world pastry stress fixtures (source links are listed below).
// Belcolade's French entremet contains seven separately formulated components,
// repeated ingredients, nested preparations, and method sections headed "Preparation".
const belcoladeSource=[
  "GLAZ — So'Choc, almond and lime entremet",
  "Yield: six 16 cm entremets",
  "COMPONENT 1: Almond Crumble","Ingredients",
  "Butter 270 g","Sugar 300 g","White almond powder 300 g","Flour 360 g","Salt 12 g","Lemon zest 1 each",
  "Preparation","Mix the crumble base until cohesive.","Roll the dough thinly and bake the discs.",
  "COMPONENT 2: Almond Joconde Biscuit","Ingredients",
  "White almond powder 380 g","Sugar 380 g","Whole eggs 500 g","Flour 100 g","Melted butter 80 g","Egg whites 330 g","Sugar 50 g",
  "Preparation","Whip the almond mixture with eggs.","Fold in flour and cooled butter, then meringue.",
  "COMPONENT 3: Lime Cream","Ingredients",
  "Glucose 100 g","Lime juice 50 g","Lemon juice 50 g","Lime zest 2 each","Butter 135 g","Sugar 100 g","Whole eggs 170 g",
  "Preparation","Heat the citrus mixture to 103°C.","Add the egg mixture and cook; strain and blend smooth.",
  "COMPONENT 4: Lemon Simple Syrup","Ingredients",
  "Water 100 g","Sugar 90 g","Lemon juice 50 g",
  "Preparation","Boil water and sugar, then add lemon juice and cool.",
  "COMPONENT 5: Almond and Almond Milk Mousse","Ingredients",
  "Almond praline paste 120 g","Almond milk 120 g","Whole milk 120 g","Gelatin sheets 6 g","Whipping cream 360 g",
  "Preparation","Warm the milks with praline.","Add hydrated gelatin, then fold in whipped cream.",
  "COMPONENT 6: So'Choc Chocolate Mousse","Ingredients",
  "Dark chocolate 320 g","Whole milk 80 g","Fresh cream 85 g","Egg yolks 180 g","Whole eggs 80 g","Invert sugar 170 g","Whipping cream 600 g",
  "Preparation","Cook the custard base to 83°C and strain.","Emulsify with melted chocolate and fold through cream.",
  "COMPONENT 7: Mirror Glaze","Ingredients",
  "Dark chocolate 200 g","Milk chocolate 700 g","Neutral mirror glaze 1000 g","Whole milk 300 g","Glucose 500 g","Gelatin sheets 30 g",
  "Preparation","Boil milk and glucose, then emulsify with chocolates.","Add gelatin and glaze; blend and sieve.",
  "FINAL ASSEMBLY","Insert the frozen almond-lime centre into the chocolate mousse.","Freeze before glazing."
].join("\n");
const belcolade=parse(belcoladeSource);
assert.equal(belcolade.ingredients.length,41,"Belcolade entremet: all 41 measured ingredient rows across seven real components must survive.");
assert.equal(belcolade.ingredients.find(x=>x.name==="Lemon zest")?.used,1,"each must parse as a countable quantity for lemon zest.");
assert.equal(belcolade.ingredients.find(x=>x.name==="Lemon zest")?.usageUnit,"pcs","each must normalize to pcs.");
assert.equal(belcolade.ingredients.find(x=>x.name==="Lime zest")?.used,2,"each must preserve the two-lime quantity.");
assert.ok(!belcolade.components.some(x=>/\\d+\\s*g$/i.test(x.title)),"Measured glaze rows must never remain as fake components.");
assert.equal(belcolade.ingredients.find(x=>x.name==="Neutral mirror glaze")?.groupName,"Mirror Glaze",
  "The neutral glaze ingredient must remain in the real Mirror Glaze component, not create a duplicate group.");
for(const title of ["Almond Crumble","Almond Joconde Biscuit","Lime Cream","Lemon Simple Syrup","Almond and Almond Milk Mousse","So'Choc Chocolate Mousse","Mirror Glaze"]) {
  assert.ok(belcolade.components.some(c=>c.title===title),"Belcolade entremet component missing: "+title);
}
assert.ok(!belcolade.ingredients.some(x=>/^Preparation$/i.test(x.name)),"Preparation headings must not become ingredient rows.");
for(const phrase of ["Mix the crumble base","Whip the almond mixture","Heat the citrus mixture","Boil water and sugar","Warm the milks with praline","Cook the custard base","Boil milk and glucose","Insert the frozen almond-lime centre"]) {
  assert.ok(belcolade.instructions.includes(phrase),"Belcolade preparation/assembly text lost: "+phrase);
}
assert.ok(belcolade.ingredients.filter(x=>/^(?:sugar|flour|whole milk|whipping cream)$/i.test(x.name)).length>=8,
  "Repeated ingredients in different components must not be silently deduplicated.");

// Starter Bakery's professional Double Chocolate Kouign Amann stresses laminated
// dough terminology, baker's percentages/metadata, as-needed ingredients, and
// a separate 72% chocolate ganache and assembly component.
const kouignSource=[
  "Double Chocolate Kouign Amann",
  "Total dough weight: 2660 g","Total détrempe weight: 1400 g","Yield: 24 pieces",
  "COMPONENT 1: Laminated Dough","Ingredients",
  "711 g bread flour","377 g water","21 g milk powder","16 g salt","14 g osmotolerant instant yeast",
  "57 g granulated sugar","60 g salted butter","43 g prefermented dough","700 g roll-in salted butter","560 g roll-in sugar",
  "Spreadable butter, as needed","Sugar, as needed",
  "Method","Mix to moderate gluten development while keeping the dough extensible.",
  "Ferment briefly at room temperature, then retard cold.",
  "Laminate with three single folds, adding sugar during later folds.",
  "Rest between turns, sheet to 4 mm, cut, proof and bake.",
  "COMPONENT 2: 72% Chocolate Ganache","Ingredients",
  "300 g heavy cream","50 g glucose syrup","300 g Guittard Coucher du Soleil 72% Dark Chocolate","50 g unsalted butter, softened",
  "Method","Bring cream and glucose to a boil.","Emulsify the hot liquid with chocolate, then add butter.",
  "COMPONENT 3: Chocolate Kouign Amann Assembly","Method",
  "Enclose chocolate pieces in the laminated dough.","Cool completely, then garnish with the 72% chocolate ganache."
].join("\n");
const kouign=parse(kouignSource);
assert.equal(kouign.ingredients.filter(x=>x.used>0).length,14,"Kouign Amann: all 14 quantified ingredient lines must be retained.");
assert.ok(!kouign.ingredients.some(x=>/total d[eé]trempe weight/i.test(x.name)),
  "French total détrempe weight metadata must not be imported as a costable ingredient.");
for(const title of ["Laminated Dough","72% Chocolate Ganache","Chocolate Kouign Amann Assembly"]) {
  assert.ok(kouign.components.some(c=>c.title===title),"Kouign Amann component missing: "+title);
}
for(const phrase of ["Mix to moderate gluten development","Laminate with three single folds","Bring cream and glucose to a boil","Emulsify the hot liquid with chocolate","Enclose chocolate pieces","garnish with the 72% chocolate ganache"]) {
  assert.ok(kouign.instructions.includes(phrase),"Kouign Amann method/assembly text lost: "+phrase);
}
assert.ok(!kouign.ingredients.some(x=>/^(?:Total dough weight|Total détrempe weight|Yield)$/i.test(x.name)),
  "Kouign Amann production metadata must not enter the ingredient list.");
console.log("PASS: independent professional Belcolade entremet (41 measured rows/7 components) and Starter Bakery Kouign Amann stress fixtures.");


// Royal Collection Trust Gâteau Opéra: a separate UK source with four
// sub-recipes, repeated egg/sugar/butter roles, equipment metadata and assembly.
const operaRoyalSource=[
  "Royal Recipe: Gâteau Opéra",
  "Yield: one rectangular cake",
  "Joconde Sponge Sheets","Ingredients",
  "2 free-range eggs","60 g icing sugar","60 g ground almonds","25 g plain flour",
  "20 g unsalted butter, melted","175 g free-range egg whites","40 g unrefined caster sugar",
  "Chocolate Ganache","Ingredients",
  "350 g dark chocolate 54% cocoa solids","350 ml whipping cream",
  "Coffee Buttercream","Ingredients",
  "3 free-range eggs","325 g unrefined caster sugar","500 g unsalted butter, diced and softened",
  "6.5 tbsp water","Coffee extract to flavour",
  "Coffee Soaking Syrup","Ingredients",
  "150 ml fresh coffee","75 g unrefined caster sugar","75 ml water",
  "Equipment","Electric mixer","Two Swiss roll baking trays","Palette knife","Thermometer",
  "Method",
  "Preheat the oven to 200°C.",
  "Joconde Sponge Sheets",
  "Beat eggs, icing sugar, almonds and flour until pale and aerated.",
  "Whisk egg whites with caster sugar to stiff peaks, fold into the batter and bake.",
  "Chocolate Ganache",
  "Boil the cream and whisk it into the chocolate until smooth.",
  "Coffee Buttercream",
  "Boil sugar and water to 120°C, pour into whisking eggs, cool, then incorporate butter.",
  "Coffee Soaking Syrup",
  "Mix coffee with water and sugar, then allow it to cool.",
  "Assembly",
  "Cut the sponge into even strips, soak with syrup and alternate ganache with buttercream.",
  "Chill until firm, release the frame and finish with a thin ganache layer.",
  "Portion and Present",
  "Trim with a hot dry knife and decorate with gold leaf."
].join("\n");
const operaRoyal=parse(operaRoyalSource);
assert.equal(operaRoyal.ingredients.filter(x=>x.used>0).length,16,
  "Royal Gâteau Opéra: all 16 measured ingredient rows across four sub-recipes must survive.");
for(const title of ["Joconde Sponge Sheets","Chocolate Ganache","Coffee Buttercream","Coffee Soaking Syrup"]) {
  assert.ok(operaRoyal.components.some(c=>c.title===title),"Royal Opéra component missing: "+title);
}
assert.ok(operaRoyal.ingredients.some(x=>/coffee extract/i.test(x.name)),
  "Unquantified coffee extract must remain visible as an ingredient requiring quantity review.");
assert.ok(!operaRoyal.ingredients.some(x=>/^(?:electric mixer|two swiss roll|palette knife|thermometer)$/i.test(x.name)),
  "Equipment must not become costable ingredients.");
for(const phrase of ["Preheat the oven","Beat eggs, icing sugar","Boil the cream","Boil sugar and water","Mix coffee with water","alternate ganache with buttercream","Trim with a hot dry knife"]) {
  assert.ok(operaRoyal.instructions.includes(phrase),"Royal Opéra method/assembly text lost: "+phrase);
}
console.log("PASS: independent Royal Collection Trust Gâteau Opéra stress fixture (16 measured rows/4 components).");

 
// Chocolate chip banana bread parser regression: bullets/quotes, prep notes and vague quantities.
const parserLibrary={ingredients:[
  {id:"fixture-banana",name:"Banana",nameEn:"Banana",categoryId:"fruit",type:"fruit"},
  {id:"fixture-salt",name:"Salt",nameEn:"Salt",categoryId:"seasoning",type:"seasoning"},
  {id:"fixture-caster-sugar",name:"Caster Sugar",nameEn:"Caster Sugar",categoryId:"sugar",type:"sugar"},
  {id:"fixture-sugar",name:"Sugar",nameEn:"Sugar",categoryId:"sugar",type:"sugar"},
  {id:"fixture-butter",name:"Butter",nameEn:"Butter",categoryId:"dairy",type:"dairy"}
]};
new Function("window","db","REBEL_INGREDIENT_DICTIONARY",smartIntelligence)(window,parserLibrary,[]);
parse=window.parseSmartRecipeContent;
const bananaPrep=parse(["Chocolate Chip Banana Bread","Ingredients",'* "3 ripe bananas, peeled and mashed"'].join("\n"));
assert.equal(bananaPrep.ingredients.length,1,"Prep descriptors must stay attached to one banana ingredient.");
assert.equal(bananaPrep.ingredients[0].used,3,"Three ripe bananas must retain quantity 3.");
assert.equal(bananaPrep.ingredients[0].usageUnit,"pcs","Banana count must normalize to pcs.");
assert.ok(/banana/i.test(bananaPrep.ingredients[0].name),"Banana ingredient name must remain the core ingredient.");
assert.match(bananaPrep.ingredients[0].preparationNote,/peeled and mashed/i,"Prep descriptors must be retained as a note.");
assert.ok(!bananaPrep.ingredients.some(item=>/^mashed$/i.test(item.name)),"Mashed must never become a separate ingredient.");
assert.ok(!bananaPrep.components.some(component=>/^mashed$/i.test(component.title)),"MASHED must never become a component heading.");
const pinchSalt=parse(["Ingredients",'* "A pinch of salt (ระบุในขั้นตอนวิธีทำ)"'].join("\n"));
assert.equal(pinchSalt.ingredients.length,1,"A pinch of salt must produce exactly one ingredient.");
assert.ok(/salt/i.test(pinchSalt.ingredients[0].name),"Pinch quantity phrase must be separated from the core salt name.");
assert.equal(pinchSalt.ingredients[0].used,"","A vague pinch must not become a fabricated numeric quantity.");
assert.match(pinchSalt.ingredients[0].quantityNote,/pinch/i,"The approximate pinch quantity must be preserved as a note.");
const casterSugar=parse(["Ingredients",'* "140g golden caster sugar"'].join("\n"));
assert.equal(casterSugar.ingredients.length,1,"Golden caster sugar must remain a single ingredient.");
assert.equal(casterSugar.ingredients[0].used,140,"Attached metric quantity must be parsed.");
assert.match(casterSugar.ingredients[0].name,/golden caster sugar/i,"The original descriptive ingredient name must be retained before Library matching.");
console.log("PASS: banana prep notes, quoted/bulleted lines, pinch quantities and caster-sugar source parsing.");


/* Four-layer Smart Import acceptance: structural classification, safe extraction,
   confidence-scored bilingual matching, and unresolved ambiguity. */
window.rbIngredientClassify=name=>{
  const s=String(name||"").toLowerCase();
  if(/banana|กล้วย/.test(s))return "fruits";
  if(/sugar|น้ำตาล/.test(s))return "sweeteners";
  if(/flour|แป้ง/.test(s))return "flour_grains";
  if(/oil|น้ำมัน/.test(s))return "fats_oils";
  if(/salt|เกลือ/.test(s))return "spices_seasonings";
  return "others";
};
const pipelineDb={ingredients:[
  {id:"p-banana",name:"Banana",nameEn:"Banana",nameTh:"กล้วย",categoryId:"fruits"},
  {id:"p-caster",name:"Caster Sugar",nameEn:"Caster Sugar",categoryId:"sweeteners"},
  {id:"p-bread",name:"Bread Flour",nameEn:"Bread Flour",nameTh:"แป้งขนมปัง",categoryId:"flour_grains"},
  {id:"p-oil",name:"Olive Oil",nameEn:"Olive Oil",nameTh:"น้ำมันมะกอก",categoryId:"fats_oils"},
  {id:"p-salt",name:"Salt",nameEn:"Salt",nameTh:"เกลือ",categoryId:"spices_seasonings"},
  {id:"p-water",name:"Water",nameEn:"Water",nameTh:"น้ำ",categoryId:"others"},
  {id:"p-almond",name:"Almond",nameEn:"Almond",nameTh:"อัลมอนด์",categoryId:"others"},
  {id:"p-coffee",name:"Coffee",nameEn:"Coffee",nameTh:"กาแฟ",categoryId:"others"}
]};
new Function("window","db",smartPipeline)(window,pipelineDb);
parse=window.parseSmartRecipeContent;
const fourLayerSource=[
  "Pipeline Layer Cake","Serves: 8","สำหรับถาด 8×8 นิ้ว ใช้กระดาษรองอบ",
  "[ส่วนผสมตัวแป้ง]",
  '* "3 ripe bananas, peeled and mashed"',
  "140 g golden caster sugar",
  "A pinch of salt",
  "[ส่วนผสมทาถาดและแต่งหน้า]",
  "1 tsp butter, softened",
  "Method","Mix the batter and bake until set.",
  "https://example.com/recipe"
].join("\n");
const fourLayer=parse(fourLayerSource);
assert.equal(fourLayer.ingredients.length,4,"Only four ingredient candidates should be emitted; headers, metadata, Method and URL must be excluded.");
assert.equal(fourLayer.ingredients[0].used,3,"Bullet and quote cleanup must preserve the count of ripe bananas.");
assert.equal(fourLayer.ingredients[0].coreName,"banana","Prep descriptors must not contaminate the canonical core name.");
assert.match(fourLayer.ingredients[0].preparationNote,/peeled and mashed/i,"Comma preparation descriptors must remain attached to the same row.");
assert.equal(fourLayer.ingredients[1].coreName,"caster sugar","Golden is a descriptor, not part of the core ingredient identity.");
assert.equal(fourLayer.ingredients[2].quantityNote,"A pinch","A pinch must remain a non-numeric quantity note.");
assert.equal(fourLayer.ingredients[3].preparationNote,"softened","Softened must remain a prep note on the butter row.");
assert.equal(fourLayer.ingredients[0].groupName,"ส่วนผสมตัวแป้ง");
assert.equal(fourLayer.ingredients[3].groupName,"ส่วนผสมทาถาดและแต่งหน้า");
assert.equal(fourLayer.yieldValue,"8","Serves metadata must be retained as recipe metadata.");
assert.match(fourLayer.instructions,/Mix the batter and bake/,"Method text must remain in instructions.");
assert.ok(!fourLayer.ingredients.some(x=>/mashed|serves|ถาด|https?:/i.test(x.name)),"No prep fragment, metadata, pan size or URL may become a card.");
assert.equal(window.rbSmartImportClassifyLine("[ส่วนผสมตัวแป้ง]").type,"section_header");
assert.equal(window.rbSmartImportClassifyLine("Serves: 8").type,"metadata");
assert.equal(window.rbSmartImportClassifyLine("https://example.com/recipe").type,"noise");
assert.equal(window.rbSmartImportClassifyLine("Mix the batter and bake.").type,"method");
assert.equal(window.rbSmartImportClassifyLine("100 g bread flour").type,"ingredient_candidate");

assert.equal(window.rbSmartImportClassifyLine("แบ่งแป้ง 150 g พักไว้",{mode:"ingredients"}).type,"method",
  "Thai action-first method lines must win over trailing gram measurements.");
assert.equal(window.rbSmartImportClassifyLine("รีดให้เหลือ 5 mm แล้วพัก 20 นาที",{mode:"ingredients"}).type,"method",
  "Thai rolling, sequence and timed-rest sentences must be classified as Method.");
assert.equal(window.rbSmartImportClassifyLine("divide dough into 200 g portions and chill",{mode:"ingredients"}).type,"method",
  "English divide/portion/chill instructions must remain Method despite a trailing weight.");
assert.equal(window.rbSmartImportClassifyLine("150 g unsalted butter",{mode:"ingredients"}).type,"ingredient_candidate",
  "Quantity-first ingredient rows must remain ingredients.");
assert.equal(window.rbSmartImportClassifyLine("เนยจืด: 150 กรัม",{mode:"ingredients"}).type,"ingredient_candidate",
  "Thai ingredient-name-first measured rows must remain ingredients.");
assert.equal(window.rbSmartImportClassifyLine("Mix the dough with 60 ml water and rest.",{mode:"ingredients"}).type,"method");
assert.equal(window.rbSmartImportClassifyLine("Bake at 350°F for 20 minutes.",{mode:"ingredients"}).type,"method");
const weightedMethodRegression=parse([
  "Weighted Method Regression","Ingredients","150 g unsalted butter","เนยจืด: 150 กรัม",
  "แบ่งแป้ง 150 g พักไว้","รีดให้เหลือ 5 mm แล้วพัก 20 นาที",
  "divide dough into 200 g portions and chill",
  "Mix the dough with 60 ml water and rest.",
  "Bake at 350°F for 20 minutes."
].join("\n"));
assert.deepEqual(weightedMethodRegression.ingredients.map(item=>item.name),["Unsalted Butter","เนยจืด"],
  "Only the two measured ingredient lines may reach ingredient review; weighted Method sentences must be excluded.");
for(const phrase of ["แบ่งแป้ง 150 g พักไว้","รีดให้เหลือ 5 mm แล้วพัก 20 นาที","divide dough into 200 g portions and chill","Mix the dough with 60 ml water and rest.","Bake at 350°F for 20 minutes."])
  assert.ok(weightedMethodRegression.instructions.includes(phrase),"Weighted method text must be retained in instructions: "+phrase);

for(const [source,id] of [["ripe bananas","p-banana"],["golden caster sugar","p-caster"],["แป้งขนมปัง","p-bread"],["น้ำมันมะกอก","p-oil"],["salt","p-salt"],["water","p-water"],["อัลมอนด์ป่น","p-almond"],["espresso","p-coffee"]]){
  assert.equal(window.rbSmartImportMatchLibrary(source,pipelineDb.ingredients).match?.id,id,"Expected confidence-scored Library match for "+source);
}
const crossCategoryBanana=window.rbSmartImportMatchLibrary("ripe bananas",[
  {id:"banana-valid",name:"Banana",nameEn:"Banana",categoryId:"fruits"},
  {id:"banana-spice-wrong",name:"Banana Spice",nameEn:"Banana Spice",aliases:["ripe bananas"],categoryId:"spices"}
]);
assert.equal(crossCategoryBanana.match?.id,"banana-valid",
  "A cross-category alias must never override the exact canonical ingredient in its correct category.");
const ambiguousSalt=window.rbSmartImportMatchLibrary("salt",[
  {id:"salt-a",name:"Salt",categoryId:"spices_seasonings"},
  {id:"salt-b",name:"Salt",categoryId:"spices_seasonings"}
]);
assert.equal(ambiguousSalt.match,null,"Ambiguous exact matches must remain unresolved rather than auto-selecting.");
assert.equal(ambiguousSalt.reason,"ambiguous");
console.log("PASS: four-layer Smart Import structural gate, non-fragmenting extraction, bilingual confidence matching and ambiguity quarantine.");


// Notes/Storage headings are section boundaries, never ingredient groups or candidates.
const notesIsolation=parse([
  "Notes isolation regression","Ingredients","100 g bread flour",
  "หมายเหตุ","เก็บแป้งในภาชนะปิดสนิทและหลีกเลี่ยงแสงแดด",
  "Storage","Store in a cool, dry place away from direct sunlight.",
  "[Ingredients]","20 g caster sugar"
].join("\n"));
assert.equal(notesIsolation.ingredients.length,2,
  "Thai and English Notes/Storage content must never leak into ingredient cards.");
assert.deepEqual(notesIsolation.ingredients.map(x=>x.name),["Bread Flour","Caster Sugar"],
  "Parsing must resume when a new Ingredients section starts after Notes/Storage.");
assert.equal(window.rbSmartImportClassifyLine("หมายเหตุ",{mode:"ingredients"}).section,"notes");
assert.equal(window.rbSmartImportClassifyLine("เก็บในภาชนะปิดสนิท",{mode:"notes"}).type,"metadata");
console.log("PASS: Thai/English Notes and Storage sections remain isolated from ingredient candidates.");


/* Ingredient Library matching regressions: descriptors are stripped before
   matching, bilingual base aliases resolve, and specific ingredient identities survive. */
pipelineDb.ingredients.push(
  {id:"p-butter",name:"Unsalted Butter",nameEn:"Unsalted Butter",nameTh:"เนยจืด",categoryId:"fats_oils"},
  {id:"p-chocolate-chips",name:"Chocolate Chips",nameEn:"Chocolate Chips",categoryId:"chocolate_cocoa"},
  {id:"p-chocolate-chip-singular",name:"Chocolate Chip",nameEn:"Chocolate Chip",categoryId:"chocolate_cocoa"},
  {id:"p-dark-chocolate",name:"Dark Chocolate",nameEn:"Dark Chocolate",categoryId:"chocolate_cocoa"},
  {id:"p-kosher-salt",name:"Kosher Salt",nameEn:"Kosher Salt",nameTh:"",categoryId:"spices_seasonings"},
  {id:"p-cocoa-generic",name:"Cocoa Powder",nameEn:"Cocoa Powder",nameTh:"ผงโกโก้",categoryId:"chocolate_cocoa"},
  {id:"p-cocoa-dutch",name:"Dutch-Process Cocoa Powder",nameEn:"Dutch-Process Cocoa Powder",nameTh:"",categoryId:"chocolate_cocoa"}
);
const ingredientIdentityRegression=parse([
  "Library Matching Regression","Ingredients",
  "45 ml hot water",
  "60 g water",
  "100 g Unsalted Butter",
  "1/8 tsp coarse kosher salt",
  "12 g Dutch-Process Cocoa Powder",
  "60 g dark chocolate chips"
].join("\n"));
assert.deepEqual(ingredientIdentityRegression.ingredients.map(x=>x.name),
  ["Water","Water","Unsalted Butter","Kosher Salt","Dutch-Process Cocoa Powder","Chocolate Chips"],
  "Temperature/state descriptors must match base Library ingredients without collapsing specific types.");
assert.equal(ingredientIdentityRegression.ingredients[0].used,45);
assert.equal(ingredientIdentityRegression.ingredients[0].usageUnit,"ml");
assert.equal(ingredientIdentityRegression.ingredients[1].used,60);
assert.equal(ingredientIdentityRegression.ingredients[1].usageUnit,"g");
assert.equal(ingredientIdentityRegression.ingredients[1].categoryId,"others");
assert.equal(ingredientIdentityRegression.ingredients[2].categoryId,"fats_oils");
assert.equal(ingredientIdentityRegression.ingredients[3].used,0.125);
assert.equal(ingredientIdentityRegression.ingredients[3].usageUnit,"tsp");
assert.equal(ingredientIdentityRegression.ingredients[4].name,"Dutch-Process Cocoa Powder",
  "Dutch-Process cocoa must remain distinct from generic Cocoa Powder.");
assert.equal(window.rbSmartImportMatchLibrary("Hot Water",pipelineDb.ingredients).match?.id,"p-water");
assert.equal(window.rbSmartImportMatchLibrary("Unsalted Butter",pipelineDb.ingredients).match?.id,"p-butter");
assert.equal(window.rbSmartImportMatchLibrary("dark chocolate chips",pipelineDb.ingredients).match?.id,"p-chocolate-chips",
  "Dark chocolate chips must resolve to Chocolate Chips, never Dark Chocolate.");
assert.equal(window.rbSmartImportMatchLibrary("coarse kosher salt",pipelineDb.ingredients).match?.id,"p-kosher-salt");
assert.equal(window.rbSmartImportMatchLibrary("Dutch-Process Cocoa Powder",pipelineDb.ingredients).match?.id,"p-cocoa-dutch");
assert.equal(window.rbSmartImportMatchLibrary("Dutch-Process Cocoa Powder",[
  {id:"generic-cocoa",name:"Cocoa Powder",nameEn:"Cocoa Powder",categoryId:"others"}
]).match,null,"Dutch-Process cocoa must not collapse into a generic cocoa Library item.");
assert.ok(!smartPipeline.includes("จับคู่แล้ว"),
  "Matched dropdown labels must not contain a matched-status prefix.");
assert.ok(!app.includes('value="matched" selected>ใช้ '),
  "The fallback Review renderer must show only the selected Library name.");
console.log("PASS: hot-water and unsalted-butter aliases, Kosher Salt identity, Dutch-Process cocoa specificity and clean matched labels.");
pipelineDb.ingredients=pipelineDb.ingredients.filter(item=>!["p-chocolate-chips","p-chocolate-chip-singular","p-dark-chocolate"].includes(String(item.id)));


// Method isolation and English plural Library matching regressions.
const pluralLibrary=[
  {id:"plural-egg",name:"Egg",nameEn:"Egg"},
  pipelineDb.ingredients.find(item=>String(item.id)==="p-banana"),
  {id:"plural-chip",name:"Chocolate Chip",nameEn:"Chocolate Chip"},
  {id:"plural-blueberry",name:"Blueberry",nameEn:"Blueberry"},
  {id:"plural-berry",name:"Berry",nameEn:"Berry"}
];
pipelineDb.ingredients.push(...pluralLibrary.filter(item=>!pipelineDb.ingredients.some(existing=>String(existing.id)===String(item.id))));
const noHeadingMethodRegression=parse([
  "Method Isolation Without Heading","Ingredients",
  "3 eggs","2 ripe bananas","100 g chocolate chips","150 g blueberries","150 g berries",
  "Preheat the oven to 180°C for 10 minutes.",
  "Mix the dry ingredients until combined.",
  "Bake at 180°C for 25 minutes."
].join("\n"));
assert.deepEqual(noHeadingMethodRegression.ingredients.map(x=>x.name),
  ["Egg","Banana","Chocolate Chip","Blueberry","Berry"],
  "Method sentences without a heading must never enter the ingredient cards.");
assert.equal(noHeadingMethodRegression.ingredients.length,5);
assert.match(noHeadingMethodRegression.instructions,/Preheat the oven/i);
assert.match(noHeadingMethodRegression.instructions,/Mix the dry ingredients/i);
assert.match(noHeadingMethodRegression.instructions,/Bake at 180°C/i);
const headedMethodRegression=parse([
  "Method Isolation With Heading","Ingredients","100 g flour",
  "Instructions:","Mix until combined.","Bake at 180°C for 25 minutes.",
  "วิธีทำ:","อุ่นเตาอบที่ 180°C เป็นเวลา 10 นาที","นำไปอบจนเข้ากัน"
].join("\n"));
assert.deepEqual(headedMethodRegression.ingredients.map(x=>x.name),["Flour"],
  "Instructions and Thai วิธีทำ headings must immediately stop ingredient collection.");
assert.match(headedMethodRegression.instructions,/Mix until combined/);
assert.match(headedMethodRegression.instructions,/อุ่นเตาอบที่ 180°C/);
for(const [source,id,canonical] of [
  ["3 eggs","plural-egg","Egg"],["2 ripe bananas","p-banana","Banana"],
  ["100 g chocolate chips","plural-chip","Chocolate Chip"],["150 g blueberries","plural-blueberry","Blueberry"],
  ["150 g berries","plural-berry","Berry"]
]){
  const parsed=parse("Plural Library Regression\nIngredients\n"+source);
  assert.equal(parsed.ingredients[0]?.name,canonical,
    source+" must resolve to the singular Library canonical name.");
  const sourceName=source.replace(/^\d+(?:\.\d+)?\s*/,"").replace(/^(?:g\s+)?/,"").replace(/^ripe\s+/,"");
  assert.equal(window.rbSmartImportMatchLibrary(sourceName,pluralLibrary).match?.id,id,
    source+" must match its singular Library record.");
}
for(const term of ["molasses","couscous","hummus","process"]){
  assert.equal(window.rbSmartImportMatchLibrary(term,[{id:term,name:term}]).match?.id,term,
    "Existing terminal s in "+term+" must not be stripped.");
}
pipelineDb.ingredients=pipelineDb.ingredients.filter(x=>!String(x.id).startsWith("plural-"));
const phasePartCategoryIsolation=parse([
  "Phase and category header isolation","Ingredients",
  "PHASE 1 — CAKE","PART 2: FILLING","TOPPING","For the ganache",
  "120 g flour","80 g sugar",
  "Mix the filling with 60 ml cream and rest for 10 minutes.",
  "Bake at 180°C for 20 minutes."
].join("\n"));
assert.deepEqual(phasePartCategoryIsolation.ingredients.map(x=>x.name),["Flour","Sugar"],
  "PHASE/PART and category headings plus weighted Method lines must never become ingredient cards.");
assert.deepEqual(phasePartCategoryIsolation.ingredients.map(x=>x.groupName),["For the ganache","For the ganache"],
  "The active category heading must remain the group for the following ingredient rows.");
assert.match(phasePartCategoryIsolation.instructions,/Mix the filling with 60 ml cream/);
assert.match(phasePartCategoryIsolation.instructions,/Bake at 180°C for 20 minutes/);
for(const heading of ["PHASE 1 — CAKE","PART 2: FILLING","TOPPING","For the ganache"])
  assert.equal(window.rbSmartImportClassifyLine(heading,{mode:"ingredients"}).type,"section_header",
    heading+" must be classified as a structural heading, not an ingredient.");
console.log("PASS: method-heading and no-heading isolation; plural ingredient matching and singular-safe exceptions.");
 
// Parent-component isolation: ingredient subheadings must not become components.
const parentComponentRegression=parse([
  "Parent Component Regression","Part 1: Cake Batter",
  "Egg yolks:","4 egg yolks","80 g Bakery Sugar",
  "Egg whites:","4 egg whites","60 g Bakery Sugar",
  "Method 1-8:","1. Mix the yolks and whites.",
  "Part 2: Toffee Topping","96 g salted butter"
].join("\n"));
assert.deepEqual(parentComponentRegression.components.map(x=>x.title),["Cake Batter","Toffee Topping"],
  "Egg yolks/whites are ingredient subheadings and must not create standalone components.");
assert.ok(parentComponentRegression.ingredients.filter(x=>x.groupName==="Cake Batter").length===4,
  "Egg yolk and egg white ingredients must stay inside Cake Batter.");
 
// Beurre Noisette preparation phrase and parenthetical culinary name belong in prep_note.
const beurreNoisetteRegression=parse([
  "Beurre Noisette Cake","Ingredients","Part 1: Cake Batter",
  "เนยจืดเคี่ยวจนเป็นสีน้ำตาล (Beurre Noisette) 45 g"
].join("\n"));
assert.equal(beurreNoisetteRegression.ingredients.length,1,
  "Beurre Noisette must remain one ingredient row.");
assert.equal(beurreNoisetteRegression.ingredients[0].name,"เนยจืด",
  "The main ingredient name must remain plain unsalted butter, without the preparation phrase.");
assert.equal(beurreNoisetteRegression.ingredients[0].used,45);
assert.equal(beurreNoisetteRegression.ingredients[0].usageUnit,"g");
assert.match(beurreNoisetteRegression.ingredients[0].preparationNote,/เคี่ยวจนเป็นสีน้ำตาล/,
  "The Thai browning preparation must be extracted into preparationNote.");
assert.match(beurreNoisetteRegression.ingredients[0].preparationNote,/Beurre Noisette/,
  "The parenthetical Beurre Noisette descriptor must also be retained in preparationNote.");
console.log("PASS: parent-component isolation and Beurre Noisette preparation-note extraction.");

// CHRONO fixture stays beside the base regressions to keep the PR merge conflict-free.
// CHRONO-BAUHAUS MONOLITH V.9.4: explicit sections, dotted groups,
// name-first delimiters and plus-separated measured compounds.
const chronoBauhausV94 = [
  "CHRONO-BAUHAUS MONOLITH V.9.4",
  "[SECTION I: PHASED INGREDIENTS & CONDITIONAL RATIOS]",
  "1.1 Base Crust & Roasted Buckwheat Tuile Matrix (ฐานกรุบกรอบบัควีทคั่ว)",
  "- แป้งสาลีอเนกประสงค์ (AP Flour, 10.5% protein) :: 84.5 g",
  "- แป้งบัควีทคั่ว (Roasted Buckwheat Flour) :: 36.25 g [ถ้าไม่มี ให้ใช้แป้งสาลีไม่ขัดสีแทน 100% ของส่วนนี้]",
  "- เนยจืดเย็นจัด (Cold Unsalted Butter, 82% fat) -> 68.4 g (หั่นเต๋า 6 mm)",
  "- น้ำตาลทรายแดงเข้ม (Dark Muscovado Sugar) : 41.8 g (หากความชื้นห้อง > 58% ให้ลดลง 4.5 g แล้วเพิ่มน้ำตาลทรายขาว 4.5 g)",
  "- เกลือทะเลป่นละเอียด (Fine Sea Salt) = 1.65 g (~0.28 tsp)",
  "- ไข่แดงไก่เบอร์ #1 (Egg Yolk) x 0.75 ฟอง (~14.25 g)",
  "1.2 Fermented Honey-Miso & Smoked Black Tea Bavarois (บาวารัวส์น้ำผึ้งมิโซะและชาดำรมควัน)",
  "- นมสดพาสเจอร์ไรส์ (Whole Milk, 3.8% fat) 165.0 ml + วิปปิ้งครีม (Heavy Cream, 35.1% fat) 190.0 ml",
  "- ใบชาดำรมควัน (Lapsang Souchong) 6.75 g (แช่สกัดเย็น 12 hr หรือสกัดร้อน 4.5 นาที @ 88°C)",
  "- มิโซะขาวหมัก (White Shiro Miso) 18.5 g (ละลายในนม 25 ml ก่อนผสม)",
  "- น้ำผึ้งป่าดิบ (Raw Wildflower Honey) 47.2 g",
  "- ไข่แดง (Egg Yolks) 54.0 g [3 ฟอง @ ~18g/yolk] + น้ำตาลทราย 19.5 g",
  "- เจลาตินผง 220 Bloom (Powdered Gelatin) 5.25 g + น้ำเย็นจัด 26.25 g (อัตราส่วน 1:5)",
  "- วิปปิ้งครีมตีตั้งยอดอ่อน (Semi-whipped Cream @ 35-40% overrun) 175.0 g",
  "1.3 Calamansi-Yuzu Acid Gel & Candied Ginger Brittle (เจลเปรี้ยวส้มจี๊ดยูซุและขิงเชื่อมกรอบ)",
  "- น้ำส้มจี๊ดคั้นสด 72.0 ml + น้ำส้มยูซุ 48.0 ml (รวม 120.0 ml)",
  "- น้ำตาลทรายขาว 38.0 g + น้ำเชื่อมกลูโคส DE 42 22.5 g",
  "- อะการ์ผง (Agar-Agar Powder) 1.45 g + แซนแทนกัม (Xanthan Gum) 0.18 g [ห้ามใส่เกิน 0.20 g เด็ดขาด]",
  "- ขิงอ่อนซอยฝอยเชื่อมกรอบ (Candied Young Ginger) 34.0 g (หั่นเต๋า 2.5 mm)",
  "1.4 Tempered 66% Dark Couverture Cage & Isomalt Lattice (โครงช็อกโกแลต 66% และตาข่ายไอโซมอลต์)",
  "- ดาร์กช็อกโกแลตคูเวอร์เจอร์ 66% (Cocoa Butter ~39%) 280.0 g (เผื่อสำรองสำหรับเทมเปอร์และซ่อมรอยต่อ 20%)",
  "- ไอโซมอลต์เม็ด (Isomalt) 190.0 g + น้ำกลั่น 19.0 ml + กรดทาร์ทาริก (Tartaric Acid) 0.15 g",
  "- เนยโกโก้พ่นสี (Cocoa Butter Spray, Bronze/Ochre) ปริมาณตามผิวแม่พิมพ์",
  "[SECTION II: DECISION GATES & EXECUTION WORKFLOW]",
  "[GATE 0 — PRE-FLIGHT CHECK]",
  "- ตรวจสอบอุณหภูมิห้องและค่าความชื้นสัมพัทธ์ (%RH) ก่อนชั่งวัตถุดิบ",
  "[STAGE 1: CRUST & TUILE]",
  "1.1 ร่อนแป้งสาลี แป้งบัควีท และเกลือเข้าด้วยกัน พักไว้ที่อุณหภูมิห้อง",
  "1.2 ใส่เนยเย็นเต๋า 6 mm กับน้ำตาลทรายแดงเข้มลงในโถ",
  "[STAGE 2: ACID GEL & GINGER BRITTLE]",
  "2.1 ผสมน้ำส้มจี๊ด น้ำส้มยูซุ น้ำตาล และกลูโคสในหม้อก้นหนา",
  "[STAGE 3: BAVAROIS & THERMAL CORE ASSEMBLY]",
  "3.1 บลูมเจลาตินกับน้ำเย็นทิ้งไว้ 10 นาที",
  "[STAGE 4: CHOCOLATE CAGE & ISOMALT LATTICE]",
  "4.1 เทมเปอร์ดาร์กช็อกโกแลตตามกราฟความร้อน",
  "[STAGE 5: FINAL ASSEMBLY & PLATING WINDOW]",
  "5.1 วางฐานครัสต์บัควีทลงบนจานเสิร์ฟ"
].join("\n");
const chronoParsed = parse(chronoBauhausV94);
console.log("CHRONO V9.4 DIAGNOSTIC rows:", chronoParsed.ingredients.map((item,index)=>`${index+1}. ${item.groupName} | ${item.name} | ${item.used} ${item.usageUnit}`).join("\n"));
console.log("CHRONO V9.4 CLASSIFICATION:", chronoParsed.pipeline.classifiedLines.filter(item=>item.index>=0).map(item=>`${item.index+1}. ${item.type} | ${item.raw}`).join("\n"));
assert.equal(chronoParsed.ingredients.length, 28,
  "All 20 SECTION I source rows must yield 28 separate ingredient cards after splitting plus compounds.");
const chronoGroupNames = [
  "Base Crust & Roasted Buckwheat Tuile Matrix (ฐานกรุบกรอบบัควีทคั่ว)",
  "Fermented Honey-Miso & Smoked Black Tea Bavarois (บาวารัวส์น้ำผึ้งมิโซะและชาดำรมควัน)",
  "Calamansi-Yuzu Acid Gel & Candied Ginger Brittle (เจลเปรี้ยวส้มจี๊ดยูซุและขิงเชื่อมกรอบ)",
  "Tempered 66% Dark Couverture Cage & Isomalt Lattice (โครงช็อกโกแลต 66% และตาข่ายไอโซมอลต์)"
];
const chronoGroupCounts = chronoGroupNames.map(group =>
  chronoParsed.ingredients.filter(item => item.groupName === group).length
);
assert.deepEqual(chronoGroupCounts, [6, 10, 7, 5],
  "Each numbered ingredient section must retain its full expected count after plus splitting.");
console.log("CHRONO V9.4 GROUP COUNTS 1.1–1.4:", JSON.stringify(chronoGroupCounts));
console.log("CHRONO V9.4 PLUS-SPLIT ROWS:", JSON.stringify(chronoParsed.ingredients.map(item => ({
  group: chronoGroupNames.indexOf(item.groupName) + 1,
  name: item.name, used: item.used, unit: item.usageUnit, source: item.sourceText
}))));
const chronoPercentRows = chronoParsed.ingredients.filter(item =>
  /%/.test([item.name, item.quantityNote, item.preparationNote, item.sourceText].join(" "))
);
assert.equal(chronoPercentRows.length, 8,
  "All eight ingredient rows carrying percentage identity or preparation metadata must be retained.");
const chronoPercentEvidence = chronoPercentRows.map(item =>
  [item.name, item.quantityNote, item.preparationNote, item.sourceText].join(" ")
).join(" ");
for (const token of ["10.5%", "100%", "82%", "58%", "3.8%", "35.1%", "35-40%", "66%", "39%", "20%"]) {
  assert.ok(chronoPercentEvidence.includes(token), "Percentage metadata must not be lost: " + token);
}
console.log("CHRONO V9.4 PERCENT ROWS:", JSON.stringify(chronoPercentRows.map(item => ({
  group: chronoGroupNames.indexOf(item.groupName) + 1,
  name: item.name, used: item.used, unit: item.usageUnit,
  quantityNote: item.quantityNote, preparationNote: item.preparationNote, source: item.sourceText
}))));
const cocoaButterSpray = chronoParsed.ingredients.find(item =>
  /Cocoa Butter Spray/i.test(item.sourceText || "")
);
assert.ok(cocoaButterSpray, "Unquantified Cocoa Butter Spray must remain an ingredient row.");
assert.equal(cocoaButterSpray.name, "เนยโกโก้พ่นสี",
  "The as-needed quantity phrase must not contaminate the ingredient name.");
assert.equal(cocoaButterSpray.quantityNote, "ตามผิวแม่พิมพ์",
  "The mold-surface amount instruction must be retained as a quantity note.");
assert.equal(cocoaButterSpray.used, "",
  "An as-needed ingredient must not receive an invented numeric quantity.");

assert.deepEqual(
  chronoParsed.ingredients.map(item => item.groupName).filter((value, index, all) => index === 0 || value !== all[index - 1]),
  [
    "Base Crust & Roasted Buckwheat Tuile Matrix (ฐานกรุบกรอบบัควีทคั่ว)",
    "Fermented Honey-Miso & Smoked Black Tea Bavarois (บาวารัวส์น้ำผึ้งมิโซะและชาดำรมควัน)",
    "Calamansi-Yuzu Acid Gel & Candied Ginger Brittle (เจลเปรี้ยวส้มจี๊ดยูซุและขิงเชื่อมกรอบ)",
    "Tempered 66% Dark Couverture Cage & Isomalt Lattice (โครงช็อกโกแลต 66% และตาข่ายไอโซมอลต์)"
  ],
  "All four numbered ingredient groups must remain separate and retain their headings."
);
assert.ok(chronoParsed.ingredients.some(item => item.used === 84.5 && item.usageUnit === "g"));
assert.ok(chronoParsed.ingredients.some(item => item.used === 0.75 && item.usageUnit === "pcs"));
assert.ok(chronoParsed.ingredients.some(item => item.used === 165 && item.usageUnit === "ml"));
assert.ok(chronoParsed.ingredients.some(item => item.used === 190 && item.usageUnit === "ml"));
assert.ok(chronoParsed.ingredients.some(item => item.used === 26.25 && item.usageUnit === "g"));
assert.ok(chronoParsed.ingredients.some(item => item.used === 0.15 && item.usageUnit === "g"));
assert.match(chronoParsed.instructions, /GATE 0/);
assert.match(chronoParsed.instructions, /STAGE 5/);
assert.ok(!chronoParsed.ingredients.some(item => /GATE|STAGE|ตรวจสอบ|ร่อนแป้ง|วางฐานครัสต์/i.test(item.name)),
  "SECTION II gates, stage labels and execution steps must never become ingredient cards.");
console.log("PASS: CHRONO-BAUHAUS V9.4 section isolation, dotted ingredient groups, delimiters and compound quantities.");
console.log("CHRONO V9.4 parsed ingredient rows:", chronoParsed.ingredients.map((item,index)=>`${index+1}. ${item.groupName} | ${item.name} | ${item.used} ${item.usageUnit}`).join("\\n"));

 // Title Case subgroup headings without punctuation are detected from the following measured row.
const activeStarterRegression=parse([
  "Active Starter Loaf","Ingredients",
  "Active Sourdough Starter",
  "* 25 g active sourdough starter (100% hydration)"
].join("\n"));
assert.equal(activeStarterRegression.ingredients.length,1,
  "The Title Case subgroup heading must not become an ingredient card.");
assert.equal(activeStarterRegression.ingredients[0].name,"Active Sourdough Starter",
  "The measured sourdough starter row must remain the ingredient.");
assert.equal(activeStarterRegression.ingredients[0].used,25);
assert.equal(activeStarterRegression.ingredients[0].usageUnit,"g");
assert.equal(activeStarterRegression.ingredients[0].groupName,"Active Sourdough Starter",
  "The measured row must retain its structural subgroup.");
const standaloneActiveLevainRegression=parse([
  "Active Levain",
  "* 100 g active levain"
].join("\n"));
assert.equal(standaloneActiveLevainRegression.ingredients.length,1,
  "A standalone Title Case subgroup heading must be recognized without an Ingredients heading.");
assert.equal(standaloneActiveLevainRegression.ingredients[0].name,"Active Levain");
assert.equal(standaloneActiveLevainRegression.ingredients[0].used,100);
assert.equal(standaloneActiveLevainRegression.ingredients[0].groupName,"Active Levain");
assert.equal(window.rbSmartImportClassifyLine("Active Levain",{
  mode:"auto",nextLine:"* 100 g active levain"
}).type,"section_header");
assert.equal(window.rbSmartImportClassifyLine("Active Levain",{
  mode:"auto",nextLine:"* 100 g active levain"
}).groupName,"Active Levain",
  "A two-word Title Case heading must be retained as the group when the next measured row has a Markdown bullet.");
assert.notEqual(window.rbSmartImportClassifyLine("Active Levain",{
  mode:"auto",nextLine:"Mix until smooth."
}).type,"section_header",
  "A Title Case phrase without a measured following row must not be promoted to a subgroup.");
assert.equal(window.rbSmartImportClassifyLine("Active Sourdough Starter",{
  mode:"ingredients",nextLine:"* 25 g active sourdough starter (100% hydration)"
}).type,"section_header");
for(const unmeasured of ["To Taste","Pinch","A Pinch","Pinch Of Salt"]){
  assert.equal(window.rbSmartImportClassifyLine(unmeasured,{
    mode:"ingredients",nextLine:"* 25 g active sourdough starter (100% hydration)"
  }).type,"ingredient_candidate",
  unmeasured+" is a non-numeric ingredient line, not a Title Case subgroup heading.");
}
console.log("PASS: Title Case lookahead subgroup detection and unmeasured ingredient false-positive guards.");

// General invariants: structural headers, method verbs without a heading, and paired quantities.
const structuralHeaderInvariant=parse([
  "Generic Structural Header Invariant","Ingredients",
  "Cake Components","Levain Preparation",
  "25 g water","50 g bread flour",
  "Filling Components","20 g caster sugar",
  "The dough is mixed until smooth."
].join("\n"));
assert.deepEqual(structuralHeaderInvariant.ingredients.map(item=>item.name),["Water","Bread Flour","Caster Sugar"],
  "Header/sub-header text must never be prepended to the following ingredient name.");
assert.deepEqual(structuralHeaderInvariant.ingredients.map(item=>item.groupName),["Levain Preparation","Levain Preparation","Filling Components"],
  "Nested structural headings must leave the deepest active subgroup without merging header text into ingredient names.");
assert.ok(structuralHeaderInvariant.instructions.includes("The dough is mixed until smooth."),
  "A method clause without an Instructions heading must leave ingredient mode.");

for(const methodLine of [
  "The dough is mixed until smooth.",
  "The filling is heated and then poured into the mould.",
  "The syrup should be boiled until it thickens.",
  "The batter was folded gently before baking."
]){
  const parsedMethod=parse(["Generic Method Verb Invariant","Ingredients","100 g flour",methodLine,"20 g sugar"].join("\n"));
  assert.deepEqual(parsedMethod.ingredients.map(item=>item.name),["Flour"],
    "Method verbs must close ingredient mode without an Instructions heading: "+methodLine);
  assert.ok(parsedMethod.instructions.includes(methodLine),"Method text must be retained: "+methodLine);
}

const independentlyMeasuredMix=parse([
  "Independent Compound Quantity Invariant","Ingredients",
  "25 g water + 10 g salt",
  "100 g flour"
].join("\n"));
assert.deepEqual(independentlyMeasuredMix.ingredients.map(item=>String(item.name).toLowerCase()),["water","salt","flour"],
  "Each measured side of a '+' compound must become its own ingredient before Library matching.");
assert.deepEqual(independentlyMeasuredMix.ingredients.map(item=>item.used),[25,10,100],
  "Each split ingredient must retain its own quantity.");
assert.deepEqual(independentlyMeasuredMix.ingredients.map(item=>item.usageUnit),["g","g","g"],
  "Each split ingredient must retain its own unit.");

for(const [left,right] of [["25 g water","10 g salt"],["40 ml milk","15 g sugar"],["2 eggs","30 g flour"]]){
  const property=parse(["Compound Property Invariant","Ingredients",left+" + "+right].join("\n"));
  assert.equal(property.ingredients.length,2,"Every fully quantified '+' pair must produce exactly two ingredient rows.");
  assert.ok(property.ingredients.every(item=>Number(item.used)>0),"Both sides of a '+' pair must retain positive quantities.");
}
console.log("PASS: general structural-header isolation, no-heading method-verb boundaries, and independent compound-quantity extraction.");

const outlineFixture=[
 "Layered dessert","Ingredients","1.1 Vanilla layer (ชั้นวานิลลา)",
 "100 g sugar","5 g gelatin","Mixing notes for this layer",
 "1.2 Chocolate layer (ชั้นช็อกโกแลต)","100 g sugar","5 g gelatin",
 "Part 1: Filling","20 ml milk","Step 1: Topping","30 g cream",
 ...Array.from({length:8},(_,i)=>[(2+i)+".1 Layer "+(i+1)+" (ชั้น)", "10 g sugar","2 g gelatin"].join("\n")),
 "Instructions","Mix until smooth."
].join("\n");
const outlineResult=parse(outlineFixture);
assert.equal(outlineResult.ingredients.length,22,"All measured rows across layers must survive.");
assert.equal(outlineResult.ingredients.filter(x=>String(x.name).toLowerCase()==="sugar").length,10);
assert.equal(outlineResult.ingredients.filter(x=>String(x.name).toLowerCase()==="gelatin").length,10);
assert.ok(outlineResult.ingredients.some(x=>x.groupName==="Vanilla layer (ชั้นวานิลลา)"));
assert.ok(outlineResult.ingredients.some(x=>x.groupName==="Chocolate layer (ชั้นช็อกโกแลต)"));
assert.equal(outlineResult.smartImportDiagnostics.missingMeasuredLines.length,0);
assert.ok(outlineResult.instructions.includes("Mix until smooth."));
for(const [heading,expected] of [["1.1 Cream (ครีม)","Cream (ครีม)"],["1.2 Syrup (น้ำเชื่อม)","Syrup (น้ำเชื่อม)"],["Part 1: Filling","Filling"],["Step 1: Topping","Topping"]]){
 const result=parse(["Outline invariant","Ingredients",heading,"20 g sugar","Instructions","Mix well."].join("\n"));
 assert.equal(result.ingredients.length,1);
 assert.equal(result.ingredients[0].groupName,expected);
}
const decimalAmount=parse(["Decimal invariant","Ingredients","1.2 g salt"].join("\n"));
assert.equal(decimalAmount.ingredients[0].used,1.2);
console.log("PASS: numbered bilingual outlines and repeated measured ingredients across long recipes.");

const multiSectionStressFixture=[
 "Fermented Honey-Miso & Smoked Black Tea Bavarois",
 "=== COMPOSITION MAP ===",
 "[SECTION Bavarois]",
 "[GATE 1 :: Tea Infusion]",
 "[STAGE 1 -> Smoked Tea]",
 "1.1 Tea Infusion",
 "12 g smoked black tea",
 "250 g cream",
 "1.2 Honey-Miso",
 "Fermented Honey = 40 g",
 "White Miso -> 8 g",
 "Sea Salt: 2 g",
 "1.3 Bavarois Base",
 "100 g milk + 80 g cream",
 "4 g gelatin",
 "[GATE 2 :: Assembly]",
 "[STAGE 2 -> Finish]",
 "1.4 Finish",
 "20 g sugar",
 "10 g cocoa butter",
 "=== END COMPOSITION ===",
 "Instructions",
 "Fold gently until combined."
].join("\n");
const multiSectionStress=parse(multiSectionStressFixture);
const stressDiag=multiSectionStress.smartImportDiagnostics;
console.log("MULTI_SECTION_STRESS_DIAGNOSTICS "+JSON.stringify(stressDiag));
assert.equal(stressDiag.rawLines,23,"Stress diagnostic must account for every source line.");
assert.equal(stressDiag.headersGatesStagesSkipped,11,"===, SECTION/GATE/STAGE and 1.x lines must be structural headers.");
assert.equal(stressDiag.candidateIngredientLines,9,"Every source ingredient line, including the compound line, must be counted.");
assert.equal(stressDiag.splitPlusRows,2,"The single '+' source line must produce two independent draft rows.");
assert.equal(stressDiag.splitSourceLineCount,1,"The '+' source line must be disclosed as one split source line.");
assert.equal(stressDiag.mergedLineCount,0,"No source lines may be silently merged.");
assert.equal(stressDiag.finalDraftItems,10,"All ten ingredient rows must survive into the draft.");
assert.equal(stressDiag.missingMeasuredLines.length,0,"No measured candidate may disappear silently.");
assert.equal(multiSectionStress.ingredients.length,10);
assert.deepEqual(multiSectionStress.ingredients.map(item=>item.used),[12,250,40,8,2,100,80,4,20,10]);
assert.deepEqual(multiSectionStress.ingredients.slice(5,7).map(item=>item.name.toLowerCase()),["milk","cream"]);
assert.ok(multiSectionStress.ingredients.some(item=>item.groupName==="Tea Infusion"));
assert.ok(multiSectionStress.ingredients.some(item=>item.groupName==="Honey-Miso"));
assert.ok(multiSectionStress.ingredients.some(item=>item.groupName==="Bavarois Base"));
assert.ok(multiSectionStress.ingredients.some(item=>item.groupName==="Finish"));
assert.ok(stressDiag.headerLines.some(item=>item.kind==="gate"));
assert.ok(stressDiag.headerLines.some(item=>item.kind==="stage"));
assert.ok(stressDiag.droppedLines.every(item=>item.reason),"Every dropped line must carry an explicit reason.");
assert.ok(stressDiag.skippedLines.some(item=>item.reason==="retained_recipe_title"),"The recipe title must be accounted as retained, not dropped.");
assert.ok(stressDiag.skippedLines.some(item=>item.reason==="routed_to_instructions"),
  "Method lines must be reported as routed, not silently discarded.");
console.log("PASS: multi-section stress test for outline numbering, delimiter quantities, structural gates/stages and lossless '+' splitting.");


// ---- PR #90 regression: verb-like ingredient nouns, x delimiter, trailing %, thousands separator ----
{
  const rowsOf = (lines) => parse(lines.join("\n"));
  const names = (p) => p.ingredients.map((x) => String(x.name));

  const warm = rowsOf(["Verb-like ingredient noun", "Ingredients", "Warm milk 200 ml", "100 g flour", "20 g sugar"]);
  assert.equal(warm.ingredients.length, 3, "Warm milk 200 ml must remain an ingredient and not close ingredient mode.");
  assert.ok(!/100 g flour|20 g sugar|Warm milk/i.test(String(warm.instructions || "")),
    "Ingredient lines must not be copied into instructions.");

  const creamCheese = rowsOf(["Verb-like ingredient noun", "Ingredients", "Cream cheese 200 g", "100 g sugar", "2 eggs"]);
  assert.equal(creamCheese.ingredients.length, 3, "Cream cheese 200 g must remain an ingredient.");
  assert.ok(names(creamCheese).some((n) => /cream cheese/i.test(n)));

  const creamStrength = rowsOf(["Verb-like ingredient noun", "Ingredients", "Cream 35% 200 ml", "50 g sugar"]);
  assert.ok(creamStrength.ingredients.some((x) => Number(x.used) === 200 && x.usageUnit === "ml"));

  const tartar = rowsOf(["Verb-like ingredient noun", "Ingredients", "Cream of tartar 2 g", "100 g sugar"]);
  assert.equal(tartar.ingredients.length, 2, "Cream of tartar 2 g must remain an ingredient.");

  const realMethod = rowsOf(["Method boundary", "Ingredients", "100 g flour", "Cream the butter and sugar until pale.", "20 g sugar"]);
  assert.deepEqual(realMethod.ingredients.map((x) => String(x.name).toLowerCase()), ["flour"],
    "A real method sentence beginning with Cream must still close ingredient mode.");

  const pancakeMix = rowsOf(["x delimiter", "Ingredients", "Pancake mix 200 g"]);
  assert.ok(names(pancakeMix).some((n) => /pancake mix/i.test(n)), "A name ending in x must not be truncated.");
  const beeswax = rowsOf(["x delimiter", "Ingredients", "Beeswax 5 g"]);
  assert.ok(names(beeswax).some((n) => /beeswax/i.test(n)), "A name ending in x must not be truncated.");
  const spacedX = rowsOf(["x delimiter", "Ingredients", "Egg Yolk x 3 pcs"]);
  assert.ok(spacedX.ingredients.some((x) => Number(x.used) === 3 && x.usageUnit === "pcs"),
    "A whitespace-separated x delimiter must still produce a quantity.");
  assert.equal(spacedX.ingredients[0].name, "Egg Yolk", "The x delimiter must not remain in the ingredient name.");

  const butterPercent = rowsOf(["Percent", "Ingredients", "Butter 82%", "100 g flour"]);
  assert.ok(!butterPercent.ingredients.some((x) => Number(x.used) === 82 && x.usageUnit === "%"),
    "A trailing percentage without weight must not become a quantity.");
  const chocolatePercent = rowsOf(["Percent", "Ingredients", "Dark chocolate 66%", "100 g flour"]);
  assert.ok(!chocolatePercent.ingredients.some((x) => Number(x.used) === 66 && x.usageUnit === "%"),
    "Chocolate strength without weight must not become a quantity.");

  const thousand = rowsOf(["Thousands", "Ingredients", "1,000 g sugar"]);
  assert.ok(thousand.ingredients.some((x) => Number(x.used) === 1000 && x.usageUnit === "g"),
    "1,000 g must be one thousand grams.");
  const decimalComma = rowsOf(["Thousands", "Ingredients", "1,5 kg flour"]);
  assert.ok(decimalComma.ingredients.some((x) => Number(x.used) === 1.5 && x.usageUnit === "kg"),
    "A decimal comma such as 1,5 kg must still be 1.5.");

  console.log("PASS: PR #90 regression — verb-like ingredient nouns, x delimiter, trailing percent, thousands separator.");
}
