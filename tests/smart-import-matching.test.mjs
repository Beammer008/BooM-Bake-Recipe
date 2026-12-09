import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile("app.js", "utf8");
const start = app.lastIndexOf("const prepWords=[");
const end = app.indexOf("  function shownName(item){", start);
assert.ok(start >= 0 && end > start, "Final recipe ingredient matcher must exist");
const matcherSource = app.slice(start, end);
const norm = value => String(value || "").normalize("NFKC").toLowerCase()
  .replace(/[‐‑‒–—]/g, "-").replace(/[^\\p{L}\\p{N}%]+/gu, " ")
  .trim().replace(/\\s+/g, " ");
const db = { ingredients: [
  {name:"Unsalted Butter",nameTh:"เนยจืด",nameEn:"Unsalted Butter",aliases:["butter","เนยสด"]},
  {name:"Water",nameTh:"น้ำเปล่า",nameEn:"Water",aliases:["น้ำ"]},
  {name:"Gelatin",nameTh:"เจลาติน",nameEn:"Gelatin",aliases:["gelatine"]},
  {name:"Hazelnut",nameTh:"เฮเซลนัต",nameEn:"Hazelnut",aliases:[]},
  {name:"Raspberry",nameTh:"ราสป์เบอร์รี",nameEn:"Raspberry",aliases:[]}
] };
const dictionary = [
  {name:"Unsalted Butter",terms:["unsalted butter","butter","melted butter","cold butter","เนย","เนยสด","เนยจืด","เนยละลาย","เนยจืดละลาย"]},
  {name:"Water",terms:["water","cold water","น้ำ","น้ำเปล่า","น้ำเย็น"]},
  {name:"Gelatin",terms:["gelatin","gelatine","gelatin powder","powdered gelatin","เจลาติน","เจลาตินผง","ผงเจลาติน"]},
  {name:"Hazelnut",terms:["hazelnut","hazelnuts","roasted hazelnut","chopped hazelnut","roasted chopped hazelnut","เฮเซลนัต","เฮเซลนัตคั่ว","เฮเซลนัตสับ","เฮเซลนัตคั่วสับ"]},
  {name:"Raspberry",terms:["raspberry","raspberries","fresh raspberry","fresh raspberries","ราสป์เบอร์รี","ราสป์เบอร์รีสด"]}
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
  ["fresh raspberries","Raspberry","Fresh"]
];
for (const [source, expected, note] of cases) {
  const parsed = parseName(source);
  const matched = resolve(source);
  assert.equal(matched?.name, expected, source + " should match " + expected);
  assert.ok(parsed.note.includes(note), source + " should retain preparation note " + note);
}
console.log("PASS: Thai and English variants of melted butter, cold water, gelatin powder, roasted/chopped hazelnut, and fresh raspberry resolve to existing Library records.");
