import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile("app.js", "utf8");
const start = app.lastIndexOf("const prepWords=[");
const end = app.indexOf("  function shownName(item){", start);
assert.ok(start >= 0 && end > start, "Final recipe ingredient matcher must exist");
const matcherSource = app.slice(start, end);
const norm = value => String(value || "").normalize("NFKC").toLowerCase()
  .replace(/[‐‑‒–—]/g, "-").replace(/[^\p{L}\p{N}%]+/gu, " ")
  .trim().replace(/\s+/g, " ");
const db = { ingredients: [
  {name:"Unsalted Butter",nameTh:"เนยจืด",nameEn:"Unsalted Butter",aliases:["butter","เนยสด"]},
  {name:"Water",nameTh:"น้ำเปล่า",nameEn:"Water",aliases:["น้ำ","น้ำอุ่น","น้ำร้อน"]},
  {name:"Coffee",nameTh:"กาแฟ",nameEn:"Coffee",aliases:["กาแฟผง","ผงกาแฟ","instant coffee","espresso"]},
  {name:"Milk",nameTh:"นมสด",nameEn:"Milk",aliases:["นม","นมสด"]},
  {name:"Honey",nameTh:"น้ำผึ้ง",nameEn:"Honey",aliases:["น้ำผึ้ง","honey"]},
  {name:"Whipping Cream",nameTh:"วิปปิ้งครีม",nameEn:"Whipping Cream",aliases:["วิปปิ้งครีม","whipping cream"]},
  {name:"Yuzu Juice",nameTh:"น้ำส้มยูซุ",nameEn:"Yuzu Juice",aliases:["น้ำส้มยูซุ","yuzu juice"]},
  {name:"Granulated Sugar",nameTh:"น้ำตาลทราย",nameEn:"Granulated Sugar",aliases:["น้ำตาลทรายขาว"]},
  {name:"All-Purpose Flour",nameTh:"แป้งอเนกประสงค์",nameEn:"All-Purpose Flour",aliases:["all purpose flour","plain flour"]},
  {name:"Dark Chocolate",nameTh:"ดาร์กช็อกโกแลต",nameEn:"Dark Chocolate",aliases:["dark chocolate"]},
  {name:"Dark Chocolate 70%",nameTh:"ดาร์กช็อกโกแลต 70%",nameEn:"Dark Chocolate 70%",aliases:[]},
  {name:"Dark Chocolate 55%",nameTh:"ดาร์กช็อกโกแลต 55%",nameEn:"Dark Chocolate 55%",aliases:[]},
  {name:"Coconut Sugar",nameTh:"น้ำตาลมะพร้าว",nameEn:"Coconut Sugar",aliases:[]},
  {name:"Oat",nameTh:"ข้าวโอ๊ต",nameEn:"Oat",aliases:["oats","rolled oats"]},
  {name:"Coconut",nameTh:"มะพร้าว",nameEn:"Coconut",aliases:["coconut meat"]},
  {name:"Almond",nameTh:"อัลมอนด์",nameEn:"Almond",aliases:["almonds"]},
  {name:"Palm Sugar",nameTh:"น้ำตาลโตนด",nameEn:"Palm Sugar",aliases:["palmyra sugar","sugar palm","palm jaggery"]},
  {name:"Coconut Milk",nameTh:"กะทิ",nameEn:"Coconut Milk",aliases:["กะทิ"]},
  {name:"Coconut Cream",nameTh:"หัวกะทิเข้มข้น",nameEn:"Coconut Cream",aliases:["coconut cream","thick coconut cream","หัวกะทิ","กะทิหัวเข้มข้น"]},
  {name:"Pandan Juice",nameTh:"น้ำใบเตย",nameEn:"Pandan Juice",aliases:[]},
  {name:"Food Coloring",nameTh:"สีผสมอาหาร",nameEn:"Food Coloring",aliases:[]},
  {name:"Gelatin",nameTh:"เจลาติน",nameEn:"Gelatin",aliases:["gelatine"]},
  {name:"Hazelnut",nameTh:"เฮเซลนัต",nameEn:"Hazelnut",aliases:[]},
  {name:"Raspberry",nameTh:"ราสป์เบอร์รี",nameEn:"Raspberry",aliases:[]},
  {name:"Lemon",nameTh:"เลมอน",nameEn:"Lemon",aliases:[]},
  {name:"Sea Salt",nameTh:"เกลือทะเล",nameEn:"Sea Salt",aliases:["fine sea salt"]},
  {name:"Brown Sugar",nameTh:"น้ำตาลทรายแดง",nameEn:"Brown Sugar",aliases:["light brown sugar"]},
  {name:"Sesame Seeds",nameTh:"งา",nameEn:"Sesame Seeds",aliases:["sesame"]},
  {name:"Cocoa Butter",nameTh:"เนยโกโก้",nameEn:"Cocoa Butter",aliases:[]},
  {name:"Freeze-Dried Raspberry Pieces",nameTh:"ราสป์เบอร์รีฟรีซดรายแบบชิ้น",nameEn:"Freeze-Dried Raspberry Pieces",aliases:[]}
] };
const dictionaryStart=app.indexOf("const REBEL_INGREDIENT_DICTIONARY = [");
const dictionaryEnd=app.indexOf("const REBEL_INGREDIENT_BRANDS",dictionaryStart);
assert.ok(dictionaryStart>=0&&dictionaryEnd>dictionaryStart,"Actual ingredient dictionary with runtime aliases must exist");
const dictionary = new Function("rebelNormalize",
  app.slice(dictionaryStart,dictionaryEnd)+"; return REBEL_INGREDIENT_DICTIONARY;"
)(value=>norm(value));
const brandsStart=app.indexOf("const REBEL_INGREDIENT_BRANDS = [");
const brandsEnd=app.indexOf("];",brandsStart)+2;
const brands=new Function(app.slice(brandsStart,brandsEnd)+"; return REBEL_INGREDIENT_BRANDS;")();
const recipeAliasStart=app.indexOf("const recipeAliasEntries=[");
const recipeAliasEnd=app.indexOf("];",recipeAliasStart)+2;
const recipeAliases=new Function(app.slice(recipeAliasStart,recipeAliasEnd)+"; return recipeAliasEntries;")();
recipeAliases.forEach(entry=>{
  const existing=dictionary.find(item=>norm(item.name)===norm(entry.name));
  if(!existing)dictionary.push(entry);
  else entry.terms.forEach(term=>{if(!existing.terms.some(value=>norm(value)===norm(term)))existing.terms.push(term);});
});
const recognitionStart=app.indexOf("function rebelFindDictionary(name)");
const recognitionEnd=app.indexOf("\nfunction autoAssignIngredientType",recognitionStart);
assert.ok(recognitionStart>=0&&recognitionEnd>recognitionStart,"Runtime brand-aware ingredient recognizer must exist");
const recognizeRebelIngredient=new Function("rebelNormalize","REBEL_INGREDIENT_BRANDS","REBEL_INGREDIENT_DICTIONARY",
  app.slice(recognitionStart,recognitionEnd)+"; return recognizeRebelIngredient;"
)(value=>norm(value),brands,dictionary);
const {parseName,resolve} = new Function("norm","db","REBEL_INGREDIENT_DICTIONARY","restoreIfHidden","recognizeRebelIngredient",
  matcherSource + "; return {parseName,resolve};")(norm,db,dictionary,item=>item,recognizeRebelIngredient);
