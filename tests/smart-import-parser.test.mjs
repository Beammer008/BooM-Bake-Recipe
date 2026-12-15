import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app = await readFile("app.js", "utf8");
const smartFixes = await readFile("smart-import-fixes.js", "utf8");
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


const thaiSouffle=parse("ซูเฟล่คลาสสิก (Classic Soufflé)\n\n[ส่วนผสม]\n- เตรียมพิมพ์\n  เนยจืดสำหรับทาพิมพ์ 20 g\n  น้ำตาลทรายหรือผงโกโก้สำหรับกรุพิมพ์ 25 g\n- ฐานคัสตาร์ด\n  นมสด 200 ml\n  น้ำตาลทราย 40 g\n  ไข่แดง 3 ฟอง\n  แป้งข้าวโพดหรือแป้งสาลี 20 g\n  เนยจืด 15 g\n  กลิ่นวานิลลาหรือเหล้ากรองด์มาร์นิเยร์ 15-20 ml\n- เมอแรงก์\n  ไข่ขาว 4 ฟอง\n  น้ำตาลทราย 60 g\n  เกลือป่น 1 หยิบมือ\n\n[วิธีทำแบบละเอียด]\n1. เตรียมพิมพ์และเตาอบ\n  - วอร์มเตาอบที่ 190°C\n  - ทาเนยด้านในพิมพ์ซูเฟล่จากล่างขึ้นบนให้ทั่ว\n  - เทน้ำตาลหรือผงโกโก้กลิ้งให้ติดทั่วผิว พักพิมพ์ไว้ในตู้เย็น\n2. ทำฐานคัสตาร์ด\n  - ผสมไข่แดง น้ำตาล และแป้งให้เข้ากัน\n  - อุ่นนมสดจนร้อนจัดแล้วค่อยๆ เทลงคนให้เข้ากัน\n  - นำกลับขึ้นตั้งไฟอ่อนคนตลอดเวลาจนข้นขึ้น\n  - ยกลงจากเตา ใส่เนยและวานิลลาหรือกรองด์มาร์นิเยร์คนให้เนียน แล้วพักให้อุ่นลงเล็กน้อย\n3. ตีเมอแรงก์\n  - ตีไข่ขาวกับเกลือจนเกิดฟองละเอียด\n  - ค่อยๆ ทยอยใส่น้ำตาลทราย\n  - ตีต่อจนตั้งยอดอ่อนถึงปานกลาง เนื้อเนียนเงาและยืดหยุ่น ไม่แห้งแตก\n4. ตะล่อมส่วนผสม\n  - ตักเมอแรงก์ประมาณ 1/3 ลงผสมในฐานคัสตาร์ดคนให้เข้ากันเพื่อปรับเนื้อ\n  - เทกลับลงในชามเมอแรงก์ที่เหลือ\n  - ใช้พายยางตะล่อมจากล่างขึ้นบนและหมุนชามไปพร้อมกันอย่างเบามือจนเข้ากันเป็นเนื้อเดียว โดยยังเหลือฟองอากาศให้มากที่สุด\n5. อบและเสิร์ฟทันที\n  - ตักส่วนผสมใส่พิมพ์ให้เกือบเต็ม ปาดหน้าให้เรียบ\n  - ใช้นิ้วลูบรอบขอบด้านในเล็กน้อยเพื่อให้ซูเฟล่ขึ้นตรง\n  - วางบนถาดอบแล้วนำเข้าอบทันที 12-18 นาที (ห้ามเปิดเตาอบช่วงแรก)\n  - เมื่อขึ้นฟูและสีสวยให้นำออกจากเตาและเสิร์ฟทันทีก่อนยุบตัว");
assert.equal(thaiSouffle.recipeName,"ซูเฟล่คลาสสิก (Classic Soufflé)");
assert.equal(thaiSouffle.ingredients.length,11,"Souffle ingredient count");
assert.equal(thaiSouffle.ingredients[7].used,15,"Range quantity should use its lower bound for numeric storage");
assert.match(thaiSouffle.ingredients[7].quantityNote,/15-20/);
assert.deepEqual(thaiSouffle.components.map(x=>x.title),["เตรียมพิมพ์","ฐานคัสตาร์ด","เมอแรงก์"]);
assert.equal(thaiSouffle.components.map(x=>x.ingredients.length).join(","),"2,6,3");
assert.equal(thaiSouffle.ingredients[10].usageUnit,"pinch","Pinch unit must be preserved");
assert.equal(thaiSouffle.instructions.split("\n").filter(line=>/^\s*(?:\d+[.)]|[-*•])\s+/.test(line)).length,22,"All numbered method headings and substeps must remain in the Method text");
assert.match(thaiSouffle.instructions,/วอร์มเตาอบที่ 190°C/);
assert.match(thaiSouffle.instructions,/เสิร์ฟทันทีก่อนยุบตัว/);
assert.ok(thaiSouffle.ingredients.every(x=>x.groupName),"Ingredients must stay inside their component groups");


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
assert.ok(app.includes('choiceType==="one-of" ? null'),"One-of choices must bypass automatic Library matching.");
assert.ok(app.includes("ใช้เฉพาะสูตรนี้ ไม่เพิ่ม Library"),
  "Unmatched and alternative ingredients must default to recipe-only, not auto-create Library records.");
