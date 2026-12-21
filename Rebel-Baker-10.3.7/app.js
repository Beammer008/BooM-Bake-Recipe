const KEY='rebel_baker_v10_local';
const LEGACY_KEY='rebel_baker_v2_preview';
const BRAND_KEY='rebel_baker_v2_brand';
const CURRENCY_KEY='rebel_baker_currency';
let currency=localStorage.getItem(CURRENCY_KEY)||'THB';
let storedV10=localStorage.getItem(KEY);
if(!storedV10){
  const oldV9=localStorage.getItem(LEGACY_KEY);
  if(oldV9){
    storedV10=oldV9;
    localStorage.setItem(KEY,oldV9);
  }
}
let db=JSON.parse(storedV10||'{"recipes":[],"ingredients":[]}'), editing=null, editingIngredientId=null;
const $=id=>document.getElementById(id);
let recipeImageData='';
// Upgrade the old name-only Ingredient Library without discarding existing recipes.
db.ingredients=(db.ingredients||[]).map(x=>typeof x==='string'?{id:uid(),name:x,packQty:0,packUnit:'g',packPrice:0,density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown'}:{density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown',...x});
db.recipes=(db.recipes||[]).map(r=>({...r,extras:r.extras||[],ingredients:(r.ingredients||[]).map(x=>({...x,buyUnit:x.buyUnit||x.unit||'g',usageUnit:x.usageUnit||x.unit||'g',densitySource:x.densitySource||'',densityReliability:x.densityReliability||'unknown',tspSource:x.tspSource||'',tspReliability:x.tspReliability||'unknown'}))}));
function uid(){return 'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function persist(){localStorage.setItem(KEY,JSON.stringify(db));refresh()}


const RECIPE_DRAFT_KEY='rebel_baker_v10_recipe_draft';
let draftSaveTimer=null;
let activeDraftId=null;
let suppressRecipeDraftSave=false;

function readRecipeDrafts(){
  try{
    const raw=localStorage.getItem(RECIPE_DRAFT_KEY);
    if(!raw)return [];
    const data=JSON.parse(raw);
    if(Array.isArray(data))return data;
    if(data&&typeof data==='object'){
      data.draftId=data.draftId||
        (data.editing?'recipe:'+data.editing:'new:legacy');
      return [data];
    }
  }catch(e){
    console.warn('Draft read error',e);
  }
  return [];
}

function writeRecipeDrafts(list){
  if(list.length){
    localStorage.setItem(RECIPE_DRAFT_KEY,JSON.stringify(list));
  }else{
    localStorage.removeItem(RECIPE_DRAFT_KEY);
  }
}

function getRecipeDraftData(){
  return {
    draftId:activeDraftId||(editing?'recipe:'+editing:'new:'+uid()),
    editing,
    name:$('rName').value,
    category:$('rCategory').value,
    yield:$('rYield').value,
    sellingPrice:$('sellingPrice').value,
    instructions:$('rInstructions').value,
    website:$('rWebsite').value,
    youtube:$('rYoutube').value,
    imageData:recipeImageData||'',
    ingredients:[...$('ingredientRows').rows].map(tr=>({
      name:tr.querySelector('.name-input').value,
      ingredientId:tr.dataset.libraryId||'',
      used:tr.querySelector('.used-qty').value,
      usageUnit:tr.querySelector('.used-unit').value
    })),
    extras:[...document.querySelectorAll('.extra-row')].map(d=>{
      const x=d.querySelectorAll('input,select');
      return {
        name:x[0].value,
        qty:x[1].value,
        price:x[2].value,
        mode:x[3].value
      };
    })
  };
}

function recipeDraftHasContent(d){
  return !!(
    String(d.name||'').trim() ||
    d.imageData ||
    String(d.instructions||'').trim() ||
    String(d.website||'').trim() ||
    String(d.youtube||'').trim() ||
    (d.ingredients||[]).some(x=>
      String(x.name||'').trim() || String(x.used||'').trim()
    ) ||
    (d.extras||[]).some(x=>
      String(x.name||'').trim() || String(x.price||'').trim()
    )
  );
}

function recipeDraftHasChanges(d){
  if(!d.editing)return recipeDraftHasContent(d);

  const saved=db.recipes.find(x=>
    String(x.id)===String(d.editing)
  );
  if(!saved)return false;

  const cleanIngredients=a=>(a||[])
    .filter(x=>String(x.name||'').trim()||String(x.used??'').trim())
    .map(x=>({
      name:String(x.name||'').trim(),
      ingredientId:String(x.ingredientId||''),
      used:String(x.used??''),
      usageUnit:String(x.usageUnit||x.unit||'g')
    }));

  const cleanExtras=a=>(a||[])
    .filter(x=>String(x.name||'').trim())
    .map(x=>({
      name:String(x.name||'').trim(),
      qty:String(x.qty??1),
      price:String(x.price??0),
      mode:x.mode||'batch'
    }));

  const current={
    name:String(d.name||''),
    category:d.category||'Cookies',
    yield:String(d.yield||12),
    sellingPrice:String(d.sellingPrice||0),
    instructions:String(d.instructions||''),
    website:String(d.website||''),
    youtube:String(d.youtube||''),
    imageData:d.imageData||'',
    ingredients:cleanIngredients(d.ingredients),
    extras:cleanExtras(d.extras)
  };

  const original={
    name:String(saved.name||''),
    category:saved.category||'Cookies',
    yield:String(saved.yield||12),
    sellingPrice:String(saved.sellingPrice||0),
    instructions:String(saved.instructions||''),
    website:String(saved.website||''),
    youtube:String(saved.youtube||''),
    imageData:saved.imageData||'',
    ingredients:cleanIngredients(saved.ingredients),
    extras:cleanExtras(saved.extras)
  };

  return JSON.stringify(current)!==JSON.stringify(original);
}

function saveRecipeDraft(){
  if(!$('editor')?.classList.contains('active'))return;

  const d=getRecipeDraftData();

  if(d.editing&&!db.recipes.some(x=>
    String(x.id)===String(d.editing)
  ))return;

  const list=readRecipeDrafts().filter(x=>
    x.draftId!==d.draftId
  );

  if(recipeDraftHasChanges(d))list.push(d);

  writeRecipeDrafts(list);
  activeDraftId=d.draftId;
}

function queueRecipeDraftSave(){
  clearTimeout(draftSaveTimer);
  draftSaveTimer=setTimeout(saveRecipeDraft,250);
}

function restoreRecipeDraft(draftId){
  const d=readRecipeDrafts().find(x=>
    x.draftId===draftId
  );
  if(!d)return false;

  if(d.editing&&!db.recipes.some(x=>
    String(x.id)===String(d.editing)
  )){
    alert('ไม่พบสูตรต้นฉบับของฉบับร่างนี้ จึงไม่สามารถกู้คืนได้');
    clearRecipeDraft(draftId);
    return false;
  }

  activeDraftId=d.draftId;
  editing=d.editing||null;
  recipeImageData=d.imageData||'';

  $('editorTitle').innerHTML=
    (editing?'Edit recipe':'Continue draft')+
    '<span class="dot">.</span>';

  $('rName').value=d.name||'';
  $('rCategory').value=d.category||'Cookies';
  $('rYield').value=d.yield||12;
  $('sellingPrice').value=d.sellingPrice||0;
  $('rInstructions').value=d.instructions||'';
  $('rWebsite').value=d.website||'';
  $('rYoutube').value=d.youtube||'';

  $('recipeImagePreview').src=recipeImageData;
  $('recipeImagePreview').hidden=!recipeImageData;
  $('deleteRecipeButton').hidden=!editing;

  $('ingredientRows').innerHTML='';
  $('extraRows').innerHTML='';

  (d.ingredients||[]).forEach(v=>addIngredientRow(v));
  (d.extras||[]).forEach(v=>addExtraRow(v));

  if(!$('ingredientRows').rows.length)addIngredientRow();

  calculate();
  showPage('editor');
  return true;
}

function clearRecipeDraft(draftId){
  const target=draftId||activeDraftId;
  const list=readRecipeDrafts();

  writeRecipeDrafts(
    target?list.filter(x=>x.draftId!==target):[]
  );

  if(!target||activeDraftId===target)activeDraftId=null;
}

function resumeRecipeDraft(draftId){
  restoreRecipeDraft(draftId);
}



function showPage(id){
  if(
    !suppressRecipeDraftSave &&
    $('editor')?.classList.contains('active') &&
    id!=='editor'
  ){
    saveRecipeDraft();
  }

  document.querySelectorAll('.page').forEach(p=>
    p.classList.toggle('active',p.id===id)
  );

  document.querySelectorAll('.bottom-nav button').forEach(b=>
    b.classList.toggle('selected',b.dataset.page===id)
  );

  if(id==='recipes')renderRecipes();
  if(id==='ingredients')renderLibrary();

  window.scrollTo(0,0);
}


function refresh(){$('recipeCount').textContent=db.recipes.length;$('ingredientCount').textContent=db.ingredients.length;$('productCount').textContent='0';let recent=$('recent');recent.innerHTML=db.recipes.length?db.recipes.slice(-3).reverse().map(r=>`<div class="recipe-item"><div><b>${esc(r.name)}</b><small>${esc(r.category)} · ${r.yield} pcs · ${(r.costStatus==='incomplete'||r.cost==null?'Cost Pending':moneyText(r.cost/(r.yield||1)))}/piece</small></div><button onclick="editRecipe('${r.id}')">OPEN ↗</button></div>`).join(''):'Your next signature bake starts here.';renderIngredientOptions()}
function unitOptions(selected){return ['g','kg','oz','lb','ml','L','tsp','tbsp','cup','fl oz','pcs','dozen'].map(u=>`<option value="${u}" ${selected===u?'selected':''}>${u}</option>`).join('')}

function newRecipe(){
  if($('editor')?.classList.contains('active')){
    saveRecipeDraft();
  }

  if(draftSaveTimer)clearTimeout(draftSaveTimer);

  closeSmartImport();

  editing=null;
  activeDraftId='new:'+uid();
  recipeImageData='';

  $('editorTitle').innerHTML='New recipe<span class="dot">.</span>';
  $('rName').value='';
  $('rCategory').value='Cookies';
  $('rYield').value=12;
  $('sellingPrice').value=0;
  $('rInstructions').value='';
  $('rWebsite').value='';
  $('rYoutube').value='';
  $('smartImportText').value='';
  $('recipeImageInput').value='';
  $('recipeImagePreview').removeAttribute('src');
  $('recipeImagePreview').hidden=true;
  $('deleteRecipeButton').hidden=true;
  $('ingredientRows').innerHTML='';
  $('extraRows').innerHTML='';
  $('costWarnings').innerHTML='';

  addIngredientRow();
  calculate();
  showPage('editor');
}


function limitQuantity(el){
  let v=String(el.value||'').replace(/[^0-9.]/g,'');
  const dot=v.indexOf('.');
  if(dot>=0){
    v=v.slice(0,dot+1)+v.slice(dot+1).replace(/\./g,'');
  }
  const parts=v.split('.');
  parts[0]=(parts[0]||'').slice(0,4);
  el.value=parts.length>1?parts[0]+'.'+parts[1]:parts[0];
  calculate();
  maybeAppendIngredientRow(el);
}

function maybeAppendIngredientRow(el){
  const row=el&&el.closest?el.closest('tr'):null;
  if(!row) return;
  const rows=$('ingredientRows').rows;
  if(!rows.length || rows[rows.length-1]!==row) return;
  const name=row.querySelector('.name-input').value.trim();
  const qty=row.querySelector('.used-qty').value.trim();
  if(name && qty && Number(qty)>0) addIngredientRow();
}

function ingredientSelectOptions(selectedName=''){
  const selected=String(selectedName||'').trim();
  const exists=db.ingredients.some(x=>x.name.toLowerCase()===selected.toLowerCase());
  let options='<option value="">เลือกวัตถุดิบจากคลัง</option>';
  if(selected && !exists){
    options+='<option value="'+esc(selected)+'" selected>'+esc(selected)+' · ยังไม่มีในคลัง</option>';
  }
  const sortedIngredients=db.ingredients.slice().sort((a,b)=>
    a.name.localeCompare(b.name,undefined,{sensitivity:'base'})
  );
  options+=sortedIngredients.map(x=>
    '<option value="'+esc(x.name)+'" '+(x.name.toLowerCase()===selected.toLowerCase()?'selected':'')+'>'+esc(x.name)+'</option>'
  ).join('');
  return options;
}
function addIngredientRow(v={}){
  const tr=document.createElement('tr');
  const oldUnit=v.usageUnit||v.unit||'g';
  const matched=db.ingredients.find(x=>
    x.name.toLowerCase()===(v.name||'').trim().toLowerCase()
  );
  const linkedId=v.ingredientId||(matched?matched.id:'')||'';
  tr.dataset.libraryId=linkedId;
  tr.innerHTML=`
    <td data-label="วัตถุดิบ">
      <select class="name-input ingredient-select"
        onchange="ingredientPicked(this)">
        ${ingredientSelectOptions(v.name||'')}
      </select>
    </td>
    <td data-label="ปริมาณการใช้">
      <input class="used-qty entry-input"
        type="text"
        inputmode="decimal"
        enterkeyhint="next"
        maxlength="12"
        placeholder="เช่น 225"
        value="${v.used??''}"
        oninput="limitQuantity(this)">
    </td>
    <td data-label="หน่วย">
      <select class="used-unit" onchange="calculate()">
        ${unitOptions(oldUnit)}
      </select>
    </td>
    <td data-label="">
      <button class="remove" aria-label="ลบแถว"
        onclick="this.closest('tr').remove();calculate()">×</button>
    </td>
  `;
  $('ingredientRows').appendChild(tr);
  calculate();
}
function loadLevainTestRecipe(){if(!confirm('โหลดข้อมูลทดสอบ Levain Cookies ลงในหน้านี้หรือไม่? ข้อมูลที่กรอกอยู่ในหน้านี้จะถูกแทนที่'))return;editing=null;$('editorTitle').innerHTML='Levain Cookies Test<span class="dot">.</span>';$('rName').value='Levain Cookies';$('rCategory').value='Cookies';$('rYield').value=18;$('sellingPrice').value=80;$('ingredientRows').innerHTML='';$('extraRows').innerHTML='';const rows=[['Salted Butter',250,'g',159,225,'g'],['Brown Sugar',1000,'g',40,200,'g'],['Bakery Sugar',1000,'g',39,100,'g'],['Eggs No.2',30,'pcs',145,2,'pcs'],['Vanilla Extract',473,'ml',126,5,'ml'],['Cake Flour',1000,'g',48,185,'g'],['All-purpose Flour',1000,'g',37,185,'g'],['Cornstarch',200,'g',35,5,'g'],['Baking Soda',300,'g',30,4,'g'],['Dark Chocolate Chips',1000,'g',230,340,'g'],['Walnut',500,'g',70,175,'g']];rows.forEach(x=>addIngredientRow({name:x[0],buyQty:x[1],buyUnit:x[2],buyPrice:x[3],used:x[4],usageUnit:x[5]}));addExtraRow({name:'Individual bag',qty:1,price:0.5,mode:'piece'});calculate();window.scrollTo(0,0)}

function ingredientPicked(input){
  const name=input.value.trim().toLowerCase();
  const row=input.closest('tr');
  const item=db.ingredients.find(x=>x.name.toLowerCase()===name);
  row.dataset.libraryId=item?item.id:'';
  calculate();
  maybeAppendIngredientRow(input);
}

function addExtraRow(v={}){let d=document.createElement('div');d.className='extra-row';d.innerHTML=`<input placeholder="เช่น กล่อง / ค่าแก๊ส" value="${esc(v.name||'')}" oninput="calculate()"><input type="number" min="0" step="any" placeholder="จำนวน" value="${v.qty??1}" oninput="calculate()"><input type="number" min="0" step="any" placeholder="ราคา/หน่วย" value="${v.price??0}" oninput="calculate()"><select><option value="batch" ${v.mode==='batch'?'selected':''}>ต่อสูตร</option><option value="piece" ${v.mode==='piece'?'selected':''}>ต่อชิ้น</option></select><button class="remove" onclick="this.parentElement.remove();calculate()">×</button>`;d.querySelector('select').onchange=calculate;$('extraRows').appendChild(d);calculate()}
const U={g:['mass',1],kg:['mass',1000],oz:['mass',28.349523125],lb:['mass',453.59237],ml:['volume',1],L:['volume',1000],tsp:['volume',5],tbsp:['volume',15],cup:['volume',240],'fl oz':['volume',29.5735295625],pcs:['count',1],dozen:['count',12]};
function normalizePurchaseUnit(el){
 const tr=el.closest('tr');
 if(!tr)return;
 const qty=tr.querySelector('.buy-qty');
 const unit=tr.querySelector('.buy-unit');
 const value=Number(qty.value);
 if(qty.value.trim()===''||!Number.isFinite(value)||value<1000)return;
 if(unit.value==='g'){
  qty.value=Number((value/1000).toFixed(6)).toString();
  unit.value='kg';
 }else if(unit.value==='ml'){
  qty.value=Number((value/1000).toFixed(6)).toString();
  unit.value='L';
 }else{
  return;
 }
 calculate();
}
function toCanonical(q,u){let x=U[u];return x?{family:x[0],value:q*x[1]}:null}

/*
 BUILT-IN BAKING CONVERSION DATABASE
 Values are estimated from published ingredient-weight
 references. Manual Library g/tsp values take priority.
*/

function builtInTspGrams(name){
  const n=String(name||'')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g,' ')
    .trim();

  // Salt types must be checked before generic salt.
  if(n.includes('diamond crystal')) return 8/3;
  if(n.includes('morton') && n.includes('kosher')) return 16/3;
  if(n.includes('kosher')) return null;

  if(/\bsalt\b/.test(n)) return 6;

  // Generic yeast is treated as instant yeast.
  // Active dry yeast is deliberately not auto-converted.
  if(/\bactive dry yeast\b/.test(n)) return null;
  if(/\byeast\b/.test(n)) return 3;

  if(/\bbaking soda\b/.test(n) || /\bbicarbonate of soda\b/.test(n)) return 6;
  if(/\bbaking powder\b/.test(n)) return 4;

  if(/\bbrown sugar\b/.test(n)) return 213/48;
  if(/\b(granulated sugar|white sugar|caster sugar|bakery sugar|sugar)\b/.test(n)) return 198/48;

  if(/\b(cornstarch|corn starch)\b/.test(n)) return 28/12;
  if(/\b(milk powder|dried milk|powdered milk)\b/.test(n)) return 28/12;

  if(/\b(butter)\b/.test(n)) return 113/24;
  if(/\b(fresh milk|whole milk|milk)\b/.test(n)) return 227/48;
  if(/\bwater\b/.test(n)) return 227/48;
  if(/\bvanilla extract\b/.test(n)) return 14/3;
  if(/\bhoney\b/.test(n)) return 7;
  if(/\bvegetable oil\b/.test(n)) return 198/48;
  if(/\bcocoa powder\b/.test(n)) return 42/24;

  if(/\b(almond flour|almond meal)\b/.test(n)) return 96/48;
  if(/\b(whole wheat flour|wholemeal flour)\b/.test(n)) return 113/48;

  if(/\b(all purpose flour|all-purpose flour|plain flour|bread flour|cake flour|pastry flour|flour)\b/.test(n)) return 120/48;

  return null;
}

