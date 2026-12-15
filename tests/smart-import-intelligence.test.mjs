import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const intelligence = await readFile("smart-import-intelligence.js", "utf8");
const db = { ingredients: [
  {id:"milk",name:"Milk",nameTh:"นม",nameEn:"Milk",aliases:["นม","นมสด"]},
  {id:"flour",name:"All-Purpose Flour",nameTh:"แป้งอเนกประสงค์",nameEn:"All-Purpose Flour",aliases:["flour","แป้ง"]},
  {id:"oat",name:"Oat",aliases:["oats","ข้าวโอ๊ต"]},
  {id:"sesame",name:"Black Sesame",aliases:["black sesame","งาดำ"]},
  {id:"pandan",name:"Pandan Juice",aliases:["pandan juice","น้ำใบเตย"]},
  {id:"color",name:"Food Coloring",aliases:["food coloring","สีผสมอาหาร"]},
  {id:"coconut",name:"Coconut",aliases:["coconut","มะพร้าว"]},
  {id:"almond",name:"Almond",aliases:["almond","อัลมอนด์"]},
  {id:"butter",name:"Butter",aliases:["butter","เนย"]},
  {id:"sugar",name:"Sugar",aliases:["sugar","น้ำตาล"]},
  {id:"egg",name:"Egg",aliases:["egg","eggs","ไข่"]},
  {id:"yolk",name:"Egg Yolk",aliases:["egg yolk","yolk","ไข่แดง"]},
  {id:"white",name:"Egg White",aliases:["egg white","white","ไข่ขาว"]},
  {id:"cream",name:"Cream",aliases:["cream","ครีม"]},
  {id:"honey",name:"Honey",aliases:["honey","น้ำผึ้ง"]}
] };

function makeParser(existingIngredients = []) {
  const window = {
    parseSmartRecipeContent(raw) {
      const lines = String(raw).split(/\r?\n/);
      return {
        recipeName:"Reasoning test",
        ingredients:existingIngredients.map(x=>({...x})),
        instructions:lines.filter(line=>/^(?:>>|Mix|Melt|Fold|ผสม|ตะล่อม|เลือก|ใช้)/i.test(line.trim().replace(/^\d+[.)]\s*/,""))).join("\n"),
        components:[{title:"Sponge",ingredients:[],instructions:[]}]
      };
    }
  };
  new Function("window","db",intelligence)(window,db);
  return window.parseSmartRecipeContent;
}

const parse = makeParser();

const seaSalt={id:"sea-salt",name:"Sea Salt"};
const matchingWindow={
  parseSmartRecipeContent(){return {ingredients:[],instructions:"",components:[]};},
  rbPureSmartCandidates(name){return String(name).toLowerCase()==="sea salt"?[seaSalt]:[];}
};
new Function("window","db",intelligence)(matchingWindow,db);
for(const alias of ["เหลือทะเลผง","เกลือทะเลผง","ผงเกลือทะเล","เกลือทะเลป่น","Sea Salt Powder","Fine Sea Salt","Fine Sea Salt Powder"]){
  assert.deepEqual(matchingWindow.rbPureSmartCandidates(alias),[seaSalt],
    "A clear Sea Salt form/spelling alias must resolve to the existing Sea Salt Library item: "+alias);
}
assert.deepEqual(matchingWindow.rbPureSmartCandidates("Sea Salt Flakes"),[],
  "Sea Salt Flakes must not be collapsed into plain Sea Salt.");

const flakeOnlyWindow={
  parseSmartRecipeContent(){return {ingredients:[],instructions:"",components:[]};},
  rbPureSmartCandidates(){return [{id:"sea-salt-flakes",name:"Sea Salt Flakes"}];}
};
new Function("window","db",intelligence)(flakeOnlyWindow,db);
assert.deepEqual(flakeOnlyWindow.rbPureSmartCandidates("เหลือทะเลผง"),[],
  "A plain Sea Salt typo must not auto-match to Sea Salt Flakes when no plain Sea Salt item exists.");