assert.ok(app.includes("alternativeDetails:JSON.parse(tr.dataset.alternativeDetails||'[]')"),
  "Alternative metadata must survive recipe save and reload.");
assert.ok(app.includes('choiceType:"",alternatives:[],alternativeDetails:[]'),
  "An explicitly selected Library option must become a single canonical ingredient.");
assert.ok(app.includes('v.ingredientId ? db.ingredients.find'),
  "Explicit Library selection must be linked even when the source was an alternative choice.");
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
const reviewRenderer=new Function("$","pendingSmartIngredients","db","esc","displayName","pendingSmartRecipeContent",
  "let renderSmartImportReview;"+app.slice(reviewStart,reviewEnd)+";return renderSmartImportReview;")(
    id=>id==="smartImportReviewList"?reviewList:reviewPreview,
    reviewPending,reviewDb,escapeHtml,reviewDisplayName,{});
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
    "addIngredientRow","persist","renderLibrary","calculate","closeSmartImport","queueRecipeDraftSave","alert","confirm",
    "let pendingSmartRecipeContent={};"+app.slice(applyStart,applyEnd)+";return applySmartImportReview;")(
      id=>elements[id]||null,reviewPending,rbUiFakeDb,reviewDisplayName,normCore,
      name=>rbUiFakeDb.ingredients.find(x=>normCore(x.name)===normCore(name)),()=>"test-new-id",rbUiFakeWindow,
      item=>{if(item&&item.name)added.push(item);},()=>{},()=>{},()=>{},()=>{},()=>{},()=>{},()=>true);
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

/* 10.4.76 regression: component titles are identified by the following Ingredients section,
   including names absent from a fixed pastry-vocabulary list. */