const cases = [
  ["เนยจืดละลาย","Unsalted Butter","Melted"],
  ["น้ำเย็น","Water","Cold"],
  ["น้ำอุ่น","Water","Warm"],
  ["น้ำร้อน","Water","Hot"],
  ["ผงกาแฟ","Coffee","Powder"],
  ["กาแฟผง","Coffee","Powder"],
  ["Coffee Powder","Coffee","Powder"],
  ["เจลาตินผง","Gelatin","Powder"],
  ["Hazelnut คั่วสับ","Hazelnut","Roasted"],
  ["Raspberry สด","Raspberry","Fresh"],
  ["melted unsalted butter","Unsalted Butter","Melted"],
  ["cold water","Water","Cold"],
  ["gelatin powder","Gelatin","Powder"],
  ["roasted chopped hazelnut","Hazelnut","Roasted"],
  ["fresh raspberries","Raspberry","Fresh"],
  ["Lemon Juice","Lemon","Juice"],
  ["Fine Sea Salt","Sea Salt","Fine"],
  ["นมพาสเจอไรด์","Milk",""],
  ["เกลือทะเลป่น","Sea Salt",""],
  ["น้ำผึ้งป่า","Honey",""],
  ["วิปปิ้งครีมตี","Whipping Cream",""],
  ["น้ำส้มยูซุ","Yuzu Juice",""],
  ["Cocoa Butter","Cocoa Butter",""],
  ["Freeze-dried raspberry pieces","Freeze-Dried Raspberry Pieces",""]
];
for (const [source, expected, note] of cases) {
  const parsed = parseName(source);
  const matched = resolve(source);
  assert.equal(matched?.name, expected, source + " should match " + expected);
  if(note) assert.ok(parsed.note.includes(note), source + " should retain preparation note " + note);
}
const freezeDried=parseName("Freeze-dried raspberry pieces");
assert.equal(freezeDried.base,"Freeze-dried raspberry pieces","freeze-dried form must remain identity-defining");
assert.equal(resolve("Freeze-dried raspberry pieces")?.name,"Freeze-Dried Raspberry Pieces");
assert.equal(resolve("Fine Sea Salt")?.name,"Sea Salt","fine sea salt must not collapse to generic Salt");
assert.equal(resolve("Lemon Juice")?.name,"Lemon","lemon juice follows the user's whole-lemon purchase model");
assert.equal(resolve("Cocoa Butter")?.name,"Cocoa Butter");
assert.equal(resolve("น้ำตาลมะพร้าว ตรามิตรผล")?.name,"Coconut Sugar",
  "Thai brand suffixes must resolve to the bilingual Coconut Sugar Library entry.");