function convertUsageToPurchaseBase(q,u,purchaseFamily,density,tspGrams){let z=toCanonical(q,u);if(!z)return null;if(z.family===purchaseFamily)return z.value;
 // Ingredient-specific teaspoon weight takes precedence for household spoon measures.
 if((u==='tsp'||u==='tbsp'||u==='cup')&&tspGrams>0){let grams=q*(u==='tsp'?tspGrams:u==='tbsp'?tspGrams*3:tspGrams*48);if(purchaseFamily==='mass')return grams;if(purchaseFamily==='volume'&&density>0)return grams/density;return null;}
 if(density>0){if(z.family==='mass'&&purchaseFamily==='volume')return z.value/density;if(z.family==='volume'&&purchaseFamily==='mass')return z.value*density;}
 return null}

function calculate(){
  let ing=0,batch=0,piece=0,warnings=[],activeIngredientRows=0;
  const rows=[...$('ingredientRows').rows];
  rows.forEach((tr,i)=>{
    const name=tr.querySelector('.name-input').value.trim();
    const usedRaw=tr.querySelector('.used-qty').value.trim();
    if(!name && usedRaw==='') return;
    activeIngredientRows++;
    const item=db.ingredients.find(x=>
      (tr.dataset.libraryId && x.id===tr.dataset.libraryId) ||
      x.name.toLowerCase()===name.toLowerCase()
    );
    if(item && !tr.dataset.libraryId) {
      tr.dataset.libraryId=item.id;
    }
    const used=Number(usedRaw);
    const uu=tr.querySelector('.used-unit').value;
    if(!name || !item){
      warnings.push((name||'แถว '+(i+1))+': กรุณาเลือกวัตถุดิบจาก Ingredient Library');
      return;
    }
    const buy=Number(item.packQty);
    const price=Number(item.packPrice);
    const bu=item.packUnit||'g';
    const density=Number(item.density||0);
    const tsp=Number(item.tspGrams||builtInTspGrams(item.name)||0);
    const bf=U[bu]?.[0];
    const baseBuy=Number.isFinite(buy)?toCanonical(buy,bu):null;
    const useBase=Number.isFinite(used)
      ?convertUsageToPurchaseBase(used,uu,bf,density,tsp)
      :null;
    if(usedRaw==='' || !Number.isFinite(used) || used<=0){
      warnings.push(name+': กรุณาระบุปริมาณที่ใช้ให้มากกว่า 0');
    }else if(!Number.isFinite(buy) || buy<=0 ||
             !Number.isFinite(price) || price<0){
      warnings.push(name+': กรุณาตรวจสอบขนาดบรรจุและราคาซื้อใน Ingredient Library');
    }else if(!baseBuy || !bf || useBase===null ||
             !Number.isFinite(useBase) || baseBuy.value<=0 || useBase<=0){
      warnings.push(name+': ไม่สามารถแปลงหน่วยได้ กรุณาตรวจสอบหน่วยหรือข้อมูล Density / g per tsp ในคลัง');
    }else{
      const cost=price*(useBase/baseBuy.value);
      if(!Number.isFinite(cost) || cost<0){
        warnings.push(name+': คำนวณต้นทุนไม่สำเร็จ');
      }else{
        ing+=cost;
      }
    }
  });
  if(activeIngredientRows===0){
    warnings.push('กรุณาเพิ่มวัตถุดิบอย่างน้อย 1 รายการ');
  }
  document.querySelectorAll('.extra-row').forEach((d,i)=>{
    const x=d.querySelectorAll('input,select');
    const name=x[0].value.trim();
    const qtyRaw=x[1].value.trim();
    const priceRaw=x[2].value.trim();
    if(!name && priceRaw==='') return;
    const q=Number(qtyRaw),p=Number(priceRaw);
    if(!name || qtyRaw==='' || priceRaw==='' ||
       !Number.isFinite(q) || !Number.isFinite(p) || q<=0 || p<0){
      warnings.push('ค่าใช้จ่ายเพิ่มเติมแถว '+(i+1)+': กรุณาตรวจสอบชื่อ จำนวน และราคา');
      return;
    }
    const c=q*p;
    if(!Number.isFinite(c)){
      warnings.push('ค่าใช้จ่ายเพิ่มเติมแถว '+(i+1)+': ผลคำนวณไม่ถูกต้อง');
      return;
    }
    if(x[3].value==='piece') piece+=c;
    else batch+=c;
  });
  const yRaw=$('rYield').value.trim();
  const y=Number(yRaw);
  const yieldValid=yRaw!=='' && Number.isFinite(y) && y>0;
  if(!yieldValid) warnings.push('จำนวนผลผลิตต้องมากกว่า 0');
  const safeYield=yieldValid?y:1;
  const priceRaw=$('sellingPrice').value.trim();
  const sellingPrice=priceRaw===''?0:Number(priceRaw);
  if(!Number.isFinite(sellingPrice) || sellingPrice<0){
    warnings.push('ราคาขายต้องไม่ติดลบ');
  }
  const total=ing+batch+piece*safeYield;
  const per=total/safeYield;
  const safePrice=Number.isFinite(sellingPrice)&&sellingPrice>=0?sellingPrice:0;
  $('ingredientTotal').textContent=moneyText(ing);
  $('extraTotal').textContent=moneyText(batch+piece*safeYield);
  $('batchTotal').textContent=moneyText(total);
  $('pieceTotal').textContent=moneyText(per);
  $('profit').textContent=moneyText(safePrice-per);
  $('margin').textContent='Gross margin '+(safePrice>0?((safePrice-per)/safePrice*100).toFixed(1):'0.0')+'%';
  $('costWarnings').innerHTML=warnings.length
    ?warnings.map(w=>'<div class="warning-line">⚠ '+esc(w)+'</div>').join('')
    :'<div class="ok-line">✓ ข้อมูลวัตถุดิบและหน่วยพร้อมคำนวณ</div>';
  return {
    ing,batch,piece,total,per,
    valid:warnings.length===0,
    ingredientCount:activeIngredientRows,
    yield:safeYield
  };
}