const sevenLayer=parse([
  "THE EMERALD OF SIAM (7-LAYER ENTREMET)",
  "สูตรโดย: AI Patisserie Challenge",
  "Composition",
  "Seven distinct layers assembled into one entremet.",
  "Layer 1: Pandan Joconde",
  "Ingredients",
  "120 g cake flour",
  "Method",
  "Whisk the eggs and sugar until ribbon stage.",
  "Layer 2: Black Sesame & Toasted Oat Praline Feuilletine",
  "Ingredients",
  "80 g black sesame seeds",
  "Method",
  "Fold the sesame praline through the feuilletine.",
  "Layer 3: Smoked Palm Sugar Sea Salt Caramel",
  "Ingredients",
  "100 g palm sugar",
  "Method",
  "Cook the palm sugar caramel and add sea salt.",
  "Layer 4: Roasted Fresh Coconut Jelly/Compote",
  "Ingredients",
  "150 g fresh coconut",
  "Method",
  "Roast the coconut and set the compote.",
  "Layer 5: Pandan Coconut Cremeux",
  "Ingredients",
  "100 g coconut cream",
  "Method",
  "Cook the cremeux and chill.",
  "Layer 6: Light Coconut Mascarpone Mousse",
  "Ingredients",
  "200 g mascarpone",
  "Method",
  "Fold the whipped cream into the mousse.",
  "Layer 7: Emerald Mirror Glaze",
  "Ingredients",
  "120 g white chocolate",
  "Method",
  "Blend the glaze and pour over the frozen entremet.",
  "Decoration",
  "Ingredients",
  "12 pieces toasted coconut chips",
  "Optional Ingredients",
  "Ingredients",
  "2 g pandan extract"
].join("\n"));
assert.deepEqual(sevenLayer.components.map(x=>x.title),[
  "Pandan Joconde",
  "Black Sesame & Toasted Oat Praline Feuilletine",
  "Smoked Palm Sugar Sea Salt Caramel",
  "Roasted Fresh Coconut Jelly/Compote",
  "Pandan Coconut Cremeux",
  "Light Coconut Mascarpone Mousse",
  "Emerald Mirror Glaze",
  "Decoration",
  "Optional Ingredients"
],"All seven custom layer names plus separate Decoration and Optional Ingredients sections must be preserved.");
assert.equal(sevenLayer.ingredients.length,9,"Every measured ingredient across seven layers, decoration and optional ingredients must be retained.");
assert.ok(!sevenLayer.ingredients.some(x=>/AI Patisserie|Composition|Seven distinct layers/.test(x.name)),
  "Recipe credit and Composition overview must never become ingredients.");
for(const step of [
  "Whisk the eggs and sugar until ribbon stage.",
  "Fold the sesame praline through the feuilletine.",
  "Cook the palm sugar caramel and add sea salt.",
  "Roast the coconut and set the compote.",
  "Cook the cremeux and chill.",
  "Fold the whipped cream into the mousse.",
  "Blend the glaze and pour over the frozen entremet."
])assert.ok(sevenLayer.instructions.includes(step),"Missing method step: "+step);
assert.equal(sevenLayer.rawSource.includes("Layer 1: Pandan Joconde"),true,
  "The untouched original source must remain available for audit.");
console.log("PASS: seven custom entremet layers, Decoration, Optional Ingredients, recipe credit, Composition, and all method steps.");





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

/* 10.4.77 exact-source acceptance fixture: THE EMERALD OF SIAM.
   This is the user's complete supplied recipe, not a synthetic layer-name sample. */
