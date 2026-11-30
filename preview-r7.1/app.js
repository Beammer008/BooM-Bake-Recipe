(() => {
"use strict";
const DBKEY="rebel_baker_new_v1";
let db=loadDB(),editingIngredient=null,editingRecipe=null;
let lang="th";
function loadDB(){try{return JSON.parse(localStorage.getItem(DBKEY))||{ingredients:[],recipes:[]}}catch(e){return{ingredients:[],recipes:[]}}}
function saveDB(){localStorage.setItem(DBKEY,JSON.stringify(db));renderAll()}
function id(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function el(x){return document.getElementById(x)}
function money(n){return "฿"+(Number(n)||0).toFixed(2)}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function showPage(name){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===name));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.page===name))}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.go)));
el("langBtn").onclick=()=>{lang=lang==="th"?"en":"th";alert(lang==="th"?"ภาษาไทย":"English is being added to the interface in a later build.")};

function resetIngredient(){editingIngredient=null;el("ingredientFormTitle").textContent="เพิ่มวัตถุดิบ";["iName","iQty","iPrice","iDensity","iTsp"].forEach(x=>el(x).value="");el("iUnit").value="g";el("ingredientError").textContent=""}
el("newIngredient").onclick=()=>{resetIngredient();el("ingredientForm").classList.remove("hidden")};
el("cancelIngredient").onclick=()=>el("ingredientForm").classList.add("hidden");
el("saveIngredient").onclick=()=>{
 const name=el("iName").value.trim(),qty=Number(el("iQty").value),price=Number(el("iPrice").value);
 if(!name||!(qty>0)||!(price>=0)){el("ingredientError").textContent="กรุณากรอกชื่อ ขนาดบรรจุ และราคาให้ถูกต้อง";return}
 const data={name,packQty:qty,packUnit:el("iUnit").value,packPrice:price,density:Number(el("iDensity").value)||null,tspGrams:Number(el("iTsp").value)||null};
 if(editingIngredient){Object.assign(db.ingredients.find(x=>x.id===editingIngredient),data)}
 else db.ingredients.push({id:id(),...data});
 el("ingredientForm").classList.add("hidden");saveDB();
};
function renderIngredients(){
 el("ingredientCount").textContent=db.ingredients.length;
 el("ingredientList").innerHTML=db.ingredients.map(x=>'<div class="item"><div><strong>'+esc(x.name)+'</strong><small>'+x.packQty+' '+esc(x.packUnit)+' · '+money(x.packPrice)+'</small></div><div><button data-edit-i="'+x.id+'">แก้ไข</button> <button data-del-i="'+x.id+'">ลบ</button></div></div>').join("")||'<p class="hint">ยังไม่มีวัตถุดิบ เริ่มเพิ่มวัตถุดิบที่นี่</p>';
 document.querySelectorAll("[data-edit-i]").forEach(b=>b.onclick=()=>{const x=db.ingredients.find(i=>i.id===b.dataset.editI);editingIngredient=x.id;el("ingredientFormTitle").textContent="แก้ไขวัตถุดิบ";el("iName").value=x.name;el("iQty").value=x.packQty;el("iUnit").value=x.packUnit;el("iPrice").value=x.packPrice;el("iDensity").value=x.density||"";el("iTsp").value=x.tspGrams||"";el("ingredientForm").classList.remove("hidden")});
 document.querySelectorAll("[data-del-i]").forEach(b=>b.onclick=()=>{if(!confirm("ลบวัตถุดิบนี้? สูตรที่ใช้รายการนี้จะแจ้งว่าวัตถุดิบหายไป"))return;db.ingredients=db.ingredients.filter(x=>x.id!==b.dataset.delI);saveDB()});
}
function unitBase(q,u,ingredient){
 const mass={g:1,kg:1000,oz:28.3495,lb:453.592};
 const volume={ml:1,L:1000};
 if(u in mass)return {family:"mass",value:q*mass[u]};
 if(u in volume){
  if(!ingredient.density)return null;
  return {family:"mass",value:q*volume[u]*ingredient.density};
 }
 if(u==="tsp"||u==="tbsp"||u==="cup"||u==="fl oz"){
  if(!ingredient.tspGrams)return null;
  const tsp={tsp:1,tbsp:3,cup:48, "fl oz":6}[u];
  return {family:"mass",value:q*tsp*ingredient.tspGrams};
 }
 if(u==="pcs"||u==="dozen")return {family:"count",value:q*(u==="dozen"?12:1)};
 return null;
}
function ingredientCost(row){
 const ing=db.ingredients.find(x=>x.id===row.ingredientId);
 if(!ing||!(ing.packQty>0)||!(ing.packPrice>=0))return {cost:null,warning:"ยังไม่มีข้อมูลราคาซื้อ"};
 const use=unitBase(Number(row.qty)||0,row.unit,ing);
 const pack=unitBase(ing.packQty,ing.packUnit,ing);
 if(!use||!pack||use.family!==pack.family||pack.value<=0)return {cost:null,warning:"แปลงหน่วยไม่ได้ กรุณาตรวจหน่วยหรือข้อมูลความหนาแน่น"};
 return {cost:use.value/pack.value*ing.packPrice,warning:""};
}
function rowHTML(row){
 const options=db.ingredients.map(i=>'<option value="'+i.id+'" '+(row.ingredientId===i.id?"selected":"")+'>'+esc(i.name)+'</option>').join("");
 return '<div class="rowCard ingredientRow"><div class="rowTop"><strong>วัตถุดิบ</strong><button class="remove" type="button">ลบ</button></div><select class="pickIngredient"><option value="">เลือกจากคลังวัตถุดิบ</option>'+options+'</select><div class="rowGrid"><label>ปริมาณ<input class="useQty" type="number" min="0" step="any" value="'+(row.qty??"")+'" placeholder="0"></label><label>หน่วย<select class="useUnit">'+["g","kg","ml","L","tsp","tbsp","cup","fl oz","pcs","dozen","oz","lb"].map(u=>'<option '+(row.unit===u?"selected":"")+'>'+u+'</option>').join("")+'</select></label><label>ต้นทุน<input class="lineCost" readonly value="฿0.00"></label></div><div class="rowCost"></div></div>';
}
function addRecipeRow(row={ingredientId:"",qty:"",unit:"g"}){el("recipeRows").insertAdjacentHTML("beforeend",rowHTML(row));bindRows()}
function bindRows(){
 document.querySelectorAll(".ingredientRow").forEach(card=>{
  if(card.dataset.bound)return;card.dataset.bound="1";
  card.querySelector(".remove").onclick=()=>{card.remove();calculateRecipe()};
  card.querySelectorAll("select,input").forEach(x=>x.addEventListener("change",calculateRecipe));
  card.querySelectorAll("input").forEach(x=>x.addEventListener("input",calculateRecipe));
 });
}
function addExtraRow(x={name:"",qty:1,price:0,mode:"batch"}){
 const html='<div class="rowCard extraRow"><div class="rowTop"><strong>ค่าใช้จ่ายเพิ่มเติม</strong><button class="remove" type="button">ลบ</button></div><input class="extraName" placeholder="เช่น ถุง กล่อง ค่าอื่น" value="'+esc(x.name)+'"><div class="grid2"><label>รูปแบบคิด<select class="extraMode"><option value="batch" '+(x.mode==="batch"?"selected":"")+'>ต่อสูตร / Batch</option><option value="piece" '+(x.mode==="piece"?"selected":"")+'>ต่อชิ้น / Piece</option></select></label><label>จำนวนเงิน (THB)<input class="extraPrice" type="number" min="0" step="any" value="'+x.price+'"></label></div></div>';
 el("extraRows").insertAdjacentHTML("beforeend",html);
 const card=el("extraRows").lastElementChild;
 card.querySelector(".remove").onclick=()=>{card.remove();calculateRecipe()};
 card.querySelectorAll("input,select").forEach(x=>x.addEventListener("input",calculateRecipe));
}
function calculateRecipe(){
 let total=0,missing=[];
 document.querySelectorAll(".ingredientRow").forEach(card=>{
  const row={ingredientId:card.querySelector(".pickIngredient").value,qty:Number(card.querySelector(".useQty").value),unit:card.querySelector(".useUnit").value};
  const result=ingredientCost(row);
  const costEl=card.querySelector(".lineCost");
  if(result.cost===null){costEl.value="ตรวจข้อมูล";if(row.ingredientId)missing.push(result.warning)}
  else{costEl.value=money(result.cost);total+=result.cost}
 });
 const yieldQty=Math.max(1,Number(el("rYield").value)||1);
 let extras=0;
 document.querySelectorAll(".extraRow").forEach(card=>{
  const p=Number(card.querySelector(".extraPrice").value)||0;
  extras+=card.querySelector(".extraMode").value==="piece"?p*yieldQty:p;
 });
 el("rIngredientCost").textContent=money(total);
 el("rUnitCost").textContent=money(total/yieldQty);
 el("rGrandCost").textContent=money(total+extras);
 el("rGrandUnitCost").textContent=money((total+extras)/yieldQty);
 el("recipeError").textContent=missing.length?[...new Set(missing)].join(" · "):"";
 return {total,extras,yieldQty};
}
el("addRow").onclick=()=>addRecipeRow();
el("addExtra").onclick=()=>addExtraRow();
el("rYield").addEventListener("input",calculateRecipe);
function resetRecipe(){
 editingRecipe=null;el("recipeFormTitle").textContent="สร้างสูตรใหม่";
 el("rName").value="";el("rYield").value=1;el("rYieldUnit").value="ชิ้น";el("rNotes").value="";
 el("recipeRows").innerHTML="";el("extraRows").innerHTML="";el("recipeError").textContent="";
 addRecipeRow();calculateRecipe();
}
el("newRecipe").onclick=()=>{resetRecipe();el("recipeForm").classList.remove("hidden")};
el("cancelRecipe").onclick=()=>el("recipeForm").classList.add("hidden");
el("saveRecipe").onclick=()=>{
 const name=el("rName").value.trim();
 if(!name){el("recipeError").textContent="กรุณาใส่ชื่อสูตร";return}
 const rows=[...document.querySelectorAll(".ingredientRow")].map(c=>({ingredientId:c.querySelector(".pickIngredient").value,qty:Number(c.querySelector(".useQty").value)||0,unit:c.querySelector(".useUnit").value}));
 if(rows.some(x=>!x.ingredientId)){el("recipeError").textContent="กรุณาเลือกวัตถุดิบจากคลังให้ครบ";return}
 const result=calculateRecipe();
 if(el("recipeError").textContent){alert("มีวัตถุดิบบางรายการคำนวณต้นทุนไม่ได้ กรุณาตรวจข้อมูลก่อนบันทึก");return}
 const extras=[...document.querySelectorAll(".extraRow")].map(c=>({name:c.querySelector(".extraName").value,mode:c.querySelector(".extraMode").value,price:Number(c.querySelector(".extraPrice").value)||0}));
 const data={name,yieldQty:result.yieldQty,yieldUnit:el("rYieldUnit").value,rows,extras,notes:el("rNotes").value,updatedAt:new Date().toISOString()};
 if(editingRecipe)Object.assign(db.recipes.find(x=>x.id===editingRecipe),data);
 else db.recipes.push({id:id(),...data});
 el("recipeForm").classList.add("hidden");saveDB();
};
function editRecipe(recipe){
 editingRecipe=recipe.id;el("recipeFormTitle").textContent="แก้ไขสูตร";
 el("rName").value=recipe.name;el("rYield").value=recipe.yieldQty;el("rYieldUnit").value=recipe.yieldUnit||"ชิ้น";el("rNotes").value=recipe.notes||"";
 el("recipeRows").innerHTML="";el("extraRows").innerHTML="";
 recipe.rows.forEach(r=>addRecipeRow(r));(recipe.extras||[]).forEach(x=>addExtraRow(x));
 calculateRecipe();el("recipeForm").classList.remove("hidden");showPage("recipes");window.scrollTo(0,0);
}
function renderRecipes(){
 el("recipeCount").textContent=db.recipes.length;
 el("recipeList").innerHTML=db.recipes.map(r=>{
  let sum=0,valid=true;
  r.rows.forEach(row=>{const v=ingredientCost(row);if(v.cost===null)valid=false;else sum+=v.cost});
  const extras=(r.extras||[]).reduce((a,x)=>a+(x.mode==="piece"?x.price*r.yieldQty:x.price),0);
  return '<div class="item"><div><strong>'+esc(r.name)+'</strong><small>'+(valid?money(sum+extras):"มีข้อมูลต้นทุนที่ต้องตรวจ")+' · '+r.yieldQty+' '+esc(r.yieldUnit||"ชิ้น")+'</small></div><div><button data-edit-r="'+r.id+'">เปิด</button> <button data-del-r="'+r.id+'">ลบ</button></div></div>';
 }).join("")||'<p class="hint">ยังไม่มีสูตรขนม</p>';
 document.querySelectorAll("[data-edit-r]").forEach(b=>b.onclick=()=>editRecipe(db.recipes.find(r=>r.id===b.dataset.editR)));
 document.querySelectorAll("[data-del-r]").forEach(b=>b.onclick=()=>{if(confirm("ลบสูตรนี้?")){db.recipes=db.recipes.filter(r=>r.id!==b.dataset.delR);saveDB()}});
}
function renderAll(){renderIngredients();renderRecipes()}
renderAll();
})();