function saveRecipe(){
  const name=$('rName').value.trim();
  if(!name){
    alert('กรุณาใส่ชื่อสูตรก่อนบันทึก');
    return;
  }

  if(
    editing &&
    !db.recipes.some(x=>String(x.id)===String(editing))
  ){
    alert('ไม่พบสูตรเดิมที่กำลังแก้ไข จึงหยุดบันทึกเพื่อป้องกันการสร้างสูตรซ้ำ กรุณากลับไปเปิดสูตรจากรายการอีกครั้ง');
    return;
  }

  if(
    !editing &&
    db.recipes.some(
      x=>(x.name||'').trim().toLowerCase()===name.toLowerCase()
    )
  ){
    if(!confirm('มีสูตรชื่อเดียวกันอยู่แล้ว ต้องการบันทึกเป็นสูตรใหม่อีกฉบับหรือไม่?')){
      return;
    }
  }

  const costs=calculate();

  const ingredients=[...$('ingredientRows').rows]
    .filter(tr=>tr.querySelector('.name-input').value.trim())
    .map(tr=>{
      const item=db.ingredients.find(x=>x.id===tr.dataset.libraryId);
      return {
        name:item?item.name:tr.querySelector('.name-input').value.trim(),
        ingredientId:item?item.id:null,
        used:Number(tr.querySelector('.used-qty').value)||0,
        usageUnit:tr.querySelector('.used-unit').value
      };
    });

  const extras=[...document.querySelectorAll('.extra-row')]
    .filter(d=>d.querySelector('input').value.trim())
    .map(d=>{
      const x=d.querySelectorAll('input,select');
      return {
        name:x[0].value.trim(),
        qty:Number(x[1].value)||0,
        price:Number(x[2].value)||0,
        mode:x[3].value
      };
    });

  const r={
    id:editing||Date.now().toString(),
    name,
    category:$('rCategory').value,
    yield:Number($('rYield').value)||costs.yield||1,
    sellingPrice:Number($('sellingPrice').value)||0,
    cost:costs.valid?costs.total:null,
    costStatus:costs.valid?'complete':'incomplete',
    ingredients,
    extras,
    imageData:recipeImageData||'',
    instructions:$('rInstructions').value.trim(),
    website:$('rWebsite').value.trim(),
    youtube:$('rYoutube').value.trim()
  };

  const i=db.recipes.findIndex(x=>String(x.id)===String(r.id));

  if(i>=0){
    db.recipes[i]=r;
  }else if(!editing){
    db.recipes.push(r);
  }else{
    alert('ไม่พบสูตรเดิม จึงยกเลิกการบันทึกเพื่อป้องกันการสร้างสูตรซ้ำ');
    return;
  }

  if(draftSaveTimer) clearTimeout(draftSaveTimer);

  const completedDraftId=activeDraftId;
  persist();
  clearRecipeDraft(completedDraftId);

  activeDraftId=null;
  editing=null;

  suppressRecipeDraftSave=true;
  showPage('recipes');
  suppressRecipeDraftSave=false;

  if(!costs.valid){
    alert('บันทึกสูตรแล้ว แต่ต้นทุนยังไม่สมบูรณ์ สามารถกลับมาแก้ไขข้อมูลวัตถุดิบและต้นทุนภายหลังได้');
  }else{
    alert('บันทึกสูตรเรียบร้อยแล้ว');
  }
}




function renderRecipes(){
  const drafts=readRecipeDrafts();

  const savedHTML=db.recipes.slice().reverse().map(r=>{
    const hasDraft=drafts.some(d=>
      d.editing&&String(d.editing)===String(r.id)
    );

    return '<div class="recipe-item"><div><b>'+
      esc(r.name)+'</b>'+
      (hasDraft?
        '<em class="recipe-status status-unsaved">UNSAVED CHANGES · มีการแก้ไขค้าง</em>':
        '')+
      '<small>'+esc(r.category)+' · Yield '+esc(r.yield)+
      ' · Cost '+
      (r.costStatus==='incomplete'||r.cost==null?
        'Cost Pending':moneyText(r.cost))+
      '</small></div>'+
      '<button type="button" data-recipe-id="'+esc(r.id)+
      '" onclick="editRecipe(this.dataset.recipeId)">EDIT ↗</button>'+
      '</div>';
  }).join('');

  const draftHTML=drafts.filter(d=>!d.editing)
    .slice().reverse().map(d=>{
      const title=String(d.name||'').trim()||'Untitled recipe';

      return '<div class="recipe-item draft-item"><div><b>'+
        esc(title)+'</b>'+
        '<em class="recipe-status status-draft">DRAFT · ฉบับร่าง</em>'+
        '<small>'+esc(d.category||'Cookies')+
        ' · ยังไม่บันทึก</small></div>'+
        '<button type="button" data-draft-id="'+esc(d.draftId)+
        '" onclick="resumeRecipeDraft(this.dataset.draftId)">CONTINUE ↗</button>'+
        '</div>';
    }).join('');

  $('recipeList').innerHTML=(draftHTML+savedHTML)||
    'ยังไม่มีสูตร เริ่มสร้างสูตรแรกของคุณได้เลย';

  $('recipeList').classList.toggle(
    'empty',!(draftHTML+savedHTML)
  );
}

function editRecipe(id){
  if($('editor')?.classList.contains('active')){
    saveRecipeDraft();
  }

  if(draftSaveTimer)clearTimeout(draftSaveTimer);

  const matchingDraft=readRecipeDrafts().find(d=>
    d.editing&&String(d.editing)===String(id)
  );

  if(matchingDraft&&restoreRecipeDraft(matchingDraft.draftId)){
    return;
  }

  closeSmartImport();

  const r=db.recipes.find(x=>String(x.id)===String(id));
  if(!r)return;

  activeDraftId='recipe:'+id;
  editing=id;
  recipeImageData=r.imageData||'';

  $('editorTitle').innerHTML='Edit recipe<span class="dot">.</span>';
  $('rName').value=r.name||'';
  $('rCategory').value=r.category||'Cookies';
  $('rYield').value=r.yield||12;
  $('sellingPrice').value=r.sellingPrice||0;
  $('rInstructions').value=r.instructions||'';
  $('rWebsite').value=r.website||'';
  $('rYoutube').value=r.youtube||'';
  $('smartImportText').value='';
  $('recipeImageInput').value='';

  $('recipeImagePreview').src=recipeImageData;
  $('recipeImagePreview').hidden=!recipeImageData;
  $('deleteRecipeButton').hidden=false;

  $('ingredientRows').innerHTML='';
  $('extraRows').innerHTML='';

  (r.ingredients||[]).forEach(v=>addIngredientRow(v));
  (r.extras||[]).forEach(v=>addExtraRow(v));

  if(!$('ingredientRows').rows.length)addIngredientRow();

  calculate();
  showPage('editor');
}


function handleRecipeImage(input){
  const file=input.files&&input.files[0];
  if(!file) return;
  if(!file.type || file.type.indexOf('image/')!==0){
    alert('กรุณาเลือกไฟล์รูปภาพ');
    input.value='';
    return;
  }
  const reader=new FileReader();
  reader.onload=function(){
    const img=new Image();
    img.onload=function(){
      const maxSide=1000;
      const scale=Math.min(1,maxSide/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.width*scale));
      canvas.height=Math.max(1,Math.round(img.height*scale));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#ffffff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      recipeImageData=canvas.toDataURL('image/jpeg',0.68);
      $('recipeImagePreview').src=recipeImageData;
      $('recipeImagePreview').hidden=false;
    };
    img.onerror=function(){alert('เปิดรูปภาพไม่สำเร็จ');};
    img.src=reader.result;
  };
  reader.onerror=function(){alert('อ่านไฟล์รูปภาพไม่สำเร็จ');};
  reader.readAsDataURL(file);
}

function clearRecipeImage(){
  recipeImageData='';
  $('recipeImageInput').value='';
  $('recipeImagePreview').removeAttribute('src');
  $('recipeImagePreview').hidden=true;
}


function deleteRecipe(){
  if(!editing)return;

  const recipe=db.recipes.find(x=>
    String(x.id)===String(editing)
  );
  if(!recipe)return;

  if(!confirm('ต้องการลบสูตร "'+recipe.name+
    '" ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้'))return;

  const deletedId=editing;

  db.recipes=db.recipes.filter(x=>
    String(x.id)!==String(deletedId)
  );

  if(draftSaveTimer)clearTimeout(draftSaveTimer);

  clearRecipeDraft('recipe:'+deletedId);

  editing=null;
  activeDraftId=null;

  persist();

  suppressRecipeDraftSave=true;
  showPage('recipes');
  suppressRecipeDraftSave=false;

  alert('ลบสูตรเรียบร้อยแล้ว');
}


let pendingSmartIngredients=[];

function openRecipeReference(type){
  const field=type==='youtube'?'rYoutube':'rWebsite';
  const raw=$(field).value.trim();

  if(!raw){
    alert(type==='youtube'?'กรุณาใส่ YouTube URL ก่อน':'กรุณาใส่ Website URL ก่อน');
    $(field).focus();
    return;
  }

  let url;
  try{
    url=new URL(raw);
    if(!['https:','http:'].includes(url.protocol)) throw new Error('Invalid URL');
  }catch{
    alert('URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง');
    $(field).focus();
    return;
  }

  const host=url.hostname.toLowerCase();
  if(type==='youtube'&&!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','music.youtube.com'].includes(host)){
    alert('กรุณาใส่ลิงก์จาก YouTube');
    $(field).focus();
    return;
  }

  // iOS may open YouTube universal links in the YouTube app.
  // If the app is unavailable, the web link remains available.
  window.open(url.href,'_blank','noopener,noreferrer');
}