assert.equal(recognizeRebelIngredient("น้ำตาลมะพร้าว ตรามิตรผล")?.brand,"ตรามิตรผล",
  "The complete Thai brand name must be retained as the recognized brand.");
assert.equal(resolve("น้ำตาลมะพร้าว ตรามิตรผล")?.name,"Coconut Sugar",
  "The active Library resolver must map a branded Thai ingredient to the bilingual default record.");
assert.equal(resolve("น้ำตาลโตนด")?.name,"Palm Sugar",
  "Palm sugar must remain distinct from Coconut Sugar in the default Library.");
assert.equal(resolve("น้ำตาลโตนด ตรามิตรผล")?.name,"Palm Sugar",
  "Brand suffixes must not prevent a palm sugar Library match.");
assert.equal(resolve("แป้งอเนกประสงค์ (All purpose flour)")?.name,"All-Purpose Flour",
  "A mixed Thai-English name with an English parenthetical alias must resolve to one Library item.");
assert.equal(parseName("Dark Chocolate 70%").base,"Dark Chocolate 70%",
  "Chocolate strength must stay in the ingredient identity.");
assert.equal(resolve("Dark Chocolate 70%")?.name,"Dark Chocolate 70%",
  "An exact 70% chocolate Library variant must match exactly.");
assert.equal(resolve("Dark Chocolate 55%")?.name,"Dark Chocolate 55%",
  "A 55% chocolate variant must not collapse into the 70% item.");
assert.equal(resolve("Dark Chocolate 64%"),null,
  "An unavailable chocolate strength must not fall back to generic dark chocolate.");
console.log("PASS: preparation variants, Lemon Juice→Lemon, Fine Sea Salt→Sea Salt, Cocoa Butter, and freeze-dried raspberry identity.");
assert.ok(app.includes('"sea salt flakes","sea salt flake","flake sea salt","fleur de sel","fleur de sel flakes","ดอกเกลือ","เกลือทะเลflake"'),"Singular and plural Sea Salt Flake source names must resolve to Flaky Sea Salt.");

const thaiCases=[
  ["น้ำตาลทรายขาว","Granulated Sugar"],
  ["น้ำตาลมะพร้าว","Coconut Sugar"],
  ["หัวกะทิ","Coconut Cream"],
  ["หางกะทิ","Coconut Milk"],
  ["น้ำใบเตย","Pandan Juice"],
  ["สีผสมอาหาร","Food Coloring"],
  ["นมเย็นจัด","Milk"],
  ["น้ำเย็นจัด","Water"],
  ["น้ำอุ่น","Water"],
  ["ผงกาแฟ","Coffee"],
  ["เนยจืดนิ่ม","Unsalted Butter"],
  ["เนยจืดสำหรับรีด","Unsalted Butter"]
];
for(const [source,expected] of thaiCases){
  const matched=resolve(source);
  assert.equal(matched?.name,expected,source+" should map to "+expected);
}
assert.ok(parseName("เนยจืดนิ่ม").note.includes("Softened"),"soft butter wording must remain as a preparation note");
assert.ok(parseName("เนยจืดสำหรับรีด").note.includes("For lamination"),"lamination butter wording must remain as a preparation note");
assert.ok(parseName("นมเย็นจัด").note.includes("Ice-cold"),"ice-cold milk wording must remain as a preparation note");
assert.ok(parseName("น้ำเย็นจัด").note.includes("Ice-cold"),"ice-cold water wording must remain as a preparation note");
assert.ok(parseName("หัวกะทิ").note.some(x=>/Thick coconut cream/i.test(x)),"หัวกะทิ must be identified as thick coconut cream");
assert.ok(parseName("หางกะทิ").note.some(x=>/Thin coconut milk/i.test(x)),"หางกะทิ must be identified as thin coconut milk");
console.log("PASS: Thai ingredient aliases for sugar, coconut milk, pandan, coloring, milk/water and butter preparation.");
const pineappleIdentity=parseName("สับปะรด");
assert.equal(pineappleIdentity.base,"สับปะรด","Pineapple must not be parsed as the Thai word for chopped.");
const choppedCoconut=parseName("มะพร้าวสับ");
assert.equal(choppedCoconut.base,"มะพร้าว","A true Thai chopped suffix must still be recognized.");
assert.ok(choppedCoconut.note.includes("Chopped"),"Thai chopped preparation must remain as a note.");