const emeraldExactSource = String.raw`============================================================
THE EMERALD OF SIAM (7-LAYER ENTREMET)
สูตรโดย: AI Patisserie Challenge (Inspired by Chef Mira)
============================================================

[LAYER 1: Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)]
- ไข่ขาว 95g + น้ำตาลทราย 25g (ตีเมอแรงก์)
- ไข่ไก่ 110g + น้ำตาลไอซิ่ง 85g + อัลมอนด์ป่น (Fine almond flour) 90g
- แป้งเค้ก 20g + เนยจืดละลาย 20g
- สารสกัดใบเตยเข้มข้นสกัดเย็น (Cold-pressed pandan extract) 15ml
>> วิธีทำ: ตีอัลมอนด์+ไอซิ่ง+ไข่จนฟู ตะล่อมแป้งและเนย+ใบเตย แล้วตะล่อมเมอแรงก์ อบ 190°C นาน 8 นาที

[LAYER 2: Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)]
- ข้าวโอ๊ตและงาดำคั่วบดหยาบ 50g
- แผ่นเวเฟอร์กรอบ Feuilletine 35g
- White chocolate 34% (ละลาย) 40g
- Homemade Coconut & Almond Praline paste 60g
- เนยจืดละลาย 15g + เกลือทะเล Flakes 1/2 tsp
>> วิธีทำ: ผสมของกรอบทั้งหมด คลุกช็อกโกแลตและพราลีนให้เคลือบบางๆ รีดแบน 2 mm แช่แข็ง

[LAYER 3: Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)]
- น้ำตาลมะพร้าวอัมพวา 80g + น้ำตาลทราย 40g
- หัวกะทิสด (Fresh coconut cream) 75ml (อบควันเทียน 2 รอบ)
- เนยจืดคุณภาพสูง 35g + Fleur de sel (ดอกเกลือ) 1 tsp
- แผ่นเจลาติน (Gold 200 Bloom) 1.5g
>> วิธีทำ: เคี่ยวน้ำตาลจนคาราเมลสีอำพัน ค่อยๆ เทกะทิอบควันเทียนอุ่นๆ และเนย คนจนเข้ากัน ใส่เจลาตินบลูม แช่แข็งในพิมพ์วงแหวน 6 นิ้ว

[LAYER 4: Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)]
- เนื้อมะพร้าวอ่อนเผาหั่นเต๋าเล็ก 80g
- น้ำมะพร้าวน้ำหอม 120ml
- น้ำตาลทราย 25g
- เจลาตินแผ่น (Gold) 3.5g
- ผิวมะนาว (Lime zest) 1/2 tsp
>> วิธีทำ: ต้มน้ำมะพร้าว+น้ำตาล ใส่เจลาตินและเนื้อมะพร้าวอ่อน ผิวมะนาว เททับลงบนชั้นคาราเมล (Layer 3) แช่แข็งให้เป็น Insert

[LAYER 5: Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)]
- กะทิสด 100ml + นมสด 50ml + ใบเตยสดคั้นข้น 30ml
- ไข่แดง 45g + น้ำตาลทราย 30g
- White chocolate 34% 65g
- เจลาตินแผ่น 3g + เนยจืดเย็น 20g
>> วิธีทำ: ทำแบบ Creme Anglaise (ต้มกะทินม+ใบเตย เทใส่ไข่แดง+น้ำตาล ตั้งไฟ 82°C) เทราดช็อกโกแลตและเจลาติน ปั่น Hand blender ให้เนียน แช่แข็งใน Insert

[LAYER 6: Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)]
- Mascarpone cheese 120g
- Coconut cream (กะทิหัวเข้มข้น) 100ml
- Italian Meringue (ไข่ขาว 40g + น้ำเชื่อมเดือด 118°C จากน้ำตาล 60g+น้ำ 20g)
- Whipping cream 35% (ตี Soft peak) 160g
- เจลาตินแผ่น 6g + Vanilla bean 1/2 ฝัก
>> วิธีทำ: ตีมาสคาร์โปนกับกะทิและวานิลลา ใส่เจลาตินละลาย ตะล่อม Italian meringue ตามด้วยวิปครีมเบามือ (ใช้เป็นตัวหุ้มเค้กหลัก)

[LAYER 7: Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)]
- น้ำตาลทราย 150g + น้ำเปล่า 75g + กลูโคสไซรัป 150g
- นมข้นหวาน 100g + White chocolate 150g
- เจลาตินแผ่น 10g (Bloom)
- สารสกัดใบเตยธรรมชาติ + สีเขียวมรกตธรรมชาติ (Natural emerald green)
>> วิธีทำ: ต้มน้ำ+น้ำตาล+กลูโคส เทราดช็อกโกแลต นมข้น เจลาติน ปั่น Hand blender ห้ามให้มีฟองอากาศ ใช้ราดที่อุณหภูมิ 32-34°C บนเค้กที่แข็งจัด (-20°C)

[DECORATION & ASSEMBLY]
- ประกอบแบบ Upside-down ในพิมพ์ซิลิโคนวงแหวน 8 นิ้ว (Mousse -> Insert layers -> Crunch -> Joconde) แช่แข็งข้ามคืน
- ถอดพิมพ์ ราด Emerald Mirror Glaze ให้เงาวับเหมือนมรกต
- ตกแต่งฐานด้วย Toasted Coconut Flakes & งาดำคั่วบด
- ด้านบนประดับด้วยเกลียวใบเตยชุบน้ำเชื่อม, ช็อกโกแลตขาวรูปใบไม้พ่น Velvet, แผ่นทองคำเปลว 24K และแผ่นครัมเบิลกรอบ`;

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