function openSmartImport(){
  $('smartImportText').value='';
  $('smartImportEntry').hidden=false;
  $('smartImportReview').hidden=true;
  $('smartImportModal').hidden=false;
  setTimeout(()=>$('smartImportText').focus(),100);
}

function closeSmartImport(){
  $('smartImportModal').hidden=true;
}

function backToSmartImport(){
  $('smartImportEntry').hidden=false;
  $('smartImportReview').hidden=true;
}

function parseRecipeAmount(value){
  const s=String(value||'').trim().replace(/,/g,'.');
  const mixed=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if(mixed){
    const denominator=Number(mixed[3]);
    return denominator ? Number(mixed[1])+Number(mixed[2])/denominator : NaN;
  }
  const fraction=s.match(/^(\d+)\/(\d+)$/);
  if(fraction){
    const denominator=Number(fraction[2]);
    return denominator ? Number(fraction[1])/denominator : NaN;
  }
  return Number(s);
}

function importSmartIngredients(){
  const raw=$('smartImportText').value.trim();
  if(!raw){
    alert('กรุณาวางสูตรที่ต้องการนำเข้าก่อน');
    return;
  }

  const unitMap={
    'g':'g','gram':'g','grams':'g',
    'kg':'kg','kilogram':'kg','kilograms':'kg',
    'ml':'ml','milliliter':'ml','milliliters':'ml',
    'l':'L','liter':'L','liters':'L',
    'tsp':'tsp','teaspoon':'tsp','teaspoons':'tsp',
    'tbsp':'tbsp','tablespoon':'tbsp','tablespoons':'tbsp',
    'cup':'cup','cups':'cup',
    'oz':'oz','ounce':'oz','ounces':'oz',
    'lb':'lb','lbs':'lb','pound':'lb','pounds':'lb',
    'pcs':'pcs','pc':'pcs','piece':'pcs','pieces':'pcs',
    'dozen':'dozen','fl oz':'fl oz'
  };

  const unitNames=Object.keys(unitMap).sort((a,b)=>b.length-a.length);
  const countable=/\b(eggs?|bananas?|apples?|oranges?|lemons?|limes?|pears?|peaches?|plums?|dates?|figs?|avocados?|potatoes?|tomatoes?|onions?|garlic cloves?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pieces?|biscuits?|cookies?)\b/i;
  const fractions={
    '½':'0.5','⅓':'0.3333333333','⅔':'0.6666666667',
    '¼':'0.25','¾':'0.75','⅛':'0.125',
    '⅜':'0.375','⅝':'0.625','⅞':'0.875'
  };

  const parsed=[];

  raw.split(/\r?\n/).forEach(line=>{
    let s=line.trim().replace(/^[-*•]+\s*/,'');
    if(!s || /^(ingredients?|ส่วนผสม)\s*:?$/i.test(s)) return;

    s=s.replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g,ch=>fractions[ch]||ch);

    let amount=null,unit=null,name='';
    let m=s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(g|grams?|kg|kilograms?|ml|milliliters?|l|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|pcs?|pieces?|dozen|fl oz)?\s+(.+)$/i);

    if(m){
      amount=parseRecipeAmount(m[1]);
      const u=(m[2]||'').toLowerCase();
      const found=unitNames.find(x=>u===x||u===x+'s');
      unit=found?unitMap[found]:null;
      name=m[3].trim();
    }

    if(amount===null||!Number.isFinite(amount)||amount<=0||!name){
      m=s.match(/^(.+?)\s+(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(g|grams?|kg|kilograms?|ml|milliliters?|l|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|pcs?|pieces?|dozen|fl oz)?$/i);

      if(m){
        name=m[1].trim();
        amount=parseRecipeAmount(m[2]);
        const u=(m[3]||'').toLowerCase();
        const found=unitNames.find(x=>u===x||u===x+'s');
        unit=found?unitMap[found]:null;
      }
    }

    if(amount!==null&&Number.isFinite(amount)&&amount>0&&name){
      if(!unit){
        if(countable.test(name)) unit='pcs';
        else return;
      }
      parsed.push({
        name:name.trim(),
        used:Number(amount.toFixed(6)),
        usageUnit:unit
      });
    }
  });

  if(!parsed.length){
    alert('ยังไม่พบรายการวัตถุดิบที่อ่านได้\nรองรับตัวอย่าง: 225 g butter, 1/2 cup sugar, 2 eggs, butter 225 g');
    return;
  }

  pendingSmartIngredients=parsed.map(item=>{
    const match=findRebelSmartMatch(item.name);
    const recognition=recognizeRebelIngredient(item.name);
    return {
      ...item,
      matchId:match?match.id:'',
      choice:match?'matched':'new',
      suggestedType:recognition?recognition.type:'Others',
      suggestedBrand:recognition?recognition.brand:'',
      suggestedAliases:recognition?recognition.aliases:[]
    };
  });

  renderSmartImportReview();
  $('smartImportEntry').hidden=true;
  $('smartImportReview').hidden=false;
}

function renderSmartImportReview(){
  const list=$('smartImportReviewList');
  list.innerHTML=pendingSmartIngredients.map((item,index)=>{
    const matched=!!item.matchId;
    let options='';
    if(matched){
      options='<option value="matched" selected>ใช้ '+esc(item.name)+' จาก Library</option>';
    }else{
      options='<option value="new" selected>เพิ่ม "'+esc(item.name)+'" เป็นวัตถุดิบใหม่ (ยังไม่มีต้นทุน)</option>';
    }
    options+='<option value="skip">ไม่ใส่รายการนี้</option>';
    db.ingredients.forEach(lib=>{
      options+='<option value="lib:'+esc(lib.id)+'">ใช้ '+esc(lib.name)+' แทน</option>';
    });
    return '<div class="smart-review-item"><b>'+esc(item.name)+'</b><small>'+item.used+' '+esc(item.usageUnit)+(matched?' · พบใน Library':' · ยังไม่มีใน Library')+'</small><select data-smart-index="'+index+'">'+options+'</select></div>';
  }).join('');
}

function applySmartImportReview(){
  const selects=[...$('smartImportReviewList').querySelectorAll('select[data-smart-index]')];
  const chosen=[];

  selects.forEach(select=>{
    const index=Number(select.dataset.smartIndex);
    const item=pendingSmartIngredients[index];
    const choice=select.value;
    if(!item || choice==='skip') return;

    if(choice==='matched'){
      chosen.push({...item,ingredientId:item.matchId});
      return;
    }

    if(choice.startsWith('lib:')){
      const id=choice.slice(4);
      const lib=db.ingredients.find(x=>x.id===id);
      if(lib) chosen.push({...item,name:lib.name,ingredientId:lib.id});
      return;
    }

    if(choice==='new'){
      let lib=db.ingredients.find(x=>x.name.toLowerCase()===item.name.toLowerCase());
      let wasNew=false;
      if(!lib){
        lib={
          id:uid(),
          name:item.name,
          type:item.suggestedType||'Others',
          brand:item.suggestedBrand||'',
          aliases:item.suggestedAliases||[],
          packQty:0,
          packUnit:(item.usageUnit==='ml'||item.usageUnit==='L')?'ml':'g',
          packPrice:0,
          density:0,
          tspGrams:0,
          densitySource:'',
          densityReliability:'unknown',
          tspSource:'',
          tspReliability:'unknown'
        };
        db.ingredients.push(lib);
        wasNew=true;
      }
      chosen.push({...item,ingredientId:lib.id,wasNew});
    }
  });

  if(!chosen.length){
    alert('ไม่มีรายการที่เลือกให้นำเข้า');
    return;
  }

  const hasRows=[...$('ingredientRows').rows].some(row=>
    row.querySelector('.name-input').value.trim() ||
    row.querySelector('.used-qty').value.trim()
  );

  if(hasRows && !confirm('แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?')){
    return;
  }

  $('ingredientRows').innerHTML='';
  chosen.forEach(item=>addIngredientRow(item));
  addIngredientRow();

  persist();
  renderLibrary();
  calculate();
  closeSmartImport();

  const newCount=chosen.filter(x=>x.wasNew).length;
  alert('นำเข้า '+chosen.length+' รายการเรียบร้อยแล้ว'+
    (newCount?'\nมีวัตถุดิบใหม่ '+newCount+' รายการ ซึ่งยังต้องกรอกขนาดบรรจุและราคาซื้อใน Ingredient Library':'')+
    '\nกรุณาตรวจสอบรายการใน Recipe Editor');
}

