import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile("smart-import-fixes.js","utf8");
const marker="/* REBEL BAKER 10.5.20 · semantic role classification.";
const start=source.lastIndexOf(marker);
assert.ok(start>=0,"Semantic role classifier must be present");
const layer=source.slice(start);
function parse(raw){
  const lines=raw.split(/\\r?\\n/);
  const items=lines.filter(line=>/\\d|นม|เนย|ครีม|เกลือ|น้ำผึ้ง|ยูซุ/.test(line)).map(line=>({
    name:line.replace(/\\s*\\d.*$/,"").trim(),used:"",usageUnit:"",sourceText:line,sourceOriginalText:line
  }));
  const window={parseSmartRecipeContent(){return {ingredients:items.map(x=>({...x})),instructions:"",components:[]};}};
  new Function("window",layer)(window);
  return window.parseSmartRecipeContent(raw);
}
const cases=[
  ["Ingredients\\nนำเนยไปละลาย","นำเนยไปละลาย"],
  ["Ingredients\\nละลายเนยด้วยไฟอ่อน","ละลายเนยด้วยไฟอ่อน"],
  ["Ingredients\\nตีวิปปิ้งครีมจนตั้งยอด","ตีวิปปิ้งครีมจนตั้งยอด"],
  ["Ingredients\\nอุ่นนมให้พอร้อน","อุ่นนมให้พอร้อน"],
  ["Ingredients\\nผสมแป้งกับน้ำตาล","ผสมแป้งกับน้ำตาล"]
];
for(const [raw,method] of cases){
 const result=parse(raw);
 assert.match(result.instructions,new RegExp(method));
 assert.equal(result.ingredients.length,0,method+" must not become an ingredient");
}
for(const ingredient of ["วิปปิ้งครีมตี","เนยละลาย 100 กรัม","Melted butter 100 g","Whipping cream, whipped 200 g"]){
 const result=parse("Ingredients\\n"+ingredient);
 assert.equal(result.instructions,"",ingredient+" is a noun-phrase ingredient, not a method");
 assert.equal(result.ingredients.length,1,ingredient+" must remain an ingredient");
}
const mixed=parse("Ingredients\\nเนยละลาย 100 กรัม\\nวิปปิ้งครีมตี 200 กรัม\\nนำเนยไปละลาย\\nMethod\\nตีวิปปิ้งครีมจนตั้งยอด");
assert.equal(mixed.ingredients.length,2,"Prepared ingredient noun phrases stay costable while process clauses are removed");
assert.match(mixed.instructions,/นำเนยไปละลาย/);
assert.match(mixed.instructions,/ตีวิปปิ้งครีมจนตั้งยอด/);
console.log("PASS: semantic role distinction keeps prepared ingredient noun phrases and moves process clauses into Method.");
