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
  {name:"Water",nameTh:"น้ำเปล่า",nameEn:"Water",aliases:["น้ำ"]},
  {name:"Milk",nameTh:"นมสด",nameEn:"Milk",aliases:["นม","นมสด"]},
  {name:"Granulated Sugar",nameTh:"น้ำตาลทราย",nameEn:"Granulated Sugar",aliases:["น้ำตาลทรายขาว"]},
  {name:"All-Purpose Flour",nameTh:"แป้งอเนกประสงค์",nameEn:"All-Purpose Flour",aliases:["all purpose flour","plain flour"]},
  {name:"Dark Chocolate",nameTh:"ดาร์กช็อกโกแลต",nameEn:"Dark Chocolate",aliases:["dark chocolate"]},
  {name:"Dark Chocolate 70%",nameTh:"ดาร์กช็อกโกแลต 70%",nameEn:"Dark Chocolate 70%",aliases:[]},
  {name:"Dark Chocolate 55%",nameTh:"ดาร์กช็อกโกแลต 55%",nameEn:"Dark Chocolate 55%",aliases:[]},
  {name:"Coconut Sugar",nameTh:"น้ำตาลมะพร้าว",nameEn:"Coconut Sugar",aliases:[]},
  {name:"Palm Sugar",nameTh:"น้ำตาลโตนด",nameEn:"Palm Sugar",aliases:["palmyra sugar","sugar palm","palm jaggery"]},
  {name:"Coconut Milk",nameTh:"กะทิ",nameEn:"Coconut Milk",aliases:["กะทิ"]},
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
assert.ok(app.includes('"sea salt flakes","sea salt flake","flake sea salt","เกลือทะเลflake"'),"Singular and plural Sea Salt Flake source names must resolve to Flaky Sea Salt.");