function clearIngredientForm(){
  ['libName','libPackQty','libPackPrice','libDensity','libDensitySource','libTspGrams','libTspSource','libBrand','libAliases'].forEach(id=>{
    const el=$(id); if(el) el.value='';
  });
  $('libPackUnit').value='g';
  $('libDensityReliability').value='unknown';
  $('libTspReliability').value='unknown';
  if(typeof renderIngredientTypes==='function') renderIngredientTypes('Others');
  editingIngredientId=null;
  $('saveIngredientButton').textContent='＋ SAVE INGREDIENT';
  $('cancelIngredientEdit').hidden=true;
  const panel=$('ingredientRecognition');
  if(panel){panel.hidden=true;panel.innerHTML='';}
}
function cancelIngredientEdit(){clearIngredientForm()}
function editLibraryIngredient(id){
  let x=db.ingredients.find(v=>v.id===id);
  if(!x)return;
  editingIngredientId=id;
  $('libName').value=x.name||'';
  $('libPackQty').value=x.packQty||'';
  $('libPackUnit').value=x.packUnit||'g';
  $('libPackPrice').value=x.packPrice??'';
  $('libDensity').value=x.density||'';
  $('libDensitySource').value=x.densitySource||'';
  $('libDensityReliability').value=x.densityReliability||'unknown';
  $('libTspGrams').value=x.tspGrams||'';
  $('libTspSource').value=x.tspSource||'';
  $('libTspReliability').value=x.tspReliability||'unknown';
  $('libBrand').value=x.brand||'';
  $('libAliases').value=(x.aliases||[]).join(', ');
  if(typeof renderIngredientTypes==='function') renderIngredientTypes(x.type||'Others');
  $('saveIngredientButton').textContent='SAVE CHANGES';
  $('cancelIngredientEdit').hidden=false;
  renderIngredientRecognition();
  window.scrollTo(0,0);
}
function addLibraryIngredient(){
  let name=$('libName').value.trim();
  let packQty=+$('libPackQty').value||0;
  let packPrice=+$('libPackPrice').value||0;
  let density=+$('libDensity').value||0;
  let tspGrams=+$('libTspGrams').value||0;
  if(!name){alert('กรุณาใส่ชื่อวัตถุดิบ');return}
  if(packQty<0||packPrice<0||density<0||tspGrams<0){
    alert('ตัวเลขต้องไม่ติดลบ');return;
  }
  let duplicate=db.ingredients.find(x=>
    x.name.toLowerCase()===name.toLowerCase()&&x.id!==editingIngredientId
  );
  if(duplicate){
    alert('มีวัตถุดิบชื่อนี้ในคลังแล้ว กรุณาแก้ไขรายการเดิมแทน');
    return;
  }
  let old=editingIngredientId
    ?db.ingredients.findIndex(x=>x.id===editingIngredientId):-1;
  let item={
    id:editingIngredientId||uid(),
    name:name,
    type:$('libType').value||'Others',
    brand:$('libBrand').value.trim(),
    aliases:$('libAliases').value.split(',').map(x=>x.trim()).filter(Boolean),
    packQty:packQty,
    packUnit:$('libPackUnit').value,
    packPrice:packPrice,
    density:density,
    tspGrams:tspGrams,
    densitySource:$('libDensitySource').value.trim(),
    densityReliability:density?$('libDensityReliability').value:'unknown',
    tspSource:$('libTspSource').value.trim(),
    tspReliability:tspGrams?$('libTspReliability').value:'unknown'
  };
  if(old>=0)db.ingredients[old]=item;
  else db.ingredients.push(item);
  clearIngredientForm();
  persist();
  renderLibrary();
  alert('บันทึกข้อมูลวัตถุดิบแล้ว');
}
function renderIngredientOptions(){$('ingredientOptions').innerHTML=db.ingredients.map(x=>`<option value="${esc(x.name)}"></option>`).join('')}
function reliabilityText(v){return ({label:'ฉลาก/ผู้ผลิต',reference:'แหล่งอ้างอิง',measured:'ทดลองวัดเอง',estimated:'ค่าประมาณ',unknown:'ยังไม่ระบุ'})[v]||'ยังไม่ระบุ'}
function renderLibrary(){
  const sorted=db.ingredients.slice().sort((a,b)=>
    (a.name||'').localeCompare((b.name||''),undefined,{sensitivity:'base'})
  );
  $('ingredientLibrary').innerHTML=sorted.length
    ?sorted.map(x=>{
      const originalIndex=db.ingredients.findIndex(v=>v.id===x.id);
      const aliasText=(x.aliases||[]).length
        ?'<small class="library-alias">'+esc(x.aliases.slice(0,2).join(' · '))+'</small>':'';
      return '<div class="library-item"><div><b>'+esc(x.name)+'</b>'+aliasText+
        '<small>'+ (x.packQty||'ยังไม่ระบุ')+' '+esc(x.packUnit||'')+
        ' · '+moneyText(x.packPrice||0)+'</small></div>'+
        '<div class="library-actions">'+
        '<button class="edit-ingredient" onclick="editLibraryIngredient(\''+x.id+'\')">EDIT</button>'+
        '<button class="remove" aria-label="ลบวัตถุดิบ" onclick="if(confirm(\'ลบวัตถุดิบนี้ออกจากคลัง? สูตรที่บันทึกไว้จะไม่ถูกลบ\')){db.ingredients.splice('+originalIndex+',1);persist();renderLibrary()}">×</button>'+
        '</div></div>';
    }).join('')
    :'<div class="empty">ยังไม่มีวัตถุดิบในคลัง</div>';
  renderIngredientOptions();
}
function exportData(){let a=document.createElement('a'),blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='rebel-baker-10.3-backup.json';a.click();URL.revokeObjectURL(a.href)}
function importData(e){let f=e.target.files[0];if(!f)return;let rd=new FileReader();rd.onload=()=>{try{let d=JSON.parse(rd.result);if(!d||!Array.isArray(d.recipes)||!Array.isArray(d.ingredients))throw Error();let nextIngredients=d.ingredients.map(x=>typeof x==='string'?{id:uid(),name:x,packQty:0,packUnit:'g',packPrice:0,density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown'}:{density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown',...x});let nextRecipes=d.recipes.map(r=>({...r,ingredients:(r.ingredients||[]).map(x=>({...x,buyUnit:x.buyUnit||x.unit||'g',usageUnit:x.usageUnit||x.unit||'g',densitySource:x.densitySource||'',densityReliability:x.densityReliability||'unknown',tspSource:x.tspSource||'',tspReliability:x.tspReliability||'unknown'})),extras:r.extras||[]}));if(!confirm('นำเข้าข้อมูลจะแทนที่ข้อมูลในเบราว์เซอร์นี้ ต้องการทำต่อหรือไม่? แนะนำให้ Export สำรองก่อน'))return;db={recipes:nextRecipes,ingredients:nextIngredients};persist();alert('นำเข้าข้อมูลสำเร็จ')}catch{alert('ไฟล์สำรองไม่ถูกต้อง หรือโครงสร้างข้อมูลไม่รองรับ')}e.target.value=''};rd.readAsText(f)}
function money(n){return (+n||0).toFixed(2)}
function moneyText(n){return `${money(n)} ${currency}`}
function saveCurrency(){const next=$('currencySelect').value;if(next!==currency&&(db.recipes.length||db.ingredients.length)&&!confirm('เปลี่ยนสกุลเงินหลักเป็น '+next+' หรือไม่? ตัวเลขราคาเดิมจะไม่ถูกแปลงอัตราแลกเปลี่ยน กรุณาตรวจสอบข้อมูลเดิม')){$('currencySelect').value=currency;return}currency=next;localStorage.setItem(CURRENCY_KEY,currency);calculate();refresh();renderRecipes();renderLibrary()}
function initCurrency(){$('currencySelect').value=currency}
let activeEntry=null;
function entryFields(){return [...document.querySelectorAll('#editor .entry-input, #editor #rYield, #editor #sellingPrice')].filter(el=>!el.disabled&&el.offsetParent!==null)}
function focusNextEntry(){const a=entryFields(),i=a.indexOf(activeEntry);if(i>=0&&i<a.length-1){a[i+1].focus();a[i+1].select?.()}else if(i===a.length-1){finishEntry()}}
function focusPreviousEntry(){const a=entryFields(),i=a.indexOf(activeEntry);if(i>0){a[i-1].focus();a[i-1].select?.()}}
function finishEntry(){activeEntry=null;$('entryToolbar').classList.remove('visible');document.activeElement?.blur()}
function setupEntryNavigation(){const toolbar=$('entryToolbar');if(window.visualViewport){const sync=()=>{const keyboard=Math.max(0,window.innerHeight-window.visualViewport.height-window.visualViewport.offsetTop);toolbar.style.bottom=(keyboard+12)+'px'};window.visualViewport.addEventListener('resize',sync);window.visualViewport.addEventListener('scroll',sync)}document.addEventListener('focusin',e=>{if(e.target.matches('#editor .entry-input, #editor #rYield, #editor #sellingPrice')){activeEntry=e.target;toolbar.classList.add('visible')}});document.addEventListener('focusout',e=>{if(e.target===activeEntry)setTimeout(()=>{if(!toolbar.matches(':hover')&&!document.activeElement?.matches('#editor .entry-input, #editor #rYield, #editor #sellingPrice'))toolbar.classList.remove('visible')},120)});document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('#editor .entry-input, #editor #rYield, #editor #sellingPrice')){e.preventDefault();focusNextEntry()}})}function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const brandDefaults={app:'REBEL BAKER',name:'REBEL BAKER',slogan:'BAKE BOLD.<br><em>BUILD YOUR</em><br>BUSINESS.',sub:'YOUR CREATIVE KITCHEN'};
let brand=JSON.parse(localStorage.getItem(BRAND_KEY)||'null')||{...brandDefaults};
function applyBrand(){const app=brand.app||brandDefaults.app,name=brand.name||brandDefaults.name;document.title=app+' | '+name;$('brandTopApp').textContent=app.toUpperCase();$('brandTopName').textContent=name.toUpperCase()+' · VERSION 10.3.7';$('dashSlogan').innerHTML=brand.slogan||brandDefaults.slogan;$('dashSubSlogan').textContent=(brand.sub||brandDefaults.sub).toUpperCase();$('brandAppInput').value=app;$('brandNameInput').value=name;$('brandSloganInput').value=(brand.slogan||brandDefaults.slogan).replace(/<br>/g,' ').replace(/<[^>]*>/g,'');$('brandSubInput').value=brand.sub||brandDefaults.sub}
function saveBrandSettings(){brand={app:$('brandAppInput').value.trim()||brandDefaults.app,name:$('brandNameInput').value.trim()||brandDefaults.name,slogan:esc($('brandSloganInput').value.trim()||brandDefaults.slogan).replace(/\n/g,'<br>'),sub:$('brandSubInput').value.trim()||brandDefaults.sub};localStorage.setItem(BRAND_KEY,JSON.stringify(brand));applyBrand();alert('บันทึก Brand Settings แล้ว')}
function restoreBrandDefaults(){brand={...brandDefaults};localStorage.setItem(BRAND_KEY,JSON.stringify(brand));applyBrand();alert('คืนค่าเริ่มต้นแล้ว')}
document.addEventListener('input',e=>{
  if(e.target.id==='rYield')calculate();
  if(e.target.closest&&e.target.closest('#editor'))queueRecipeDraftSave();
});
document.addEventListener('change',e=>{
  if(e.target.closest&&e.target.closest('#editor'))queueRecipeDraftSave();
});// ========== REBEL BAKER 10.3.3 INGREDIENT SYSTEM ==========

const STANDARD_INGREDIENT_TYPES = [
  "Flour & Starch",
  "Dairy",
  "Sweeteners",
  "Chocolate & Cocoa",
  "Leavening Agents",
  "Eggs",
  "Nuts & Seeds",
  "Flavorings",
  "Others"
];

const INGREDIENT_CATEGORY_KEY = "rebel_baker_custom_ingredient_categories";

let ingredientPhotoDraft = "";
let ingredientCustomCategories = [];

try {
  ingredientCustomCategories = JSON.parse(
    localStorage.getItem(INGREDIENT_CATEGORY_KEY) || "[]"
  );
  if (!Array.isArray(ingredientCustomCategories)) {
    ingredientCustomCategories = [];
  }
} catch (e) {
  ingredientCustomCategories = [];
}

function allIngredientTypes() {
  return [...STANDARD_INGREDIENT_TYPES, ...ingredientCustomCategories];
}

function saveIngredientCategories() {
  localStorage.setItem(
    INGREDIENT_CATEGORY_KEY,
    JSON.stringify(ingredientCustomCategories)
  );
}

function renderIngredientTypes(selected = "Others") {
  const el = $("libType");
  if (!el) return;

  el.innerHTML = allIngredientTypes().map(type =>
    '<option value="' + esc(type) + '">' + esc(type) + '</option>'
  ).join("");

  if (allIngredientTypes().includes(selected)) {
    el.value = selected;
  } else {
    el.value = "Others";
  }

  renderCustomIngredientCategories();
}

function renderCustomIngredientCategories() {
  const el = $("customIngredientCategories");
  if (!el) return;

  el.innerHTML = ingredientCustomCategories.length
    ? ingredientCustomCategories.map((type, index) => {
        const used = db.ingredients.some(x => x.type === type);
        return '<div class="custom-category-row">' +
          '<span>' + esc(type) + (used ? ' · IN USE' : '') + '</span>' +
          '<button type="button" onclick="renameCustomIngredientCategory(' + index + ')">EDIT</button>' +
          '<button type="button" onclick="deleteCustomIngredientCategory(' + index + ')">DELETE</button>' +
          '</div>';
      }).join("")
    : '<small>ยังไม่มี Custom Categories</small>';
}

function addCustomIngredientCategory() {
  const name = prompt("ชื่อหมวดหมู่ใหม่");
  if (!name || !name.trim()) return;

  const clean = name.trim();

  if (allIngredientTypes().some(x => x.toLowerCase() === clean.toLowerCase())) {
    alert("มีหมวดหมู่นี้แล้ว");
    return;
  }

  ingredientCustomCategories.push(clean);
  saveIngredientCategories();
  renderIngredientTypes(clean);
}