const thai = parse("[LAYER 1: Sponge]\nผสมนมกับแป้ง 20 กรัม");
assert.deepEqual(thai.ingredients.map(x=>x.name),["Milk","All-Purpose Flour"]);
assert.equal(thai.ingredients[0].used,"","Milk quantity must not be invented.");
assert.equal(thai.ingredients[1].used,20,"The amount immediately following flour belongs to flour.");
assert.equal(thai.ingredients[1].usageUnit,"g");
assert.equal(thai.ingredients[0].sourceText,"ผสมนมกับแป้ง 20 กรัม");
assert.equal(thai.ingredients[1].sourceText,"ผสมนมกับแป้ง 20 กรัม");
assert.match(thai.instructions,/ผสมนมกับแป้ง 20 กรัม/,"The original mixing relation must remain in Method.");
assert.ok(thai.ingredients.every(x=>x.groupName==="Sponge"),"Layer identity must be retained.");

const english = parse("[LAYER 1: Sponge]\nMix milk with flour 20 g");
assert.deepEqual(english.ingredients.map(x=>x.name),["Milk","All-Purpose Flour"]);
assert.equal(english.ingredients[1].used,20);
assert.match(english.instructions,/Mix milk with flour 20 g/);

const andPair = parse("[LAYER 1: Sponge]\nMix oats and black sesame");
assert.deepEqual(andPair.ingredients.map(x=>x.name),["Oat","Black Sesame"]);
assert.ok(andPair.ingredients.every(x=>x.used===""),"Missing quantities must stay blank.");

const countablePair = parse("[LAYER 1: Sponge]\nMix 2 eggs and 1 tbsp cream");
assert.deepEqual(countablePair.ingredients.map(x=>x.name),["Egg","Cream"]);
assert.deepEqual(countablePair.ingredients.map(x=>x.used),[2,1]);
assert.deepEqual(countablePair.ingredients.map(x=>x.usageUnit),["pcs","tbsp"],
  "Quantity-first countable and measured ingredients must retain their own units.");

const genericReference = makeParser([
  {name:"Bakery Sugar",used:96,usageUnit:"g",groupName:"Sponge"},
  {name:"Salted Butter",used:96,usageUnit:"g",groupName:"Sponge"},
  {name:"Honey",used:10,usageUnit:"g",groupName:"Sponge"}
])("[LAYER 1: Sponge]\nMelt sugar and butter together in a pot");
assert.deepEqual(genericReference.ingredients.map(x=>x.name),["Bakery Sugar","Salted Butter","Honey"],
  "Generic Method mentions of sugar and butter must refer to the specific listed variants, not create duplicate cost rows.");

const remainingWindow={
  parseSmartRecipeContent(raw){
    return {
      ingredients:[
        {name:"Cake Flour",used:10,usageUnit:"g",groupName:"Toffee"},
        {name:"Whole Milk",used:46,usageUnit:"g",groupName:"Toffee"}
      ],
      instructions:String(raw).split(/\r?\n/).slice(1).join("\n"),
      components:[{title:"Toffee",ingredients:[],instructions:[]}]
    };
  }
};
new Function("window","db",intelligence)(remainingWindow,{ingredients:[
  {id:"cake-flour",name:"Cake Flour",aliases:["cake flour"]},
  {id:"whole-milk",name:"Whole Milk",aliases:["milk"]}
]});
const remainingMilk=remainingWindow.parseSmartRecipeContent(
  "[LAYER 2: Toffee]\nMix cake flour with remaining 20 g milk"
);
assert.equal(remainingMilk.ingredients.length,2,
  "A method reference to remaining measured milk must not create a second milk or flour cost row.");

const yolkPair = parse("[LAYER 1: Sponge]\nMix 4 egg yolks with 1 tbsp cream");
assert.deepEqual(yolkPair.ingredients.map(x=>x.name),["Egg Yolk","Cream"]);
assert.deepEqual(yolkPair.ingredients.map(x=>x.used),[4,1]);
assert.deepEqual(yolkPair.ingredients.map(x=>x.usageUnit),["pcs","tbsp"]);