// Exercise the actual Smart Import candidate resolver, not only the legacy resolver.
const activeDb={ingredients:db.ingredients.slice()};
activeDb.ingredients.push(
  {name:"Flaky Sea Salt",nameTh:"เกลือทะเลเกล็ด",nameEn:"Flaky Sea Salt",aliases:["sea salt flakes","flaky salt","sea salt flake","เกลือทะเลflake"]},
  {name:"Mascarpone",nameTh:"มาสคาร์โปเน",nameEn:"Mascarpone",aliases:["mascarpone cheese"]},
  {name:"Lime",nameTh:"ไลม์",nameEn:"Lime",aliases:["lime zest","zest of lime"]},
  {name:"Coconut Sugar Amphawa",nameTh:"น้ำตาลมะพร้าว",nameEn:"Coconut Sugar",brand:"อัมพวา",aliases:[]}
);
const activeCandidatesStart=app.lastIndexOf("function rebelSmartCandidates(name) {");
const activeCandidatesEnd=app.indexOf("\nfunction findRebelSmartMatch",activeCandidatesStart);
assert.ok(activeCandidatesStart>=0&&activeCandidatesEnd>activeCandidatesStart,"The live Smart Import candidate resolver must exist.");
const activeVariantStart=app.indexOf("function rebelIngredientMatchVariants(name) {");
const activeVariantEnd=app.indexOf("\nfunction rebelSmartCandidates",activeVariantStart);
const activeVariants=new Function("rebelNormalize",app.slice(activeVariantStart,activeVariantEnd)+";return rebelIngredientMatchVariants;")(norm);
const isGenericButter=value=>["butter","เนย","เนยสด"].includes(norm(value));
const isButterTerm=value=>/\bbutter\b/.test(norm(value))||norm(value).includes("เนย");
const actualCandidates=new Function("db","rebelNormalize","rebelIsGenericButter","rebelIsButterTerm","rebelIngredientMatchVariants","recognizeRebelIngredient",
  app.slice(activeCandidatesStart,activeCandidatesEnd)+";return rebelSmartCandidates;"
)(activeDb,norm,isGenericButter,isButterTerm,activeVariants,recognizeRebelIngredient);
const active={rebelSmartCandidates:actualCandidates};
const activeMatch = name => active.rebelSmartCandidates(parseName(name).base || name);
for (const [source, expected] of [
  ["Lemon Juice","Lemon"],
  ["Fine Sea Salt","Sea Salt"],
  ["Cocoa Butter","Cocoa Butter"],
  ["Freeze-dried raspberry pieces","Freeze-Dried Raspberry Pieces"],
  ["fresh raspberries","Raspberry"]
]) {
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" must resolve to exactly one Library record");
  assert.equal(hits[0].name,expected,source+" must resolve to "+expected);
}
const flakySaltMatch=activeMatch("Sea Salt Flake");
assert.equal(flakySaltMatch.length,1,"Sea Salt Flake must resolve to exactly one Library record.");
assert.equal(flakySaltMatch[0].name,"Flaky Sea Salt","Sea Salt Flake must remain distinct from fine Sea Salt.");
const noFreshFallback=activeMatch("Freeze-dried raspberry pieces");
assert.notEqual(noFreshFallback[0].name,"Raspberry","freeze-dried fruit must not collapse to fresh fruit");
activeDb.ingredients=activeDb.ingredients.filter(x=>x.name!=="Freeze-Dried Raspberry Pieces");
assert.deepEqual(activeMatch("Freeze-dried raspberry pieces"),[],"without a dedicated Library item, freeze-dried raspberry must remain unmatched rather than map to fresh Raspberry");
const defaultsStart=app.indexOf("const DEFAULTS=[");
const defaultsEnd=app.indexOf("\n  ];",defaultsStart);
assert.ok(defaultsStart>=0&&defaultsEnd>defaultsStart,"Default Library seed list must exist");
const defaults=app.slice(defaultsStart,defaultsEnd);
assert.match(defaults,/\["lemon","เลมอน","Lemon","fruits",\["lemon juice","น้ำเลมอน"\]\]/,"Lemon Juice must be an alias of the default Lemon item");
assert.match(defaults,/\["sea_salt","เกลือทะเล","Sea Salt","salt",\["fine sea salt"/,"Fine Sea Salt must be an alias of default Sea Salt");
assert.match(defaults,/\["cocoa_butter","เนยโกโก้","Cocoa Butter","chocolate_cocoa"\]/,"Cocoa Butter must exist as its own default ingredient");
assert.match(defaults,/\["freeze_dried_raspberry_pieces","ราสป์เบอร์รีฟรีซดรายแบบชิ้น","Freeze-Dried Raspberry Pieces","fruits"/,"freeze-dried raspberry must exist as its own distinct default ingredient");
const defaultSeedRows=new Function(app.slice(defaultsStart,defaultsEnd+5)+";return DEFAULTS;")();
const defaultDb={ingredients:defaultSeedRows.map(([id,nameTh,nameEn,category,aliases])=>({id,name:nameEn,nameTh,nameEn,category,aliases:aliases||[]}))};
const defaultCandidates=new Function("db","rebelNormalize","rebelIsGenericButter","rebelIsButterTerm","rebelIngredientMatchVariants","recognizeRebelIngredient",
  app.slice(activeCandidatesStart,activeCandidatesEnd)+";return rebelSmartCandidates;"
)(defaultDb,norm,isGenericButter,isButterTerm,activeVariants,recognizeRebelIngredient);
const defaultMatch=name=>defaultCandidates(parseName(name).base||name);
for(const [source,expected] of [
 ["Cake flour","Cake Flour"],
 ["Almond flour","Almond Flour"],
 ["Rolled oats","Oat"],
 ["White chocolate 34%","White Chocolate 34%"],
 ["Coconut cream","Coconut Cream"],
 ["Flaky sea salt","Flaky Sea Salt"],
 ["Gelatin sheets","Gelatin"],
 ["Fresh coconut","Coconut"],
 ["Coconut water","Coconut Water"],
 ["Lime zest","Lime"],
 ["Pandan juice","Pandan Juice"],
 ["Pandan extract","Pandan Extract"],
 ["Food coloring","Food Coloring"],
 ["Toasted coconut flakes","Coconut Flakes"],
 ["Feuilletine","Feuilletine"],
 ["Pandan leaves","Pandan Leaves"],
 ["White chocolate","White Chocolate"],
 ["Edible gold leaf","Edible Gold Leaf"],
 ["Crumble","Crumble"]
]){
 const hits=defaultMatch(source);
 assert.equal(hits.length,1,source+" must match exactly one real seeded Default Library item");
 assert.equal(hits[0].name,expected,source+" must resolve to "+expected);
}
assert.equal(recognizeRebelIngredient("น้ำตาลมะพร้าว ตรามิตรผล")?.brand,"ตรามิตรผล",
  "A generic Thai brand suffix must remain recognized when matching against the actual Default Library.");

for(const [source,expected] of [
  ["Glucose Powder","Glucose Powder"],
  ["Sweet White Wine","Sweet White Wine"],
  ["น้ำแอปเปิ้ลไซเดอร์ (Sweet Wine / Cider)","Apple Cider"]
]){
 const hits=defaultMatch(source);
 assert.equal(hits.length,1,source+" must match exactly one seeded Default Library item");
 assert.equal(hits[0].name,expected,source+" must resolve to "+expected);
}
const glucosePowderHits=defaultMatch("Glucose Powder");
assert.notEqual(glucosePowderHits[0]?.name,"Glucose Syrup","Glucose Powder must never collapse into Glucose Syrup.");
assert.deepEqual(defaultMatch("Black Sesame Hazelnut Praline"),[],
  "A composite praline must not be guessed as Almond, Sesame, or Hazelnut when its exact product is not in Library.");


const bakeryFruitCases=[
 ["มะม่วงสุก","Mango"],
 ["Mango Purée","Mango Purée"],
 ["ทุเรียน","Durian"],
 ["ขนุน","Jackfruit"],
 ["สับปะรด","Pineapple"],
 ["ลิ้นจี่","Lychee"],
 ["ลำไย","Longan"],
 ["เสาวรส","Passion Fruit"],
 ["Passion Fruit Purée","Passion Fruit Purée"],
 ["Peach","Peach"],
 ["Pear","Pear"],
 ["Cherries","Cherry"],
 ["Blackberries","Blackberry"],
 ["Blackcurrant","Blackcurrant"],
 ["Cranberry","Cranberry"],
 ["Fig","Fig"],
 ["Kiwi","Kiwi"],
 ["Grapes","Grape"],
 ["Plum","Plum"],
 ["Yuzu","Yuzu"],
 ["Grapefruit","Grapefruit"],
 ["Mandarin Orange","Mandarin"],
 ["มะละกอสุก","Papaya"],
 ["ฝรั่งสด","Guava"],
 ["ส้มโอ","Pomelo"],
 ["เงาะ","Rambutan"],
 ["มังคุด","Mangosteen"],
 ["สละ","Salak"],
 ["Fresh Apricots","Apricot"],
 ["Strawberry Purée","Strawberry Purée"],
 ["Raspberry Purée","Raspberry Purée"],
 ["Blueberry Purée","Blueberry Purée"]
];
for(const [source,expected] of bakeryFruitCases){
 const hits=defaultMatch(source);
 assert.equal(hits.length,1,source+" must match exactly one seeded fruit Library item");
 assert.equal(hits[0].name,expected,source+" must resolve to "+expected);
}
assert.ok(defaultSeedRows.filter(row=>row&&row[3]==="fruits").length>=45,
 "The seeded Default Library must include a broad Thai and international baking-fruit selection.");
console.log("PASS: Thai and international fruit defaults, including common pastry purées.");

console.log("PASS: generic bilingual baking ingredients and preparation variants resolve against the seeded Default Library.");
const generatedBakingNames=["Cake flour","Bread flour","Brown sugar","Sea salt","Cocoa butter","Mango Purée","Raspberry Purée","Blueberry Purée","Yuzu","Orange zest","Coconut milk","Vanilla extract","Gelatin sheets","Hazelnut","Dried Cranberries","Dark chocolate","White chocolate","Cocoa powder"];
for(const source of generatedBakingNames){
 const hits=defaultMatch(source);
 assert.equal(hits.length,1,source+" must resolve to exactly one seeded Library record.");
}
console.log("PASS: generated baking-ingredient corpus resolves uniquely without relying on any complete user recipe.");



console.log("PASS: active Smart Import resolver and seeded Default Library mappings, including no false fresh-raspberry fallback.");
for (const [source, expected] of [
  ["วิปปิ้งครีมตี", "Whipping Cream"],
  ["น้ำผึ้งป่า", "Honey"],
  ["wild honey", "Honey"],
  ["forest honey", "Honey"]
]) {
  const hits = activeMatch(source);
  assert.equal(hits.length, 1, source + " must resolve to exactly one canonical Library record");
  assert.equal(hits[0].name, expected, source + " must resolve to " + expected);
}


for(const [source,expected] of [
  ["น้ำตาลทรายแดงไม่ขัดสี","Brown Sugar"],
  ["unrefined brown sugar","Brown Sugar"],
  ["เกลือทะเลป่น","Sea Salt"],
  ["เกลือทะเลบดละเอียด","Sea Salt"],
  ["fine ground sea salt","Sea Salt"],
  ["Black sesame seed","Sesame Seeds"],
  ["Black sesame seeds","Sesame Seeds"]
]){
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" must resolve to exactly one canonical Library record");
  assert.equal(hits[0].name,expected,source+" must map to "+expected);
}
for(const [source,expected] of [
  ["น้ำใบเตย","Pandan Juice"],
  ["สีผสมอาหาร","Food Coloring"]
]){
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" must resolve against the Default Library");
  assert.equal(hits[0].name,expected,source+" must resolve to "+expected);
}
assert.deepEqual(activeMatch("ไส้ฝอยทองกรอบ ผสมแป้ง"),[],
  "A prepared crispy foi-thong filling must not be guessed as flour, sugar, or sesame.");
console.log("PASS: actual runtime dictionary + Default Library matches for unrefined brown sugar, fine sea salt, black sesame, Thai alternatives, and compound filling safety.");


for(const [source,expected] of [
  ["Flaky Sea Salt","Flaky Sea Salt"],
  ["Sea Salt Flakes","Flaky Sea Salt"],
  ["Mascarpone Cheese","Mascarpone"],
  ["Lime Zest","Lime"],
  ["Zest of Lime","Lime"],
  ["Coconut Cream","Coconut Cream"],
  ["Premium Unsalted Butter","Unsalted Butter"],
  ["Mitr Phol Coconut Sugar","Coconut Sugar"]
]){
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" should resolve to one matching Library item");
  assert.equal(hits[0].name,expected,source+" should resolve to "+expected);
}
assert.ok(parseName("Premium Unsalted Butter").note.some(x=>/High quality/i.test(x)),
  "Premium / high-quality wording should be preserved as a preparation/specification note.");