function renameCustomIngredientCategory(index) {
  const oldName = ingredientCustomCategories[index];
  if (!oldName) return;

  const next = prompt("แก้ไขชื่อหมวดหมู่", oldName);
  if (!next || !next.trim()) return;

  const clean = next.trim();

  if (allIngredientTypes().some(x =>
    x.toLowerCase() === clean.toLowerCase() && x !== oldName
  )) {
    alert("มีชื่อหมวดหมู่นี้แล้ว");
    return;
  }

  ingredientCustomCategories[index] = clean;

  db.ingredients.forEach(item => {
    if (item.type === oldName) item.type = clean;
  });

  saveIngredientCategories();
  persist();
  renderIngredientTypes(clean);
  renderLibrary();
}

function deleteCustomIngredientCategory(index) {
  const name = ingredientCustomCategories[index];
  if (!name) return;

  const used = db.ingredients.filter(x => x.type === name);

  if (used.length) {
    if (!confirm(
      "มีวัตถุดิบ " + used.length +
      " รายการใช้หมวดนี้อยู่ ต้องการย้ายไป Others และลบหมวดนี้หรือไม่?"
    )) return;

    used.forEach(x => x.type = "Others");
  } else {
    if (!confirm("ลบหมวดหมู่นี้หรือไม่?")) return;
  }

  ingredientCustomCategories.splice(index, 1);
  saveIngredientCategories();
  persist();
  renderIngredientTypes();
  renderLibrary();
}

function clearIngredientPhoto() {
  ingredientPhotoDraft = "";
  renderIngredientPhotoPreview("");
  const input = $("ingredientPhotoInput");
  if (input) input.value = "";
}

function renderIngredientPhotoPreview(data) {
  const el = $("ingredientPhotoPreview");
  if (!el) return;

  if (data) {
    el.innerHTML = '<img src="' + data + '" alt="Ingredient preview">';
  } else {
    el.innerHTML = '<span>＋</span><small>No photo</small>';
  }
}

function prepareIngredientPhoto(file) {
  if (!file) return;

  if (!file.type || !file.type.startsWith("image/")) {
    alert("กรุณาเลือกไฟล์รูปภาพ");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const image = new Image();

    image.onload = () => {
      const maxSize = 700;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));

      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      ingredientPhotoDraft = canvas.toDataURL("image/jpeg", 0.72);
      renderIngredientPhotoPreview(ingredientPhotoDraft);
    };

    image.onerror = () => alert("ไม่สามารถอ่านรูปภาพนี้ได้");
    image.src = reader.result;
  };

  reader.onerror = () => alert("อ่านไฟล์รูปภาพไม่สำเร็จ");
  reader.readAsDataURL(file);
}

function clearIngredientForm() {
  ["libName", "libBrand", "libPackQty", "libPackPrice"].forEach(id => {
    const el = $(id);
    if (el) el.value = "";
  });

  $("libPackUnit").value = "g";
  $("libType").value = "Others";

  ingredientPhotoDraft = "";
  renderIngredientPhotoPreview("");

  $("ingredientPhotoInput").value = "";
  editingIngredientId = null;

  $("saveIngredientButton").textContent = "＋ SAVE INGREDIENT";
  $("cancelIngredientEdit").hidden = true;
}

function cancelIngredientEdit() {
  clearIngredientForm();
}

function editLibraryIngredient(id) {
  const item = db.ingredients.find(x => x.id === id);
  if (!item) return;

  editingIngredientId = id;

  $("libName").value = item.name || "";
  $("libType").value = item.type || "Others";
  $("libBrand").value = item.brand || "";
  $("libPackQty").value = item.packQty || "";
  $("libPackUnit").value = item.packUnit || "g";
  $("libPackPrice").value = item.packPrice ?? "";

  ingredientPhotoDraft = item.imageData || "";
  renderIngredientPhotoPreview(ingredientPhotoDraft);

  $("saveIngredientButton").textContent = "SAVE CHANGES";
  $("cancelIngredientEdit").hidden = false;

  window.scrollTo(0, 0);
}

function addLibraryIngredient() {
  const name = $("libName").value.trim();
  const packQty = Number($("libPackQty").value) || 0;
  const packPrice = Number($("libPackPrice").value) || 0;

  if (!name) {
    alert("กรุณาใส่ชื่อวัตถุดิบ");
    return;
  }

  if (packQty < 0 || packPrice < 0) {
    alert("ตัวเลขต้องไม่ติดลบ");
    return;
  }

  const duplicate = db.ingredients.find(x =>
    x.name.toLowerCase() === name.toLowerCase() &&
    x.id !== editingIngredientId
  );

  if (duplicate) {
    alert("มีวัตถุดิบชื่อนี้ในคลังแล้ว");
    return;
  }

  const oldIndex = editingIngredientId
    ? db.ingredients.findIndex(x => x.id === editingIngredientId)
    : -1;

  const previous = oldIndex >= 0 ? db.ingredients[oldIndex] : {};

  const recognition = recognizeRebelIngredient(name);
  const aliases = Array.from(new Set([
    ...(previous.aliases || []),
    ...((recognition && recognition.aliases) || [])
  ].map(x => String(x || "").trim()).filter(Boolean)));

  const item = {
    ...previous,
    id: editingIngredientId || uid(),
    name,
    type: $("libType").value || "Others",
    brand: $("libBrand").value.trim(),
    aliases,
    imageData: ingredientPhotoDraft || "",
    packQty,
    packUnit: $("libPackUnit").value,
    packPrice,

    // Keep legacy conversion/reference fields intact.
    density: previous.density || 0,
    tspGrams: previous.tspGrams || 0,
    densitySource: previous.densitySource || "",
    densityReliability: previous.densityReliability || "unknown",
    tspSource: previous.tspSource || "",
    tspReliability: previous.tspReliability || "unknown"
  };

  if (oldIndex >= 0) {
    db.ingredients[oldIndex] = item;
  } else {
    db.ingredients.push(item);
  }

  clearIngredientForm();
  persist();
  renderLibrary();

  alert("บันทึกข้อมูลวัตถุดิบแล้ว");
}


const REBEL_INGREDIENT_DICTIONARY = [
  {name:"Butter",type:"Dairy",terms:["butter","เนย","เนยสด","unsalted butter","salted butter"]},
  {name:"Milk",type:"Dairy",terms:["milk","fresh milk","whole milk","นม","นมสด","นมวัว"]},
  {name:"Milk Powder",type:"Dairy",terms:["milk powder","dried milk","นมผง"]},
  {name:"Cream",type:"Dairy",terms:["cream","whipping cream","heavy cream","วิปปิ้งครีม","ครีม"]},
  {name:"Cheese",type:"Dairy",terms:["cheese","cream cheese","ชีส","ครีมชีส"]},
  {name:"Egg",type:"Eggs",terms:["egg","eggs","ไข่","ไข่ไก่"]},
  {name:"Cake Flour",type:"Flour & Starch",terms:["cake flour","แป้งเค้ก"]},
  {name:"Bread Flour",type:"Flour & Starch",terms:["bread flour","แป้งขนมปัง"]},
  {name:"All-Purpose Flour",type:"Flour & Starch",terms:["all purpose flour","all-purpose flour","plain flour","ap flour","แป้งอเนกประสงค์","แป้งสาลีอเนกประสงค์"]},
  {name:"Cornstarch",type:"Flour & Starch",terms:["cornstarch","corn starch","แป้งข้าวโพด"]},
  {name:"Sugar",type:"Sweeteners",terms:["sugar","white sugar","granulated sugar","น้ำตาล","น้ำตาลทราย"]},
  {name:"Brown Sugar",type:"Sweeteners",terms:["brown sugar","น้ำตาลทรายแดง"]},
  {name:"Powdered Sugar",type:"Sweeteners",terms:["powdered sugar","icing sugar","confectioners sugar","น้ำตาลไอซิ่ง"]},
  {name:"Honey",type:"Sweeteners",terms:["honey","น้ำผึ้ง"]},
  {name:"Chocolate",type:"Chocolate & Cocoa",terms:["chocolate","dark chocolate","milk chocolate","ช็อกโกแลต","ดาร์กช็อกโกแลต"]},
  {name:"Cocoa Powder",type:"Chocolate & Cocoa",terms:["cocoa powder","โกโก้ผง","ผงโกโก้"]},
  {name:"Baking Soda",type:"Leavening Agents",terms:["baking soda","bicarbonate of soda","โซเดียมไบคาร์บอเนต","เบกกิ้งโซดา"]},
  {name:"Baking Powder",type:"Leavening Agents",terms:["baking powder","ผงฟู"]},
  {name:"Instant Yeast",type:"Leavening Agents",terms:["instant yeast","rapid rise yeast","ยีสต์อินสแตนท์","ยีสต์สำเร็จรูป"]},
  {name:"Active Dry Yeast",type:"Leavening Agents",terms:["active dry yeast","ยีสต์แห้ง"]},
  {name:"Vanilla",type:"Flavorings",terms:["vanilla","vanilla extract","vanilla essence","วานิลลา","กลิ่นวานิลลา"]},
  {name:"Salt",type:"Others",terms:["salt","เกลือ"]},
  {name:"Walnut",type:"Nuts & Seeds",terms:["walnut","walnuts","วอลนัท","วอลนัต"]},
  {name:"Almond",type:"Nuts & Seeds",terms:["almond","almonds","อัลมอนด์"]},
  {name:"Cashew",type:"Nuts & Seeds",terms:["cashew","cashews","เม็ดมะม่วงหิมพานต์"]},
  {name:"Macadamia",type:"Nuts & Seeds",terms:["macadamia","macadamias","แมคคาเดเมีย"]},
  {name:"Sesame",type:"Nuts & Seeds",terms:["sesame","sesame seed","งา"]}
];

const REBEL_INGREDIENT_BRANDS = [
  "Anchor","Elle & Vire","President","Mealmate","Arla",
  "Magnolia","Dutch Mill","Foremost","Carnation","Nestle",
  "McCormick","Van Houten","Hershey's","Callebaut",
  "Lindt","Valrhona","Ghirardelli","Tropolite","Rich's",
  "Imperial","Best Foods","Mitr Phol","Lin","Saf-Instant",
  "Fermipan","Lesaffre"
];

function rebelNormalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[.,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function rebelFindDictionary(name) {
  const target = rebelNormalize(name);
  if (!target) return null;

  for (const item of REBEL_INGREDIENT_DICTIONARY) {
    for (const term of item.terms) {
      if (rebelNormalize(term) === target) return item;
    }
  }

  return null;
}

function recognizeRebelIngredient(originalName) {
  const original = String(originalName || "").trim();
  const normalized = rebelNormalize(original);
  if (!normalized) return null;

  let brand = "";
  let remaining = normalized;

  for (const candidate of REBEL_INGREDIENT_BRANDS) {
    const b = rebelNormalize(candidate);
    if (remaining.startsWith(b + " ")) {
      brand = candidate;
      remaining = remaining.slice(b.length).trim();
      break;
    }
    if (remaining.endsWith(" " + b)) {
      brand = candidate;
      remaining = remaining.slice(0, -b.length).trim();
      break;
    }
  }

  let entry = rebelFindDictionary(remaining);
  if (!entry) entry = rebelFindDictionary(normalized);
  if (!entry) return null;

  const aliases = Array.from(new Set(
    entry.terms.filter(term => rebelNormalize(term) !== normalized)
  ));

  return {
    canonical: entry.name,
    type: entry.type,
    brand: brand,
    aliases: aliases
  };
}

function autoAssignIngredientType() {
  const nameField = $("libName");
  const typeField = $("libType");
  if (!nameField || !typeField) return;

  const result = recognizeRebelIngredient(nameField.value);
  if (!result || !result.type) return;

  // เปลี่ยน Type เฉพาะเมื่อระบบจำแนกได้
  // ชื่อที่ไม่รู้จักจะไม่เขียนทับ Custom Type
  if ([...typeField.options].some(option => option.value === result.type)) {
    typeField.value = result.type;
  }
}

function findRebelSmartMatch(name) {
  const target = rebelNormalize(name);
  const recognition = recognizeRebelIngredient(name);
  const candidates = new Set([target]);

  if (recognition) {
    candidates.add(rebelNormalize(recognition.canonical));
    recognition.aliases.forEach(x => candidates.add(rebelNormalize(x)));
  }

  const matches = db.ingredients.filter(item => {
    const names = [item.name].concat(item.aliases || [])
      .map(rebelNormalize);
    return names.some(x => candidates.has(x));
  });

  return matches.length === 1 ? matches[0] : null;
}

function renderIngredientRecognition() {
  const panel = $("ingredientRecognition");
  const nameField = $("libName");
  if (!panel || !nameField) return;

  const result = recognizeRebelIngredient(nameField.value);
  if (!result) {
    panel.hidden = true;
    panel.innerHTML = "";
    return;
  }

  panel.hidden = false;
  panel.innerHTML =
    '<div class="rebel-recognition-title">SMART RECOGNITION</div>' +
    '<div>Ingredient Type: <b>' + esc(result.type) + '</b></div>' +
    '<div>Brand: <b>' + esc(result.brand || "ไม่พบแบรนด์") + '</b></div>' +
    '<div class="rebel-recognition-alias">Aliases: ' +
    esc(result.aliases.slice(0, 5).join(", ")) + '</div>' +
    '<button type="button" onclick="applyIngredientRecognition()">APPLY SUGGESTION</button>';
}

function applyIngredientRecognition() {
  const nameField = $("libName");
  const result = recognizeRebelIngredient(nameField ? nameField.value : "");
  if (!result) return;

  const typeField = $("libType");
  if (typeField && [...typeField.options].some(x => x.value === result.type)) {
    typeField.value = result.type;
  }

  const brandField = $("libBrand");
  if (brandField && result.brand) brandField.value = result.brand;

  const aliasField = $("libAliases");
  if (aliasField) {
    const existing = aliasField.value.split(",")
      .map(x => x.trim()).filter(Boolean);
    const merged = Array.from(new Set(existing.concat(result.aliases)));
    aliasField.value = merged.join(", ");
  }

  renderIngredientRecognition();
}

function findIngredientMatch(name) {
  const target = String(name || "").trim().toLowerCase();
  if (!target) return null;

  return db.ingredients.find(item => {
    if ((item.name || "").trim().toLowerCase() === target) return true;

    return (item.aliases || []).some(alias =>
      String(alias).trim().toLowerCase() === target
    );
  }) || null;
}

function renderIngredientOptions() {
  const list = $("ingredientOptions");
  if (!list) return;

  const sorted = db.ingredients.slice().sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  list.innerHTML = sorted.map(item =>
    '<option value="' + esc(item.name) + '"></option>'
  ).join("");
}

function renderLibrary() {
  const list = $("ingredientLibrary");
  if (!list) return;

  const sorted = db.ingredients.slice().sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  list.innerHTML = sorted.length
    ? sorted.map(item => {
        const image = item.imageData
          ? '<img class="ingredient-thumb" src="' + item.imageData +
            '" alt="' + esc(item.name) + '" onclick="openIngredientImageById(\'' +
            item.id + '\')">'
          : '<div class="ingredient-thumb ingredient-no-photo">✳</div>';

        return '<div class="library-item ingredient-library-item">' +
          image +
          '<div class="ingredient-library-info">' +
          '<b>' + esc(item.name) + '</b>' +
          '<small>' + esc(item.type || "Others") + ' · ' +
          (item.packQty || "ยังไม่ระบุ") + ' ' +
          esc(item.packUnit || "") + ' · ' +
          moneyText(item.packPrice || 0) + '</small>' +
          '</div>' +
          '<div class="library-actions">' +
          '<button class="edit-ingredient" onclick="editLibraryIngredient(\'' +
          item.id + '\')">EDIT</button>' +
          '<button class="remove" onclick="deleteLibraryIngredient(\'' +
          item.id + '\')">×</button>' +
          '</div></div>';
      }).join("")
    : '<div class="empty">ยังไม่มีวัตถุดิบในคลัง</div>';

  renderIngredientOptions();
  renderIngredientTypes($("libType")?.value || "Others");
}

function deleteLibraryIngredient(id) {
  const item = db.ingredients.find(x => x.id === id);
  if (!item) return;

  if (!confirm(
    "ลบ " + item.name +
    " ออกจากคลังหรือไม่? สูตรที่บันทึกไว้จะไม่ถูกลบ"
  )) return;

  db.ingredients = db.ingredients.filter(x => x.id !== id);
  persist();
  renderLibrary();
}

function openIngredientImageById(id) {
  const item = db.ingredients.find(x => x.id === id);
  if (item && item.imageData) openIngredientImage(item.imageData);
}

function openIngredientImage(data) {
  $("ingredientImageLarge").src = data;
  $("ingredientImageModal").hidden = false;
}

function closeIngredientImage() {
  $("ingredientImageModal").hidden = true;
  $("ingredientImageLarge").src = "";
}

// Hook up photo picker.
(function setupIngredientPhotoInput() {
  const input = $("ingredientPhotoInput");
  if (input) {
    input.addEventListener("change", () => {
      prepareIngredientPhoto(input.files && input.files[0]);
    });
  }
})();

// Initial setup.
renderIngredientTypes("Others");
renderIngredientOptions();
renderLibrary();
clearIngredientForm();

// ========== END INGREDIENT SYSTEM ==========

refresh();addIngredientRow();applyBrand();clearIngredientForm();initCurrency();

// REBEL BAKER 10.3.3 FIX 2: Floating recipe action bar
(function(){
  const editor = document.getElementById('editor');
  const actions = document.querySelector('#editor .recipe-actions');
  if(editor && actions && actions.parentElement !== editor){
    editor.appendChild(actions);
  }
})();







// =====================================================
// REBEL BAKER 10.3.7 INGREDIENT IMPROVEMENTS
// =====================================================

// Add a dedicated category for salt and seasonings.
if (
  typeof STANDARD_INGREDIENT_TYPES !== "undefined" &&
  !STANDARD_INGREDIENT_TYPES.includes("Salt & Seasonings")
) {
  STANDARD_INGREDIENT_TYPES.push("Salt & Seasonings");
}

// Correct the built-in dictionary.
const saltDictionaryEntry = REBEL_INGREDIENT_DICTIONARY.find(
  x => x.name === "Salt"
);

if (saltDictionaryEntry) {
  saltDictionaryEntry.type = "Salt & Seasonings";
}

const extraIngredientTerms = [
  {
    name: "Egg",
    type: "Eggs",
    terms: [
      "large egg", "large eggs", "medium egg", "medium eggs",
      "small egg", "small eggs", "whole egg", "whole eggs",
      "ไข่ไก่เบอร์ 0", "ไข่ไก่เบอร์ 1", "ไข่ไก่เบอร์ 2",
      "ไข่ไก่เบอร์ 3", "ไข่ไก่เบอร์ 4"
    ]
  },
  {
    name: "Salt",
    type: "Salt & Seasonings",
    terms: [
      "sea salt", "fine salt", "table salt", "kosher salt",
      "เกลือป่น", "เกลือทะเล", "เกลือสมุทร"
    ]
  }
];

extraIngredientTerms.forEach(entry => {
  let existing = REBEL_INGREDIENT_DICTIONARY.find(
    x => x.name === entry.name
  );

  if (existing) {
    existing.terms = Array.from(
      new Set(existing.terms.concat(entry.terms))
    );
    existing.type = entry.type;
  }
});

// -----------------------------------------------------
// NORMALIZE AND RECOGNIZE THAI / ENGLISH
// -----------------------------------------------------

function recognizeRebelIngredient(originalName) {
  const original = String(originalName || "").trim();
  const normalized = rebelNormalize(original);
  if (!normalized) return null;

  let cleaned = normalized
    .replace(/^(extra large|large|medium|small|whole)\s+/i, "")
    .replace(/\s+(room temperature|beaten|chopped|sifted)$/i, "")
    .replace(/เบอร์\s*[0-4]/g, "")
    .trim();

  let entry = REBEL_INGREDIENT_DICTIONARY.find(item =>
    item.terms.some(term =>
      rebelNormalize(term) === cleaned ||
      rebelNormalize(term) === normalized
    )
  );

  if (!entry) {
    entry = REBEL_INGREDIENT_DICTIONARY.find(item =>
      item.terms.some(term => {
        const t = rebelNormalize(term);
        return t && (
          cleaned === t ||
          cleaned.startsWith(t + " ") ||
          cleaned.endsWith(" " + t)
        );
      })
    );
  }

  if (!entry) return null;

  return {
    canonical: entry.name,
    type: entry.type,
    brand: "",
    aliases: entry.terms.filter(
      term => rebelNormalize(term) !== normalized
    )
  };
}

// -----------------------------------------------------
// AUTO MATCH LIBRARY
// -----------------------------------------------------

function findRebelSmartMatch(name) {
  const target = rebelNormalize(name);
  if (!target) return null;

  const recognition = recognizeRebelIngredient(name);
  const candidates = new Set([target]);

  if (recognition) {
    candidates.add(rebelNormalize(recognition.canonical));
    recognition.aliases.forEach(x =>
      candidates.add(rebelNormalize(x))
    );
  }

  const matches = db.ingredients.filter(item => {
    const names = [item.name].concat(item.aliases || [])
      .map(rebelNormalize);
    return names.some(x => candidates.has(x));
  });

  return matches.length === 1 ? matches[0] : null;
}

// -----------------------------------------------------
// SUGGESTIONS WHILE TYPING
// -----------------------------------------------------

function renderIngredientNameSuggestions() {
  const input = $("libName");
  const list = $("ingredientNameSuggestions");
  if (!input || !list) return;

  const query = rebelNormalize(input.value);
  const suggestions = new Set();

  db.ingredients.forEach(item => {
    suggestions.add(item.name);
    (item.aliases || []).forEach(alias =>
      suggestions.add(alias)
    );
  });

  REBEL_INGREDIENT_DICTIONARY.forEach(item => {
    suggestions.add(item.name);
    item.terms.forEach(term => suggestions.add(term));
  });

  const results = [...suggestions]
    .filter(name => {
      const normalized = rebelNormalize(name);
      return !query || normalized.includes(query);
    })
    .slice(0, 30);

  list.innerHTML = results.map(name =>
    '<option value="' + esc(name) + '"></option>'
  ).join("");
}

function autoAssignIngredientType() {
  const nameField = $("libName");
  const typeField = $("libType");
  if (!nameField || !typeField) return;

  const result = recognizeRebelIngredient(nameField.value);
  if (!result || !result.type) return;

  if (![...typeField.options].some(
    option => option.value === result.type
  )) {
    renderIngredientTypes(result.type);
  }

  typeField.value = result.type;
}

// -----------------------------------------------------
// SMART IMPORT REVIEW
// Matched items no longer need a dropdown.
// Unmatched items show only relevant suggestions.
// -----------------------------------------------------

function getSmartIngredientSuggestions(name) {
  const target = rebelNormalize(name);
  const tokens = target.split(/\s+/).filter(x => x.length > 2);

  return db.ingredients
    .map(item => {
      const names = [item.name].concat(item.aliases || [])
        .map(rebelNormalize);

      let score = 0;

      names.forEach(candidate => {
        if (candidate === target) score += 100;
        else if (candidate.includes(target) || target.includes(candidate)) {
          score += 20;
        }

        tokens.forEach(token => {
          if (candidate.includes(token)) score += 5;
        });
      });

      return { item, score };
    })
    .filter(x => x.score >= 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(x => x.item);
}

function renderSmartImportReview() {
  const list = $("smartImportReviewList");

  list.innerHTML = pendingSmartIngredients.map((item, index) => {
    const matched = !!item.matchId;

    if (matched) {
      const lib = db.ingredients.find(x => x.id === item.matchId);

      return '<div class="smart-review-item smart-auto-match">' +
        '<b>' + esc(item.name) + '</b>' +
        '<small>' + item.used + ' ' + esc(item.usageUnit) + '</small>' +
        '<div class="smart-match-status">✓ MATCHED · ' +
        esc(lib ? lib.name : item.name) + '</div>' +
        '</div>';
    }

    const suggestions = getSmartIngredientSuggestions(item.name);

    let options =
      '<option value="new" selected>เพิ่มเป็นวัตถุดิบใหม่</option>';

    suggestions.forEach(lib => {
      options += '<option value="lib:' + esc(lib.id) + '">' +
        'ใช้ ' + esc(lib.name) + ' แทน</option>';
    });

    options += '<option value="skip">ไม่ใส่รายการนี้</option>';

    return '<div class="smart-review-item smart-unmatched">' +
      '<b>' + esc(item.name) + '</b>' +
      '<small>' + item.used + ' ' + esc(item.usageUnit) +
      ' · ยังไม่พบใน Library</small>' +
      '<select data-smart-index="' + index + '">' +
      options + '</select>' +
      '</div>';
  }).join("");
}

function applySmartImportReview() {
  const selects = [
    ...$("smartImportReviewList")
      .querySelectorAll("select[data-smart-index]")
  ];

  const choiceMap = new Map();

  selects.forEach(select => {
    choiceMap.set(
      Number(select.dataset.smartIndex),
      select.value
    );
  });

  const chosen = [];

  pendingSmartIngredients.forEach((item, index) => {
    if (item.matchId) {
      chosen.push({
        ...item,
        ingredientId: item.matchId
      });
      return;
    }

    const choice = choiceMap.get(index) || "new";

    if (choice === "skip") return;

    if (choice.startsWith("lib:")) {
      const lib = db.ingredients.find(
        x => x.id === choice.slice(4)
      );

      if (lib) {
        chosen.push({
          ...item,
          name: lib.name,
          ingredientId: lib.id
        });
      }
      return;
    }

    if (choice === "new") {
      let lib = db.ingredients.find(x =>
        rebelNormalize(x.name) === rebelNormalize(item.name)
      );

      let wasNew = false;

      if (!lib) {
        lib = {
          id: uid(),
          name: item.name,
          type: item.suggestedType || "Others",
          brand: "",
          aliases: item.suggestedAliases || [],
          packQty: 0,
          packUnit:
            item.usageUnit === "ml" || item.usageUnit === "L"
              ? "ml" : "g",
          packPrice: 0,
          density: 0,
          tspGrams: 0,
          densitySource: "",
          densityReliability: "unknown",
          tspSource: "",
          tspReliability: "unknown",
          imageData: ""
        };

        db.ingredients.push(lib);
        wasNew = true;
      }

      chosen.push({
        ...item,
        ingredientId: lib.id,
        wasNew
      });
    }
  });

  if (!chosen.length) {
    alert("ไม่มีรายการที่เลือกให้นำเข้า");
    return;
  }

  const hasRows = [...$("ingredientRows").rows].some(row =>
    row.querySelector(".name-input").value.trim() ||
    row.querySelector(".used-qty").value.trim()
  );

  if (hasRows && !confirm(
    "แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?"
  )) return;

  $("ingredientRows").innerHTML = "";

  chosen.forEach(item => addIngredientRow(item));
  addIngredientRow();

  persist();
  renderLibrary();
  calculate();
  closeSmartImport();

  const newCount = chosen.filter(x => x.wasNew).length;

  alert(
    "นำเข้า " + chosen.length + " รายการเรียบร้อยแล้ว" +
    (newCount
      ? "\nมีวัตถุดิบใหม่ " + newCount +
        " รายการ กรุณากรอกขนาดบรรจุและราคาซื้อใน Ingredient Library"
      : "") +
    "\nกรุณาตรวจสอบรายการใน Recipe Editor"
  );
}

// -----------------------------------------------------
// INGREDIENT FORM
// -----------------------------------------------------

function clearIngredientForm() {
  [
    "libName", "libPackQty", "libPackPrice",
    "libDensity", "libDensitySource",
    "libTspGrams", "libTspSource",
    "libBrand", "libAliases"
  ].forEach(id => {
    const el = $(id);
    if (el) el.value = "";
  });

  $("libPackUnit").value = "g";
  $("libDensityReliability").value = "unknown";
  $("libTspReliability").value = "unknown";

  ingredientPhotoDraft = "";
  renderIngredientPhotoPreview("");

  renderIngredientTypes("Others");

  editingIngredientId = null;
  $("saveIngredientButton").textContent = "＋ SAVE INGREDIENT";
  $("cancelIngredientEdit").hidden = true;

  renderIngredientNameSuggestions();
}

function cancelIngredientEdit() {
  clearIngredientForm();
}

function editLibraryIngredient(id) {
  const item = db.ingredients.find(x => x.id === id);
  if (!item) return;

  editingIngredientId = id;

  $("libName").value = item.name || "";
  $("libPackQty").value = item.packQty || "";
  $("libPackPrice").value = item.packPrice ?? "";
  $("libPackUnit").value = item.packUnit || "g";

  $("libDensity").value = item.density || "";
  $("libDensitySource").value = item.densitySource || "";
  $("libDensityReliability").value =
    item.densityReliability || "unknown";

  $("libTspGrams").value = item.tspGrams || "";
  $("libTspSource").value = item.tspSource || "";
  $("libTspReliability").value =
    item.tspReliability || "unknown";

  $("libBrand").value = item.brand || "";
  $("libAliases").value = (item.aliases || []).join(", ");

  ingredientPhotoDraft = item.imageData || "";
  renderIngredientPhotoPreview(ingredientPhotoDraft);

  renderIngredientTypes(item.type || "Others");

  $("saveIngredientButton").textContent = "SAVE CHANGES";
  $("cancelIngredientEdit").hidden = false;

  renderIngredientNameSuggestions();
  window.scrollTo(0, 0);
}

function addLibraryIngredient() {
  const name = $("libName").value.trim();

  const packQty = Number($("libPackQty").value) || 0;
  const packPrice = Number($("libPackPrice").value) || 0;
  const density = Number($("libDensity").value) || 0;
  const tspGrams = Number($("libTspGrams").value) || 0;

  if (!name) {
    alert("กรุณาใส่ชื่อวัตถุดิบ");
    return;
  }

  if (
    packQty < 0 || packPrice < 0 ||
    density < 0 || tspGrams < 0
  ) {
    alert("ตัวเลขต้องไม่ติดลบ");
    return;
  }

  const duplicate = db.ingredients.find(x =>
    rebelNormalize(x.name) === rebelNormalize(name) &&
    x.id !== editingIngredientId
  );

  if (duplicate) {
    alert("มีวัตถุดิบชื่อนี้ในคลังแล้ว กรุณาแก้ไขรายการเดิม");
    return;
  }

  const old = editingIngredientId
    ? db.ingredients.findIndex(x => x.id === editingIngredientId)
    : -1;

  const existing = old >= 0 ? db.ingredients[old] : null;
  const recognition = recognizeRebelIngredient(name);

  const manualAliases = $("libAliases").value
    .split(",").map(x => x.trim()).filter(Boolean);

  const recognizedAliases = recognition
    ? recognition.aliases : [];

  const aliases = Array.from(new Set(
    (existing?.aliases || [])
      .concat(manualAliases, recognizedAliases)
  ));

  const item = {
    id: editingIngredientId || uid(),
    name,
    type: $("libType").value || "Others",
    brand: $("libBrand").value.trim(),
    aliases,
    packQty,
    packUnit: $("libPackUnit").value,
    packPrice,
    density,
    tspGrams,
    densitySource: $("libDensitySource").value.trim(),
    densityReliability: density
      ? $("libDensityReliability").value : "unknown",
    tspSource: $("libTspSource").value.trim(),
    tspReliability: tspGrams
      ? $("libTspReliability").value : "unknown",
    imageData: ingredientPhotoDraft || existing?.imageData || ""
  };

  if (old >= 0) db.ingredients[old] = item;
  else db.ingredients.push(item);

  clearIngredientForm();
  persist();
  renderLibrary();

  alert("บันทึกข้อมูลวัตถุดิบแล้ว");
}

// -----------------------------------------------------
// INGREDIENT LIBRARY SEARCH + DISPLAY
// -----------------------------------------------------

function renderLibrary() {
  const list = $("ingredientLibrary");
  if (!list) return;

  const query = rebelNormalize(
    $("ingredientLibrarySearch")?.value || ""
  );

  const sorted = db.ingredients
    .slice()
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        sensitivity: "base"
      })
    )
    .filter(item => {
      if (!query) return true;

      const names = [item.name].concat(item.aliases || []);
      return names.some(name =>
        rebelNormalize(name).includes(query)
      );
    });

  list.innerHTML = sorted.length
    ? sorted.map(item => {
        const image = item.imageData
          ? '<img class="ingredient-thumb" src="' +
            item.imageData +
            '" alt="' + esc(item.name) +
            '" onclick="openIngredientImageById(\'' +
            item.id + '\')">'
          : '<div class="ingredient-thumb ingredient-no-photo">✳</div>';

        return '<div class="library-item ingredient-library-item">' +
          image +
          '<div class="ingredient-library-info">' +
          '<b>' + esc(item.name) + '</b>' +
          '<small>' + esc(item.type || "Others") + ' · ' +
          (item.packQty || "ยังไม่ระบุ") + ' ' +
          esc(item.packUnit || "") + ' · ' +
          moneyText(item.packPrice || 0) +
          '</small></div>' +
          '<div class="library-actions">' +
          '<button class="edit-ingredient" onclick="editLibraryIngredient(\'' +
          item.id + '\')">EDIT</button>' +
          '<button class="remove" onclick="deleteLibraryIngredient(\'' +
          item.id + '\')">×</button>' +
          '</div></div>';
      }).join("")
    : '<div class="empty">ไม่พบวัตถุดิบใน Library</div>';

  renderIngredientOptions();
  renderIngredientTypes($("libType")?.value || "Others");
  renderIngredientNameSuggestions();
}

// -----------------------------------------------------
// FIX EXISTING TYPE RECOGNITION
// -----------------------------------------------------

function renderIngredientTypes(selected = "Others") {
  const el = $("libType");
  if (!el) return;

  el.innerHTML = allIngredientTypes().map(type =>
    '<option value="' + esc(type) + '">' +
    esc(type) + '</option>'
  ).join("");

  el.value = allIngredientTypes().includes(selected)
    ? selected : "Others";

  renderCustomIngredientCategories();
}

// -----------------------------------------------------
// INITIALIZE UPDATED UI
// -----------------------------------------------------

(function initializeRebel1037() {
  const page = $("ingredients");
  if (!page) return;

  const actions = page.querySelector(".ingredient-actions");
  const library = $("ingredientLibrary");

  if (actions && library) {
    const panel = page.querySelector(".ingredient-panel");
    if (panel && actions.parentElement !== page) {
      page.appendChild(actions);
    }
  }

  renderIngredientTypes($("libType")?.value || "Others");
  renderIngredientNameSuggestions();
  renderLibrary();
})();

// =====================================================
// END REBEL BAKER 10.3.7
// =====================================================