const commaList = parse("[LAYER 1: Sponge]\nMix eggs, sugar and butter");
assert.deepEqual(commaList.ingredients.map(x=>x.name),["Egg","Sugar","Butter"],
  "A comma-separated ingredient list before AND must preserve every ingredient.");

const decimalComma = parse("[LAYER 1: Sponge]\nMix 1,5 g flour and 2 eggs");
assert.deepEqual(decimalComma.ingredients.map(x=>x.name),["All-Purpose Flour","Egg"]);
assert.deepEqual(decimalComma.ingredients.map(x=>x.used),[1.5,2],
  "A decimal comma must not be mistaken for a separator between ingredients.");

const thaiAnd = parse("[LAYER 1: Sponge]\nผสมข้าวโอ๊ตและงาดำ");
assert.deepEqual(thaiAnd.ingredients.map(x=>x.name),["Oat","Black Sesame"],
  "Thai และ must separate two ingredients in a Method clause.");

const thaiOr = parse("[LAYER 1: Sponge]\nใช้ น้ำใบเตยหรือสีผสมอาหาร");
assert.equal(thaiOr.ingredients.length,1);
assert.equal(thaiOr.ingredients[0].choiceType,"one-of");
assert.deepEqual(thaiOr.ingredients[0].alternatives,["Pandan Juice","Food Coloring"],
  "Thai หรือ must remain a one-of alternative, not two simultaneous ingredients.");

const plusPair = parse("[LAYER 1: Sponge]\nFold coconut + almond");
assert.deepEqual(plusPair.ingredients.map(x=>x.name),["Coconut","Almond"]);

const numberedGroupParser = makeParser();
const numberedGroup = numberedGroupParser("1. Sponge\nMethod\n1. Mix milk with flour 20 g");
assert.ok(numberedGroup.ingredients.every(x=>x.groupName==="Sponge"),
  "Method-derived ingredients must remain inside a numbered component heading.");

const preparedPaste = parse("[LAYER 1: Sponge]\nMix Homemade Coconut & Almond Praline paste");
assert.deepEqual(preparedPaste.ingredients.map(x=>x.name),["Coconut","Almond"],
  "A compound praline preparation must retain separately costable source ingredients.");

const alternatives = parse("[LAYER 1: Sponge]\nFold in pandan juice or food coloring");
assert.equal(alternatives.ingredients.length,1);
assert.equal(alternatives.ingredients[0].choiceType,"one-of");
assert.deepEqual(alternatives.ingredients[0].alternatives,["Pandan Juice","Food Coloring"]);
assert.match(alternatives.instructions,/pandan juice or food coloring/);

const commaAlternatives = parse("[LAYER 1: Sponge]\nFold in pandan juice, food coloring or cream");
assert.equal(commaAlternatives.ingredients.length,1);
assert.equal(commaAlternatives.ingredients[0].choiceType,"one-of");
assert.deepEqual(commaAlternatives.ingredients[0].alternatives,["Pandan Juice","Food Coloring","Cream"],
  "Comma-separated OR alternatives must remain a single one-of choice.");

const noFalsePositive = parse("[LAYER 1: Sponge]\nMix until the batter is smooth");
assert.equal(noFalsePositive.ingredients.length,0,
  "An action sentence without two confidently recognized ingredient entities must not create rows.");

const source = "Mix milk with flour 20 g";
const alreadyPresent = makeParser([{
  name:"Milk",used:100,usageUnit:"g",sourceText:"Milk 100 g",sourceOriginalText:"Milk 100 g",groupName:"Sponge"
}])("[LAYER 1: Sponge]\n"+source);
assert.equal(alreadyPresent.ingredients.filter(x=>x.name==="Milk").length,1,
  "The same source ingredient must not be duplicated when an upstream parser already retained it.");
assert.equal(alreadyPresent.ingredients.filter(x=>x.name==="All-Purpose Flour").length,1);

console.log("PASS: method ingredient recovery separates costable ingredients, preserves exact method relations, handles Thai/English connectors and alternatives, and avoids unsafe extraction/duplicates.");