assert.ok(parseName("Lime Zest").note.some(x=>/Zest/i.test(x)),
  "Lime zest should retain its zest preparation note.");
console.log("PASS: Flaky Sea Salt, Mascarpone Cheese, Lime Zest, Coconut Cream, premium butter and branded coconut sugar matching.");
assert.equal(recognizeRebelIngredient("น้ำตาลมะพร้าว อัมพวา")?.brand,"อัมพวา",
  "A spaced Thai brand suffix must be recognized as Amphawa.");
assert.equal(recognizeRebelIngredient("น้ำตาลมะพร้าวอัมพวา")?.brand,"อัมพวา",
  "A Thai brand appended without a space must still be recognized as Amphawa.");
for(const source of ["น้ำตาลมะพร้าว อัมพวา","น้ำตาลมะพร้าวอัมพวา"]){
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" must resolve to one exact branded Library item.");
  assert.equal(hits[0].name,"Coconut Sugar Amphawa",source+" must prefer the matching Amphawa brand over generic Coconut Sugar.");
}
assert.equal(activeMatch("ข้าวโอ๊ต")[0]?.name,"Oat","Thai Oat must match the Oat Library ingredient.");
assert.equal(activeMatch("งาดำ")[0]?.name,"Sesame Seeds","Thai Black Sesame must match the Sesame Library ingredient.");
assert.equal(activeMatch("Coconut")[0]?.name,"Coconut","The Coconut half of a homemade praline blend must match independently.");
assert.equal(activeMatch("Almond")[0]?.name,"Almond","The Almond half of a homemade praline blend must match independently.");
assert.equal(recognizeRebelIngredient("Coconut Sugar Amphawa")?.brand,"Amphawa","English Amphawa brand suffix must be recognized.");
assert.equal(active.rebelSmartCandidates("Coconut Sugar Amphawa")[0]?.name,"Coconut Sugar Amphawa","The live Smart Import matcher must match English Amphawa to the Thai-branded Library variant.");
const savedBrandItems=activeDb.ingredients;
activeDb.ingredients=savedBrandItems.filter(item=>item.name!=="Coconut Sugar Amphawa");
assert.equal(activeMatch("น้ำตาลมะพร้าวอัมพวา")[0]?.name,"Coconut Sugar","A generic base ingredient is an acceptable fallback when no exact brand variant exists.");
activeDb.ingredients=savedBrandItems.filter(item=>!["Coconut Sugar","Coconut Sugar Amphawa"].includes(item.name)).concat([
  {name:"Coconut Sugar Mitr Phol",nameTh:"น้ำตาลมะพร้าว",nameEn:"Coconut Sugar",brand:"Mitr Phol",aliases:[]}
]);
assert.deepEqual(activeMatch("น้ำตาลมะพร้าว อัมพวา"),[],"A different branded product must not be silently substituted for Amphawa.");
activeDb.ingredients=savedBrandItems;