const emeraldExact = parse(emeraldExactSource);
console.log("EMERALD_EXACT_IMPORT_RESULT", JSON.stringify({
  recipeName: emeraldExact.recipeName,
  componentTitles: emeraldExact.components.map(c=>c.title),
  ingredientCount: emeraldExact.ingredients.length,
  ingredients: emeraldExact.ingredients.map(x=>({name:x.name,used:x.used,unit:x.usageUnit,group:x.groupName,source:x.sourceOriginalText||x.sourceText||"",quantityNote:x.quantityNote||"",preparationNote:x.preparationNote||""})),
  sourceCredit:emeraldExact.sourceCredit,
  instructionCount: emeraldExact.instructions.split("\n").filter(Boolean).length,
  instructions: emeraldExact.instructions,
  notes: emeraldExact.notes,
  productionDetails: emeraldExact.productionDetails,
  rawSourcePreserved: emeraldExact.rawSource===emeraldExactSource
}));
assert.equal(emeraldExact.recipeName,"THE EMERALD OF SIAM (7-LAYER ENTREMET)");
assert.ok(emeraldExact.rawSource===emeraldExactSource,"The complete exact original source must be preserved.");
for (const title of [
  "Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)",
  "Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)",
  "Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)",
  "Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)",
  "Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)",
  "Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)",
  "Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)",
  "Decoration & Assembly"
]) assert.ok(emeraldExact.components.some(c=>c.title===title),"Exact recipe component missing: "+title);
assert.ok(emeraldExact.ingredients.length>0,"Exact recipe must yield ingredient rows.");
for (const marker of ["ตีอัลมอนด์+ไอซิ่ง+ไข่จนฟู","รีดแบน 2 mm","อบควันเทียน 2 รอบ","แช่แข็งให้เป็น Insert","ตั้งไฟ 82°C","ใช้เป็นตัวหุ้มเค้กหลัก","32-34°C","แผ่นทองคำเปลว 24K"])
  assert.ok(emeraldExactSource.includes(marker),"Original recipe source marker missing: "+marker);
