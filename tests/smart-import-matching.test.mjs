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
  {name:"Gelatin",nameTh:"เจลาติน",nameEn:"Gelatin",aliases:["gelatine"]},
  {name:"Hazelnut",nameTh:"เฮเซลนัต",nameEn:"Hazelnut",aliases:[]},
  {name:"Raspberry",nameTh:"ราสป์เบอร์รี",nameEn:"Raspberry",aliases:[]},
  {name:"Lemon",nameTh:"เลมอน",nameEn:"Lemon",aliases:[]},
  {name:"Sea Salt",nameTh:"เกลือทะเล",nameEn:"Sea Salt",aliases:[]},
  {name:"Cocoa Butter",nameTh:"เนยโกโก้",nameEn:"Cocoa Butter",aliases:[]},
  {name:"Freeze-Dried Raspberry Pieces",nameTh:"ราสป์เบอร์รีฟรีซดรายแบบชิ้น",nameEn:"Freeze-Dried Raspberry Pieces",aliases:[]}
] };
const dictionary = [
  {name:"Unsalted Butter",terms:["unsalted butter","butter","melted butter","cold butter","เนย","เนยสด","เนยจืด","เนยละลาย","เนยจืดละลาย"]},
  {name:"Water",terms:["water","cold water","น้ำ","น้ำเปล่า","น้ำเย็น"]},
  {name:"Gelatin",terms:["gelatin","gelatine","gelatin powder","powdered gelatin","เจลาติน","เจลาตินผง","ผงเจลาติน"]},
  {name:"Hazelnut",terms:["hazelnut","hazelnuts","roasted hazelnut","chopped hazelnut","roasted chopped hazelnut","เฮเซลนัต","เฮเซลนัตคั่ว","เฮเซลนัตสับ","เฮเซลนัตคั่วสับ"]},
  {name:"Raspberry",terms:["raspberry","raspberries","fresh raspberry","fresh raspberries","ราสป์เบอร์รี","ราสป์เบอร์รีสด"]},
  {name:"Lemon",terms:["lemon","lemons","lemon juice","น้ำเลมอน","เลมอน","มะนาวเหลือง"]},
  {name:"Sea Salt",terms:["sea salt","fine sea salt","fine-grain sea salt","เกลือทะเล"]},
  {name:"Cocoa Butter",terms:["cocoa butter","เนยโกโก้"]},
  {name:"Freeze-Dried Raspberry Pieces",terms:["freeze-dried raspberry pieces","freeze dried raspberry pieces","freeze-dried raspberries","freeze dried raspberries"]}
];
const {parseName,resolve} = new Function("norm","db","REBEL_INGREDIENT_DICTIONARY","restoreIfHidden", matcherSource + "; return {parseName,resolve};")(norm,db,dictionary,item=>item);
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
  assert.ok(parsed.note.includes(note), source + " should retain preparation note " + note);
}
const freezeDried=parseName("Freeze-dried raspberry pieces");
assert.equal(freezeDried.base,"Freeze-dried raspberry pieces","freeze-dried form must remain identity-defining");
assert.equal(resolve("Freeze-dried raspberry pieces")?.name,"Freeze-Dried Raspberry Pieces");
assert.equal(resolve("Fine Sea Salt")?.name,"Sea Salt","fine sea salt must not collapse to generic Salt");
assert.equal(resolve("Lemon Juice")?.name,"Lemon","lemon juice follows the user's whole-lemon purchase model");
assert.equal(resolve("Cocoa Butter")?.name,"Cocoa Butter");
console.log("PASS: preparation variants, Lemon Juice→Lemon, Fine Sea Salt→Sea Salt, Cocoa Butter, and freeze-dried raspberry identity.");