console.log("PASS: Amphawa brand suffix (spaced and unspaced), Oat, Sesame, Coconut and Almond matching.");


/* 10.4.61 regression: brand suffixes and arbitrary parenthetical labels remain
   metadata while the base ingredient resolves to the existing Library record. */
assert.equal(resolve("Coconut Sugar Mitr Phol")?.name,"Coconut Sugar",
  "A trailing brand after the ingredient name must still resolve to its Library base.");
assert.equal(resolve("Coconut Sugar (Mitr Phol)")?.name,"Coconut Sugar",
  "A brand in parentheses must not block Library matching.");
assert.equal(resolve("Hazelnut (Roasted)")?.name,"Hazelnut",
  "A parenthetical preparation descriptor must not block Library matching.");
const brandedParenthetical=parseName("Coconut Sugar (Mitr Phol)");
assert.equal(brandedParenthetical.base,"Coconut Sugar");
assert.ok(brandedParenthetical.note.includes("Mitr Phol"),
  "Brand text in parentheses must be preserved as metadata.");
const slicedPreparation=parseName("sliced hazelnut");
assert.equal(slicedPreparation.base,"hazelnut");
assert.ok(slicedPreparation.note.includes("Sliced"),
  "Preparation wording must be retained separately from the canonical ingredient name.");