assert.match(emeraldExact.instructions,/ตีอัลมอนด์/);
assert.match(emeraldExact.instructions,/32-34°C/);
assert.match(emeraldExact.instructions,/แผ่นทองคำเปลว 24K/);
assert.ok(emeraldExact.components.some(c=>c.title==="Decoration & Assembly"),"Decoration & Assembly must be a named component.");
assert.ok(emeraldExact.ingredients.some(x=>/ไข่ขาว/.test(x.name)&&Number(x.used)===40),"Italian Meringue egg white must be expanded into a measured ingredient.");
assert.ok(emeraldExact.ingredients.some(x=>/^น้ำตาล$/.test(x.name)&&Number(x.used)===60),"The source-defined syrup sugar must be extracted without renaming it.");
assert.ok(emeraldExact.ingredients.filter(x=>x.subRecipeName==="Italian Meringue").length===3,"Nested ingredients must retain their subrecipe label.");
assert.ok(emeraldExact.ingredients.some(x=>/น้ำ/.test(x.name)&&Number(x.used)===20),"Italian Meringue syrup water must be expanded into a measured ingredient.");
assert.ok(emeraldExact.ingredients.some(x=>/เจลาตินแผ่น/.test(x.name)&&Number(x.used)===10),"Mirror glaze gelatin with a trailing Bloom note must parse.");
assert.ok(!emeraldExact.ingredients.some(x=>/ตกแต่งฐาน|ด้านบนประดับ|ประกอบแบบ|ถอดพิมพ์/.test(x.name)),"Assembly and decoration instructions must never become ingredients.");
assert.ok(emeraldExact.instructions.includes("ประกอบแบบ Upside-down"),"Upside-down assembly instruction must remain in Method.");
assert.ok(emeraldExact.instructions.includes("ถอดพิมพ์ ราด Emerald Mirror Glaze"),"Glazing instruction must remain in Method.");
assert.ok(emeraldExact.instructions.includes("ตกแต่งฐานด้วย Toasted Coconut Flakes"),"Base decoration instruction must remain in Method.");
assert.ok(emeraldExact.instructions.includes("ด้านบนประดับด้วยเกลียวใบเตย"),"Top decoration instruction must remain in Method.");
assert.equal(emeraldExact.ingredients.length,57,"Every measured, unquantified and decoration ingredient in all seven layers must be retained, including both halves of shared-quantity compound ingredients.");
assert.equal(emeraldExact.ingredients.filter(x=>x.used!==""&&x.used!=null).length,45,"Only independently measured ingredients are assigned quantities; shared totals remain notes until divided.");
assert.ok(emeraldExact.ingredients.find(x=>/หัวกะทิสด/.test(x.name))?.preparationNote?.includes("อบควันเทียน"),"Coconut cream smoking preparation note must stay attached to its ingredient.");
const sharedOatSesame=emeraldExact.ingredients.filter(x=>["ข้าวโอ๊ต","งาดำ"].includes(x.name)&&String(x.groupName||"").includes("Black Sesame & Toasted Oat"));
assert.deepEqual(sharedOatSesame.map(x=>x.name),["ข้าวโอ๊ต","งาดำ"],"A Thai shared-quantity line must become separate Oat and Sesame ingredients.");
assert.ok(sharedOatSesame.every(x=>x.used===""&&x.usageUnit===""),"The shared 50g total must not be double-counted on both ingredient rows.");
assert.ok(sharedOatSesame.every(x=>x.quantityNote.includes("50 g")&&x.preparationNote.includes("คั่วบดหยาบ")),"The combined quantity and shared roasting / coarse-grinding note must be preserved.");
const sharedPraline=emeraldExact.ingredients.filter(x=>["Coconut","Almond"].includes(x.name));
assert.deepEqual(sharedPraline.map(x=>x.name),["Coconut","Almond"],"Homemade Coconut & Almond Praline paste must expose both base ingredients.");
assert.ok(sharedPraline.every(x=>x.used===""&&x.quantityNote.includes("60 g")),"The combined 60g praline amount must be preserved without assigning 60g to each component.");
assert.ok(sharedPraline.every(x=>x.preparationNote.includes("Homemade Praline paste")),"Homemade Praline paste must remain as preparation context, not become an ingredient name.");
assert.ok(emeraldExact.ingredients.every(x=>x.sourceOriginalText||x.sourceText),"Every imported ingredient must retain its original source line for audit.");
const exactMethodLines=[...emeraldExactSource.matchAll(/^>>\s*วิธีทำ:\s*(.+)$/gm)].map(x=>x[1].trim());
for(const step of exactMethodLines)assert.ok(emeraldExact.instructions.includes(step),"Every original layer method line must remain in Method: "+step.slice(0,45));
const assemblyStart=emeraldExactSource.indexOf("[DECORATION & ASSEMBLY]");
const assemblyLines=emeraldExactSource.slice(assemblyStart).split("\n").filter(line=>/^[-*•]\s*/.test(line)).map(line=>line.replace(/^[-*•]\s*/,"").trim());
for(const step of assemblyLines)assert.ok(emeraldExact.instructions.includes(step),"Every original assembly instruction must remain in Method: "+step.slice(0,45));
assert.ok(!emeraldExact.ingredients.some(x=>/^(?:Homemade|Praline paste)$/.test(x.name)),"Preparation descriptors must not be created as separate ingredients.");
assert.equal(emeraldExact.sourceCredit,"AI Patisserie Challenge (Inspired by Chef Mira)","The original recipe credit must be preserved as recipe metadata.");
assert.equal(emeraldExact.ingredients.filter(x=>x.used!==""&&x.used!=null).length,45,"The six decoration ingredients and six shared/unquantified ingredients must not receive invented amounts.");
assert.equal(emeraldExact.ingredients.filter(x=>x.used===""||x.used==null).length,12,"All unquantified source ingredients must remain visible without fabricated quantities.");
const decorationExpected=["Toasted Coconut Flakes","งาดำ","ใบเตย","ช็อกโกแลตขาว","ทองคำเปลว","ครัมเบิล"];
const decorationRows=emeraldExact.ingredients.filter(x=>x.groupName==="Decoration");
assert.deepEqual(decorationRows.map(x=>x.name),decorationExpected,"Every garnish named in both decoration source lines must become a separate ingredient row in source order.");
assert.ok(decorationRows.every(x=>x.used===""&&x.usageUnit===""&&x.quantityNote.includes("ไม่ระบุปริมาณ")&&x.reviewRequired),"Decoration rows must remain quantity-blank and visibly require review, never invent quantities.");
assert.ok(decorationRows.every(x=>x.sourceOriginalText&&x.preparationNote),"Every decoration row must retain its exact source line and its preparation / finish note.");
assert.deepEqual(emeraldExact.components.find(x=>x.title==="Decoration")?.ingredients.map(x=>x.name),decorationExpected,"Decoration ingredients must be grouped under a clear Decoration heading.");
assert.ok(emeraldExact.instructions.includes("ตกแต่งฐานด้วย Toasted Coconut Flakes & งาดำคั่วบด"),"The base decoration instruction must also remain in Method.");
assert.ok(emeraldExact.instructions.includes("ด้านบนประดับด้วยเกลียวใบเตยชุบน้ำเชื่อม"),"The top decoration instruction must also remain in Method.");
const expectedGroupCounts=[
 ["Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)",8],
 ["Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)",8],
 ["Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)",6],
 ["Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)",5],
 ["Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)",8],
 ["Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)",8],
 ["Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)",8],
 ["Decoration",6]
];
assert.deepEqual(expectedGroupCounts.map(([title])=>[title,emeraldExact.ingredients.filter(x=>x.groupName===title).length]),expectedGroupCounts,"Every extracted ingredient must remain in its correct recipe heading, with no missing or extra rows.");
assert.ok(emeraldExact.ingredients.every(x=>x.sourceOriginalText||x.sourceText),"No ingredient row may lose its original source line.");
const expectedRows=[
 ["ไข่ขาว","95","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["น้ำตาลทราย","25","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["ไข่ไก่","110","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["น้ำตาลไอซิ่ง","85","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["อัลมอนด์ป่น (Fine almond flour)","90","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["แป้งเค้ก","20","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["เนยจืดละลาย","20","g","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["สารสกัดใบเตยเข้มข้นสกัดเย็น (Cold-pressed pandan extract)","15","ml","Pandan Joconde Biscuit (ฐานบิสกิตใบเตยอัลมอนด์)"],
 ["ข้าวโอ๊ต","","","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["งาดำ","","","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["แผ่นเวเฟอร์กรอบ Feuilletine","35","g","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["White chocolate 34% (ละลาย)","40","g","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["Coconut","","","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["Almond","","","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["เนยจืดละลาย","15","g","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["เกลือทะเล Flakes","0.5","tsp","Black Sesame & Toasted Oat Praline Feuilletine (ชั้นกรอบงาดำโอ๊ตพราลีน)"],
 ["น้ำตาลมะพร้าวอัมพวา","80","g","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["น้ำตาลทราย","40","g","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["หัวกะทิสด (Fresh coconut cream)","75","ml","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["เนยจืดคุณภาพสูง","35","g","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["Fleur de sel (ดอกเกลือ)","1","tsp","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["แผ่นเจลาติน (Gold 200 Bloom)","1.5","g","Smoked Palm Sugar Sea Salt Caramel (คาราเมลน้ำตาลมะพร้าวอบควันเทียน)"],
 ["เนื้อมะพร้าวอ่อนเผาหั่นเต๋าเล็ก","80","g","Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)"],
 ["น้ำมะพร้าวน้ำหอม","120","ml","Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)"],
 ["น้ำตาลทราย","25","g","Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)"],
 ["เจลาตินแผ่น (Gold)","3.5","g","Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)"],
 ["ผิวมะนาว (Lime zest)","0.5","tsp","Roasted Fresh Coconut Jelly / Compote (เยลลี่เนื้อมะพร้าวเผา)"],
 ["กะทิสด","100","ml","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["นมสด","50","ml","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["ใบเตยสดคั้นข้น","30","ml","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["ไข่แดง","45","g","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["น้ำตาลทราย","30","g","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["White chocolate 34%","65","g","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["เจลาตินแผ่น","3","g","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["เนยจืดเย็น","20","g","Pandan Coconut Cremeux (ครีมมูสใบเตยกะทิเนื้อละมุน)"],
 ["Mascarpone cheese","120","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["Coconut cream (กะทิหัวเข้มข้น)","100","ml","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["ไข่ขาว","40","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["น้ำตาล","60","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["น้ำ","20","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["Whipping cream 35% (ตี Soft peak)","160","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["เจลาตินแผ่น","6","g","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["Vanilla bean","0.5","pcs","Light Coconut Mascarpone Mousse (มูสกะทิมาสคาร์โปนเนื้อเบา)"],
 ["น้ำตาลทราย","150","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["น้ำเปล่า","75","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["กลูโคสไซรัป","150","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["นมข้นหวาน","100","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["White chocolate","150","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["เจลาตินแผ่น","10","g","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["สารสกัดใบเตยธรรมชาติ","","","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["สีเขียวมรกตธรรมชาติ (Natural emerald green)","","","Emerald Mirror Glaze (หน้าเคลือบกระจกสีเขียวมรกต)"],
 ["Toasted Coconut Flakes","","","Decoration"],
 ["งาดำ","","","Decoration"],
 ["ใบเตย","","","Decoration"],
 ["ช็อกโกแลตขาว","","","Decoration"],
 ["ทองคำเปลว","","","Decoration"],
 ["ครัมเบิล","","","Decoration"]
];
assert.deepEqual(
  emeraldExact.ingredients.map(x=>[x.name,String(x.used??""),x.usageUnit||"",x.groupName||""]),
  expectedRows,
  "Every one of the 57 ingredient identities, quantities, units and section assignments must exactly match the Golden Test."
);




console.log("PASS: full exact THE EMERALD OF SIAM source fixture parsed; see diagnostic output for every extracted row and method.");

// Trigger exact-source Emerald acceptance checks against current app.js.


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




// The final browser parser must preserve the exact full Emerald recipe, not only
// the legacy parser tested above.
const finalEmerald = parse(emeraldExactSource);
assert.equal(finalEmerald.ingredients.length, 57, "Final live parser must retain all 57 exact-source ingredient rows.");
for (const method of exactMethodLines) assert.ok(finalEmerald.instructions.includes(method), "Final live parser lost an original method: " + method.slice(0,50));
for (const step of assemblyLines) assert.ok(finalEmerald.instructions.includes(step), "Final live parser lost an assembly step: " + step.slice(0,50));
assert.deepEqual(finalEmerald.ingredients.map(x=>[x.name,String(x.used??""),x.usageUnit||"",x.groupName||""]),expectedRows,"Final live parser must not drop or alter any exact-source ingredient.");
console.log("PASS: final browser parser preserves every exact Emerald ingredient and method.");

console.log("PASS: final Smart Import layer, seven-layer English, Thai method separation, and implicit-method stress tests.");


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


// Run the final reasoning layer over the full seven-layer Emerald stress fixture.
// Every ingredient is already represented in its component list; Method references
// must not create a second cost row or alter the exact source-ordered Method.
const emeraldReasoningDb={ingredients:emeraldExact.ingredients.map((item,index)=>({
  id:"emerald-"+index,
  name:item.name,
  aliases:[item.name]
}))};
const emeraldReasoningWindow={parseSmartRecipeContent:parse};
new Function("window","db",intelligenceSource)(emeraldReasoningWindow,emeraldReasoningDb);
const emeraldWithReasoning=emeraldReasoningWindow.parseSmartRecipeContent(emeraldExactSource);
assert.equal(emeraldWithReasoning.ingredients.length,emeraldExact.ingredients.length,
  "The seven-layer Emerald fixture must not gain duplicate ingredient rows from its Method.");
assert.deepEqual(emeraldWithReasoning.instructions,emeraldExact.instructions,
  "The seven-layer Emerald Method must remain byte-for-byte unchanged after reasoning.");
assert.equal(emeraldWithReasoning.rawSource,emeraldExactSource,
  "The seven-layer Emerald original source must remain intact.");
console.log("PASS: full seven-layer Emerald fixture remains unchanged after final ingredient reasoning layer.");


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