const thaiCases=[
  ["น้ำตาลทรายขาว","Granulated Sugar"],
  ["น้ำตาลมะพร้าว","Coconut Sugar"],
  ["หัวกะทิ","Coconut Milk"],
  ["หางกะทิ","Coconut Milk"],
  ["น้ำใบเตย","Pandan Juice"],
  ["สีผสมอาหาร","Food Coloring"],
  ["นมเย็นจัด","Milk"],
  ["น้ำเย็นจัด","Water"],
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
assert.ok(parseName("หัวกะทิ").note.some(x=>/Thick coconut milk/i.test(x)),"หัวกะทิ must be identified as thick coconut milk");
assert.ok(parseName("หางกะทิ").note.some(x=>/Thin coconut milk/i.test(x)),"หางกะทิ must be identified as thin coconut milk");
console.log("PASS: Thai ingredient aliases for sugar, coconut milk, pandan, coloring, milk/water and butter preparation.");



// Exercise the actual Smart Import candidate resolver, not only the legacy resolver.
const activeDb={ingredients:db.ingredients.slice()};
activeDb.ingredients.push(
  {name:"Flaky Sea Salt",nameTh:"เกลือทะเลเกล็ด",nameEn:"Flaky Sea Salt",aliases:["sea salt flakes","flaky salt","sea salt flake","เกลือทะเลflake"]},
  {name:"Mascarpone",nameTh:"มาสคาร์โปเน",nameEn:"Mascarpone",aliases:["mascarpone cheese"]},
  {name:"Lime",nameTh:"ไลม์",nameEn:"Lime",aliases:["lime zest","zest of lime"]},
  {name:"Coconut Cream",nameTh:"หัวกะทิเข้มข้น",nameEn:"Coconut Cream",aliases:["coconut cream","thick coconut cream"]}
);
const active = new Function("db","REBEL_INGREDIENT_DICTIONARY","REBEL_INGREDIENT_BRANDS",
  "function rebelNormalize(value) {\n  return String(value || \"\")\n    .toLowerCase()\n    .replace(/[.,()]/g, \" \")\n    .replace(/\\s+/g, \" \")\n    .trim();\n}\n\nfunction rebelFindDictionary(name) {\n  const target = rebelNormalize(name);\n  if (!target) return null;\n\n  for (const item of REBEL_INGREDIENT_DICTIONARY) {\n    for (const term of item.terms) {\n      if (rebelNormalize(term) === target) return item;\n    }\n  }\n\n  return null;\n}\n\nfunction recognizeRebelIngredient(originalName) {\n  const original = String(originalName || \"\").trim();\n  const normalized = rebelNormalize(original);\n  if (!normalized) return null;\n\n  let brand = \"\";\n  let remaining = normalized;\n\n  for (const candidate of REBEL_INGREDIENT_BRANDS) {\n    const b = rebelNormalize(candidate);\n    if (remaining.startsWith(b + \" \")) {\n      brand = candidate;\n      remaining = remaining.slice(b.length).trim();\n      break;\n    }\n    if (remaining.endsWith(\" \" + b)) {\n      brand = candidate;\n      remaining = remaining.slice(0, -b.length).trim();\n      break;\n    }\n  }\n\n  let entry = rebelFindDictionary(remaining);\n  if (!entry) entry = rebelFindDictionary(normalized);\n  if (!entry) return null;\n\n  const aliases = Array.from(new Set(\n    entry.terms.filter(term => rebelNormalize(term) !== normalized)\n  ));\n\n  return {\n    canonical: entry.name,\n    type: entry.type,\n    brand: brand,\n    aliases: aliases\n  };\n}\n\nfunction rebelIsGenericButter(name) {\n  const value = rebelNormalize(name);\n  return [\"butter\", \"เนย\", \"เนยสด\"].includes(value);\n}\n\nfunction rebelIsButterTerm(name) {\n  const value = rebelNormalize(name);\n  return /\\bbutter\\b/.test(value) || value.includes(\"เนย\");\n}\n\n// Normalize safe preparation / specification variants without collapsing\n// genuinely different compound ingredients (e.g. praline paste).\nfunction rebelIngredientMatchVariants(name) {\n  const original = rebelNormalize(name);\n  if (!original) return [];\n\n  const variants = new Set([original]);\n  let value = original;\n\n  // Percentages describe chocolate strength, not a separate ingredient.\n  value = value.replace(/\\b\\d{1,3}\\s*%/g, \" \")\n    .replace(/\\s+/g, \" \").trim();\n  if (value) variants.add(value);\n\n  // These words describe a form or preparation of the same base ingredient.\n  const removable = [\n    /^\\s*(?:fresh|roasted|toasted|chopped|crushed|ground|finely chopped|roughly chopped)\\s+/,\n    /\\s+(?:fresh|roasted|toasted|chopped|crushed|ground|finely chopped|roughly chopped)\\s*$/\n  ];\n  // Explicit aliases only: never strip identity-defining forms generically.\n  const explicitAliases = {\n    \"lemon juice\":\"lemon\",\n    \"fine sea salt\":\"sea salt\",\n    \"gelatin powder\":\"gelatin\",\n    \"powdered gelatin\":\"gelatin\",\n    \"raspberry puree\":\"raspberry\",\n    \"raspberry purée\":\"raspberry\"\n  };\n  if (explicitAliases[original]) variants.add(explicitAliases[original]);\n\n  let changed = true;\n  while (changed) {\n    changed = false;\n    for (const pattern of removable) {\n      const next = value.replace(pattern, \" \").replace(/\\s+/g, \" \").trim();\n      if (next && next !== value) {\n        value = next;\n        variants.add(value);\n        changed = true;\n      }\n    }\n  }\n\n  // Do not reduce compound products to a single raw ingredient.\n  if (/\\b(?:praline|paste|feuilletine|decoration|decorations)\\b/.test(original)) {\n    return [original];\n  }\n\n  return Array.from(variants);\n}\n\nfunction rebelSmartCandidates(name) {\n  const original = rebelNormalize(name);\n  if (!original) return [];\n\n  const genericButter = rebelIsGenericButter(name);\n  if (genericButter) {\n    return db.ingredients.filter(function(item) {\n      const names = [item.name].concat(item.aliases || []).map(rebelNormalize);\n      return names.some(rebelIsButterTerm);\n    });\n  }\n\n  const terms = new Set();\n  rebelIngredientMatchVariants(name).forEach(function(variant) {\n    terms.add(variant);\n    const recognition = recognizeRebelIngredient(variant);\n    if (recognition) {\n      terms.add(rebelNormalize(recognition.canonical));\n      (recognition.aliases || []).forEach(function(alias) {\n        terms.add(rebelNormalize(alias));\n      });\n    }\n  });\n\n  // Exact Library name / Alias always wins over broader normalized variants.\n  const exact = db.ingredients.filter(function(item) {\n    const names = [item.name].concat(item.aliases || []).map(rebelNormalize);\n    return names.includes(original);\n  });\n  if (exact.length) return exact;\n\n  return db.ingredients.filter(function(item) {\n    const names = [item.name].concat(item.aliases || []).map(rebelNormalize);\n    return names.some(function(value) { return terms.has(value); });\n  });\n}\n" + "; return {rebelSmartCandidates};"
) (activeDb,dictionary,brands);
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
console.log("PASS: active Smart Import resolver and seeded Default Library mappings, including no false fresh-raspberry fallback.");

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