console.log("PASS: brand suffix / parenthetical matching and preparation metadata preservation.");


// 10.5.1 regression: frozen is a preparation/storage descriptor, not a new base ingredient.
for(const source of ["วิปปิ้งครีมแช่แข็ง","วิปปิ้งครีมตี","Frozen Whipping Cream","Whipping Cream Frozen"]){
  const hits=activeMatch(source);
  assert.equal(hits.length,1,source+" must resolve to the existing Whipping Cream Library item.");
  assert.equal(hits[0].name,"Whipping Cream",source+" must retain the canonical ingredient identity.");
}
console.log("PASS: Thai and English frozen Whipping Cream variants resolve to the canonical Library item.");


// 10.5.21: exercise the final production parseName + resolve functions against
// the real seeded Default Library, not the legacy candidate matcher or a mock.
const seededDefaultsStart=app.indexOf("const DEFAULTS=[");
const seededDefaultsEnd=app.indexOf("\n  ];",seededDefaultsStart);
assert.ok(seededDefaultsStart>=0&&seededDefaultsEnd>seededDefaultsStart,"Production Default Library seed must exist.");
const seededRows=new Function(app.slice(seededDefaultsStart,seededDefaultsEnd+5)+";return DEFAULTS;")();
const seededDb={ingredients:seededRows.map(([id,nameTh,nameEn,category,aliases])=>({
  id,name:nameEn,nameTh,nameEn,category,aliases:aliases||[],hidden:false
}))};
const seededDictionary=structuredClone(dictionary);
const seededRecognizer=new Function("rebelNormalize","REBEL_INGREDIENT_BRANDS","REBEL_INGREDIENT_DICTIONARY",
  app.slice(recognitionStart,recognitionEnd)+";return recognizeRebelIngredient;"
)(value=>norm(value),brands,seededDictionary);
const productionResolver=new Function("norm","db","REBEL_INGREDIENT_DICTIONARY","restoreIfHidden","recognizeRebelIngredient",
  matcherSource+";return {parseName,resolve};"
)(norm,seededDb,seededDictionary,item=>item,seededRecognizer);
for(const source of ["เบกกิ้งโซดา","เบ็คกิ้งโซดา","เบคกิ้งโซดา","Baking Soda","Bicarbonate of Soda"]){
  const parsed=productionResolver.parseName(source);
  assert.equal(productionResolver.resolve(source)?.name,"Baking Soda",source+" must auto-resolve against the production Default Library.");
  const expectedBase=/^เบ.*โซดา$/.test(source)?"เบกกิ้งโซดา":source;
  assert.equal(parsed.base,expectedBase,source+" must preserve the canonical ingredient name.");
}
for(const source of [
  "น้ำตาลทรายแดง",
  "น้ำตาลทรายแดงสำหรับเบเกอรี่",
  "น้ำตาลทรายแดงสำหรับทำเบเกอรี่",
  "น้ำตาลทรายแดง (สำหรับเบเกอรี่)",
  "Brown Sugar for baking"
]){
  assert.equal(productionResolver.resolve(source)?.name,"Brown Sugar",source+" must auto-resolve to Brown Sugar, not prompt for a new ingredient.");
}
console.log("PASS: final production resolver against actual seeded Default Library — Thai Baking Soda spelling variants and Brown Sugar baking-purpose descriptors.");


