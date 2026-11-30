/* REBEL BAKER R7.2 */
(function(){
"use strict";
const KEY="rebel_baker_new_v1";
const $=id=>document.getElementById(id);
const money=n=>"฿"+(Number(n)||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const val=id=>Number($(id).value)||0;
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let db={ingredients:[],recipes:[]},photo="",backPage="recipes";
try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&Array.isArray(x.ingredients)&&Array.isArray(x.recipes))db=x;}catch(e){}
function save(){localStorage.setItem(KEY,JSON.stringify(db));}
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2000);}
function factor(u){return u==="kg"||u==="L"?1000:1;}
function costPerUnit(i){return i.packageAmount>0?i.price/(i.packageAmount*factor(i.packageUnit)):0;}
function show(page){
 document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===page));
 document.querySelectorAll(".bottom button").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 if(page==="home")dashboard();if(page==="ingredients")renderIngredients();if(page==="recipes")renderRecipes();
 window.scrollTo(0,0);
}
function dashboard(){
 $("recipeCount").textContent=db.recipes.length;$("ingredientCount").textContent=db.ingredients.length;$("productCount").textContent=db.recipes.length;
 const list=db.recipes.slice().sort((a,b)=>b.updated-a.updated).slice(0,3);
 $("recent").innerHTML=list.length?list.map(recipeCard).join(""):'<div class="empty">ยังไม่มีสูตร เริ่มสร้างสูตรแรกได้เลย</div>';
}
function recipeCost(r){
 let ing=(r.rows||[]).reduce((s,x)=>s+lineCost(x),0);
 let extra=(r.extras||[]).reduce((s,x)=>s+(x.mode==="piece"?x.price*(r.yield||1):x.price),0);
 let batch=ing+extra;return {ing:ing,extra:extra,batch:batch,piece:batch/(r.yield||1)};
}
function recipeCard(r){
 const c=recipeCost(r);
 return '<button class="item" data-edit-recipe="'+esc(r.id)+'"><span><strong>'+esc(r.name)+'</strong><small>'+esc(r.category)+' · Yield '+r.yield+'</small></span><b>'+money(c.piece)+'<small> / ชิ้น</small></b></button>';
}
function renderIngredients(){
 const q=$("ingredientSearch").value.toLowerCase().trim();
 const list=db.ingredients.filter(i=>i.name.toLowerCase().includes(q));
 $("ingredientList").innerHTML=list.length?list.map(i=>'<button class="item" data-edit-ingredient="'+esc(i.id)+'"><span><strong>'+esc(i.name)+'</strong><small>'+i.packageAmount+' '+i.packageUnit+' · ราคาซื้อ '+money(i.price)+'</small></span><b>'+money(costPerUnit(i))+'<small> / '+i.baseUnit+'</small></b></button>').join(""):'<div class="empty">ยังไม่มีวัตถุดิบ</div>';
}
function renderRecipes(){
 const q=$("recipeSearch").value.toLowerCase().trim();
 const list=db.recipes.filter(r=>r.name.toLowerCase().includes(q));
 $("recipeList").innerHTML=list.length?list.map(recipeCard).join(""):'<div class="empty">ยังไม่มีสูตร</div>';
}
function openIngredient(item){
 $("ingredientForm").reset();item=item||null;
 $("ingredientId").value=item?item.id:"";$("ingredientName").value=item?item.name:"";
 $("buyPrice").value=item?item.price:"";$("packAmount").value=item?item.packageAmount:"";
 $("packUnit").value=item?item.packageUnit:"g";$("baseUnit").value=item?item.baseUnit:"g";
 $("ingredientTitle").innerHTML=item?'Edit Ingredient<em>.</em>':'New Ingredient<em>.</em>';
 $("deleteIngredient").hidden=!item;previewUnit();show("ingredientEditor");
}
function previewUnit(){
 const u=$("packUnit").value,b=$("baseUnit").value;
 const ok=(["g","kg"].includes(u)&&b==="g")||(["ml","L"].includes(u)&&b==="ml")||(u==="pcs"&&b==="pcs");
 const amount=val("packAmount")*factor(u);
 $("unitCost").textContent=ok&&amount>0?money(val("buyPrice")/amount):"หน่วยไม่ตรงกัน";
}
function saveIngredient(e){
 e.preventDefault();
 const u=$("packUnit").value,b=$("baseUnit").value;
 const ok=(["g","kg"].includes(u)&&b==="g")||(["ml","L"].includes(u)&&b==="ml")||(u==="pcs"&&b==="pcs");
 if(!ok){toast("หน่วยซื้อและหน่วยฐานไม่ตรงกัน");return;}
 const item={id:$("ingredientId").value||id(),name:$("ingredientName").value.trim(),price:val("buyPrice"),packageAmount:val("packAmount"),packageUnit:u,baseUnit:b};
 if(!item.name||item.packageAmount<=0){toast("กรุณาตรวจสอบข้อมูล");return;}
 const n=db.ingredients.findIndex(x=>x.id===item.id);if(n<0)db.ingredients.push(item);else db.ingredients[n]=item;
 save();toast("บันทึกวัตถุดิบแล้ว");show("ingredients");
}
function compatible(a,b){return a===b||(["g","kg"].includes(a)&&["g","kg"].includes(b))||(["ml","L"].includes(a)&&["ml","L"].includes(b));}
function convert(q,a,b){if(a===b)return q;if((a==="kg"&&b==="g")||(a==="L"&&b==="ml"))return q*1000;if((a==="g"&&b==="kg")||(a==="ml"&&b==="L"))return q/1000;return NaN;}
function lineCost(row){
 const item=db.ingredients.find(i=>i.id===row.ingredientId);if(!item||!compatible(row.unit,item.baseUnit))return 0;
 const q=convert(row.qty,row.unit,item.baseUnit);return Number.isFinite(q)?q*costPerUnit(item):0;
}
function addIngredientRow(row){
 const el=document.createElement("div");el.className="row ingredient-row";
 const opts='<option value="">เลือกวัตถุดิบ</option>'+db.ingredients.map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+' ('+i.baseUnit+')</option>').join("");
 el.innerHTML='<div class="rowhead"><span>INGREDIENT</span><button type="button" class="remove" data-action="remove-row">ลบ ×</button></div><select class="ri">'+opts+'</select><div class="rowgrid"><label>ปริมาณ<input class="rq" type="number" min="0" step="any" placeholder="0"></label><label>หน่วย<select class="ru"><option>g</option><option>kg</option><option>ml</option><option>L</option><option>pcs</option></select></label></div><div class="linecost">ต้นทุนรายการ <b>฿0.00</b></div>';
 $("recipeRows").appendChild(el);
 if(row){el.querySelector(".ri").value=row.ingredientId;el.querySelector(".rq").value=row.qty;el.querySelector(".ru").value=row.unit;}
}
function addExtraRow(x){
 const el=document.createElement("div");el.className="row extra-row";
 el.innerHTML='<div class="rowhead"><span>EXTRA COST</span><button type="button" class="remove" data-action="remove-row">ลบ ×</button></div><label>ชื่อรายการ<input class="xn" placeholder="เช่น ถุง กล่อง สติกเกอร์"></label><div class="rowgrid"><label>ราคา (฿)<input class="xp" type="number" min="0" step="any" placeholder="0"></label><label>คิดต้นทุน<select class="xm"><option value="batch">ต่อ Batch</option><option value="piece">ต่อชิ้น</option></select></label></div>';
 $("extraRows").appendChild(el);
 if(x){el.querySelector(".xn").value=x.name;el.querySelector(".xp").value=x.price;el.querySelector(".xm").value=x.mode;}
}
function rows(){return [...document.querySelectorAll(".ingredient-row")].map(el=>({ingredientId:el.querySelector(".ri").value,qty:Number(el.querySelector(".rq").value)||0,unit:el.querySelector(".ru").value})).filter(x=>x.ingredientId&&x.qty>0);}
function extras(){return [...document.querySelectorAll(".extra-row")].map(el=>({name:el.querySelector(".xn").value.trim(),price:Number(el.querySelector(".xp").value)||0,mode:el.querySelector(".xm").value})).filter(x=>x.name||x.price>0);}
function updateTotals(){
 let ing=0;
 document.querySelectorAll(".ingredient-row").forEach(el=>{
  const row={ingredientId:el.querySelector(".ri").value,qty:Number(el.querySelector(".rq").value)||0,unit:el.querySelector(".ru").value};
  const item=db.ingredients.find(i=>i.id===row.ingredientId),ok=item&&compatible(row.unit,item.baseUnit),c=lineCost(row);
  ing+=c;el.querySelector(".linecost b").textContent=ok?money(c):item?"หน่วยไม่ตรงกัน":money(0);
 });
 let ex=0;document.querySelectorAll(".extra-row").forEach(el=>{const p=Number(el.querySelector(".xp").value)||0;ex+=el.querySelector(".xm").value==="piece"?p*val("yield"):p;});
 const batch=ing+ex,pieces=val("yield")||1;
 $("ingredientTotal").textContent=money(ing);$("extraTotal").textContent=money(ex);
 $("batchCost").textContent=money(batch);$("pieceCost").textContent=money(batch/pieces);
 $("profit").textContent=money(val("sellPrice")-batch/pieces);
}
function openRecipe(r){
 $("recipeForm").reset();$("recipeRows").innerHTML="";$("extraRows").innerHTML="";
 r=r||null;photo=r?r.photo||"":"";
 $("recipeId").value=r?r.id:"";$("recipeName").value=r?r.name:"";
 $("category").value=r?r.category:"Cookies";$("yield").value=r?r.yield:1;
 $("prepTime").value=r?r.prepTime:0;$("sellPrice").value=r?r.sellPrice:0;
 $("instructions").value=r?r.instructions:"";$("notes").value=r?r.notes:"";
 $("photoPreview").src=photo;$("photoPreview").style.display=photo?"block":"none";
 (r&&r.rows&&r.rows.length?r.rows:[null]).forEach(addIngredientRow);
 (r&&r.extras||[]).forEach(addExtraRow);
 $("recipeTitle").innerHTML=r?'Edit Recipe<em>.</em>':'New Recipe<em>.</em>';
 $("deleteRecipe").hidden=!r;backPage="recipes";updateTotals();show("recipeEditor");
}
function saveRecipe(e){
 e.preventDefault();
 const r={id:$("recipeId").value||id(),name:$("recipeName").value.trim(),category:$("category").value,yield:val("yield"),prepTime:val("prepTime"),sellPrice:val("sellPrice"),rows:rows(),extras:extras(),instructions:$("instructions").value,notes:$("notes").value,photo:photo,updated:Date.now()};
 if(!r.name||r.yield<=0){toast("กรุณาตรวจสอบชื่อสูตรและ Yield");return;}
 for(const row of r.rows){const i=db.ingredients.find(x=>x.id===row.ingredientId);if(i&&!compatible(row.unit,i.baseUnit)){toast("หน่วยวัตถุดิบไม่ตรงกัน");return;}}
 const n=db.recipes.findIndex(x=>x.id===r.id);if(n<0)db.recipes.push(r);else db.recipes[n]=r;
 save();toast("บันทึกสูตรแล้ว");show("recipes");
}
function removeRecipe(){
 const rid=$("recipeId").value;if(!rid||!confirm("ยืนยันการลบสูตรนี้?"))return;
 db.recipes=db.recipes.filter(r=>r.id!==rid);save();toast("ลบสูตรแล้ว");show("recipes");
}
function removeIngredient(){
 const iid=$("ingredientId").value;if(!iid)return;
 if(db.recipes.some(r=>(r.rows||[]).some(x=>x.ingredientId===iid))){toast("วัตถุดิบนี้ถูกใช้ในสูตร ลบไม่ได้");return;}
 if(!confirm("ยืนยันการลบวัตถุดิบนี้?"))return;
 db.ingredients=db.ingredients.filter(i=>i.id!==iid);save();toast("ลบวัตถุดิบแล้ว");show("ingredients");
}
function backup(){
 const blob=new Blob([JSON.stringify(db,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="rebel-baker-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener("click",e=>{
 const p=e.target.closest("[data-page]");if(p){show(p.dataset.page);return;}
 const r=e.target.closest("[data-edit-recipe]");if(r){openRecipe(db.recipes.find(x=>x.id===r.dataset.editRecipe));return;}
 const i=e.target.closest("[data-edit-ingredient]");if(i){openIngredient(db.ingredients.find(x=>x.id===i.dataset.editIngredient));return;}
 const a=e.target.closest("[data-action]");if(!a)return;
 switch(a.dataset.action){
 case "new-recipe":openRecipe(null);break;
 case "new-ingredient":openIngredient(null);break;
 case "add-ingredient-row":addIngredientRow(null);updateTotals();break;
 case "add-extra-row":addExtraRow(null);updateTotals();break;
 case "remove-row":a.closest(".row").remove();updateTotals();break;
 case "back":show(backPage);break;
 case "backup":backup();break;
 }
});
$("ingredientForm").addEventListener("submit",saveIngredient);
$("recipeForm").addEventListener("submit",saveRecipe);
$("deleteRecipe").addEventListener("click",removeRecipe);
$("deleteIngredient").addEventListener("click",removeIngredient);
$("ingredientSearch").addEventListener("input",renderIngredients);
$("recipeSearch").addEventListener("input",renderRecipes);
["buyPrice","packAmount","packUnit","baseUnit"].forEach(x=>$(x).addEventListener("input",previewUnit));
["recipeRows","extraRows"].forEach(x=>{ $(x).addEventListener("input",updateTotals);$(x).addEventListener("change",updateTotals);});
["yield","sellPrice"].forEach(x=>$(x).addEventListener("input",updateTotals));
$("photoInput").addEventListener("change",function(){
 const f=this.files&&this.files[0];if(!f)return;
 if(f.size>8*1024*1024){toast("รูปต้องมีขนาดไม่เกิน 8 MB");this.value="";return;}
 const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{
  const scale=Math.min(1,1000/Math.max(img.width,img.height)),c=document.createElement("canvas");
  c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  photo=c.toDataURL("image/jpeg",.78);$("photoPreview").src=photo;$("photoPreview").style.display="block";
 };img.src=reader.result;};reader.readAsDataURL(f);
});
dashboard();
})();