// Audit ingredient vocabulary from three independent professional/public recipes
// against the real seeded Default Library using the final production resolver.
const independentRecipeTerms=[
  "Butter","Sugar","White almond powder","Flour","Salt","Lemon zest","Whole eggs","Melted butter","Egg whites",
  "Glucose","Lime juice","Lemon juice","Lime zest","Almond praline paste","Almond milk","Whole milk",
  "Gelatin sheets","Whipping cream","Dark chocolate","Fresh cream","Egg yolks","Invert sugar","Milk chocolate",
  "Neutral mirror glaze","Bread flour","Water","Milk powder","Osmotolerant instant yeast","Granulated sugar",
  "Salted butter","Prefermented dough","Roll-in salted butter","Roll-in sugar","Spreadable butter",
  "Heavy cream","Glucose syrup","Guittard Coucher du Soleil 72% Dark Chocolate","Unsalted butter",
  "Eggs","Icing sugar","Ground almonds","Plain flour","Coffee extract","Caster sugar","Fresh coffee"
];
console.log("PLAIN DEBUG",productionResolver.parseName("Plain flour"),seededDb.ingredients.filter(x=>/flour/i.test(x.name)).map(x=>({name:x.name,aliases:x.aliases})),productionResolver.resolve("Plain flour"));
const independentMatchAudit=independentRecipeTerms.map(source=>({
  source,
  match:productionResolver.resolve(source)?.name||null
}));
const independentMatched=independentMatchAudit.filter(x=>x.match);
const independentUnmatched=independentMatchAudit.filter(x=>!x.match);
console.log("INDEPENDENT DEFAULT LIBRARY MATCH AUDIT",JSON.stringify({
  total:independentMatchAudit.length,
  matched:independentMatched.length,
  unmatched:independentUnmatched.length,
  unmatchedNames:independentUnmatched.map(x=>x.source),
  matches:independentMatched
}));
for(const source of ["Butter","Plain flour","Water","Salt","Gelatin sheets","Whipping cream","Dark chocolate","Bread flour","Milk powder","Glucose syrup","Ground almonds","Icing sugar"]) {
  assert.ok(productionResolver.resolve(source),
    "A basic independent pastry ingredient must resolve against the seeded Default Library: "+source);
}
assert.equal(productionResolver.resolve("White almond powder")?.name,"Almond Flour",
  "White almond powder must map to Almond Flour, never to Egg.");
assert.equal(productionResolver.resolve("Lemon zest")?.name,"Lemon",
  "Lemon zest should match the whole lemon purchase item while retaining its zest note.");
assert.equal(productionResolver.resolve("Lime juice")?.name,"Lime",
  "Lime juice should match the whole lime purchase item.");
assert.equal(productionResolver.resolve("Osmotolerant instant yeast")?.name,"Instant Yeast",
  "Osmotolerant is a retained yeast specification, not a separate unmatched base ingredient.");
assert.equal(productionResolver.resolve("Almond milk"),null,
  "Almond milk is a distinct prepared liquid and must not collapse to Almond.");
assert.equal(productionResolver.resolve("Almond praline paste"),null,
  "Almond praline paste is a prepared compound and must not collapse to raw Almond.");
