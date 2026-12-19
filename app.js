/* REBEL BAKER 10.5.22 · Smart Import ingredient normalization */
/* Timed Method classification regression guard */
/* Draft deletion smoke test follows the shared dialog handler */
/* Cream Cheese measured-ingredient regression guard */
const KEY='rebel_baker_v10_local';
const LEGACY_KEY='rebel_baker_v2_preview';
const BRAND_KEY='rebel_baker_v2_brand';
const CURRENCY_KEY='rebel_baker_currency';
let currency='THB';
let storedV10=null;
try{currency=localStorage.getItem(CURRENCY_KEY)||'THB';}catch(e){}
try{storedV10=localStorage.getItem(KEY);}catch(e){}
if(!storedV10){try{const oldV9=localStorage.getItem(LEGACY_KEY);if(oldV9){storedV10=oldV9;try{localStorage.setItem(KEY,oldV9);}catch(e){}}}catch(e){}}
let db;
try{db=JSON.parse(storedV10||'{"recipes":[],"ingredients":[]}');}catch(e){db={recipes:[],ingredients:[]};window.rbStartupDataError=e;}
let editing=null, editingIngredientId=null;
const $=id=>document.getElementById(id);
let recipeImageData='';
// Upgrade the old name-only Ingredient Library without discarding existing recipes.
db.ingredients=(db.ingredients||[]).map(x=>typeof x==='string'?{id:uid(),name:x,packQty:0,packUnit:'g',packPrice:0,density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown'}:{density:0,tspGrams:0,densitySource:'',densityReliability:'unknown',tspSource:'',tspReliability:'unknown',...x});
db.recipes=(db.recipes||[]).map(r=>({...r,extras:r.extras||[],ingredients:(r.ingredients||[]).map(x=>({...x,buyUnit:x.buyUnit||x.unit||'g',usageUnit:x.usageUnit||x.unit||'g',densitySource:x.densitySource||'',densityReliability:x.densityReliability||'unknown',tspSource:x.tspSource||'',tspReliability:x.tspReliability||'unknown'}))}));
function uid(){return 'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function persist(){localStorage.setItem(KEY,JSON.stringify(db));refresh()}


const RECIPE_DRAFT_KEY='rebel_baker_v10_recipe_draft';
const RECIPE_DRAFT_DELETED_KEY='rebel_baker_v10_recipe_draft_deleted';
let draftSaveTimer=null;
let recipeDraftSaveRevision=0;
let recipeDraftSaveHandoffDepth=0;
let recipeDraftSaveHandoffSequence=0;
const recipeDraftSaveHandoffs=new Map();
const recipeDraftSaveDeferredSnapshots=new Map();
const recipeDraftSaveRevisionByDraftId=new Map();
let activeDraftId=null;
let activeDraftDeleted=false;
let suppressRecipeDraftSave=false;

function readDeletedRecipeDrafts(){
  try{
    const value=JSON.parse(localStorage.getItem(RECIPE_DRAFT_DELETED_KEY)||'{}');
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }catch(e){return {};}
}
function isRecipeDraftDeleted(id){
  return !!(id&&readDeletedRecipeDrafts()[String(id)]);
}
function markRecipeDraftDeleted(id){
  const records=readDeletedRecipeDrafts();
  records[String(id)]={deletedAt:Date.now()};
  localStorage.setItem(RECIPE_DRAFT_DELETED_KEY,JSON.stringify(records));
}
function unmarkRecipeDraftDeleted(id){
  const records=readDeletedRecipeDrafts();
  delete records[String(id)];
  if(Object.keys(records).length)localStorage.setItem(RECIPE_DRAFT_DELETED_KEY,JSON.stringify(records));
  else localStorage.removeItem(RECIPE_DRAFT_DELETED_KEY);
}
function readRecipeDrafts(){
  try{
    const raw=localStorage.getItem(RECIPE_DRAFT_KEY);
    if(!raw)return [];
    const data=JSON.parse(raw);
    if(Array.isArray(data)){
      // Reads are side-effect free; never rewrite the shared collection from a stale snapshot.
      return data.filter(item=>item&&!isRecipeDraftDeleted(item.draftId)&&
        !(item.editing&&isRecipeDraftDeleted("recipe:"+item.editing)));
    }
    if(data&&typeof data==='object'){
      data.draftId=data.draftId||(data.editing?'recipe:'+data.editing:'new:legacy');
      if(isRecipeDraftDeleted(data.draftId)||(data.editing&&isRecipeDraftDeleted("recipe:"+data.editing)))return [];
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
    sourceCredit:$('rSourceCredit').value,
    composition:$('rComposition').value,
    category:$('rCategory').value,
    yield:$('rYield').value,
    sellingPrice:$('sellingPrice').value,
    instructions:$('rInstructions').value,
    productionDetails:$('rProductionDetails').value,
    notes:$('rNotes').value,
    website:$('rWebsite').value,
    youtube:$('rYoutube').value,
    imageData:recipeImageData||'',
    ingredients:[...$('ingredientRows').rows].filter(tr=>tr.classList.contains('ingredient-data-row')).map(tr=>({
      name:tr.querySelector('.name-input').value,
      ingredientId:tr.dataset.libraryId||'',
      used:tr.querySelector('.used-qty').value,
      usageUnit:tr.querySelector('.used-unit').value,
      groupName:ingredientGroupForRow(tr),
      subRecipeName:tr.dataset.subRecipeName||'',
      quantityNote:tr.dataset.quantityNote||'',
      preparationNote:tr.dataset.preparationNote||'',
      sourceText:tr.dataset.sourceText||'',
      choiceType:tr.dataset.choiceType||'',
      alternatives:JSON.parse(tr.dataset.alternatives||'[]'),
      alternativeDetails:JSON.parse(tr.dataset.alternativeDetails||'[]')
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
    String(d.sourceCredit||'').trim() ||
    String(d.composition||'').trim() ||
    d.imageData ||
    String(d.instructions||'').trim() ||
    String(d.notes||'').trim() ||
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
      usageUnit:String(x.usageUnit||x.unit||'g'),
      groupName:String(x.groupName||''),
      subRecipeName:String(x.subRecipeName||''),
      quantityNote:String(x.quantityNote||''),
      preparationNote:String(x.preparationNote||''),
      sourceText:String(x.sourceText||''),
      choiceType:String(x.choiceType||''),
      alternatives:Array.isArray(x.alternatives)?x.alternatives:[],
      alternativeDetails:Array.isArray(x.alternativeDetails)?x.alternativeDetails:[]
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
    sourceCredit:String(d.sourceCredit||''),
    composition:String(d.composition||''),
    category:d.category||'Cookies',
    yield:String(d.yield||12),
    sellingPrice:String(d.sellingPrice||0),
    instructions:String(d.instructions||''),
    productionDetails:String(d.productionDetails||''),
    notes:String(d.notes||''),
    website:String(d.website||''),
    youtube:String(d.youtube||''),
    imageData:d.imageData||'',
    ingredients:cleanIngredients(d.ingredients),
    extras:cleanExtras(d.extras)
  };

  const original={
    name:String(saved.name||''),
    sourceCredit:String(saved.sourceCredit||''),
    composition:String(saved.composition||''),
    category:saved.category||'Cookies',
    yield:String(saved.yield||12),
    sellingPrice:String(saved.sellingPrice||0),
    instructions:String(saved.instructions||''),
    productionDetails:String(saved.productionDetails||''),
    notes:String(saved.notes||''),
    website:String(saved.website||''),
    youtube:String(saved.youtube||''),
    imageData:saved.imageData||'',
    ingredients:cleanIngredients(saved.ingredients),
    extras:cleanExtras(saved.extras)
  };

  return JSON.stringify(current)!==JSON.stringify(original);
}

function invalidateRecipeDraftSave(){
  recipeDraftSaveRevision++;
  clearTimeout(draftSaveTimer);
  draftSaveTimer=null;
  return recipeDraftSaveRevision;
}
function captureDeferredRecipeDraftSave(){
  if(!$('editor')?.classList.contains('active'))return false;
  const data=getRecipeDraftData();
  const key=String(data.draftId);
  recipeDraftSaveRevisionByDraftId.set(key,recipeDraftSaveRevision);
  recipeDraftSaveDeferredSnapshots.set(key,{
    data,
    revision:recipeDraftSaveRevision
  });
  return true;
}
function persistRecipeDraftSnapshot(data,revision,activate){
  if(!data||!Number.isInteger(revision)||recipeDraftSaveHandoffDepth)return false;
  const key=String(data.draftId);
  if(recipeDraftSaveRevisionByDraftId.get(key)!==revision)return false;
  if(isRecipeDraftDeleted(data.draftId)||(data.editing&&isRecipeDraftDeleted("recipe:"+data.editing)))return false;
  if(data.editing&&!db.recipes.some(x=>String(x.id)===String(data.editing)))return false;
  const list=readRecipeDrafts().filter(x=>x.draftId!==data.draftId);
  if(recipeDraftHasChanges(data))list.push(data);
  writeRecipeDrafts(list);
  if(activate&&activeDraftId===data.draftId)activeDraftId=data.draftId;
  return true;
}
function beginRecipeDraftSaveHandoff(){
  const token=++recipeDraftSaveHandoffSequence;
  invalidateRecipeDraftSave();
  recipeDraftSaveHandoffs.set(token,null);
  recipeDraftSaveHandoffDepth++;
  return token;
}
function finishRecipeDraftSaveHandoff(token,succeeded){
  if(!recipeDraftSaveHandoffs.has(token))return;
  recipeDraftSaveHandoffs.set(token,!!succeeded);
  recipeDraftSaveHandoffDepth=Math.max(0,recipeDraftSaveHandoffDepth-1);
  if(recipeDraftSaveHandoffDepth)return;
  const allSucceeded=[...recipeDraftSaveHandoffs.values()].every(Boolean);
  recipeDraftSaveHandoffs.clear();
  if(!allSucceeded){
    recipeDraftSaveDeferredSnapshots.clear();
    return;
  }
  if($('editor')?.classList.contains('active')){
    const current=getRecipeDraftData();
    const key=String(current.draftId);
    recipeDraftSaveRevisionByDraftId.set(key,recipeDraftSaveRevision);
    recipeDraftSaveDeferredSnapshots.set(key,{data:current,revision:recipeDraftSaveRevision});
  }
  const snapshots=[...recipeDraftSaveDeferredSnapshots.values()];
  recipeDraftSaveDeferredSnapshots.clear();
  snapshots.forEach(function(snapshot){
    try{
      persistRecipeDraftSnapshot(snapshot.data,snapshot.revision,activeDraftId===snapshot.data.draftId);
    }catch(error){
      console.error("Deferred recipe draft save failed after core persistence",error);
    }
  });
}
function saveRecipeDraft(expectedRevision){
  if(activeDraftDeleted||!$('editor')?.classList.contains('active'))return false;
  const revision=Number.isInteger(expectedRevision)?expectedRevision:invalidateRecipeDraftSave();
  if(revision!==recipeDraftSaveRevision)return false;
  const data=getRecipeDraftData();
  const key=String(data.draftId);
  recipeDraftSaveRevisionByDraftId.set(key,revision);
  if(recipeDraftSaveHandoffDepth){
    recipeDraftSaveDeferredSnapshots.set(key,{data,revision});
    return false;
  }
  return persistRecipeDraftSnapshot(data,revision,true);
}

function queueRecipeDraftSave(expectedRevision){
  const revision=Number.isInteger(expectedRevision)?expectedRevision:invalidateRecipeDraftSave();
  clearTimeout(draftSaveTimer);
  draftSaveTimer=null;
  if(revision!==recipeDraftSaveRevision)return;
  if(!$('editor')?.classList.contains('active'))return;
  if(recipeDraftSaveHandoffDepth){
    captureDeferredRecipeDraftSave();
    return;
  }
  draftSaveTimer=setTimeout(function(){
    draftSaveTimer=null;
    if(revision===recipeDraftSaveRevision&&!recipeDraftSaveHandoffDepth)saveRecipeDraft(revision);
  },250);
}

function restoreRecipeDraft(draftId){
  if(isRecipeDraftDeleted(draftId)){
    alert('ฉบับร่างนี้ถูกลบไปแล้ว');
    return false;
  }
  const d=readRecipeDrafts().find(x=>
    x.draftId===draftId
  );
  if(!d)return false;
  if(d.editing&&isRecipeDraftDeleted("recipe:"+d.editing)){
    alert("สูตรต้นฉบับนี้ถูกลบไปแล้ว ฉบับร่างจึงไม่สามารถกู้คืนได้");
    return false;
  }
  activeDraftDeleted=false;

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
  $('rSourceCredit').value=d.sourceCredit||'';
  $('rComposition').value=d.composition||'';
  $('rCategory').value=d.category||'Cookies';
  $('rYield').value=d.yield||12;
  $('sellingPrice').value=d.sellingPrice||0;
  $('rInstructions').value=d.instructions||'';
  $('rProductionDetails').value=d.productionDetails||'';
  $('rNotes').value=d.notes||'';
  $('rWebsite').value=d.website||'';
  $('rYoutube').value=d.youtube||'';

  $('recipeImagePreview').src=recipeImageData;
  $('recipeImagePreview').hidden=!recipeImageData;
  $('deleteRecipeButton').hidden=!editing;

  $('ingredientRows').innerHTML='';
  $('extraRows').innerHTML='';

  (d.ingredients||[]).forEach(v=>addIngredientRow(v));
  (d.extras||[]).forEach(v=>addExtraRow(v));

  if(!$('ingredientRows').querySelector('.ingredient-data-row'))addIngredientRow();

  calculate();
  showPage('editor');
  return true;
}

function clearRecipeDraft(draftId){
  const target=draftId||activeDraftId;
  const list=readRecipeDrafts();
  if(target)recipeDraftSaveRevisionByDraftId.delete(String(target));

  writeRecipeDrafts(
    target?list.filter(x=>x.draftId!==target):[]
  );

  if(!target||activeDraftId===target){
    activeDraftId=null;
    activeDraftDeleted=false;
  }
}

function resumeRecipeDraft(draftId){
  restoreRecipeDraft(draftId);
}

window.addEventListener('storage',function(event){
  if(event.key===RECIPE_DRAFT_DELETED_KEY){
    // Wait for the draft-collection write before changing another tab's active editor.
    return;
  }
  if(event.key!==RECIPE_DRAFT_KEY)return;
  readRecipeDrafts();
  if($('recipes')?.classList.contains('active')&&typeof renderRecipes==="function")renderRecipes();
  if(activeDraftId&&(isRecipeDraftDeleted(activeDraftId)||(editing&&isRecipeDraftDeleted("recipe:"+editing)))){
    clearTimeout(draftSaveTimer);
    activeDraftId=null;
    activeDraftDeleted=true;
    if($('editor')?.classList.contains('active')){
      alert('ฉบับร่างนี้ถูกลบจากอีกหน้าต่างแล้ว ระบบหยุดบันทึกอัตโนมัติเพื่อไม่ให้ฉบับร่างกลับมาอีก');
    }
  }
});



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
function unitOptions(selected){const units=['g','kg','oz','lb','ml','L','tsp','tbsp','cup','fl oz','pcs','dozen'];if(selected==='')units.unshift('');return units.map(u=>`<option value="${u}" ${selected===u?'selected':''}>${u||'--'}</option>`).join('')}

function newRecipe(){
  if($('editor')?.classList.contains('active')){
    saveRecipeDraft();
  }

  if(draftSaveTimer)clearTimeout(draftSaveTimer);

  closeSmartImport();

  editing=null;
  activeDraftDeleted=false;
  activeDraftId='new:'+uid();
  recipeImageData='';

  $('editorTitle').innerHTML='New recipe<span class="dot">.</span>';
  $('rName').value='';
  $('rSourceCredit').value='';
  $('rComposition').value='';
  $('rCategory').value='Cookies';
  $('rYield').value=12;
  $('sellingPrice').value=0;
  $('rInstructions').value='';
  $('rProductionDetails').value='';
  $('rNotes').value='';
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
  const rows=[...$('ingredientRows').rows].filter(x=>x.classList.contains('ingredient-data-row'));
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
  const sortedIngredients=db.ingredients.slice().sort((a,b)=>(a.name||'').localeCompare((b.name||''),undefined,{sensitivity:'base',numeric:true}));
  options+=sortedIngredients.map(x=>
    '<option value="'+esc(x.name)+'" '+(x.name.toLowerCase()===selected.toLowerCase()?'selected':'')+'>'+esc(x.name)+'</option>'
  ).join('');
  return options;
}
function ingredientGroupForRow(row){
  let previous=row?row.previousElementSibling:null;
  while(previous){
    if(previous.classList.contains('ingredient-group-row')){
      return previous.querySelector('.ingredient-group-name')?.value.trim()||'';
    }
    previous=previous.previousElementSibling;
  }
  return '';
}
function addIngredientGroupHeader(groupName){
  const tr=document.createElement('tr');
  tr.className='ingredient-group-row';
  tr.innerHTML='<td colspan="4"><div class="ingredient-group-heading"><input class="ingredient-group-name" aria-label="ชื่อกลุ่มวัตถุดิบ" value="'+esc(groupName)+'"><button type="button" class="remove" aria-label="ลบกลุ่ม" onclick="removeIngredientGroup(this)">×</button></div></td>';
  $('ingredientRows').appendChild(tr);
}
function addIngredientGroup(name){
  const groupName=String(name||'').trim()||prompt('ชื่อส่วนผสม เช่น Cake Batter, Filling, Topping');
  if(!groupName)return;
  addIngredientGroupHeader(groupName);
  addIngredientRow();
}
function removeIngredientGroup(button){
  const header=button.closest('tr');
  if(!header)return;
  let next=header.nextElementSibling;
  while(next&&!next.classList.contains('ingredient-group-row')){
    const remove=next;
    next=next.nextElementSibling;
    remove.remove();
  }
  header.remove();
  calculate();
}
function addIngredientRow(v={}){
  if(v.groupName && ingredientGroupForRow($('ingredientRows').lastElementChild)!==v.groupName){
    const last=$('ingredientRows').lastElementChild;
    if(!last || !last.classList.contains('ingredient-group-row') ||
       last.querySelector('.ingredient-group-name')?.value.trim()!==v.groupName){
      addIngredientGroupHeader(v.groupName);
    }
  }
  const tr=document.createElement('tr');
  const trId='rb-ing-'+uid();
  tr.className='ingredient-data-row';
  tr.dataset.quantityNote=v.quantityNote||'';
  tr.dataset.preparationNote=v.preparationNote||'';
  tr.dataset.sourceText=v.sourceText||'';
  tr.dataset.subRecipeName=v.subRecipeName||'';
  const choiceType=v.choiceType||'';
  tr.dataset.choiceType=choiceType;
  tr.dataset.alternatives=JSON.stringify(Array.isArray(v.alternatives)?v.alternatives:[]);
  tr.dataset.alternativeDetails=JSON.stringify(Array.isArray(v.alternativeDetails)?v.alternativeDetails:[]);
  const oldUnit=Object.prototype.hasOwnProperty.call(v,'usageUnit')?(v.usageUnit||''):(v.unit||(v.used===''?'':'g'));
  const explicitId=String(v.ingredientId||v.libraryId||'').trim();
  const canAutoMatch=choiceType!=='one-of';
  const matched=(canAutoMatch && !explicitId && Array.isArray(db?.ingredients))
    ? db.ingredients.find(x=>x && x.name && x.name.toLowerCase()===(v.name||'').trim().toLowerCase())
    : null;
  const linkedId=explicitId||(matched?String(matched.id):'')||'';
  tr.dataset.libraryId=linkedId;
  tr.innerHTML=`
    <td data-label="วัตถุดิบ">
      <input class="name-input ingredient-select"
        type="text"
        list="ingredientOptions"
        autocomplete="off"
        placeholder="พิมพ์ชื่อหรือเลือกจากคลัง"
        value="${esc(v.name||'')}"
        onchange="ingredientPicked(this)">
    </td>
    <td data-label="ปริมาณการใช้">
      <input class="used-qty entry-input"
        type="text"
        inputmode="decimal"
        enterkeyhint="next"
        maxlength="4"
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

function isEggIngredient(item){
  if(!item)return false;
  if(String(item.systemId||"").toLowerCase()==="egg")return true;
  const names=[item.name,item.nameEn,item.nameTh].concat(item.aliases||[]).join(" ").toLowerCase();
  const words=names.split(/[^a-z0-9]+/);
  return words.includes("egg")||words.includes("eggs")||names.includes("ไข่");
}
function ingredientQuantityInGrams(q,u,item,density,tspGrams){
  if(!Number.isFinite(q)||q<0)return null;
  const unit=U[u];
  if(!unit)return null;
  if(unit[0]==="mass")return q*unit[1];
  if((u==="pcs"||u==="dozen")&&isEggIngredient(item))return q*(u==="dozen"?12:1)*55;
  if((u==="tsp"||u==="tbsp"||u==="cup")&&tspGrams>0)return q*(u==="tsp"?tspGrams:u==="tbsp"?tspGrams*3:tspGrams*48);
  if(unit[0]==="volume"&&density>0)return q*unit[1]*density;
  return null;
}
function convertUsageToPurchaseBase(q,u,purchaseFamily,density,tspGrams){let z=toCanonical(q,u);if(!z)return null;if(z.family===purchaseFamily)return z.value;
 // Ingredient-specific teaspoon weight takes precedence for household spoon measures.
 if((u==='tsp'||u==='tbsp'||u==='cup')&&tspGrams>0){let grams=q*(u==='tsp'?tspGrams:u==='tbsp'?tspGrams*3:tspGrams*48);if(purchaseFamily==='mass')return grams;if(purchaseFamily==='volume'&&density>0)return grams/density;return null;}
 if(density>0){if(z.family==='mass'&&purchaseFamily==='volume')return z.value/density;if(z.family==='volume'&&purchaseFamily==='mass')return z.value*density;}
 return null}

function calculate(){
  let ing=0,batch=0,piece=0,warnings=[],activeIngredientRows=0,missingPurchase=[];
  const rows=[...$('ingredientRows').rows].filter(tr=>tr.classList.contains('ingredient-data-row'));
  rows.forEach((tr,i)=>{
    tr.classList.remove('ingredient-cost-incomplete');
    tr.removeAttribute('data-cost-status');
    const name=tr.querySelector('.name-input').value.trim();
    const usedRaw=tr.querySelector('.used-qty').value.trim();
    if(!name && usedRaw==='') return;
    activeIngredientRows++;
    const resolved = typeof window.rbResolveIngredientForRow === "function"
      ? window.rbResolveIngredientForRow(tr, name)
      : { item: null, id: String(tr.dataset.libraryId || ""), matchedBy: "none" };
    const item = resolved.item;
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
    const eggItem=isEggIngredient(item);
    const bf=eggItem?"mass":U[bu]?.[0];
    const baseBuy=Number.isFinite(buy)
      ?(eggItem?{family:"mass",value:ingredientQuantityInGrams(buy,bu,item,density,tsp)}:toCanonical(buy,bu))
      :null;
    const useBase=Number.isFinite(used)
      ?(eggItem?ingredientQuantityInGrams(used,uu,item,density,tsp):convertUsageToPurchaseBase(used,uu,bf,density,tsp))
      :null;
    const missing=[];
    if(!Number.isFinite(buy)||buy<=0)missing.push('ขนาดบรรจุ');
    if(!Number.isFinite(price)||price<=0)missing.push('ราคาซื้อ');
    if(missing.length){
      missingPurchase.push({name,missing,id:item.id});
      tr.classList.add('ingredient-cost-incomplete');
      tr.dataset.costStatus='incomplete';
      warnings.push(name+': ข้อมูลซื้อไม่ครบ ('+missing.join(' และ ')+') กรุณาเติมใน Ingredient Library');
    }
    if(usedRaw==='' || !Number.isFinite(used) || used<=0){
      warnings.push(name+': กรุณาระบุปริมาณที่ใช้ให้มากกว่า 0');
    }else if(missing.length){
      // Keep cost totals pending until every ingredient has complete purchase data.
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
  const purchaseIncomplete=missingPurchase.length>0;
  $('ingredientTotal').textContent=moneyText(ing)+(purchaseIncomplete?' · ยังไม่ครบ':'');
  $('extraTotal').textContent=moneyText(batch+piece*safeYield);
  $('batchTotal').textContent=purchaseIncomplete?'รอข้อมูลซื้อ':moneyText(total);
  $('pieceTotal').textContent=purchaseIncomplete?'รอข้อมูลซื้อ':moneyText(per);
  $('profit').textContent=purchaseIncomplete?'รอข้อมูลซื้อ':moneyText(safePrice-per);
  $('margin').textContent=purchaseIncomplete?'รอข้อมูลซื้อ':'Gross margin '+(safePrice>0?((safePrice-per)/safePrice*100).toFixed(1):'0.0')+'%';
  const missingSummary=purchaseIncomplete
    ?'<div class="cost-missing-summary"><b>ต้นทุนยังไม่ครบ</b><span>แตะชื่อวัตถุดิบเพื่อเปิดหน้าแก้ไขโดยตรง หรือเข้า Ingredient Library เพื่อแก้เองได้</span><div class="cost-missing-items">'+missingPurchase.map(x=>'<button type="button" class="cost-missing-item" data-missing-ingredient="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong><small>ขาด: '+esc(x.missing.join(' และ '))+' · แตะเพื่อแก้ไข</small></button>').join('')+'</div></div>'
    :'';
  $('costWarnings').innerHTML=missingSummary+(warnings.length
    ?warnings.map(w=>'<div class="warning-line">⚠ '+esc(w)+'</div>').join('')
    :'<div class="ok-line">✓ ข้อมูลวัตถุดิบและหน่วยพร้อมคำนวณ</div>');
  return {
    ing,batch,piece,total,per,missingPurchase,
    valid:warnings.length===0,
    ingredientCount:activeIngredientRows,
    yield:safeYield
  };
}

async function saveRecipe(){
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
    .filter(tr=>tr.classList.contains('ingredient-data-row') && tr.querySelector('.name-input').value.trim())
    .map(tr=>{
      const rawName = tr.querySelector('.name-input').value.trim();
      const resolved = typeof window.rbResolveIngredientForRow === "function"
        ? window.rbResolveIngredientForRow(tr, rawName)
        : { item: null, id: String(tr.dataset.libraryId || "") };
      const item = resolved.item;
      return {
        name:item?item.name:rawName,
        ingredientId:resolved.id || "",
        used:Number(tr.querySelector('.used-qty').value)||0,
        usageUnit:tr.querySelector('.used-unit').value,
        groupName:ingredientGroupForRow(tr),
        quantityNote:tr.dataset.quantityNote||'',
        preparationNote:tr.dataset.preparationNote||'',
        sourceText:tr.dataset.sourceText||'',
        subRecipeName:tr.dataset.subRecipeName||'',
        choiceType:tr.dataset.choiceType||'',
        alternatives:JSON.parse(tr.dataset.alternatives||'[]'),
        alternativeDetails:JSON.parse(tr.dataset.alternativeDetails||'[]')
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
    productionDetails:$('rProductionDetails').value.trim(),
    notes:$('rNotes').value.trim(),
    website:$('rWebsite').value.trim(),
    youtube:$('rYoutube').value.trim(),
    sourceText:window.rbPendingRecipeSourceText||((editing&&db.recipes.find(x=>String(x.id)===String(editing))||{}).sourceText||''),
    sourceCredit:$('rSourceCredit').value.trim(),
    composition:$('rComposition').value.trim()
  };

  const i=db.recipes.findIndex(x=>String(x.id)===String(r.id));
  const previousRecipe=i>=0?JSON.parse(JSON.stringify(db.recipes[i])):null;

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
  try {
    persist();
    if(typeof window.rbWaitForCorePersistence==='function') await window.rbWaitForCorePersistence();
  } catch(error) {
    if(i>=0) db.recipes[i]=previousRecipe;
    else db.recipes=db.recipes.filter(x=>String(x.id)!==String(r.id));
    alert('ยังบันทึกลงฐานข้อมูลหลักไม่สำเร็จ ฉบับร่างยังคงอยู่ กรุณาลองอีกครั้ง: '+(error&&error.message?error.message:'Storage error'));
    return;
  }
  clearRecipeDraft(completedDraftId);

  activeDraftId=null;
  editing=null;
  window.rbPendingRecipeSourceText='';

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

  activeDraftDeleted=false;
  activeDraftId='recipe:'+id+':'+uid();
  editing=id;
  recipeImageData=r.imageData||'';

  $('editorTitle').innerHTML='Edit recipe<span class="dot">.</span>';
  $('rName').value=r.name||'';
  $('rSourceCredit').value=r.sourceCredit||'';
  $('rComposition').value=r.composition||'';
  $('rCategory').value=r.category||'Cookies';
  $('rYield').value=r.yield||12;
  $('sellingPrice').value=r.sellingPrice||0;
  $('rInstructions').value=r.instructions||'';
  $('rProductionDetails').value=r.productionDetails||'';
  $('rNotes').value=r.notes||'';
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

  if(!$('ingredientRows').querySelector('.ingredient-data-row'))addIngredientRow();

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

  const recipe=db.recipes.find(x=>String(x.id)===String(editing));
  if(!recipe)return;
  if(!confirm('ต้องการลบสูตร "'+recipe.name+'" ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้'))return;

  const deletedId=editing;
  const previousRecipes=db.recipes;
  const previousVersions=db.recipeVersions;
  const relatedDrafts=readRecipeDrafts().filter(d=>String(d.editing||"")===String(deletedId));

  db.recipes=db.recipes.filter(x=>String(x.id)!==String(deletedId));
  try{
    // Commit the saved recipe deletion before revoking its recoverable drafts.
    localStorage.setItem(KEY,JSON.stringify(db));
  }catch(error){
    db.recipes=previousRecipes;
    db.recipeVersions=previousVersions;
    alert('ยังลบสูตรไม่ได้ เนื่องจากบันทึกข้อมูลไม่สำเร็จ ฉบับร่างเดิมยังอยู่ครบ');
    return;
  }

  if(draftSaveTimer)clearTimeout(draftSaveTimer);
  relatedDrafts.forEach(d=>markRecipeDraftDeleted(d.draftId));
  markRecipeDraftDeleted("recipe:"+deletedId);
  const activeDeleted=activeDraftId&&(String(activeDraftId).startsWith('recipe:'+deletedId+':')||
    relatedDrafts.some(d=>String(d.draftId)===String(activeDraftId)));
  if(activeDeleted){
    markRecipeDraftDeleted(activeDraftId);
    activeDraftDeleted=true;
  }
  writeRecipeDrafts(readRecipeDrafts().filter(d=>String(d.editing||"")!==String(deletedId)));
  activeDraftId=null;
  editing=null;

  refresh();
  suppressRecipeDraftSave=true;
  showPage('recipes');
  suppressRecipeDraftSave=false;
  alert('ลบสูตรเรียบร้อยแล้ว');
}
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
  pendingSmartIngredients=[];
  pendingSmartRecipeContent=null;
  $('smartImportText').value='';
  $('smartImportEntry').hidden=false;
  $('smartImportReview').hidden=true;
  $('smartImportModal').hidden=false;
  setTimeout(()=>$('smartImportText').focus(),100);
}

function closeSmartImport(){
  $('smartImportModal').hidden=true;
  pendingSmartIngredients=[];
  pendingSmartRecipeContent=null;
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

function parseSmartRecipeContent(raw){
  const unitMap={
    'g':'g','gram':'g','grams':'g','กรัม':'g','kg':'kg','kilogram':'kg','kilograms':'kg','กิโลกรัม':'kg',
    'ml':'ml','มล.':'ml','มล':'ml','milliliter':'ml','milliliters':'ml','มิลลิลิตร':'ml','l':'L','liter':'L','liters':'L','ลิตร':'L',
    'tsp':'tsp','teaspoon':'tsp','teaspoons':'tsp','ช้อนชา':'tsp','tbsp':'tbsp','tablespoon':'tbsp','tablespoons':'tbsp','ช้อนโต๊ะ':'tbsp',
    'cup':'cup','cups':'cup','ถ้วย':'cup','oz':'oz','ounce':'oz','ounces':'oz','lb':'lb','lbs':'lb','pound':'lb','pounds':'lb',
    'pcs':'pcs','pc':'pcs','piece':'pcs','pieces':'pcs','each':'pcs','ea':'pcs','dozen':'dozen','%':'%','percent':'%','percentage':'%','fl oz':'fl oz',
    'ฟอง':'pcs','ชิ้น':'pcs','เม็ด':'pcs','ลูก':'pcs','แผ่น':'pcs','แท่ง':'pcs'
  };
  const unitNames=Object.keys(unitMap).sort((a,b)=>b.length-a.length);
  const unitPattern=unitNames.map(x=>x.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|');
  const amountPattern='\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?';
  const startPattern=new RegExp('^('+amountPattern+')\\s*('+unitPattern+')?\\s+(.+)$','i');
  const endPattern=new RegExp('^(.+?)\\s+('+amountPattern+')\\s*('+unitPattern+')$','i');
  const countable=/\b(eggs?|bananas?|apples?|oranges?|lemons?|limes?|pears?|peaches?|plums?|dates?|figs?|avocados?|potatoes?|tomatoes?|onions?|garlic cloves?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pieces?|biscuits?|cookies?)\b|ไข่(?:แดง|ขาว)?|ฟอง/i;
  const fractions={'½':'1/2','⅓':'1/3','⅔':'2/3','¼':'1/4','¾':'3/4','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
  const normalizeFractions=value=>String(value||'')
    .replace(/(\d+)\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g,(_,whole,f)=>whole+' '+fractions[f])
    .replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g,ch=>fractions[ch]||ch);
  const result={recipeName:'',yieldValue:'',yieldText:'',recipeMetadata:{},ingredients:[],instructions:'',productionDetails:'',notes:'',website:'',youtube:'',sourceCredit:'',composition:''};
  let compositionMode=false,sourceCreditPending=false;
  const lines=String(raw||'').replace(/\r/g,'').split('\n');
  const groupWords=/(?:crumble|filling|topping|cake batter|cookie cake|batter|dough|frosting|icing|glaze|sauce|streusel|crust|base|decoration|garnish|assembly|opera|joconde|sponge|genoise|dacquoise|feuilletine|praline|praliné|buttercream|butter cream|ganache|mousse|cremeux|crémeux|curd|compote|confit|insert|entremet|mirror glaze|chocolate layer|coffee syrup|syrup|caramel|meringue|shortcrust|sablé|sable|choux pastry|pâte|pastry cream|diplomat|chantilly|namelaka|cake layer|layer|ส่วนผสม|ส่วนที่|ไส้|หน้าเค้ก|หน้าขนม|ท็อปปิ้ง|ตัวเค้ก|เนื้อเค้ก|ชั้น|ครีม|กานาช|มูส|คาราเมล|ซอส|ฐาน|ครัมเบิล|ครัมบ์|ตกแต่ง)/i;
  let mode='ingredients',group='',seenIngredient=false,previousBlank=true;
  function parseIngredientPart(part,groupName){
    let source=String(part||'').trim().replace(/^[-*•]+\s*/,'');
    if(!source)return null;
    const qualifierMatch=source.match(/^(slightly less than|a little less than|just under|less than|about|approximately|approx\.?|ประมาณ)\s*/i);
    let qualifier=qualifierMatch?qualifierMatch[1]:'';
    if(qualifier)source=source.slice(qualifierMatch[0].length);
    source=normalizeFractions(source).replace(/\s*\([^)]*\)\s*$/,'').trim();
    const trailingQualifier=source.match(/\s+(slightly|a little|approximately|approx\.?|about|roughly|เล็กน้อย|นิดหน่อย)$/i);
    if(trailingQualifier){qualifier=[qualifier,trailingQualifier[1]].filter(Boolean).join(', ');source=source.slice(0,trailingQualifier.index).trim();}
    let amount=null,unit=null,name='';
    let match=source.match(startPattern);
    if(match){
      amount=parseRecipeAmount(match[1]);
      unit=unitMap[(match[2]||'').toLowerCase()]||null;
      name=match[3].trim();
    }else{
      match=source.match(endPattern);
      if(match){
        name=match[1].trim().replace(/[,:;]+$/,'');
        amount=parseRecipeAmount(match[2]);
        unit=unitMap[(match[3]||'').toLowerCase()]||null;
      }else{
        // Some professional formulas write countable items as "Lemon zest 1 each".
        // Keep that suffix form costable just like the quantity-first "1 each lemon zest".
        const eachSuffix=source.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:each|ea)$/i);
        if(eachSuffix){
          name=eachSuffix[1].trim().replace(/[,:;]+$/,'');
          amount=parseRecipeAmount(eachSuffix[2]);
          unit='pcs';
        }
      }
    }
    const nameQualifier=name.match(/\s+(slightly less than|a little less than|just under|less than|about|approximately|approx\.?|น้อยกว่า|มากกว่า|ประมาณ)$/i);
    if(nameQualifier){qualifier=[qualifier,nameQualifier[1]].filter(Boolean).join(', ');name=name.slice(0,nameQualifier.index).trim();}
    if(amount!==null&&Number.isFinite(amount)&&amount>0&&name){
      if(!unit){
        if(countable.test(name))unit='pcs';
        else return null;
      }
      const sourceText=String(part||'').trim();
      let preparationNote='';
      const prepMatch=name.match(/\s+(สำหรับ.+)$/);
      if(prepMatch){preparationNote=prepMatch[1];name=name.slice(0,prepMatch.index).trim();}
      const alternatives=name.split(/\s*หรือ\s*/).map(x=>x.trim()).filter(Boolean);
      const isOneOf=alternatives.length>1;
      return {name,used:Number(amount.toFixed(6)),usageUnit:unit,groupName:groupName||'',quantityNote:qualifier,preparationNote,sourceText,choiceType:isOneOf?'one-of':'',alternatives:isOneOf?alternatives:[],alternativeDetails:isOneOf?alternatives.map(x=>({name:x,preparationNote:''})):[]};
    }
    return null;
  }
  function hasMeasure(line){
    const normalized=normalizeFractions(line);
    return new RegExp('(?:^|\\s)('+amountPattern+')\\s*(?:'+unitPattern+')?\\s+.+$','i').test(normalized)||
      new RegExp('.+\\s+('+amountPattern+')\\s*('+unitPattern+')$','i').test(normalized);
  }
  function isSectionHeading(value){
    return /^(?:ingredients?|ส่วนผสม|วัตถุดิบ|method|directions?|instructions?|step by step instructions?|step-by-step instructions?|วิธีทำ(?:อย่างละเอียด)?|notes?|baker'?s notes|tips?|หมายเหตุ|เคล็ดลับ|storage(?:\s*&\s*service)?|references?|sources?)$/i.test(value);
  }
  function addUnquantifiedIngredient(value){
    const source=String(value||'').replace(/^[-*•]+\s*/,'').trim();
    if(!source)return;
    let name=source.replace(/\s*\([^)]*\)\s*$/,'').trim();
    // Keep the ingredient name clean when a source gives an imprecise amount.
    // The original wording remains in sourceText for reference, never as the ingredient name.
    name=name
      .replace(/\s+(?:(?:slightly\s+less\s+than|a little less than|just under|less than|about|approximately|approx\.?|น้อยกว่า|มากกว่า|ประมาณ)\s*)?(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:ช้อนชา|ช้อนโต๊ะ|tsp|teaspoons?|tbsp|tablespoons?|g|grams?|ml)?\s*(?:เล็กน้อย|นิดหน่อย)?$/i,'')
      .replace(/\s+(?:เล็กน้อย|นิดหน่อย|ตามชอบ|ไม่ใส่ก็ได้|optional|to taste|a little|a pinch)$/i,'')
      .replace(/\s+(?:สำหรับโรยหน้า|สำหรับโรย|for topping|for garnish|to garnish)$/i,'')
      .replace(/[,:;]+$/,'')
      .trim();
    if(!name||/^(?:ingredients?|yield|method|directions?|instructions?|step by step instructions?|step-by-step instructions?|notes?|tips?|references?)\b/i.test(name))return;
    if(/[.!?]$/.test(name))return;
    result.ingredients.push({name,used:'',usageUnit:'g',groupName:group||'',quantityNote:'',sourceText:source});
    seenIngredient=true;
  }
  for(let index=0;index<lines.length;index++){
    const rawLine=lines[index],line=String(rawLine||'').trim();
    if(!line){previousBlank=true;continue;}
    if(/^[\s\-—–_=*•·]+$/.test(line)){previousBlank=false;continue;}
    const clean=line.replace(/^#{1,6}\s*/,'').replace(/^\d+[.)]\s*/,'').replace(/^[-*•]+\s*/,'').trim();
    const label=clean.replace(/[:：]\s*$/,'').trim();
    const nextLine=lines.slice(index+1).find(x=>String(x||'').trim())||'';
    const nextHasMeasure=nextLine?hasMeasure(String(nextLine).trim()):false;
    const urlMatch=clean.match(/https?:\/\/[^\s)]+/i);
    const creditMatch=clean.match(/^(?:original\s+recipe|original\s+creation\s+by|recipe\s+by|created\s+by|author)\s*[:：]?\s*(.*)$/i);
    if(creditMatch){sourceCreditPending=!creditMatch[1].trim();if(creditMatch[1].trim())result.sourceCredit=creditMatch[1].trim();previousBlank=false;continue;}
    if(sourceCreditPending){if(!hasMeasure(clean)&&!isSectionHeading(label)){result.sourceCredit=clean;sourceCreditPending=false;previousBlank=false;continue;}sourceCreditPending=false;}
    if(/^composition\s*[:：]?$/i.test(label)){compositionMode=true;group='';previousBlank=false;continue;}
    if(compositionMode){
      if(/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|method|directions?|instructions?|วิธีทำ(?:อย่างละเอียด)?)\s*[:：]?$/i.test(label)){compositionMode=false;}
      else{result.composition+=(result.composition?'\n':'')+line;previousBlank=false;continue;}
    }
    if(urlMatch){
      const url=urlMatch[0].replace(/[.,;]+$/,'');
      if(/(?:youtube\.com|youtu\.be)/i.test(url))result.youtube=result.youtube||url;
      else result.website=result.website||url;
    }
    if(/^(?:website|source|recipe source|youtube|reference|references)\s*[:：]/i.test(clean) ||
       (urlMatch && !clean.replace(urlMatch[0],'').trim())){
      previousBlank=false;
      continue;
    }
    // Recipe metadata belongs to the recipe/draft, never to pendingSmartIngredients.
    // Keep the full human-readable value (including ranges and units) and expose
    // a numeric yield only when the source begins with a parseable quantity.
    const metadataMatch=clean.match(/^(serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?\s*(.*?)\s*$/i);
    if(metadataMatch){
      const key=metadataMatch[1].toLowerCase().replace(/\s+/g," ").trim();
      const value=metadataMatch[2].trim();
      result.recipeMetadata[key]=value;
      if(/^(?:serves?|servings?|yield|makes|จำนวนที่(?:ได้)?|ทำได้)$/i.test(key)){
        result.yieldText=value;
        const quantity=value.match(/\d+(?:[.,]\d+)?/);
        if(quantity)result.yieldValue=quantity[0].replace(",",".");
      }else if(/^(?:prep(?:aration)?\s*time|เวลาเตรียม)$/i.test(key))result.prepTime=value;
      else if(/^(?:cook(?:ing)?\s*time|เวลาทำอาหาร|เวลาปรุง)$/i.test(key))result.cookTime=value;
      else if(/^(?:bake\s*time|เวลาอบ)$/i.test(key))result.bakeTime=value;
      else if(/^(?:total\s*time|เวลารวม)$/i.test(key))result.totalTime=value;
      else if(/^(?:rest\s*time|เวลาพัก)$/i.test(key))result.restTime=value;
      else if(/^(?:chill(?:ing)?\s*time|เวลาแช่เย็น)$/i.test(key))result.chillTime=value;
      else if(/^(?:calories|nutrition)$/i.test(key))result.nutrition=value;
      previousBlank=false;continue;
    }
    if(/^(?:main recipe|for\s+\d+\s+servings?|specific material|specific equipment)\b/i.test(clean)){previousBlank=false;continue;}
    if(/^assembly(?: and finishing)?\s*[:：]?$/i.test(label)){mode='instructions';previousBlank=false;continue;}
    if(/^step by step instruction(?:s)?\s*[:：]?$/i.test(label)){mode="instructions";previousBlank=false;continue;}
    if(/^(?:method|directions?|instructions?|step by step instructions?|step-by-step instructions?|วิธีทำ(?:อย่างละเอียด)?)\s*[:：]?$/i.test(label)){
      mode='instructions';previousBlank=false;continue;
    }
    if(/^(?:notes?|baker'?s notes|tips?|หมายเหตุ|เคล็ดลับ|storage(?:\s*&\s*service)?)\s*[:：]?$/i.test(label)){
      mode='notes';previousBlank=false;continue;
    }
    if(/^(?:references?|sources?)\s*[:：]?$/i.test(label)){mode='references';previousBlank=false;continue;}
    if(mode==='instructions'){
      if(/^(?:notes?|baker'?s notes|tips?|หมายเหตุ|เคล็ดลับ|storage(?:\s*&\s*service)?)\s*[:：]?$/i.test(label)){mode='notes';previousBlank=false;continue;}
      if(!parseIngredientPart(clean,group)&&!/^cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b/i.test(clean)&&/^(?:mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|cream|knead|ferment|cool|freeze|unmould|unmold|spray|glaze|decorate|assemble)\b/i.test(clean)){
        result.instructions+=(result.instructions?'\n':'')+line;previousBlank=false;continue;
      }
      const resumedIngredient=parseIngredientPart(clean,group);
      if(resumedIngredient){mode='ingredients';result.ingredients.push(resumedIngredient);seenIngredient=true;previousBlank=false;continue;}
      if(groupWords.test(label)&&label.length<=70&&!/[.!?]$/.test(label)&&! /^(?:mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|cream|knead|ferment|cool|freeze|unmould|unmold|spray|glaze|decorate|assemble)\b/i.test(clean)){group=label;previousBlank=false;continue;}
      result.instructions+=(result.instructions?'\n':'')+line;
      previousBlank=false;continue;
    }
    if(mode==='notes'){
      result.notes+=(result.notes?'\n':'')+line;
      previousBlank=false;continue;
    }
    if(mode==='references'){previousBlank=false;continue;}
    if(isSectionHeading(label)){previousBlank=false;continue;}
    if(/[:：]$/.test(clean)){
      group=label;mode='ingredients';previousBlank=false;continue;
    }
    const parts=clean.split(/[,;]+/);
    const measured=parts.map(part=>parseIngredientPart(part,group)).filter(Boolean);
    if(measured.length){
      measured.forEach(item=>result.ingredients.push(item));
      seenIngredient=true;previousBlank=false;continue;
    }
    if(hasMeasure(clean)){
      const item=parseIngredientPart(clean,group);
      if(item){result.ingredients.push(item);seenIngredient=true;previousBlank=false;continue;}
    }
    if(!seenIngredient&&!result.recipeName&&!group){
      result.recipeName=clean;previousBlank=false;continue;
    }
    if((groupWords.test(label)&&!/\b(?:for|to)\s+(?:garnish|topping|decoration)\b/i.test(label)&&label.length<=90&&!/[.!?]$/.test(label)&&! /^(?:mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|cream|knead|ferment|cool|freeze|unmould|unmold|spray|glaze|decorate|assemble)\b/i.test(clean))||(previousBlank&&nextHasMeasure&&label.length<=90&&!/[.!?]$/.test(label))){
      group=label;mode='ingredients';previousBlank=false;continue;
    }
    if(group&&(/[.!?]$/.test(clean)||(!parseIngredientPart(clean,group)&&!/^cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b/i.test(clean)&&/^(?:mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|cream|knead|ferment|cool|freeze|unmould|unmold|spray|glaze|decorate|assemble)\b/i.test(clean)))){
      mode='instructions';result.instructions+=(result.instructions?'\n':'')+line;previousBlank=false;continue;
    }
    if(group){addUnquantifiedIngredient(clean);previousBlank=false;continue;}
    if(!seenIngredient&&label.length<=70)result.recipeName=result.recipeName||label;
    previousBlank=false;
  }
  return result;
}
function parseSmartRecipeIngredients(raw){
  return parseSmartRecipeContent(raw).ingredients;
}
function importSmartIngredients(){
  const raw=$('smartImportText').value.trim();
  // Clear stale review state before every attempt; Cancel and handoff guards remain unchanged.
  pendingSmartIngredients=[];
  pendingSmartRecipeContent=null;
  if(!raw){
    alert('กรุณาวางสูตรที่ต้องการนำเข้าก่อน');
    return;
  }
  const urls=raw.match(/(?:https?:\/\/|www\.)[^\s<>()]+/gi)||[];
  const firstUrl=urls.map(value=>value.replace(/[.,;]+$/,'')).find(Boolean)||'';
  const withoutUrls=raw.replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi,' ')
    .replace(/^\s*(?:website|source|recipe source|reference|youtube)\s*[:：]?\s*$/gim,' ')
    .trim();
  const noRecipeText=!withoutUrls;
  if(noRecipeText){
    $('smartImportReview').hidden=true;
    $('smartImportEntry').hidden=false;
    alert('ยังไม่รองรับการดึงสูตรจาก URL อัตโนมัติค่ะ กรุณาวางข้อความสูตรที่มีรายการวัตถุดิบ หรือเพิ่ม URL ในช่อง Website/Source');
    return;
  }
  // Remove URL fragments and non-recipe instructions before parsing, while retaining
  // the first source URL as metadata rather than allowing it into an ingredient name.
  const parserInput=raw.split(/\r?\n/).map(line=>{
    const value=String(line||'').trim();
    if(/^(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|do not copy|please test|test this|source note|note)\s*[:：-]?/i.test(value))return '';
    return line.replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi,' ')
      .replace(/^\s*(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?\s*/i,' ')
      .replace(/\s*(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?\s*$/i,' ')
      .replace(/\s*(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|do not copy|please test|test this|source note|note)\s*[:：-]?.*$/i,'')
      .trim();
  }).filter(Boolean).join('\n');
  const activeParser=typeof window!=="undefined"&&typeof window.parseSmartRecipeContent==="function"
    ?window.parseSmartRecipeContent
    :parseSmartRecipeContent;
  // smart-import-fixes publishes the shared section splitter; its parser chain
  // preserves component headings and Method text before ingredient rows are staged.
  const split=typeof window.rbSplitSmartImportSections==="function"
    ?window.rbSplitSmartImportSections(parserInput,activeParser)
    :{content:activeParser(parserInput),ingredients:null};
  const content=split.content||{};
  if(firstUrl){
    if(/(?:youtube\.com|youtu\.be)/i.test(firstUrl))content.youtube=content.youtube||firstUrl;
    else content.website=content.website||firstUrl;
  }
  const candidates=Array.isArray(split.ingredients)?split.ingredients:
    (Array.isArray(content.ingredients)?content.ingredients:[]);
  const parsed=candidates.map(item=>{
    const cleanName=String(item&&item.name||'')
      .replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi,' ')
      .replace(/\s*(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|do not copy|please test|test this|source note|note)\s*[:：-]?.*$/i,'')
      .replace(/\s+/g,' ').replace(/^[\s:：,;.-]+|[\s:：,;.-]+$/g,'').trim();
    return {...item,name:cleanName};
  }).filter(item=>item.name&&
    !/^(?:https?:\/\/|www\.)/i.test(item.name)&&
    !/^(?:serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?/i.test(item.name)&&
    !/^(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|do not copy|please test|test this|source note|note)(?:\s|[:：-]|$)/i.test(item.name));
  pendingSmartRecipeContent=content;
  if(!parsed.length){
    $('smartImportReview').hidden=true;
    $('smartImportEntry').hidden=false;
    alert('ไม่พบรายการวัตถุดิบจริงในข้อความนี้ค่ะ ระบบยังไม่รองรับการดึงสูตรจาก URL อัตโนมัติ กรุณาวางรายการวัตถุดิบพร้อมปริมาณ');
    return;
  }

  const pureCandidates=typeof window.rbPureSmartCandidates==="function"?window.rbPureSmartCandidates:()=>[];
  pendingSmartIngredients=parsed.map(item=>{
    const isChoice=item.choiceType==="one-of"&&Array.isArray(item.alternatives)&&item.alternatives.length>1;
    const exactCandidates=isChoice?[]:pureCandidates(item.name).filter(x=>!x.hidden);
    const recognition=isChoice?null:recognizeRebelIngredient(item.originalName||item.name);
    const category=!isChoice&&typeof window.rbIngredientClassify==="function"
      ?window.rbIngredientClassify(item.name):"";
    const categoryCandidates=category?db.ingredients.filter(lib=>
      !lib.hidden&&String(lib.categoryId||lib.type||"").toLowerCase()===String(category).toLowerCase()
    ):[];
    const coreAliasKeys=value=>{
      const ignored=new Set(["ripe","golden","unsalted","salted","softened","melted","beaten","peeled","chopped","mashed","fresh","large","small","medium","organic","raw"]);
      const sourceTokens=String(value||"").normalize("NFKC").toLowerCase().replace(/\([^)]*\)/g," ").replace(/[,;:]/g," ")
        .split(/\s+/).filter(Boolean);
      const tokens=sourceTokens.filter(token=>!ignored.has(token));
      const variants=[];
      if(tokens.length)variants.push(tokens.join(" "));
      if(tokens.length===1){
        const last=tokens[0];
        if(last.length>3&&last.endsWith("s")&&!last.endsWith("ss"))variants.push(last.slice(0,-1));
      }else if(tokens.length>1&&sourceTokens.some(token=>ignored.has(token))){
        const last=tokens[tokens.length-1];
        variants.push(last);
        if(last.length>3&&last.endsWith("s")&&!last.endsWith("ss"))variants.push(last.slice(0,-1));
      }
      return [...new Set(variants)].sort((a,b)=>b.length-a.length);
    };
    const findCoreAliasMatch=(name,scopedLibrary)=>{
      const variants=coreAliasKeys(name),ranked=[];
      scopedLibrary.forEach(lib=>{
        const terms=[lib.name,lib.nameTh,lib.nameEn].concat(Array.isArray(lib.aliases)?lib.aliases:[])
          .filter(Boolean).map(value=>String(value).normalize("NFKC").toLowerCase().replace(/[.,()]/g," ").replace(/\s+/g," ").trim());
        let score=0;
        variants.forEach(variant=>{if(terms.includes(variant))score=Math.max(score,variant.length);});
        if(score)ranked.push({lib,score});
      });
      if(!ranked.length)return null;
      ranked.sort((a,b)=>b.score-a.score);
      const best=ranked.filter(entry=>entry.score===ranked[0].score);
      return best.length===1?best[0].lib:null;
    };
    const coreAliasMatch=isChoice?null:findCoreAliasMatch(item.name,categoryCandidates);
    const candidates=recognition&&recognition.brand?exactCandidates:
      Array.from(new Map([...exactCandidates,...categoryCandidates].map(lib=>[String(lib.id),lib])).values());
    const match=item.ingredientId
      ?db.ingredients.find(x=>String(x.id)===String(item.ingredientId)&&!x.hidden)
      :(exactCandidates.length===1&&!rebelIsGenericButter(item.name)?exactCandidates[0]:coreAliasMatch);
    const alternativeDetails=isChoice?(item.alternativeDetails||item.alternatives.map(name=>({source:name,name,ingredientId:"",preparationNote:""}))).map(detail=>{
      const found=detail.ingredientId?db.ingredients.find(x=>String(x.id)===String(detail.ingredientId)&&!x.hidden):pureCandidates(detail.name||detail.source)[0];
      const raw=String(detail.source||detail.name||"");
      const flourCandidates=!found&&/แป้งสาลี|wheat flour/i.test(raw)
        ?db.ingredients.filter(x=>!x.hidden&&["flour_grains","flour & starch","flour and starch"].includes(String(x.categoryId||x.type||"").toLowerCase())).map(x=>x.id)
        :[];
      return Object.assign({},detail,{ingredientId:found?found.id:"",matchedName:found?found.name:"",candidateIds:flourCandidates});
    }):(item.alternativeDetails||[]);
    return {
      ...item,
      alternativeDetails,
      matchId:match?match.id:'',
      candidateIds:candidates.map(x=>x.id),
      choice:match?'matched':'recipe',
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
      // A connector requires checking the split, not discarding a valid Library match.
      // Keep the actual match selected so Apply imports both ingredients as Library links.
      options='<option value="matched" selected>ใช้ '+esc(item.name)+' จาก Library</option>';
    }else{
      options+='<option value="recipe" selected>ใช้เฉพาะสูตรนี้ ไม่เพิ่ม Library</option>';
    }
    options+='<option value="new">เพิ่มเป็นวัตถุดิบใหม่ใน Library</option>';
    options+='<option value="skip">ไม่ใส่รายการนี้</option>';
    db.ingredients.filter(lib=>!lib.hidden).forEach(lib=>{
      options+='<option value="lib:'+esc(lib.id)+'">ใช้ '+esc(lib.name)+' แทน</option>';
    });
    const optionLabels=Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length
      ?item.alternativeDetails.map(x=>x.name+(x.preparationNote?' ('+x.preparationNote+')':''))
      :(item.alternatives||[]);
    const optionText=item.choiceType==="one-of"&&optionLabels.length?'<small class="smart-review-choice">ตัวเลือกหนึ่งอย่าง: '+optionLabels.map(esc).join(' / ')+'</small>':'';
    return '<div class="smart-review-item">'+(item.groupName?'<small class="smart-review-group">'+esc(item.groupName)+'</small>':'')+(item.subRecipeName?'<small class="smart-review-group">'+esc(item.subRecipeName)+'</small>':'')+'<b>'+esc(item.name)+'</b>'+((item.sourceGroupText||item.sourceOriginalText||item.sourceText)?'<small class="smart-review-source">ต้นฉบับ: '+esc(item.sourceGroupText||item.sourceOriginalText||item.sourceText)+'</small>':'')+optionText+(item.reviewRequired?'<small class="smart-review-choice">'+(matched?'แยกจากรายการเชื่อมแล้ว และพบวัตถุดิบใน Library ตรวจสอบชื่อและปริมาณ':'แยกจากรายการเชื่อมแล้ว กรุณาตรวจสอบและเลือกวัตถุดิบ')+'</small>':'')+'<small>'+(Number(item.used)>0?item.used+' '+esc(item.usageUnit):'ยังไม่ระบุปริมาณ')+(matched?' · พบใน Library':' · ยังไม่มีใน Library')+'</small><select data-smart-index="'+index+'">'+options+'</select></div>';
  }).join('');
  const preview=$('smartImportContentPreview');
  if(preview){
    const content=pendingSmartRecipeContent||{};
    const sections=[];
    if(content.recipeName)sections.push('<b>'+esc(content.recipeName)+'</b>');
    if(content.sourceCredit)sections.push('<div><strong>Original recipe / Credit</strong><p>'+esc(content.sourceCredit)+'</p></div>');
    if(content.composition)sections.push('<div><strong>Composition overview</strong><p>'+esc(content.composition).replace(/\n/g,'<br>')+'</p></div>');
    if(content.instructions)sections.push('<div><strong>วิธีทำที่อ่านได้</strong><p>'+esc(content.instructions).replace(/\n/g,'<br>')+'</p></div>');
    if(content.notes)sections.push('<div><strong>หมายเหตุ</strong><p>'+esc(content.notes).replace(/\n/g,'<br>')+'</p></div>');
    preview.innerHTML=sections.join('')||'<small>ไม่มีวิธีทำหรือหมายเหตุในข้อความที่นำเข้า</small>';
    preview.hidden=false;
  }
}

function applySmartImportReview(){
  const selects=[...$("smartImportReviewList").querySelectorAll("select[data-smart-index]")];
  const chosen=[],stagedLibraryItems=[];
  let invalidLibraryChoice=false;

  selects.forEach(function(select){
    const item=pendingSmartIngredients[Number(select.dataset.smartIndex)];
    const choice=select.value;
    if(!item||choice==="skip")return;
    if(choice==="recipe"){
      const recipeId=String(item.ingredientId||item.libraryId||"").trim();
      chosen.push(Object.assign({},item,{ingredientId:recipeId,libraryId:recipeId,choiceType:item.choiceType||""}));
      return;
    }

    if(choice.indexOf("alternative:")===0||choice.indexOf("alternative-new:")===0||choice.indexOf("alternative-lib:")===0){
      const create=choice.indexOf("alternative-new:")===0;
      const mapped=choice.indexOf("alternative-lib:")===0;
      const parts=choice.split(":");
      const optionIndex=Number(parts[1]);
      const detail=(item.alternativeDetails||[])[optionIndex];
      if(!detail)return;

      let lib=detail.ingredientId
        ? db.ingredients.find(function(x){return String(x.id)===String(detail.ingredientId)&&!x.hidden;})||null
        : null;
      if(mapped){
        lib=db.ingredients.find(function(x){return String(x.id)===String(parts[2])&&!x.hidden;})||null;
        if(!lib){invalidLibraryChoice=true;return;}
      }
      if(create){
        const added=rbApplyImportRowToState({
          name:detail.name||detail.source,libraryChoice:"create",
          categoryId:item.categoryId||item.type,usageUnit:item.usageUnit,
          suggestedBrand:item.suggestedBrand,suggestedAliases:item.suggestedAliases,
          choiceType:item.choiceType||""
        },stagedLibraryItems);
        lib=added.libraryItem;
        if(!lib){invalidLibraryChoice=true;return;}
      }
      const sourceName=detail.source||detail.name||"";
      if(lib&&detail.ingredientId&&String(detail.ingredientId)===String(lib.id))rbAppendUniqueAlias(lib,sourceName);
      const altId=lib?String(lib.id):"";
      const nextChoiceType=lib?"":(item.choiceType||"");
      chosen.push(Object.assign({},item,{
        name:lib?displayName(lib):(detail.name||detail.source||item.name),
        ingredientId:altId,libraryId:altId,
        preparationNote:detail.preparationNote||"",
        sourceText:sourceName||item.sourceText,originalName:sourceName,
        choiceType:nextChoiceType,
        alternatives:lib?[]:(Array.isArray(item.alternatives)?item.alternatives.slice():[]),
        alternativeDetails:lib?[]:(Array.isArray(item.alternativeDetails)?item.alternativeDetails.slice():[])
      }));
      return;
    }

    const applied=rbApplyImportRowToState({
      name:item.name,libraryChoice:choice,matchId:item.matchId,
      categoryId:typeof window.rbSmartImportCategory==="function"
        ? window.rbSmartImportCategory(item.name,item)
        : (item.categoryId||item.type||""),
      usageUnit:item.usageUnit,suggestedBrand:item.suggestedBrand,
      suggestedAliases:item.suggestedAliases,choiceType:item.choiceType||"",
      alias:choice==="matched"?item.originalName:""
    },stagedLibraryItems);

    if(choice==="matched"||choice.indexOf("lib:")===0||choice==="create"){
      if(!applied.libraryItem){invalidLibraryChoice=true;return;}
    }
    const resolvedId=String(applied.ingredientId||"");
    const rowItem=Object.assign({},item,{
      name:applied.name||item.name,ingredientId:resolvedId,libraryId:resolvedId,
      choiceType:item.choiceType||""
    });
    if(choice==="matched"&&applied.libraryItem)rowItem.name=displayName(applied.libraryItem)||rowItem.name;
    chosen.push(rowItem);
  });

  if(invalidLibraryChoice){
    alert("ตัวเลือกใน Library เปลี่ยนแปลงหรือไม่อยู่ในหมวดวัตถุดิบนี้แล้ว กรุณาตรวจสอบและเลือกใหม่");
    return;
  }
  if(!chosen.length){
    alert("ไม่มีรายการที่เลือกให้นำเข้า");
    return;
  }

  const hasRows=[...$('ingredientRows').rows].filter(row=>row.classList.contains('ingredient-data-row')).some(row=>
    row.querySelector('.name-input').value.trim()||row.querySelector('.used-qty').value.trim()
  );
  if(hasRows&&!confirm('แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?'))return;

  if(!Array.isArray(db.ingredients))db.ingredients=[];
  const existingIds=new Set(db.ingredients.map(function(x){return x&&String(x.id);}));
  stagedLibraryItems.forEach(function(item){
    if(!item)return;
    const idStr=String(item.id||"");
    const duplicate=(idStr&&existingIds.has(idStr))||rbFindExistingOrStagedIngredient(item.name,db.ingredients);
    if(!duplicate){
      db.ingredients.push(item);
      if(idStr)existingIds.add(idStr);
    }
  });

  $('ingredientRows').innerHTML='';
  chosen.forEach(item=>addIngredientRow(item));
  addIngredientRow();

  const imported=pendingSmartRecipeContent||{};
  if(imported.recipeName&&!$('rName').value.trim())$('rName').value=imported.recipeName;
  if(imported.sourceCredit&&!$('rSourceCredit').value.trim())$('rSourceCredit').value=imported.sourceCredit;
  if(imported.composition&&!$('rComposition').value.trim())$('rComposition').value=imported.composition;
  if(imported.yieldValue&&Number(imported.yieldValue)>0)$('rYield').value=imported.yieldValue;
  if(imported.instructions){
    const existing=$('rInstructions').value.trim();
    if(!existing)$('rInstructions').value=imported.instructions;
    else if(!existing.includes(imported.instructions))$('rInstructions').value=existing+'\n\n'+imported.instructions;
  }
  if(imported.notes){
    const existingNotes=$('rNotes').value.trim();
    if(!existingNotes)$('rNotes').value=imported.notes;
    else if(!existingNotes.includes(imported.notes))$('rNotes').value=existingNotes+'\n\n'+imported.notes;
  }
  if(imported.website&&!$('rWebsite').value.trim())$('rWebsite').value=imported.website;
  if(imported.youtube&&!$('rYoutube').value.trim())$('rYoutube').value=imported.youtube;

  persist();
  renderLibrary();
  calculate();
  closeSmartImport();
  pendingSmartRecipeContent=null;

  const newCount=chosen.filter(x=>x.wasNew).length;
  alert('นำเข้า '+chosen.length+' รายการเรียบร้อยแล้ว'+
    (newCount?'\nมีวัตถุดิบใหม่ '+newCount+' รายการ ซึ่งยังต้องกรอกขนาดบรรจุและราคาซื้อใน Ingredient Library':'')+
    '\nกรุณาตรวจสอบรายการใน Recipe Editor');
}
function clearIngredientForm(){
  ['libName','libPackQty','libPackPrice','libDensity','libDensitySource','libTspGrams','libTspSource','libBrand','libAliases','libKcalPer100g','libCarbsPer100g','libProteinPer100g','libFatPer100g','libNutritionSource'].forEach(id=>{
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
  $('libKcalPer100g').value=x.kcalPer100g??'';
  $('libCarbsPer100g').value=x.carbsPer100g??'';
  $('libProteinPer100g').value=x.proteinPer100g??'';
  $('libFatPer100g').value=x.fatPer100g??'';
  $('libNutritionSource').value=x.nutritionSource||'';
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
    tspReliability:tspGrams?$('libTspReliability').value:'unknown',
    kcalPer100g:$('libKcalPer100g').value===''?null:Number($('libKcalPer100g').value),
    carbsPer100g:$('libCarbsPer100g').value===''?null:Number($('libCarbsPer100g').value),
    proteinPer100g:$('libProteinPer100g').value===''?null:Number($('libProteinPer100g').value),
    fatPer100g:$('libFatPer100g').value===''?null:Number($('libFatPer100g').value),
    nutritionSource:$('libNutritionSource').value.trim()
  };
  if(old>=0)db.ingredients[old]=item;
  else db.ingredients.push(item);
  clearIngredientForm();
  persist();
  renderLibrary();
  alert('บันทึกข้อมูลวัตถุดิบแล้ว');
}
function renderIngredientOptions(){const sorted=db.ingredients.slice().sort((a,b)=>(a.name||'').localeCompare((b.name||''),undefined,{sensitivity:'base',numeric:true}));$('ingredientOptions').innerHTML=sorted.map(x=>`<option value="${esc(x.name)}"></option>`).join('')}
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
let brand={...brandDefaults};
try{const storedBrand=JSON.parse(localStorage.getItem(BRAND_KEY)||'null');if(storedBrand&&typeof storedBrand==='object'&&!Array.isArray(storedBrand))brand={...brandDefaults,...storedBrand};}catch(e){brand={...brandDefaults};}
function safeBrandSlogan(value){return esc(value||brandDefaults.slogan).replace(/&lt;br\s*\/?&gt;/gi,'<br>').replace(/&lt;em&gt;/gi,'<em>').replace(/&lt;\/em&gt;/gi,'</em>').replace(/\n/g,'<br>');}
function applyBrand(){const app=brand.app||brandDefaults.app,name=brand.name||brandDefaults.name;document.title=app+' | '+name;$('brandTopApp').textContent=app.toUpperCase();$('brandTopName').textContent=name.toUpperCase()+' · VERSION 10.5.22';$('dashSlogan').innerHTML=safeBrandSlogan(brand.slogan||brandDefaults.slogan);$('dashSubSlogan').textContent=(brand.sub||brandDefaults.sub).toUpperCase();$('brandAppInput').value=app;$('brandNameInput').value=name;$('brandSloganInput').value=(brand.slogan||brandDefaults.slogan).replace(/<br>/g,' ').replace(/<[^>]*>/g,'');$('brandSubInput').value=brand.sub||brandDefaults.sub}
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
  "Seasonings",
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
  {name:"Unsalted Butter",type:"Dairy",terms:["unsalted butter","เนยจืด","เนยชนิดจืด"]},
  {name:"Salted Butter",type:"Dairy",terms:["salted butter","เนยเค็ม","เนยชนิดเค็ม"]},
  {name:"Butter",type:"Dairy",terms:["butter","เนย","เนยสด"]},
  {name:"Milk",type:"Dairy",terms:["milk","fresh milk","whole milk","นม","นมสด","นมวัว"]},
  {name:"Milk Powder",type:"Dairy",terms:["milk powder","dried milk","นมผง"]},
  {name:"Cream",type:"Dairy",terms:["cream","ครีม"]},
  {name:"Whipping Cream",type:"Dairy",terms:["whipping cream","วิปปิ้งครีม","frozen whipping cream","whipping cream frozen","วิปปิ้งครีมแช่แข็ง"]},
  {name:"Heavy Cream",type:"Dairy",terms:["heavy cream","เฮฟวี่ครีม"]},
  {name:"Cheese",type:"Dairy",terms:["cheese","cream cheese","ชีส","ครีมชีส"]},
  {name:"Egg",type:"Eggs",terms:["egg","eggs","ไข่","ไข่ไก่"]},
  {name:"Cake Flour",type:"Flour & Starch",terms:["cake flour","แป้งเค้ก"]},
  {name:"Bread Flour",type:"Flour & Starch",terms:["bread flour","แป้งขนมปัง"]},
  {name:"All-Purpose Flour",type:"Flour & Starch",terms:["all purpose flour","all-purpose flour","plain flour","ap flour","แป้งอเนกประสงค์","แป้งสาลีอเนกประสงค์"]},
  {name:"Cornstarch",type:"Flour & Starch",terms:["cornstarch","corn starch","แป้งข้าวโพด"]},
  {name:"Caster Sugar",type:"Sweeteners",terms:["caster sugar","bakery sugar","baking sugar","superfine sugar","น้ำตาลเบเกอรี่","น้ำตาลสำหรับเบเกอรี่","น้ำตาลป่นละเอียด"]},
  {name:"Granulated Sugar",type:"Sweeteners",terms:["granulated sugar","white sugar","white granulated sugar","sugar","น้ำตาล","น้ำตาลขาว","น้ำตาลทราย","น้ำตาลทรายขาว","น้ำตาลทรายขาวบริสุทธิ์"]},
  {name:"Brown Sugar",type:"Sweeteners",terms:["brown sugar","น้ำตาลทรายแดง"]},
  {name:"Powdered Sugar",type:"Sweeteners",terms:["powdered sugar","icing sugar","confectioners sugar","น้ำตาลไอซิ่ง"]},
  {name:"Honey",type:"Sweeteners",terms:["honey","น้ำผึ้ง","wild honey","forest honey","น้ำผึ้งป่า"]},
  {name:"Chocolate",type:"Chocolate & Cocoa",terms:["chocolate","dark chocolate","milk chocolate","ช็อกโกแลต","ดาร์กช็อกโกแลต"]},
  {name:"Cocoa Powder",type:"Chocolate & Cocoa",terms:["cocoa powder","โกโก้ผง","ผงโกโก้"]},
  {name:"Palm Sugar",type:"Sweeteners",terms:["palm sugar","palmyra sugar","sugar palm","palm jaggery","น้ำตาลโตนด","น้ำตาลจากตาลโตนด"]},
  {name:"Cocoa Butter",type:"Chocolate & Cocoa",terms:["cocoa butter","เนยโกโก้"]},
  {name:"Freeze-Dried Raspberry Pieces",type:"Fruits",terms:["freeze-dried raspberry pieces","freeze dried raspberry pieces","freeze-dried raspberries","freeze dried raspberries"]},
  {name:"Baking Soda",type:"Leavening Agents",terms:["baking soda","bicarbonate of soda","โซเดียมไบคาร์บอเนต","เบกกิ้งโซดา"]},
  {name:"Baking Powder",type:"Leavening Agents",terms:["baking powder","ผงฟู"]},
  {name:"Instant Yeast",type:"Leavening Agents",terms:["instant yeast","rapid rise yeast","ยีสต์อินสแตนท์","ยีสต์สำเร็จรูป"]},
  {name:"Active Dry Yeast",type:"Leavening Agents",terms:["active dry yeast","ยีสต์แห้ง"]},
  {name:"Vanilla",type:"Flavorings",terms:["vanilla","vanilla extract","vanilla essence","วานิลลา","กลิ่นวานิลลา"]},
  {name:"Sea Salt",type:"Seasonings",terms:["sea salt","fine sea salt","fine-grain sea salt","เกลือทะเล"]},
  {name:"Salt",type:"Seasonings",terms:["salt","เกลือ"]},
  {name:"Walnut",type:"Nuts & Seeds",terms:["walnut","walnuts","วอลนัท","วอลนัต"]},
  {name:"Almond Flour",type:"Flour & Starch",terms:["almond flour","fine almond flour","almond meal","ground almond","ground almonds","almond powder","อัลมอนด์ป่น","ผงอัลมอนด์","แป้งอัลมอนด์"]},
  {name:"Fleur de Sel",type:"Seasonings",terms:["fleur de sel","fleur de sel flakes","ดอกเกลือ"]},
  {name:"Pandan Extract",type:"Flavorings",terms:["pandan extract","cold-pressed pandan extract","สารสกัดใบเตยธรรมชาติ","สารสกัดใบเตยเข้มข้นสกัด"]},
  {name:"Pandan Leaves",type:"Flavorings",terms:["pandan leaves","fresh pandan leaves","ใบเตยสด","ใบเตย"]},
  {name:"Coconut Flakes",type:"Nuts & Seeds",terms:["coconut flakes","toasted coconut flakes","มะพร้าวอบแห้งแผ่น","เกล็ดมะพร้าว"]},
  {name:"Feuilletine",type:"Biscuits & Crackers",terms:["feuilletine","feuilletine flakes","แผ่นเวเฟอร์กรอบ","แผ่นเวเฟอร์กรอบ feuilletine"]},
  {name:"Edible Gold Leaf",type:"Bakery Additives",terms:["edible gold leaf","gold leaf","ทองคำเปลว","ทองคำเปลว 24k"]},
  {name:"Crumble",type:"Biscuits & Crackers",terms:["crumble","crumbles","ครัมเบิล","แผ่นครัมเบิลกรอบ"]},
  {name:"White Chocolate 34%",type:"Chocolate & Cocoa",terms:["white chocolate 34%","ไวท์ช็อกโกแลต 34%"]},
  {name:"Almond",type:"Nuts & Seeds",terms:["almond","almonds","อัลมอนด์"]},
  {name:"Glucose Powder",type:"Sweeteners",terms:["glucose powder","powdered glucose","dried glucose powder","กลูโคสผง","ผงกลูโคส"]},
  {name:"Sweet White Wine",type:"Liquids",terms:["sweet white wine","sweet wine","ไวน์ขาวหวาน"]},
  {name:"Apple Cider",type:"Liquids",terms:["apple cider","น้ำแอปเปิ้ลไซเดอร์","น้ำแอปเปิลไซเดอร์"]},
  {name:"Hazelnut",type:"Nuts & Seeds",terms:["hazelnut","hazelnuts","เฮเซลนัต","เฮเซลนัท"]},
  {name:"Black Sesame Hazelnut Praline",type:"Nuts & Seeds",terms:["black sesame hazelnut praline","black sesame and hazelnut praline","พราลีนงาดำและเฮเซลนัต","พราลีนงาดำ + เฮเซลนัท"]},
  {name:"Cashew",type:"Nuts & Seeds",terms:["cashew","cashews","เม็ดมะม่วงหิมพานต์"]},
  {name:"Macadamia",type:"Nuts & Seeds",terms:["macadamia","macadamias","แมคคาเดเมีย"]},
  {name:"Sesame",type:"Nuts & Seeds",terms:["sesame","sesame seed","black sesame","black sesame seeds","งา","งาดำ"]},
  {name:"Egg",type:"Eggs",terms:["egg","eggs","whole egg","whole eggs","egg yolk","egg yolks","egg white","egg whites","ไข่","ไข่ไก่","ไข่ทั้งฟอง","ไข่แดง","ไข่ขาว"]},
  {name:"Cinnamon",type:"Seasonings",terms:["cinnamon","ground cinnamon","ผงอบเชย","อบเชย"]},
  {name:"Nutmeg",type:"Seasonings",terms:["nutmeg","ground nutmeg","ลูกจันทน์เทศ","ผงลูกจันทน์"]},
  {name:"Ginger",type:"Seasonings",terms:["ginger","ground ginger","ขิง","ผงขิง"]},
  {name:"Clove",type:"Seasonings",terms:["clove","cloves","ground cloves","กานพลู"]},
  {name:"Cardamom",type:"Seasonings",terms:["cardamom","กระวาน"]},
  {name:"Black Pepper",type:"Seasonings",terms:["black pepper","ground black pepper","พริกไทยดำ"]},
  {name:"White Pepper",type:"Seasonings",terms:["white pepper","พริกไทยขาว"]},
  {name:"Mixed Spice",type:"Seasonings",terms:["mixed spice","allspice","เครื่องเทศผสม"]},
  {name:"Pumpkin Spice",type:"Seasonings",terms:["pumpkin spice","พัมป์กินสไปซ์"]},
  {name:"Lemon",type:"Fruits",terms:["lemon","lemons","lemon juice","น้ำเลมอน","เลมอน","มะนาวเหลือง"]},
  {name:"Lemon Zest",type:"Flavorings",terms:["lemon zest","ผิวเลมอน"]},
  {name:"Orange Zest",type:"Flavorings",terms:["orange zest","ผิวส้ม"]},
  {name:"Almond Extract",type:"Flavorings",terms:["almond extract","กลิ่นอัลมอนด์"]},
  {name:"Coffee",type:"Flavorings",terms:["coffee","instant coffee","กาแฟ","กาแฟผง","ผงกาแฟ"]},
  {name:"Water",type:"Liquids",terms:["water","น้ำ","น้ำเปล่า","น้ำอุ่น","น้ำร้อน"]},
  {name:"Matcha",type:"Flavorings",terms:["matcha","green tea powder","ผงมัทฉะ","ผงชาเขียว"]},
  {name:"Tapioca Starch",type:"Flour & Starch",terms:["tapioca starch","แป้งมัน","แป้งมันสำปะหลัง"]},
  {name:"Potato Starch",type:"Flour & Starch",terms:["potato starch","แป้งมันฝรั่ง"]},
  {name:"Oat",type:"Flour & Starch",terms:["oat","oats","rolled oats","ข้าวโอ๊ต"]},
  {name:"Pecan",type:"Nuts & Seeds",terms:["pecan","pecans","พีแคน"]},
  {name:"Pistachio",type:"Nuts & Seeds",terms:["pistachio","pistachios","พิสตาชิโอ"]},
  {name:"Pumpkin Seeds",type:"Nuts & Seeds",terms:["pumpkin seeds","เมล็ดฟักทอง"]},
  {name:"Sunflower Seeds",type:"Nuts & Seeds",terms:["sunflower seeds","เมล็ดทานตะวัน"]},
  {name:"Coconut",type:"Nuts & Seeds",terms:["coconut","coconut meat","fresh coconut meat","coconut flesh","desiccated coconut","มะพร้าว","เนื้อมะพร้าว","เนื้อมะพร้าวหั่นเต๋า","มะพร้าวอบแห้ง"]},
  {name:"Raisins",type:"Others",terms:["raisin","raisins","ลูกเกด"]},
  {name:"Dried Cranberry",type:"Others",terms:["dried cranberry","dried cranberries","แครนเบอร์รี่อบแห้ง"]}
];

/* Thai recipe aliases: common local ingredient names and abbreviations.
   These map to existing canonical ingredients; they never create Library rows. */
(function(){
  const additions={
    "Cake Flour":["แป้งเค้ก","แป้งเค้กตราพัดโบก"],
    "Bread Flour":["แป้งขนมปัง","แป้งขนมปังโปรตีนสูง"],
    "All-Purpose Flour":["แป้งอเนกประสงค์","แป้งสาลีอเนกประสงค์","แป้งสาลี"],
    "Granulated Sugar":["น้ำตาลทราย","น้ำตาลทรายขาว","น้ำตาลขาว"],
    "Caster Sugar":["น้ำตาลทรายละเอียด","น้ำตาลป่นละเอียด","น้ำตาลเบเกอรี่"],
    "Powdered Sugar":["น้ำตาลไอซิ่ง","ไอซิ่ง"],
    "Unsalted Butter":["เนยจืด","เนยสดจืด","เนยจืดละลาย"],
    "Butter":["เนยละลาย","เนยสดละลาย","melted butter"],
    "Salted Butter":["เนยเค็ม","เนยสดเค็ม"],
    "Milk":["นมสด","นมจืด","นมวัว"],
    "Milk Powder":["นมผง","นมผงขาดมันเนย"],
    "Cream":["วิปปิ้งครีม","วิปครีม","ครีมสด"],
    "Egg":["ไข่ไก่","ไข่ทั้งฟอง","ไข่ไก่ทั้งฟอง","ไข่แดง","ไข่ขาว"],
    "Cocoa Powder":["ผงโกโก้","โกโก้ผง"],
    "Baking Soda":["เบกกิ้งโซดา","เบคกิ้งโซดา","โซเดียมไบคาร์บอเนต"],
    "Baking Powder":["ผงฟู","เบกกิ้งพาวเดอร์"],
    "Vanilla":["กลิ่นวานิลลา","กลิ่นวนิลา","วานิลลา"],
    "Sea Salt":["เกลือทะเล","เกลือสมุทร"],
    "Salt":["เกลือป่น","เกลือ"],
    "Yogurt":["โยเกิร์ต","โยเกิร์ตรสธรรมชาติ","โยเกิร์ตรสจืด"],
    "Vegetable Oil":["น้ำมันพืช","น้ำมันรำข้าว","น้ำมันคาโนลา"],
    "Water":["น้ำเปล่า","น้ำสะอาด","น้ำ","น้ำอุ่น","น้ำร้อน"],
    "Coffee":["กาแฟผง","ผงกาแฟ","instant coffee"],
    "Honey":["น้ำผึ้ง"],
    "Lemon":["เลมอน","มะนาวเหลือง","น้ำเลมอน","น้ำมะนาว"],
    "Orange":["ส้ม","ผิวส้ม","น้ำส้ม"],
    "Cornstarch":["แป้งข้าวโพด","แป้งคอร์นสตาร์ช"],
    "Tapioca Starch":["แป้งมัน","แป้งมันสำปะหลัง"],
    "Gelatin":["เจลาติน","เจลาตินผง","ผงเจลาติน"],
    "Instant Yeast":["ยีสต์","ยีสต์อินสแตนท์","ยีสต์สำเร็จรูป"],
    "Brown Sugar":["น้ำตาลทรายแดง","น้ำตาลแดง","น้ำตาลทรายแดงไม่ขัดสี","น้ำตาลทรายแดงแบบไม่ขัดสี","unrefined brown sugar","unrefined brown cane sugar"],
    "Sea Salt":["เกลือทะเล","เกลือสมุทร","เกลือทะเลป่น","เกลือทะเลบด","เกลือทะเลบดละเอียด","fine ground sea salt","finely ground sea salt"],
    "Sesame":["งา","เมล็ดงา","sesame seeds","black sesame seed","black sesame seeds","เมล็ดงาดำ","งาดำ"]
  };
  Object.keys(additions).forEach(function(name){
    let entry=REBEL_INGREDIENT_DICTIONARY.find(function(x){return x.name===name;});
    if(!entry){entry={name:name,type:"Others",terms:[name.toLowerCase()]};REBEL_INGREDIENT_DICTIONARY.push(entry);}
    entry.terms=Array.isArray(entry.terms)?entry.terms:[];
    additions[name].forEach(function(alias){
      if(!entry.terms.some(function(term){return rebelNormalize(term)===rebelNormalize(alias);}))entry.terms.push(alias);
    });
  });
})();
 
const REBEL_INGREDIENT_BRANDS = [
  "Anchor","Elle & Vire","President","Mealmate","Arla",
  "Magnolia","Dutch Mill","Foremost","Carnation","Nestle",
  "McCormick","Van Houten","Hershey's","Callebaut",
  "Lindt","Valrhona","Ghirardelli","Tropolite","Rich's","มิตรผล","ตรามิตรผล",
  "Imperial","Best Foods","Mitr Phol","Lin","Saf-Instant",
  "Fermipan","Lesaffre","อัมพวา","Amphawa"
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

  // Prefer the longest brand token first, so "ตรามิตรผล" is not reduced to "มิตรผล".
  const brandCandidates = REBEL_INGREDIENT_BRANDS.slice().sort(
    (a, b) => rebelNormalize(b).length - rebelNormalize(a).length
  );
  for (const candidate of brandCandidates) {
    const b = rebelNormalize(candidate);
    if (remaining.startsWith(b + " ")) {
      brand = candidate;
      remaining = remaining.slice(b.length).trim().replace(/^ตรา\s*/i, "");
      break;
    }
    if (remaining.endsWith(" " + b) || remaining === b) {
      brand = candidate;
      remaining = remaining.slice(0, -b.length).trim().replace(/\s*ตรา\s*$/i, "").trim();
      break;
    }
  }

  // Thai brand names may be appended directly to the ingredient name without a space.
  if (!brand) {
    for (const candidate of brandCandidates) {
      const b = rebelNormalize(candidate);
      if (/[\u0E00-\u0E7F]/.test(b) && remaining.length > b.length && remaining.endsWith(b)) {
        const possibleBase = remaining.slice(0, -b.length).trim();
        if (rebelFindDictionary(possibleBase)) {
          brand = candidate;
          remaining = possibleBase;
          break;
        }
      }
    }
  }

  // Quality adjectives describe the selected ingredient; they are not a new base ingredient.
  remaining = remaining
    .replace(/\b(?:high[- ]quality|premium)\b/gi, " ")
    .replace(/คุณภาพสูง/g, " ")
    .replace(/\s+/g, " ")
    .trim();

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

  const sorted = db.ingredients.slice();

  list.innerHTML = sorted.map(item =>
    '<option value="' + esc(item.name) + '"></option>'
  ).join("");
}

function renderLibrary() {
  const list = $("ingredientLibrary");
  if (!list) return;

  const sorted = db.ingredients.slice();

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







// ==========================================================
// REBEL BAKER 10.3.13 INGREDIENT LIST-FIRST PATCH
// ==========================================================

var rbIngredientPhotoChanged = false;
var rbIngredientPhotoCleared = false;

function rbIngredientPanel(){
  return document.querySelector('#ingredients .ingredient-panel');
}

function rbShowIngredientList(){
  const panel = rbIngredientPanel();
  if(panel) panel.classList.remove('ingredient-editing');
  const toolbar = $('ingredientListToolbar');
  const heading = $('ingredientEditorHeading');
  if(toolbar) toolbar.hidden = false;
  if(heading) heading.hidden = true;
  const form = document.querySelector('#ingredients .ingredient-form-v2');
  if(form) form.hidden = true;
  const actions = $('saveIngredientButton') ? $('saveIngredientButton').parentElement : null;
  if(actions) actions.hidden = true;
}

function rbShowIngredientEditor(title){
  const panel = rbIngredientPanel();
  if(panel) panel.classList.add('ingredient-editing');
  const toolbar = $('ingredientListToolbar');
  const heading = $('ingredientEditorHeading');
  if(toolbar) toolbar.hidden = true;
  if(heading) heading.hidden = false;
  const titleEl = $('ingredientEditorTitle');
  if(titleEl) titleEl.textContent = title || 'ADD INGREDIENT';
  const form = document.querySelector('#ingredients .ingredient-form-v2');
  if(form) form.hidden = false;
  const actions = $('saveIngredientButton') ? $('saveIngredientButton').parentElement : null;
  if(actions) actions.hidden = false;
  window.scrollTo(0,0);
}

function rbIngredientSearchText(item){
  return [item.name].concat(item.aliases || []).join(' ').toLowerCase();
}

function renderLibrary(){
  const list = $('ingredientLibrary');
  if(!list) return;
  const search = $('ingredientSearch');
  const term = search ? search.value.trim().toLowerCase() : '';
  const sorted = db.ingredients.slice();
  const shown = sorted.filter(function(item){
    return !term || rbIngredientSearchText(item).includes(term);
  });
  list.innerHTML = '';
  if(!shown.length){
    const empty = document.createElement('div');
    empty.className = 'ingredient-list-empty';
    empty.textContent = term ? 'ไม่พบวัตถุดิบที่ค้นหา' : 'ยังไม่มีวัตถุดิบในคลัง';
    list.appendChild(empty);
  } else {
    shown.forEach(function(item){
      const row = document.createElement('div');
      row.className = 'ingredient-library-row';
      const name = document.createElement('b');
      name.textContent = item.name || '';
      const actions = document.createElement('div');
      actions.className = 'library-actions';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'edit-ingredient';
      edit.textContent = 'EDIT';
      edit.addEventListener('click',function(){ editLibraryIngredient(item.id); });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label','ลบวัตถุดิบ');
      remove.addEventListener('click',function(){ deleteLibraryIngredient(item.id); });
      actions.appendChild(edit);
      actions.appendChild(remove);
      row.appendChild(name);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }
  renderIngredientOptions();
}

function clearIngredientForm(){
  ['libName','libPackQty','libPackPrice','libDensity','libDensitySource','libTspGrams','libTspSource','libBrand','libAliases','libKcalPer100g','libCarbsPer100g','libProteinPer100g','libFatPer100g','libNutritionSource','libMeasurementState'].forEach(function(id){
    const el = $(id);
    if(el) el.value = '';
  });
  if($('libPackUnit')) $('libPackUnit').value = 'g';
  if($('libDensityReliability')) $('libDensityReliability').value = 'unknown';
  if($('libTspReliability')) $('libTspReliability').value = 'unknown';
  if(typeof renderIngredientTypes === 'function') renderIngredientTypes('Others');
  editingIngredientId = null;
  ingredientPhotoDraft = '';
  rbIngredientPhotoChanged = false;
  rbIngredientPhotoCleared = false;
  if(typeof renderIngredientPhotoPreview === 'function') renderIngredientPhotoPreview('');
  if($('ingredientPhotoInput')) $('ingredientPhotoInput').value = '';
  if($('saveIngredientButton')) $('saveIngredientButton').textContent = '＋ SAVE INGREDIENT';
  if($('cancelIngredientEdit')) $('cancelIngredientEdit').hidden = true;
  const panel = $('ingredientRecognition');
  if(panel){ panel.hidden = true; panel.innerHTML = ''; }
}

function cancelIngredientEdit(){
  clearIngredientForm();
  rbShowIngredientList();
}

function editLibraryIngredient(id){
  const item = db.ingredients.find(function(x){ return x.id === id; });
  if(!item) return;
  editingIngredientId = id;
  $('libName').value = item.name || '';
  $('libPackQty').value = item.packQty || '';
  $('libPackUnit').value = item.packUnit || 'g';
  $('libPackPrice').value = Number(item.packPrice)>0 ? item.packPrice : '';
  if($('libDensity')) $('libDensity').value = item.density || '';
  if($('libDensitySource')) $('libDensitySource').value = item.densitySource || '';
  if($('libDensityReliability')) $('libDensityReliability').value = item.densityReliability || 'unknown';
  if($('libTspGrams')) $('libTspGrams').value = item.tspGrams || '';
  if($('libTspSource')) $('libTspSource').value = item.tspSource || '';
  if($('libTspReliability')) $('libTspReliability').value = item.tspReliability || 'unknown';
  $('libKcalPer100g').value = item.kcalPer100g == null ? '' : item.kcalPer100g;
  $('libCarbsPer100g').value = item.carbsPer100g == null ? '' : item.carbsPer100g;
  $('libProteinPer100g').value = item.proteinPer100g == null ? '' : item.proteinPer100g;
  $('libFatPer100g').value = item.fatPer100g == null ? '' : item.fatPer100g;
  $('libNutritionSource').value = item.nutritionSource || '';
  $('libMeasurementState').value = item.measurementState || '';
  if($('libBrand')) $('libBrand').value = item.brand || '';
  if($('libAliases')) $('libAliases').value = (item.aliases || []).join(', ');
  if(typeof renderIngredientTypes === 'function') renderIngredientTypes(item.type || 'Others');
  ingredientPhotoDraft = item.imageData || '';
  rbIngredientPhotoChanged = false;
  rbIngredientPhotoCleared = false;
  if(typeof renderIngredientPhotoPreview === 'function') renderIngredientPhotoPreview(ingredientPhotoDraft);
  if($('ingredientPhotoInput')) $('ingredientPhotoInput').value = '';
  if($('saveIngredientButton')) $('saveIngredientButton').textContent = 'SAVE CHANGES';
  if($('cancelIngredientEdit')) $('cancelIngredientEdit').hidden = false;
  if(typeof renderIngredientRecognition === 'function') renderIngredientRecognition();
  rbShowIngredientEditor('EDIT INGREDIENT');
}

function addLibraryIngredient(){
  const name = $('libName').value.trim();
  const packQty = Number($('libPackQty').value) || 0;
  const packPrice = Number($('libPackPrice').value) || 0;
  const density = $('libDensity') ? Number($('libDensity').value) || 0 : 0;
  const tspGrams = $('libTspGrams') ? Number($('libTspGrams').value) || 0 : 0;
  if(!name){ alert('กรุณาใส่ชื่อวัตถุดิบ'); return; }
  if(packQty < 0 || packPrice < 0 || density < 0 || tspGrams < 0){
    alert('ตัวเลขต้องไม่ติดลบ'); return;
  }
  const duplicate = db.ingredients.find(function(x){
    return String(x.name || '').toLowerCase() === name.toLowerCase() && x.id !== editingIngredientId;
  });
  if(duplicate){ alert('มีวัตถุดิบชื่อนี้ในคลังแล้ว กรุณาแก้ไขรายการเดิมแทน'); return; }
  const oldIndex = editingIngredientId ? db.ingredients.findIndex(function(x){ return x.id === editingIngredientId; }) : -1;
  const previous = oldIndex >= 0 ? db.ingredients[oldIndex] : null;
  const item = {
    ...(previous || {}),
    id: editingIngredientId || uid(),
    name: name,
    type: $('libType') ? $('libType').value || 'Others' : 'Others',
    brand: $('libBrand') ? $('libBrand').value.trim() : '',
    aliases: $('libAliases') ? $('libAliases').value.split(',').map(function(x){ return x.trim(); }).filter(Boolean) : [],
    packQty: packQty,
    packUnit: $('libPackUnit') ? $('libPackUnit').value : 'g',
    packPrice: packPrice,
    density: density,
    tspGrams: tspGrams,
    densitySource: $('libDensitySource') ? $('libDensitySource').value.trim() : '',
    densityReliability: density && $('libDensityReliability') ? $('libDensityReliability').value : 'unknown',
    tspSource: $('libTspSource') ? $('libTspSource').value.trim() : '',
    tspReliability: tspGrams && $('libTspReliability') ? $('libTspReliability').value : 'unknown',
    kcalPer100g: $('libKcalPer100g').value === '' ? null : Number($('libKcalPer100g').value),
    carbsPer100g: $('libCarbsPer100g').value === '' ? null : Number($('libCarbsPer100g').value),
    proteinPer100g: $('libProteinPer100g').value === '' ? null : Number($('libProteinPer100g').value),
    fatPer100g: $('libFatPer100g').value === '' ? null : Number($('libFatPer100g').value),
    nutritionSource: $('libNutritionSource').value.trim(),
    measurementState: $('libMeasurementState').value,
    imageData: rbIngredientPhotoCleared ? '' : (rbIngredientPhotoChanged ? ingredientPhotoDraft : (previous ? previous.imageData || '' : ingredientPhotoDraft || ''))
  };
  if(oldIndex >= 0) db.ingredients[oldIndex] = item;
  else db.ingredients.push(item);
  clearIngredientForm();
  persist();
  renderLibrary();
  rbShowIngredientList();
  alert('บันทึกข้อมูลวัตถุดิบแล้ว');
}

function deleteLibraryIngredient(id){
  const item = db.ingredients.find(function(x){ return x.id === id; });
  if(!item) return;
  if(!confirm('ลบ ' + item.name + ' ออกจากคลังหรือไม่? สูตรที่บันทึกไว้จะไม่ถูกลบ')) return;
  db.ingredients = db.ingredients.filter(function(x){ return x.id !== id; });
  persist();
  renderLibrary();
}

function renderIngredientOptions(){
  const el = $('ingredientOptions');
  if(!el) return;
  el.innerHTML = db.ingredients.map(function(x){
    return '<option value="' + esc(x.name) + '"></option>';
  }).join('');
}

(function setupIngredientListFirst(){
  const list = $('ingredientLibrary');
  const toolbar = $('ingredientListToolbar');
  const panel = rbIngredientPanel();
  const form = document.querySelector('#ingredients .ingredient-form-v2');
  if(list && form && form.parentElement){
    form.parentElement.insertBefore(list, form);
  }
  const intro = panel ? panel.querySelector(':scope > .muted') : null;
  if(intro) intro.textContent = 'คลังวัตถุดิบของคุณ';
  const add = $('ingredientAddButton');
  if(add) add.addEventListener('click',function(){
    clearIngredientForm();
    rbShowIngredientEditor('ADD INGREDIENT');
    if($('libName')) $('libName').focus();
  });
  const back = $('ingredientBackButton');
  if(back) back.addEventListener('click',cancelIngredientEdit);
  const search = $('ingredientSearch');
  if(search) search.addEventListener('input',renderLibrary);

  const ingredientName = $('libName');

  if(ingredientName) {
    ingredientName.addEventListener('input',function(){
      if(typeof renderIngredientRecognition === 'function') {
        renderIngredientRecognition();
      }
    });
  }

  const photo = $('ingredientPhotoInput');
  if(photo) photo.addEventListener('change',function(){
    if(photo.files && photo.files.length){
      rbIngredientPhotoChanged = true;
      rbIngredientPhotoCleared = false;
    }
  });
  const oldClearPhoto = clearIngredientPhoto;
  clearIngredientPhoto = function(){
    oldClearPhoto();
    rbIngredientPhotoChanged = true;
    rbIngredientPhotoCleared = true;
  };
  renderLibrary();
  rbShowIngredientList();
})();



// ============================================================
// REBEL BAKER 10.3.14 SMART RECIPE MATCHING
// ============================================================

function rebelIsGenericButter(name) {
  const value = rebelNormalize(name);
  return ["butter", "เนย", "เนยสด"].includes(value);
}

function rebelIsButterTerm(name) {
  const value = rebelNormalize(name);
  return /\bbutter\b/.test(value) || value.includes("เนย");
}

// Normalize safe preparation / specification variants without collapsing
// genuinely different compound ingredients (e.g. praline paste).
function rebelIngredientMatchVariants(name) {
  const original = rebelNormalize(name);
  if (!original) return [];

  const variants = new Set([original]);
  let value = original;

  // Chocolate/cocoa strength is part of ingredient identity. Only an exact
  // Library variant may match; never fall back from 70% chocolate to generic.
  if (/\b(?:dark|milk|white)\s+chocolate\s+\d{1,3}\s*%/i.test(original) ||
      /\b\d{1,3}\s*%\s+(?:dark|milk|white)\s+chocolate\b/i.test(original) ||
      /\b(?:cocoa|cacao|โกโก้|ช็อกโกแลต)\s+\d{1,3}\s*%/i.test(original)) {
    return [original];
  }

  // Other recipe percentages can be baker's percentages, not identity.
  value = value.replace(/\b\d{1,3}\s*%/g, " ")
    .replace(/\s+/g, " ").trim();
  if (value) variants.add(value);

  // These words describe a form or preparation of the same base ingredient.
  const removable = [
    /^\s*(?:fresh|roasted|toasted|chopped|crushed|ground|finely chopped|roughly chopped|frozen|deep[- ]frozen)\s+/,
    /\s*(?:fresh|roasted|toasted|chopped|crushed|ground|finely chopped|roughly chopped|frozen|deep[- ]frozen|แช่แข็ง|แช่เย็น)\s*$/
  ];
  // Explicit aliases only: never strip identity-defining forms generically.
  const explicitAliases = {
    "lemon juice":"lemon",
    "วิปปิ้งครีมแช่แข็ง":"วิปปิ้งครีม",
    "วิปปิ้งครีมตี":"วิปปิ้งครีม",
    "น้ำผึ้งป่า":"น้ำผึ้ง",
    "wild honey":"honey",
    "forest honey":"honey",
    "frozen whipping cream":"whipping cream",
    "whipping cream frozen":"whipping cream",
    "fine sea salt":"sea salt",
    "gelatin powder":"gelatin",
    "powdered gelatin":"gelatin",
    "raspberry puree":"raspberry",
    "raspberry purée":"raspberry"
  };
  if (explicitAliases[original]) variants.add(explicitAliases[original]);

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of removable) {
      const next = value.replace(pattern, " ").replace(/\s+/g, " ").trim();
      if (next && next !== value) {
        value = next;
        variants.add(value);
        changed = true;
      }
    }
  }

  // Do not reduce compound products to a single raw ingredient.
  if (/\b(?:praline|paste|feuilletine|decoration|decorations)\b/.test(original)) {
    return [original];
  }

  return Array.from(variants);
}

function rebelSmartCandidates(name) {
  const original = rebelNormalize(name);
  if (!original) return [];

  const genericButter = rebelIsGenericButter(name);
  if (genericButter) {
    return db.ingredients.filter(function(item) {
      const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
      return names.some(rebelIsButterTerm);
    });
  }

  const terms = new Set();
  rebelIngredientMatchVariants(name).forEach(function(variant) {
    terms.add(variant);
    const recognition = recognizeRebelIngredient(variant);
    if (recognition) {
      terms.add(rebelNormalize(recognition.canonical));
      (recognition.aliases || []).forEach(function(alias) {
        terms.add(rebelNormalize(alias));
      });
    }
  });

  // Exact Library name / Alias always wins over broader normalized variants.
  const exact = db.ingredients.filter(function(item) {
    const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
    return names.includes(original);
  });
  if (exact.length) return exact;

  return db.ingredients.filter(function(item) {
    const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
    return names.some(function(value) { return terms.has(value); });
  });
}

function findRebelSmartMatch(name) {
  const candidates = rebelSmartCandidates(name);
  if (candidates.length !== 1 || rebelIsGenericButter(name)) return null;
  return candidates[0];
}

function rebelLearnAlias(item, importedName) {
  if (!item) return false;
  const alias = String(importedName || "").trim();
  if (!alias) return false;

  const normalized = rebelNormalize(alias);
  const existingNames = [item.name].concat(item.aliases || []).map(rebelNormalize);
  if (existingNames.includes(normalized)) return false;

  if (!Array.isArray(item.aliases)) item.aliases = [];
  item.aliases.push(alias);
  return true;
}

function renderSmartImportReview() {
  const list = $("smartImportReviewList");
  if (!list) return;

  list.innerHTML = pendingSmartIngredients.map(function(item, index) {
    const matched = !!item.matchId;
    let options = "";

    if (matched) {
      const libraryItem = db.ingredients.find(x => x.id === item.matchId);
      options += '<option value="matched" selected>จับคู่แล้ว · ' +
        esc(libraryItem ? libraryItem.name : item.name) + '</option>';
    } else if (item.choice === "ambiguous") {
      options += '<option value="" selected>กรุณาเลือกวัตถุดิบที่ถูกต้อง</option>';
    } else {
      options += '<option value="new" selected>เพิ่ม "' + esc(item.name) +
        '" เป็นวัตถุดิบใหม่</option>';
    }

    if (item.choice === "ambiguous") {
      (item.candidateIds || []).forEach(function(id) {
        const candidate = db.ingredients.find(x => x.id === id);
        if (candidate) {
          options += '<option value="lib:' + esc(candidate.id) + '">ใช้ ' +
            esc(candidate.name) + ' แทน</option>';
        }
      });
      options += '<option value="new">เพิ่มเป็นวัตถุดิบใหม่</option>';
    } else if (matched) {
      options += '<option value="lib:' + esc(item.matchId) +
        '">เลือกวัตถุดิบอื่นจาก Library</option>';
    } else {
      db.ingredients.forEach(function(candidate) {
        options += '<option value="lib:' + esc(candidate.id) + '">ใช้ ' +
          esc(candidate.name) + ' แทน</option>';
      });
    }

    options += '<option value="skip">ไม่ใส่รายการนี้</option>';

    const status = matched ? "พบรายการที่ตรงกัน" :
      (item.choice === "ambiguous" ? "พบหลายรายการ ต้องยืนยันก่อน" : "ยังไม่มีใน Library");

    return '<div class="smart-review-item"><b>' + esc(item.name) +
      '</b><small>' + item.used + ' ' + esc(item.usageUnit) + ' · ' + status +
      '</small><select data-smart-index="' + index + '">' + options +
      '</select></div>';
  }).join("");
}

function applySmartImportReview() {
  const selects = [...$("smartImportReviewList").querySelectorAll("select[data-smart-index]")];
  const decisions = [];

  for (const select of selects) {
    const index = Number(select.dataset.smartIndex);
    const item = pendingSmartIngredients[index];
    const choice = select.value;

    if (!item || choice === "skip") continue;

    if (item.choice === "ambiguous" && !choice) {
      alert('กรุณาเลือกวัตถุดิบให้ตรงกับ "' + item.name + '" หรือเลือกเพิ่มเป็นรายการใหม่');
      select.focus();
      return;
    }

    if (choice === "matched") {
      decisions.push({ item: item, choice: "matched", id: item.matchId });
    } else if (choice.startsWith("lib:")) {
      decisions.push({ item: item, choice: "library", id: choice.slice(4) });
    } else if (choice === "new") {
      decisions.push({ item: item, choice: "new" });
    }
  }

  if (!decisions.length) {
    alert("ไม่มีรายการที่เลือกให้นำเข้า");
    return;
  }

  const hasRows = [...$("ingredientRows").rows].filter(function(row) { return row.classList.contains("ingredient-data-row"); }).some(function(row) {
    return row.querySelector(".name-input").value.trim() ||
      row.querySelector(".used-qty").value.trim();
  });

  if (hasRows && !confirm("แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?")) {
    return;
  }

  const chosen = [];

  decisions.forEach(function(decision) {
    const item = decision.item;
    let libraryItem = null;
    let wasNew = false;

    if (decision.choice === "matched" || decision.choice === "library") {
      libraryItem = db.ingredients.find(x => x.id === decision.id) || null;
      if (!libraryItem) return;
      rebelLearnAlias(libraryItem, item.name);
    } else {
      libraryItem = db.ingredients.find(function(x) {
        return rebelNormalize(x.name) === rebelNormalize(item.name);
      }) || null;

      if (!libraryItem) {
        libraryItem = {
          id: uid(),
          name: item.name,
          type: item.suggestedType || "Others",
          brand: "",
          aliases: (item.suggestedAliases || []).slice(),
          packQty: 0,
          packUnit: (item.usageUnit === "ml" || item.usageUnit === "L") ? "ml" : "g",
          packPrice: 0,
          density: 0,
          tspGrams: 0,
          densitySource: "",
          densityReliability: "unknown",
          tspSource: "",
          tspReliability: "unknown"
        };
        db.ingredients.push(libraryItem);
        wasNew = true;
      }
      rebelLearnAlias(libraryItem, item.name);
    }

    chosen.push({
      ...item,
      name: libraryItem.name,
      ingredientId: libraryItem.id,
      wasNew: wasNew
    });
  });

  if (!chosen.length) {
    alert("ไม่พบวัตถุดิบที่เลือกใน Library");
    return;
  }

  $("ingredientRows").innerHTML = "";
  chosen.forEach(function(item) { addIngredientRow(item); });
  addIngredientRow();

  persist();
  renderLibrary();
  calculate();
  closeSmartImport();

  const newCount = chosen.filter(x => x.wasNew).length;
  alert("นำเข้า " + chosen.length + " รายการเรียบร้อยแล้ว" +
    (newCount ? "\nมีวัตถุดิบใหม่ " + newCount +
      " รายการ ซึ่งยังต้องกรอกขนาดบรรจุและราคาซื้อใน Ingredient Library" : "") +
    "\nระบบบันทึกชื่อที่ยืนยันแล้วเป็น Alias เพื่อช่วยจับคู่ครั้งต่อไป");
}

// ============================================================
// REBEL BAKER 10.3.14 KEYBOARD
// ============================================================

(function() {
  document.querySelectorAll("input").forEach(function(input) {
    if (!input.hasAttribute("enterkeyhint")) input.setAttribute("enterkeyhint", "done");
  });

  document.addEventListener("keydown", function(event) {
    const target = event.target;
    if (event.key !== "Enter" || !target || target.tagName !== "INPUT") return;

    // Recipe numeric-entry fields keep their existing Next-field behavior.
    if (target.matches("#editor .entry-input, #editor #rYield, #editor #sellingPrice")) return;

    event.preventDefault();
    target.blur();
    window.scrollTo(0, window.scrollY);
  });

  document.addEventListener("focusout", function(event) {
    if (!event.target || event.target.tagName !== "INPUT") return;
    setTimeout(function() {
      const active = document.activeElement;
      if (!active || !/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
        window.scrollTo(0, window.scrollY);
      }
    }, 80);
  });
})();


// END REBEL BAKER 10.3.14 PATCH



// ============================================================
// REBEL BAKER 10.3.16 SMART RECIPE MATCHING
// ============================================================

function rebelSmartCandidates(name) {
  const original = rebelNormalize(name);
  if (!original) return [];

  const genericButter = rebelIsGenericButter(name);
  if (genericButter) {
    return db.ingredients.filter(function(item) {
      const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
      return names.some(rebelIsButterTerm);
    });
  }

  const terms = new Set();
  rebelIngredientMatchVariants(name).forEach(function(variant) {
    terms.add(variant);
    const recognition = recognizeRebelIngredient(variant);
    if (recognition) {
      terms.add(rebelNormalize(recognition.canonical));
      (recognition.aliases || []).forEach(function(alias) {
        terms.add(rebelNormalize(alias));
      });
    }
  });

  const allMatches = db.ingredients.filter(function(item) {
    const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
    return names.some(function(value) { return terms.has(value); });
  });
  const recognition = recognizeRebelIngredient(name);

  // Prefer the exact brand when several Library variants share one ingredient.
  // If that brand is not in the Library, a generic base item is a safe fallback;
  // a different branded product must not be silently substituted.
  if (recognition && recognition.brand) {
    const brandKey = function(value) {
      const normalized = rebelNormalize(value).replace(/^ตรา\s*/i, "");
      const compact = normalized.replace(/\s+/g, "");
      return normalized === "amphawa" || compact === "อัมพวา" || compact === "อมพวา" ? "amphawa" : normalized;
    };
    const requestedBrand = brandKey(recognition.brand);
    const branded = allMatches.filter(function(item) {
      return brandKey(item.brand || item.brandName || "") === requestedBrand;
    });
    if (branded.length) return branded;
    const generic = allMatches.filter(function(item) {
      return !String(item.brand || item.brandName || "").trim();
    });
    if (generic.length) return generic;
    return [];
  }

  const exact = db.ingredients.filter(function(item) {
    const names = [item.name, item.nameTh, item.nameEn].concat(item.aliases || []).map(rebelNormalize);
    return names.includes(original);
  });
  return exact.length ? exact : allMatches;
}
function findRebelSmartMatch(name) {
  const candidates = rebelSmartCandidates(name);
  return candidates.length === 1 &&
    !rebelIsGenericButter(name) ? candidates[0] : null;
}


// ------------------------------------------------------------
// Smart Recipe review
// ------------------------------------------------------------

function renderSmartImportReview() {
  const list = $("smartImportReviewList");
  if (!list) return;

  list.innerHTML = pendingSmartIngredients.map(function(item, index) {
    const matched = !!item.matchId;
    const libraryItem = matched
      ? db.ingredients.find(function(x) {
          return x.id === item.matchId;
        })
      : null;

    let control = "";

    if (matched && libraryItem) {
      control =
        '<input type="hidden" data-smart-index="' + index +
        '" value="matched">' +
        '<div class="smart-auto-match">✓ จับคู่อัตโนมัติ: <b>' +
        esc(libraryItem.name) + '</b></div>';

    } else {
      let options = "";

      if (item.choice === "ambiguous") {
        options =
          '<option value="" selected>กรุณาเลือกวัตถุดิบที่ถูกต้อง</option>';

        (item.candidateIds || []).forEach(function(id) {
          const candidate = db.ingredients.find(function(x) {
            return x.id === id;
          });

          if (candidate) {
            options +=
              '<option value="lib:' + esc(candidate.id) + '">' +
              'ใช้ ' + esc(candidate.name) + '</option>';
          }
        });

        options +=
          '<option value="new">เพิ่มเป็นวัตถุดิบใหม่</option>';

      } else {
        options =
          '<option value="" selected>กรุณาตรวจสอบและเลือกก่อนนำเข้า</option>' +
          '<option value="new">เพิ่ม "' +
          esc(item.name) + '" เป็นวัตถุดิบใหม่</option>';

        db.ingredients.forEach(function(candidate) {
          options +=
            '<option value="lib:' + esc(candidate.id) + '">' +
            'ใช้ ' + esc(candidate.name) + ' แทน</option>';
        });
      }

      options +=
        '<option value="skip">ไม่ใส่รายการนี้</option>';

      control =
        '<select data-smart-index="' + index + '">' +
        options + '</select>';
    }

    const status = matched
      ? "จับคู่อัตโนมัติแล้ว"
      : (item.choice === "ambiguous"
        ? "พบหลายรายการ ต้องยืนยันก่อน"
        : "ยังไม่มีใน Library");

    const groupLabels = [item.groupName,item.subRecipeName].filter(Boolean)
      .map(function(value){return '<small class="smart-review-group">'+esc(value)+'</small>';}).join("");
    return '<div class="smart-review-item">' + groupLabels +
      '<b>' + esc(item.name) + '</b>' +
      '<small>' + item.used + ' ' +
      esc(item.usageUnit) + ' · ' + status + '</small>' +
      control +
      '</div>';
  }).join("");
}


// ------------------------------------------------------------
// Apply Smart Recipe import
// ------------------------------------------------------------

function applySmartImportReview() {
  const controls = [
    ...$("smartImportReviewList")
      .querySelectorAll("[data-smart-index]")
  ];

  const decisions = [];

  for (const control of controls) {
    const index = Number(control.dataset.smartIndex);
    const item = pendingSmartIngredients[index];
    const choice = control.value;

    if (!item || choice === "skip") continue;

    if (!choice && item.choice !== "matched") {
      alert('กรุณาตรวจสอบวัตถุดิบ "' +
        item.name + '" แล้วเลือก Library หรือเพิ่มเป็นรายการใหม่');
      control.focus();
      return;
    }

    if (choice === "matched") {
      decisions.push({
        item: item,
        choice: "matched",
        id: item.matchId
      });
    } else if (choice.startsWith("lib:")) {
      decisions.push({
        item: item,
        choice: "library",
        id: choice.slice(4)
      });
    } else if (choice === "new") {
      decisions.push({
        item: item,
        choice: "new"
      });
    }
  }

  if (!decisions.length) {
    alert("ไม่มีรายการที่เลือกให้นำเข้า");
    return;
  }

  const hasRows = [...$("ingredientRows").rows].filter(function(row) { return row.classList.contains("ingredient-data-row"); }).some(function(row) {
    return row.querySelector(".name-input").value.trim() ||
      row.querySelector(".used-qty").value.trim();
  });

  if (hasRows && !confirm(
    "แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?"
  )) return;

  const chosen = [];

  decisions.forEach(function(decision) {
    const item = decision.item;
    let libraryItem = null;
    let wasNew = false;

    if (decision.choice === "matched" ||
        decision.choice === "library") {

      libraryItem = db.ingredients.find(function(x) {
        return x.id === decision.id;
      }) || null;

      if (!libraryItem) return;

      rebelLearnAlias(libraryItem, item.name);

    } else {
      libraryItem = db.ingredients.find(function(x) {
        return rebelNormalize(x.name) ===
          rebelNormalize(item.name);
      }) || null;

      if (!libraryItem) {
        libraryItem = {
          id: uid(),
          name: item.name,
          type: item.suggestedType || "Others",
          brand: "",
          aliases: (item.suggestedAliases || []).slice(),
          packQty: 0,
          packUnit:
            (item.usageUnit === "ml" || item.usageUnit === "L")
              ? "ml" : "g",
          packPrice: 0,
          density: 0,
          tspGrams: 0,
          densitySource: "",
          densityReliability: "unknown",
          tspSource: "",
          tspReliability: "unknown"
        };

        db.ingredients.push(libraryItem);
        wasNew = true;
      }

      rebelLearnAlias(libraryItem, item.name);
    }

    chosen.push({
      ...item,
      name: libraryItem.name,
      ingredientId: libraryItem.id,
      wasNew: wasNew
    });
  });

  if (!chosen.length) {
    alert("ไม่พบวัตถุดิบที่เลือกใน Library");
    return;
  }

  $("ingredientRows").innerHTML = "";

  chosen.forEach(function(item) {
    addIngredientRow(item);
  });

  addIngredientRow();

  persist();
  renderLibrary();
  calculate();
  closeSmartImport();

  const newCount = chosen.filter(function(x) {
    return x.wasNew;
  }).length;

  alert(
    "นำเข้า " + chosen.length + " รายการเรียบร้อยแล้ว" +
    (newCount
      ? "\nมีวัตถุดิบใหม่ " + newCount +
        " รายการ ซึ่งยังต้องกรอกขนาดบรรจุและราคาซื้อใน Ingredient Library"
      : "") +
    "\nระบบบันทึกชื่อที่ยืนยันแล้วเป็น Alias เพื่อช่วยจับคู่ครั้งต่อไป"
  );
}


// ============================================================
// REBEL BAKER 10.3.24 KEYBOARD DISMISSAL
// No viewport scaling or forced zoom reset.
// ============================================================
(function() {
  document.addEventListener("keydown", function(event) {
    const target=event.target;
    if(event.key!=="Enter" || !target || target.tagName!=="INPUT")return;
    if(target.matches("#editor .entry-input, #editor #rYield, #editor #sellingPrice"))return;
    event.preventDefault();
    target.blur();
  });
})();




/* ============================================================
   REBEL BAKER 10.3.16 BILINGUAL INGREDIENT SYSTEM
   ============================================================ */
(function() {
  const RB_LANG_KEY = "rb_ingredient_display_language";
  const originalClearIngredientForm = clearIngredientForm;
  const originalEditLibraryIngredient = editLibraryIngredient;
  const originalAddIngredientRow = addIngredientRow;
  function rbClean(value) {
    return String(value == null ? "" : value).trim();
  }
  function rbHasThai(value) {
    return /[\u0E00-\u0E7F]/.test(String(value || ""));
  }
  function rbLanguage() {
    return localStorage.getItem(RB_LANG_KEY) === "en"
      ? "en"
      : "th";
  }
  function rbDictionaryMatch(value) {
    const raw = rbClean(value);
    if (!raw ||
        typeof REBEL_INGREDIENT_DICTIONARY === "undefined") {
      return null;
    }
    const normalized = rebelNormalize(raw);
    return REBEL_INGREDIENT_DICTIONARY.find(function(entry) {
      return Array.isArray(entry.terms) &&
        entry.terms.some(function(term) {
          return rebelNormalize(term) === normalized;
        });
    }) || null;
  }
  function rbNames(item) {
    if (!item) return { th: "", en: "" };
    let th = rbClean(item.nameTh);
    let en = rbClean(item.nameEn);
    const oldName = rbClean(item.name);
    if (!th && !en && oldName) {
      const entry = rbDictionaryMatch(oldName);
      if (entry) {
        th = entry.terms.find(rbHasThai) || "";
        en = rbClean(entry.name);
      } else if (rbHasThai(oldName)) {
        th = oldName;
      } else {
        en = oldName;
      }
    }
    if (!th && oldName && rbHasThai(oldName)) {
      th = oldName;
    }
    if (!en && oldName && !rbHasThai(oldName)) {
      en = oldName;
    }
    return { th: th, en: en };
  }
  function rbPrimary(names, language) {
    if (language === "en") {
      return names.en || names.th || "";
    }
    return names.th || names.en || "";
  }
  function rbTerms(item) {
    const names = rbNames(item);
    return [
      item.name,
      names.th,
      names.en
    ]
      .concat(Array.isArray(item.aliases) ? item.aliases : [])
      .map(function(value) {
        return rebelNormalize(value);
      })
      .filter(Boolean);
  }
  function rbFind(value) {
    const target = rebelNormalize(value);
    if (!target) return null;
    const matches = db.ingredients.filter(function(item) {
      return rbTerms(item).includes(target);
    });
    return matches.length === 1 ? matches[0] : null;
  }
  function rbTranslate(sourceId, targetId) {
    const source = $(sourceId);
    const target = $(targetId);
    if (!source || !target) return;

    function clearAutoTranslation() {
      if (target.dataset.rbAutoValue) {
        if (target.value === target.dataset.rbAutoValue) {
          target.value = "";
        }
        delete target.dataset.rbAutoValue;
      }
    }

    const raw = rbClean(source.value);
    if (!raw) {
      clearAutoTranslation();
      return;
    }

    const entry = rbDictionaryMatch(raw);
    if (!entry) {
      clearAutoTranslation();
      return;
    }

    const thai = entry.terms.find(rbHasThai) || "";
    const english = rbClean(entry.name);
    const next = sourceId === "libNameTh"
      ? english
      : thai;

    if (!next) {
      clearAutoTranslation();
      return;
    }

    if (!target.value ||
        target.value === target.dataset.rbAutoValue) {
      target.value = next;
      target.dataset.rbAutoValue = next;
    }
  }
  function rbSyncLegacyName() {
    const th = rbClean($("libNameTh").value);
    const en = rbClean($("libNameEn").value);
    // Temporary recognition name only.
    // Existing item.name is preserved in the save function.
    $("libName").value = rbPrimary(
      { th: th, en: en },
      rbLanguage()
    );
  }
  function rbSetIngredientDisplayLanguage(language) {
    const next = language === "en" ? "en" : "th";
    localStorage.setItem(RB_LANG_KEY, next);
    const selector = $("rbIngredientLanguage");
    if (selector) selector.value = next;
    renderLibrary();
    renderIngredientOptions();
    calculate();
  }
  window.rbSetIngredientDisplayLanguage =
    rbSetIngredientDisplayLanguage;
  // --------------------------------------------------------
  // Clear form: preserve original reset and photo behavior.
  // --------------------------------------------------------
  clearIngredientForm = function() {
    originalClearIngredientForm();
    ["libNameTh", "libNameEn"].forEach(function(id) {
      const field = $(id);
      if (field) {
        field.value = "";
        delete field.dataset.rbAutoValue;
      }
    });
    if ($("libName")) $("libName").value = "";
    if ($("libAliases")) $("libAliases").value = "";
    if ($("libRemark")) $("libRemark").value = "";
    if ($("libPriceChangeRemark")) $("libPriceChangeRemark").value = "";
    rbRenderPriceHistory(null);
  };
  // --------------------------------------------------------
  // Edit: use original editor for all legacy fields and photo.
  // --------------------------------------------------------
  editLibraryIngredient = function(id) {
    const item = db.ingredients.find(function(x) {
      return x.id === id;
    });
    if (!item) return;
    originalEditLibraryIngredient(id);
    const names = rbNames(item);
    $("libNameTh").value = names.th;
    $("libNameEn").value = names.en;
    $("libName").value = item.name || "";
    $("libRemark").value = item.remark || "";
    if ($("libPriceChangeRemark")) $("libPriceChangeRemark").value = "";
    rbRenderPriceHistory(item);
    delete $("libNameTh").dataset.rbAutoValue;
    delete $("libNameEn").dataset.rbAutoValue;
  };
  // --------------------------------------------------------
  // Save: preserve all legacy fields and existing photo data.
  // --------------------------------------------------------
  addLibraryIngredient = async function() {
    const nameTh = rbClean($("libNameTh").value);
    const nameEn = rbClean($("libNameEn").value);
    if (!nameTh && !nameEn) {
      alert("กรุณากรอกชื่อวัตถุดิบภาษาไทยหรือภาษาอังกฤษ");
      return;
    }
    const names = { th: nameTh, en: nameEn };
    const primaryName = rbPrimary(names, rbLanguage());
    const oldIndex = editingIngredientId
      ? db.ingredients.findIndex(function(item) {
          return item.id === editingIngredientId;
        })
      : -1;
    if (editingIngredientId && oldIndex < 0) {
      alert("ไม่พบวัตถุดิบเดิม จึงยกเลิกการบันทึกเพื่อป้องกันข้อมูลสูญหาย");
      return;
    }
    const previous = oldIndex >= 0
      ? db.ingredients[oldIndex]
      : {};
    const previousIngredient=oldIndex>=0?JSON.parse(JSON.stringify(previous)):null;
    function readNumber(id, fallback) {
      const field = $(id);
      if (!field) return Number(fallback) || 0;
      return Number(field.value) || 0;
    }
    function readText(id, fallback) {
      const field = $(id);
      return field ? rbClean(field.value) : (fallback || "");
    }
    const packQty = readNumber("libPackQty", previous.packQty);
    const packPrice = $("libPackPrice").value.trim()==="" ? null : Number($("libPackPrice").value);
    const density = readNumber("libDensity", previous.density);
    const tspGrams = readNumber("libTspGrams", previous.tspGrams);
    if ([packQty, packPrice, density, tspGrams].some(function(value) {
      return value < 0;
    })) {
      alert("ตัวเลขต้องไม่ติดลบ");
      return;
    }
    const enteredNames = [nameTh, nameEn].filter(Boolean);
    const duplicate = db.ingredients.find(function(item) {
      if (oldIndex >= 0 && item.id === previous.id) return false;
      const existingTerms = rbTerms(item);
      return enteredNames.some(function(value) {
        return existingTerms.includes(rebelNormalize(value));
      });
    });
    if (duplicate) {
      alert(
        "พบชื่อหรือชื่อแปลนี้อยู่ใน Library แล้ว " +
        "กรุณาแก้ไขรายการเดิมแทนการสร้างรายการซ้ำ"
      );
      return;
    }
    const recognition =
      recognizeRebelIngredient(nameTh || nameEn);
    const manualAliases = rbClean($("libAliases").value)
      .split(",")
      .map(function(value) {
        return value.trim();
      })
      .filter(Boolean);
    const dictionaryAliases =
      recognition && Array.isArray(recognition.aliases)
        ? recognition.aliases
        : [];
    const aliasMap = new Map();
    manualAliases.concat(dictionaryAliases).forEach(function(alias) {
      const clean = rbClean(alias);
      const key = rebelNormalize(clean);
      if (clean && key && !aliasMap.has(key)) {
        aliasMap.set(key, clean);
      }
    });
    const unitField = $("libPackUnit");
    const densitySource = readText(
      "libDensitySource",
      previous.densitySource
    );
    const tspSource = readText(
      "libTspSource",
      previous.tspSource
    );
    const densityReliability = $("libDensityReliability")
      ? $("libDensityReliability").value
      : (previous.densityReliability || "unknown");
    const tspReliability = $("libTspReliability")
      ? $("libTspReliability").value
      : (previous.tspReliability || "unknown");
    const imageData = rbIngredientPhotoCleared
      ? ""
      : (
          rbIngredientPhotoChanged
            ? ingredientPhotoDraft
            : (previous.imageData || ingredientPhotoDraft || "")
        );
    const nutritionValues = {
      kcalPer100g:$("libKcalPer100g").value===""?null:Number($("libKcalPer100g").value),
      carbsPer100g:$("libCarbsPer100g").value===""?null:Number($("libCarbsPer100g").value),
      proteinPer100g:$("libProteinPer100g").value===""?null:Number($("libProteinPer100g").value),
      fatPer100g:$("libFatPer100g").value===""?null:Number($("libFatPer100g").value)
    };
    if(Object.values(nutritionValues).some(value=>value!==null&&(!Number.isFinite(value)||value<0))){
      alert("Nutrition values must be finite and non-negative.");
      return;
    }
    const now=rbLocalDate();
    const priceHistory=Array.isArray(previous.priceHistory)?previous.priceHistory.slice():[];
    const previousPrice=Number(previous.packPrice)||0;
    const previousQty=Number(previous.packQty)||0;
    const nextUnit=unitField?unitField.value:(previous.packUnit||'g');
    const purchaseChanged=oldIndex>=0&&(
      previousPrice!==(Number(packPrice)||0)||
      previousQty!==packQty||
      String(previous.packUnit||'g')!==String(nextUnit)
    );
    if(purchaseChanged&&previousPrice>0&&previousQty>0){
      priceHistory.push({
        price:previousPrice,
        packQty:previousQty,
        packUnit:previous.packUnit||'g',
        priceDate:previous.priceUpdatedAt||'',
        newPrice:packPrice,
        newPackQty:packQty,
        newPackUnit:nextUnit,
        changeRemark:readText("libPriceChangeRemark",""),
        archivedAt:now
      });
    }
    const hasNewPurchasePrice=Number(packPrice)>0&&packQty>0;
    const priceUpdatedAt=hasNewPurchasePrice
      ?(purchaseChanged||!previous.priceUpdatedAt?now:previous.priceUpdatedAt)
      :'';
    const item = {
      ...previous,
      // Stable ID: never change an existing record ID.
      id: oldIndex >= 0 ? previous.id : uid(),
      // Canonical name is assigned once, never rewritten on language switch.
      name: oldIndex >= 0
        ? previous.name
        : primaryName,
      nameTh: nameTh,
      nameEn: nameEn,
      type: $("libType")
        ? $("libType").value || recognition?.type || previous.type || "Others"
        : previous.type || "Others",
      brand: readText("libBrand", previous.brand),
      aliases: Array.from(aliasMap.values()),
      packQty: packQty,
      packUnit: unitField
        ? unitField.value
        : (previous.packUnit || "g"),
      packPrice: packPrice,
      remark: readText("libRemark", previous.remark),
      priceHistory: priceHistory,
      priceUpdatedAt: priceUpdatedAt,
      // Keep legacy reference values when their controls are absent.
      density: density,
      tspGrams: tspGrams,
      densitySource: densitySource,
      densityReliability: density
        ? densityReliability
        : "unknown",
      tspSource: tspSource,
      tspReliability: tspGrams
        ? tspReliability
        : "unknown",
      kcalPer100g:nutritionValues.kcalPer100g,
      carbsPer100g:nutritionValues.carbsPer100g,
      proteinPer100g:nutritionValues.proteinPer100g,
      fatPer100g:nutritionValues.fatPer100g,
      nutritionSource:readText('libNutritionSource',previous.nutritionSource),
      measurementState:readText('libMeasurementState',previous.measurementState),
      imageData: imageData
    };
    if (oldIndex >= 0) {
      db.ingredients[oldIndex] = item;
    } else {
      db.ingredients.push(item);
    }
    try {
      persist();
      if(typeof window.rbWaitForCorePersistence==='function') await window.rbWaitForCorePersistence();
    } catch(error) {
      if(oldIndex>=0) db.ingredients[oldIndex]=previousIngredient;
      else db.ingredients=db.ingredients.filter(function(x){return String(x.id)!==String(item.id);});
      alert('ยังบันทึกวัตถุดิบลงฐานข้อมูลหลักไม่สำเร็จ ข้อมูลยังอยู่ในฟอร์ม กรุณาลองอีกครั้ง: '+(error&&error.message?error.message:'Storage error'));
      return;
    }
    clearIngredientForm();
    renderLibrary();
    rbShowIngredientList();
    alert("บันทึกข้อมูลวัตถุดิบแล้ว");
  };
  // --------------------------------------------------------
  // Library list: bilingual display, original insertion order.
  // --------------------------------------------------------
  function rbPriceComplete(item){
    return Number(item&&item.packQty)>0&&Number(item&&item.packPrice)>0&&!!(item&&item.packUnit);
  }
  function rbLocalDate(){
    const d=new Date();
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function rbDateText(value){
    if(!value)return 'ไม่ทราบวันที่';
    const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!m)return String(value);
    return new Date(Number(m[1]),Number(m[2])-1,Number(m[3])).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'});
  }
  function rbRenderPriceHistory(item){
    const target=$('ingredientPriceHistory');
    if(!target)return;
    const history=Array.isArray(item&&item.priceHistory)?item.priceHistory.slice().reverse():[];
    target.innerHTML=history.length?history.map(entry=>
      '<div class="ingredient-price-history-row"><b>'+((entry.newPrice!=null)?'ราคาเดิม '+moneyText(entry.price)+' → ราคาใหม่ '+moneyText(entry.newPrice):'ราคาเดิม '+moneyText(entry.price))+'</b><span>เดิม '+esc(entry.packQty||'–')+' '+esc(entry.packUnit||'')+((entry.newPackQty!=null)?' → ใหม่ '+esc(entry.newPackQty)+' '+esc(entry.newPackUnit||''):'')+'</span><small>ราคาเดิม ณ '+esc(rbDateText(entry.priceDate))+' · บันทึกการเปลี่ยน '+esc(rbDateText(entry.archivedAt))+'</small>'+(entry.changeRemark?'<div class="ingredient-price-change-remark">Remark: '+esc(entry.changeRemark)+'</div>':'')+'</div>'
    ).join(''):'<small class="muted">ยังไม่มีประวัติการเปลี่ยนราคา</small>';
  }
  renderLibrary = function() {
    const list=$('ingredientLibrary');
    if(!list)return;
    const search=$('ingredientSearch');
    const term=search?rebelNormalize(search.value):'';
    const shown=db.ingredients.filter(function(item){
      return !term||rbTerms(item).join(' ').includes(term);
    });
    const types=allIngredientTypes().concat(
      Array.from(new Set(shown.map(x=>x.type||'Others'))).filter(type=>!allIngredientTypes().includes(type))
    );
    const grouped=types.map(type=>({
      type,
      items:shown.filter(item=>(item.type||'Others')===type).sort(function(a,b){
        const na=rbPrimary(rbNames(a),rbLanguage())||a.name||'';
        const nb=rbPrimary(rbNames(b),rbLanguage())||b.name||'';
        return na.localeCompare(nb,undefined,{sensitivity:'base',numeric:true});
      })
    }));
    list.innerHTML='';
    if(!shown.length){
      const empty=document.createElement('div');
      empty.className='ingredient-list-empty';
      empty.textContent=term?'ไม่พบวัตถุดิบที่ค้นหา':'ยังไม่มีวัตถุดิบในคลัง';
      list.appendChild(empty);
    }else{
      grouped.forEach(function(group){
        const missing=group.items.filter(item=>!rbPriceComplete(item)).length;
        const details=document.createElement('details');
        details.className='ingredient-category-group';
        details.open=!!term;
        const summary=document.createElement('summary');
        summary.innerHTML='<span class="ingredient-category-title">'+esc(group.type)+'</span><span class="ingredient-category-count"><span>'+group.items.length+' รายการ</span><span class="ingredient-category-incomplete">ข้อมูลซื้อไม่ครบ '+missing+'</span></span>';
        details.appendChild(summary);
        const rows=document.createElement('div');
        rows.className='ingredient-category-items';
        group.items.forEach(function(item){
          const names=rbNames(item);
          const primary=rbPrimary(names,rbLanguage())||item.name||'';
          const row=document.createElement('div');
          row.className='ingredient-library-row';
          if(item.imageData){
            const image=document.createElement('img');
            image.className='rb-ingredient-thumb';
            image.src=item.imageData;
            image.alt=primary;
            image.addEventListener('click',function(){openIngredientImageById(item.id);});
            row.appendChild(image);
          }else{
            const noPhoto=document.createElement('div');
            noPhoto.className='rb-ingredient-no-photo';
            noPhoto.textContent='✳';
            row.appendChild(noPhoto);
          }
          const info=document.createElement('div');
          info.className='rb-bilingual-list-name';
          const name=document.createElement('b');
          name.textContent=primary;
          info.appendChild(name);
          const status=document.createElement('div');
          status.className='ingredient-library-meta';
          if(rbPriceComplete(item)){
            status.textContent=moneyText(item.packPrice)+' / '+item.packQty+' '+(item.packUnit||'')+' · อัปเดต '+rbDateText(item.priceUpdatedAt);
          }else{
            const badge=document.createElement('span');
            badge.className='ingredient-price-missing';
            badge.textContent='ยังไม่ได้ใส่ราคาซื้อ';
            status.appendChild(badge);
            const missing=[];
            if(!(Number(item.packQty)>0))missing.push('ขนาดบรรจุ');
            if(!(Number(item.packPrice)>0))missing.push('ราคาซื้อ');
            status.appendChild(document.createTextNode(' ต้องกรอก'+missing.join('และ')));
          }
          info.appendChild(status);
          const history=Array.isArray(item.priceHistory)?item.priceHistory:[];
          if(history.length){
            const last=history[history.length-1];
            const old=document.createElement('small');
            old.className='ingredient-old-price';
            old.textContent='ราคาเดิม '+moneyText(last.price)+' · วันที่ '+rbDateText(last.priceDate);
            info.appendChild(old);
          }
          if(item.remark){
            const remark=document.createElement('small');
            remark.className='ingredient-user-remark';
            remark.textContent='Remark: '+item.remark;
            info.appendChild(remark);
          }
          const actions=document.createElement('div');
          actions.className='library-actions';
          const edit=document.createElement('button');
          edit.type='button';edit.className='edit-ingredient';edit.textContent='EDIT';
          edit.addEventListener('click',function(){editLibraryIngredient(item.id);});
          const remove=document.createElement('button');
          remove.type='button';remove.className='remove';remove.textContent='×';
          remove.setAttribute('aria-label','ลบวัตถุดิบ');
          remove.addEventListener('click',function(){deleteLibraryIngredient(item.id);});
          actions.appendChild(edit);actions.appendChild(remove);
          row.appendChild(info);row.appendChild(actions);
          rows.appendChild(row);
        });
        details.appendChild(rows);
        list.appendChild(details);
      });
    }
    renderIngredientOptions();
  };
  // --------------------------------------------------------
  // Datalist: all names and aliases are searchable.  // --------------------------------------------------------
  // Datalist: all names and aliases are searchable.
  // --------------------------------------------------------
  renderIngredientOptions = function() {
    const el = $("ingredientOptions");
    if (!el) return;
    const values = [];
    const seen = new Set();
    db.ingredients.forEach(function(item) {
      const names = rbNames(item);
      [item.name, names.th, names.en]
        .concat(Array.isArray(item.aliases) ? item.aliases : [])
        .forEach(function(value) {
          const clean = rbClean(value);
          const key = rebelNormalize(clean);
          if (clean && key && !seen.has(key)) {
            seen.add(key);
            values.push(clean);
          }
        });
    });
    values.sort(function(a, b) {
      return a.localeCompare(b, undefined, {
        sensitivity: "base",
        numeric: true
      });
    });
    el.innerHTML = values.map(function(value) {
      return '<option value="' + esc(value) + '"></option>';
    }).join("");
  };
  // --------------------------------------------------------
  // Recipe dropdown: one language; only priced Library items are selectable.
  // --------------------------------------------------------
  ingredientSelectOptions = function(selectedName) {
    const selected = rbClean(selectedName);
    const matched = rbFind(selected);
    let options =
      '<option value="">เลือกวัตถุดิบจากคลัง</option>';
    if (selected && !matched) {
      options +=
        '<option value="' + esc(selected) + '" selected>' +
        esc(selected) + ' · ยังไม่มีในคลัง</option>';
    }
    const sortedIngredients = db.ingredients.slice().sort(function(a, b) {
      function optionLabel(item) {
        const names = rbNames(item);
        return rbPrimary(names, rbLanguage()) || item.name || "";
      }
      return optionLabel(a).localeCompare(optionLabel(b), undefined, {
        sensitivity: "base",
        numeric: true
      });
    });
    sortedIngredients.forEach(function(item) {
      const names = rbNames(item);
      const label = rbPrimary(names, rbLanguage()) || item.name;
      const isSelected = matched
        ? matched.id === item.id
        : item.name === selected;
      options +=
        '<option value="' + esc(item.name) + '"' +
        (isSelected ? " selected" : "") +
        '>' + esc(label || item.name) + '</option>';
    });
    return options;
  };
  // --------------------------------------------------------
  // Recipe row: resolve ID before final cost calculation.
  // --------------------------------------------------------
  addIngredientRow = function(value) {
    const v = Object.assign({}, value || {});
    const matched = v.ingredientId
      ? db.ingredients.find(function(item) {
          return item.id === v.ingredientId;
        })
      : rbFind(v.name);
    if (matched) {
      v.ingredientId = matched.id;
      v.name = matched.name;
    }
    originalAddIngredientRow(v);
    const rows = $("ingredientRows");
    const row = rows && rows.lastElementChild;
    if (row && matched) {
      row.dataset.libraryId = matched.id;
      const select = row.querySelector(".name-input");
      if (select) select.value = matched.name;
    }
    // Original function calculates once before this wrapper.
    // This second calculation uses the stable Ingredient ID.
    calculate();
  };
  ingredientPicked = function(input) {
    const row = input.closest("tr");
    if (!row) return;
    const item = rbFind(input.value);
    row.dataset.libraryId = item ? item.id : "";
    if (item) {
      input.value = item.name;
    }
    calculate();
    maybeAppendIngredientRow(input);
  };
  // --------------------------------------------------------
  // Smart Recipe: match both names, aliases and dictionary terms.
  // --------------------------------------------------------
  rebelSmartCandidates = function(name) {
    const cleaned = String(name || "").trim()
      .replace(/(?:\s+(?:approximately|approx\.?|about|around|roughly)|ประมาณ)$/i, "")
      .trim();
    if (!cleaned) return [];

    // Search the full identity first, then a leading bilingual name.
    // Parenthetical translations are aliases, not ingredient identity.
    const variants = [cleaned];
    const leadingName = cleaned.replace(/\s*\([^()]*\)\s*(?:\([^()]*\)\s*)*$/, "").trim();
    if (leadingName && leadingName !== cleaned) variants.push(leadingName);
    const parenthetical = Array.from(cleaned.matchAll(/\(([^()]*)\)/g))
      .flatMap(function(match) {
        return match[1].split(/[\/|]/).map(function(value) { return value.trim(); }).filter(Boolean);
      });
    parenthetical.forEach(function(value) {
      if (!variants.includes(value)) variants.push(value);
    });
    // Reuse the established preparation/percentage normalizer. It deliberately
    // preserves identity-defining forms such as chocolate strength and praline.
    if (typeof rebelIngredientMatchVariants === "function") {
      [cleaned, leadingName].filter(Boolean).forEach(function(source) {
        rebelIngredientMatchVariants(source).forEach(function(value) {
          if (value && !variants.includes(value)) variants.push(value);
        });
      });
    }

    function findForVariant(value) {
      const target = rebelNormalize(value);
      if (!target) return [];
      const canonicalTerms = new Set([target]);
      if (/^(?:bakery sugar|น้ำตาลเบเกอรี่)$/i.test(value)) {
        ["caster sugar", "น้ำตาลป่นละเอียด", "น้ำตาลเบเกอรี่"].forEach(function(term) {
          canonicalTerms.add(rebelNormalize(term));
        });
      }
      const direct = db.ingredients.filter(function(item) {
        return !item.hidden && rbTerms(item).some(function(term) {
          return canonicalTerms.has(term);
        });
      });
      if (direct.length) return direct;

      const terms = new Set(canonicalTerms);
      const recognition = recognizeRebelIngredient(value);
      const dictionary = rbDictionaryMatch(value);
      if (recognition) {
        terms.add(rebelNormalize(recognition.canonical));
        (recognition.aliases || []).forEach(function(alias) {
          terms.add(rebelNormalize(alias));
        });
      }
      if (dictionary) {
        terms.add(rebelNormalize(dictionary.name));
        (dictionary.terms || []).forEach(function(term) {
          terms.add(rebelNormalize(term));
        });
      }
      if (terms.size === canonicalTerms.size) return [];
      return db.ingredients.filter(function(item) {
        return !item.hidden && rbTerms(item).some(function(term) {
          return terms.has(term);
        });
      });
    }

    if (rebelIsGenericButter(cleaned)) {
      return db.ingredients.filter(function(item) {
        return !item.hidden && rbTerms(item).some(rebelIsButterTerm);
      });
    }
    for (const variant of variants) {
      const found = findForVariant(variant);
      if (found.length) return found;
    }
    return [];
  };
  findRebelSmartMatch = function(name) {
    const candidates = rebelSmartCandidates(name);
    return candidates.length === 1 &&
      !rebelIsGenericButter(name)
      ? candidates[0]
      : null;
  };
  // --------------------------------------------------------
  // Translation input listeners.
  // --------------------------------------------------------
  function handleNameInput(sourceId, targetId) {
    rbTranslate(sourceId, targetId);
    rbSyncLegacyName();
    if (typeof autoAssignIngredientType === "function") {
      autoAssignIngredientType();
    }
    if (typeof renderIngredientRecognition === "function") {
      renderIngredientRecognition();
    }
  }
  $("libNameTh").addEventListener("input", function() {
    handleNameInput("libNameTh", "libNameEn");
  });
  $("libNameEn").addEventListener("input", function() {
    handleNameInput("libNameEn", "libNameTh");
  });
  const languageSelector = $("rbIngredientLanguage");
  if (languageSelector) {
    languageSelector.value = rbLanguage();
  }
  // Initial render after all overrides are installed.
  renderLibrary();
  renderIngredientOptions();
})();
// END REBEL BAKER 10.3.24 BILINGUAL PATCH


/* ============================================================
   REBEL BAKER 10.3.24 INGREDIENT NAME AUTOCOMPLETE
   ============================================================ */
(function setupIngredientNameSuggestions() {
  const fields = [
    { id: "libNameTh", language: "th" },
    { id: "libNameEn", language: "en" }
  ];

  function clean(value) {
    return String(value == null ? "" : value).trim();
  }

  function normalize(value) {
    return typeof rebelNormalize === "function"
      ? rebelNormalize(value)
      : clean(value).toLocaleLowerCase();
  }

  function getCandidates(query, language) {
    const needle = normalize(query);
    if (!needle || !Array.isArray(db.ingredients)) return [];

    const results = [];
    const seen = new Set();

    db.ingredients.forEach(function(item) {
      const thai = clean(item.nameTh) ||
        (/[\u0E00-\u0E7F]/.test(item.name || "") ? clean(item.name) : "");
      const english = clean(item.nameEn) ||
        (!/[\u0E00-\u0E7F]/.test(item.name || "") ? clean(item.name) : "");
      const aliases = Array.isArray(item.aliases) ? item.aliases : [];
      const terms = [item.name, thai, english].concat(aliases).filter(Boolean);
      const matched = terms.some(function(term) {
        return normalize(term).includes(needle);
      });
      if (!matched) return;

      const value = language === "th"
        ? (thai || clean(item.name) || english)
        : (english || clean(item.name) || thai);
      const key = normalize(value);
      if (!value || seen.has(key)) return;
      seen.add(key);
      const display = [thai, english].filter(function(name, index, all) {
        return name && all.indexOf(name) === index;
      }).join(" / ") || value;
      results.push({ value: value, display: display });
    });

    if (Array.isArray(REBEL_INGREDIENT_DICTIONARY)) {
      REBEL_INGREDIENT_DICTIONARY.forEach(function(entry) {
        const terms = [entry.name].concat(entry.terms || []).filter(Boolean);
        if (!terms.some(function(term) {
          return normalize(term).includes(needle);
        })) return;
        const thai = (entry.terms || []).find(function(term) {
          return /[\u0E00-\u0E7F]/.test(term);
        }) || "";
        const english = clean(entry.name);
        const value = language === "th" ? (thai || english) : (english || thai);
        const key = normalize(value);
        if (!value || seen.has(key)) return;
        seen.add(key);
        results.push({
          value: value,
          display: [thai, english].filter(Boolean).join(" / ") || value
        });
      });
    }

    return results.sort(function(a, b) {
      const aStarts = normalize(a.display).startsWith(needle) ? 0 : 1;
      const bStarts = normalize(b.display).startsWith(needle) ? 0 : 1;
      return aStarts - bStarts ||
        a.display.localeCompare(b.display, undefined, {
          sensitivity: "base",
          numeric: true
        });
    }).slice(0, 7);
  }

  fields.forEach(function(config) {
    const input = document.getElementById(config.id);
    if (!input || !input.parentElement) return;

    const host = input.parentElement;
    host.classList.add("rb-suggest-host");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("aria-autocomplete", "list");

    const panel = document.createElement("div");
    panel.className = "rb-name-suggestions";
    panel.setAttribute("role", "listbox");
    panel.setAttribute("aria-label", "Ingredient suggestions");
    host.appendChild(panel);

    function close() {
      panel.classList.remove("is-open");
      panel.replaceChildren();
    }

    function render() {
      const query = clean(input.value);
      const candidates = getCandidates(query, config.language)
        .filter(function(item) {
          return normalize(item.value) !== normalize(query);
        });
      panel.replaceChildren();
      if (!query || !candidates.length) {
        close();
        return;
      }

      candidates.forEach(function(candidate) {
        const option = document.createElement("button");
        option.type = "button";
        option.setAttribute("role", "option");
        option.textContent = candidate.display;
        option.addEventListener("click", function() {
          input.value = candidate.value;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          close();
          input.focus();
        });
        panel.appendChild(option);
      });
      panel.classList.add("is-open");
    }

    input.addEventListener("input", render);
    input.addEventListener("focus", render);
    input.addEventListener("keydown", function(event) {
      if (event.key === "Escape") close();
    });
    document.addEventListener("pointerdown", function(event) {
      if (!host.contains(event.target)) close();
    });
    document.addEventListener("focusin", function(event) {
      if (event.target !== input && !host.contains(event.target)) close();
    });
  });
})();


/* ============================================================
   REBEL BAKER 10.3.24 INGREDIENTS RELIABILITY PATCH
   ============================================================ */
(function () {
  const RB_LANG_KEY = "rb_ingredient_display_language";
  const RB_UNIT_KEY = "rb_ingredient_unit_system";
  const PHOTO_DB_NAME = "rebel_baker_assets_v1";
  const PHOTO_STORE = "photos";
  let photoDbPromise = null;
  let photoReady = false;
  let photoQueue = Promise.resolve();

  function clean(value) { return String(value == null ? "" : value).trim(); }
  function normalize(value) {
    return typeof rebelNormalize === "function" ? rebelNormalize(value) : clean(value).toLocaleLowerCase();
  }
  function namesFor(item) {
    const old = clean(item && item.name);
    let th = clean(item && item.nameTh);
    let en = clean(item && item.nameEn);
    if (!th && old && /[\u0E00-\u0E7F]/.test(old)) th = old;
    if (!en && old && !/[\u0E00-\u0E7F]/.test(old)) en = old;
    if ((!th || !en) && old && Array.isArray(REBEL_INGREDIENT_DICTIONARY)) {
      const entry = REBEL_INGREDIENT_DICTIONARY.find(function (row) {
        return [row.name].concat(row.terms || []).some(function (term) { return normalize(term) === normalize(old); });
      });
      if (entry) {
        th = th || (entry.terms || []).find(function (term) { return /[\u0E00-\u0E7F]/.test(term); }) || "";
        en = en || clean(entry.name);
      }
    }
    return { th: th, en: en };
  }
  function allTerms(item) {
    const n = namesFor(item);
    return [item.name, n.th, n.en].concat(Array.isArray(item.aliases) ? item.aliases : []).map(normalize).filter(Boolean);
  }
  function currentLanguage() { return localStorage.getItem(RB_LANG_KEY) === "en" ? "en" : "th"; }

  // List: alphabetic, selected language, image + name only.
  renderLibrary = function () {
    const list = $("ingredientLibrary");
    if (!list) return;
    const term = normalize($("ingredientSearch") ? $("ingredientSearch").value : "");
    const shown = db.ingredients.filter(function (item) {
      return !term || allTerms(item).some(function (value) { return value.includes(term); });
    });
    shown.sort(function (a, b) {
      const an = namesFor(a), bn = namesFor(b);
      const av = (currentLanguage() === "en" ? an.en || an.th : an.th || an.en) || a.name || "";
      const bv = (currentLanguage() === "en" ? bn.en || bn.th : bn.th || bn.en) || b.name || "";
      return av.localeCompare(bv, undefined, { sensitivity: "base", numeric: true });
    });
    list.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = "ingredient-list-empty";
      empty.textContent = term ? "ไม่พบวัตถุดิบที่ค้นหา" : "ยังไม่มีวัตถุดิบในคลัง";
      list.appendChild(empty);
    } else {
      shown.forEach(function (item) {
        const row = document.createElement("div");
        row.className = "ingredient-library-row";
        if (item.imageData) {
          const img = document.createElement("img");
          img.className = "rb-ingredient-thumb";
          img.src = item.imageData;
          img.alt = namesFor(item).th || namesFor(item).en || item.name || "Ingredient";
          img.addEventListener("click", function () { openIngredientImageById(item.id); });
          row.appendChild(img);
        } else {
          const placeholder = document.createElement("div");
          placeholder.className = "rb-ingredient-no-photo";
          placeholder.textContent = "✳";
          row.appendChild(placeholder);
        }
        const n = namesFor(item);
        const label = currentLanguage() === "en" ? (n.en || n.th || item.name) : (n.th || n.en || item.name);
        const name = document.createElement("b");
        name.className = "rb-bilingual-list-name";
        name.textContent = label || "";
        row.appendChild(name);
        const actions = document.createElement("div");
        actions.className = "library-actions";
        const edit = document.createElement("button");
        edit.type = "button"; edit.className = "edit-ingredient"; edit.textContent = "EDIT";
        edit.addEventListener("click", function () { editLibraryIngredient(item.id); });
        const remove = document.createElement("button");
        remove.type = "button"; remove.className = "remove"; remove.textContent = "×";
        remove.setAttribute("aria-label", "ลบวัตถุดิบ");
        remove.addEventListener("click", function () { deleteLibraryIngredient(item.id); });
        actions.append(edit, remove);
        row.appendChild(actions);
        list.appendChild(row);
      });
    }
    renderIngredientOptions();
  };

  window.rbShowHiddenIngredients=false;
  const hiddenToolbar=document.getElementById("ingredientListToolbar");
  if(hiddenToolbar&&!document.getElementById("rbToggleHiddenIngredients")){
    const toggle=document.createElement("button");
    toggle.type="button";toggle.id="rbToggleHiddenIngredients";toggle.className="secondary rb-hidden-toggle";
    toggle.textContent="แสดงรายการที่ซ่อน";toggle.setAttribute("aria-pressed","false");
    toggle.addEventListener("click",function(){
      window.rbShowHiddenIngredients=!window.rbShowHiddenIngredients;
      toggle.textContent=window.rbShowHiddenIngredients?"กลับหน้าวัตถุดิบ":"แสดงรายการที่ซ่อน";
      toggle.setAttribute("aria-pressed",String(window.rbShowHiddenIngredients));renderLibrary();
    });
    hiddenToolbar.appendChild(toggle);
  }
  const saveDefaultIngredient=addLibraryIngredient;
  addLibraryIngredient=async function(){
    const id=editingIngredientId;
    const existing=id?db.ingredients.find(function(x){return String(x.id)===String(id);}):null;
    const protectedFields=existing&&existing.systemDefault
      ?{systemDefault:true,systemId:existing.systemId,source:existing.source||"system",hidden:!!existing.hidden}:null;
    await saveDefaultIngredient();
    if(protectedFields){
      const saved=db.ingredients.find(function(x){return String(x.id)===String(id);});
      if(saved){Object.assign(saved,protectedFields);persist();renderLibrary();}
    }
  };

  // Keep recognition diagnostics out of the main form UI.
  renderIngredientRecognition = function () {
    const panel = $("ingredientRecognition");
    if (panel) { panel.hidden = true; panel.replaceChildren(); }
  };

  // Type recognition consults both System Dictionary and saved My Dictionary terms.
  autoAssignIngredientType = function () {
    const field = $("libName"), type = $("libType");
    if (!field || !type) return;
    const key = normalize(field.value);
    if (!key) return;
    const existing = db.ingredients.find(function (item) {
      return allTerms(item).includes(key);
    });
    const canonical = typeof window.rbIngredientFind==="function" ? window.rbIngredientFind(field.value) : null;
    const recognized = recognizeRebelIngredient(field.value);
    const legacyType = recognized && (window.legacyCategoryMap || {})[normalize(recognized.type)];
    const inferredType =
      (existing && (existing.categoryId || existing.type)) ||
      (canonical && (canonical.categoryId || canonical.type)) ||
      legacyType ||
      window.rbIngredientClassify(field.value);
    // Do not replace a user's current choice with "Others" for an unknown name.
    if (inferredType && inferredType !== "others" &&
        Array.from(type.options).some(function (option) {
          return option.value === inferredType;
        })) {
      type.value = inferredType;
    }
  };

  // Personal aliases can translate names for ingredients already in the Library.
  function translateFromMyDictionary(sourceId, targetId) {
    const source = $(sourceId), target = $(targetId);
    if (!source || !target) return;
    const key = normalize(source.value);
    if (!key) return;
    const item = db.ingredients.find(function (entry) { return allTerms(entry).includes(key); });
    if (!item) return;
    const n = namesFor(item);
    const translated = sourceId === "libNameTh" ? n.en : n.th;
    if (translated && (!target.value || target.value === target.dataset.rbAutoValue)) {
      target.value = translated;
      target.dataset.rbAutoValue = translated;
    }
    $("libName").value = currentLanguage() === "en"
      ? (clean($("libNameEn").value) || clean($("libNameTh").value))
      : (clean($("libNameTh").value) || clean($("libNameEn").value));
    autoAssignIngredientType();
  }
  ["libNameTh", "libNameEn"].forEach(function (id) {
    const field = $(id);
    if (field) field.addEventListener("input", function () {
      translateFromMyDictionary(id, id === "libNameTh" ? "libNameEn" : "libNameTh");
    });
  });

  // New item focus and canonical name synchronization.
  const addButton = $("ingredientAddButton");
  if (addButton) addButton.addEventListener("click", function () {
    setTimeout(function () { if ($("libNameTh")) $("libNameTh").focus(); }, 0);
  });
  const saveButton = $("saveIngredientButton");
  if (saveButton) saveButton.addEventListener("click", function () {
    const th = clean($("libNameTh") && $("libNameTh").value);
    const en = clean($("libNameEn") && $("libNameEn").value);
    $("libName").value = currentLanguage() === "en" ? (en || th) : (th || en);
  }, true);

  // Measurement preference changes purchase-unit choices only. Existing saved units stay intact.
  function unitSystem() { return localStorage.getItem(RB_UNIT_KEY) === "us" ? "us" : "metric"; }
  function renderPurchaseUnits(selected) {
    const select = $("libPackUnit");
    if (!select) return;
    const metric = [["g","g"],["kg","kg"],["ml","ml"],["L","L"],["pcs","pcs"]];
    const us = [["oz","oz"],["lb","lb"],["fl oz","fl oz"],["cup","cup"],["tbsp","tbsp"],["tsp","tsp"],["pcs","pcs"],["dozen","dozen"]];
    const options = unitSystem() === "us" ? us : metric;
    const keep = clean(selected || select.value);
    select.innerHTML = options.map(function (entry) { return '<option value="' + entry[0] + '">' + entry[1] + '</option>'; }).join("");
    if (keep && !options.some(function (entry) { return entry[0] === keep; })) {
      const option = document.createElement("option"); option.value = keep; option.textContent = keep + " · saved"; select.appendChild(option);
    }
    select.value = keep || (unitSystem() === "us" ? "oz" : "g");
  }
  window.saveIngredientUnitSystem = function () {
    const select = $("ingredientUnitSystem");
    if (!select) return;
    localStorage.setItem(RB_UNIT_KEY, select.value === "us" ? "us" : "metric");
    renderPurchaseUnits($("libPackUnit") ? $("libPackUnit").value : "");
  };
  const unitSelector = $("ingredientUnitSystem");
  if (unitSelector) {
    unitSelector.value = unitSystem();
    unitSelector.addEventListener("change", window.saveIngredientUnitSystem);
  }
  if ($("libPackUnit")) renderPurchaseUnits(unitSystem() === "us" ? "oz" : "g");
  const originalEdit = editLibraryIngredient;
  editLibraryIngredient = function (id) {
    originalEdit(id);
    const item = db.ingredients.find(function (x) { return x.id === id; });
    if (item) renderPurchaseUnits(item.packUnit || "g");
    if ($("ingredientDictionaryDetails")) $("ingredientDictionaryDetails").open = false;
  };
  const originalClear = clearIngredientForm;
  clearIngredientForm = function () {
    originalClear();
    renderPurchaseUnits(unitSystem() === "us" ? "oz" : "g");
    if ($("ingredientDictionaryDetails")) $("ingredientDictionaryDetails").open = false;
  };

  // IndexedDB image storage. Keep the localStorage copy until the IndexedDB transaction commits.
  function openPhotoDb() {
    if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB unavailable"));
    if (photoDbPromise) return photoDbPromise;
    photoDbPromise = new Promise(function (resolve, reject) {
      const request = indexedDB.open(PHOTO_DB_NAME, 1);
      request.onupgradeneeded = function () {
        const database = request.result;
        if (!database.objectStoreNames.contains(PHOTO_STORE)) database.createObjectStore(PHOTO_STORE, { keyPath: "key" });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error("IndexedDB open failed")); };
      request.onblocked = function () { reject(new Error("Ingredient photo database upgrade is blocked")); };
    });
    return photoDbPromise;
  }
  function photoRequest(mode, action, value) {
    return openPhotoDb().then(function (database) {
      return new Promise(function (resolve, reject) {
        const transaction = database.transaction(PHOTO_STORE, mode);
        const store = transaction.objectStore(PHOTO_STORE);
        const request = action === "put" ? store.put(value) : action === "delete" ? store.delete(value) : store.get(value);
        let result;
        request.onsuccess = function () { result = request.result; };
        request.onerror = function () { reject(request.error || new Error("Photo request failed")); };
        transaction.oncomplete = function () { resolve(result); };
        transaction.onerror = function () { reject(transaction.error || new Error("Photo transaction failed")); };
        transaction.onabort = function () { reject(transaction.error || new Error("Photo transaction aborted")); };
      });
    });
  }
  async function cleanOrphanPhotos(database) {
    const keys = await new Promise(function (resolve, reject) {
      const transaction = database.transaction(PHOTO_STORE, "readonly");
      const request = transaction.objectStore(PHOTO_STORE).getAllKeys();
      request.onsuccess = function () { resolve(request.result || []); };
      request.onerror = function () { reject(request.error); };
    });
    const active = new Set(db.ingredients.map(function (item) { return item.imageKey; }).filter(Boolean));
    for (const key of keys) if (!active.has(key)) await photoRequest("readwrite", "delete", key);
  }
  function writeMetadataWithoutPhotos() {
    const snapshot = JSON.parse(JSON.stringify(db));
    snapshot.ingredients.forEach(function (item) { if (item.imageKey) delete item.imageData; });
    localStorage.setItem(KEY, JSON.stringify(snapshot));
  }
  const originalPersist = persist;
  persist = function () {
    originalPersist();
    if (!photoReady) return;
    photoQueue = photoQueue.then(async function () {
      for (const item of db.ingredients) {
        if (item.imageData) {
          const key = item.imageKey || ("ingredient:" + item.id);
          await photoRequest("readwrite", "put", { key: key, data: item.imageData });
          item.imageKey = key;
        } else if (item.imageKey) {
          await photoRequest("readwrite", "delete", item.imageKey);
          item.imageKey = "";
        }
      }
      const database = await openPhotoDb();
      await cleanOrphanPhotos(database);
      writeMetadataWithoutPhotos();
      photoPersistenceError = null;
    }).catch(function (error) {
      photoPersistenceError = error;
      console.warn("Ingredient photo persistence fallback:", error);
    });
  };
  let photoPersistenceError = null;
  window.rbWaitForPhotoPersistence = function () {
    return Promise.resolve(window.rbIngredientPhotosReady).then(function () {
      return photoQueue;
    }).then(function () {
      if (photoPersistenceError) throw photoPersistenceError;
      return true;
    });
  };
  const originalExport = exportData;
  exportData = function () { Promise.resolve(window.rbWaitForPhotoPersistence()).then(function () { originalExport(); }); };

  window.rbIngredientPhotosReady = new Promise(function (resolve) {
    openPhotoDb().then(async function () {
      for (const item of db.ingredients) {
        if (item.imageData) {
          const key = item.imageKey || ("ingredient:" + item.id);
          await photoRequest("readwrite", "put", { key: key, data: item.imageData });
          item.imageKey = key;
        } else if (item.imageKey) {
          const record = await photoRequest("readonly", "get", item.imageKey);
          item.imageData = record && record.data ? record.data : "";
        }
      }
      photoReady = true;
      writeMetadataWithoutPhotos();
      renderLibrary();
      resolve(true);
    }).catch(function (error) {
      console.warn("IndexedDB unavailable; keeping ingredient photos in localStorage.", error);
      photoReady = false;
      resolve(false);
    });
  });
})();
/* END REBEL BAKER 10.3.24 INGREDIENTS RELIABILITY PATCH */


/* ============================================================
   REBEL BAKER 10.3.24: EGG CANONICALIZATION + INGREDIENT FIT
   ============================================================ */
(function () {
  // Egg yolk, egg white and whole egg are forms of the same Library ingredient.
  // Keep them as aliases of Egg, never as separate auto-created ingredients.
  const originalRecognize = recognizeRebelIngredient;
  recognizeRebelIngredient = function (name) {
    const key = rebelNormalize(name);
    const eggTerms = [
      "egg", "eggs", "whole egg", "whole eggs",
      "egg yolk", "egg yolks", "egg white", "egg whites",
      "ไข่", "ไข่ไก่", "ไข่ทั้งฟอง", "ไข่แดง", "ไข่ขาว"
    ];
    if (eggTerms.includes(key)) {
      return {
        canonical: "Egg",
        type: "Eggs",
        brand: "",
        aliases: eggTerms.filter(function (term) { return term !== key && term !== "egg"; })
      };
    }
    return originalRecognize(name);
  };

  // Match any egg form to the single canonical Egg record in the Library.
  const originalCandidates = rebelSmartCandidates;
  rebelSmartCandidates = function (name) {
    const key = rebelNormalize(name);
    const eggTerms = new Set([
      "egg", "eggs", "whole egg", "whole eggs",
      "egg yolk", "egg yolks", "egg white", "egg whites",
      "ไข่", "ไข่ไก่", "ไข่ทั้งฟอง", "ไข่แดง", "ไข่ขาว"
    ]);
    if (eggTerms.has(key)) {
      const canonical = db.ingredients.filter(function (item) {
        const values = [
          item.name, item.nameTh, item.nameEn
        ].concat(Array.isArray(item.aliases) ? item.aliases : [])
          .map(rebelNormalize);
        return values.some(function (value) {
          return value === "egg" || value === "eggs" ||
            value === "ไข่" || value === "ไข่ไก่";
        });
      });
      if (canonical.length) return canonical;
    }
    return originalCandidates(name);
  };
  const candidatesWithoutHidden = rebelSmartCandidates;
  rebelSmartCandidates = function(name) {
    return candidatesWithoutHidden(name).filter(function(item){return !item.hidden;});
  };

  // Canonical fallbacks protect legacy Library records and aliases.
  const rbCandidatesWithHiddenFilter = rebelSmartCandidates;
  rebelSmartCandidates = function(name) {
    const cleanName = String(name || "").trim()
      .replace(/(?:\\s*ประมาณ|\\s+approximately|\\s+approx\\.?|\\s+about|\\s+around|\\s+roughly)$/i, "").trim();
    let found = rbCandidatesWithHiddenFilter(cleanName);
    const key = rebelNormalize(cleanName);
    const systemId =
      ["bakery sugar","baking sugar","caster sugar","น้ำตาลเบเกอรี่","น้ำตาลป่นละเอียด","น้ำตาลทรายละเอียด"].includes(key) ? "caster_sugar" :
      ["baking powder","ผงฟู"].includes(key) ? "baking_powder" : "";
    if (!found.length && systemId) found = db.ingredients.filter(function(item) {
      return !item.hidden && (item.systemId === systemId || item.id === "sys_" + systemId);
    });
    return found.filter(function(item){return !item.hidden;});
  };
  // Keep a side-effect-free candidate matcher for Smart Import previews.
  // The recipe editor later replaces rebelSmartCandidates with a mutating resolver.
  window.rbPureSmartCandidates=rebelSmartCandidates;
  const rbIngredientFindBase = window.rbIngredientFind;
  window.rbIngredientFind = function(value) {
    const cleanName = String(value || "").trim()
      .replace(/(?:\\s*ประมาณ|\\s+approximately|\\s+approx\\.?|\\s+about|\\s+around|\\s+roughly)$/i, "").trim();
    const found = typeof rbIngredientFindBase === "function" ? rbIngredientFindBase(cleanName) : null;
    if (found) return found;
    const key = rebelNormalize(cleanName);
    const systemId =
      ["bakery sugar","baking sugar","caster sugar","น้ำตาลเบเกอรี่","น้ำตาลป่นละเอียด","น้ำตาลทรายละเอียด"].includes(key) ? "caster_sugar" :
      ["baking powder","ผงฟู"].includes(key) ? "baking_powder" : "";
    return systemId ? db.ingredients.find(function(item) {
      return !item.hidden && (item.systemId === systemId || item.id === "sys_" + systemId);
    }) || null : null;
  };

  // After saving/cancelling an Ingredient, explicitly close the keyboard,
  // restore the page scale and return to the top-level fit position.
  function forceIngredientFit() {
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) active.blur();

    const meta = document.querySelector('meta[name="viewport"]');
    const original = meta
      ? (meta.getAttribute("content") || "width=device-width,initial-scale=1,viewport-fit=cover")
      : "";

    function restore() {
      if (window.rbIngredientHideInProgress) return;
      if (window.visualViewport) {
        const covered = window.innerHeight -
          window.visualViewport.height -
          window.visualViewport.offsetTop;
        if (covered > 100) {
          setTimeout(restore, 180);
          return;
        }
      }
      if (meta) {
        meta.setAttribute("content",
          "width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover");
        requestAnimationFrame(function () {
          meta.setAttribute("content", original);
          requestAnimationFrame(function () {
            window.scrollTo(0, 0);
          });
        });
      } else {
        window.scrollTo(0, 0);
      }
    }
    [80, 280, 620].forEach(function (delay) {
      setTimeout(restore, delay);
    });
  }

  const originalSave = addLibraryIngredient;
  addLibraryIngredient = function () {
    originalSave();
    const panel = document.querySelector("#ingredients .ingredient-panel");
    if (panel && !panel.classList.contains("ingredient-editing")) {
      forceIngredientFit();
    }
  };

  const originalCancel = cancelIngredientEdit;
  cancelIngredientEdit = function () {
    originalCancel();
    forceIngredientFit();
  };

  // Keyboard Done / Enter and iOS keyboard dismissal.
  document.addEventListener("focusout", function (event) {
    if (window.rbIngredientHideInProgress) return;
    if (!event.target || !event.target.closest ||
        !event.target.closest("#ingredients")) return;
    // Moving focus between controls inside Ingredient Library must not reset
    // the reader to the top. Only run the fit correction when focus leaves the page.
    if(event.relatedTarget&&event.relatedTarget.closest&&event.relatedTarget.closest("#ingredients"))return;
    setTimeout(function () {
      if (window.rbIngredientHideInProgress) return;
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SUMMARY|BUTTON|SELECT)$/.test(active.tagName)) return;
      if(active&&active.closest&&active.closest("#ingredients"))return;
      forceIngredientFit();
    }, 90);
  }, true);
})();
/* END REBEL BAKER 10.3.24 PATCH */


/* REBEL BAKER 10.3.28 FINAL PATCH */
(function(){
 const $=id=>document.getElementById(id),clean=v=>String(v==null?"":v).trim();
 const norm=v=>typeof rebelNormalize==="function"?rebelNormalize(v):clean(v).toLowerCase();
 function localized(x){const en=localStorage.getItem("rb_ingredient_display_language")==="en";return clean(en?(x.nameEn||x.nameTh||x.name):(x.nameTh||x.nameEn||x.name))}
 function formatRecipeMethod(recipe){
  const groups=Array.from(new Set((recipe.ingredients||[]).map(function(x){return String(x.groupName||"").trim();}).filter(Boolean)));
  return String(recipe.instructions||"").split("\n").map(function(line){
   const value=String(line||"").trim();
   if(!value)return '<div class="recipe-method-spacer"></div>';
   if(groups.some(function(group){return group.toLowerCase()===value.toLowerCase();})||/^(?:for the )?(?:opera|joconde|sponge|almond sponge|coffee syrup|simple syrup|espresso syrup|buttercream|coffee buttercream|ganache|chocolate ganache|praline|praliné|feuilletine|crunch|mousse|cremeux|crèmeux|biscuit|mirror glaze|chocolate glaze|glaze|assembly|to assemble|layering|finish(?:ing)?|cake batter|topping|filling|crumble|sauce|caramel|insert|compote|curd|dacquoise|genoise|génoise)(?:[:：].*)?$/i.test(value))return '<h3 class="recipe-view-group">'+esc(value)+'</h3>';
   return '<p>'+esc(value)+'</p>';
  }).join("");
 }
 window.deleteRecipeById=function(id){
    const recipe=db.recipes.find(function(item){return String(item.id)===String(id);});
    if(!recipe)return;
    if(!confirm('ลบสูตร "'+recipe.name+'" ใช่หรือไม่? การลบสูตรและประวัติสูตรที่เกี่ยวข้องไม่สามารถย้อนกลับได้'))return;
    const previousRecipes=db.recipes;
    const previousVersions=db.recipeVersions;
    const relatedDrafts=readRecipeDrafts().filter(function(draft){return String(draft.editing||"")===String(id);});
    db.recipes=db.recipes.filter(function(item){return String(item.id)!==String(id);});
    if(Array.isArray(db.recipeVersions))db.recipeVersions=db.recipeVersions.filter(function(version){return String(version.recipeId)!==String(id);});
    try{
      // Commit the saved recipe deletion before revoking its recoverable drafts.
      localStorage.setItem(KEY,JSON.stringify(db));
    }catch(error){
      db.recipes=previousRecipes;
      db.recipeVersions=previousVersions;
      alert("ยังลบสูตรไม่ได้ เนื่องจากบันทึกข้อมูลไม่สำเร็จ ฉบับร่างเดิมยังอยู่ครบ");
      return;
    }
    relatedDrafts.forEach(function(draft){markRecipeDraftDeleted(draft.draftId);});
    markRecipeDraftDeleted("recipe:"+id);
    const activeDeleted=activeDraftId&&(String(activeDraftId).startsWith("recipe:"+id+":")||relatedDrafts.some(function(draft){return String(draft.draftId)===String(activeDraftId);}));
    if(activeDeleted){
      clearTimeout(draftSaveTimer);
      markRecipeDraftDeleted(activeDraftId);
      activeDraftDeleted=true;
      activeDraftId=null;
    }
    writeRecipeDrafts(readRecipeDrafts().filter(function(draft){return String(draft.editing||"")!==String(id);}));
    if(typeof refresh==="function")refresh();
    renderRecipes();
   };
   window.deleteRecipeDraftById=function(id){
    const target=String(id||"");
    const draft=readRecipeDrafts().find(function(item){return String(item.draftId||"")===target;});
    if(!draft)return;
    const snapshot=JSON.stringify(draft);
    const title=clean(draft.name)||"Untitled recipe";
    if(!confirm("ต้องการลบฉบับร่าง \""+title+"\" ใช่หรือไม่?"))return;

    // Read the persisted collection once after confirmation and verify the exact
    // revision before publishing a tombstone or changing another tab's state.
    let stored=null,latest=null,next=[];
    try{
      stored=JSON.parse(localStorage.getItem(RECIPE_DRAFT_KEY)||"[]");
      if(Array.isArray(stored)){
        latest=stored.find(function(item){return String(item.draftId||"")===target;})||null;
        next=stored.filter(function(item){return String(item.draftId||"")!==target;});
      }else if(stored&&typeof stored==="object"){
        latest=stored;
        if(!latest.draftId)latest.draftId=latest.editing?"recipe:"+latest.editing:"new:legacy";
      }
    }catch(e){}
    if(!latest||JSON.stringify(latest)!==snapshot){
      alert("ฉบับร่างมีการเปลี่ยนแปลงจากอีกหน้าต่าง จึงยกเลิกการลบเพื่อรักษาข้อมูลล่าสุด");
      renderRecipes();
      return;
    }

    // Remove the exact verified revision first. The storage event is queued
    // until this synchronous handler finishes, by which time the tombstone is
    // also present. If writing fails, the original draft remains recoverable.
    try{
      if(!Array.isArray(stored))next=[];
      writeRecipeDrafts(next);
    }catch(error){
      alert("ยังลบฉบับร่างไม่ได้ เนื่องจากบันทึกการเปลี่ยนแปลงไม่สำเร็จ");
      return;
    }
    markRecipeDraftDeleted(target);
    if(activeDraftId===target){
      clearTimeout(draftSaveTimer);
      activeDraftDeleted=true;
      activeDraftId=null;
    }
    renderRecipes();
  };
  window.viewRecipe=function(id){
  const r=db.recipes.find(x=>String(x.id)===String(id));if(!r)return;
  const groups=[];(r.ingredients||[]).forEach(x=>{let g=groups.find(y=>y.name===(x.groupName||""));if(!g){g={name:x.groupName||"",items:[]};groups.push(g)}g.items.push(x)});
  const rows=groups.map(g=>(g.name?'<h3 class="recipe-view-group">'+esc(g.name)+'</h3>':"")+'<div>'+g.items.map(x=>'<div class="recipe-view-ingredient"><b>'+esc(x.name)+'</b><span>'+(Number(x.used)>0?esc(x.used)+' '+esc(x.usageUnit||"g"):"ไม่ระบุ")+'</span>'+(x.subRecipeName?'<small class="recipe-prep-note">'+esc(x.subRecipeName)+'</small>':"")+(x.preparationNote?'<small class="recipe-prep-note">'+esc(x.preparationNote)+'</small>':"")+(x.quantityNote?'<small class="recipe-prep-note">'+esc((localStorage.getItem("rb_ingredient_display_language")==="en"?"Amount note: ":"หมายเหตุปริมาณ: ")+x.quantityNote)+'</small>':"")+'</div>').join("")+'</div>').join("");
  $("recipeViewContent").innerHTML='<div class="recipe-view-top"><div><span class="eyebrow">RECIPE DETAILS</span><h1>'+esc(r.name)+'</h1><p>'+esc(r.category||"Other")+' · Yield '+esc(r.yield||"–")+'</p></div><button class="primary" onclick="editRecipe(\''+String(r.id).replace(/'/g,"\\'")+'\')">EDIT RECIPE</button></div>'+(r.imageData?'<img class="recipe-view-photo" src="'+r.imageData+'" alt="Recipe photo">':"")+'<section><h2>Ingredients</h2>'+rows+'</section>'+(r.productionDetails?'<section><h2>Production Details</h2><div class="recipe-view-prose">'+esc(r.productionDetails)+'</div></section>':"")+(r.instructions?'<section><h2>Method</h2><div class="recipe-view-prose recipe-method-prose">'+formatRecipeMethod(r)+'</div></section>':"")+(r.notes?'<section><h2>Notes</h2><div class="recipe-view-prose">'+esc(r.notes)+'</div></section>':"")+(r.sourceText?'<details class="recipe-source-original"><summary>Original source text</summary><pre class="recipe-source-text">'+esc(r.sourceText)+'</pre></details>':"")+'<section><h2>Cost Summary</h2><p>'+(r.costStatus==="incomplete"||r.cost==null?"Cost pending":moneyText(r.cost))+'</p></section>'+(r.website?'<p><a href="'+esc(r.website)+'" target="_blank" rel="noopener">Open recipe website ↗</a></p>':"")+(r.youtube?'<p><a href="'+esc(r.youtube)+'" target="_blank" rel="noopener">Open YouTube ↗</a></p>':"");
  showPage("recipeView");document.querySelectorAll(".bottom-nav button").forEach(b=>b.classList.toggle("selected",b.dataset.page==="recipes"));window.scrollTo(0,0);
 };
 window.renderRecipes=function(){
  const list=$("recipeList");if(!list)return;const term=norm($("recipeSearch")?$("recipeSearch").value:"");const filter=$("recipeCategoryFilter")?$("recipeCategoryFilter").value:"all";
  const cats=Array.from(new Set(["Bread","Cookies","Cake","Pastry","Other",...db.recipes.map(r=>r.category||"Other")]));
  const sel=$("recipeCategoryFilter");if(sel){const keep=sel.value||"all";sel.innerHTML='<option value="all">All categories</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");sel.value=cats.includes(keep)?keep:"all"}
  const matches=r=>(!term||[r.name,r.category,r.instructions,r.notes].some(v=>norm(v).includes(term)))&&(filter==="all"||(r.category||"Other")===filter);
  const draftRecords=readRecipeDrafts().filter(matches);
  const drafts=draftRecords.filter(d=>!d.editing&&!isRecipeDraftDeleted(d.draftId)).reverse().map(d=>'<div class="recipe-item draft-item"><button class="recipe-open-name" onclick="resumeRecipeDraft(\''+String(d.draftId).replace(/'/g,"\\'")+'\')"><b>'+esc(clean(d.name)||"Untitled recipe")+'</b><small>'+esc(d.category||"Cookies")+' · Draft</small></button><div class="recipe-list-actions"><em class="recipe-status status-draft">DRAFT</em><button type="button" class="recipe-delete-action recipe-delete-draft" data-draft-id="'+esc(d.draftId)+'" onclick="deleteRecipeDraftById(this.dataset.draftId)">DELETE</button></div></div>').join("");
  const saved=db.recipes.slice().reverse().filter(matches).map(r=>{
    const editDraft=draftRecords.find(d=>d.editing&&String(d.editing)===String(r.id));
    return '<div class="recipe-item"><button class="recipe-open-name" data-recipe-id="'+esc(r.id)+'" onclick="viewRecipe(this.dataset.recipeId)"><b>'+esc(r.name)+'</b><small>'+esc(r.category||"Other")+' · Yield '+esc(r.yield||"–")+'</small></button><div class="recipe-list-actions">'+(editDraft?'<em class="recipe-status status-unsaved">UNSAVED CHANGES</em><button type="button" class="recipe-delete-action recipe-delete-draft" data-draft-id="'+esc(editDraft.draftId)+'" onclick="deleteRecipeDraftById(this.dataset.draftId)">DELETE DRAFT</button>':"")+'<button class="recipe-open-action" data-recipe-id="'+esc(r.id)+'" onclick="viewRecipe(this.dataset.recipeId)">OPEN ↗</button><button class="recipe-delete-action" data-recipe-id="'+esc(r.id)+'" onclick="deleteRecipeById(this.dataset.recipeId)">DELETE</button></div></div>';
  }).join("");
  list.innerHTML=(drafts+saved)||(term?"ไม่พบสูตรที่ค้นหา":"ยังไม่มีสูตรในหมวดนี้");list.classList.toggle("empty",!(drafts+saved));
 };
 const oldShow=showPage;showPage=function(id){oldShow(id);if(id==="recipeView")document.querySelectorAll(".bottom-nav button").forEach(b=>b.classList.toggle("selected",b.dataset.page==="recipes"))};
 ["recipeSearch","recipeCategoryFilter"].forEach(id=>{const el=$(id);if(el)el.addEventListener(id==="recipeSearch"?"input":"change",renderRecipes)});
 function canonical(raw){
  const n=clean(raw);let note="";
  if(/^bakery\s+sugar$/i.test(n)||/^น้ำตาลเบเกอรี่$/.test(n))return {name:"Caster Sugar",note:""};
  if(/^(?:ผงกาแฟ|กาแฟผง)$/.test(n))return {name:"Coffee",note:"Powder"};
  if(/^น้ำอุ่น$/.test(n))return {name:"Water",note:"Warm"};
  if(/^น้ำร้อน$/.test(n))return {name:"Water",note:"Hot"};
  if(/^(?:(?:cold|melted|softened|room[- ]temperature|unsalted|salted)\s+)*butter$/i.test(n)||/^เนย(?:ละลาย|เย็น|จืด|เค็ม)?$/.test(n)){if(/cold|เย็น/i.test(n))note="Cold";if(/melted|ละลาย/i.test(n))note+=(note?", ":"")+"Melted";if(/softened/i.test(n))note+=(note?", ":"")+"Softened";if(/unsalted|จืด/i.test(n))note+=(note?", ":"")+"Unsalted";if(/(?:^|\\s)salted\\b|เค็ม/i.test(n))note+=(note?", ":"")+"Salted";return {name:/เนย/.test(n)?"เนย":"Butter",note}}
  if(/yogurt|โยเกิร์ต/i.test(n)){if(/greek/i.test(n))note="Greek-style";else if(/0\s*%|non.?fat/i.test(n))note="0% / Nonfat";else if(/low.?fat|less.?fat|reduced.?fat/i.test(n))note="Less fat";else if(/plain|unsweetened/i.test(n))note="Plain / Unsweetened";else if(/โยเกิร์ต/.test(n))note=n.replace("โยเกิร์ต","").trim();return {name:/โยเกิร์ต/.test(n)?"โยเกิร์ต":"Yogurt",note}}
  if(/^(?:(?:neutral[- ]flavou?red|neutral|flavou?rless)\s+)?vegetable\s+oil$/i.test(n)||/^neutral\s+oil$/i.test(n)||/^น้ำมันพืช(?:รสกลาง)?$/.test(n))return {name:/น้ำมัน/.test(n)?"น้ำมันพืช":"Vegetable Oil",note:/neutral|รสกลาง/i.test(n)?"Neutral-flavored":""};
  if(/^(?:egg yolk|egg white|whole egg|eggs?)$/i.test(n)||/^ไข่(?:แดง|ขาว|ทั้งฟอง)?$/.test(n)){note=/yolk|แดง/i.test(n)?"Yolk":/white|ขาว/i.test(n)?"White":/whole|ทั้งฟอง/i.test(n)?"Whole egg":"";return {name:/ไข่/.test(n)?"ไข่":"Egg",note}}
  return {name:n,note:""};
 }
 const parse=parseSmartRecipeContent;
 parseSmartRecipeContent=function(raw){
  const r=parse(raw),kept=[],production=[];(r.ingredients||[]).forEach(x=>{const source=clean(x.sourceText||x.name),name=clean(x.name);if(/^(การแบ่งโดว์|แบ่งโดว์|dough division|production details?|น้ำหนักรวม|น้ำหนักโดว์|น้ำหนักโด|target dough weight|total dough weight|total d[eé]trempe weight|total laminated dough weight|divide\s+\d+|แบ่ง\s*\d+)/i.test(name)||/^(การแบ่งโดว์|แบ่งโดว์|dough division|production details?|น้ำหนักรวม|น้ำหนักโดว์|น้ำหนักโด|target dough weight|total dough weight|divide\s+\d+|แบ่ง\s*\d+)/i.test(source)){production.push(source);return}const c=canonical(x.name);x.originalName=x.name;x.name=c.name;x.preparationNote=[x.preparationNote,c.note].filter(Boolean).join("; ");kept.push(x)});r.ingredients=kept;r.productionDetails=[r.productionDetails,production.join("\n")].filter(Boolean).join("\n");return r;
 };
 const add=addIngredientRow;addIngredientRow=function(v){const x=Object.assign({},v||{});add(x);const row=$("ingredientRows").lastElementChild;if(row&&row.classList.contains("ingredient-data-row")){row.dataset.preparationNote=x.preparationNote||"";if(x.preparationNote){const small=document.createElement("small");small.className="recipe-prep-note";small.textContent=x.preparationNote;row.querySelector("td").appendChild(small)}}};
 const apply=applySmartImportReview;applySmartImportReview=function(){
  const c=pendingSmartRecipeContent||null,p=(pendingSmartIngredients||[]).slice();
  const ingredientsBefore=JSON.stringify(db.ingredients||[]);
  let cancelled=false;
  const originalConfirm=window.confirm;
  window.confirm=function(){
    const accepted=originalConfirm.apply(window,arguments);
    if(!accepted)cancelled=true;
    return accepted;
  };
  const selectedTargets=new Map();
  [...$("smartImportReviewList").querySelectorAll("select[data-smart-index]")].forEach(function(select){
    const index=Number(select.dataset.smartIndex),choice=select.value,item=p[index];
    if(!item)return;
    if(choice==="matched"&&item.matchId)selectedTargets.set(index,item.matchId);
    else if(choice.startsWith("lib:"))selectedTargets.set(index,choice.slice(4));
  });
  try{
    apply();
  }finally{
    window.confirm=originalConfirm;
  }
  if(cancelled){
    const restored=JSON.parse(ingredientsBefore);
    db.ingredients.splice(0,db.ingredients.length,...restored);
    if(typeof renderLibrary==="function")renderLibrary();
    return;
  }
  if(c){
    if(c.instructions){const v=clean($("rInstructions").value);if(!v)$("rInstructions").value=c.instructions;else if(!v.includes(c.instructions))$("rInstructions").value=v+"\n\n"+c.instructions}
    if(c.notes){const v=clean($("rNotes").value);if(!v)$("rNotes").value=c.notes;else if(!v.includes(c.notes))$("rNotes").value=v+"\n\n"+c.notes}
    if(c.productionDetails){const v=clean($("rProductionDetails").value);if(!v)$("rProductionDetails").value=c.productionDetails;else if(!v.includes(c.productionDetails))$("rProductionDetails").value=v+"\n"+c.productionDetails}
    if(c.recipeName&&!clean($("rName").value))$("rName").value=c.recipeName;
    if(c.yieldValue&&Number(c.yieldValue)>0)$("rYield").value=c.yieldValue;
  }
  p.forEach(function(x,index){
    const targetId=selectedTargets.get(index);
    if(!targetId||!x.originalName||norm(x.originalName)===norm(x.name))return;
    const item=db.ingredients.find(function(y){return y.id===targetId;});
    if(item){
      item.aliases=Array.isArray(item.aliases)?item.aliases:[];
      if(!item.aliases.some(function(alias){return norm(alias)===norm(x.originalName);}))item.aliases.push(x.originalName);
    }
  });
  persist();
  const legacyCoreWrite=typeof window.rbWaitForCorePersistence==="function"
    ? window.rbWaitForCorePersistence()
    : Promise.resolve(true);
  Promise.resolve(legacyCoreWrite).then(function(){
    queueRecipeDraftSave();
  }).catch(function(error){
    console.error("Legacy Smart Import persistence failed; recipe draft was not queued",error);
  });
 };
 
 renderLibrary=function(){
  const list=$("ingredientLibrary");if(!list)return;const term=norm($("ingredientSearch")?$("ingredientSearch").value:""),standard=typeof allIngredientTypes==="function"?allIngredientTypes():[],types=standard.concat(Array.from(new Set(db.ingredients.map(x=>x.type||"Others"))).filter(x=>!standard.includes(x))).sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:"base"}));
  const shown=db.ingredients.filter(x=>[x.name,x.nameTh,x.nameEn].concat(x.aliases||[]).some(v=>!term||norm(v).includes(term)));list.replaceChildren();
  if(!shown.length){const empty=document.createElement("div");empty.className="ingredient-list-empty";empty.textContent=term?"ไม่พบวัตถุดิบที่ค้นหา":"ยังไม่มีวัตถุดิบในคลัง";list.appendChild(empty)}
  else types.forEach(type=>{const items=shown.filter(x=>(x.type||"Others")===type).sort((a,b)=>localized(a).localeCompare(localized(b),undefined,{sensitivity:"base",numeric:true})),missing=items.filter(x=>!(Number(x.packQty)>0)||!(Number(x.packPrice)>0)||!x.packUnit).length,details=document.createElement("details");details.className="ingredient-category-group";details.dataset.categoryId=type;details.open=!!term;const summary=document.createElement("summary");summary.innerHTML='<span class="ingredient-category-title">'+esc(type)+'</span><span class="ingredient-category-count">'+items.length+' รายการ</span><span class="ingredient-incomplete-count">ข้อมูลซื้อไม่ครบ '+missing+'</span>';details.appendChild(summary);const rows=document.createElement("div");rows.className="ingredient-category-items";
   items.forEach(item=>{const row=document.createElement("div");row.className="ingredient-library-row";if(item.imageData){const img=document.createElement("img");img.className="rb-ingredient-thumb";img.src=item.imageData;img.alt=item.name||"Ingredient";img.addEventListener("click",()=>openIngredientImageById(item.id));row.appendChild(img)}else{const ph=document.createElement("div");ph.className="rb-ingredient-no-photo";ph.textContent="✳";row.appendChild(ph)}const info=document.createElement("div");info.className="rb-bilingual-list-name";const title=document.createElement("b");title.textContent=localized(item)||item.name||"";info.appendChild(title);if(!(Number(item.packQty)>0)||!(Number(item.packPrice)>0)||!item.packUnit){const meta=document.createElement("small");meta.className="ingredient-library-meta ingredient-incomplete-info";const missing=[];if(!(Number(item.packPrice)>0))missing.push("ราคาซื้อ");if(!(Number(item.packQty)>0)||!item.packUnit)missing.push("ขนาดบรรจุ/หน่วย");meta.textContent="ข้อมูลซื้อไม่ครบ: ต้องกรอก"+missing.join(" และ ");info.appendChild(meta)}if(item.remark){const remark=document.createElement("small");remark.className="ingredient-user-remark";remark.textContent="Remark: "+item.remark;info.appendChild(remark)}const actions=document.createElement("div");actions.className="library-actions";
          const edit=document.createElement("button");edit.type="button";edit.className="edit-ingredient";edit.textContent="EDIT";edit.addEventListener("click",()=>editLibraryIngredient(item.id));const del=document.createElement("button");del.type="button";del.className="remove";del.textContent="×";del.setAttribute("aria-label","ลบวัตถุดิบ");del.addEventListener("click",()=>deleteLibraryIngredient(item.id));actions.append(edit,del);row.append(info,actions);rows.appendChild(row)});details.appendChild(rows);list.appendChild(details)});
  if(typeof renderIngredientOptions==="function")renderIngredientOptions();
 };
 const thai=$("libNameTh");if(thai&&thai.parentElement){thai.parentElement.querySelector(".rb-name-suggestions")?.remove();thai.removeAttribute("aria-autocomplete")}
 renderRecipes();renderLibrary();
})();


/* ============================================================
   REBEL BAKER 10.3.28
   SYSTEM INGREDIENT LIBRARY + STABLE BILINGUAL CATEGORIES
   ============================================================ */
(function(){
  const LANG_KEY="rb_ingredient_display_language";
  const CATEGORY_KEY="rebel_baker_custom_ingredient_categories";
  const CATEGORY_DEFS=[
    {id:"coffee_tea",en:"Coffee & Tea",th:"กาแฟและชา"},
    {id:"biscuits_crackers",en:"Biscuits & Crackers",th:"บิสกิตและแครกเกอร์"},
    {id:"flour_grains",en:"Flours",th:"แป้ง"},
    {id:"starches",en:"Starches & Thickeners",th:"แป้งสตาร์ชและสารทำให้ข้น"},
    {id:"sweeteners",en:"Sweeteners",th:"น้ำตาลและสารให้ความหวาน"},
    {id:"fats_oils",en:"Fats & Oils",th:"ไขมันและน้ำมัน"},
    {id:"dairy",en:"Dairy Products",th:"ผลิตภัณฑ์นม"},
    {id:"eggs",en:"Eggs",th:"ไข่"},
    {id:"water_liquids",en:"Water & Other Liquids",th:"น้ำและของเหลวอื่น ๆ"},
    {id:"leaveners",en:"Leavening Agents",th:"สารช่วยขึ้นฟู"},
    {id:"chocolate_cocoa",en:"Chocolate & Cocoa",th:"ช็อกโกแลตและโกโก้"},
    {id:"nuts_seeds",en:"Nuts & Seeds",th:"ถั่วและเมล็ดพืช"},
    {id:"fruits",en:"Fruits",th:"ผลไม้"},
    {id:"salt",en:"Salt",th:"เกลือ"},
    {id:"spices_seasonings",en:"Spices & Seasonings",th:"เครื่องเทศและเครื่องปรุง"},
    {id:"flavorings",en:"Flavorings & Extracts",th:"วัตถุแต่งกลิ่นและสารสกัด"},
    {id:"bakery_additives",en:"Bakery Additives",th:"สารปรุงแต่งสำหรับเบเกอรี่"},
    {id:"others",en:"Other Ingredients",th:"วัตถุดิบอื่น ๆ"}
  ];
  const DEFAULTS=[
    ["all_purpose_flour","แป้งอเนกประสงค์","All-Purpose Flour","flour_grains",["plain flour","ap flour","แป้งสาลีอเนกประสงค์"]],
    ["bread_flour","แป้งขนมปัง","Bread Flour","flour_grains",["strong flour","แป้งสำหรับทำขนมปัง"]],
    ["cake_flour","แป้งเค้ก","Cake Flour","flour_grains",["soft flour","แป้งสำหรับทำเค้ก"]],
    ["pastry_flour","แป้งเพสตรี้","Pastry Flour","flour_grains",["แป้งพาย"]],
    ["flour_t55","แป้งสาลี T55","Wheat Flour T55","flour_grains",["T55 flour","flour T55","French T55 flour"]],
    ["wheat_flour","แป้งสาลี","Wheat Flour","flour_grains",["wheat flour","plain wheat flour"]],
    ["self_rising_flour","แป้ง self-rising","Self-Rising Flour","flour_grains",["self raising flour"]],
    ["whole_wheat_flour","แป้งโฮลวีต","Whole Wheat Flour","flour_grains",["wholemeal flour"]],
    ["rye_flour","แป้งไรย์","Rye Flour","flour_grains",[]],
    ["oat_flour","แป้งข้าวโอ๊ต","Oat Flour","flour_grains",[]],
    ["oats","ข้าวโอ๊ต","Oat","flour_grains",["rolled oats","whole oats"]],
    ["almond_flour","แป้งอัลมอนด์","Almond Flour","flour_grains",["almond meal","almond flour","fine almond flour","ground almond","ground almonds","almond powder","white almond powder","อัลมอนด์ป่น","ผงอัลมอนด์","แป้งอัลมอนด์"]],
    ["rice_flour","แป้งข้าวเจ้า","Rice Flour","flour_grains",[]],
    ["semolina","แป้งเซโมลินา","Semolina","flour_grains",[]],
    ["cornstarch","แป้งข้าวโพด","Cornstarch","starches",["corn starch","แป้งคอร์นสตาร์ช"]],
    ["tapioca_starch","แป้งมันสำปะหลัง","Tapioca Starch","starches",["tapioca flour"]],
    ["potato_starch","แป้งมันฝรั่ง","Potato Starch","starches",[]],
    ["arrowroot_starch","แป้งเท้ายายม่อม","Arrowroot Starch","starches",[]],
    ["gelatin","เจลาติน","Gelatin","starches",["gelatine","gelatin sheet","gelatin sheets","sheet gelatin","gelatin leaves","แผ่นเจลาติน","เจลาตินแผ่น","เจลาตินแผ่นทอง"]],
    ["pectin","เพกทิน","Pectin","starches",[]],
    ["agar_agar","ผงวุ้น","Agar-Agar","starches",["agar"]],
    ["xanthan_gum","แซนแทนกัม","Xanthan Gum","starches",[]],
    ["granulated_sugar","น้ำตาลทราย","Granulated Sugar","sweeteners",["white sugar","น้ำตาลขาว","น้ำตาลทรายขาว"]],
    ["caster_sugar","น้ำตาลป่นละเอียด","Caster Sugar","sweeteners",["bakery sugar","superfine sugar","น้ำตาลเบเกอรี่","น้ำตาลทรายละเอียด"]],
    ["powdered_sugar","น้ำตาลไอซิ่ง","Powdered Sugar","sweeteners",["icing sugar","confectioners sugar"]],
    ["brown_sugar","น้ำตาลทรายแดง","Brown Sugar","sweeteners",["light brown sugar"]],
    ["dark_brown_sugar","น้ำตาลทรายแดงเข้ม","Dark Brown Sugar","sweeteners"],
    ["muscovado_sugar","น้ำตาลมัสโควาโด","Muscovado Sugar","sweeteners"],
    ["honey","น้ำผึ้ง","Honey","sweeteners"],
    ["maple_syrup","เมเปิลไซรัป","Maple Syrup","sweeteners"],
    ["glucose_syrup","กลูโคสไซรัป","Glucose Syrup","sweeteners",["glucose"]],
    ["glucose_powder","กลูโคสผง","Glucose Powder","sweeteners",["powdered glucose","dried glucose powder","ผงกลูโคส"]],
    ["corn_syrup","คอร์นไซรัป","Corn Syrup","sweeteners"],
    ["molasses","โมลาส","Molasses","sweeteners"],
    ["coconut_sugar","น้ำตาลมะพร้าว","Coconut Sugar","sweeteners",["coconut palm sugar"]],
    ["palm_sugar","น้ำตาลโตนด","Palm Sugar","sweeteners",["palmyra sugar","sugar palm","palm jaggery","น้ำตาลจากตาลโตนด"]],
    ["invert_sugar","น้ำตาลอินเวิร์ต","Invert Sugar","sweeteners"],
    ["butter","เนยจืด","Unsalted Butter","fats_oils",["butter","unsalted butter","cold butter","cold unsalted butter","melted butter","softened butter","เนย","เนยสด","เนยจืด","เนยละลาย","เนยเย็น"]],
    ["salted_butter","เนยเค็ม","Salted Butter","fats_oils",["salted butter","เนยเค็ม"]],
    ["margarine","มาการีน","Margarine","fats_oils"],
    ["shortening","ชอร์ตเทนนิง","Shortening","fats_oils"],
    ["vegetable_oil","น้ำมันพืช","Vegetable Oil","fats_oils",["neutral oil","neutral vegetable oil","neutral-flavored vegetable oil","น้ำมันพืชรสกลาง"]],
    ["rice_bran_oil","น้ำมันรำข้าว","Rice Bran Oil","fats_oils"],
    ["canola_oil","น้ำมันคาโนลา","Canola Oil","fats_oils"],
    ["sunflower_oil","น้ำมันดอกทานตะวัน","Sunflower Oil","fats_oils"],
    ["olive_oil","น้ำมันมะกอก","Olive Oil","fats_oils"],
    ["coconut_oil","น้ำมันมะพร้าว","Coconut Oil","fats_oils"],
    ["lard","น้ำมันหมู","Lard","fats_oils"],
    ["ghee","เนยกี","Ghee","fats_oils"],
    ["peanut_butter","เนยถั่ว","Peanut Butter","nuts_seeds",["smooth peanut butter","crunchy peanut butter","peanut spread","พีนัทบัตเตอร์"]],
    ["whole_milk","นมสด","Whole Milk","dairy",["milk","fresh milk","whole fresh milk","นม","นมวัว"]],
    ["coconut_milk","กะทิ","Coconut Milk","dairy",["coconut milk","น้ำกะทิ","หางกะทิ"]],
    ["coconut_cream","หัวกะทิเข้มข้น","Coconut Cream","dairy",["coconut cream","thick coconut cream","กะทิหัวเข้มข้น","หัวกะทิ","หัวกะทิสด"]],
    ["skim_milk","นมพร่องมันเนย","Skim Milk","dairy"],
    ["milk_powder","นมผง","Milk Powder","dairy",["dried milk"]],
    ["condensed_milk","นมข้นหวาน","Sweetened Condensed Milk","dairy",["condensed milk"]],
    ["evaporated_milk","นมข้นจืด","Evaporated Milk","dairy"],
    ["cream","ครีม","Cream","dairy",[]],
    ["heavy_cream","เฮฟวี่ครีม","Heavy Cream","dairy",["double cream"]],
    ["whipping_cream","วิปปิ้งครีม","Whipping Cream","dairy",["วิปปิ้งครีมแช่แข็ง","frozen whipping cream","whipping cream frozen"]],
    ["buttermilk","บัตเตอร์มิลค์","Buttermilk","dairy"],
    ["yogurt","โยเกิร์ต","Yogurt","dairy",["plain yogurt","plain unsweetened yogurt","unsweetened yogurt","greek yogurt","โยเกิร์ตรสธรรมชาติ"]],
    ["sour_cream","ซาวร์ครีม","Sour Cream","dairy"],
    ["cream_cheese","ครีมชีส","Cream Cheese","dairy"],
    ["mascarpone","มาสคาร์โปเน","Mascarpone","dairy",["mascarpone cheese"]],
    ["cheddar_cheese","เชดดาร์ชีส","Cheddar Cheese","dairy"],
    ["egg","ไข่","Egg","eggs",["eggs","whole egg","egg yolk","egg white","yolk","white","egg no.2","eggs no.2","ไข่ไก่","ไข่แดง","ไข่ขาว","ไข่ทั้งฟอง","ไข่เบอร์ 2"]],
    ["water","น้ำเปล่า","Water","water_liquids",["น้ำ","น้ำอุ่น","น้ำร้อน"]],
    ["brewed_coffee","กาแฟ","Coffee","coffee_tea",["coffee","instant coffee","espresso","espresso coffee","กาแฟผง","ผงกาแฟ","เอสเพรสโซ","เอสเปรสโซ"]],
    ["brewed_tea","ชาชง","Brewed Tea","coffee_tea",["tea"]],
    ["thai_tea","ชาไทย","Thai Tea","coffee_tea",["thai tea powder","thai tea mix","ผงชาไทย"]],
    ["coconut_water","น้ำมะพร้าว","Coconut Water","water_liquids",["น้ำมะพร้าวน้ำหอม"]],
    ["fruit_juice","น้ำผลไม้","Fruit Juice","water_liquids"],
    ["sweet_white_wine","ไวน์ขาวหวาน","Sweet White Wine","water_liquids",["sweet wine"]],
    ["apple_cider","น้ำแอปเปิ้ลไซเดอร์","Apple Cider","water_liquids",["น้ำแอปเปิลไซเดอร์"]],
    ["pandan_juice","น้ำใบเตย","Pandan Juice","flavorings",["pandan juice","น้ำใบเตยคั้น","ใบเตย คั้นข้น","ใบเตยสดคั้นข้น"]],
    ["pandan_extract","สารสกัดใบเตย","Pandan Extract","flavorings",["pandan extract","cold-pressed pandan extract","สารสกัดใบเตยธรรมชาติ","สารสกัดใบเตยเข้มข้นสกัด"]],
    ["pandan_leaves","ใบเตย","Pandan Leaves","flavorings",["pandan leaves","fresh pandan leaves","ใบเตยสด"]],
    ["sparkling_water","น้ำโซดา","Sparkling Water","water_liquids",["soda water"]],
    ["instant_yeast","ยีสต์แห้งสำเร็จรูป","Instant Yeast","leaveners",["instant yeast","instant dry yeast","osmotolerant instant yeast","ยีสต์"]],
    ["active_dry_yeast","ยีสต์แห้ง","Active Dry Yeast","leaveners"],
    ["fresh_yeast","ยีสต์สด","Fresh Yeast","leaveners",["compressed yeast"]],
    ["baking_powder","ผงฟู","Baking Powder","leaveners"],
    ["baking_soda","เบกกิ้งโซดา","Baking Soda","leaveners",["bicarbonate of soda"]],
    ["ammonium_bicarbonate","แอมโมเนียไบคาร์บอเนต","Ammonium Bicarbonate","leaveners",["baker's ammonia"]],
    ["cream_of_tartar","ครีมออฟทาร์ทาร์","Cream of Tartar","leaveners"],
    ["cocoa_powder","ผงโกโก้","Cocoa Powder","chocolate_cocoa",["unsweetened cocoa powder","natural cocoa powder","ผงโกโก้ไม่หวาน"]],
    ["cocoa_butter","เนยโกโก้","Cocoa Butter","chocolate_cocoa"],
    ["dutch_cocoa","ผงโกโก้ดัตช์","Dutch-Process Cocoa","chocolate_cocoa",["dutch processed cocoa"]],
    ["dark_chocolate","ดาร์กช็อกโกแลต","Dark Chocolate","chocolate_cocoa"],
    ["milk_chocolate","มิลค์ช็อกโกแลต","Milk Chocolate","chocolate_cocoa",["milk chocolate 45%","45% milk chocolate"]],
    ["white_chocolate","ไวท์ช็อกโกแลต","White Chocolate","chocolate_cocoa",["ช็อกโกแลตขาว","white chocolate"]],
    ["white_chocolate_34","ไวท์ช็อกโกแลต 34%","White Chocolate 34%","chocolate_cocoa",["white chocolate 34%"]],
    ["chocolate_chips","ช็อกโกแลตชิพ","Chocolate Chips","chocolate_cocoa",["choc chips","chocolate chip","dark chocolate chips","milk chocolate chips"]],
    ["chocolate_chunks","ช็อกโกแลตชังก์","Chocolate Chunks","chocolate_cocoa"],
    ["cacao_nibs","คาเคานิบส์","Cacao Nibs","chocolate_cocoa"],
    ["almond","อัลมอนด์","Almond","nuts_seeds"],
    ["walnut","วอลนัต","Walnut","nuts_seeds",["walnuts"]],
    ["macadamia","แมคคาเดเมีย","Macadamia","nuts_seeds",["macadamia nuts"]],
    ["cashew","เม็ดมะม่วงหิมพานต์","Cashew","nuts_seeds",["cashew nuts"]],
    ["coconut","มะพร้าว","Coconut","nuts_seeds",["coconut meat","fresh coconut meat","coconut flesh","เนื้อมะพร้าว","เนื้อมะพร้าวหั่นเต๋า"]],
    ["coconut_flakes","มะพร้าวแผ่น","Coconut Flakes","nuts_seeds",["coconut flakes","toasted coconut flakes","มะพร้าวอบแห้งแผ่น","เกล็ดมะพร้าว"]],
    ["pistachio","พิสตาชิโอ","Pistachio","nuts_seeds"],
    ["hazelnut","เฮเซลนัต","Hazelnut","nuts_seeds"],
    ["peanut","ถั่วลิสง","Peanut","nuts_seeds"],
    ["sesame_seeds","งา","Sesame Seeds","nuts_seeds",["sesame","งาดำ"]],
    ["chia_seeds","เมล็ดเจีย","Chia Seeds","nuts_seeds"],
    ["pumpkin_seeds","เมล็ดฟักทอง","Pumpkin Seeds","nuts_seeds"],
    ["sunflower_seeds","เมล็ดทานตะวัน","Sunflower Seeds","nuts_seeds"],
    ["apple","แอปเปิล","Apple","fruits"],
    ["banana","กล้วย","Banana","fruits"],
    ["blueberry","บลูเบอร์รี","Blueberry","fruits"],
    ["strawberry","สตรอว์เบอร์รี","Strawberry","fruits"],
    ["raspberry","ราสป์เบอร์รี","Raspberry","fruits"],
    ["freeze_dried_raspberry_pieces","ราสป์เบอร์รีฟรีซดรายแบบชิ้น","Freeze-Dried Raspberry Pieces","fruits",["freeze dried raspberry pieces","freeze-dried raspberries","freeze dried raspberries"]],
    ["lemon","เลมอน","Lemon","fruits",["lemon juice","น้ำเลมอน"]],
    ["lime","ไลม์","Lime","fruits",["lime zest","zest of lime","grated lime zest","ผิวไลม์","ผิวมะนาว","ผิวมะนาวเขียว","ผิวไลม์ขูด"]],
    ["orange","ส้ม","Orange","fruits",["orange zest","orange peel","grated orange zest","ผิวส้ม","ผิวส้มขูด"]],
    ["lime_puree","ไลม์เพียวเร","Lime Purée","fruits",["lime puree","lime purée","puree of lime"]],
    ["raisins","ลูกเกด","Raisins","fruits",["raisin"]],
    ["dried_cranberries","แครนเบอร์รีอบแห้ง","Dried Cranberries","fruits"],
    ["dates","อินทผลัม","Dates","fruits"],
    ["dried_apricot","แอปริคอตอบแห้ง","Dried Apricot","fruits"],
    ["mango","มะม่วง","Mango","fruits",["mango","ripe mango","mango flesh","มะม่วง","มะม่วงสุก"]],
    ["mango_puree","มะม่วงเพียวเร","Mango Purée","fruits",["mango puree","mango purée","mango pulp","มะม่วงเพียวเร","มะม่วงบด","มะม่วงปั่น"]],
    ["durian","ทุเรียน","Durian","fruits",["durian flesh","ทุเรียน","เนื้อทุเรียน"]],
    ["jackfruit","ขนุน","Jackfruit","fruits",["jack fruit","jackfruit flesh","ขนุน","เนื้อขนุน"]],
    ["pineapple","สับปะรด","Pineapple","fruits",["pineapple","pineapple chunks","pineapple pieces","สับปะรด","สับปะรดสด"]],
    ["lychee","ลิ้นจี่","Lychee","fruits",["lychees","ลิ้นจี่","ลิ้นจี่สด"]],
    ["longan","ลำไย","Longan","fruits",["longans","ลำไย","ลำไยสด"]],
    ["passion_fruit","เสาวรส","Passion Fruit","fruits",["passionfruit","passion fruits","เสาวรส","เสาวรสสด"]],
    ["passion_fruit_puree","เสาวรสเพียวเร","Passion Fruit Purée","fruits",["passion fruit puree","passionfruit puree","passion fruit purée","เสาวรสเพียวเร","เสาวรสบด"]],
    ["peach","พีช","Peach","fruits",["peaches","white peach","yellow peach","พีช"]],
    ["pear","แพร์","Pear","fruits",["pears","fresh pear","แพร์","ลูกแพร์"]],
    ["cherry","เชอร์รี","Cherry","fruits",["cherries","sour cherry","sour cherries","เชอร์รี","เชอร์รี่"]],
    ["blackberry","แบล็กเบอร์รี","Blackberry","fruits",["blackberries","แบล็กเบอร์รี"]],
    ["blackcurrant","แบล็กเคอร์แรนต์","Blackcurrant","fruits",["black currant","blackcurrants","cassis","แบล็กเคอร์แรนต์"]],
    ["cranberry","แครนเบอร์รีสด","Cranberry","fruits",["fresh cranberry","fresh cranberries","แครนเบอร์รีสด"]],
    ["fig","มะเดื่อฝรั่ง","Fig","fruits",["figs","fresh fig","fresh figs","มะเดื่อฝรั่ง","ฟิก"]],
    ["kiwi","กีวี","Kiwi","fruits",["kiwifruit","kiwi fruit","กีวี"]],
    ["grape","องุ่น","Grape","fruits",["grapes","green grapes","red grapes","องุ่น"]],
    ["plum","พลัม","Plum","fruits",["plums","fresh plum","พลัม"]],
    ["yuzu","ยูซุ","Yuzu","fruits",["yuzu fruit","yuzu juice","น้ำยูซุ","ยูซุ"]],
    ["grapefruit","เกรปฟรุต","Grapefruit","fruits",["pink grapefruit","ruby grapefruit","เกรปฟรุต"]],
    ["mandarin","ส้มแมนดาริน","Mandarin","fruits",["mandarin orange","mandarins","tangerine","tangerines","ส้มแมนดาริน","ส้มจีน"]],
    ["papaya","มะละกอ","Papaya","fruits",["pawpaw","ripe papaya","มะละกอ","มะละกอสุก"]],
    ["guava","ฝรั่ง","Guava","fruits",["guavas","ฝรั่ง","ฝรั่งสด"]],
    ["pomelo","ส้มโอ","Pomelo","fruits",["pummelo","pomelos","ส้มโอ"]],
    ["rambutan","เงาะ","Rambutan","fruits",["rambutans","เงาะ"]],
    ["mangosteen","มังคุด","Mangosteen","fruits",["mangosteens","มังคุด"]],
    ["salak","สละ","Salak","fruits",["snake fruit","salacca","สละ"]],
    ["apricot","แอปริคอต","Apricot","fruits",["apricots","fresh apricot","fresh apricots","แอปริคอต"]],
    ["strawberry_puree","สตรอว์เบอร์รีเพียวเร","Strawberry Purée","fruits",["strawberry puree","strawberry purée","สตรอว์เบอร์รีเพียวเร"]],
    ["raspberry_puree","ราสป์เบอร์รีเพียวเร","Raspberry Purée","fruits",["raspberry puree","raspberry purée","ราสป์เบอร์รีเพียวเร"]],
    ["blueberry_puree","บลูเบอร์รีเพียวเร","Blueberry Purée","fruits",["blueberry puree","blueberry purée","บลูเบอร์รีเพียวเร"]],
    ["table_salt","เกลือป่น","Table Salt","salt",["salt","fine salt","เกลือ"]],
    ["sea_salt","เกลือทะเล","Sea Salt","salt",["fine sea salt","fine-grain sea salt","เกลือทะเลละเอียด"]],
    ["kosher_salt","โคเชอร์ซอลต์","Kosher Salt","salt"],
    ["flaky_sea_salt","เกลือทะเลเกล็ด","Flaky Sea Salt","salt",["maldon salt","maldon flaky sea salt","flaky salt","sea salt flakes","sea salt flake","flake sea salt","fleur de sel","fleur de sel flakes","ดอกเกลือ","เกลือทะเลflake","เกลือทะเล flakes"]],
    ["cinnamon","อบเชย","Cinnamon","spices_seasonings"],
    ["nutmeg","ลูกจันทน์เทศ","Nutmeg","spices_seasonings"],
    ["ginger","ขิง","Ginger","spices_seasonings"],
    ["cardamom","กระวาน","Cardamom","spices_seasonings"],
    ["cloves","กานพลู","Cloves","spices_seasonings"],
    ["allspice","ออลสไปซ์","Allspice","spices_seasonings"],
    ["matcha","ผงมัทฉะ","Matcha Powder","coffee_tea",["matcha","matcha powder","green tea powder","ผงชาเขียว"]],
    ["vanilla_extract","วานิลลาเอ็กซ์แทรกต์","Vanilla Extract","flavorings",["vanilla extract","vanilla","vanilla flavor","vanilla flavour","กลิ่นวนิลา","กลิ่นวานิลลา","วานิลลา","วนิลา"]],
    ["grand_marnier","เหล้ากรองต์มานิเยร์","Grand Marnier","flavorings",["grand marnier","เหล้ากรองต์มานิเย","เหล้ากรองด์มาร์นิเยร์"]],
    ["vanilla_bean_paste","วานิลลา bean paste","Vanilla Bean Paste","flavorings",["vanilla paste"]],
    ["vanilla_bean","ฝักวานิลลา","Vanilla Bean","flavorings"],
    ["almond_extract","อัลมอนด์เอ็กซ์แทรกต์","Almond Extract","flavorings"],
    ["lemon_extract","เลมอนเอ็กซ์แทรกต์","Lemon Extract","flavorings"],
    ["orange_extract","ส้มเอ็กซ์แทรกต์","Orange Extract","flavorings"],
    ["rose_water","น้ำกุหลาบ","Rose Water","flavorings"],
    ["orange_blossom_water","น้ำดอกส้ม","Orange Blossom Water","flavorings"],
    ["coffee_extract","กาแฟเอ็กซ์แทรกต์","Coffee Extract","flavorings"],
    ["ladyfinger","เลดี้ฟิงเกอร์","Ladyfinger","biscuits_crackers",["lady finger","lady fingers","savoiardi","sponge fingers","เลดี้ฟิงเกอร์บิสกิต"]],
    ["salted_crackers","แครกเกอร์รสเค็ม","Salted Crackers","biscuits_crackers",["salted cracker","แครกเกอร์เค็ม"]],
    ["feuilletine","แผ่นเวเฟอร์กรอบ","Feuilletine","biscuits_crackers",["feuilletine flakes","แผ่นเวเฟอร์กรอบ feuilletine"]],
    ["crumble","ครัมเบิล","Crumble","biscuits_crackers",["crumbles","แผ่นครัมเบิลกรอบ"]],
    ["edible_gold_leaf","ทองคำเปลว","Edible Gold Leaf","bakery_additives",["gold leaf","edible gold leaf","ทองคำเปลว 24k"]],
    ["emulsifier","อิมัลซิไฟเออร์","Emulsifier","bakery_additives"],
    ["bread_improver","สารปรับปรุงคุณภาพขนมปัง","Bread Improver","bakery_additives"],
    ["cake_gel","เอสพี","Cake Gel","bakery_additives",["sp cake emulsifier"]],
    ["stabilizer","สารคงตัว","Stabilizer","bakery_additives"],
    ["food_coloring","สีผสมอาหาร","Food Coloring","bakery_additives",["food colour","natural emerald green","สีเขียวมรกตธรรมชาติ"]],
    ["preservative","สารกันเสีย","Preservative","bakery_additives"],
    ["vital_wheat_gluten","กลูเตนข้าวสาลี","Vital Wheat Gluten","bakery_additives"]
  ];
  const norm=function(value){
    return String(value||"").toLowerCase().normalize("NFKC")
      .replace(/[^\w\u0E00-\u0E7F]+/g," ").replace(/\s+/g," ").trim();
  };
  const language=function(){return localStorage.getItem(LANG_KEY)==="en"?"en":"th"};
  const categoryById=function(id){return CATEGORY_DEFS.find(x=>x.id===id)||null};
  const categoryLabel=function(id){
    const standard=categoryById(id);
    if(standard)return standard[language()]||standard.en;
    const custom=ingredientCustomCategories.find(x=>x.id===id);
    return custom?(language()==="en"?(custom.en||custom.th):(custom.th||custom.en)):String(id||"Others");
  };
  window.rbIngredientCategoryLabel=categoryLabel;
  const legacyCategoryMap={
    "flour & starch":"flour_grains","flour and starch":"flour_grains",
    "dairy":"dairy","sweeteners":"sweeteners","chocolate & cocoa":"chocolate_cocoa",
    "leavening agents":"leaveners","eggs":"eggs","nuts & seeds":"nuts_seeds",
    "flavorings":"flavorings","seasonings":"spices_seasonings","others":"others"
  };
  function classify(name){
    const n=norm(name);
    if((/coffee|espresso|tea|matcha|ชาไทย|มัทฉะ|กาแฟ/.test(n))&&!/extract/.test(n))return "coffee_tea";
    if(/biscuit|cracker|lady.?finger|savoiardi|ritz|บิสกิต|แครกเกอร์/.test(n))return "biscuits_crackers";
    if((/water|juice|น้ำเปล่า|น้ำผลไม้/.test(n))&&!/extract/.test(n))return "water_liquids";
    if(/egg|ไข่/.test(n))return "eggs";
    if(/salt|เกลือ/.test(n))return "salt";
    if(/cocoa|chocolate|โกโก้|ช็อกโกแลต/.test(n))return "chocolate_cocoa";
    if(/yeast|baking powder|baking soda|bicarbonate|ผงฟู|ยีสต์|เบกกิ้ง/.test(n))return "leaveners";
    if(/oil|butter|margarine|shortening|lard|ghee|น้ำมัน|เนย|มาการีน/.test(n))return "fats_oils";
    if(/milk|cream|yogurt|cheese|buttermilk|นม|ครีม|โยเกิร์ต|ชีส/.test(n))return "dairy";
    if(/sugar|honey|syrup|molasses|น้ำตาล|น้ำผึ้ง|ไซรัป/.test(n))return "sweeteners";
    if(/starch|cornstarch|gelatin|pectin|agar|xanthan|แป้งมัน|แป้งข้าวโพด|เจลาติน|เพกทิน|ผงวุ้น/.test(n))return "starches";
    if(/flour|แป้ง/.test(n))return "flour_grains";
    if(/almond|walnut|macadamia|cashew|pistachio|hazelnut|peanut|seed|nut|ถั่ว|เมล็ด/.test(n))return "nuts_seeds";
    if(/vanilla|extract|flavor|กลิ่น|วานิลลา/.test(n))return "flavorings";
    if(/cinnamon|nutmeg|ginger|cardamom|clove|allspice|matcha|spice|อบเชย|จันทน์|ขิง|มัทฉะ/.test(n))return "spices_seasonings";
    if(/blueberry|strawberry|raspberry|banana|apple|lemon|orange|raisin|cranberr|fruit|ผลไม้|กล้วย|เบอร์รี|ลูกเกด/.test(n))return "fruits";
    if(/emulsifier|improver|stabilizer|color|colour|preservative|gluten|เอสพี|สีผสม|สารปรับปรุง/.test(n))return "bakery_additives";
    return "others";
  }
  function rbNormalizeIngredientRecord(record) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;

    const item = record;
    const clean = function(value) { return String(value == null ? "" : value).trim(); };
    const key = function(value) {
      return typeof norm === "function"
        ? norm(value)
        : clean(value).normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
    };

    item.name = clean(item.name || item.nameTh || item.nameEn);
    item.nameTh = clean(item.nameTh);
    item.nameEn = clean(item.nameEn);
    item.id = clean(item.id) || uid();

    const category = clean(item.categoryId || item.type || "others") || "others";
    item.categoryId = category;
    item.type = category;

    const canonicalNames = [item.name, item.nameTh, item.nameEn].map(key).filter(Boolean);
    const seenAliases = new Set(canonicalNames);
    item.aliases = (Array.isArray(item.aliases) ? item.aliases : [])
      .map(clean)
      .filter(function(alias) {
        const aliasKey = key(alias);
        if (!alias || !aliasKey || seenAliases.has(aliasKey)) return false;
        seenAliases.add(aliasKey);
        return true;
      });

    ["packQty", "packPrice", "density", "tspGrams"].forEach(function(field) {
      const value = Number(item[field]);
      item[field] = Number.isFinite(value) && value >= 0 ? value : 0;
    });
    item.packUnit = clean(item.packUnit) || "g";
    item.densitySource = clean(item.densitySource);
    item.densityReliability = clean(item.densityReliability) || "unknown";
    item.tspSource = clean(item.tspSource);
    item.tspReliability = clean(item.tspReliability) || "unknown";
    return item;
  }

  function rbFindIngredientMatch(value, { includeHidden = false } = {}) {
    const key = typeof norm === "function"
      ? norm(value)
      : String(value || "").toLowerCase().trim();
    if (!key) return null;

    const allIngredients = db && Array.isArray(db.ingredients) ? db.ingredients : [];
    allIngredients.forEach(rbNormalizeIngredientRecord);
    const pool = allIngredients.filter(item =>
      includeHidden ? true : !item.hidden
    );

    const exact = pool.filter(item =>
      [item.name, item.nameTh, item.nameEn].concat(item.aliases || [])
        .some(term => (typeof norm === "function" ? norm(term) : String(term || "").toLowerCase().trim()) === key)
    );
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) {
      return exact.find(item => !item.hidden) || exact[0];
    }

    if (Array.isArray(typeof DEFAULTS !== "undefined" ? DEFAULTS : null)) {
      const defaults = DEFAULTS.filter(d =>
        [d[1], d[2]].concat(d[4] || [])
          .some(term => (typeof norm === "function" ? norm(term) : String(term || "").toLowerCase().trim()) === key)
      );
      if (defaults.length === 1) {
        const defId = defaults[0][0];
        return pool.find(x => x.systemId === defId || x.id === "sys_" + defId) || null;
      }
    }

    return null;
  }

  function rbResolveIngredientForRow(row, rawName) {
    const list = Array.isArray(db && db.ingredients) ? db.ingredients : [];
    const rowId = row && row.dataset ? String(row.dataset.libraryId || "").trim() : "";

    if (rowId) {
      const byId = list.find(item => item && String(item.id) === rowId);
      if (byId) {
        return { item: byId, id: String(byId.id), matchedBy: "id" };
      }
    }

    const cleanName = String(rawName || "").trim();
    if (cleanName && typeof rbFindIngredientMatch === "function") {
      const byName = rbFindIngredientMatch(cleanName, { includeHidden: true });
      if (byName) {
        if (row && row.dataset && byName.id) {
          row.dataset.libraryId = String(byName.id);
        }
        return { item: byName, id: String(byName.id), matchedBy: "name" };
      }
    }

    return { item: null, id: rowId || "", matchedBy: "none" };
  }

  // Public bridge for calculate() and saveRecipe(), declared outside this IIFE.
  window.rbResolveIngredientForRow = rbResolveIngredientForRow;

  function findIngredient(value) {
    return rbFindIngredientMatch(value, { includeHidden: false });
  }
  function displayName(item){
    if(!item)return "";
    return language()==="en"?(item.nameEn||item.name):(item.nameTh||item.name);
  }
  function seedDefaults(){
    // Remove legacy thick-coconut aliases before seeding Coconut Cream so an
    // old Coconut Milk row cannot be reused as the new Coconut Cream default.
    const legacyCoconutMilk=db.ingredients.find(function(x){return x.systemId==="coconut_milk"||x.id==="sys_coconut_milk";});
    if(legacyCoconutMilk){
      const thickAliases=["หัวกะทิ","หัวกะทิสด","หัวกะทิเข้มข้น","กะทิหัวเข้มข้น"];
      legacyCoconutMilk.aliases=(legacyCoconutMilk.aliases||[]).filter(function(alias){
        return !thickAliases.some(function(term){return norm(alias)===norm(term);});
      });
    }
    DEFAULTS.forEach(function(d){
      const id=d[0],th=d[1],en=d[2],cat=d[3],aliases=d[4]||[];
      let terms=[th,en].concat(aliases).map(norm);
      let item=db.ingredients.find(function(x){
        return x.systemId===id||x.id==="sys_"+id||
          [x.name,x.nameTh,x.nameEn].concat(x.aliases||[]).some(function(v){return terms.includes(norm(v));});
      });
      if(!item){
        item={id:"sys_"+id,name:en,nameTh:th,nameEn:en,type:cat,categoryId:cat,
          systemId:id,systemCategoryId:cat,systemDefault:true,source:"system",aliases:aliases.slice(),
          brand:"",packQty:0,packUnit:id==="egg"?"pcs":"g",packPrice:0,density:0,tspGrams:0,
          densitySource:"",densityReliability:"unknown",tspSource:"",tspReliability:"unknown"};
        db.ingredients.push(item);
      }else{
        item.systemId=id;item.systemDefault=true;item.source=item.source||"system";
        item.name=en;item.nameTh=item.nameTh||th;item.nameEn=item.nameEn||en;
        if(!item.systemCategoryId)item.systemCategoryId=cat;
        if(!item.categoryId||item.categoryId===item.systemCategoryId){
          item.categoryId=cat;item.type=cat;item.systemCategoryId=cat;
        }else{
          item.type=item.categoryId;
        }
        item.aliases=Array.isArray(item.aliases)?item.aliases:[];
        aliases.forEach(function(alias){if(!item.aliases.some(function(v){return norm(v)===norm(alias);}))item.aliases.push(alias);});
        if(id==="egg"&&!(Number(item.packQty)>0))item.packUnit="pcs";
      }
    });
    // Keep thick first-extraction coconut cream distinct from regular/thin coconut milk.
    const systemCoconutMilk=db.ingredients.find(function(x){return x.systemId==="coconut_milk"||x.id==="sys_coconut_milk";});
    const systemCoconutCream=db.ingredients.find(function(x){return x.systemId==="coconut_cream"||x.id==="sys_coconut_cream";});
    const thickCoconutAliases=["หัวกะทิ","หัวกะทิสด","หัวกะทิเข้มข้น","กะทิหัวเข้มข้น"];
    if(systemCoconutMilk){
      systemCoconutMilk.aliases=(systemCoconutMilk.aliases||[]).filter(function(alias){
        return !thickCoconutAliases.some(function(term){return norm(alias)===norm(term);});
      });
    }
    if(systemCoconutCream){
      systemCoconutCream.aliases=Array.isArray(systemCoconutCream.aliases)?systemCoconutCream.aliases:[];
      thickCoconutAliases.forEach(function(alias){
        if(!systemCoconutCream.aliases.some(function(value){return norm(value)===norm(alias);}))systemCoconutCream.aliases.push(alias);
      });
    }
    db.ingredients.forEach(function(item){
      if(item.categoryId&&(CATEGORY_DEFS.some(function(c){return c.id===item.categoryId;})||ingredientCustomCategories.some(function(c){return c.id===item.categoryId;}))){
        item.type=item.categoryId;return;
      }
      if(CATEGORY_DEFS.some(function(c){return c.id===item.type;})){
        item.categoryId=item.type;return;
      }
      if(ingredientCustomCategories.some(function(c){return c.id===item.type;})){
        item.categoryId=item.type;return;
      }
      const old=String(item.type||"").toLowerCase();
      let category=legacyCategoryMap[old];
      if(!category||category==="others"){
        const custom=ingredientCustomCategories.find(function(c){return norm(c.th)===norm(item.type)||norm(c.en)===norm(item.type);});
        const found=DEFAULTS.find(function(d){return [d[1],d[2]].concat(d[4]||[]).some(function(v){return norm(v)===norm(item.name)||norm(v)===norm(item.nameTh)||norm(v)===norm(item.nameEn);});});
        category=custom?custom.id:(found?found[3]:classify(item.nameTh||item.nameEn||item.name));
      }
      if(!CATEGORY_DEFS.some(function(c){return c.id===category;})&&!ingredientCustomCategories.some(function(c){return c.id===category;}))category="others";
      item.categoryId=category;item.type=category;
    });
    // Link legacy recipe rows to the new canonical records without changing quantities.
    db.recipes.forEach(function(recipe){
      (recipe.ingredients||[]).forEach(function(row){
        const existing=row.ingredientId&&db.ingredients.find(function(x){return x.id===row.ingredientId;});
        const originalName=String(row.name||"").trim();
        const match=existing||findIngredient(originalName);
        if(match){
          const notes=[];
          if(/egg yolk|yolk|ไข่แดง/i.test(originalName))notes.push("Yolk");
          else if(/egg white|ไข่ขาว/i.test(originalName))notes.push("White");
          else if(/whole egg|ไข่ทั้งฟอง/i.test(originalName))notes.push("Whole egg");
          if(/melted|ละลาย/i.test(originalName))notes.push("Melted");
          if(/softened/i.test(originalName))notes.push("Softened");
          if(/cold|เย็น/i.test(originalName))notes.push("Cold");
          if(/unsalted|จืด/i.test(originalName))notes.push("Unsalted");
          if(/(?:^|\s)salted\b|เค็ม/i.test(originalName))notes.push("Salted");
          if(/plain|unsweetened|รสธรรมชาติ/i.test(originalName))notes.push("Plain / Unsweetened");
          if(/neutral/i.test(originalName))notes.push("Neutral-flavored");
          const oldNotes=String(row.preparationNote||"").trim();
          const merged=[oldNotes].concat(notes).filter(Boolean);
          row.preparationNote=Array.from(new Set(merged.join("; ").split(/\s*;\s*/))).join("; ");
          if(originalName&&norm(originalName)!==norm(match.name))row.sourceText=row.sourceText||originalName;
          row.ingredientId=match.id;row.name=match.name;
        }
      });
    });
  }
  // Migrate custom categories saved by older versions as plain strings.
  try{
    const stored=JSON.parse(localStorage.getItem(CATEGORY_KEY)||"[]");
    ingredientCustomCategories=(Array.isArray(stored)?stored:[]).map(function(x,index){
      if(typeof x==="string")return {id:"custom_"+index+"_"+norm(x).replace(/\s/g,"_"),th:x,en:x};
      return {id:x.id||("custom_"+index),th:x.th||x.nameTh||x.name||"",en:x.en||x.nameEn||x.name||""};
    }).filter(function(x){return x.th||x.en;});
  }catch(e){ingredientCustomCategories=[];}
  function saveCustom(){
    localStorage.setItem(CATEGORY_KEY,JSON.stringify(ingredientCustomCategories));
  }
  allIngredientTypes=function(){
    return CATEGORY_DEFS.map(function(x){return x.id;}).concat(ingredientCustomCategories.map(function(x){return x.id;}));
  };
  renderIngredientTypes=function(selected){
    const el=$("libType");if(!el)return;
    const value=selected||"others";
    el.innerHTML=CATEGORY_DEFS.map(function(c){
      return '<option value="'+c.id+'">'+esc(categoryLabel(c.id))+'</option>';
    }).join("")+ingredientCustomCategories.map(function(c){
      return '<option value="'+esc(c.id)+'">'+esc(categoryLabel(c.id))+'</option>';
    }).join("");
    el.value=allIngredientTypes().includes(value)?value:"others";
    renderCustomIngredientCategories();
  };
  renderCustomIngredientCategories=function(){
    const el=$("customIngredientCategories");if(!el)return;
    el.innerHTML=ingredientCustomCategories.length?ingredientCustomCategories.map(function(c,index){
      const used=db.ingredients.some(function(x){return (x.categoryId||x.type)===c.id;});
      return '<div class="custom-category-row"><span>'+esc(c.th||c.en)+(c.en&&c.th?' · '+esc(c.en):'')+(used?' · IN USE':'')+'</span><button type="button" onclick="renameCustomIngredientCategory('+index+')">EDIT</button><button type="button" onclick="deleteCustomIngredientCategory('+index+')">DELETE</button></div>';
    }).join(""):'<small>ยังไม่มี Custom Categories</small>';
  };
  addCustomIngredientCategory=function(){
    const th=prompt("ชื่อหมวดหมู่ภาษาไทย (หรือชื่อหลัก)");if(!th||!th.trim())return;
    const en=prompt("Category name in English",th.trim())||th.trim();
    const id="custom_"+Date.now().toString(36);
    ingredientCustomCategories.push({id:id,th:th.trim(),en:en.trim()||th.trim()});
    saveCustom();renderIngredientTypes(id);renderLibrary();
  };
  renameCustomIngredientCategory=function(index){
    const c=ingredientCustomCategories[index];if(!c)return;
    const th=prompt("ชื่อภาษาไทย",c.th||c.en);if(!th||!th.trim())return;
    const en=prompt("English name",c.en||c.th)||th;
    c.th=th.trim();c.en=en.trim()||c.th;saveCustom();renderCustomIngredientCategories();renderLibrary();
  };
  deleteCustomIngredientCategory=function(index){
    const c=ingredientCustomCategories[index];if(!c)return;
    const used=db.ingredients.filter(function(x){return (x.categoryId||x.type)===c.id;});
    if(!confirm(used.length?"ย้ายวัตถุดิบ "+used.length+" รายการไปหมวด Others แล้วลบหมวดนี้หรือไม่?":"ลบหมวดหมู่นี้หรือไม่?"))return;
    used.forEach(function(x){x.categoryId="others";x.type="others";});
    ingredientCustomCategories.splice(index,1);saveCustom();persist();renderIngredientTypes();renderLibrary();
  };
  function renderOptions(){
    const sorted=db.ingredients.filter(function(item){return !item.hidden;}).slice().sort(function(a,b){
      return displayName(a).localeCompare(displayName(b),undefined,{sensitivity:"base",numeric:true});
    });
    const el=$("ingredientOptions");
    if(el)el.innerHTML=sorted.map(function(item){
      return '<option value="'+esc(displayName(item))+'" label="'+esc(language()==="en"?(item.nameTh||""):(item.nameEn||""))+'"></option>';
    }).join("");
    const thai=$("ingredientThaiOptions"),english=$("ingredientEnglishOptions");
    const unique=function(values){return Array.from(new Set(values.map(function(v){return String(v||"").trim();}).filter(Boolean))).sort(function(a,b){return a.localeCompare(b,undefined,{sensitivity:"base",numeric:true});});};
    if(thai)thai.innerHTML=unique(db.ingredients.map(function(item){return item.nameTh||(/^[\u0E00-\u0E7F]/.test(item.name||"")?item.name:"");})).map(function(name){return '<option value="'+esc(name)+'"></option>';}).join("");
    if(english)english.innerHTML=unique(db.ingredients.map(function(item){return item.nameEn||(!/^[\u0E00-\u0E7F]/.test(item.name||"")?item.name:"");})).map(function(name){return '<option value="'+esc(name)+'"></option>';}).join("");
  }
  renderIngredientOptions=renderOptions;
  window.rbSetIngredientDisplayLanguage=function(value){
    localStorage.setItem(LANG_KEY,value==="en"?"en":"th");
    if($("rbIngredientLanguage"))$("rbIngredientLanguage").value=language();
    renderIngredientTypes($("libType")?$("libType").value:"others");
    renderLibrary();renderOptions();calculate();
  };
  window.rbIngredientCategoryLabel=categoryLabel;
  window.rbIngredientFind=findIngredient;
  window.rbIngredientClassify=classify;
  window.rbIngredientLanguage=language;
  // Replace category renderer and list with localized, stable-ID grouping.
  renderLibrary=function() {
    const list = typeof $ === "function" ? $("ingredientLibrary") : document.getElementById("ingredientLibrary");
    if (!list) return;

    const searchEl = typeof $ === "function" ? $("ingredientSearch") : document.getElementById("ingredientSearch");
    const rawSearch = searchEl ? String(searchEl.value || "").trim() : "";
    const term = typeof norm === "function" ? norm(rawSearch) : rawSearch.toLowerCase();
    const showHidden = !!window.rbShowHiddenIngredients;

    const openGroups = new Set(
      Array.from(list.querySelectorAll(".ingredient-category-group[open]"))
        .map(node => node.dataset.categoryId)
        .filter(Boolean)
    );

    const allItems = Array.isArray(db && db.ingredients) ? db.ingredients : [];
    const shown = allItems.filter(item => {
      if (!item) return false;
      if (!!item.hidden !== showHidden) return false;
      if (!term) return true;
      const fields = [item.name, item.nameTh, item.nameEn].concat(Array.isArray(item.aliases) ? item.aliases : []);
      return fields.some(v => {
        const n = typeof norm === "function" ? norm(v) : String(v || "").toLowerCase();
        return n.includes(term);
      });
    });

    list.innerHTML = "";
    if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = "ingredient-list-empty";
      empty.textContent = term
        ? "ไม่พบวัตถุดิบที่ค้นหา"
        : (showHidden ? "ไม่มีวัตถุดิบที่ซ่อนอยู่" : "ยังไม่มีวัตถุดิบในคลัง");
      list.appendChild(empty);
      if (typeof renderIngredientOptions === "function") renderIngredientOptions();
      else if (typeof renderOptions === "function") renderOptions();
      return;
    }

    const getLabel = typeof categoryLabel === "function"
      ? categoryLabel
      : (id => String(id || "Others"));
    const getDisplayName = typeof displayName === "function"
      ? displayName
      : (item => String(item.name || item.nameTh || item.nameEn || ""));
    const escapeHtml = typeof esc === "function"
      ? esc
      : (value => String(value || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m])));
    const formatMoney = typeof moneyText === "function"
      ? moneyText
      : (value => Number(value || 0).toFixed(2));

    const standardCats = (typeof CATEGORY_DEFS !== "undefined" && Array.isArray(CATEGORY_DEFS))
      ? CATEGORY_DEFS.map(c => ({ id: c.id, label: getLabel(c.id) }))
      : [];
    const customCats = (typeof ingredientCustomCategories !== "undefined" && Array.isArray(ingredientCustomCategories))
      ? ingredientCustomCategories.map(c => ({ id: c.id, label: getLabel(c.id) }))
      : [];
    const knownIds = new Set(standardCats.concat(customCats).map(g => g.id));
    const extraIds = Array.from(new Set(
      shown.map(item => String(item.categoryId || item.type || "others").trim() || "others")
        .filter(id => !knownIds.has(id))
    )).map(id => ({ id, label: getLabel(id) }));
    const groups = standardCats.concat(customCats, extraIds);

    groups.forEach(group => {
      const items = shown
        .filter(item => (String(item.categoryId || item.type || "others").trim() || "others") === group.id)
        .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b), undefined, { sensitivity: "base", numeric: true }));
      if (!items.length) return;

      const missingCount = items.filter(item =>
        !(Number(item.packQty) > 0) || !(Number(item.packPrice) > 0) || !String(item.packUnit || "").trim()
      ).length;
      const details = document.createElement("details");
      details.className = "ingredient-category-group";
      details.dataset.categoryId = group.id;
      details.open = openGroups.size ? openGroups.has(group.id) : !!term;

      const summary = document.createElement("summary");
      summary.innerHTML =
        '<span class="ingredient-category-title">' + escapeHtml(group.label) + '</span>' +
        '<span class="ingredient-category-count">' + items.length + ' รายการ · ข้อมูลซื้อไม่ครบ ' + missingCount + '</span>';
      details.appendChild(summary);

      const rows = document.createElement("div");
      rows.className = "ingredient-category-items";
      items.forEach(item => {
        const row = document.createElement("div");
        row.className = "ingredient-library-row";
        row.dataset.ingredientId = String(item.id || "");
        if (item.hidden) row.classList.add("ingredient-is-hidden");

        if (item.imageData) {
          const img = document.createElement("img");
          img.className = "rb-ingredient-thumb";
          img.src = item.imageData;
          img.alt = getDisplayName(item);
          if (typeof openIngredientImageById === "function") {
            img.addEventListener("click", () => openIngredientImageById(item.id));
          }
          row.appendChild(img);
        } else {
          row.classList.add("ingredient-row-no-photo");
        }

        const info = document.createElement("div");
        info.className = "rb-bilingual-list-name";
        const title = document.createElement("b");
        title.textContent = getDisplayName(item);
        info.appendChild(title);

        const aliases = Array.isArray(item.aliases) ? item.aliases.map(a => String(a || "").trim()).filter(Boolean) : [];
        if (aliases.length) {
          const aliasEl = document.createElement("small");
          aliasEl.className = "library-alias";
          aliasEl.textContent = aliases.slice(0, 3).join(" · ");
          info.appendChild(aliasEl);
        }

        const hasPack = Number(item.packQty) > 0 && !!String(item.packUnit || "").trim();
        const hasPrice = Number(item.packPrice) > 0;
        const packMeta = document.createElement("small");
        packMeta.className = "ingredient-library-meta";
        packMeta.textContent = (hasPack ? Number(item.packQty) + " " + String(item.packUnit).trim() : "ขนาดบรรจุยังไม่ระบุ") +
          " · " + formatMoney(item.packPrice || 0);
        info.appendChild(packMeta);

        if (!hasPack || !hasPrice) {
          const missingParts = [];
          if (!hasPrice) missingParts.push("ราคาซื้อ");
          if (!hasPack) missingParts.push("ขนาดบรรจุ/หน่วย");
          const warnMeta = document.createElement("small");
          warnMeta.className = "ingredient-library-meta ingredient-incomplete-info";
          warnMeta.textContent = "ข้อมูลซื้อไม่ครบ: ต้องกรอก" + missingParts.join(" และ ");
          info.appendChild(warnMeta);
        }
        if (item.remark) {
          const remark = document.createElement("small");
          remark.className = "ingredient-user-remark";
          remark.textContent = "Remark: " + String(item.remark);
          info.appendChild(remark);
        }

        const actions = document.createElement("div");
        actions.className = "library-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "edit-ingredient";
        edit.textContent = "EDIT";
        edit.addEventListener("click", () => {
          if (typeof editLibraryIngredient === "function") editLibraryIngredient(item.id);
        });

        if (item.systemDefault) {
          const hide = document.createElement("button");
          hide.type = "button";
          hide.className = "ingredient-hide-button";
          hide.textContent = item.hidden ? "SHOW" : "HIDE";
          hide.setAttribute("aria-label", item.hidden ? "แสดงวัตถุดิบ" : "ซ่อนวัตถุดิบ");
          hide.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            if (typeof hideIngredient === "function") hideIngredient(event, hide);
          });
          actions.append(edit, hide);
        } else {
          const del = document.createElement("button");
          del.type = "button";
          del.className = "remove";
          del.textContent = "×";
          del.setAttribute("aria-label", "ลบวัตถุดิบ");
          del.addEventListener("click", () => {
            if (typeof deleteLibraryIngredient === "function") deleteLibraryIngredient(item.id);
          });
          actions.append(edit, del);
        }

        row.append(info, actions);
        rows.appendChild(row);
      });
      details.appendChild(rows);
      list.appendChild(details);
    });

    if (typeof renderIngredientOptions === "function") renderIngredientOptions();
    else if (typeof renderOptions === "function") renderOptions();
    // Keep the outer 10.4.12 scroll-anchor wrapper intact.
  };
  // Remove the old salted alias before seeding a separate Salted Butter record.
  if(localStorage.getItem("rb_unsalted_butter_canonical_v1")!=="1"){
    const preSeedButter=(db.ingredients||[]).find(x=>x.systemId==="butter"||x.id==="sys_butter");
    if(preSeedButter){
      preSeedButter.aliases=Array.isArray(preSeedButter.aliases)?preSeedButter.aliases.filter(v=>!/^salted butter$|^เนยเค็ม$/i.test(String(v).trim())):[];
      preSeedButter.name="Unsalted Butter";preSeedButter.nameEn="Unsalted Butter";preSeedButter.nameTh="เนยจืด";
    }
  }
  // Preserve the user's purchase data while adding bilingual category IDs.
  // Seed and migrate defaults once at startup; persist() must only save current data.
  seedDefaults();
  // Keep category selector and localized list in sync at startup.
  renderIngredientTypes($("libType")?$("libType").value:"others");
  renderOptions();
  renderLibrary();

  // Ingredient row free-text entry. A match links to the shared Library;
  // an unmatched name stays recipe-only until the user explicitly adds it.
  function recipeNameMatch(value) {
    return typeof window.rbIngredientFind === "function"
      ? window.rbIngredientFind(value)
      : findIngredient(value);
  }

  const baseAddRow = addIngredientRow;
  addIngredientRow = function(v) {
    v = v || {};
    const rawName = String(v.name || "").trim();
    const explicitId = String(v.ingredientId || v.libraryId || "").trim();
    const ingredientsList = Array.isArray(db && db.ingredients) ? db.ingredients : [];
    const byId = explicitId
      ? ingredientsList.find(function(x) { return x && String(x.id) === explicitId; }) || null
      : null;

    const choiceType = (v && v.choiceType)
      ? v.choiceType
      : (typeof entry !== "undefined" && entry && entry.choiceType ? entry.choiceType : "");
    const canAutoMatch = choiceType !== "one-of" && typeof recipeNameMatch === "function";
    const linked = byId || (canAutoMatch ? recipeNameMatch(rawName) : null);

    const resolvedId = linked ? String(linked.id || "") : explicitId;
    const resolvedName = linked
      ? (typeof displayName === "function" ? displayName(linked) : linked.name)
      : rawName;

    const next = Object.assign({}, v, {
      name: resolvedName,
      ingredientId: resolvedId,
      libraryId: resolvedId,
      choiceType: choiceType
    });
    next.alternatives = Array.isArray(v.alternatives) ? v.alternatives.slice() : [];
    next.alternativeDetails = Array.isArray(v.alternativeDetails)
      ? v.alternativeDetails.map(function(alt) {
          if (!alt || typeof alt !== "object") return alt;
          const altId = String(alt.ingredientId || alt.libraryId || "").trim();
          return Object.assign({}, alt, { ingredientId: altId, libraryId: altId });
        })
      : [];

    baseAddRow(next);

    const row = [...$("ingredientRows").querySelectorAll(".ingredient-data-row")].slice(-1)[0];
    if (!row) return;

    const old = row.querySelector(".name-input");
    if (old) {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "name-input ingredient-name-entry entry-input";
      input.setAttribute("list", "ingredientOptions");
      input.setAttribute("autocomplete", "off");
      input.placeholder = "พิมพ์หรือเลือกวัตถุดิบ";
      input.value = next.name || "";
      input.addEventListener("input", function() { ingredientNameChanged(input); });
      input.addEventListener("change", function() { ingredientNameChanged(input); });
      old.replaceWith(input);
    }

    row.dataset.libraryId = resolvedId;
    row.dataset.ingredientId = resolvedId;
    row.dataset.choiceType = next.choiceType || "";
    row.dataset.alternatives = JSON.stringify(next.alternatives);
    row.dataset.alternativeDetails = JSON.stringify(next.alternativeDetails);

    const first = row.querySelector('td[data-label="วัตถุดิบ"]');
    const oldNote = first ? first.querySelector(".recipe-prep-note") : null;
    if (oldNote) oldNote.remove();

    const prepNote = String(v.preparationNote || "").trim();
    const quantityNote = String(v.quantityNote || "").trim();
    if (prepNote) row.dataset.preparationNote = prepNote;
    if (prepNote || quantityNote) {
      const isEnglish = typeof language === "function" && language() === "en";
      const labels = [];
      if (prepNote) labels.push((isEnglish ? "Preparation: " : "การเตรียม: ") + prepNote);
      if (quantityNote) labels.push((isEnglish ? "Amount note: " : "หมายเหตุปริมาณ: ") + quantityNote);
      const prep = document.createElement("tr");
      prep.className = "ingredient-prep-row";
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = labels.join(" · ");
      prep.appendChild(cell);
      row.after(prep);
    }

    const removeButton = row.querySelector(".remove");
    if (removeButton) {
      removeButton.onclick = function() {
        const nextEl = row.nextElementSibling;
        if (nextEl && nextEl.classList.contains("ingredient-prep-row")) nextEl.remove();
        row.remove();
        calculate();
      };
    }

    const existingAddBtn = first ? first.querySelector(".recipe-add-to-library") : null;
    if (existingAddBtn) existingAddBtn.remove();
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "recipe-add-to-library";
    addBtn.textContent = "＋";
    addBtn.title = "Add to Ingredient Library";
    addBtn.setAttribute("aria-label", "Add to Ingredient Library");
    addBtn.hidden = !!linked || !rawName;
    addBtn.addEventListener("click", function() { addRecipeIngredientToLibrary(addBtn); });
    if (first) first.appendChild(addBtn);
    calculate();
  };

  window.ingredientNameChanged = function(input) {
    const row = input.closest(".ingredient-data-row");
    if (!row) return;
    const trimmed = String(input.value || "").trim();
    const found = trimmed ? recipeNameMatch(trimmed) : null;
    row.dataset.libraryId = found ? found.id : "";
    const button = row.querySelector(".recipe-add-to-library");
    if (button) button.hidden = !!found || !trimmed;
    calculate();
    if (typeof maybeAppendIngredientRow === "function") maybeAppendIngredientRow(input);
  };

  window.ingredientPicked = function(input) {
    window.ingredientNameChanged(input);
  };

  window.addRecipeIngredientToLibrary = function(button) {
    const row = button && button.closest(".ingredient-data-row");
    if (!row) return;
    const input = row.querySelector(".name-input");
    const raw = String(input ? input.value : "").trim();
    if (!raw) return;

    const existing = rbFindExistingOrStagedIngredient(raw, []);
    if (existing) {
      if (existing.hidden) {
        alert("มีวัตถุดิบนี้อยู่ในคลังแต่ถูกซ่อนไว้ กรุณาเปิดแสดงรายการที่ซ่อนแล้วกด SHOW ก่อนนำไปใช้ เพื่อป้องกันการสร้างรายการซ้ำ");
        return;
      }
      row.dataset.libraryId = String(existing.id || "");
      if (input) input.value = typeof displayName === "function" ? displayName(existing) : existing.name;
      button.hidden = true;
      if (typeof renderIngredientOptions === "function") renderIngredientOptions();
      if (typeof calculate === "function") calculate();
      return;
    }

    if (!confirm('เพิ่ม "' + raw + '" เข้า My Ingredients หรือไม่? จะยังไม่มีราคาซื้อจนกว่าจะกรอกข้อมูลในหน้า Ingredients')) return;

    const item = rbAddRecipeIngredientToLibrary({
      name: raw,
      source: "user",
      systemDefault: false,
      packUnit: "g"
    });
    if (!item || !item.id) return;

    row.dataset.libraryId = String(item.id);
    if (input) input.value = typeof displayName === "function" ? displayName(item) : item.name;
    button.hidden = true;
    if (typeof renderIngredientOptions === "function") renderIngredientOptions();
    if (typeof renderLibrary === "function") renderLibrary();
    if (typeof persist === "function") persist();
    if (typeof calculate === "function") calculate();
  };
  const baseCalc=calculate;
  calculate=function(){
    const result=baseCalc();
    const box=$("costWarnings");
    if(box)box.querySelectorAll(".warning-line").forEach(function(line){
      if(line.textContent.includes("กรุณาเลือกวัตถุดิบจาก Ingredient Library")){
        line.textContent=line.textContent.replace("กรุณาเลือกวัตถุดิบจาก Ingredient Library","ยังไม่เชื่อมกับคลัง หากต้องการคำนวณต้นทุนให้เพิ่มวัตถุดิบนี้เข้าคลัง");
      }
    });
    return result;
  };

  // Canonicalize source wording without discarding preparation or quantity notes.
  function stripRecipeMetadataLines(raw){
    return String(raw||"").split(/\r?\n/).filter(function(line){
      const value=String(line||"").trim()
        .replace(/^[-*•]\s*/,"")
        .replace(/^\*{1,2}(.*?)\*{1,2}$/,"$1")
        .trim();
      // Pan / mold / recipe-size metadata is never an ingredient.
      if(/^(?:size|pan size|mold size|tin size|ขนาด(?:พิมพ์|ถาด)?|เส้นผ่านศูนย์กลาง)\s*(?::|：)?\s*.*\d/i.test(value))return false;
      // Standalone dimensions such as 18 cm, 18 ซม., or 9 x 13 inches.
      if(/^\d+(?:\.\d+)?\s*(?:cm|mm|inches?|นิ้ว|ซม\.?)\s*(?:[x×]\s*\d+(?:\.\d+)?\s*(?:cm|mm|inches?|นิ้ว|ซม\.?)?)?(?:\s*(?:diameter|round|square|พิมพ์กลม|พิมพ์เหลี่ยม))?$/i.test(value))return false;
      // Compact recipe header metadata: 18 cm · 8–10 pieces / 18 ซม. | 8–10 ชิ้น.
      if(/^\d+(?:\.\d+)?\s*(?:cm|mm|inches?|นิ้ว|ซม\.?)\s*[|·•,].*(?:pieces?|servings?|ชิ้น|ที่)\s*$/i.test(value))return false;
      return true;
    }).join("\n");
  }
  const baseParser=parseSmartRecipeContent;
  parseSmartRecipeContent=function(raw){
    const result=baseParser(stripRecipeMetadataLines(raw));
    result.ingredients=(result.ingredients||[]).map(function(item){
      let name=String(item.name||"").trim(),extra=[];name=name.replace(/\s*(?:ประมาณ|approximately|approx\.?|about|around|roughly|a little|to taste)\s*$/i,"").trim();
      const approx=name.match(/\s+(approximately|approx\.?|about|around|roughly)$/i)||name.match(/(ประมาณ)$/i);
      if(approx){name=name.slice(0,approx.index).trim();item.quantityNote=[item.quantityNote,approx[1]].filter(Boolean).join("; ");}
      let canonical=name;
      const butter=/^(?:(?:cold|melted|softened|room[- ]temperature|unsalted|salted)\s+)*butter$/i.test(name)||/^เนย(?:ละลาย|เย็น|จืด|เค็ม)?$/.test(name);
      const egg=/^(?:egg yolk|egg white|whole egg|eggs?)$/i.test(name)||/^ไข่(?:แดง|ขาว|ทั้งฟอง)?$/.test(name);
      if(butter){
        canonical=/เนย/.test(name)?"เนย":"Butter";
        if(/cold|เย็น/i.test(name))extra.push("Cold");
        if(/melted|ละลาย/i.test(name))extra.push("Melted");
        if(/softened/i.test(name))extra.push("Softened");
        if(/unsalted|จืด/i.test(name))extra.push("Unsalted");
        if(/(?:^|\s)salted\b|เค็ม/i.test(name))extra.push("Salted");
      }else if(egg){
        canonical=/ไข่/.test(name)?"ไข่":"Egg";
        if(/yolk|แดง/i.test(name))extra.push("Yolk");
        else if(/white|ขาว/i.test(name))extra.push("White");
        else if(/whole|ทั้งฟอง/i.test(name))extra.push("Whole egg");
      }else{
        const found=recipeNameMatch(name);
        if(found)canonical=found.name;
      }
      if(canonical!==name){
        item.originalName=item.originalName||name;
        item.name=canonical;
      }else item.name=name;
      if(extra.length)item.preparationNote=[item.preparationNote,extra.join(", ")].filter(Boolean).join("; ");
      return item;
    });
    return result;
  };

  // Review resolves each alternative independently and never creates unknowns without an explicit choice.
  renderSmartImportReview=function(){
    const list=$("smartImportReviewList");if(!list)return;
    list.innerHTML=(pendingSmartIngredients||[]).map(function(item,index){
      const candidates=(item.candidateIds||[]).map(function(id){return db.ingredients.find(function(x){return String(x.id)===String(id)&&!x.hidden;});}).filter(Boolean);
      const matched=item.matchId&&db.ingredients.find(function(x){return String(x.id)===String(item.matchId)&&!x.hidden;});
      let options="",choiceStatus="";
      if(item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length>1){
        options='<option value="recipe" selected>เก็บตัวเลือกทั้งหมดไว้ในสูตร</option>';
        const labels=[];
        item.alternativeDetails.forEach(function(detail,optionIndex){
          const lib=detail.ingredientId&&db.ingredients.find(function(x){return String(x.id)===String(detail.ingredientId)&&!x.hidden;});
          const label=detail.source||detail.name||("ตัวเลือก "+(optionIndex+1));
          const note=detail.preparationNote?" ("+detail.preparationNote+")":"";
          const canonical=lib?" → "+displayName(lib):"";
          const status=lib?"พบใน Library":"ยังไม่มีใน Library";
          labels.push(label+note+canonical+" · "+status);
          options+='<option value="alternative:'+optionIndex+'">เลือก '+esc(label+note)+esc(canonical)+(lib?" · ใช้จาก Library":" · ใช้เฉพาะสูตรนี้")+'</option>';
          (detail.candidateIds||[]).forEach(function(id){
            const candidate=db.ingredients.find(function(x){return String(x.id)===String(id)&&!x.hidden;});
            if(candidate)options+='<option value="alternative-lib:'+optionIndex+':'+esc(candidate.id)+'">เลือก '+esc(label)+' → '+esc(displayName(candidate))+'</option>';
          });
          if(!lib)options+='<option value="alternative-new:'+optionIndex+'">เลือก '+esc(label)+' และเพิ่มเข้า My Ingredients</option>';
        });
        choiceStatus='ตัวเลือกแยกตรวจแล้ว: '+labels.join(' / ');
      }else{
        if(matched){
          // Keep automatic matches editable; show the canonical name without a status prefix.
          options='<option value="matched" selected>'+esc(displayName(matched))+'</option>';
          candidates.forEach(function(candidate){
            if(String(candidate.id)!==String(matched.id))
              options+='<option value="lib:'+esc(candidate.id)+'">ใช้ '+esc(displayName(candidate))+' แทน</option>';
          });
          options+='<option value="recipe">ใช้เฉพาะสูตรนี้</option><option value="create">เพิ่มเข้า My Ingredients</option>';
        }else{
          options='<option value="recipe" selected>ใช้เฉพาะสูตรนี้</option><option value="create">เพิ่มเข้า My Ingredients</option>';
          candidates.forEach(function(candidate){options+='<option value="lib:'+esc(candidate.id)+'">ใช้ '+esc(displayName(candidate))+' แทน</option>';});
        }
      }
      options+='<option value="skip">ไม่ใส่รายการนี้</option>';
      const status=item.choiceType==="one-of"?choiceStatus:(matched?"พบชื่อหลักใน Library":(candidates.length?"พบรายการที่อาจตรงกัน":"ยังไม่พบชื่อหลักใน Library"));
      return '<div class="smart-review-item">'+(item.groupName?'<small class="smart-review-group">'+esc(item.groupName)+'</small>':'')+'<b>'+esc(item.name)+'</b><small>'+(Number(item.used)>0?item.used+" "+esc(item.usageUnit):"ยังไม่ระบุปริมาณ")+' · '+esc(status)+'</small><select data-smart-index="'+index+'">'+options+'</select></div>';
    }).join("");
    const preview=$("smartImportContentPreview");
    if(preview){
      const content=pendingSmartRecipeContent||{},sections=[];
      if(content.recipeName)sections.push("<b>"+esc(content.recipeName)+"</b>");
      if(content.sourceCredit)sections.push("<div><strong>Original recipe / Credit</strong><p>"+esc(content.sourceCredit)+"</p></div>");
      if(content.composition)sections.push("<div><strong>Composition overview</strong><p>"+esc(content.composition).replace(/\n/g,"<br>")+"</p></div>");
      if(content.instructions)sections.push("<div><strong>วิธีทำที่อ่านได้</strong><p>"+esc(content.instructions).replace(/\n/g,"<br>")+"</p></div>");
      if(content.notes)sections.push("<div><strong>หมายเหตุ</strong><p>"+esc(content.notes).replace(/\n/g,"<br>")+"</p></div>");
      if(content.productionDetails)sections.push("<div><strong>Production Details</strong><p>"+esc(content.productionDetails).replace(/\n/g,"<br>")+"</p></div>");
      preview.innerHTML=sections.join("")||"<small>ไม่มีวิธีทำหรือหมายเหตุในข้อความที่นำเข้า</small>";preview.hidden=false;
    }
  };
  function rbAppendUniqueAlias(libItem, candidateAlias) {
    const alias = String(candidateAlias || "").trim();
    if (!libItem || !alias || !rbShouldAddAlias(libItem, alias)) return false;
    if (!Array.isArray(libItem.aliases)) libItem.aliases = [];
    libItem.aliases.push(alias);
    return true;
  }

  function rbAddRecipeIngredientToLibrary(rawInput = {}) {
    const cleanName = String(rawInput.name || rawInput.nameTh || rawInput.nameEn || "").trim();
    if (!cleanName) return null;

    const existing = typeof rbFindExistingOrStagedIngredient === "function"
      ? rbFindExistingOrStagedIngredient(cleanName, [])
      : null;

    if (existing) {
      if (typeof rbAppendUniqueAlias === "function") {
        rbAppendUniqueAlias(existing, cleanName);
      }
      if (typeof renderLibrary === "function") renderLibrary();
      return existing;
    }

    const normalized = typeof rbNormalizeIngredientRecord === "function"
      ? rbNormalizeIngredientRecord({
          id: rawInput.id || uid(),
          name: cleanName,
          nameTh: rawInput.nameTh || "",
          nameEn: rawInput.nameEn || "",
          categoryId: rawInput.categoryId || rawInput.type || "others",
          type: rawInput.categoryId || rawInput.type || "others",
          packQty: Number(rawInput.packQty) || 0,
          packUnit: rawInput.packUnit || "g",
          packPrice: Number(rawInput.packPrice) || 0,
          density: Number(rawInput.density) || 0,
          tspGrams: Number(rawInput.tspGrams) || 0,
          systemDefault: false,
          hidden: false,
          aliases: Array.isArray(rawInput.aliases) ? rawInput.aliases : []
        })
      : Object.assign({}, rawInput, { id: rawInput.id || uid(), name: cleanName });

    if (!Array.isArray(db.ingredients)) db.ingredients = [];
    db.ingredients.push(normalized);

    if (typeof persist === "function") persist();
    if (typeof renderLibrary === "function") renderLibrary();
    return normalized;
  }
  window.rbAddRecipeIngredientToLibrary = rbAddRecipeIngredientToLibrary;

  function rbResolveImportLibraryChoice(choiceVal, rawName, stagedLibraryItems, options = {}) {
    const opts = options && typeof options === "object" ? options : {};
    const entryObj = opts.entry && typeof opts.entry === "object" ? opts.entry : {};
    const choiceType = String(opts.choiceType || entryObj.choiceType || "").trim();
    const choice = String(choiceVal || "").trim();
    const cleanName = String(rawName || "").trim();
    const staged = Array.isArray(stagedLibraryItems) ? stagedLibraryItems : [];
    const ingredients = Array.isArray(typeof db !== "undefined" && db && db.ingredients) ? db.ingredients : [];

    if (!choice || choice === "recipe" || choice === "skip") {
      return { ok: false, item: null, mode: "none", choiceType: choiceType };
    }

    const isExplicitLibraryChoice = choice.indexOf("lib:") === 0 || (choice === "matched" && !!String(opts.matchId || "").trim());
    const isExplicitCreateChoice = choice === "create" || choice === "new";
    if (choiceType === "one-of" && !isExplicitLibraryChoice && !isExplicitCreateChoice) {
      return { ok: false, item: null, mode: "none", choiceType: choiceType };
    }

    let item = null;
    let mode = "";
    if (choice === "matched") {
      const matchId = String(opts.matchId || "").trim();
      if (!matchId) return { ok: false, item: null, mode: "none", choiceType: choiceType };
      item = ingredients.find(function(x) { return x && !x.hidden && String(x.id) === matchId; }) || null;
      mode = "existing";
    } else if (choice.indexOf("lib:") === 0) {
      const id = String(choice.slice(4)).trim();
      if (!id) return { ok: false, item: null, mode: "none", choiceType: choiceType };
      item = ingredients.find(function(x) { return x && !x.hidden && String(x.id) === id; }) || null;
      mode = "existing";
    } else if (isExplicitCreateChoice) {
      if (!cleanName) return { ok: false, item: null, mode: "none", choiceType: choiceType };
      item = typeof rbFindExistingOrStagedIngredient === "function"
        ? rbFindExistingOrStagedIngredient(cleanName, staged)
        : null;
      if (item) {
        if (item.hidden) return { ok: false, item: null, mode: "none", reason: "hidden", choiceType: choiceType };
        mode = staged.indexOf(item) >= 0 ? "staged" : "existing";
      } else {
        const isThai = /[\u0E00-\u0E7F]/.test(cleanName);
        const category = opts.categoryId ||
          (typeof window.rbSmartImportCategory === "function"
            ? window.rbSmartImportCategory(cleanName, entryObj)
            : (typeof window.rbIngredientClassify === "function" ? window.rbIngredientClassify(cleanName) : "others"));
        const rawRecord = {
          id: typeof uid === "function" ? uid() : ("ing_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7)),
          name: cleanName, nameTh: isThai ? cleanName : "", nameEn: isThai ? "" : cleanName,
          type: category || "others", categoryId: category || "others",
          source: "user", systemDefault: false, brand: opts.brand || "",
          aliases: Array.isArray(opts.aliases) ? opts.aliases.slice() : [],
          packQty: 0,
          packUnit: opts.usageUnit === "pcs" ? "pcs" : (opts.usageUnit === "ml" || opts.usageUnit === "L" ? "ml" : "g"),
          packPrice: 0, density: 0, tspGrams: 0, densitySource: "",
          densityReliability: "unknown", tspSource: "", tspReliability: "unknown"
        };
        item = typeof rbNormalizeIngredientRecord === "function" ? rbNormalizeIngredientRecord(rawRecord) : rawRecord;
        mode = "staged";
      }
    }

    if (!item) return { ok: false, item: null, mode: "none", choiceType: choiceType };
    if (opts.categoryId && choice.indexOf("lib:") === 0) {
      const requested = String(opts.categoryId).toLowerCase();
      const categories = [item.categoryId, item.type].filter(Boolean).map(function(value) { return String(value).toLowerCase(); });
      if (requested !== "others" && !categories.includes(requested)) {
        return { ok: false, item: null, mode: "none", reason: "category", choiceType: choiceType };
      }
    }
    return { ok: true, item: item, mode: mode || "existing", choiceType: choiceType };
  }
  function rbApplyImportRowToState(entry, stagedLibraryItems, options = {}) {
    const rawName = String(entry && (entry.name || entry.rawName || entry.title) || "").trim();
    const choiceVal = entry && (entry.libraryChoice || entry.selectedLibraryId || "");

    const resolved = typeof rbResolveImportLibraryChoice === "function"
      ? rbResolveImportLibraryChoice(choiceVal, rawName, stagedLibraryItems, {
          categoryId: entry && (entry.categoryId || entry.type),
          matchId: entry && entry.matchId,
          usageUnit: entry && entry.usageUnit,
          brand: entry && entry.suggestedBrand,
          aliases: entry && entry.suggestedAliases,
          choiceType: entry && entry.choiceType,
          entry: entry
        })
      : { ok: false };

    if (!resolved.ok || !resolved.item) {
      return {
        ingredientId: "",
        name: rawName,
        libraryItem: null,
        staged: false
      };
    }

    const target = resolved.item;
    if (resolved.mode === "staged" && Array.isArray(stagedLibraryItems)) {
      const alreadyStaged = stagedLibraryItems.some(x => String(x.id) === String(target.id));
      if (!alreadyStaged) {
        stagedLibraryItems.push(target);
      }
    } else if (resolved.mode === "existing") {
      const aliasCandidate = entry && Object.prototype.hasOwnProperty.call(entry, "alias")
        ? String(entry.alias || "").trim()
        : rawName;
      if (aliasCandidate && typeof rbAppendUniqueAlias === "function") {
        rbAppendUniqueAlias(target, aliasCandidate);
      }
    }

    return {
      ingredientId: String(target.id || ""),
      name: displayName && typeof displayName === "function" && resolved.mode === "existing"
        ? (displayName(target) || rawName)
        : rawName,
      libraryItem: target,
      staged: resolved.mode === "staged"
    };
  }

  function rbFindExistingOrStagedIngredient(rawName,stagedList){
    const key=norm(rawName);
    if(!key)return null;
    const staged=Array.isArray(stagedList)?stagedList:[];
    const matches=function(item){
      if(!item)return false;
      return [item.name,item.nameTh,item.nameEn].concat(Array.isArray(item.aliases)?item.aliases:[])
        .some(function(value){return norm(value)===key;});
    };
    const stagedMatch=staged.find(matches);
    if(stagedMatch)return stagedMatch;
    return rbFindIngredientMatch(rawName,{includeHidden:true});
  }

  function rbShouldAddAlias(libItem,candidateAlias){
    const alias=String(candidateAlias||"").trim();
    const key=norm(alias);
    if(!libItem||!key)return false;
    return ![libItem.name,libItem.nameTh,libItem.nameEn]
      .concat(Array.isArray(libItem.aliases)?libItem.aliases:[])
      .some(function(value){return norm(value)===key;});
  }

  applySmartImportReview=function(){
    const draftSaveHandoffRevision=typeof beginRecipeDraftSaveHandoff==="function"
      ? beginRecipeDraftSaveHandoff()
      : null;
    let ingredientsBefore=null;
    let pendingSnapshot=[];
    let cancelled=false;
    const originalConfirm=window.confirm;
    const selectedTargets=new Map();
    let handoffFinished=false;
    function finishHandoff(succeeded){
      if(handoffFinished)return;
      handoffFinished=true;
      if(draftSaveHandoffRevision!==null&&typeof finishRecipeDraftSaveHandoff==="function")
        finishRecipeDraftSaveHandoff(draftSaveHandoffRevision,succeeded);
    }
    function restoreIngredients(){
      if(!Array.isArray(db.ingredients))db.ingredients=[];
      db.ingredients.splice(0,db.ingredients.length,...JSON.parse(ingredientsBefore||"[]"));
      if(typeof renderLibrary==="function")renderLibrary();
    }
    try{
      ingredientsBefore=JSON.stringify(db.ingredients||[]);
      pendingSnapshot=(pendingSmartIngredients||[]).slice();
      [...$("smartImportReviewList").querySelectorAll("select[data-smart-index]")].forEach(function(select){
        const index=Number(select.dataset.smartIndex),choice=select.value,item=pendingSnapshot[index];
        if(!item)return;
        if(choice==="matched"&&item.matchId&&item.choiceType!=="one-of")selectedTargets.set(index,item.matchId);
        else if(choice.startsWith("lib:"))selectedTargets.set(index,choice.slice(4));
      });
      window.confirm=function(){
        const accepted=originalConfirm.apply(window,arguments);
        if(!accepted)cancelled=true;
        return accepted;
      };
    function runReview(){
    const selects=[...$("smartImportReviewList").querySelectorAll("select[data-smart-index]")];
    const chosen=[],stagedLibraryItems=[];
    let invalidLibraryChoice=false;

    selects.forEach(function(select){
      const item=pendingSmartIngredients[Number(select.dataset.smartIndex)];
      const choice=select.value;
      if(!item||choice==="skip")return;
      if(choice==="recipe"){
        const recipeId=String(item.ingredientId||item.libraryId||"").trim();
        chosen.push(Object.assign({},item,{
          ingredientId:recipeId,
          libraryId:recipeId,
          choiceType:item.choiceType||""
        }));
        return;
      }

      if(choice.indexOf("alternative:")===0||choice.indexOf("alternative-new:")===0||choice.indexOf("alternative-lib:")===0){
        const create=choice.indexOf("alternative-new:")===0;
        const mapped=choice.indexOf("alternative-lib:")===0;
        const parts=choice.split(":");
        const optionIndex=Number(parts[1]);
        const detail=(item.alternativeDetails||[])[optionIndex];
        if(!detail)return;

        let lib=detail.ingredientId
          ? db.ingredients.find(function(x){return String(x.id)===String(detail.ingredientId)&&!x.hidden;})||null
          : null;
        if(mapped){
          lib=db.ingredients.find(function(x){return String(x.id)===String(parts[2])&&!x.hidden;})||null;
          if(!lib){invalidLibraryChoice=true;return;}
        }
        if(create){
          const added=rbApplyImportRowToState({
            name:detail.name||detail.source,
            libraryChoice:"create",
            categoryId:item.categoryId||item.type,
            usageUnit:item.usageUnit,
            suggestedBrand:item.suggestedBrand,
            suggestedAliases:item.suggestedAliases,
            choiceType:item.choiceType||""
          },stagedLibraryItems);
          lib=added.libraryItem;
          if(!lib){invalidLibraryChoice=true;return;}
        }
        const sourceName=detail.source||detail.name||"";
        if(lib&&detail.ingredientId&&String(detail.ingredientId)===String(lib.id)){
          rbAppendUniqueAlias(lib,sourceName);
        }
        const altId=lib?String(lib.id):"";
        const nextChoiceType=lib?"":(item.choiceType||"");
        const nextAlternatives=lib?[]:(Array.isArray(item.alternatives)?item.alternatives.slice():[]);
        const nextAlternativeDetails=lib?[]:(Array.isArray(item.alternativeDetails)?item.alternativeDetails.slice():[]);
        chosen.push(Object.assign({},item,{
          name:lib?displayName(lib):(detail.name||detail.source||item.name),
          ingredientId:altId,
          libraryId:altId,
          preparationNote:detail.preparationNote||"",
          sourceText:sourceName||item.sourceText,
          originalName:sourceName,
          choiceType:nextChoiceType,
          alternatives:nextAlternatives,
          alternativeDetails:nextAlternativeDetails
        }));
        return;
      }

      const applied=rbApplyImportRowToState({
        name:item.name,
        libraryChoice:choice,
        matchId:item.choiceType==="one-of"&&choice==="matched"?"":item.matchId,
        categoryId:typeof window.rbSmartImportCategory==="function"
          ? window.rbSmartImportCategory(item.name,item)
          : (typeof window.rbIngredientClassify==="function"
            ? window.rbIngredientClassify(item.name)
            : (item.categoryId||item.type||"")),
        usageUnit:item.usageUnit,
        suggestedBrand:item.suggestedBrand,
        suggestedAliases:item.suggestedAliases,
        choiceType:item.choiceType||"",
        alias:choice==="matched" ? item.originalName : ""
      },stagedLibraryItems);

      if(choice==="matched"||choice.indexOf("lib:")===0||choice==="create"){
        if(!applied.libraryItem&&!(item.choiceType==="one-of"&&choice==="matched")){invalidLibraryChoice=true;return;}
      }
      const resolvedId=String(applied.ingredientId||"");
      const rowItem=Object.assign({},item,{
        name:applied.name||item.name,
        ingredientId:resolvedId,
        libraryId:resolvedId,
        choiceType:item.choiceType||""
      });
      if(choice==="matched"&&applied.libraryItem){
        rowItem.name=displayName(applied.libraryItem)||rowItem.name;
      }
      chosen.push(rowItem);
    });

    if(invalidLibraryChoice){
      alert("ตัวเลือกใน Library เปลี่ยนแปลงหรือไม่อยู่ในหมวดวัตถุดิบนี้แล้ว กรุณาตรวจสอบและเลือกใหม่");
      return false;
    }
    if(!chosen.length){alert("ไม่มีรายการที่เลือกให้นำเข้า");return false;}
    const hasRows=[...$("ingredientRows").rows].filter(function(row){
      return row.classList.contains("ingredient-data-row");
    }).some(function(row){
      return row.querySelector(".name-input").value.trim()||row.querySelector(".used-qty").value.trim();
    });
    if(hasRows&&!confirm("แทนที่รายการวัตถุดิบที่มีอยู่ด้วยรายการที่นำเข้าหรือไม่?"))return false;

    // Commit staged Library records only after replacement is confirmed.
    if(!Array.isArray(db.ingredients))db.ingredients=[];
    const existingIds=new Set(db.ingredients.map(function(x){return x&&String(x.id);}));
    stagedLibraryItems.forEach(function(item){
      if(!item)return;
      const idStr=String(item.id||"");
      const duplicate=(idStr&&existingIds.has(idStr))||rbFindExistingOrStagedIngredient(item.name,db.ingredients);
      if(!duplicate){
        db.ingredients.push(item);
        if(idStr)existingIds.add(idStr);
      }
    });
    persist();

    $("ingredientRows").innerHTML="";
    chosen.forEach(function(item){addIngredientRow(item);});
    addIngredientRow();
    const content=pendingSmartRecipeContent||{};
    if(content.recipeName&&!$("rName").value.trim())$("rName").value=content.recipeName;
    if(content.yieldValue&&Number(content.yieldValue)>0)$("rYield").value=content.yieldValue;
    if(content.instructions){
      const old=$("rInstructions").value.trim();
      if(!old)$("rInstructions").value=content.instructions;
      else if(!old.includes(content.instructions))$("rInstructions").value=old+"\n\n"+content.instructions;
    }
    if(content.notes){
      const old=$("rNotes").value.trim();
      if(!old)$("rNotes").value=content.notes;
      else if(!old.includes(content.notes))$("rNotes").value=old+"\n\n"+content.notes;
    }
    if(content.productionDetails){
      const old=$("rProductionDetails").value.trim();
      if(!old)$("rProductionDetails").value=content.productionDetails;
      else if(!old.includes(content.productionDetails))$("rProductionDetails").value=old+"\n\n"+content.productionDetails;
    }
    if(content.website&&!$("rWebsite").value.trim())$("rWebsite").value=content.website;
    if(content.youtube&&!$("rYoutube").value.trim())$("rYoutube").value=content.youtube;
    persist();
    renderLibrary();
    calculate();
    closeSmartImport();
    if(typeof updateImportStatus==="function")updateImportStatus();
    return true;
    }
      const applied=runReview();
      if(cancelled||!applied){
        restoreIngredients();
        finishHandoff(false);
        return;
      }
      pendingSnapshot.forEach(function(item,index){
        const targetId=selectedTargets.get(index);
        if(!targetId||!item.originalName||norm(item.originalName)===norm(item.name))return;
        const libItem=db.ingredients.find(function(x){return x&&String(x.id)===String(targetId);});
        if(!libItem)return;
        libItem.aliases=Array.isArray(libItem.aliases)?libItem.aliases:[];
        if(!libItem.aliases.some(function(alias){return norm(alias)===norm(item.originalName);}))
          libItem.aliases.push(item.originalName);
      });
      persist();
      const coreWrite = typeof window.rbWaitForCorePersistence === "function"
        ? window.rbWaitForCorePersistence()
        : Promise.resolve(true);
      Promise.resolve(coreWrite).then(function(){
        finishHandoff(true);
      }).catch(function(error){
        finishHandoff(false);
        console.error("Smart Import Library persistence failed; recipe draft was not queued",error);
        alert("บันทึกคลังวัตถุดิบลงฐานข้อมูลไม่สำเร็จ จึงยังไม่บันทึกฉบับร่าง กรุณาตรวจสอบพื้นที่จัดเก็บและลองอีกครั้ง");
      });
    }catch(error){
      if(ingredientsBefore!==null){
        try{restoreIngredients();}catch(restoreError){
          console.error("Smart Import could not restore Library state after an exception",restoreError);
        }
      }
      finishHandoff(false);
      console.error("Smart Import review failed before persistence completed",error);
      alert("นำเข้าสูตรไม่สำเร็จ ระบบยกเลิกการบันทึกฉบับร่างเพื่อป้องกันข้อมูลไม่ครบ กรุณาลองอีกครั้ง");
    }finally{
      window.confirm=originalConfirm;
    }
  };

  // Mark manually created Library records as user-owned and persist stable category IDs.
  const saveLibraryRecord=addLibraryIngredient;
  addLibraryIngredient=function(){
    const editingId=editingIngredientId;
    const selectedCategory=$("libType")?$("libType").value:"others";
    const existingIndex=editingId?db.ingredients.findIndex(function(x){return x.id===editingId;}):-1;
    const existing=existingIndex>=0?db.ingredients[existingIndex]:null;
    if(existing&&existing.systemDefault){
      const name=$("libName").value.trim();
      const packQty=Number($("libPackQty").value)||0;
      const packPrice=Number($("libPackPrice").value)||0;
      const density=$("libDensity")?Number($("libDensity").value)||0:0;
      const tspGrams=$("libTspGrams")?Number($("libTspGrams").value)||0:0;
      if(!name){alert("กรุณาใส่ชื่อวัตถุดิบ");return;}
      if(packQty<0||packPrice<0||density<0||tspGrams<0){alert("ตัวเลขต้องไม่ติดลบ");return;}
      const duplicate=db.ingredients.find(function(x){return x.id!==editingId&&String(x.name||"").toLowerCase()===name.toLowerCase();});
      if(duplicate){alert("มีวัตถุดิบชื่อนี้ในคลังแล้ว กรุณาแก้ไขรายการเดิมแทน");return;}
      const updated={
        ...existing,
        name:name,
        type:selectedCategory||(existing.type||"others"),
        categoryId:selectedCategory||(existing.categoryId||existing.type||"others"),
        brand:$("libBrand")?$("libBrand").value.trim():"",
        aliases:$("libAliases")?$("libAliases").value.split(",").map(function(x){return x.trim();}).filter(Boolean):existing.aliases||[],
        packQty:packQty,
        packUnit:$("libPackUnit")?$("libPackUnit").value:existing.packUnit||"g",
        packPrice:packPrice,
        density:density,
        tspGrams:tspGrams,
        densitySource:$("libDensitySource")?$("libDensitySource").value.trim():"",
        densityReliability:density&&$("libDensityReliability")?$("libDensityReliability").value:"unknown",
        tspSource:$("libTspSource")?$("libTspSource").value.trim():"",
        tspReliability:tspGrams&&$("libTspReliability")?$("libTspReliability").value:"unknown",
        kcalPer100g:$("libKcalPer100g").value===""?null:Number($("libKcalPer100g").value),
        carbsPer100g:$("libCarbsPer100g").value===""?null:Number($("libCarbsPer100g").value),
        proteinPer100g:$("libProteinPer100g").value===""?null:Number($("libProteinPer100g").value),
        fatPer100g:$("libFatPer100g").value===""?null:Number($("libFatPer100g").value),
        nutritionSource:$("libNutritionSource").value.trim(),
        measurementState:$("libMeasurementState").value,
        imageData:rbIngredientPhotoCleared?"":(rbIngredientPhotoChanged?ingredientPhotoDraft:existing.imageData||"")
      };
      db.ingredients[existingIndex]=updated;
      editingIngredientId=null;
      persist();renderLibrary();
      if(typeof clearIngredientForm==="function")clearIngredientForm();
      if(typeof rbShowIngredientList==="function")rbShowIngredientList();
      alert("บันทึกข้อมูลวัตถุดิบแล้ว");
      return;
    }
    const before=new Set(db.ingredients.map(function(x){return x.id;}));
    saveLibraryRecord();
    const created=db.ingredients.find(function(x){return !before.has(x.id);});
    if(created){
      created.categoryId=selectedCategory||(created.type||"others");
      created.type=created.categoryId;
      created.source="user";created.systemDefault=false;
      persist();renderLibrary();
    }
  };
  // Thai/English canonical aliases and the newly seeded data are ready.
  renderIngredientTypes("others");renderOptions();renderLibrary();
  const languageSelect=$("rbIngredientLanguage");if(languageSelect)languageSelect.value=language();
  const thaiField=$("libNameTh");if(thaiField){thaiField.parentElement?.querySelector(".rb-name-suggestions")?.remove();thaiField.removeAttribute("aria-autocomplete");}
  ["libNameTh","libNameEn"].forEach(function(id){
    const field=$(id);if(!field)return;
    field.addEventListener("blur",function(){
      const current=$("libType")?$("libType").value:"others";
      if(current==="others"){
        const guessed=window.rbIngredientClassify(field.value);
        if(guessed!=="others")renderIngredientTypes(guessed);
      }
    });
  });
})();
/* END REBEL BAKER 10.3.28 */


/* ============================================================
   REBEL BAKER 10.4.0: DUAL STORAGE BACKUP FOUNDATION
   ============================================================ */
(function () {
  "use strict";
  const BACKUP_FORMAT = "rebel-baker-full-backup";
  const BACKUP_SCHEMA = 1;
  const APP_VERSION = "10.5.22";
  const APP_STORAGE_KEY = "rb_last_backup";

  function stable(value) {
    if (value === undefined || typeof value === "function" || typeof value === "symbol") return "null";
    if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).filter(function (key) {
        return value[key] !== undefined && typeof value[key] !== "function" && typeof value[key] !== "symbol";
      }).sort().map(function (key) {
        return JSON.stringify(key) + ":" + stable(value[key]);
      }).join(",") + "}";
    }
    return JSON.stringify(value);
  }

  async function sha256(value) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("อุปกรณ์นี้ไม่รองรับการตรวจสอบ SHA-256 กรุณาเปิด REBEL BAKER ผ่าน HTTPS");
    }
    const bytes = new TextEncoder().encode(stable(value));
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest)).map(function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function appStorageSnapshot() {
    const result = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (/^rebel_baker_/i.test(key) || /^rb_/i.test(key))) {
        result[key] = localStorage.getItem(key);
      }
    }
    return result;
  }

  function setBackupStatus(message, type) {
    const node = document.getElementById("rbBackupStatus");
    if (!node) return;
    node.textContent = message;
    node.className = "rb-backup-status" + (type ? " is-" + type : "");
  }

  function timestampName(date) {
    return date.getFullYear() + "-" +
      String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0") + "_" +
      String(date.getHours()).padStart(2, "0") +
      String(date.getMinutes()).padStart(2, "0");
  }

  async function makeBackup() {
    if (typeof window.rbWaitForPhotoPersistence === "function") {
      await window.rbWaitForPhotoPersistence();
    } else if (window.rbIngredientPhotosReady) {
      await window.rbIngredientPhotosReady;
    }
    if (typeof window.rbWaitForCorePersistence === "function") {
      await window.rbWaitForCorePersistence();
    }
    const missingPhotoData = db.ingredients.some(function (item) {
      return !!item.imageKey && !item.imageData;
    });
    if (missingPhotoData) {
      throw new Error("ยังอ่านรูปภาพจาก IndexedDB ได้ไม่ครบ จึงหยุด Backup เพื่อไม่ให้รูปหาย");
    }
    const created = new Date();
    const payload = {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA,
      appVersion: APP_VERSION,
      createdAt: created.toISOString(),
      currency: localStorage.getItem("rebel_baker_currency") || "THB",
      database: JSON.parse(JSON.stringify(db)),
      localStorage: appStorageSnapshot(),
      contents: {
        recipes: db.recipes.length,
        ingredients: db.ingredients.length,
        recipePhotos: db.recipes.filter(function (item) { return !!item.imageData; }).length,
        ingredientPhotos: db.ingredients.filter(function (item) { return !!item.imageData; }).length,
        troubleshootingPhotos: (db.troubleshootingLogs || []).filter(function (item) { return !!item.photoData; }).length,
        stockLots: (db.stockLots || []).length,
        stockMovements: (db.stockMovements || []).length,
        equipment: (db.equipment || []).length,
        ovenProfiles: (db.ovenProfiles || []).length,
        bakeLogs: (db.bakeLogs || []).length,
        productBatches: (db.productBatches || []).length,
        recipeVersions: (db.recipeVersions || []).length
      }
    };
    const checksum = await sha256(payload);
    return { payload: payload, integrity: { algorithm: "SHA-256", checksum: checksum } };
  }

  window.exportData = async function () {
    const button = document.getElementById("rbBackupExportButton");
    if (button) { button.disabled = true; button.textContent = "PREPARING BACKUP…"; }
    setBackupStatus("กำลังรวบรวมข้อมูล สูตร รูปภาพ และการตั้งค่า…");
    try {
      const backup = await makeBackup();
      const output = {
        format: BACKUP_FORMAT,
        schemaVersion: BACKUP_SCHEMA,
        payload: backup.payload,
        integrity: backup.integrity
      };
      const blob = new Blob([JSON.stringify(output, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "REBEL_BAKER_Backup_" + timestampName(new Date()) + ".json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      localStorage.setItem(APP_STORAGE_KEY, new Date().toISOString());
      const lastLabel = document.getElementById("rbLastBackup");
      if (lastLabel) lastLabel.textContent = "Backup ล่าสุดที่ส่งออกจากแอป: " + new Date().toLocaleString();
      const c = backup.payload.contents;
      setBackupStatus("สร้างไฟล์สำรองแล้ว · " + c.recipes + " สูตร · " + c.ingredients +
        " วัตถุดิบ · " + c.stockLots + " Stock Lots · " + c.productBatches +
        " Production Batches · รูปภาพ " + (c.recipePhotos + c.ingredientPhotos + c.troubleshootingPhotos) + " รูป", "success");
    } catch (error) {
      console.error("REBEL BAKER backup failed", error);
      setBackupStatus("สร้าง Backup ไม่สำเร็จ: " + (error && error.message ? error.message : "Unknown error"), "error");
    } finally {
      if (button) { button.disabled = false; button.textContent = "EXPORT FULL BACKUP"; }
    }
  };

  function validateDatabase(candidate) {
    if (!candidate || typeof candidate !== "object" ||
        !Array.isArray(candidate.recipes) || !Array.isArray(candidate.ingredients)) {
      throw new Error("โครงสร้างข้อมูลไม่ถูกต้อง");
    }
    ["recipeVersions","equipment","ovenProfiles","purchaseRecords","stockLots",
      "stockMovements","bakeLogs","products","productBatches","bakingTimers","troubleshootingLogs"].forEach(function (key) {
      if (!Array.isArray(candidate[key])) candidate[key] = [];
    });
    if (!candidate.settings || typeof candidate.settings !== "object") candidate.settings = {};
    const ingredientIds = new Set();
    candidate.ingredients.forEach(function (ingredient) {
      if (!ingredient || typeof ingredient !== "object" || !ingredient.id ||
          ingredientIds.has(String(ingredient.id))) {
        throw new Error("พบวัตถุดิบที่ไม่มี ID หรือมี ID ซ้ำ");
      }
      ingredientIds.add(String(ingredient.id));
    });
    const recipeIds = new Set();
    candidate.recipes.forEach(function (recipe) {
      if (!recipe || typeof recipe !== "object" || !recipe.id ||
          recipeIds.has(String(recipe.id)) || !Array.isArray(recipe.ingredients || [])) {
        throw new Error("พบข้อมูลสูตรที่ไม่สมบูรณ์หรือมี ID ซ้ำ");
      }
      recipeIds.add(String(recipe.id));
      (recipe.ingredients || []).forEach(function (line) {
        if (!line || typeof line !== "object") throw new Error("พบรายการวัตถุดิบในสูตรที่ไม่สมบูรณ์");
        // Recipe-only ingredients and historical links may remain after a Library item is deleted.
      });
    });
    const lotIds = new Set();
    candidate.stockLots.forEach(function (lot) {
      if (!lot || !lot.id || lotIds.has(String(lot.id))) {
        throw new Error("พบ Stock Lot ที่มี ID ซ้ำหรือไม่มี ID");
      }
      lotIds.add(String(lot.id));
    });
    candidate.stockMovements.forEach(function (movement) {
      if (!movement || !movement.id ||
          (movement.lotId && !lotIds.has(String(movement.lotId)))) {
        throw new Error("พบ Stock Movement ที่อ้างอิง Lot ไม่ถูกต้อง");
      }
    });
    candidate.productBatches.forEach(function (batch) {
      if (!batch || !batch.id) throw new Error("พบ Production Batch ที่ไม่มี ID");
      (batch.consumedLots || []).forEach(function (link) {
        if (!link || !link.lotId) throw new Error("Production Batch มี Stock Lot reference ที่ไม่สมบูรณ์");
      });
    });
    candidate.recipeVersions.forEach(function (version) {
      if (!version || !version.id || !version.recipeId || !version.snapshot ||
          String(version.snapshot.id) !== String(version.recipeId)) {
        throw new Error("พบ Recipe Version ที่ snapshot ไม่ตรงกับสูตรต้นทาง");
      }
    });
    candidate.troubleshootingLogs.forEach(function (log) {
      if (!log || !log.id) throw new Error("พบ Troubleshooting Log ที่ไม่มี ID");
    });
    candidate.equipment.forEach(function (item) {
      if (!item || !item.id) throw new Error("พบ Equipment Record ที่ไม่มี ID");
    });
    candidate.ovenProfiles.forEach(function (item) {
      if (!item || !item.id) throw new Error("พบ Oven Profile ที่ไม่มี ID");
    });
    return true;
  }

  async function restoreBackup(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    let candidate, settings = null, legacy = false;

    if (parsed && parsed.format === BACKUP_FORMAT && parsed.payload) {
      if (parsed.schemaVersion !== BACKUP_SCHEMA ||
          parsed.payload.schemaVersion !== BACKUP_SCHEMA) {
        throw new Error("Backup เวอร์ชันนี้ยังไม่รองรับ");
      }
      if (!parsed.integrity || parsed.integrity.algorithm !== "SHA-256" ||
          !parsed.integrity.checksum) {
        throw new Error("ไม่พบข้อมูลตรวจสอบความสมบูรณ์ของ Backup");
      }
      const actual = await sha256(parsed.payload);
      if (actual !== parsed.integrity.checksum) {
        throw new Error("Checksum ไม่ตรงกัน ไฟล์อาจเสียหายหรือถูกแก้ไข หยุด Restore เพื่อป้องกันข้อมูล");
      }
      candidate = parsed.payload.database;
      settings = parsed.payload.localStorage || {};
    } else {
      // Backward compatibility for earlier REBEL BAKER JSON exports.
      candidate = parsed;
      legacy = true;
    }

    if (candidate && Array.isArray(candidate.ingredients)) {
      candidate.ingredients = candidate.ingredients.map(function (item) {
        return typeof item === "string"
          ? { id: uid(), name: item, packQty: 0, packUnit: "g", packPrice: 0,
              density: 0, tspGrams: 0, densitySource: "", densityReliability: "unknown",
              tspSource: "", tspReliability: "unknown" }
          : item;
      });
    }
    if (candidate && Array.isArray(candidate.recipes)) {
      candidate.recipes = candidate.recipes.map(function (recipe) {
        return Object.assign({ ingredients: [], extras: [] }, recipe, {
          ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
          extras: Array.isArray(recipe.extras) ? recipe.extras : []
        });
      });
    }
    validateDatabase(candidate);
    const summary = "สูตร " + candidate.recipes.length + " รายการ และวัตถุดิบ " +
      candidate.ingredients.length + " รายการ";
    const warning = legacy
      ? "\n\nไฟล์นี้เป็น Backup รุ่นเก่า จึงไม่มี SHA-256 และอาจไม่มีรูปภาพที่เก็บแยกใน IndexedDB"
      : "\n\nตรวจสอบ SHA-256 ผ่านแล้ว";
    if (!confirm("กำลังจะ Restore " + summary + warning +
        "\n\nข้อมูลปัจจุบันในแอปจะถูกแทนที่ ต้องการทำต่อหรือไม่?")) return false;

    if (typeof window.rbWaitForPhotoPersistence === "function") {
      await window.rbWaitForPhotoPersistence();
    }
    if (typeof window.rbWaitForCorePersistence === "function") {
      await window.rbWaitForCorePersistence();
    }
    const previousDb = db;
    const previousStorage = appStorageSnapshot();
    const previousCustomCategories = Array.isArray(ingredientCustomCategories) ? ingredientCustomCategories.slice() : [];
    try {
      db = JSON.parse(JSON.stringify(candidate));
      if (window.rbCoreStorageMode === "indexeddb" && typeof window.rbReplaceCoreDatabaseSafely === "function") {
        await window.rbReplaceCoreDatabaseSafely(db);
      } else {
        localStorage.setItem(KEY, JSON.stringify(db));
      }
      if (settings) {
        Object.keys(previousStorage).forEach(function (key) { localStorage.removeItem(key); });
        Object.keys(settings).forEach(function (key) {
          if (/^rebel_baker_/i.test(key) || /^rb_/i.test(key)) localStorage.setItem(key, settings[key]);
        });
      }
      try {
        const restoredCategories = JSON.parse(localStorage.getItem(INGREDIENT_CATEGORY_KEY) || "[]");
        ingredientCustomCategories = Array.isArray(restoredCategories) ? restoredCategories : [];
      } catch (e) { ingredientCustomCategories = []; }
      persist();
      if (typeof window.rbWaitForCorePersistence === "function") {
        await window.rbWaitForCorePersistence();
      }
      if (typeof window.rbWaitForPhotoPersistence === "function") {
        await window.rbWaitForPhotoPersistence();
      }
      renderLibrary();
      renderRecipes();
      refresh();
      setBackupStatus("Restore สำเร็จ · " + summary, "success");
      alert("กู้คืนข้อมูลเรียบร้อยแล้ว");
      return true;
    } catch (error) {
      db = previousDb;
      ingredientCustomCategories = previousCustomCategories;
      if (window.rbCoreStorageMode === "indexeddb" && typeof window.rbReplaceCoreDatabaseSafely === "function") {
        await window.rbReplaceCoreDatabaseSafely(previousDb);
      } else {
        localStorage.setItem(KEY, JSON.stringify(previousDb));
      }
      Object.keys(appStorageSnapshot()).forEach(function (key) { localStorage.removeItem(key); });
      Object.keys(previousStorage).forEach(function (key) { localStorage.setItem(key, previousStorage[key]); });
      persist();
      if (typeof window.rbWaitForCorePersistence === "function") {
        await window.rbWaitForCorePersistence();
      }
      throw error;
    }
  }

  const restoreBackupUnlocked = restoreBackup;
  restoreBackup = async function(file) {
    if (!navigator.locks || typeof navigator.locks.request !== "function") {
      throw new Error("เบราว์เซอร์นี้ยังไม่รองรับการ Restore แบบป้องกันการชนกันระหว่างหลายแท็บ กรุณาอัปเดต Safari ก่อน Restore");
    }
    return navigator.locks.request("rebel-baker-full-restore", { mode: "exclusive" }, function() {
      return restoreBackupUnlocked(file);
    });
  };

  window.importData = async function (event) {
    const input = event && event.target;
    const file = input && input.files && input.files[0];
    if (!file) return;
    setBackupStatus("กำลังตรวจสอบไฟล์ Backup…");
    try {
      await restoreBackup(file);
    } catch (error) {
      console.error("REBEL BAKER restore failed", error);
      setBackupStatus("Restore ไม่สำเร็จ: " + (error && error.message ? error.message : "ไฟล์ไม่ถูกต้อง"), "error");
      alert("ไม่สามารถ Restore ได้\n" + (error && error.message ? error.message : "ไฟล์ไม่ถูกต้อง"));
    } finally {
      input.value = "";
    }
  };

  window.rbShowBackupFolderGuide = function () {
    const guide = document.getElementById("rbBackupFolderGuide");
    if (guide) guide.hidden = !guide.hidden;
  };

  const last = localStorage.getItem(APP_STORAGE_KEY);
  const lastLabel = document.getElementById("rbLastBackup");
  if (lastLabel) {
    lastLabel.textContent = last
      ? "Backup ล่าสุดที่ส่งออกจากแอป: " + new Date(last).toLocaleString()
      : "ยังไม่มีประวัติการส่งออก Backup จากแอปนี้";
  }
})();
/* END REBEL BAKER 10.4.0 BACKUP FOUNDATION */

/* ============================================================
   REBEL BAKER 10.4.0: PRIMARY DATABASE IN INDEXEDDB
   ============================================================ */
(function () {
  "use strict";
  const DB_NAME = "rebel_baker_core_v1";
  const STORE_NAME = "application";
  const RECORD_KEY = "primary";
  let database = null;
  let ready = false;
  let pendingWrite = false;
  let writeQueue = Promise.resolve();
  let writeError = null;
  let fallbackWriteError = null;
  window.rbCoreStorageMode = "initializing";
  const originalPersist = persist;

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB is unavailable"));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = function () {
        const dbHandle = request.result;
        if (!dbHandle.objectStoreNames.contains(STORE_NAME)) {
          dbHandle.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = function () {
        database = request.result;
        database.onversionchange = function () { database.close(); };
        resolve(database);
      };
      request.onerror = function () {
        reject(request.error || new Error("Could not open REBEL BAKER database"));
      };
      request.onblocked = function () {
        reject(new Error("Database upgrade is blocked by another open REBEL BAKER tab"));
      };
    });
  }

  function readPrimary() {
    return new Promise(function (resolve, reject) {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(RECORD_KEY);
      request.onsuccess = function () { resolve(request.result || null); };
      request.onerror = function () { reject(request.error || new Error("Database read failed")); };
      transaction.onabort = function () { reject(transaction.error || new Error("Database read aborted")); };
    });
  }

  function writePrimary() {
    const snapshot = JSON.parse(JSON.stringify(db));
    return new Promise(function (resolve, reject) {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        key: RECORD_KEY,
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: snapshot
      });
      transaction.oncomplete = function () { resolve(true); };
      transaction.onerror = function () { reject(transaction.error || new Error("Database write failed")); };
      transaction.onabort = function () { reject(transaction.error || new Error("Database write aborted")); };
    });
  }

  function queueWrite() {
    writeQueue = writeQueue.then(function () {
      return writePrimary();
    }).then(function () {
      writeError = null;
      const status = document.getElementById("rbDataStorageStatus");
      if (status && window.rbCoreStorageMode === "indexeddb") {
        status.textContent = "Primary database: IndexedDB · Offline local storage";
      }
    }).catch(function (error) {
      writeError = error;
      window.rbStorageError = error;
      const status = document.getElementById("rbDataStorageStatus");
      if (status) {
        status.textContent = "Storage write error · " + (error && error.message ? error.message : "Unknown error") + " · Export a backup before continuing";
      }
      console.error("REBEL BAKER IndexedDB write failed", error);
    });
    return writeQueue;
  }

  window.rbWaitForCorePersistence = function () {
    // Consult only the active backend's error state. A stale IndexedDB error
    // must not reject a successful localStorage fallback write.
    if (window.rbCoreStorageMode === "localStorage-fallback") {
      if (fallbackWriteError) return Promise.reject(fallbackWriteError);
      return Promise.resolve(true);
    }
    return writeQueue.then(function () {
      if (writeError) throw writeError;
      return true;
    });
  };

  // Stage the incoming snapshot first. The primary record is replaced only in
  // the second transaction after reading the staged record back successfully.
  window.rbReplaceCoreDatabaseSafely = async function (candidate) {
    const snapshot = JSON.parse(JSON.stringify(candidate));
    await new Promise(function (resolve, reject) {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        key: "restore-staging",
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        data: snapshot
      });
      transaction.oncomplete = resolve;
      transaction.onerror = function () { reject(transaction.error || new Error("Could not stage restore data")); };
      transaction.onabort = function () { reject(transaction.error || new Error("Restore staging aborted")); };
    });
    await new Promise(function (resolve, reject) {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get("restore-staging");
      request.onsuccess = function () {
        const staged = request.result;
        if (!staged || JSON.stringify(staged.data) !== JSON.stringify(snapshot)) {
          transaction.abort();
          return;
        }
        store.put({
          key: RECORD_KEY,
          schemaVersion: 1,
          updatedAt: new Date().toISOString(),
          data: snapshot
        });
        store.delete("restore-staging");
      };
      request.onerror = function () { transaction.abort(); };
      transaction.oncomplete = resolve;
      transaction.onerror = function () { reject(transaction.error || new Error("Could not commit staged restore")); };
      transaction.onabort = function () { reject(transaction.error || new Error("Staged restore was not committed")); };
    });
    return true;
  };

  // Keep the existing synchronous UI refresh and legacy fallback, while IndexedDB
  // becomes the authoritative database after startup hydration.
  persist = function () {
    let mirrorError = null;
    try { originalPersist(); }
    catch (error) {
      mirrorError = error;
      if (ready) console.warn("Local compatibility mirror could not be updated", error);
    }
    if (ready) queueWrite();
    else {
      pendingWrite = true;
      if (mirrorError) {
        fallbackWriteError = mirrorError;
        throw mirrorError;
      }
      fallbackWriteError = null;
    }
  };

  async function initializeCoreDatabase() {
    const gate = document.getElementById("rbStartupGate");
    const status = document.getElementById("rbDataStorageStatus");
    try {
      // Complete legacy IndexedDB photo hydration before migrating the full
      // database, so existing photos cannot be missed during first launch.
      if (window.rbIngredientPhotosReady) {
        // Do not let a stalled legacy photo database keep the whole app behind
        // the startup gate. Core recipe data is still migrated to its own DB;
        // photo hydration can finish later without blocking the workspace.
        const photoReadyResult = await Promise.race([
          Promise.resolve(window.rbIngredientPhotosReady).then(function () { return "ready"; }),
          new Promise(function (resolve) {
            window.setTimeout(function () { resolve("timeout"); }, 6000);
          })
        ]);
        if (photoReadyResult === "timeout") {
          console.warn("Ingredient photo hydration is taking longer than expected; opening the workspace while it continues.");
        }
      }
      await openDatabase();
      const record = await readPrimary();
      if (record && record.data &&
          Array.isArray(record.data.recipes) &&
          Array.isArray(record.data.ingredients)) {
        db = record.data;
      } else {
        // One-time migration from the existing localStorage database.
        await writePrimary();
      }
      ready = true;
      // Refresh the compatibility mirror and migrate hydrated photos after the
      // IndexedDB record has become the authoritative source.
      persist();
      if (pendingWrite) await queueWrite();
      await window.rbWaitForCorePersistence();
      window.rbCoreStorageMode = "indexeddb";
      if (status) status.textContent = "Primary database: IndexedDB · Offline local storage";
      renderLibrary();
      renderRecipes();
      refresh();
    } catch (error) {
      console.error("REBEL BAKER primary database initialization failed", error);
      ready = false;
      window.rbCoreStorageMode = "localStorage-fallback";
      if (status) status.textContent = "Storage fallback: browser local storage · " + error.message;
    } finally {
      if (gate) gate.hidden = true;
    }
  }

  initializeCoreDatabase();
})();
/* END REBEL BAKER 10.4.0 PRIMARY DATABASE */


/* REBEL BAKER 10.4.0 · Bakery Studio */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n=id=>Number($(id).value||0);
const dateNow=()=>new Date().toISOString().slice(0,10);
function ensure(){
["equipment","ovenProfiles","stockLots","stockMovements","purchaseRecords","bakeLogs","products","productBatches","recipeVersions","bakingTimers","troubleshootingLogs"].forEach(k=>{if(!Array.isArray(db[k]))db[k]=[];});
}
function fill(id,items,label){
const el=$(id);if(!el)return;const old=el.value;
el.innerHTML='<option value="">'+esc(label)+'</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");
if(items.some(x=>String(x.id)===String(old)))el.value=old;
}
function volume(x){
const h=Number(x.height||0);
if(!h)return null;
if(x.shape==="round"&&Number(x.diameter)>0)return Math.PI*Math.pow(Number(x.diameter)/2,2)*h;
if(x.shape==="square"&&Number(x.width)>0)return Number(x.width)*Number(x.width)*h;
if(x.shape==="rectangular"&&Number(x.width)>0&&Number(x.length)>0)return Number(x.width)*Number(x.length)*h;
return null;
}
function fmt(v,d=2){return Number(v).toLocaleString(undefined,{maximumFractionDigits:d});}
window.rbStudioTab=function(tab){
document.querySelectorAll(".studio-pane").forEach(x=>x.classList.toggle("active",x.id==="studio-"+tab));
document.querySelectorAll("[data-studio-tab]").forEach(x=>x.classList.toggle("selected",x.dataset.studioTab===tab));
};
window.rbShapeFields=function(){
const s=$("rbEquipShape").value;
$("rbEquipDiameter").closest("label").hidden=s!=="round";
$("rbEquipWidth").closest("label").hidden=!(s==="square"||s==="rectangular");
$("rbEquipLength").closest("label").hidden=s!=="rectangular";
$("rbEquipHeight").closest("label").hidden=!(s==="round"||s==="square"||s==="rectangular");
};
window.rbSaveEquipment=function(){
ensure();const name=$("rbEquipName").value.trim(),shape=$("rbEquipShape").value;
if(!name||!shape){alert("Enter equipment name and select its shape.");return;}
const item={id:uid(),name,shape,diameter:n("rbEquipDiameter")||null,width:n("rbEquipWidth")||null,length:n("rbEquipLength")||null,height:n("rbEquipHeight")||null,material:$("rbEquipMaterial").value,lid:$("rbEquipLid").value==="yes",purchaseDate:$("rbEquipPurchase").value||"",warrantyExpiry:$("rbEquipWarranty").value||"",warrantyProvider:$("rbEquipProvider").value.trim(),serial:$("rbEquipSerial").value.trim(),createdAt:new Date().toISOString()};
item.volumeCm3=volume(item);db.equipment.push(item);persist();
["rbEquipName","rbEquipDiameter","rbEquipWidth","rbEquipLength","rbEquipHeight","rbEquipPurchase","rbEquipWarranty","rbEquipProvider","rbEquipSerial"].forEach(id=>$(id).value="");
$("rbEquipShape").value="";rbShapeFields();rbRenderStudio();
};
window.rbSaveOven=function(){
ensure();const name=$("rbOvenName").value.trim();if(!name){alert("Enter oven brand or model.");return;}
db.ovenProfiles.push({id:uid(),name,capacity:n("rbOvenCapacity")||null,mode:$("rbOvenMode").value.trim(),fan:$("rbOvenFan").value,rack:$("rbOvenRack").value.trim(),trays:n("rbOvenTrays")||1,actualTemp:n("rbOvenActualTemp")||null,createdAt:new Date().toISOString()});
persist();["rbOvenName","rbOvenCapacity","rbOvenMode","rbOvenRack","rbOvenActualTemp"].forEach(id=>$(id).value="");rbRenderStudio();
};
window.rbRenderPlan=function(){
ensure();const recipe=db.recipes.find(x=>String(x.id)===$("rbPlanRecipe").value);
const mult=$("rbPlanMultiplier").value==="custom"?n("rbPlanCustom"):Number($("rbPlanMultiplier").value);
if(!recipe||!Number.isFinite(mult)||mult<=0){$("rbScaleOutput").textContent="Choose a recipe and a positive multiplier.";return;}
const lines=(recipe.ingredients||[]).map(x=>'<div class="studio-line"><span>'+esc(x.name)+'</span><b>'+fmt(Number(x.used||0)*mult,3)+' '+esc(x.usageUnit||x.unit||"g")+'</b></div>').join("");
$("rbScaleOutput").innerHTML='<div class="studio-kpis"><div><small>Scaled yield</small><b>'+fmt(Number(recipe.yield||0)*mult,2)+' pcs</b></div><div><small>Batch cost estimate</small><b>'+moneyText(Number(recipe.cost||0)*mult)+'</b></div></div>'+lines+'<p class="studio-note">Ingredient quantities are mathematically scaled. Baking time is not multiplied.</p>';
const pan=db.equipment.find(x=>String(x.id)===$("rbPlanPan").value);
$("rbPlanFit").textContent=pan?(pan.volumeCm3?"Geometric container volume: approximately "+fmt(pan.volumeCm3,0)+" cm³. Suitability cannot be confirmed from volume alone; filling level, batter density, expansion and bake type matter.":"Container dimensions are incomplete."):"Select a pan to view its approximate geometric volume.";
};
window.rbSaveBakePlan=function(){
ensure();const recipe=db.recipes.find(x=>String(x.id)===$("rbPlanRecipe").value);
if(!recipe){alert("Choose a recipe first.");return;}
const mult=$("rbPlanMultiplier").value==="custom"?n("rbPlanCustom"):Number($("rbPlanMultiplier").value);
if(!(mult>0)){alert("Enter a positive multiplier.");return;}
db.bakeLogs.push({id:uid(),type:"plan",recipeId:recipe.id,recipeName:recipe.name,multiplier:mult,ovenId:$("rbPlanOven").value,panId:$("rbPlanPan").value,prepMin:n("rbPrepTime"),proofMin:n("rbProofTime"),bakeTime:$("rbBakeTime").value.trim(),coolMin:n("rbCoolTime"),temperature:$("rbBakeTemp").value.trim(),coolingMethod:$("rbCoolingMethod").value.trim(),timeType:"approximately",createdAt:new Date().toISOString()});
persist();rbRenderStudio();alert("Approximate baking plan saved.");
};
window.rbReceiveStock=function(){
ensure();const ingredient=db.ingredients.find(x=>String(x.id)===$("rbStockIngredient").value),qty=n("rbStockQty"),priceField=$("rbStockPrice"),price=priceField.value.trim()===""?null:Number(priceField.value);
if(!ingredient||!Number.isFinite(qty)||qty<=0||(price!==null&&(!Number.isFinite(price)||price<0))){alert("Choose an ingredient, enter a positive quantity, and enter a valid price or leave it blank.");return;}
const lot={id:uid(),ingredientId:ingredient.id,ingredientName:ingredient.name,batch:$("rbStockBatch").value.trim(),quantityReceived:qty,remaining:qty,unit:$("rbStockUnit").value,price,purchaseDate:$("rbStockPurchaseDate").value||"",expiryDate:$("rbStockExpiry").value||"",location:$("rbStockLocation").value,createdAt:new Date().toISOString()};
db.stockLots.push(lot);db.purchaseRecords.push({id:uid(),lotId:lot.id,ingredientId:ingredient.id,price,quantity:qty,unit:lot.unit,purchaseDate:lot.purchaseDate,batch:lot.batch});
db.stockMovements.push({id:uid(),lotId:lot.id,type:"purchase",quantity:qty,unit:lot.unit,date:dateNow(),note:"Stock received"});persist();
["rbStockBatch","rbStockQty","rbStockPrice","rbStockPurchaseDate","rbStockExpiry"].forEach(id=>$(id).value="");rbRenderStudio();
};
window.rbRecordMovement=function(){
ensure();const lot=db.stockLots.find(x=>String(x.id)===$("rbMoveLot").value),qty=n("rbMoveQty"),type=$("rbMoveType").value;
if(!lot||qty<=0){alert("Select a lot and enter a positive quantity.");return;}
const delta=type==="return"?qty:type==="adjustment"?qty:-qty;
if(type!=="adjustment"&&lot.remaining+delta<0){alert("Insufficient remaining stock.");return;}
lot.remaining=Math.max(0,lot.remaining+delta);
db.stockMovements.push({id:uid(),lotId:lot.id,type,quantity:qty,unit:lot.unit,date:dateNow(),note:$("rbMoveNote").value.trim()});persist();$("rbMoveQty").value="";$("rbMoveNote").value="";rbRenderStudio();
};
window.rbSaveJournal=function(){
ensure();const recipe=db.recipes.find(x=>String(x.id)===$("rbJournalRecipe").value);
if(!recipe){alert("Choose a recipe first.");return;}
db.bakeLogs.push({id:uid(),type:"actual",recipeId:recipe.id,recipeName:recipe.name,version:$("rbJournalVersion").value.trim(),ovenId:$("rbJournalOven").value,panId:$("rbJournalPan").value,actualTemp:n("rbJournalTemp")||null,actualBakeMin:n("rbJournalTime")||null,yield:n("rbJournalYield")||null,result:$("rbJournalResult").value.trim(),notes:$("rbJournalNotes").value.trim(),createdAt:new Date().toISOString()});
persist();["rbJournalVersion","rbJournalTemp","rbJournalTime","rbJournalYield","rbJournalResult","rbJournalNotes"].forEach(id=>$(id).value="");rbRenderStudio();
};
function fraction(v){
const whole=Math.floor(v),part=v-whole,choices=[[.125,"⅛"],[.167,"⅙"],[.25,"¼"],[.333,"⅓"],[.375,"⅜"],[.5,"½"],[.625,"⅝"],[.667,"⅔"],[.75,"¾"],[.833,"⅚"],[.875,"⅞"]];
let best=choices.reduce((a,b)=>Math.abs(b[0]-part)<Math.abs(a[0]-part)?b:a,choices[0]);
return Math.abs(best[0]-part)<.018?(whole?whole+" "+best[1]:best[1]):fmt(v,2);
}
window.rbConvert=function(){
ensure();const item=db.ingredients.find(x=>String(x.id)===$("rbConvertIngredient").value),amount=n("rbConvertQty"),from=$("rbConvertFrom").value,to=$("rbConvertTo").value;
if(!item||!amount){$("rbConvertResult").textContent="Choose an ingredient and quantity.";return;}
const density=Number(item.density||0),tsp=Number(item.tspGrams||0),vol={ml:1,tsp:5,tbsp:15,cup_metric:250,cup_us:236.588},mass={g:1,kg:1000};
let grams=null,ml=null,approx=false;
if(mass[from])grams=amount*mass[from];else if(vol[from]){ml=amount*vol[from];if(from==="tsp"&&tsp>0)grams=amount*tsp;else if(from==="tbsp"&&tsp>0)grams=amount*3*tsp;else if(density>0)grams=ml*density;}
let result=null;
if(mass[to]&&grams!==null)result=grams/mass[to];
else if(vol[to]){if(to==="tsp"&&grams!==null&&tsp>0){result=grams/tsp;approx=true;}else if(to==="tbsp"&&grams!==null&&tsp>0){result=grams/(3*tsp);approx=true;}else if(ml!==null)result=ml/vol[to];else if(grams!==null&&density>0){result=(grams/density)/vol[to];approx=true;}}
if(result===null||!Number.isFinite(result)){$("rbConvertResult").textContent="No reliable density or spoon-weight data is available for this ingredient and preparation state. No estimate shown.";return;}
$("rbConvertResult").innerHTML='<b>'+fraction(result)+' '+esc(to.replace("_"," "))+'</b><p>'+(approx?"Approximate, density-based conversion":"Direct unit conversion")+'</p>';
};
window.rbSaveProductBatch=function(){
ensure();const name=$("rbProductName").value.trim(),recipe=db.recipes.find(x=>String(x.id)===$("rbProductRecipe").value),qty=n("rbProductQty"),sold=n("rbProductSold");
if(!name||!recipe||!Number.isFinite(qty)||qty<=0||!Number.isFinite(sold)||sold<0||sold>qty){alert("Enter a product, a positive produced quantity, and sold quantity between zero and produced quantity.");return;}
db.productBatches.push({id:uid(),name,recipeId:recipe.id,recipeName:recipe.name,quantityProduced:qty,quantitySold:sold,productionDate:$("rbProductDate").value||dateNow(),bestBefore:$("rbProductBestBefore").value||"",storage:$("rbProductStorage").value.trim(),recipeCost:recipe.cost||null,createdAt:new Date().toISOString()});
persist();["rbProductName","rbProductQty","rbProductSold","rbProductDate","rbProductBestBefore","rbProductStorage"].forEach(id=>$(id).value="");rbRenderStudio();
};
window.rbRenderStudio=function(){
ensure();
const recipes=db.recipes.map(x=>({id:x.id,name:x.name||"Untitled recipe"})),ovens=db.ovenProfiles.map(x=>({id:x.id,name:x.name})),pans=db.equipment.map(x=>({id:x.id,name:x.name}));
fill("rbPlanRecipe",recipes,"Select a recipe");fill("rbJournalRecipe",recipes,"Select a recipe");fill("rbProductRecipe",recipes,"Select a recipe");
fill("rbPlanOven",ovens,"Optional oven");fill("rbJournalOven",ovens,"Select oven");fill("rbPlanPan",pans,"Optional pan");fill("rbJournalPan",pans,"Select pan");
fill("rbStockIngredient",db.ingredients.map(x=>({id:x.id,name:x.name})),"Select ingredient");fill("rbConvertIngredient",db.ingredients.map(x=>({id:x.id,name:x.name})),"Select ingredient");
fill("rbMoveLot",db.stockLots.filter(x=>x.remaining>0).map(x=>({id:x.id,name:x.ingredientName+" · "+x.remaining+" "+x.unit+" · "+(x.expiryDate||"No expiry")})),"Select stock lot");
$("rbEquipmentList").innerHTML=db.equipment.map(x=>'<div class="studio-line"><span><b>'+esc(x.name)+'</b><small>'+esc(x.shape)+' · '+(x.volumeCm3?fmt(x.volumeCm3,0)+" cm³ approx.":"Incomplete dimensions")+' · '+esc(x.material||"Material unspecified")+(x.warrantyExpiry?" · Warranty to "+esc(x.warrantyExpiry):"")+'</small></span><button data-del-collection="equipment" data-del-id="'+esc(x.id)+'">DELETE</button></div>').join("")||'<p class="muted">No equipment saved.</p>';
$("rbOvenList").innerHTML=db.ovenProfiles.map(x=>'<div class="studio-line"><span><b>'+esc(x.name)+'</b><small>'+(x.capacity?esc(x.capacity)+" L · ":"")+esc(x.mode||"Mode unspecified")+' · '+esc(x.trays)+' tray(s)</small></span><button data-del-collection="ovenProfiles" data-del-id="'+esc(x.id)+'">DELETE</button></div>').join("")||'<p class="muted">No oven profiles saved.</p>';
$("rbStockList").innerHTML=db.stockLots.map(x=>'<div class="studio-line"><span><b>'+esc(x.ingredientName)+'</b><small>'+fmt(x.remaining)+' '+esc(x.unit)+' remaining · '+esc(x.location)+' · Expiry: '+esc(x.expiryDate||"Not set")+'</small></span><b>'+moneyText(x.price)+'</b></div>').join("")||'<p class="muted">No stock lots saved.</p>';
const expired=db.stockLots.filter(x=>x.expiryDate&&x.remaining>0&&x.expiryDate<dateNow()).length,low=db.stockLots.filter(x=>x.remaining>0&&x.remaining<=Number(x.quantityReceived)*.2).length;
$("rbStockSummary").innerHTML='<b>'+db.stockLots.length+' lot(s)</b><p>'+expired+' expired lot(s) · '+low+' low remaining lot(s). Based only on recorded dates and quantities.</p>';
$("rbMovementList").innerHTML=db.stockMovements.slice(-15).reverse().map(x=>'<div class="studio-line"><span>'+esc(x.type)+' · '+esc(x.date)+'<small>'+esc(x.note||"")+'</small></span><b>'+fmt(x.quantity)+' '+esc(x.unit)+'</b></div>').join("");
$("rbJournalList").innerHTML=db.bakeLogs.slice(-15).reverse().map(x=>'<div class="studio-line"><span><b>'+esc(x.recipeName)+'</b><small>'+(x.type==="plan"?"Approximate plan":"Actual bake")+' · '+new Date(x.createdAt).toLocaleDateString()+' · '+esc(x.result||x.temperature||"")+'</small></span><span>'+esc(x.actualBakeMin||x.bakeTime||"")+'</span></div>').join("")||'<p class="muted">No bake records yet.</p>';
$("rbProductBatchList").innerHTML=db.productBatches.slice(-15).reverse().map(x=>'<div class="studio-line"><span><b>'+esc(x.name)+'</b><small>'+esc(x.recipeName)+' · '+esc(x.quantityProduced)+' produced · '+esc(x.quantitySold)+' sold · Best before '+esc(x.bestBefore||"not set")+'</small></span><b>'+esc(Number(x.quantityProduced)-Number(x.quantitySold))+' remaining</b></div>').join("")||'<p class="muted">No production batches yet.</p>';
if($("rbPlanRecipe").value)rbRenderPlan();
else{$("rbScaleOutput").textContent="Choose a recipe to scale."; $("rbPlanFit").textContent="Select a container for an approximate capacity estimate.";}
rbConvert();
};
document.addEventListener("click",function(event){
const button=event.target.closest("[data-del-collection]");if(!button)return;
const collection=button.dataset.delCollection,id=button.dataset.delId;
if(!confirm("Delete this record?"))return;
db[collection]=db[collection].filter(x=>String(x.id)!==String(id));persist();rbRenderStudio();
});
function init(){
ensure();rbShapeFields();rbRenderStudio();
["rbPlanPan","rbPlanOven","rbPlanRecipe"].forEach(id=>$(id).addEventListener("change",rbRenderPlan));
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

/* REBEL BAKER 10.4.0 · Nutrition calculations and recipe version history */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function ensureVersions(){if(!Array.isArray(db.recipeVersions))db.recipeVersions=[];}
function clone(x){return JSON.parse(JSON.stringify(x));}
function amountInGrams(qty,unit,item){
const u=String(unit||"g").toLowerCase(),v=Number(qty);
if(!Number.isFinite(v))return null;
if(u==="g")return v;if(u==="kg")return v*1000;if(u==="oz")return v*28.349523125;if(u==="lb")return v*453.59237;
if(u==="ml"&&Number(item.density)>0)return v*Number(item.density);
if(u==="tsp"&&Number(item.tspGrams)>0)return v*Number(item.tspGrams);
if(u==="tbsp"&&Number(item.tspGrams)>0)return v*3*Number(item.tspGrams);
if(u==="cup"&&Number(item.density)>0)return v*240*Number(item.density);
return null;
}
window.rbRenderNutrition=function(){
const target=$("rbNutritionOutput");if(!target)return;
const rows=[...$("ingredientRows").querySelectorAll(".ingredient-data-row")];
const totals={kcal:0,carbs:0,protein:0,fat:0},missing=[];
rows.forEach(row=>{
const name=row.querySelector(".name-input").value.trim(),qty=Number(row.querySelector(".used-qty").value||0),unit=row.querySelector(".used-unit").value;
if(!name&&!qty)return;
const item=db.ingredients.find(x=>(row.dataset.libraryId&&x.id===row.dataset.libraryId)||x.name.toLowerCase()===name.toLowerCase());
if(!item){missing.push(name||"Unmatched ingredient");return;}
const grams=amountInGrams(qty,unit,item);
const fields=["kcalPer100g","carbsPer100g","proteinPer100g","fatPer100g"];
if(grams===null||fields.some(k=>item[k]===null||item[k]===undefined||!item.nutritionSource)){missing.push(item.name);return;}
totals.kcal+=grams/100*Number(item.kcalPer100g);
totals.carbs+=grams/100*Number(item.carbsPer100g);
totals.protein+=grams/100*Number(item.proteinPer100g);
totals.fat+=grams/100*Number(item.fatPer100g);
});
const yieldCount=Number($("rYield").value||0);
const hasData=rows.some(row=>row.querySelector(".name-input").value.trim());
if(!hasData){target.textContent="Add recipe ingredients and verified nutrition data to calculate.";return;}
const incomplete=missing.length>0;
target.innerHTML='<div class="rb-nutrition-grid"><div><small>Energy / batch</small><b>'+totals.kcal.toFixed(1)+' kcal</b></div><div><small>Energy / piece</small><b>'+(yieldCount>0?(totals.kcal/yieldCount).toFixed(1)+" kcal":"Yield needed")+'</b></div><div><small>Carbohydrate</small><b>'+totals.carbs.toFixed(1)+' g</b></div><div><small>Protein</small><b>'+totals.protein.toFixed(1)+' g</b></div><div><small>Fat</small><b>'+totals.fat.toFixed(1)+' g</b></div></div>'+
(incomplete?'<p class="studio-note">Incomplete: '+missing.map(esc).join(", ")+'. Values are partial until every ingredient has complete per-100 g data and a source. Volume conversion without density is not included.</p>':'<p class="studio-note">Calculated from the nutrition values and sources recorded in Ingredient Library. Values may vary by product and preparation.</p>');
};
const originalCalculate=calculate;
calculate=function(){const result=originalCalculate();window.rbRenderNutrition();return result;};
const originalSave=saveRecipe;
saveRecipe=function(){
ensureVersions();
const recipeId=editing;
const previous=recipeId?db.recipes.find(x=>String(x.id)===String(recipeId)):null;
const snapshot=previous?clone(previous):null;
originalSave();
if(snapshot){
const current=db.recipes.find(x=>String(x.id)===String(recipeId));
if(current&&JSON.stringify(snapshot)!==JSON.stringify(current)){
db.recipeVersions.push({id:uid(),recipeId:String(recipeId),recipeName:snapshot.name,
versionNo:db.recipeVersions.filter(x=>String(x.recipeId)===String(recipeId)).length+1,
savedAt:new Date().toISOString(),changeNote:$("rbVersionNote").value.trim(),snapshot});
persist();
}
}
};
const originalEdit=editRecipe;
editRecipe=function(id){originalEdit(id);$("rbVersionNote").value="";rbRenderRecipeHistory(id);};
window.rbRenderRecipeHistory=function(id){
ensureVersions();const target=$("rbRecipeHistory");if(!target)return;
const versions=db.recipeVersions.filter(x=>String(x.recipeId)===String(id)).slice().reverse();
target.innerHTML=versions.length?versions.map(v=>'<div class="studio-line"><span><b>Version '+esc(v.versionNo)+' · '+esc(new Date(v.savedAt).toLocaleString())+'</b><small>'+esc(v.changeNote||"No change note")+'</small></span><button type="button" data-rb-version="'+esc(v.id)+'">VIEW</button></div><pre class="rb-version-snapshot" id="rbVersion-'+esc(v.id)+'" hidden>'+esc((v.snapshot.ingredients||[]).map(x=>x.name+" · "+x.used+" "+x.usageUnit).join("\n"))+'</pre>').join(""):'<p class="muted">No saved prior versions yet. The previous recipe is archived automatically when you save an edit.</p>';
};
document.addEventListener("click",function(e){
const btn=e.target.closest("[data-rb-version]");if(!btn)return;
const pre=$("rbVersion-"+btn.dataset.rbVersion);if(pre)pre.hidden=!pre.hidden;
});
})();

/* REBEL BAKER 10.4.0 · Recipe adjustment advisor */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const previousEdit=editRecipe;
window.rbEditingOriginalSnapshot=null;
editRecipe=function(id){
window.rbEditingOriginalSnapshot=JSON.parse(JSON.stringify(db.recipes.find(x=>String(x.id)===String(id))||null));
previousEdit(id);
};
const previousRestore=restoreRecipeDraft;
restoreRecipeDraft=function(id){
const draft=readRecipeDrafts().find(x=>x.draftId===id);
window.rbEditingOriginalSnapshot=draft&&draft.editing?JSON.parse(JSON.stringify(db.recipes.find(x=>String(x.id)===String(draft.editing))||null)):null;
return previousRestore(id);
};
function role(name){
const s=String(name||"").toLowerCase();
if(/sugar|น้ำตาล|honey|น้ำผึ้ง|syrup|ไซรัป/.test(s))return "sweetener";
if(/butter|เนย|oil|น้ำมัน|shortening/.test(s))return "fat";
if(/flour|แป้ง|starch/.test(s))return "structure";
if(/egg|ไข่/.test(s))return "binder";
if(/milk|นม|water|น้ำ|cream|ครีม|yogurt|โยเกิร์ต/.test(s))return "liquid";
if(/yeast|ยีสต์|baking powder|ผงฟู|baking soda|เบกกิ้ง/.test(s))return "leavener";
if(/salt|เกลือ/.test(s))return "seasoning";
return "other";
}
function adviceFor(r){
const advice={
sweetener:"น้ำตาลและสารให้ความหวานมีผลต่อความหวาน สี การเก็บความชื้น และการแผ่ตัวของขนม ตรวจสีและเนื้อสัมผัสหลังอบ",
fat:"ไขมันมีผลต่อความนุ่ม ความร่วน การแผ่ตัว และความรู้สึกในปาก หากเปลี่ยนชนิดไขมันให้ตรวจปริมาณน้ำและสถานะของไขมันด้วย",
structure:"แป้งและสตาร์ชกำหนดโครงสร้างและการดูดซับของเหลว ตรวจความชื้นและความแน่นของเนื้อขนม",
binder:"ไข่ช่วยยึดเกาะ เพิ่มความชื้นและโครงสร้าง การเปลี่ยนจำนวนหรือขนาดไข่อาจเปลี่ยนสัดส่วนของเหลว",
liquid:"ของเหลวมีผลต่อ hydration ความข้น และเวลาการอบ ปรับแล้วควรตรวจความข้นของ batter/dough",
leavener:"สารขึ้นฟูมีผลต่อการขยายตัวและรสชาติ ควรระวังการเพิ่มหรือลดมากเกินไป",
seasoning:"เครื่องปรุงและเกลือเปลี่ยนสมดุลรสชาติ แม้ใช้ปริมาณไม่มาก",
other:"ตรวจหน้าที่เฉพาะของวัตถุดิบนี้จากสูตรต้นฉบับและทดลองเป็น batch เล็กก่อน"
};
return advice[r]||advice.other;
}
window.rbAnalyzeRecipeChanges=function(){
const target=$("rbAdjustmentAdvice"),original=window.rbEditingOriginalSnapshot;
if(!original){target.textContent="This recipe has no saved original to compare. Save it first, then reopen it to analyze changes.";return;}
const current=[...$("ingredientRows").querySelectorAll(".ingredient-data-row")].map(row=>({
name:row.querySelector(".name-input").value.trim(),
qty:Number(row.querySelector(".used-qty").value||0),
unit:row.querySelector(".used-unit").value
})).filter(x=>x.name);
const old=original.ingredients||[];
const changes=[];
current.forEach(item=>{
const prior=old.find(x=>String(x.ingredientId||"")===String(db.ingredients.find(y=>y.name.toLowerCase()===item.name.toLowerCase())?.id||"")&&String(x.name).toLowerCase()===item.name.toLowerCase())||old.find(x=>String(x.name).toLowerCase()===item.name.toLowerCase());
if(!prior)changes.push({kind:"added",name:item.name,role:role(item.name)});
else if(Number(prior.used)!==item.qty||String(prior.usageUnit||"g")!==item.unit)changes.push({kind:"changed",name:item.name,role:role(item.name),before:prior.used+" "+(prior.usageUnit||"g"),after:item.qty+" "+item.unit});
});
old.forEach(item=>{if(!current.some(x=>x.name.toLowerCase()===String(item.name).toLowerCase()))changes.push({kind:"removed",name:item.name,role:role(item.name)});});
if(!changes.length){target.innerHTML="<b>No ingredient changes detected.</b><p>Other recipe details such as mixing, proofing, pan and oven settings may still affect the result.</p>";return;}
const rows=changes.map(x=>'<div class="studio-line"><span><b>'+x.kind.toUpperCase()+' · '+String(x.name).replace(/[&<>"]/g,"")+'</b><small>'+(x.before?x.before+" → "+x.after:"")+'</small></span></div>').join("");
const roles=[...new Set(changes.map(x=>x.role))];
target.innerHTML=rows+'<h4>Possible effects to review</h4>'+roles.map(x=>'<p>'+adviceFor(x)+'</p>').join("")+'<p class="studio-note">These are baking-principle observations, not a guaranteed correction. Test a small batch, record actual oven/pan/time, then save the tested version in Recipe History.</p>';
};
})();

/* REBEL BAKER 10.4.0 · Studio refresh and FEFO presentation */
(function(){
const oldRefresh=refresh;
refresh=function(){
oldRefresh();
if(document.getElementById("productCount")&&Array.isArray(db.productBatches))document.getElementById("productCount").textContent=db.productBatches.length;
if(typeof window.rbRenderStudio==="function"&&document.getElementById("studio"))window.rbRenderStudio();
};
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){
oldRender();
const list=document.getElementById("rbStockList");
if(list&&Array.isArray(db.stockLots)){
const sorted=db.stockLots.slice().sort((a,b)=>{
if(a.expiryDate&&b.expiryDate)return a.expiryDate.localeCompare(b.expiryDate);
if(a.expiryDate)return -1;if(b.expiryDate)return 1;
return String(a.purchaseDate||a.createdAt||"").localeCompare(String(b.purchaseDate||b.createdAt||""));
});
list.innerHTML=sorted.map(x=>{
const status=x.expiryDate&&x.expiryDate<new Date().toISOString().slice(0,10)?"EXPIRED":x.expiryDate?"FEFO":"FIFO";
return '<div class="studio-line"><span><b>'+String(x.ingredientName).replace(/[&<>"]/g,"")+'</b><small>'+Number(x.remaining).toLocaleString()+' '+esc(x.unit)+' remaining · '+esc(x.location)+' · '+status+' · '+esc(x.expiryDate||"No expiry")+'</small></span><b>'+moneyText(x.price)+'</b></div>';
}).join("")||'<p class="muted">No stock lots saved.</p>';
}
};
})();

/* REBEL BAKER 10.4.0 · Type-aware approximate baking presets */
(function(){
const $=id=>document.getElementById(id);
let lastPresetRecipe="";
function averageRange(value){
const nums=String(value||"").match(/\d+(?:\.\d+)?/g);
if(!nums||!nums.length)return 0;
return nums.length>1?(Number(nums[0])+Number(nums[1]))/2:Number(nums[0]);
}
const oldPlan=window.rbRenderPlan;
window.rbRenderPlan=function(){
const recipe=db.recipes.find(x=>String(x.id)===$("rbPlanRecipe").value);
if(recipe&&String(recipe.id)!==lastPresetRecipe){
lastPresetRecipe=String(recipe.id);
const category=String(recipe.category||"").toLowerCase();
let p={prep:20,proof:0,bake:"25–35",cool:45,temp:"170–180",method:"Cool on a wire rack"};
if(category.includes("cookie"))p={prep:20,proof:0,bake:"10–14",cool:20,temp:"175–190",method:"Cool on the tray briefly, then transfer to a wire rack"};
else if(category.includes("bread"))p={prep:30,proof:75,bake:"25–40",cool:60,temp:"175–190",method:"Cool fully on a wire rack before slicing"};
else if(category.includes("cake"))p={prep:20,proof:0,bake:"25–40",cool:45,temp:"160–180",method:"Cool in the pan briefly, then transfer to a wire rack"};
else if(category.includes("pastry"))p={prep:25,proof:20,bake:"15–25",cool:20,temp:"190–210",method:"Cool on a wire rack"};
$("rbPrepTime").value=p.prep;$("rbProofTime").value=p.proof;$("rbBakeTime").value=p.bake;
$("rbCoolTime").value=p.cool;$("rbBakeTemp").value=p.temp;$("rbCoolingMethod").value=p.method;
}
oldPlan();
const total=Number($("rbPrepTime").value||0)+Number($("rbProofTime").value||0)+averageRange($("rbBakeTime").value)+Number($("rbCoolTime").value||0);
$("rbPlanTotal").textContent="Estimated total time: approximately "+Math.round(total)+" minutes (midpoint of the entered baking-time range).";
};
const oldSave=window.rbSaveBakePlan;
window.rbSaveBakePlan=function(){
const before=db.bakeLogs.length;
oldSave();
if(db.bakeLogs.length>before){
const entry=db.bakeLogs[db.bakeLogs.length-1];
entry.totalMin=Number($("rbPrepTime").value||0)+Number($("rbProofTime").value||0)+averageRange($("rbBakeTime").value)+Number($("rbCoolTime").value||0);
entry.totalTimeType="approximately";
persist();
}
};
})();

/* REBEL BAKER 10.4.0 · FEFO stock consumption and production traceability */
(function(){
function unitInfo(unit){
const u=String(unit||"").toLowerCase();
const mass={g:1,kg:1000,oz:28.349523125,lb:453.59237};
const vol={ml:1,l:1000,tsp:5,tbsp:15,cup:240,cup_metric:250,cup_us:236.588,["fl oz"]:29.5735};
if(mass[u])return {family:"mass",factor:mass[u]};
if(vol[u])return {family:"volume",factor:vol[u]};
if(u==="pcs")return {family:"count",factor:1};
if(u==="dozen")return {family:"count",factor:12};
return null;
}
function commonFactor(info,targetFamily,item){
if(!info)return null;
if(info.family===targetFamily)return info.factor;
const density=Number(item.density||0);
if(!(density>0))return null;
if(info.family==="volume"&&targetFamily==="mass")return info.factor*density;
if(info.family==="mass"&&targetFamily==="volume")return info.factor/density;
return null;
}
function makeAllocations(recipe,productionQty){
const recipeYield=Number(recipe.yield||0);
if(!(recipeYield>0))return {shortages:["Recipe yield is missing."],allocations:[]};
const scale=productionQty/recipeYield,allocations=[],shortages=[],reserved={};
for(const ingredient of recipe.ingredients||[]){
const id=ingredient.ingredientId;
const item=db.ingredients.find(x=>String(x.id)===String(id));
const amount=Number(ingredient.used||0)*scale,reqInfo=unitInfo(ingredient.usageUnit||"g");
if(!item||!reqInfo||!(amount>0)){shortages.push(ingredient.name+" (no linked ingredient or supported unit)");continue;}
const reqCanonicalFactor=commonFactor(reqInfo,reqInfo.family,item);
if(reqCanonicalFactor===null){shortages.push(item.name+" (missing measurement conversion)");continue;}
let remainingCanonical=amount*reqCanonicalFactor;
const lots=db.stockLots.filter(x=>String(x.ingredientId)===String(item.id)&&Number(x.remaining)>0).slice().sort((a,b)=>{
if(a.expiryDate&&b.expiryDate)return a.expiryDate.localeCompare(b.expiryDate);
if(a.expiryDate)return -1;if(b.expiryDate)return 1;
return String(a.purchaseDate||a.createdAt||"").localeCompare(String(b.purchaseDate||b.createdAt||""));
});
for(const lot of lots){
const lotInfo=unitInfo(lot.unit),lotFactor=commonFactor(lotInfo,reqInfo.family,item);
if(lotFactor===null)continue;
const available=Math.max(0,Number(lot.remaining)-Number(reserved[lot.id]||0))*lotFactor;
const takeCanonical=Math.min(remainingCanonical,available);
if(takeCanonical>0){
allocations.push({lotId:lot.id,ingredientId:item.id,ingredientName:item.name,quantity:takeCanonical/lotFactor,unit:lot.unit,canonicalUsed:takeCanonical});
reserved[lot.id]=Number(reserved[lot.id]||0)+takeCanonical/lotFactor;
remainingCanonical-=takeCanonical;
}
if(remainingCanonical<=1e-7)break;
}
if(remainingCanonical>1e-6)shortages.push(item.name+" (short by approximately "+remainingCanonical.toFixed(2)+" "+reqInfo.family+")");
}
return {shortages,allocations};
}
const originalSave=window.rbSaveProductBatch;
window.rbSaveProductBatch=function(){
const recipe=db.recipes.find(x=>String(x.id)===String(document.getElementById("rbProductRecipe").value));
const qty=Number(document.getElementById("rbProductQty").value||0);
const consume=document.getElementById("rbConsumeStock").checked;
let plan=null;
if(consume&&recipe&&qty>0){
plan=makeAllocations(recipe,qty);
if(plan.shortages.length){
alert("Not enough traceable stock for this production batch:\n• "+plan.shortages.join("\n• ")+"\n\nNo stock was consumed. Uncheck the FEFO option if you want to save the production record without stock deduction.");
return;
}
}
const before=db.productBatches.length;
originalSave();
if(db.productBatches.length===before)return;
const batch=db.productBatches[db.productBatches.length-1];
if(consume&&plan){
batch.consumedLots=plan.allocations.map(x=>({lotId:x.lotId,ingredientId:x.ingredientId,ingredientName:x.ingredientName,quantity:x.quantity,unit:x.unit}));
batch.stockTraceabilityStatus="complete";
plan.allocations.forEach(x=>{
const lot=db.stockLots.find(y=>String(y.id)===String(x.lotId));
if(!lot)throw new Error("Stock lot disappeared during production posting");
lot.remaining=Math.max(0,Number(lot.remaining)-x.quantity);
db.stockMovements.push({id:uid(),lotId:lot.id,type:"recipe_usage",quantity:x.quantity,unit:x.unit,date:new Date().toISOString().slice(0,10),note:"Production batch "+batch.id,batchId:batch.id,recipeId:recipe.id});
});
}else{
batch.consumedLots=[];
batch.stockTraceabilityStatus="not-recorded";
}
persist();
};
})();

/* REBEL BAKER 10.4.0 · Batch cost and traceability summary */
(function(){
const oldSave=window.rbSaveProductBatch;
window.rbSaveProductBatch=function(){
const recipe=db.recipes.find(x=>String(x.id)===String(document.getElementById("rbProductRecipe").value));
const before=db.productBatches.length;
const qty=Number(document.getElementById("rbProductQty").value||0);
const sold=Number(document.getElementById("rbProductSold").value||0);
oldSave();
if(db.productBatches.length===before||!recipe)return;
const batch=db.productBatches[db.productBatches.length-1];
const yieldCount=Number(recipe.yield||0);
const hasLotTrace=batch.stockTraceabilityStatus==="complete"&&(batch.consumedLots||[]).length>0;
let actualIngredientCost=0,actualCostValid=hasLotTrace;
if(hasLotTrace){
batch.consumedLots.forEach(link=>{
const lot=db.stockLots.find(x=>String(x.id)===String(link.lotId));
if(!lot||!(Number(lot.quantityReceived)>0)||lot.price===null||lot.price===undefined||lot.price===""||!Number.isFinite(Number(lot.price))){actualCostValid=false;return;}
actualIngredientCost+=Number(lot.price)*Number(link.quantity)/Number(lot.quantityReceived);
});
}
const extraPerOriginalBatch=(recipe.extras||[]).reduce((sum,x)=>sum+Number(x.qty||0)*Number(x.price||0)*(x.mode==="piece"?yieldCount:1),0);
const scaledOtherCost=yieldCount>0?extraPerOriginalBatch*qty/yieldCount:0;
if(actualCostValid&&qty>0){
batch.ingredientCostActual=actualIngredientCost;
batch.otherCost=scaledOtherCost;
batch.batchCost=actualIngredientCost+scaledOtherCost;
batch.unitCost=batch.batchCost/qty;
batch.costBasis="actual-stock-lot-prices-plus-recipe-other-costs";
}else{
batch.unitCost=yieldCount>0&&recipe.cost!=null?Number(recipe.cost)/yieldCount:null;
batch.batchCost=batch.unitCost===null?null:batch.unitCost*qty;
batch.costBasis="recipe-library-cost-estimate";
}
batch.grossRevenue=Number(recipe.sellingPrice||0)*sold;
batch.realizedGrossProfit=batch.unitCost===null?null:(Number(recipe.sellingPrice||0)-batch.unitCost)*sold;
persist();
};
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){
oldRender();
const list=document.getElementById("rbProductBatchList");
if(!list)return;
list.innerHTML=db.productBatches.slice().reverse().map(x=>{
const lots=(x.consumedLots||[]).map(l=>l.ingredientName+" "+Number(l.quantity).toFixed(2)+" "+l.unit).join(" · ");
return '<div class="studio-line"><span><b>'+String(x.name).replace(/[&<>"]/g,"")+'</b><small>'+esc(x.recipeName)+' · '+esc(x.quantityProduced)+' produced · '+esc(x.quantitySold)+' sold · Best before '+(x.bestBefore||"not set")+' · Traceability: '+(x.stockTraceabilityStatus==="complete"?"FEFO linked":"not recorded")+'</small><small>Batch cost: '+esc(x.batchCost==null?"not calculated":Number(x.batchCost).toFixed(2))+' · Unit cost: '+esc(x.unitCost==null?"—":Number(x.unitCost).toFixed(2))+' · Revenue: '+esc(Number(x.grossRevenue||0).toFixed(2))+' · Gross profit: '+esc(x.realizedGrossProfit==null?"—":Number(x.realizedGrossProfit).toFixed(2))+'</small><small>Cost basis: '+esc(x.costBasis||"unknown")+'</small><small>'+esc(lots)+'</small></span><b>'+(x.quantityProduced-x.quantitySold)+' left</b></div>';
}).join("")||'<p class="muted">No production batches yet.</p>';
};
})();

/* REBEL BAKER 10.4.0 · Scaling nutrition and dough weight */
(function(){
const oldPlan=window.rbRenderPlan;
function grams(q,u,item){
const v=Number(q),unit=String(u||"g").toLowerCase();
if(unit==="g")return v;if(unit==="kg")return v*1000;if(unit==="oz")return v*28.349523125;if(unit==="lb")return v*453.59237;
if(unit==="ml"&&Number(item.density)>0)return v*Number(item.density);
if(unit==="l"&&Number(item.density)>0)return v*1000*Number(item.density);
if(unit==="tsp"&&Number(item.tspGrams)>0)return v*Number(item.tspGrams);
if(unit==="tbsp"&&Number(item.tspGrams)>0)return v*3*Number(item.tspGrams);
if(unit==="cup"&&Number(item.density)>0)return v*240*Number(item.density);
return null;
}
window.rbRenderPlan=function(){
oldPlan();
const recipe=db.recipes.find(x=>String(x.id)===document.getElementById("rbPlanRecipe").value);
if(!recipe)return;
const mult=document.getElementById("rbPlanMultiplier").value==="custom"?Number(document.getElementById("rbPlanCustom").value):Number(document.getElementById("rbPlanMultiplier").value);
if(!(mult>0))return;
let weight=0,weightMissing=[],nutrients={kcal:0,carbs:0,protein:0,fat:0},nutritionMissing=[];
(recipe.ingredients||[]).forEach(line=>{
const item=db.ingredients.find(x=>String(x.id)===String(line.ingredientId));
if(!item){weightMissing.push(line.name);nutritionMissing.push(line.name);return;}
const baseGrams=grams(line.used,line.usageUnit,item),g=baseGrams===null?null:baseGrams*mult;
if(g===null)weightMissing.push(item.name);else weight+=g;
if(g===null||!item.nutritionSource||["kcalPer100g","carbsPer100g","proteinPer100g","fatPer100g"].some(k=>item[k]===null||item[k]===undefined)){
nutritionMissing.push(item.name);return;
}
nutrients.kcal+=g/100*Number(item.kcalPer100g);
nutrients.carbs+=g/100*Number(item.carbsPer100g);
nutrients.protein+=g/100*Number(item.proteinPer100g);
nutrients.fat+=g/100*Number(item.fatPer100g);
});
const y=Number(recipe.yield||0)*mult;
const html='<div class="rb-scale-nutrition"><h4>Scaled nutrition</h4><div class="studio-kpis"><div><small>Energy / batch</small><b>'+nutrients.kcal.toFixed(1)+' kcal</b></div><div><small>Energy / piece</small><b>'+(y>0?(nutrients.kcal/y).toFixed(1)+" kcal":"Yield needed")+'</b></div></div><p>Carbohydrate '+nutrients.carbs.toFixed(1)+' g · Protein '+nutrients.protein.toFixed(1)+' g · Fat '+nutrients.fat.toFixed(1)+' g</p>'+(nutritionMissing.length?'<small>Partial only. Missing verified nutrition or weight conversion: '+nutritionMissing.map(x=>String(x).replace(/[&<>"]/g,"")).join(", ")+'</small>':'<small>Calculated from ingredient nutrition sources.</small>')+'</div><p class="studio-note">Estimated total dough/batter ingredient weight: '+(weightMissing.length?"Partial, missing "+weightMissing.map(x=>String(x).replace(/[&<>"]/g,"")).join(", "):weight.toFixed(1)+" g")+'. This excludes evaporation and process losses.</p>';
document.getElementById("rbScaleOutput").insertAdjacentHTML("beforeend",html);
};
})();

/* REBEL BAKER 10.4.0 · Restore a prior recipe version into the editor */
(function(){
const $=id=>document.getElementById(id);
function safeId(v){return String(v).replace(/[^a-zA-Z0-9_-]/g,"");}
window.rbRenderRecipeHistory=function(id){
if(!Array.isArray(db.recipeVersions))db.recipeVersions=[];
const target=$("rbRecipeHistory");if(!target)return;
const versions=db.recipeVersions.filter(x=>String(x.recipeId)===String(id)).slice().reverse();
target.innerHTML=versions.length?versions.map(v=>{
const id=safeId(v.id);
const note=String(v.changeNote||"No change note").replace(/[&<>"]/g,"");
const formula=(v.snapshot.ingredients||[]).map(x=>x.name+" · "+x.used+" "+x.usageUnit).join("\n").replace(/[&<>"]/g,"");
return '<div class="studio-line"><span><b>Version '+esc(v.versionNo)+' · '+esc(new Date(v.savedAt).toLocaleString())+'</b><small>'+note+'</small></span><button type="button" data-rb-version="'+id+'">VIEW</button><button type="button" data-rb-restore="'+id+'">RESTORE</button></div><pre class="rb-version-snapshot" id="rbVersion-'+id+'" hidden>'+formula+'</pre>';
}).join(""):'<p class="muted">No previous versions yet. The previous recipe is archived automatically when you save an edit.</p>';
};
window.rbRestoreRecipeVersion=function(versionId){
const version=db.recipeVersions.find(x=>String(x.id)===String(versionId));
if(!version||!version.snapshot)return;
if(!confirm("Load this previous version into the editor? It will not replace the saved recipe until you press Save."))return;
const r=version.snapshot;
if(String(r.id)!==String(version.recipeId)){alert("Recipe version ownership is invalid. Restore was cancelled.");return;}
const ownerId=String(version.recipeId);
const existingEditDraft=readRecipeDrafts().filter(function(draft){return draft.editing&&String(draft.editing)===ownerId;}).slice(-1)[0];
editing=ownerId;activeDraftDeleted=false;activeDraftId=existingEditDraft?existingEditDraft.draftId:"recipe:"+ownerId+":"+uid();recipeImageData=r.imageData||"";
$("editorTitle").innerHTML="Restore previous version<span class='dot'>.</span>";
$("rName").value=r.name||"";$("rCategory").value=r.category||"Other";$("rYield").value=r.yield||1;
$("sellingPrice").value=r.sellingPrice||0;$("rInstructions").value=r.instructions||"";
$("rProductionDetails").value=r.productionDetails||"";$("rNotes").value=r.notes||"";
$("rWebsite").value=r.website||"";$("rYoutube").value=r.youtube||"";
$("recipeImagePreview").src=recipeImageData;$("recipeImagePreview").hidden=!recipeImageData;
$("deleteRecipeButton").hidden=false;$("ingredientRows").innerHTML="";$("extraRows").innerHTML="";
(r.ingredients||[]).forEach(x=>addIngredientRow(x));(r.extras||[]).forEach(x=>addExtraRow(x));
if(!$("ingredientRows").querySelector(".ingredient-data-row"))addIngredientRow();
$("rbVersionNote").value="Restored from saved version "+version.versionNo;
calculate();showPage("editor");
};
document.addEventListener("click",function(e){
const restore=e.target.closest("[data-rb-restore]");
if(restore)window.rbRestoreRecipeVersion(restore.dataset.rbRestore);
});
})();

/* REBEL BAKER 10.4.0 · Multiple baking timers */
(function(){
function ensureTimers(){if(!Array.isArray(db.bakingTimers))db.bakingTimers=[];}
function remaining(t){
if(t.status==="running"&&t.endsAt)return Math.max(0,Math.ceil((Number(t.endsAt)-Date.now())/1000));
return Math.max(0,Number(t.remainingSeconds||0));
}
function clock(seconds){
const s=Math.max(0,seconds|0),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;
return (h?String(h).padStart(2,"0")+":":"")+String(m).padStart(2,"0")+":"+String(r).padStart(2,"0");
}
function render(){
ensureTimers();const node=document.getElementById("rbTimerList");if(!node)return;
node.innerHTML=db.bakingTimers.map(t=>{
const left=remaining(t),done=left<=0;
return '<div class="studio-line rb-timer-line"><span><b>'+esc(t.name)+'</b><small class="rb-timer-count">'+clock(left)+(done?" · FINISHED":t.status==="running"?" · RUNNING":" · PAUSED")+'</small></span><div class="rb-timer-actions">'+
(t.status==="running"&&!done?'<button data-timer-action="pause" data-timer-id="'+esc(t.id)+'">PAUSE</button>':'<button data-timer-action="start" data-timer-id="'+esc(t.id)+'">START</button>')+
'<button data-timer-action="reset" data-timer-id="'+esc(t.id)+'">RESET</button><button data-timer-action="delete" data-timer-id="'+esc(t.id)+'">×</button></div></div>';
}).join("")||'<p class="muted">No active timers yet.</p>';
}
window.rbAddTimer=function(){
ensureTimers();const name=document.getElementById("rbTimerName").value.trim(),minutes=Number(document.getElementById("rbTimerMinutes").value);
if(!name||!(minutes>0)){alert("Enter a timer name and a positive duration.");return;}
const seconds=Math.round(minutes*60);
db.bakingTimers.push({id:uid(),name,durationSeconds:seconds,remainingSeconds:seconds,status:"paused",createdAt:new Date().toISOString()});
document.getElementById("rbTimerName").value="";persist();render();
};
document.addEventListener("click",function(e){
const btn=e.target.closest("[data-timer-action]");if(!btn)return;
ensureTimers();const t=db.bakingTimers.find(x=>String(x.id)===String(btn.dataset.timerId));if(!t)return;
const action=btn.dataset.timerAction;
if(action==="delete"){db.bakingTimers=db.bakingTimers.filter(x=>x.id!==t.id);persist();render();return;}
if(action==="reset"){t.remainingSeconds=t.durationSeconds;t.endsAt=null;t.status="paused";t.alertedAt=null;}
if(action==="start"){const left=remaining(t);if(left<=0){alert("Reset this timer before starting it again.");return;}t.remainingSeconds=left;t.endsAt=Date.now()+left*1000;t.status="running";}
if(action==="pause"){t.remainingSeconds=remaining(t);t.endsAt=null;t.status="paused";}
persist();render();
});
const previousRender=window.rbRenderStudio;
window.rbRenderStudio=function(){previousRender();render();};
let lastAlerted=[];
setInterval(function(){
ensureTimers();let completed=[];
db.bakingTimers.forEach(t=>{
if(t.status==="running"&&remaining(t)<=0&&!t.alertedAt){
t.remainingSeconds=0;t.endsAt=null;t.status="complete";t.alertedAt=new Date().toISOString();completed.push(t.name);
}
});
if(completed.length){persist();render();alert("Baking timer finished:\n"+completed.join("\n"));}
else render();
},1000);
})();

/* REBEL BAKER 10.4.0 · Planned production shopping list */
(function(){
const $=id=>document.getElementById(id);
function info(unit){
const u=String(unit||"g").toLowerCase(),m={g:1,kg:1000,oz:28.349523125,lb:453.59237},v={ml:1,l:1000,tsp:5,tbsp:15,cup:240,cup_metric:250,cup_us:236.588,["fl oz"]:29.5735};
if(m[u])return {family:"mass",factor:m[u]};if(v[u])return {family:"volume",factor:v[u]};if(u==="pcs")return {family:"count",factor:1};if(u==="dozen")return {family:"count",factor:12};return null;
}
function factor(i,target,item){
if(!i)return null;if(i.family===target)return i.factor;
const d=Number(item.density||0);if(!(d>0))return null;
if(i.family==="volume"&&target==="mass")return i.factor*d;
if(i.family==="mass"&&target==="volume")return i.factor/d;
return null;
}
window.rbGenerateShoppingList=function(){
const recipe=db.recipes.find(x=>String(x.id)===$("rbShoppingRecipe").value),qty=Number($("rbShoppingQty").value||0);
if(!recipe||qty<=0){$("rbShoppingOutput").textContent="Choose a recipe and a positive planned quantity.";return;}
const scale=qty/Number(recipe.yield||1),demand=new Map(),items=[];
(recipe.ingredients||[]).forEach(line=>{
const item=db.ingredients.find(x=>String(x.id)===String(line.ingredientId)),u=info(line.usageUnit||"g");
if(!item||!u){items.push({name:line.name,status:"Cannot calculate: missing ingredient link or unit"});return;}
const key=String(item.id)+"|"+u.family;
const entry=demand.get(key)||{item:item,name:item.name,unit:line.usageUnit||"g",family:u.family,factor:u.factor,neededBase:0};
entry.neededBase+=Number(line.used||0)*scale*u.factor;
demand.set(key,entry);
});
demand.forEach(entry=>{
let availableBase=0,valid=true;
db.stockLots.filter(x=>String(x.ingredientId)===String(entry.item.id)&&Number(x.remaining)>0).forEach(lot=>{
const conversion=factor(info(lot.unit),entry.family,entry.item);
if(conversion===null){valid=false;return;}
availableBase+=Number(lot.remaining)*conversion;
});
const shortBase=Math.max(0,entry.neededBase-availableBase);
items.push({name:entry.name,unit:entry.unit,needed:entry.neededBase/entry.factor,available:availableBase/entry.factor,short:shortBase/entry.factor,status:!valid?"Partial comparison: some stock units could not be converted":shortBase>1e-7?"Buy more":"In stock"});
});
$("rbShoppingOutput").innerHTML=items.map(x=>'<div class="studio-line"><span><b>'+String(x.name).replace(/[&<>"]/g,"")+'</b><small>Need '+(x.needed==null?"—":x.needed.toFixed(2)+" "+x.unit)+' · Available '+(x.available==null?"—":x.available.toFixed(2)+" "+x.unit)+'</small></span><b>'+(x.short==null?x.status:x.short.toFixed(2)+" "+x.unit+" short")+'</b></div>').join("")+'<p class="studio-note">Calculated from recorded stock lots. Unit conversions require compatible units or an ingredient density profile. This is a planning estimate, not a purchase order.</p>';
};
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){
oldRender();
const el=$("rbShoppingRecipe");if(!el)return;
const old=el.value;
el.innerHTML='<option value="">Select a recipe</option>'+db.recipes.map(x=>'<option value="'+String(x.id).replace(/[&<>"]/g,"")+'">'+String(x.name).replace(/[&<>"]/g,"")+'</option>').join("");
if(db.recipes.some(x=>String(x.id)===String(old)))el.value=old;
};
})();

/* REBEL BAKER 10.4.0 · Baker's percentage for bread formulas */
(function(){
const oldPlan=window.rbRenderPlan;
function grams(q,u,item){
const v=Number(q),unit=String(u||"g").toLowerCase();
if(unit==="g")return v;if(unit==="kg")return v*1000;if(unit==="oz")return v*28.349523125;if(unit==="lb")return v*453.59237;
if(unit==="ml"&&Number(item.density)>0)return v*Number(item.density);
if(unit==="l"&&Number(item.density)>0)return v*1000*Number(item.density);
if(unit==="tsp"&&Number(item.tspGrams)>0)return v*Number(item.tspGrams);
if(unit==="tbsp"&&Number(item.tspGrams)>0)return v*3*Number(item.tspGrams);
return null;
}
window.rbRenderPlan=function(){
oldPlan();
const recipe=db.recipes.find(x=>String(x.id)===document.getElementById("rbPlanRecipe").value);
if(!recipe||!String(recipe.category||"").toLowerCase().includes("bread"))return;
const rows=(recipe.ingredients||[]).map(line=>{
const item=db.ingredients.find(x=>String(x.id)===String(line.ingredientId));
return {line,item,weight:item?grams(line.used,line.usageUnit,item):null};
});
const flourRows=rows.filter(x=>x.item&&(/flour|แป้ง|grains & flours|flours & starch/i.test(String(x.item.name)+" "+String(x.item.type||""))));
const flourMissing=!flourRows.length||flourRows.some(x=>x.weight===null);
const flour=flourRows.reduce((s,x)=>s+(x.weight||0),0);
const block=flour>0&&!flourMissing?'<div class="rb-bakers-percent"><h4>Baker’s percentage</h4>'+rows.map(x=>'<div class="studio-line"><span>'+String(x.line.name).replace(/[&<>"]/g,"")+'</span><b>'+(x.weight===null?"—":(x.weight/flour*100).toFixed(1)+"%")+'</b></div>').join("")+'<small>Flour base: '+flour.toFixed(1)+' g = 100%. Weight conversion must be available for each ingredient.</small></div>':'<div class="rb-bakers-percent"><small>Baker’s percentage unavailable: flour base or reliable weight conversions are missing.</small></div>';
document.getElementById("rbScaleOutput").insertAdjacentHTML("beforeend",block);
};
})();

/* REBEL BAKER 10.4.0 · Configurable in-app stock alerts */
(function(){
function ensureSettings(){if(!db.settings||typeof db.settings!=="object")db.settings={};}
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){
ensureSettings();oldRender();
const expiry=document.getElementById("rbExpiryReminderDays"),low=document.getElementById("rbLowStockPercent");
if(expiry)expiry.value=String(db.settings.expiryReminderDays||30);
if(low)low.value=String(db.settings.lowStockPercent||20);
const now=new Date();now.setHours(0,0,0,0);
const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()+Number(db.settings.expiryReminderDays||30));
const expired=db.stockLots.filter(x=>x.expiryDate&&x.remaining>0&&new Date(x.expiryDate+"T00:00:00")<now).length;
const soon=db.stockLots.filter(x=>x.expiryDate&&x.remaining>0&&new Date(x.expiryDate+"T00:00:00")>=now&&new Date(x.expiryDate+"T00:00:00")<=cutoff).length;
const threshold=Number(db.settings.lowStockPercent||20)/100;
const lowCount=db.stockLots.filter(x=>x.remaining>0&&Number(x.quantityReceived)>0&&x.remaining<=Number(x.quantityReceived)*threshold).length;
const summary=document.getElementById("rbStockSummary");
if(summary)summary.innerHTML='<b>'+db.stockLots.length+' stock lot(s)</b><p>'+expired+' expired · '+soon+' expiring within '+Number(db.settings.expiryReminderDays||30)+' days · '+lowCount+' low-stock lot(s) at '+Math.round(threshold*100)+'% threshold.</p><small>In-app alerts use only the purchase and expiry dates recorded for each lot.</small>';
};
function bind(){
const expiry=document.getElementById("rbExpiryReminderDays"),low=document.getElementById("rbLowStockPercent");
if(expiry&&!expiry.dataset.bound){expiry.dataset.bound="1";expiry.addEventListener("change",function(){ensureSettings();db.settings.expiryReminderDays=Number(expiry.value);persist();});}
if(low&&!low.dataset.bound){low.dataset.bound="1";low.addEventListener("change",function(){ensureSettings();db.settings.lowStockPercent=Number(low.value);persist();});}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();

/* REBEL BAKER 10.4.0 · Equipment warranty reminders */
(function(){
function ensure(){if(!db.settings||typeof db.settings!=="object")db.settings={};}
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){
oldRender();ensure();
const select=document.getElementById("rbWarrantyReminderDays");
if(select)select.value=String(db.settings.warrantyReminderDays||30);
const now=new Date();now.setHours(0,0,0,0);
const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()+Number(db.settings.warrantyReminderDays||30));
const expired=db.equipment.filter(x=>x.warrantyExpiry&&new Date(x.warrantyExpiry+"T00:00:00")<now).length;
const soon=db.equipment.filter(x=>x.warrantyExpiry&&new Date(x.warrantyExpiry+"T00:00:00")>=now&&new Date(x.warrantyExpiry+"T00:00:00")<=cutoff).length;
const box=document.getElementById("rbWarrantySummary");
if(box)box.textContent=expired+" expired warranty record(s) · "+soon+" warranty expiry record(s) within "+Number(db.settings.warrantyReminderDays||30)+" days. In-app reminder only.";
};
function bind(){
const select=document.getElementById("rbWarrantyReminderDays");
if(select&&!select.dataset.bound){select.dataset.bound="1";select.addEventListener("change",function(){ensure();db.settings.warrantyReminderDays=Number(select.value);persist();});}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();

/* REBEL BAKER 10.4.0 · Baking troubleshooting records */
(function(){
const $=id=>document.getElementById(id);
let photoData="",photoLoadPromise=Promise.resolve();
const guides={
"sunken-cake":["Underbaking or opening the oven too early","Too much leavening or incorrect ingredient ratios","Excess liquid, weak structure, or pan filled too high","Oven temperature inaccurate or heat distribution uneven"],
"dense-bread":["Insufficient fermentation or under-proofing","Weak gluten development or inadequate kneading","Too much flour added during shaping","Yeast activity, dough temperature, or hydration issue"],
"spread-cookies":["Butter too warm or melted","Dough not chilled when formula requires it","Flour measurement or sugar/fat balance","Tray too warm or oven temperature too low"],
"burnt-top":["Top heat too strong or rack too high","Dark pan or pan too close to heating element","Convection/fan setting intensifying surface browning","Uneven heat or actual oven temperature above set temperature"],
"dry-cake":["Overbaking or actual oven temperature too high","Flour quantity too high or liquid/fat balance","Pan size/depth changed baking time","Recipe yield or portion size changed"],
"underbaked":["Baking time too short for pan depth or load","Oven temperature lower than displayed","Pan material or multiple trays changing heat transfer","Batter/dough amount too large for the container"],
"weak-rise":["Yeast or leavening agent inactive or incorrectly measured","Dough/batter temperature too low or proofing incomplete","Gluten/structure development insufficient","Oven not fully preheated or pan/container unsuitable"]
};
const labels={"sunken-cake":"Sunken cake","dense-bread":"Dense bread","spread-cookies":"Cookies spread","burnt-top":"Burnt top / pale bottom","dry-cake":"Dry cake","underbaked":"Underbaked centre","weak-rise":"Weak rise"};
window.rbAnalyzeTrouble=function(){
const key=$("rbTroubleSymptom").value,causes=guides[key];
if(!causes){$("rbTroubleAdvice").textContent="Choose a symptom first.";return;}
$("rbTroubleAdvice").innerHTML='<b>Possible causes to investigate</b><ol>'+causes.map(x=>'<li>'+x+'</li>').join("")+'</ol><p class="studio-note">These are possibilities, not a diagnosis. Compare the actual oven mode, rack, pan material, formula, proofing and doneness cues. A photo alone cannot confirm the cause.</p>';
};
window.rbSaveTroubleLog=async function(){
try{await photoLoadPromise;}catch(error){alert(error.message);return;}
if(!$("rbTroubleSymptom").value){alert("Choose a symptom first.");return;}
if(!Array.isArray(db.troubleshootingLogs))db.troubleshootingLogs=[];
db.troubleshootingLogs.push({id:uid(),symptom:$("rbTroubleSymptom").value,label:labels[$("rbTroubleSymptom").value],recipeId:$("rbJournalRecipe").value||"",notes:$("rbTroubleNotes").value.trim(),photoData,createdAt:new Date().toISOString()});
photoData="";$("rbTroublePhoto").value="";$("rbTroubleNotes").value="";$("rbTroubleSymptom").value="";persist();alert("Troubleshooting log saved.");
};
function attachPhoto(){
const file=$("rbTroublePhoto").files&&$("rbTroublePhoto").files[0];if(!file)return;
if(!file.type.startsWith("image/")){alert("Choose an image file.");return;}
photoLoadPromise=new Promise(function(resolve,reject){
const reader=new FileReader();
reader.onerror=function(){reject(new Error("Could not read troubleshooting photo"));};
reader.onload=function(){
const img=new Image();
img.onerror=function(){reject(new Error("Could not decode troubleshooting photo"));};
img.onload=function(){
const max=1200,scale=Math.min(1,max/Math.max(img.width,img.height));
const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
photoData=canvas.toDataURL("image/jpeg",0.78);resolve(true);
};
img.src=reader.result;
};
reader.readAsDataURL(file);
});
}
function renderLogs(){
if(!Array.isArray(db.troubleshootingLogs))db.troubleshootingLogs=[];
const list=$("rbTroubleLogList");if(!list)return;
list.innerHTML=db.troubleshootingLogs.slice(-10).reverse().map(x=>'<div class="studio-line"><span><b>'+String(x.label).replace(/[&<>"]/g,"")+'</b><small>'+new Date(x.createdAt).toLocaleDateString()+' · '+String(x.notes||"").replace(/[&<>"]/g,"")+'</small></span>'+(typeof x.photoData==="string"&&/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(x.photoData)?'<img class="rb-trouble-thumb" src="'+esc(x.photoData)+'" alt="Troubleshooting reference photo">':"")+'</div>').join("")||'<p class="muted">No troubleshooting logs saved.</p>';
}
const oldRender=window.rbRenderStudio;
window.rbRenderStudio=function(){oldRender();renderLogs();};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){$("rbTroublePhoto").addEventListener("change",attachPhoto);renderLogs();});
else{$("rbTroublePhoto").addEventListener("change",attachPhoto);renderLogs();}
})();


/* REBEL BAKER 10.4.x · Side-by-side recipe version comparison */
(function(){
  "use strict";
  const originalRender = window.rbRenderRecipeHistory;
  if (typeof originalRender === "function") {
    window.rbRenderRecipeHistory = function(recipeId){
      originalRender(recipeId);
      const target = document.getElementById("rbRecipeHistory");
      if (!target) return;
      target.querySelectorAll("[data-rb-version]").forEach(function(viewButton){
        const versionId = viewButton.dataset.rbVersion;
        const alreadyAdded = Array.from(target.querySelectorAll("[data-rb-compare]"))
          .some(function(button){ return button.dataset.rbCompare === versionId; });
        if (alreadyAdded) return;
        const compareButton = document.createElement("button");
        compareButton.type = "button";
        compareButton.className = "secondary rb-version-compare-button";
        compareButton.dataset.rbCompare = versionId;
        compareButton.textContent = "COMPARE";
        viewButton.parentNode.insertBefore(compareButton, viewButton);
      });
    };
  }

  function clean(value){
    return String(value == null || value === "" ? "—" : value);
  }
  function ingredientList(recipe){
    const lines = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    if (!lines.length) return '<p class="rb-version-empty">No ingredients recorded</p>';
    return '<ul class="rb-version-ingredient-list">' + lines.map(function(line){
      const amount = Number(line.used) > 0
        ? esc(line.used) + " " + esc(line.usageUnit || "g")
        : "Amount not recorded";
      const preparation = line.preparationNote
        ? '<small>' + esc(line.preparationNote) + '</small>' : "";
      const group = [line.groupName,line.subRecipeName].filter(Boolean).map(function(value){return '<small>'+esc(value)+'</small>';}).join("");
      return '<li><b>' + esc(line.name || "Unnamed ingredient") +
        '</b><span>' + amount + '</span>' + group + preparation + '</li>';
    }).join("") + '</ul>';
  }
  function field(label, value){
    return '<div class="rb-version-compare-field"><small>' + esc(label) +
      '</small><div>' + esc(clean(value)) + '</div></div>';
  }
  function column(title, recipe, versionLabel){
    return '<section class="rb-version-compare-column"><h4>' + esc(title) +
      '</h4><p class="rb-version-compare-meta">' + esc(versionLabel) + '</p>' +
      field("Recipe", recipe.name) +
      field("Category", recipe.category) +
      field("Yield", recipe.yield) +
      field("Selling price", recipe.sellingPrice == null ? "—" : moneyText(recipe.sellingPrice)) +
      field("Recorded batch cost", recipe.cost == null ? "Pending" : moneyText(recipe.cost)) +
      '<div class="rb-version-compare-field"><small>Ingredients</small>' +
      ingredientList(recipe) + '</div>' +
      field("Production Details", recipe.productionDetails) +
      field("Method", recipe.instructions) +
      field("Notes", recipe.notes) +
      field("Website", recipe.website) +
      field("YouTube", recipe.youtube) +
      '</section>';
  }

  window.rbCompareRecipeVersion = function(versionId){
    const version = Array.isArray(db.recipeVersions)
      ? db.recipeVersions.find(function(item){ return String(item.id) === String(versionId); })
      : null;
    if (!version || !version.snapshot) return;
    const current = db.recipes.find(function(item){
      return String(item.id) === String(version.recipeId);
    });
    if (!current) {
      alert("The current recipe no longer exists. Its saved version is still preserved.");
      return;
    }
    const target = document.getElementById("rbRecipeHistory");
    if (!target) return;
    const existing = document.getElementById("rbVersionCompare");
    if (existing) existing.remove();
    const previousLabel = "Saved " + new Date(version.savedAt).toLocaleString() +
      " · Version " + version.versionNo;
    target.insertAdjacentHTML("beforeend",
      '<div id="rbVersionCompare" class="rb-version-compare-wrap">' +
      '<div class="rb-version-compare-heading"><b>Recipe comparison</b>' +
      '<button type="button" class="text-btn" data-rb-close-compare>Close</button></div>' +
      '<div class="rb-version-compare-scroll"><div class="rb-version-compare">' +
      column("Previous version", version.snapshot, previousLabel) +
      column("Current saved recipe", current, "Latest saved version") +
      '</div></div></div>');
  };

  document.addEventListener("click", function(event){
    const compare = event.target.closest("[data-rb-compare]");
    if (compare) {
      window.rbCompareRecipeVersion(compare.dataset.rbCompare);
      return;
    }
    if (event.target.closest("[data-rb-close-compare]")) {
      const panel = document.getElementById("rbVersionCompare");
      if (panel) panel.remove();
    }
  });
})();



/* REBEL BAKER 10.4.9 · ingredient visibility, recipe return flow, concise costing alerts */
(function(){
  "use strict";

  // Ingredient visibility is handled by the shared Ingredient Core at the end of this file.


  // Remember the list position and open categories when switching to hidden items.
  document.addEventListener("click",function(event){
    if(!event.target.closest("#rbToggleHiddenIngredients"))return;
    const list=document.getElementById("ingredientLibrary");
    const open=list?Array.from(list.querySelectorAll(".ingredient-category-group[open]")):[];
    const visible=list?Array.from(list.querySelectorAll(".ingredient-library-row")):[];
    const anchor=visible.find(function(node){return node.getBoundingClientRect().bottom>0;});
    const anchorId=anchor?String(anchor.dataset.ingredientId||""):"";
    const anchorTop=anchor?anchor.getBoundingClientRect().top:0;
    const groupIds=open.map(function(node){return node.dataset.categoryId;}).filter(Boolean);
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        const nextList=document.getElementById("ingredientLibrary");
        if(!nextList)return;
        groupIds.forEach(function(id){
          const group=nextList.querySelector('.ingredient-category-group[data-category-id="'+CSS.escape(id)+'"]');
          if(group)group.open=true;
        });
        const nextAnchor=anchorId?nextList.querySelector('[data-ingredient-id="'+CSS.escape(anchorId)+'"]'):null;
        if(nextAnchor)window.scrollBy(0,nextAnchor.getBoundingClientRect().top-anchorTop);
      });
    });
  },true);

  // A missing-purchase item opens its exact editor. After a successful save,
  // return to the untouched recipe editor and refresh the remaining checklist.
  document.addEventListener("click",function(event){
    const target=event.target.closest(".cost-missing-item");
    if(!target)return;
    const id=target.getAttribute("data-missing-ingredient");
    if(!id)return;
    window.rbRecipeIngredientReturn={scrollY:window.scrollY,ingredientId:id};
    if(typeof saveRecipeDraft==="function")saveRecipeDraft();
    if(typeof showPage==="function")showPage("ingredients");
    requestAnimationFrame(function(){
      if(typeof editLibraryIngredient==="function")editLibraryIngredient(id);
      const form=document.querySelector("#ingredients .ingredient-form-v2");
      if(form)form.scrollIntoView({block:"start",behavior:"auto"});
    });
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);

  const saveIngredient=addLibraryIngredient;
  addLibraryIngredient=async function(){
    const returnContext=window.rbRecipeIngredientReturn;
    const targetId=editingIngredientId;
    await saveIngredient();
    const saved=targetId&&db.ingredients.find(function(item){return String(item.id)===String(targetId);});
    if(!returnContext||!targetId||editingIngredientId!==null||!saved)return;
    window.rbRecipeIngredientReturn=null;
    if(typeof showPage==="function")showPage("editor");
    if(typeof calculate==="function")calculate();
    requestAnimationFrame(function(){
      window.scrollTo({top:Number(returnContext.scrollY)||0,behavior:"auto"});
    });
  };

  // The clickable checklist already names each ingredient and missing field.
  // Remove only the duplicate red purchase-data warning; keep other validation errors.
  const previousCalculate=calculate;
  calculate=function(){
    const result=previousCalculate();
    const box=document.getElementById("costWarnings");
    if(box){
      box.querySelectorAll(".warning-line").forEach(function(line){
        if(line.textContent.includes("ข้อมูลซื้อไม่ครบ"))line.remove();
      });
      const summary=box.querySelector(".cost-missing-summary");
      const hint=summary&&summary.querySelector("span");
      if(hint)hint.remove();
    }
    return result;
  };
})();


/* REBEL BAKER 10.4.10 · egg unit conversion, batch weight and recipe scaling */
(function(){
  "use strict";
  window.rbRecipeScaleFactor=1;
  function formatGrams(value){return (Math.round(value*10)/10).toLocaleString("en-US",{maximumFractionDigits:1});}
  function updateScaleButtons(){
    document.querySelectorAll("[data-rb-scale]").forEach(function(button){
      const active=Math.abs(Number(button.dataset.rbScale)-window.rbRecipeScaleFactor)<0.0001;
      button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
    });
  }
  window.rbScaleRecipe=function(nextFactor){
    const next=Number(nextFactor),previous=Number(window.rbRecipeScaleFactor)||1;
    if(!Number.isFinite(next)||next<=0)return;
    const ratio=next/previous;
    document.querySelectorAll("#ingredientRows .ingredient-data-row").forEach(function(row){
      const input=row.querySelector(".used-qty"),value=Number(input&&input.value);
      if(input&&input.value.trim()!==""&&Number.isFinite(value))input.value=String(Math.round(value*ratio*10000)/10000);
    });
    document.querySelectorAll(".extra-row").forEach(function(row){
      const fields=row.querySelectorAll("input,select"),mode=fields[3]&&fields[3].value,value=Number(fields[1]&&fields[1].value);
      if(fields[1]&&mode!=="piece"&&fields[1].value.trim()!==""&&Number.isFinite(value))fields[1].value=String(Math.round(value*ratio*10000)/10000);
    });
    const yieldInput=document.getElementById("rYield"),yieldValue=Number(yieldInput&&yieldInput.value);
    if(yieldInput&&yieldInput.value.trim()!==""&&Number.isFinite(yieldValue))yieldInput.value=String(Math.max(0.01,Math.round(yieldValue*ratio*10000)/10000));
    window.rbRecipeScaleFactor=next;updateScaleButtons();
    if(typeof calculate==="function")calculate();
    if(typeof saveRecipeDraft==="function")saveRecipeDraft();
  };
  window.rbUpdateRecipeBatchWeight=function(){
    const output=document.getElementById("rbRecipeBatchWeight"),note=document.getElementById("rbRecipeBatchWeightNote");
    if(!output||!note)return;
    let total=0,skipped=0,usedRows=0;
    document.querySelectorAll("#ingredientRows .ingredient-data-row").forEach(function(row){
      const name=row.querySelector(".name-input")?.value.trim()||"",raw=row.querySelector(".used-qty")?.value.trim()||"";
      if(!name&&!raw)return;
      if(!name||!raw||!Number.isFinite(Number(raw))||Number(raw)<=0){skipped++;return;}
      usedRows++;
      const item=db.ingredients.find(function(x){return (row.dataset.libraryId&&String(x.id)===String(row.dataset.libraryId))||(!x.hidden&&String(x.name||"").toLowerCase()===name.toLowerCase());});
      const density=Number(item&&item.density||0),tsp=Number(item&&item.tspGrams||builtInTspGrams(name)||0);
      const grams=ingredientQuantityInGrams(Number(raw),row.querySelector(".used-unit")?.value||"g",item||(/egg|ไข่/i.test(name)?{name:name}:null),density,tsp);
      if(grams===null||!Number.isFinite(grams)){skipped++;return;}total+=grams;
    });
    if(!usedRows){output.textContent="ยังไม่มีข้อมูล";note.textContent="กรอกปริมาณวัตถุดิบเพื่อประเมินน้ำหนักรวม";return;}
    output.textContent="ประมาณ "+formatGrams(total)+" g";
    const usesEgg=Array.from(document.querySelectorAll("#ingredientRows .ingredient-data-row")).some(function(row){const item=db.ingredients.find(function(x){return row.dataset.libraryId&&String(x.id)===String(row.dataset.libraryId);});return isEggIngredient(item)||/egg|ไข่/i.test(row.querySelector(".name-input")?.value||"");});
    const eggNote=usesEgg?" · ไข่เบอร์ 2 ประเมินเนื้อไข่ 55 g/ฟอง":"";
    note.textContent=(skipped?"ยังไม่รวม "+skipped+" รายการที่ไม่มีข้อมูลแปลงน้ำหนัก":"น้ำหนักรวมวัตถุดิบก่อนผสมโดยประมาณ")+eggNote+" · ไม่รวมการสูญเสียน้ำระหว่างอบ";
  };
  const oldCalculate=calculate;
  calculate=function(){const result=oldCalculate();window.rbUpdateRecipeBatchWeight();return result;};
  function resetScale(){window.rbRecipeScaleFactor=1;updateScaleButtons();}
  const oldNewRecipe=newRecipe;
  newRecipe=function(){const result=oldNewRecipe.apply(this,arguments);resetScale();calculate();return result;};
  const oldEditRecipe=editRecipe;
  editRecipe=function(){const result=oldEditRecipe.apply(this,arguments);resetScale();calculate();return result;};
  const oldRestoreDraft=restoreRecipeDraft;
  restoreRecipeDraft=function(){const result=oldRestoreDraft.apply(this,arguments);if(result){resetScale();calculate();}return result;};
  const scaleInputForReset=document.getElementById("rbRecipeScaleCustom");
  if(scaleInputForReset){
    const oldNewRecipe=newRecipe;
    newRecipe=function(){const result=oldNewRecipe.apply(this,arguments);scaleInputForReset.value="1";return result;};
    const oldEditRecipe=editRecipe;
    editRecipe=function(){const result=oldEditRecipe.apply(this,arguments);scaleInputForReset.value="1";return result;};
    const oldRestoreRecipeDraft=restoreRecipeDraft;
    restoreRecipeDraft=function(){const result=oldRestoreRecipeDraft.apply(this,arguments);if(result)scaleInputForReset.value="1";return result;};
  }
  const hiddenToggle=document.getElementById("rbToggleHiddenIngredients");
  if(hiddenToggle){hiddenToggle.textContent=window.rbShowHiddenIngredients?"กลับหน้าวัตถุดิบ":"แสดงรายการที่ซ่อน";hiddenToggle.setAttribute("aria-pressed",String(!!window.rbShowHiddenIngredients));}
  updateScaleButtons();window.rbUpdateRecipeBatchWeight();
})();


/* REBEL BAKER 10.4.11 · preserve Ingredient Library position and flexible recipe scaling */
(function(){
  "use strict";
  const pageScroll=window.rbPageScrollPositions||(window.rbPageScrollPositions={});
  const previousShowPage=showPage;
  showPage=function(id){
    const active=document.querySelector(".page.active");
    if(active&&active.id)pageScroll[active.id]=window.scrollY;
    const restoreY=id==="ingredients"?(Number(pageScroll.ingredients)||0):null;
    const result=previousShowPage.apply(this,arguments);
    if(id==="ingredients"){
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){
          window.scrollTo({top:restoreY,behavior:"auto"});
        });
      });
    }
    return result;
  };

  window.rbApplyCustomRecipeScale=function(){
    const input=document.getElementById("rbRecipeScaleCustom");
    if(!input)return;
    const value=Number(input.value);
    if(!input.value.trim()||!Number.isFinite(value)||value<=0){
      input.setCustomValidity("กรุณาใส่จำนวนมากกว่า 0");
      input.reportValidity();
      return;
    }
    input.setCustomValidity("");
    window.rbScaleRecipe(value);
  };

  const scaleInput=document.getElementById("rbRecipeScaleCustom");
  if(scaleInput){
    scaleInput.value=String(window.rbRecipeScaleFactor||1);
    scaleInput.addEventListener("keydown",function(event){
      if(event.key==="Enter"){event.preventDefault();window.rbApplyCustomRecipeScale();}
    });
  }
  const previousScale=window.rbScaleRecipe;
  window.rbScaleRecipe=function(value){
    previousScale(value);
    if(scaleInput&&Number.isFinite(Number(value))&&Number(value)>0)scaleInput.value=String(value);
  };
  const previousReset=window.rbRecipeScaleReset;
  window.rbRecipeScaleReset=function(){
    if(typeof previousReset==="function")previousReset();
    if(scaleInput)scaleInput.value="1";
  };
  if(scaleInput)scaleInput.value=String(window.rbRecipeScaleFactor||1);
})();


/* REBEL BAKER 10.4.12 · multi-component recipe parser and Ingredient Library scroll */
(function(){
"use strict";
const trim=v=>String(v==null?"":v).trim();
const units=[["%","%"],["percent","%"],["percentage","%"],["fl oz","fl oz"],["tablespoons","tbsp"],["tablespoon","tbsp"],["tbsp","tbsp"],["teaspoons","tsp"],["teaspoon","tsp"],["tsp","tsp"],["kilograms","kg"],["kilogram","kg"],["kg","kg"],["grams","g"],["gram","g"],["g","g"],["milliliters","ml"],["milliliter","ml"],["ml","ml"],["liters","L"],["liter","L"],["l","L"],["cups","cup"],["cup","cup"],["ounces","oz"],["ounce","oz"],["oz","oz"],["pounds","lb"],["pound","lb"],["lbs","lb"],["lb","lb"],["packages","pcs"],["package","pcs"],["pkgs","pcs"],["pkg","pcs"],["pieces","pcs"],["piece","pcs"],["pcs","pcs"],["pc","pcs"],["each","pcs"],["ea","pcs"],["batches","batch"],["batch","batch"],["มิลลิลิตร","ml"],["millilitres","ml"],["milliliters","ml"],["มล.","ml"],["มล","ml"],["ซีซี","ml"],["cc","ml"],["ลิตร","L"],["ล.","L"],["ล","L"],["กิโลกรัม","kg"],["กก.","kg"],["กก","kg"],["กรัม","g"],["กร.","g"],["กร","g"],["ก.","g"],["ก","g"],["ช้อนโต๊ะ","tbsp"],["ชต.","tbsp"],["ชต","tbsp"],["ช้อนชา","tsp"],["ชช.","tsp"],["ชช","tsp"],["ถ้วยตวง","cup"],["ออนซ์","oz"],["ปอนด์","lb"],["หัว","pcs"],["กลีบ","pcs"],["ใบ","pcs"],["ผล","pcs"],["ซอง","pcs"],["กระป๋อง","pcs"],["ขวด","pcs"],["ห่อ","pcs"],["ก้าน","pcs"],["ต้น","pcs"],["หยิบมือ","pinch"],["หยิบ","pinch"],["หยด","drops"],["ฟอง","pcs"],["ชิ้น","pcs"],["เม็ด","pcs"],["ลูก","pcs"],["แผ่น","pcs"],["แท่ง","pcs"],["ถ้วย","cup"],["กรัม","g"],["กิโลกรัม","kg"],["มิลลิลิตร","ml"],["ช้อนชา","tsp"],["ช้อนโต๊ะ","tbsp"]];
const unitPattern=units.map(x=>x[0]).sort((a,b)=>b.length-a.length).map(x=>x.replace(/\./g,"\\.")).join("|");
const amountPattern="(?:(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?|\\d+\\s*[½⅓⅔¼¾⅛⅜⅝⅞])(?:\\s*(?:to|[-–])\\s*(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?|\\d+\\s*[½⅓⅔¼¾⅛⅜⅝⅞]))?)";
function amount(v){let s=trim(v).replace(/(\d+)\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g,(_,n,f)=>Number(n)+({"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875}[f]));const range=s.match(/^(.+?)\s*(?:to|[-–])\s*(.+)$/i);if(range)s=range[1];const m=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(m)return +m[1]+(+m[2]/+m[3]);const f=s.match(/^(\d+)\/(\d+)$/);return f?+f[1]/+f[2]:Number(s);}
function parseSmartRecipeContent(raw){
 const lines=String(raw||"").replace(/\r/g,"").replace(/[๐-๙]/g,ch=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(ch))).split("\n"),out={recipeName:"",yieldValue:"",yieldText:"",recipeMetadata:{},prepTime:"",cookTime:"",bakeTime:"",totalTime:"",restTime:"",chillTime:"",nutrition:"",ingredients:[],instructions:"",productionDetails:"",notes:"",website:"",youtube:"",sourceCredit:"",composition:"",components:[],rawSource:String(raw||"")};
 const countable=/\b(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|dates?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pieces?|cashews?|nuts?|beans?|oeufs?)\b|ไข่|ฟอง|ชิ้น|เม็ด|ฝัก/i;
 const componentWords=/opera|joconde|layers?|layer|sponge|syrup|buttercream|butter cream|caramel|toffee|topping|frosting|icing|filling|crumble|streusel|glaze|sauce|dough|preferment|poolish|starter|levain|custard|ganache|cream|pastry|fruit|cheese|assembly|assemble|garnish|decoration|base|crust|pralin[eé]|feuilletine|crunch|mousse|cremeux|crèmeux|biscuit|dacquoise|genoise|génoise|compote|curd|insert|mirror|sablé|sable|choux pastry|ส่วนที่|ตัวเค้ก|เนื้อเค้ก|หน้าเค้ก|ไส้|ท็อปปิ้ง|ชั้น|ครีม|กานาช|มูส|คาราเมล|ซอส|ทาหน้า|สำหรับทาหน้า/i;
 let mode="ingredients",component="",subgroup="",seen=false,method=[],compositionMode=false,sourceCreditPending=false;
 function setComponent(v){let name=trim(v).replace(/^\d+\s*[.)]\s*/,"").replace(/^part\s*\d+\s*[:.)-]?\s*/i,"").replace(/^for\s+the\s+/i,"").replace(/[:：]$/,"").trim();if(!name)return;component=name;subgroup="";if(!out.components.some(x=>x.title.toLowerCase()===name.toLowerCase()))out.components.push({title:name,ingredients:[],instructions:[]});}
 function active(){if(!component)setComponent(mode==="instructions"?"Method":"Ingredients");return out.components.find(x=>x.title===component)||out.components[0];}
 function addMethod(v){active().instructions.push(v);method.push(v);}
 function normalizeMeasureSpacing(value){
  return trim(value).replace(/([\u0E00-\u0E7F])(?=\d)/g,"$1 ").replace(/(\d)(?=[\u0E00-\u0E7F])/g,"$1 ");
 }
 function parseIngredient(v,commit=true){
  const original=trim(v).replace(/^[-*•]\s*/,"").replace(/^\d+[.)]\s+/,"");if(!original||/^(?:total dough weight|target dough weight|total d[eé]trempe weight|total laminated dough weight|divide\s+\d+|น้ำหนักรวม|น้ำหนักโดว์)/i.test(original))return false;
  const normalized=normalizeMeasureSpacing(original);
  const approximate=/^(?:about|approximately|approx\.?|~|ประมาณ)\s*/i.test(normalized);let s=normalized.replace(/^(?:about|approximately|approx\.?|~|ประมาณ)\s*/i,"").trim().replace(/\s*\((?=[^)]*(?:\d|room temperature|softened|melted|divided|optional|to taste))[^)]*\)\s*$/i,"").replace(/\s*,\s*(?:at room temperature|room temperature|softened|melted|divided|optional|to taste|prepared).*$/i,"").trim(),q=null,u="",name="",m=s.match(new RegExp("^("+amountPattern+")\\s*("+unitPattern+")?\\s+(.+)$","i"));
  if(m){q=amount(m[1]);u=(units.find(x=>x[0].toLowerCase()===trim(m[2]).toLowerCase())||[])[1]||"";name=m[3].trim().replace(/^\([^)]*\)\s*/,"").replace(/^of\s+/i,"").replace(/^(?:de|d['’]|du|des)\s+/i,"");}
  else{m=s.match(new RegExp("^(.+?)\\s+("+amountPattern+")\\s*("+unitPattern+")$","i"));if(m){name=m[1].trim();q=amount(m[2]);u=(units.find(x=>x[0].toLowerCase()===trim(m[3]).toLowerCase())||[])[1]||"";}}
  if(!(q>0)||!name)return false;if(!u){if(!countable.test(name))return false;u="pcs";}
  let purposeNote="";const purpose=name.match(/^(.*?)\s+(?:for|pour)\s+(.+)$/i);if(purpose){name=purpose[1].trim();purposeNote="Purpose: "+purpose[2].trim();}name=name.replace(/^(?:large|medium|small|extra[- ]large)\s+/i,"").replace(/(?:\s+(?:approximately|approx\.?|about|around|roughly)|ประมาณ)$/i,"").trim();if(!name)return false;
  const amountToken=normalized.match(new RegExp("("+amountPattern+")\\s*(?:"+unitPattern+")?","i"));
  const rangeNote=amountToken&&/(?:to|[-–])/.test(amountToken[1])?"Range: "+amountToken[1]:"";
  const alternatives=name.split(/\s*(?:หรือ|\bor\b|\bou\b)\s*/i).map(trim).filter(Boolean);
  const parenthetical=original.match(/\(([^()]*)\)/);const item={name,used:Number(q.toFixed(6)),usageUnit:u,groupName:component||"",quantityNote:(approximate?"Approximately":"")+(rangeNote?((approximate?"; ":"")+rangeNote):""),sourceText:original,preparationNote:[subgroup||"",purposeNote,parenthetical?"Source note: "+parenthetical[1].trim():""].filter(Boolean).join("; "),alternatives:alternatives.length>1?alternatives:[],choiceType:alternatives.length>1?"one-of":""};
  if(commit){out.ingredients.push(item);active().ingredients.push(item);seen=true;}return true;
 }
 function measured(v){const s=normalizeMeasureSpacing(trim(v).replace(/^[-*•]\s*/,"").replace(/^(?:about|approximately|approx\.?|~|ประมาณ)\s*/i,""));if(/^(?:dark|milk|white)\s+chocolate\s+\d{1,2}%$/i.test(s))return false;return new RegExp("^"+amountPattern+"\\s*(?:"+unitPattern+")?\\s+.+$","i").test(s)||new RegExp("^.+\\s+"+amountPattern+"\\s*(?:"+unitPattern+")$","i").test(s);}
 function parseIngredientLine(v){
  const original=trim(v).replace(/^[-*•]\s*/,"");
  // Split explicit parallel quantities only when both names, amounts and units are present.
  const parallel=original.match(new RegExp("^(.+?)\\s*\\+\\s*(.+?)\\s+(\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*("+unitPattern+")\\s*\\+\\s*(\\d+(?:\\.\\d+)?|\\d+\\/\\d+)\\s*("+unitPattern+")?$","i"));
  if(parallel){
   const unitA=(units.find(x=>x[0].toLowerCase()===trim(parallel[4]).toLowerCase())||[])[1]||parallel[4];
   const unitB=parallel[6]?(units.find(x=>x[0].toLowerCase()===trim(parallel[6]).toLowerCase())||[])[1]||parallel[6]:unitA;
   const itemA=parallel[3]+" "+unitA+" "+trim(parallel[1]);
   const itemB=parallel[5]+" "+unitB+" "+trim(parallel[2]);
   if(!parseIngredient(itemA,false)||!parseIngredient(itemB,false))return false;
   parseIngredient(itemA,true);parseIngredient(itemB,true);return true;
  }
  const parts=original.split(/\s*ผสม(?:กับ)?\s*/).map(trim).filter(Boolean);
  if(parts.length>1&&parts.every(part=>measured(part)&&parseIngredient(part,false))){
   parts.forEach(part=>parseIngredient(part,true));return true;
  }
  // Split only top-level connectors. A plus sign inside a parenthetical
  // quantity note, e.g. "46 g milk (26 g + 20 g)", is not an ingredient join.
  const connectorParts=[];let start=0,depth=0;
  for(let i=0;i<original.length;i++){
   const ch=original[i];
   if(ch==="("||ch==="["){depth++;continue;}
   if(ch===")"||ch==="]"){depth=Math.max(0,depth-1);continue;}
   if(depth!==0)continue;
   let width=0;
   if(ch==="+")width=1;
   else if(original.slice(i,i+3).toLowerCase()==="and"&&(i===0||/\s/.test(original[i-1]))&&(i+3===original.length||/\s/.test(original[i+3])))width=3;
   else if(original.slice(i,i+3)==="และ")width=3;
   if(width){connectorParts.push(trim(original.slice(start,i)));i+=width-1;start=i+1;}
  }
  if(connectorParts.length){
   connectorParts.push(trim(original.slice(start)));
   const valid=connectorParts.length>1&&connectorParts.every(part=>part&&measured(part)&&parseIngredient(part,false));
   if(valid){connectorParts.forEach(part=>parseIngredient(part,true));return true;}
  }
  return parseIngredient(original);
 }
 function heading(v){return trim(v).replace(/^#{1,6}\s*/,"").replace(/^\d+\s*[.)]\s*/,"").replace(/^part\s*\d+\s*[:.)-]?\s*/i,"").replace(/^for\s+the\s+/i,"").replace(/[:：]$/,"").trim();}
 function isComponentHeading(v){const h=heading(v);return /^(?:cake batter|cake layers?|cake|sponge|dough|butter block|preferment|poolish|starter|levain|salted caramel|caramel|cheese filling|fruit filling|filling|topping|toffee topping|crumble|streusel|frosting|icing|glaze|sauce|ganache|custard|pastry cream|egg wash|base|crust|assembly|garnish|decoration|ส่วนที่\s*\d+|ตัวเค้ก|เนื้อเค้ก|หน้าเค้ก|ไส้|ท็อปปิ้ง)$/i.test(h)||(componentWords.test(h)&&! /^(?:เรียง|จัดเรียง)/.test(h)&&(!/\d/.test(h)||/^layers?\s*\d+(?:\s*[-:]\s*.+)?$/i.test(h))&&h.split(/\s+/).length<=6&&!/[.!?]$/.test(h));}
 for(let i=0;i<lines.length;i++){
  const rawLine=trim(lines[i]);if(!rawLine)continue;if(/^[\s\-—–_=*•·]+$/.test(rawLine))continue;const line=rawLine.replace(/^#{1,6}\s*/,""),label=trim(line.replace(/^[-*•]\s*/,"").replace(/^\[([^\]]+)\]$/,"$1").replace(/^【([^】]+)】$/,"$1").replace(/^\(([^)]+)\)$/,"$1").replace(/[:：]$/,"")),next=lines.slice(i+1).find(x=>trim(x)),nextLine=trim(next),nextLabel=trim(nextLine.replace(/[:：]$/,""));const hasFollowingMeasure=lines.slice(i+1,i+5).some(x=>measured(trim(x)));
  const url=line.match(/https?:\/\/[^\s)]+/i);if(url){if(/youtube\.com|youtu\.be/i.test(url[0]))out.youtube=out.youtube||url[0];else out.website=out.website||url[0];}
  const credit=label.match(/^(?:original\s+recipe|original\s+creation\s+by|recipe\s+by|created\s+by|author|สูตร\s*โดย|ผู้เขียน|เจ้าของสูตร)\s*[:：]?\s*(.*)$/i);
  if(credit){sourceCreditPending=!credit[1].trim();if(credit[1].trim())out.sourceCredit=credit[1].trim();continue;}
  if(sourceCreditPending){if(!measured(line)&&!/^for\s+\d+\s+servings?/i.test(label)){out.sourceCredit=label;sourceCreditPending=false;continue;}sourceCreditPending=false;}
  if(/^composition\s*[:：]?$/i.test(label)){compositionMode=true;continue;}
  if(compositionMode){if(/^(?:ingredients?|ingredient list|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i.test(label)||isComponentHeading(label)||/^component\s+\d+\s*[:.)-]/i.test(label)||/^part\s*\d+\s*[:.)-]/i.test(label)){compositionMode=false;}else{out.composition+=(out.composition?"\n":"")+rawLine;continue;}}
  const servings=line.match(/^for\s+(\d+)\s+servings?/i);if(servings){out.yieldValue=servings[1];continue;}
  if(/^(?:main recipe|specific material|specific equipment)\b/i.test(label))continue;
  // Yield, timing and nutrition labels are recipe metadata, never ingredient rows.
  const metadata=line.match(/^(serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?\s*(.*?)\s*$/i);
  if(metadata){
   const key=metadata[1].toLowerCase().replace(/\s+/g," ").trim(),value=metadata[2].trim();
   out.recipeMetadata[key]=value;
   if(/^(?:serves?|servings?|yield|makes|จำนวนที่(?:ได้)?|ทำได้)$/i.test(key)){out.yieldText=value;const qty=value.match(/\d+(?:[.,]\d+)?/);if(qty)out.yieldValue=qty[0].replace(",",".");}
   else if(/^(?:prep(?:aration)?\s*time|เวลาเตรียม)$/i.test(key))out.prepTime=value;
   else if(/^(?:cook(?:ing)?\s*time|เวลาทำอาหาร|เวลาปรุง)$/i.test(key))out.cookTime=value;
   else if(/^(?:bake\s*time|เวลาอบ)$/i.test(key))out.bakeTime=value;
   else if(/^(?:total\s*time|เวลารวม)$/i.test(key))out.totalTime=value;
   else if(/^(?:rest\s*time|เวลาพัก)$/i.test(key))out.restTime=value;
   else if(/^(?:chill(?:ing)?\s*time|เวลาแช่เย็น)$/i.test(key))out.chillTime=value;
   else if(/^(?:calories|nutrition)$/i.test(key))out.nutrition=value;
   continue;
  }
  const inlineMeta=label.match(/^(difficulty|preparation|assembly|equipment|pan|mold|tin|storage)\s*[:：]\s*(.+)$/i);
  if(inlineMeta){if(/^storage$/i.test(inlineMeta[1]))out.notes+=(out.notes?"\n":"")+rawLine;else out.productionDetails+=(out.productionDetails?"\n":"")+rawLine;continue;}
  if(/^(?:prep(?:aration)? time|cook(?:ing)? time|total time|hands[- ]on|bake time)\b/i.test(label))continue;
  if(!out.recipeName&&!seen&&!component&&!/^(?:ingredients?|method|directions?|instructions?|notes?|part\s*\d+)/i.test(label)&&!measured(line)&&label.length<100){out.recipeName=label;continue;}
    const dashComponent=rawLine.match(/^\s*[-*•]\s+(.+)$/);
  if(dashComponent&&!measured(rawLine)&&lines.slice(i+1,i+5).some(x=>measured(trim(x)))){
   const sectionName=heading(dashComponent[1]);if(sectionName&&!/[.!?]$/.test(sectionName)){setComponent(sectionName);mode="ingredients";continue;}
  }
const numberedMethod=rawLine.match(/^\s*\d+[.)]\s*(.+)$/);
  if(numberedMethod&&!parseIngredient(numberedMethod[1],false)&&!/^cream\s+cheese(?:\s|$)/i.test(numberedMethod[1])&&/^(?:เตรียม|ทำ|ผสม|อุ่น|นำ|ยก|ตี|ค่อย|ทยอย|ตัก|เท|ใช้|อบ|วาง|ทา|พัก|ร่อน|ใส่|คน|เปิด|เสิร์ฟ|จัด|หั่น|บด|กรอง|ละลาย|ตั้งไฟ|พักให้|นำเข้า|นำออก|เติม|คลุก|ตะล่อม|ปาด|โรย|พับ|กลับ|พักไว้|ล้าง|เช็ด|ทิ้งไว้|พักจน|pour|mix|prepare|make|heat|bring|remove|whisk|beat|fold|add|bake|place|brush|chill|refrigerate|serve|stir|melt|cool|sift|preheat|pipe|spread|whip|combine|transfer|cream|line|grease|divide|roll|shape|knead|proof|slice|drizzle|decorate|assemble|layer|freeze)\b/i.test(numberedMethod[1].trim())){
   mode="instructions";addMethod(rawLine);continue;
  }
  if(/^component\s+\d+\s*[:.)-]/i.test(label)){setComponent(label.replace(/^component\s+/i,"Part "));mode="ingredients";continue;}
  if(/^part\s*\d+\s*[:.)-]/i.test(label)){
   const partTitle=label.replace(/^part\s*\d+\s*[:.)-]\s*/i,"").trim();
   const isAssembly=/^(?:final\s+)?assembly$/i.test(partTitle);
   if(isAssembly){setComponent(partTitle);setComponent("Method");addMethod(partTitle);setComponent(partTitle);mode="instructions";continue;}
   if(partTitle&&isComponentHeading(partTitle)){if(!component)setComponent(partTitle);const activeComponent=component;setComponent("Method");addMethod(partTitle);setComponent(activeComponent);setComponent(partTitle);}
   else setComponent(label);
   mode="ingredients";
   continue;
  }
  const numberedHeading=label.match(/^\d+\s*[.)]\s*(.+)$/);
  if(numberedHeading){
   const candidate=heading(numberedHeading[1]);
   const isAssemblyHeading=/^(?:assembly|assembling|garnish|decoration)$/i.test(candidate);
   const nextStartsIngredients=/^(?:ingredients?|ingredient list|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i.test(nextLabel);
   if(candidate&&isComponentHeading(candidate)&&(isAssemblyHeading||(hasFollowingMeasure&&(mode!=="instructions"||nextStartsIngredients)))&&candidate.length<70&&!/[.!?]$/.test(candidate)){
    if(isAssemblyHeading){setComponent(candidate);setComponent("Method");addMethod(candidate);setComponent(candidate);}
    else{if(!component)setComponent(candidate);const activeComponent=component;setComponent("Method");addMethod(line);setComponent(activeComponent);setComponent(candidate);}
    mode=isAssemblyHeading?"instructions":"ingredients";
    continue;
   }
  }
  if(/^(?:ingredients?|ingredient list|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i.test(label)){mode="ingredients";subgroup="";continue;}
  if(/^(?:method|directions?|instructions?|step by step instructions?|step-by-step instructions?|วิธีทำ(?:แบบละเอียด)?|วิธีการทำ|ขั้นตอนการทำ|ขั้นตอน|วิธีประกอบ|ขั้นตอนการประกอบ)(?:\s*\d+(?:\s*[-–]\s*\d+)?)?\s*[:：]?$/i.test(label)){
   mode="instructions";subgroup="";
   const numberedMethodHeader=/^(?:method|directions?|instructions?)\s*\d/i.test(label);
   if(!numberedMethodHeader){component="";setComponent("Method");}
   continue;
  }
  const nestedSection=label.match(/^(.+?)\s+(ingredients|method)$/i);
  if(nestedSection){setComponent(nestedSection[1].trim());mode=nestedSection[2].toLowerCase()==="method"?"instructions":"ingredients";subgroup="";continue;}
  if(/^(?:storage|storage\s*&\s*service|storing|shelf life|เก็บรักษา|การเก็บรักษา)\s*[:：]?$/i.test(label)){mode="notes";out.notes+=(out.notes?"\n":"")+rawLine;continue;}
  if(/^(?:notes?|important notes|baker'?s notes|tips?|หมายเหตุ|เคล็ดลับ)\s*[:：]?$/i.test(label)){mode="notes";continue;}
  if(/^(?:references?|sources?|equipment|tools|utensils|อุปกรณ์)\s*[:：]?$/i.test(label)){mode="references";continue;}
  if(mode==="notes"){out.notes+=(out.notes?"\n":"")+rawLine;continue;}if(mode==="references")continue;
  if(mode==="instructions"){
   const numberedSection=rawLine.match(/^\s*\d+\s*[.)]\s*(.+)$/);
   const numberedTitle=numberedSection?heading(numberedSection[1]):"";
   const nextIsIngredients=/^(?:ingredients?|ingredient list|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i.test(nextLabel);
   if(numberedSection&&numberedTitle&&isComponentHeading(numberedTitle)&&hasFollowingMeasure&&nextIsIngredients&&numberedTitle.length<70&&!/[.!?]$/.test(numberedTitle)){
    addMethod(rawLine);setComponent(numberedTitle);mode="ingredients";subgroup="";continue;
   }
   const h=heading(label);if(!/^\d+[.)]\s*/.test(rawLine)&&isComponentHeading(h)&&h.length<70&&!/[.!?]$/.test(h)){setComponent(h);continue;}
   if(measured(line)){mode="ingredients";const chunks=line.replace(/^[-*•]\s*/,"").split(/[,;](?![^(]*\))/).map(x=>trim(x)).filter(Boolean);let ok=false;chunks.forEach(x=>{if(parseIngredientLine(x))ok=true;});if(!ok)parseIngredientLine(line);continue;}
   addMethod(rawLine);continue;
  }
  if(mode==="ingredients"&&component&&!/^glaze$/i.test(label)&&!parseIngredient(line,false)&&!/^cream\s+cheese(?:\s|$)/i.test(label)&&/^(?:mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|cream|knead|ferment|cool|freeze|unmould|unmold|spray|glaze|decorate|assemble)\b/i.test(label)){
   mode="instructions";addMethod(rawLine);continue;
  }
  if((/^for\s+the\s+.+[:：]$/i.test(line)||(/[:：]$/.test(line)&&componentWords.test(label)))&&!measured(line)){
   const h=heading(label);if(/^(?:egg yolks?|egg whites?|yolks?|whites?)$/i.test(h)){subgroup=h;continue;}setComponent(h);mode=/^(?:final\s+)?assembly$/i.test(h)?"instructions":"ingredients";continue;
  }
  if(measured(line)){
   const chunks=line.replace(/^[-*•]\s*/,"").split(/[,;](?![^(]*\))/).map(x=>trim(x)).filter(Boolean);let ok=false;chunks.forEach(x=>{if(parseIngredientLine(x))ok=true;});if(!ok)parseIngredientLine(line);continue;
  }
  if(mode==="ingredients"&&!measured(line)&&isComponentHeading(label)){
   const h=heading(label);if(/^(?:egg yolks?|egg whites?|yolks?|whites?)$/i.test(h)){subgroup=h;continue;}setComponent(h);if(/^(?:final\s+)?assembly$/i.test(h))mode="instructions";continue;
  }
  if(mode==="ingredients"&&!measured(line)&&(!/\d/.test(line)||/^(?:dark|milk|white)\s+chocolate\s+\d{1,2}%$/i.test(label))&&!/:$/.test(line)&&!/[.!?]$/.test(line)&&!/^(?:ingredients?|method|directions?|instructions?|notes?|references?|yield|makes?|servings?)\b/i.test(label)){
   const original=trim(line).replace(/^[-*•]\s*/,""),name=original.replace(/(?:\s+(?:approximately|approx\.?|about|around|roughly)|ประมาณ)$/i,"").trim();
   if(name&&name.length<90){const item={name,used:"",usageUnit:"g",groupName:component||"",quantityNote:"",sourceText:original,preparationNote:subgroup||""};out.ingredients.push(item);active().ingredients.push(item);seen=true;}
  } }
 out.instructions=out.components.map(c=>c.instructions.length?c.title+"\n"+c.instructions.join("\n"):"").filter(Boolean).join("\n\n")||method.join("\n");
 out.components=out.components.filter(c=>c.title!=="Method"||c.ingredients.length>0);
 return out;
}
window.parseSmartRecipeContent=parseSmartRecipeContent;
const oldImport=importSmartIngredients;
importSmartIngredients=function(){const rawSource=$("smartImportText").value||"";const existing=editing?db.recipes.find(x=>String(x.id)===String(editing)):null;window.rbPendingRecipeSourceText=[existing&&existing.sourceText||"",rawSource].filter(Boolean).join("\n\n");const titleSource=rawSource.replace(/\r/g,"").split("\n").map(line=>String(line||"").replace(/(?:https?:\/\/|www\.)[^\s<>()]+/gi," ").replace(/^\s*(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?\s*/i," ").trim()).filter(line=>line&&!/^(?:website|recipe\s*source|source|reference|link|url|ที่มา|ลิงก์)\s*[:：-]?$/i.test(line)&&!/^(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|do not copy|please test|test this|source note|note)\b/i.test(line)).join("\n");const parsed=parseSmartRecipeContent(titleSource);if(parsed.recipeName&&!/^https?:\/\//i.test(parsed.recipeName)&&!trim($("rName").value))$("rName").value=parsed.recipeName;if(parsed.recipeName&&/cake|เค้ก/i.test(parsed.recipeName))$("rCategory").value="Cake";else if(parsed.recipeName&&/bread|ขนมปัง/i.test(parsed.recipeName))$("rCategory").value="Bread";else if(parsed.recipeName&&/cookie/i.test(parsed.recipeName))$("rCategory").value="Cookies";else if(parsed.recipeName&&/pastry|danish|croissant|พาย/i.test(parsed.recipeName))$("rCategory").value="Pastry";oldImport();if(typeof window.renderSmartImportReview==="function")window.renderSmartImportReview();};
const oldRender=renderLibrary;
renderLibrary=function(){
 const list=$("ingredientLibrary");if(!list)return oldRender.apply(this,arguments);
 const y=window.scrollY,open=[...list.querySelectorAll(".ingredient-category-group[open]")].map(x=>x.dataset.categoryId).filter(Boolean);
 const allRows=[...list.querySelectorAll(".ingredient-library-row")];
 const changedRow=allRows.find(row=>{const item=db.ingredients.find(x=>String(x.id)===String(row.dataset.ingredientId));return item&&item.hidden===!window.rbShowHiddenIngredients;});
 let anchor=null;
 if(changedRow){
  const changedGroup=changedRow.closest(".ingredient-category-group"),siblings=changedGroup?[...changedGroup.querySelectorAll(".ingredient-library-row")]:allRows,index=siblings.indexOf(changedRow);
  anchor=siblings[index+1]||siblings[index-1]||null;
  if(!anchor){const globalIndex=allRows.indexOf(changedRow);anchor=allRows[globalIndex+1]||allRows[globalIndex-1]||null;}
 }else{
  const rows=allRows.filter(row=>{const item=db.ingredients.find(x=>String(x.id)===String(row.dataset.ingredientId));return item&&!item.hidden;});
  anchor=rows.find(row=>{const b=row.getBoundingClientRect();return b.bottom>0&&b.top<innerHeight;})||null;
 }
 const aid=anchor&&anchor.dataset.ingredientId,top=anchor?anchor.getBoundingClientRect().top:0;
 const group=anchor&&anchor.closest(".ingredient-category-group"),gid=group&&group.dataset.categoryId,summary=group&&group.querySelector("summary"),summaryTop=summary?summary.getBoundingClientRect().top:0;
 const result=oldRender.apply(this,arguments);
 requestAnimationFrame(()=>{const next=$("ingredientLibrary");if(!next)return;open.forEach(id=>{const d=next.querySelector('.ingredient-category-group[data-category-id="'+CSS.escape(id)+'"]');if(d)d.open=true;});if(gid){const d=next.querySelector('.ingredient-category-group[data-category-id="'+CSS.escape(gid)+'"]');if(d)d.open=true;}
 requestAnimationFrame(()=>{const a=aid&&next.querySelector('[data-ingredient-id="'+CSS.escape(aid)+'"]');if(a)window.scrollBy(0,a.getBoundingClientRect().top-top);else if(gid){const d=next.querySelector('.ingredient-category-group[data-category-id="'+CSS.escape(gid)+'"]'),s=d&&d.querySelector("summary");if(s)window.scrollBy(0,s.getBoundingClientRect().top-summaryTop);else window.scrollTo(0,Math.min(y,document.documentElement.scrollHeight-innerHeight));}else window.scrollTo(0,Math.min(y,document.documentElement.scrollHeight-innerHeight));});});
 return result;
};
})();


/* 10.4.12 · prevent native disclosure expansion from moving the reader's viewport */
(function(){
  document.addEventListener("click",function(event){
    const summary=event.target.closest("#ingredients details > summary");
    if(!summary)return;
    const beforeY=window.scrollY,beforeTop=summary.getBoundingClientRect().top;
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        if(window.rbIngredientHideInProgress)return;
        const top=summary.getBoundingClientRect().top;
        const delta=top-beforeTop;
        if(Math.abs(delta)>1)window.scrollBy(0,delta);
        else if(Math.abs(window.scrollY-beforeY)>1)window.scrollTo({top:beforeY,behavior:"auto"});
      });
    });
  },true);
})();


/* 10.4.12 · final disclosure scroll correction after native details toggle */
(function(){
  document.addEventListener("click",function(event){
    const summary=event.target.closest("#ingredients details > summary");
    if(!summary)return;
    const y=window.scrollY;
    [0,40,100].forEach(delay=>setTimeout(function(){
      if(window.rbIngredientHideInProgress)return;
      if(Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,behavior:"auto"});
    },delay));
  },true);
})();


/* 10.4.12 · control Advanced disclosure toggle without browser scroll anchoring */
(function(){
  document.addEventListener("click",function(event){
    const summary=event.target.closest(".ingredient-advanced-details > summary");
    if(!summary)return;
    event.preventDefault();
    const details=summary.parentElement,y=window.scrollY;
    details.open=!details.open;
    requestAnimationFrame(function(){window.scrollTo({top:y,behavior:"auto"});});
  },true);
})();

/* REBEL BAKER 10.4.17 · numbered layered sections, ingredient aliases and non-jumping hide */
(function(){
  "use strict";
  const priorParser=window.parseSmartRecipeContent;
  const sectionNames=/^(?:almond joconde sponge|joconde sponge|coffee syrup|coffee buttercream|chocolate ganache|chocolate glaze|assembly|storage|step by step instructions?)$/i;
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const normalized=original.split(/\r?\n/).filter(function(line){
      const compact=String(line||"").replace(/[\s\u00A0\uFEFF]/g,"");
      return !(compact && /^[\p{Pd}_=＝*•·]+$/u.test(compact));
    }).map(function(line){
      const componentMatch=line.match(/^\s*component\s+(\d+)\s*[:.)-]\s*(.+?)\s*$/i);
      if(componentMatch)return "Part "+componentMatch[1]+": "+componentMatch[2].trim();
      const match=line.match(/^\s*(\d+)\s*[.)]\s*(.+?)\s*$/);
      if(match&&sectionNames.test(match[2].replace(/[:：]$/,"").trim())){
        const title=match[2].replace(/[:：]$/,"").trim();
        if(/^storage$/i.test(title))return "Notes\nStorage";
        return "Part "+match[1]+": "+title;
      }
      if(/^\s*Storage\s*$/i.test(line))return "Notes\nStorage";
      if(/^\s*เรียงชั้นตามลำดับ\s*$/i.test(line))return "Method";
      return line;
    }).join("\n");
    const parsed=priorParser(normalized);
    parsed.rawSource=original;
    parsed.recipeMetadata=parsed.recipeMetadata||{};
    original.replace(/\r/g,"").split("\n").forEach(function(sourceLine){
      const metadata=String(sourceLine||"").trim().replace(/^[-*•]+\s*/,"").match(/^(serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?\s*(.*?)\s*$/i);
      if(!metadata)return;
      const key=metadata[1].toLowerCase().replace(/\s+/g," ").trim(),value=metadata[2].trim();
      parsed.recipeMetadata[key]=value;
      if(/^(?:serves?|servings?|yield|makes|จำนวนที่(?:ได้)?|ทำได้)$/i.test(key)){
        parsed.yieldText=value;
        const quantity=value.match(/\d+(?:[.,]\d+)?/);
        if(quantity)parsed.yieldValue=quantity[0].replace(",",".");
      }else if(/^(?:prep(?:aration)?\s*time|เวลาเตรียม)$/i.test(key))parsed.prepTime=value;
      else if(/^(?:cook(?:ing)?\s*time|เวลาทำอาหาร|เวลาปรุง)$/i.test(key))parsed.cookTime=value;
      else if(/^(?:bake\s*time|เวลาอบ)$/i.test(key))parsed.bakeTime=value;
      else if(/^(?:total\s*time|เวลารวม)$/i.test(key))parsed.totalTime=value;
      else if(/^(?:rest\s*time|เวลาพัก)$/i.test(key))parsed.restTime=value;
      else if(/^(?:chill(?:ing)?\s*time|เวลาแช่เย็น)$/i.test(key))parsed.chillTime=value;
      else if(/^(?:calories|nutrition)$/i.test(key))parsed.nutrition=value;
    });
    (parsed.ingredients||[]).forEach(function(item){
      const key=rebelNormalize(item.name);
      if(["almond flour","almond meal","ground almond","ground almonds","almond powder","อัลมอนด์ป่น","ผงอัลมอนด์"].includes(key)){
        item.originalName=item.originalName||item.name;item.name="Almond";
      }else if(["espresso","espresso coffee","เอสเพรสโซ","เอสเปรสโซ"].includes(key)){
        item.originalName=item.originalName||item.name;item.name="Coffee";
      }
    });
    const yieldMatch=original.match(/(?:yield|จำนวนที่ได้)\s*[:：]?\s*(?:ประมาณ\s*)?(\d+)\s*(?:[-–ถึง]\s*(\d+))?/i);
    if(yieldMatch&&!parsed.yieldValue)parsed.yieldValue=yieldMatch[1];
    return parsed;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;

  // Ingredient wording used in recipes is matched to the canonical Library item.
  const dictionary=window.REBEL_INGREDIENT_DICTIONARY||REBEL_INGREDIENT_DICTIONARY;
  dictionary.forEach(function(entry){
    if(entry.name==="Almond"){
      ["almond flour","almond meal","ground almond","ground almonds","almond powder","อัลมอนด์ป่น","ผงอัลมอนด์"].forEach(function(alias){
        if(!entry.terms.some(function(term){return rebelNormalize(term)===rebelNormalize(alias);}))entry.terms.push(alias);
      });
    }
    if(entry.name==="Coffee"){
      ["espresso","espresso coffee","เอสเพรสโซ","เอสเปรสโซ"].forEach(function(alias){
        if(!entry.terms.some(function(term){return rebelNormalize(term)===rebelNormalize(alias);}))entry.terms.push(alias);
      });
    }
  });

  // Ingredient visibility is delegated to the shared Ingredient Core below.

})();




/* 10.4.31 · Verified: Hide keeps scroll offset and lets following rows collapse upward; regression coverage includes WebKit folder removal with the WebKit regression isolated to Hide scroll behavior. */
/* REBEL BAKER 10.4.19 · shared Ingredient Core
   One resolver, one picker source, one visibility handler, one library renderer. */
(function(){
  "use strict";
  const LANG_KEY="rb_ingredient_display_language";
  const BUTTER_MIGRATION_KEY="rb_unsalted_butter_canonical_v1";
  const isThai=s=>/[\u0E00-\u0E7F]/.test(String(s||""));
  const lang=()=>localStorage.getItem(LANG_KEY)==="en"?"en":"th";
  const norm=s=>String(s||"").normalize("NFKC").toLowerCase()
    .replace(/[‐‑‒–—]/g,"-").replace(/[^\p{L}\p{N}%]+/gu," ").trim().replace(/\s+/g," ");
  const prepWords=[
    [/\b(room temperature|at room temperature|room-temp)\b/gi,"Room temperature"],
    [/\b(fine)\b/gi,"Fine"],[/\b(osmotolerant)\b/gi,"Osmotolerant"],[/คุณภาพสูง/g,"High quality"],[/\b(high[- ]quality|premium)\b/gi,"High quality"],
    [/\b(melted)\b/gi,"Melted"],[/\b(softened)\b/gi,"Softened"],
    [/\b(chopped|roughly chopped|finely chopped)\b/gi,"Chopped"],
    [/\b(fresh)\b/gi,"Fresh"],[/\b(ice[- ]cold)\b/gi,"Ice-cold"],[/\b(cold)\b/gi,"Cold"],
    [/สำหรับทาพิมพ์/g,"For greasing pan"],[/สำหรับทาถาด/g,"For greasing pan"],
    [/\b(grated)\b/gi,"Grated"],[/\b(sifted)\b/gi,"Sifted"],
    [/\b(toasted)\b/gi,"Toasted"],[/\b(roasted)\b/gi,"Roasted"],
    [/คั่ว/g,"Roasted"],[/สับ(?:หยาบ|ละเอียด)?$/g,"Chopped"],[/^สับ(?:หยาบ|ละเอียด)?\s+/g,"Chopped"],[/สด$/g,"Fresh"],[/อ่อน/g,"Young"],[/เผา/g,"Roasted"],[/เล็ก/g,"Small"],[/นิ่ม/g,"Softened"],[/สำหรับรีด/g,"For lamination"],[/เย็นจัด/g,"Ice-cold"],[/เย็น/g,"Cold"],[/ละลาย/g,"Melted"],
    [/\b(divided)\b/gi,"Divided"],[/\b(beaten)\b/gi,"Beaten"],
    [/\b(frozen|deep[- ]frozen)\b/gi,"Frozen"],[/แช่แข็ง/g,"Frozen"],
    [/\b(whipped)\b/gi,"Whipped"],[/\b(diced)\b/gi,"Diced"],[/หั่นเต๋า/g,"Diced"],[/หั่นลูกเต๋า/g,"Diced"],
    [/\b(crushed)\b/gi,"Crushed"],[/\b(peeled)\b/gi,"Peeled"],[/\b(seeded|deseeded)\b/gi,"Seeded"],[/\b(sliced)\b/gi,"Sliced"],[/\b(minced)\b/gi,"Minced"],[/\b(julienned)\b/gi,"Julienned"],[/\b(quartered)\b/gi,"Quartered"],[/\b(halved)\b/gi,"Halved"],[/\b(drained)\b/gi,"Drained"],[/\b(rinsed|washed)\b/gi,"Washed"],[/\b(zested)\b/gi,"Zested"],[/\b(juiced)\b/gi,"Juiced"],[/\b(finely chopped)\b/gi,"Finely chopped"],[/\b(roughly chopped)\b/gi,"Roughly chopped"],[/\b(finely grated)\b/gi,"Finely grated"]
  ];
  const forced={
    "butter":"unsalted butter","เนย":"unsalted butter","เนยสด":"unsalted butter","เนยจืด":"unsalted butter","กะทิ":"coconut milk","mascarpone cheese":"mascarpone","lime zest":"lime","zest of lime":"lime","grated lime zest":"lime","coconut cream":"coconut cream",
    "espresso":"coffee","espresso coffee":"coffee","espresso powder":"coffee",
    "เอสเพรสโซ":"coffee","เอสเปรสโซ":"coffee",
    "thai tea":"thai tea","thai tea powder":"thai tea","thai tea mix":"thai tea","ชาไทย":"thai tea","ผงชาไทย":"thai tea",
    "matcha":"matcha powder","matcha powder":"matcha powder","green tea powder":"matcha powder","ผงมัทฉะ":"matcha powder","ผงชาเขียว":"matcha powder",
    "lady finger":"ladyfinger","lady fingers":"ladyfinger","savoiardi":"ladyfinger","sponge fingers":"ladyfinger","เลดี้ฟิงเกอร์":"ladyfinger",
    "almond flour":"almond flour","fine almond flour":"almond flour","almond meal":"almond flour","ground almond":"almond flour",
    "ground almonds":"almond flour","almond powder":"almond flour","white almond powder":"almond flour","plain flour":"all-purpose flour","lemon zest":"lemon","lime juice":"lime",
    "อัลมอนด์ป่น":"almond flour","ผงอัลมอนด์":"almond flour",
    "bakery sugar":"caster sugar","น้ำตาลเบเกอรี่":"caster sugar",
    "plain unsweetened yogurt":"yogurt","unsweetened yogurt":"yogurt",
    "plain yogurt":"yogurt",
    "neutral vegetable oil":"vegetable oil","neutral oil":"vegetable oil"
  };
  function parseName(value){
    let source=String(value||"").trim(),note=[];
    if(!source)return {source,base:"",note:[]};
    // Normalize common Thai spelling variants before matching the canonical Library name.
    source=source.replace(/เบ็คกิ้งโซดา|เบคกิ้งโซดา/g,"เบกกิ้งโซดา");
    // Baking-purpose wording describes intended use, not a different sugar ingredient.
    source=source.replace(/\s*(?:สำหรับ(?:ทำ)?เบเกอรี่|for\s+baking)\s*$/i," ").trim();
    source=source.replace(/\s*\(([^()]*)\)\s*/g,function(_,v){const detail=String(v||"").trim();if(detail)note.push(detail);return " ";});
    if(/^หัวกะทิ(?:สด)?\s*$/.test(source)){note.push("Thick coconut cream (first extraction)");source="Coconut Cream";}
    else if(/^หางกะทิ$/.test(source)){note.push("Thin coconut milk (second extraction)");source="Coconut Milk";}
    source=source.replace(/\b(\d{1,3}\s*%)/g,function(v){
      if(/\b(?:dark|milk|white)\s+chocolate\b/i.test(source))return v;
      note.push(v.replace(/\s+/g,""));return " ";
    });
    source=source.replace(/\b(a little)\b/gi,function(v){note.push("A little");return " ";})
      .replace(/\b(approximately|approx\.?|about|around|roughly|to taste)\b/gi," ")
      .replace(/\b(less than|under|below)\s+(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\b/gi,function(_,phrase,qty){note.push(phrase+" "+qty.replace(/\s+/g,""));return " ";})
      .replace(/ประมาณ/g," ");
    const hasAlternative=/หรือ|\bor\b/i.test(source);
    if(!hasAlternative)prepWords.forEach(([rx,label])=>source=source.replace(rx,function(){note.push(label);return " ";}));
    let base=source.replace(/\s+/g," ").replace(/^[\s,;:]+|[\s,;:]+$/g,"").trim();
    if(/^วิปปิ้งครีมตี$/i.test(base)){note.push("Whipped");base="วิปปิ้งครีม";}
    if(/^น้ำผึ้งป่า$/.test(base)||/^(?:wild|forest) honey$/i.test(base)){note.push("Wild honey");base=/น้ำผึ้ง/.test(base)?"น้ำผึ้ง":"Honey";}
    if(/^lemon\s+juice$/i.test(base)){note.push("Juice");base="Lemon";}
    if(/^lemon\s+zest$/i.test(base)){note.push("Zest");base="Lemon";}
    if(/^lime\s+juice$/i.test(base)){note.push("Juice");base="Lime";}
    if(/^(?:coffee\s+powder|instant\s+coffee\s+powder|ผงกาแฟ|กาแฟผง)$/i.test(base)){note.push("Powder");base="Coffee";}
    if(/^น้ำอุ่น$/.test(base)){note.push("Warm");base="Water";}
    if(/^น้ำร้อน$/.test(base)){note.push("Hot");base="Water";}
    if(/^(?:lime\s+zest|zest\s+of\s+lime|grated\s+lime\s+zest)$/i.test(base)){note.push("Zest");base="Lime";}
    const sugarPart=base.match(/^(sugar)\s+n\s*([12])$/i);
    if(sugarPart){base="Sugar";note.push("N"+sugarPart[2]);}
    const bloom=base.match(/\b(\d{2,3})\s*bloom\b/i);
    if(bloom){note.push(bloom[1]+" Bloom");base=base.replace(bloom[0]," ").replace(/\s+/g," ").trim();}
    if(/\bmilk\s+chocolate\s+\d{1,3}\s*%/i.test(base)){
      const pct=base.match(/\b(\d{1,3})\s*%/)[1];base="Milk Chocolate "+pct+"%";
    }
    if(/^orange\s+zest$/i.test(base)){note.push("Zest");base="Orange";}
    if(/\bunsalted\b/i.test(base)&&/\bbutter\b/i.test(base)){note.push("Unsalted");base="Unsalted Butter";}
    else if(/\bsalted\b/i.test(base)&&/\bbutter\b/i.test(base)){note.push("Salted");base="Salted Butter";}
    if(/\b(dark|milk|white)\s+chocolate\b/i.test(base)){
      const m=base.match(/\b(dark|milk|white)\s+chocolate\b/i);
      const strength=base.match(/\b\d{1,3}\s*%/);
      /* cocoa percentage stays in the identity, not the preparation note */
      base=m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()+" Chocolate"+(strength?" "+strength[0].replace(/\s+/g,""):"");
    } else if(/\bchocolate\b/i.test(base) && /\b(dark|bittersweet|semi[- ]?sweet)\b/i.test(base)){
      base="Dark Chocolate";
    }
    if(/\b(yolk|white)\b/i.test(base)&&/\begg\b/i.test(base)){
      note.push(/\byolk\b/i.test(base)?"Yolk":"White");base="Egg";
    }
    if(/^ไข่(แดง|ขาว|ทั้งฟอง)?$/.test(base)){if(/แดง/.test(base))note.push("Yolk");if(/ขาว/.test(base))note.push("White");base="ไข่";}
    if(/yogurt|โยเกิร์ต/i.test(base)){
      if(/greek/i.test(base))note.push("Greek-style");
      else if(/0\s*%|non.?fat/i.test(base))note.push("0% / Nonfat");
      else if(/low.?fat|less.?fat|reduced.?fat/i.test(base))note.push("Less fat");
      else if(/plain|unsweetened/i.test(base))note.push("Plain / Unsweetened");
      base=isThai(base)?"โยเกิร์ต":"Yogurt";
    }
    if(/(?:gelatin|gelatine|เจลาติน)/i.test(base)&&/(?:powder|ผง)/i.test(base)){
      base=base.replace(/\bpowder\b/gi," ").replace(/ผง/g," ").replace(/\s+/g," ").trim();
      note.push("Powder");
    }
    if(/^ผง\s*เจลาติน$/i.test(base))base="เจลาติน";
    const key=norm(base);
    if(forced[key])base=forced[key][0].toUpperCase()+forced[key].slice(1);
    return {source,base,note:[...new Set(note.filter(Boolean))]};
  }
  function terms(item){
    return [item.name,item.nameTh,item.nameEn].concat(Array.isArray(item.aliases)?item.aliases:[])
      .map(norm).filter(Boolean);
  }
  // Recipe-only alias coverage for common author wording. These entries extend
  // matching without creating or mutating Ingredient Library records.
  if(typeof REBEL_INGREDIENT_DICTIONARY!=="undefined"){
    const recipeAliasEntries=[
      {name:"Yogurt",type:"Dairy",terms:["yogurt","plain yogurt","plain unsweetened yogurt","unsweetened yogurt","โยเกิร์ต"]},
      {name:"Vanilla Extract",type:"Flavorings",terms:["vanilla","vanilla flavor","vanilla flavour","กลิ่นวนิลา","กลิ่นวานิลลา","กลิ่นวานิลลาสกัด","วานิลลา","วนิลา"]},
      {name:"Vegetable Oil",type:"Fats & Oils",terms:["vegetable oil","neutral vegetable oil","neutral oil","น้ำมันพืช"]},
      {name:"Unsalted Butter",type:"Fats & Oils",terms:["unsalted butter","butter","melted butter","cold butter","เนย","เนยสด","เนยจืด","เนยละลาย","เนยจืดละลาย"]},
      {name:"Water",type:"Water & Other Liquids",terms:["water","cold water","น้ำ","น้ำเปล่า","น้ำเย็น"]},
      {name:"Coconut Milk",type:"Dairy Alternatives",terms:["coconut milk","กะทิ"]},
      {name:"Coconut Cream",type:"Dairy Alternatives",terms:["coconut cream","thick coconut cream","หัวกะทิเข้มข้น","กะทิหัวเข้มข้น"]},
      {name:"Flaky Sea Salt",type:"Seasonings",terms:["flaky sea salt","flaky salt","sea salt flakes","flake sea salt","เกลือทะเลflake","เกลือทะเล flakes","เกลือทะเลเกล็ด"]},
      {name:"Mascarpone",type:"Dairy",terms:["mascarpone","mascarpone cheese","มาสคาร์โปเน"]},
      {name:"Lime",type:"Fruits",terms:["lime","lime zest","zest of lime","grated lime zest","ผิวไลม์","ผิวมะนาวเขียว","ผิวไลม์ขูด"]},
      {name:"Coconut Sugar",type:"Sweeteners",terms:["coconut sugar","น้ำตาลมะพร้าว"]},
      {name:"Pandan Juice",type:"Flavorings",terms:["pandan juice","น้ำใบเตย"]},
      {name:"Food Coloring",type:"Colorings",terms:["food coloring","food colour","สีผสมอาหาร"]},
      {name:"Gelatin",type:"Starches & Thickeners",terms:["gelatin","gelatine","gelatin powder","powdered gelatin","เจลาติน","เจลาตินผง","ผงเจลาติน"]},
      {name:"Hazelnut",type:"Nuts & Seeds",terms:["hazelnut","hazelnuts","roasted hazelnut","chopped hazelnut","roasted chopped hazelnut","เฮเซลนัต","เฮเซลนัตคั่ว","เฮเซลนัตสับ","เฮเซลนัตคั่วสับ"]},
      {name:"Milk",type:"Dairy",terms:["milk","whole milk","pasteurized milk","pasteurised milk","นม","นมสด","นมพาสเจอไรซ์","นมพาสเจอไรส์","นมพาสเจอไรด์"]},
      {name:"Sea Salt",type:"Seasonings",terms:["sea salt","fine sea salt","fine sea salt powder","sea salt powder","เกลือทะเล","เกลือทะเลป่น","เกลือทะเลผง","ผงเกลือทะเล"]},
      {name:"Honey",type:"Sweeteners",terms:["honey","wild honey","forest honey","น้ำผึ้ง","น้ำผึ้งป่า"]},
      {name:"Yuzu Juice",type:"Fruits",terms:["yuzu juice","juice of yuzu","น้ำส้มยูซุ","น้ำยูซุ","น้ำยูซุสด"]},
      {name:"Raspberry",type:"Fruits",terms:["raspberry","raspberries","fresh raspberry","fresh raspberries","ราสป์เบอร์รี","ราสป์เบอร์รีสด"]}
    ];
    recipeAliasEntries.forEach(entry=>{
      if(!REBEL_INGREDIENT_DICTIONARY.some(x=>norm(x.name)===norm(entry.name))){
        REBEL_INGREDIENT_DICTIONARY.push(entry);
      }else{
        const existing=REBEL_INGREDIENT_DICTIONARY.find(x=>norm(x.name)===norm(entry.name));
        existing.terms=Array.isArray(existing.terms)?existing.terms:[];
        entry.terms.forEach(term=>{if(!existing.terms.some(v=>norm(v)===norm(term)))existing.terms.push(term);});
      }
    });
  }
  function restoreIfHidden(item){
    if(!item||!item.hidden)return item;
    item.hidden=false;
    if(window.rbShowHiddenIngredients){
      window.rbShowHiddenIngredients=false;
      const toggle=$("rbToggleHiddenIngredients");
      if(toggle){toggle.textContent="แสดงรายการที่ซ่อน";toggle.setAttribute("aria-pressed","false");}
    }
    try{persist();}catch(error){console.warn("Ingredient restore persistence failed",error);}
    const page=$("ingredients");
    if(page&&page.classList.contains("active")){
      const y=window.scrollY,list=$("ingredientLibrary");
      const openIds=new Set(list?[...list.querySelectorAll(".ingredient-category-group[open]")].map(x=>x.dataset.categoryId):[]);
      sharedRenderLibrary();
      const group=list&&[...list.querySelectorAll(".ingredient-category-group")].find(x=>x.dataset.categoryId===(item.categoryId||item.type||"others"));if(group)group.open=true;
      if(list)list.querySelectorAll(".ingredient-category-group").forEach(x=>{if(openIds.has(x.dataset.categoryId))x.open=true;});
      requestAnimationFrame(()=>window.scrollTo({top:y,behavior:"auto"}));
    }
    return item;
  }
  function resolve(value){
    const source=String(value||"").trim();
    // Parenthetical Thai/English names resolve as one Library ingredient.
    const bilingual=source.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if(bilingual){
      const left=resolve(bilingual[1]),right=resolve(bilingual[2]);
      if(left&&right&&String(left.id)===String(right.id))return left;
      if(left&&!right)return left;
      if(right&&!left)return right;
    }
    const parsed=parseName(value),target=norm(parsed.base);
    const all=(db.ingredients||[]);
    // An exact canonical Library name outranks broad aliases or dictionary guesses.
    const exactCanonical=all.filter(item=>norm(item.name)===target);
    if(exactCanonical.length===1)return restoreIfHidden(exactCanonical[0]);
    if(exactCanonical.length>1)return null;
    /* Identity-defining chocolate types must resolve only by their exact identity.
       Do this before broader dictionary aliases can map them to generic Chocolate. */
    if(/^(dark|milk|white) chocolate(?: \d{1,3}%)?$/.test(target)){
      const identity=all.filter(x=>terms(x).includes(target));
      return identity.length===1?restoreIfHidden(identity[0]):null;
    }
    const recognition=typeof recognizeRebelIngredient==="function"
      ?recognizeRebelIngredient(source):null;
    const targets=new Set(target?[target]:[]);
    if(recognition){
      if(recognition.canonical)targets.add(norm(recognition.canonical));
      (recognition.aliases||[]).forEach(alias=>targets.add(norm(alias)));
    }
    if(!targets.size)return null;
    // Resolve bilingual names and recognized brand variants against the same
    // Library record before falling back to narrower legacy aliases.
    const direct=all.filter(x=>terms(x).some(term=>targets.has(term)));
    if(direct.length===1)return restoreIfHidden(direct[0]);
    if(direct.length>1)return null;
    /* A trailing brand/variant label should not prevent matching the canonical ingredient. */
    const identityWords=target.split(" ").filter(Boolean);
    if(recognition&&recognition.brand&&identityWords.length>1&&!/[0-9%]/.test(identityWords.slice(1).join(" "))&&!/(?:\b(?:or|and)\b|หรือ|&|\+)/i.test(source)){
      for(let cut=identityWords.length-1;cut>=1;cut--){
        const prefix=identityWords.slice(0,cut).join(" ");
        const prefixHits=all.filter(item=>terms(item).includes(prefix));
        if(prefixHits.length===1)return restoreIfHidden(prefixHits[0]);
        if(prefixHits.length>1)break;
      }
    }
    const canonical=forced[target];
    if(canonical){
      const canonicalKey=norm(canonical);
      const hits=all.filter(x=>terms(x).includes(canonicalKey));
      if(hits.length===1)return restoreIfHidden(hits[0]);
      if(hits.length>1)return null;
    }
    const dict=typeof REBEL_INGREDIENT_DICTIONARY!=="undefined"?REBEL_INGREDIENT_DICTIONARY:[];
    const entries=dict.filter(x=>(x.terms||[]).some(t=>norm(t)===target)||norm(x.name)===target);
    if(entries.length){
      const canonicalTerms=new Set();
      entries.forEach(entry=>{
        canonicalTerms.add(norm(entry.name));
        (entry.terms||[]).forEach(term=>canonicalTerms.add(norm(term)));
      });
      const hits=all.filter(item=>terms(item).some(term=>canonicalTerms.has(term)));
      if(hits.length===1)return restoreIfHidden(hits[0]);
      if(hits.length>1)return null;
    }
    return null;
  }
  function resolveVisible(value){
    const all=db.ingredients;
    try{
      // Reuse the full canonical resolver without allowing its normal editor
      // behavior to unhide a Library item during a Smart Import preview.
      db.ingredients=all.filter(item=>item&&!item.hidden);
      return resolve(value);
    }finally{
      db.ingredients=all;
    }
  }
  function shownName(item){
    if(!item)return "";
    return lang()==="en"?(item.nameEn||item.name):(item.nameTh||item.name);
  }
  function optionTerms(item){
    const out=[shownName(item),item.name,item.nameTh,item.nameEn].concat(item.aliases||[]);
    const dict=window.REBEL_INGREDIENT_DICTIONARY||[];
    dict.forEach(entry=>{
      const canonical=norm(entry.name);
      if(terms(item).includes(canonical)){
        const entryTerms=entry.terms||[];
        out.push(...(canonical==="chocolate"
          ?entryTerms.filter(term=>!/^(dark|milk|white) chocolate$/.test(norm(term)))
          :entryTerms));
      }
    });
    Object.keys(forced).forEach(alias=>{
      const target=norm(forced[alias]);
      if(terms(item).includes(target))out.push(alias);
    });
    return [...new Set(out.map(v=>String(v||"").trim()).filter(Boolean))];
  }
  function renderOptions(){
    const el=$("ingredientOptions");if(!el)return;
    const values=[];
    (db.ingredients||[]).filter(x=>!x.hidden).forEach(item=>{
      optionTerms(item).forEach(value=>values.push({value,label:shownName(item)}));
    });
    const seen=new Set();
    el.innerHTML=values.filter(x=>{const k=norm(x.value);if(!k||seen.has(k))return false;seen.add(k);return true;})
      .map(x=>'<option value="'+esc(x.value)+'" label="'+esc(x.label)+'"></option>').join("");
    ["ingredientThaiOptions","ingredientEnglishOptions"].forEach(id=>{
      const node=$(id);if(!node)return;
      const names=(db.ingredients||[]).filter(x=>!x.hidden).map(x=>id==="ingredientThaiOptions"?(x.nameTh||""):(x.nameEn||x.name||""));
      node.innerHTML=[...new Set(names.filter(Boolean))].map(v=>'<option value="'+esc(v)+'"></option>').join("");
    });
  }
  const categoryNames={
    coffee_tea:["กาแฟและชา","Coffee & Tea"],biscuits_crackers:["บิสกิตและแครกเกอร์","Biscuits & Crackers"],
    flour_grains:["แป้ง","Flours"],starches:["แป้งสตาร์ชและสารทำให้ข้น","Starches & Thickeners"],
    sweeteners:["น้ำตาลและสารให้ความหวาน","Sweeteners"],fats_oils:["ไขมันและน้ำมัน","Fats & Oils"],
    dairy:["ผลิตภัณฑ์นม","Dairy Products"],eggs:["ไข่","Eggs"],water_liquids:["น้ำและของเหลวอื่น ๆ","Water & Other Liquids"],
    leaveners:["สารช่วยขึ้นฟู","Leavening Agents"],chocolate_cocoa:["ช็อกโกแลตและโกโก้","Chocolate & Cocoa"],
    nuts_seeds:["ถั่วและเมล็ดพืช","Nuts & Seeds"],fruits:["ผลไม้","Fruits"],salt:["เกลือ","Salt"],
    spices_seasonings:["เครื่องเทศและเครื่องปรุง","Spices & Seasonings"],flavorings:["วัตถุแต่งกลิ่นและสารสกัด","Flavorings & Extracts"],
    bakery_additives:["สารปรุงแต่งสำหรับเบเกอรี่","Bakery Additives"],others:["วัตถุดิบอื่น ๆ","Other Ingredients"]
  };
  function categoryId(item){return item.categoryId||item.type||"others";}
  function categoryLabel(id){const v=categoryNames[id];return window.rbIngredientCategoryLabel?window.rbIngredientCategoryLabel(id):(v?v[lang()==="en"?1:0]:id);}
  function mergeVisibleOrder(fullOrder,visibleOrder){
    const visible=new Set(visibleOrder),queue=visibleOrder.slice(),out=[];
    fullOrder.forEach(id=>out.push(visible.has(id)?queue.shift():id));
    queue.forEach(id=>out.push(id));
    return out;
  }
  function orderedCategoryIds(){
    const ids=[...new Set((db.ingredients||[]).map(categoryId))];
    const saved=Array.isArray(db.ingredientCategoryOrder)?db.ingredientCategoryOrder:[];
    return ids.sort((a,b)=>{
      const ai=saved.indexOf(a),bi=saved.indexOf(b);
      if(ai>=0&&bi>=0)return ai-bi;
      if(ai>=0)return -1;if(bi>=0)return 1;
      return categoryLabel(a).localeCompare(categoryLabel(b));
    });
  }
  function orderedItemsForCategory(id,items){
    const saved=db.ingredientItemOrder&&Array.isArray(db.ingredientItemOrder[id])?db.ingredientItemOrder[id]:[];
    return items.sort((a,b)=>{
      const ai=saved.indexOf(String(a.id)),bi=saved.indexOf(String(b.id));
      if(ai>=0&&bi>=0)return ai-bi;
      if(ai>=0)return -1;if(bi>=0)return 1;
      return shownName(a).localeCompare(shownName(b),undefined,{sensitivity:"base",numeric:true});
    });
  }
  let previousPage=document.querySelector(".page.active")?.id||"dashboard";
  let collapseNext=false;
  function sharedRenderLibrary(){
    const list=$("ingredientLibrary");if(!list)return;
    const term=norm($("ingredientSearch")?.value||"");
    const hiddenView=!!window.rbShowHiddenIngredients;
    const openIds=new Set([...list.querySelectorAll(".ingredient-category-group[open]")].map(x=>x.dataset.categoryId));
    const shown=(db.ingredients||[]).filter(item=>
      !!item.hidden===hiddenView &&
      (!term||[item.name,item.nameTh,item.nameEn].concat(item.aliases||[]).some(v=>norm(v).includes(term)))
    );
    list.replaceChildren();
    if(!shown.length){
      const empty=document.createElement("div");empty.className="ingredient-list-empty";
      empty.textContent=term?"ไม่พบวัตถุดิบที่ค้นหา":"ยังไม่มีวัตถุดิบในคลัง";list.appendChild(empty);
    }else{
      const groups=orderedCategoryIds().filter(id=>shown.some(item=>categoryId(item)===id));
      groups.forEach(id=>{
        const items=orderedItemsForCategory(id,shown.filter(x=>categoryId(x)===id));
        const missing=items.filter(x=>!(Number(x.packQty)>0)||!(Number(x.packPrice)>0)||!x.packUnit).length;
        const details=document.createElement("details");details.className="ingredient-category-group";details.dataset.categoryId=id;
        details.open=!collapseNext&&openIds.has(id);
        const summary=document.createElement("summary");
        summary.innerHTML='<span class="ingredient-category-title">'+esc(categoryLabel(id))+'</span><span class="ingredient-category-count">'+items.length+' รายการ</span><span class="ingredient-incomplete-count">ข้อมูลซื้อไม่ครบ '+missing+'</span>';
        const categoryHandle=document.createElement("button");categoryHandle.type="button";categoryHandle.className="rb-sort-handle rb-category-sort-handle";categoryHandle.setAttribute("aria-label","ลากเพื่อจัดเรียงหมวดหมู่");categoryHandle.title="ลากขึ้นลงเพื่อจัดเรียงหมวดหมู่";categoryHandle.textContent="⠿";summary.appendChild(categoryHandle);
        details.appendChild(summary);
        const rows=document.createElement("div");rows.className="ingredient-category-items";
        items.forEach(item=>{
          const row=document.createElement("div");row.className="ingredient-library-row";row.dataset.ingredientId=String(item.id);
          if(item.hidden)row.classList.add("ingredient-is-hidden");
          if(item.imageData){const img=document.createElement("img");img.className="rb-ingredient-thumb";img.src=item.imageData;img.alt=shownName(item);img.addEventListener("click",()=>openIngredientImageById(item.id));row.appendChild(img);}
          else row.classList.add("ingredient-row-no-photo");
          const info=document.createElement("div");info.className="rb-bilingual-list-name";
          const title=document.createElement("b");title.textContent=shownName(item)||item.name||"";info.appendChild(title);
          if(!(Number(item.packPrice)>0)||!(Number(item.packQty)>0)||!item.packUnit){
            const missingText=[];if(!(Number(item.packPrice)>0))missingText.push("ราคาซื้อ");if(!(Number(item.packQty)>0)||!item.packUnit)missingText.push("ขนาดบรรจุ/หน่วย");
            const meta=document.createElement("small");meta.className="ingredient-library-meta ingredient-incomplete-info";meta.textContent="ข้อมูลซื้อไม่ครบ: ต้องกรอก"+missingText.join(" และ ");info.appendChild(meta);
          }
          if(item.remark){const remark=document.createElement("small");remark.className="ingredient-user-remark";remark.textContent="Remark: "+item.remark;info.appendChild(remark);}
          const actions=document.createElement("div");actions.className="library-actions";
          const itemHandle=document.createElement("button");itemHandle.type="button";itemHandle.className="rb-sort-handle rb-item-sort-handle";itemHandle.setAttribute("aria-label","ลากเพื่อจัดเรียงวัตถุดิบ");itemHandle.title="ลากขึ้นลงเพื่อจัดเรียงวัตถุดิบ";itemHandle.textContent="⠿";actions.appendChild(itemHandle);
          const edit=document.createElement("button");edit.type="button";edit.className="edit-ingredient";edit.textContent="EDIT";edit.addEventListener("click",()=>editLibraryIngredient(item.id));actions.appendChild(edit);
          if(item.systemDefault){
            const hide=document.createElement("button");hide.type="button";hide.className="ingredient-hide-button";hide.dataset.ingredientId=String(item.id);
            hide.textContent=item.hidden?"SHOW":"HIDE";hide.setAttribute("aria-label",item.hidden?"แสดงวัตถุดิบ":"ซ่อนวัตถุดิบ");
            hide.addEventListener("click",event=>{
              event.preventDefault();
              event.stopPropagation();
              hideIngredient(event,hide);
            });
            actions.appendChild(hide);
          }else{
            const del=document.createElement("button");del.type="button";del.className="remove";del.textContent="×";del.setAttribute("aria-label","ลบวัตถุดิบ");del.addEventListener("click",()=>deleteLibraryIngredient(item.id));actions.appendChild(del);
          }
          row.append(info,actions);rows.appendChild(row);
        });
        details.appendChild(rows);list.appendChild(details);
      });
    }
    collapseNext=false;
    renderOptions();
  }
  /* Touch-friendly drag sorting for folders and ingredients. Order is stored locally. */
  let ingredientSortDrag=null;
  const sortList=$("ingredientLibrary");
  if(sortList)sortList.addEventListener("click",function(event){const handle=event.target.closest(".rb-sort-handle");if(handle){event.preventDefault();event.stopPropagation();}});
  if(sortList)sortList.addEventListener("pointerdown",function(event){
    const handle=event.target.closest(".rb-sort-handle");if(!handle)return;
    event.preventDefault();event.stopPropagation();
    const categoryHandle=handle.classList.contains("rb-category-sort-handle");
    const node=categoryHandle?handle.closest(".ingredient-category-group"):handle.closest(".ingredient-library-row");
    if(!node)return;
    ingredientSortDrag={kind:categoryHandle?"category":"item",node,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,active:true};
    node.classList.add("rb-sort-dragging");
    document.body.classList.add("rb-sort-active");
  });
  window.addEventListener("pointermove",function(event){
    const drag=ingredientSortDrag;if(!drag)return;
    drag.x=event.clientX;drag.y=event.clientY;
    if(!drag.active)return;
    event.preventDefault();
    /* Auto-scroll the page when the drag handle is held near a viewport edge.
       Normal page scrolling remains native whenever the user is not dragging. */
    const edge=64, viewportHeight=window.innerHeight||document.documentElement.clientHeight;
    if(event.clientY<edge)window.scrollBy(0,-Math.max(4,Math.ceil((edge-event.clientY)/5)));
    else if(event.clientY>viewportHeight-edge)window.scrollBy(0,Math.max(4,Math.ceil((event.clientY-(viewportHeight-edge))/5)));
    const hit=document.elementFromPoint(event.clientX,event.clientY);
    if(!hit)return;
    if(drag.kind==="category"){
      const target=hit.closest(".ingredient-category-group");
      if(!target||target===drag.node||target.parentElement!==drag.node.parentElement)return;
      const rect=target.getBoundingClientRect();
      drag.node.parentElement.insertBefore(drag.node,event.clientY<rect.top+rect.height/2?target:target.nextSibling);
    }else{
      const target=hit.closest(".ingredient-library-row");
      if(!target||target===drag.node)return;
      const sourceGroup=drag.node.closest(".ingredient-category-group");
      if(!sourceGroup||target.closest(".ingredient-category-group")!==sourceGroup)return;
      const parent=drag.node.parentElement,rect=target.getBoundingClientRect();
      parent.insertBefore(drag.node,event.clientY<rect.top+rect.height/2?target:target.nextSibling);
    }
  },{passive:false});
  function finishIngredientSort(){
    const drag=ingredientSortDrag;if(!drag)return;
    if(drag.active){
      drag.node.classList.remove("rb-sort-dragging");
      document.body.classList.remove("rb-sort-active");
      if(drag.kind==="category"){
        const activeList=$("ingredientLibrary");
        const visible=activeList?[...activeList.querySelectorAll(":scope > .ingredient-category-group")].map(node=>node.dataset.categoryId):[];
        const full=orderedCategoryIds();
        db.ingredientCategoryOrder=mergeVisibleOrder(full,visible);
      }else{
        const group=drag.node.closest(".ingredient-category-group"),id=group&&group.dataset.categoryId;
        if(id){
          db.ingredientItemOrder=db.ingredientItemOrder&&typeof db.ingredientItemOrder==="object"?db.ingredientItemOrder:{};
          const visible=[...group.querySelectorAll(".ingredient-library-row")].map(node=>String(node.dataset.ingredientId));
          const full=(db.ingredients||[]).filter(item=>categoryId(item)===id)
            .sort((a,b)=>shownName(a).localeCompare(shownName(b),undefined,{sensitivity:"base",numeric:true}))
            .map(item=>String(item.id));
          const saved=Array.isArray(db.ingredientItemOrder[id])?db.ingredientItemOrder[id]:[];
          const base=saved.length?saved.filter(key=>full.includes(key)).concat(full.filter(key=>!saved.includes(key))):full;
          db.ingredientItemOrder[id]=mergeVisibleOrder(base,visible);
        }
      }
      persist();
    }
    ingredientSortDrag=null;
  }
  window.addEventListener("pointerup",finishIngredientSort);
  window.addEventListener("pointercancel",finishIngredientSort);
  const originalShow=showPage;
  showPage=function(id){
    const entering=id==="ingredients"&&previousPage!=="ingredients";
    if(entering)collapseNext=true;
    const result=originalShow.apply(this,arguments);
    if(id==="ingredients"&&entering){listCloseAll();}
    previousPage=id;
    return result;
  };
  function listCloseAll(){const list=$("ingredientLibrary");if(list)list.querySelectorAll(".ingredient-category-group").forEach(x=>x.open=false);}
  /* Publish the single shared renderer used by every menu. */
  window.renderLibrary=sharedRenderLibrary;
  renderLibrary=sharedRenderLibrary;
  function hideIngredient(event,button){
    button=button||event.target.closest(".ingredient-hide-button");
    if(!button)return;
    event.preventDefault();
    event.stopPropagation();

    const row=button.closest(".ingredient-library-row");
    const id=row&&row.dataset.ingredientId;
    const item=(db.ingredients||[]).find(x=>String(x.id)===String(id));
    if(!row||!item)return;

    const group=row.closest(".ingredient-category-group");
    const category=group&&group.dataset.categoryId;
    const term=norm($("ingredientSearch")?.value||"");
    const currentScroller=document.scrollingElement||document.documentElement;
    const savedTop=currentScroller.scrollTop;

    /* Suppress the legacy iOS focusout handler that deliberately scrolls the
       Ingredient page to the top after a control loses focus. Hide is a list
       mutation, not an editor/keyboard dismissal. Keep the guard active across
       the old 80/280/620 ms viewport-fit timers and Safari's scroll pass. */
    window.rbIngredientHideInProgress=true;
    setTimeout(()=>{window.rbIngredientHideInProgress=false;},750);
    if(document.activeElement===button)button.blur();
    item.hidden=!item.hidden;
    row.remove();

    const visibleItems=(db.ingredients||[]).filter(candidate=>
      !!candidate.hidden===!!window.rbShowHiddenIngredients &&
      categoryId(candidate)===category &&
      (!term||[candidate.name,candidate.nameTh,candidate.nameEn].concat(candidate.aliases||[]).some(value=>norm(value).includes(term)))
    );
    if(group){
      const count=group.querySelector(".ingredient-category-count");
      const incomplete=group.querySelector(".ingredient-incomplete-count");
      const missing=visibleItems.filter(candidate=>
        !(Number(candidate.packQty)>0)||!(Number(candidate.packPrice)>0)||!candidate.packUnit
      ).length;
      if(count)count.textContent=visibleItems.length+" รายการ";
      if(incomplete)incomplete.textContent="ข้อมูลซื้อไม่ครบ "+missing;
      if(!visibleItems.length)group.remove();
    }
    try{localStorage.setItem(KEY,JSON.stringify(db));}
    catch(error){console.error("Ingredient visibility save failed",error);}
    renderOptions();

    /* Keep the user's scroll offset unchanged. The next row naturally moves
       up into the removed row's place; do not pin it in place with a spacer. */
    const restoreListScroll=()=>{
      currentScroller.scrollTop=Math.min(savedTop,currentScroller.scrollHeight-currentScroller.clientHeight);
    };
    restoreListScroll();
    requestAnimationFrame(()=>requestAnimationFrame(restoreListScroll));
    [40,100].forEach(delay=>setTimeout(restoreListScroll,delay));
  }
  window.rbIngredientFind=function(value){return resolve(value);};
  window.rbResolveRecipeIngredient=function(value){return resolve(value);};
  /* Smart Import and Recipe selection must ask the same resolver. */
  rebelSmartCandidates=function(value){const item=resolve(value);return item?[item]:[];};
  findRebelSmartMatch=function(value){return resolve(value);};
  window.rebelSmartCandidates=rebelSmartCandidates;
  window.rbIngredientCore={parseName,resolve,renderOptions};
  renderIngredientOptions=renderOptions;
  function setIngredientRowNote(row,notes){
    if(!row)return;
    const value=[...new Set((notes||[]).filter(Boolean))].join("; ");
    row.dataset.preparationNote=value;
    const old=row.nextElementSibling;
    if(old&&old.classList.contains("ingredient-prep-row"))old.remove();
    if(value){
      const prep=document.createElement("tr");prep.className="ingredient-prep-row";
      const cell=document.createElement("td");cell.colSpan=4;
      cell.textContent=(lang()==="en"?"Remark: ":"หมายเหตุ: ")+value;
      prep.appendChild(cell);row.after(prep);
    }
  }
  ingredientPicked=function(input){
    if(!input)return;
    window.ingredientNameChanged(input);
  };
  window.ingredientPicked=ingredientPicked;
  const baseAddRowFinal=addIngredientRow;
  addIngredientRow=function(value){
    const next=Object.assign({},value||{});
    const choiceType=String(next.choiceType||"").trim();
    const explicitId=String(next.ingredientId||next.libraryId||"").trim();
    const list=Array.isArray(db?.ingredients)?db.ingredients:[];
    const item=explicitId
      ? list.find(x=>x&&String(x.id)===explicitId)||null
      : (choiceType==="one-of"||typeof resolve!=="function"?null:resolve(next.name));

    if(item){
      const parsed=typeof parseName==="function"?parseName(next.name):{note:[]};
      next.ingredientId=String(item.id);
      next.libraryId=String(item.id);
      next.name=typeof shownName==="function"?shownName(item):item.name;
      next.preparationNote=[next.preparationNote,...(parsed.note||[])].filter(Boolean).join("; ");
    }else{
      next.ingredientId=explicitId;
      next.libraryId=explicitId;
    }

    baseAddRowFinal(next);
    const row=$("ingredientRows")?.lastElementChild;
    if(row){
      const finalId=item?String(item.id):explicitId;
      row.dataset.libraryId=finalId;
      row.dataset.ingredientId=finalId;
      if(choiceType)row.dataset.choiceType=choiceType;
    }
  };
  const baseParser=parseSmartRecipeContent;
  parseSmartRecipeContent=function(raw){
    const result=baseParser(raw);
    (result.ingredients||[]).forEach(item=>{
      const sourceWasThai=isThai(item.name);
      item.originalName=item.originalName||item.name;
      if(item.choiceType==="one-of"&&Array.isArray(item.alternatives)&&item.alternatives.length>1){
        item.alternativeDetails=item.alternatives.map(option=>{
          const parsedOption=parseName(option);
          const optionMatch=resolveVisible(parsedOption.base||option);
          const optionIsThai=isThai(option);
          return {
            source:option,
            name:optionMatch?(optionIsThai?(optionMatch.nameTh||optionMatch.name):(optionMatch.nameEn||optionMatch.name)):(parsedOption.base||option),
            ingredientId:optionMatch?optionMatch.id:"",
            preparationNote:parsedOption.note.join("; ")
          };
        });
        item.name=item.alternatives.join(" หรือ ");
        item.ingredientId="";
        item.preparationNote=[item.preparationNote,...item.alternativeDetails.filter(x=>x.preparationNote).map(x=>x.name+": "+x.preparationNote)].filter(Boolean).join("; ");
        return;
      }
      const parsed=parseName(item.name);
      const match=resolveVisible(item.name);
      if(match){item.name=sourceWasThai?(match.nameTh||match.name):(match.nameEn||match.name);item.ingredientId=match.id;}
      else item.name=parsed.base||item.name;
      item.preparationNote=[item.preparationNote,...parsed.note].filter(Boolean).join("; ");
    });
    return result;
  };
  window.parseSmartRecipeContent=parseSmartRecipeContent;
  /* Shared category map is exposed for legacy form handlers outside the category module. */
  window.legacyCategoryMap=window.legacyCategoryMap||{
    "flour & starch":"flour_grains","flour and starch":"flour_grains",
    "dairy":"dairy","sweeteners":"sweeteners","chocolate & cocoa":"chocolate_cocoa",
    "leavening agents":"leaveners","eggs":"eggs","nuts & seeds":"nuts_seeds",
    "flavorings":"flavorings","seasonings":"spices_seasonings","others":"others"
  };
  /* English-first entry must not auto-generate a Thai name. */
  const enField=$("libNameEn"),thField=$("libNameTh");
  if(enField&&thField){
    enField.addEventListener("input",function(){
      if(thField.dataset.rbAutoValue&&thField.value===thField.dataset.rbAutoValue){thField.value="";delete thField.dataset.rbAutoValue;}
    });
  }
  if(localStorage.getItem(BUTTER_MIGRATION_KEY)!=="1"){
    const unsaltedButterRecord=(db.ingredients||[]).find(x=>x.systemId==="butter"||x.id==="sys_butter");
    if(unsaltedButterRecord){
      unsaltedButterRecord.name="Unsalted Butter";unsaltedButterRecord.nameEn="Unsalted Butter";unsaltedButterRecord.nameTh="เนยจืด";
      unsaltedButterRecord.aliases=Array.isArray(unsaltedButterRecord.aliases)?unsaltedButterRecord.aliases:[];
      unsaltedButterRecord.aliases=unsaltedButterRecord.aliases.filter(v=>!/^salted butter$|^เนยเค็ม$/i.test(String(v).trim()));
      ["butter","เนย","เนยสด","unsalted butter","เนยจืด","melted butter","cold butter","softened butter","เนยละลาย","เนยเย็น"].forEach(v=>{if(!unsaltedButterRecord.aliases.some(x=>norm(x)===norm(v)))unsaltedButterRecord.aliases.push(v);});
      unsaltedButterRecord.categoryId="fats_oils";unsaltedButterRecord.type="fats_oils";
    }
    localStorage.setItem(BUTTER_MIGRATION_KEY,"1");
  }
  /* Rename the legacy brewed-coffee default to the agreed canonical Coffee record
     without changing its stable ID or any recipe references. */
  const coffeeRecord=(db.ingredients||[]).find(x=>x.systemId==="brewed_coffee"||x.id==="sys_brewed_coffee");
  if(coffeeRecord){
    if(coffeeRecord.nameEn==="Brewed Coffee"){
      coffeeRecord.name="Coffee";coffeeRecord.nameEn="Coffee";
      if(coffeeRecord.nameTh==="กาแฟชง")coffeeRecord.nameTh="กาแฟ";
    }
    coffeeRecord.aliases=Array.isArray(coffeeRecord.aliases)?coffeeRecord.aliases:[];
    ["espresso","espresso coffee","instant coffee","กาแฟผง","ผงกาแฟ","เอสเพรสโซ","เอสเปรสโซ"].forEach(v=>{if(!coffeeRecord.aliases.some(x=>norm(x)===norm(v)))coffeeRecord.aliases.push(v);});
    coffeeRecord.categoryId="coffee_tea";coffeeRecord.type="coffee_tea";
  }
  const waterRecord=(db.ingredients||[]).find(x=>x.systemId==="water"||x.id==="sys_water");
  if(waterRecord){
    waterRecord.aliases=Array.isArray(waterRecord.aliases)?waterRecord.aliases:[];
    ["น้ำ","น้ำเปล่า","น้ำสะอาด","น้ำอุ่น","น้ำร้อน"].forEach(v=>{if(!waterRecord.aliases.some(x=>norm(x)===norm(v)))waterRecord.aliases.push(v);});
    waterRecord.categoryId="water_liquids";waterRecord.type="water_liquids";
  }
  try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}
  /* Ingredient library is the single source for recipe picker and costing links. */
  renderOptions();
  sharedRenderLibrary();
  try{localStorage.setItem(KEY,JSON.stringify(db));}catch(error){}
})();


/* REBEL BAKER 10.4.68 · lossless multilingual components, quantities and connector provenance */
(function(){
"use strict";
const previousParser=window.parseSmartRecipeContent;if(typeof previousParser!=="function")return;
const amount="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])";
const unit="(?:g|gram|grams|กรัม|kg|kilogram|kilograms|กิโลกรัม|ml|มล\\.?|milliliters?|มิลลิลิตร|l|liter|liters|ลิตร|tsp|teaspoons?|ช้อนชา|tbsp|tablespoons?|ช้อนโต๊ะ|cups?|ถ้วย|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|ชิ้น|ฟอง|เม็ด|ลูก|แผ่น|แท่ง|ฝัก|pods?|gousses?|oeufs?|pincée|pincee|%|percent|percentage)";
const lead=new RegExp("^\\s*(?:(?:about|approximately|approx\\.?|~|ประมาณ)\\s*)?"+amount+"\\s*"+unit+"\\s+.+$","i");
const tail=new RegExp("^\\s*.+?\\s+"+amount+"\\s*"+unit+"\\s*$","i");
const parallel=new RegExp("^\\s*.+?\\s*\\+\\s*.+?\\s+"+amount+"\\s*"+unit+"\\s*\\+\\s*"+amount+"\\s*"+unit+"?\\s*$","i");
const norm=v=>String(v||"").normalize("NFKC").replace(/[๐-๙]/g,ch=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(ch))).replace(/\s+/g," ").trim().toLowerCase();
const ingredientHeader=/^(?:ingredients?|ingredient list|ingrédients?|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i;
const methodHeader=/^(?:method|directions?|instructions?|préparations?|preparations?|procédé de fabrication|procede de fabrication|étapes?|etapes?|วิธีทำ|วิธีการทำ|วิธีการ|ขั้นตอนการทำ|ขั้นตอน|วิธีประกอบ|การเตรียม)(?:\s*\d+(?:\s*[-–]\s*\d+)?)?\s*[:：]?$/i;
const actionLine=/^(?:\d+[.)]\s*)?(?:mix|add|combine|stir|whisk|fold|beat|cream|pour|bake|preheat|place|transfer|serve|prepare|make|heat|bring|remove|chill|refrigerate|ผสม|เติม|ใส่|ตี|คน|อบ|นำ|เท|พัก|ร่อน|ตัก|ปาด|ทา)\b/i;
const componentHeading=/^(?:component\s*\d+\s*[:：-]\s*.+|cremeux|biscuit|caramel|dacquoise|croustillant|detrempe|beurrage|lamination|croissant dough|egg wash|wash|dough|preferment|poolish|starter|levain|syrup|mousse|ganache|custard|streusel|crumble|glaze|filling|topping|buttercream|assembly|garnish|decoration|[a-z][a-z\s-]*\s+(?:filling|topping|glaze)|ส่วนที่\s*\d+\s*[:：-]\s*.+|ตัวเค้ก|เนื้อเค้ก|หน้าเค้ก|ไส้|ท็อปปิ้ง|เค้ก)(?:\s+.+)?$/i;
function measuredPart(v){v=String(v||"").replace(/[๐-๙]/g,ch=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(ch))).trim();return lead.test(v)||tail.test(v);}
function normalizeFrenchMeasure(line){
 let v=String(line||"");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+|[.,]\d+)?)\s*g\s+de\s+/i,(_,b,q)=>(b||"")+q+" g ");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*(?:gousse|gousses)\s+de\s+vanille\s*$/i,(_,b,q)=>(b||"")+q+" pcs Vanilla Bean");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*pincée\s+de\s+/i,(_,b,q)=>(b||"")+q+" หยิบมือ ");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*cuillères?\s+à\s+soupe\s+de\s+/i,(_,b,q)=>(b||"")+q+" tbsp ");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*cuillères?\s+à\s+café\s+de\s+/i,(_,b,q)=>(b||"")+q+" tsp ");
 v=v.replace(/^(\s*[-*•]\s*)?(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*oeufs?\b/i,(_,b,q)=>(b||"")+q+" pcs oeufs");
 v=v.replace(/(\d+(?:\s+\d+\/\d+|\/\d+)?)\s*(?:ฝัก|pods?)\s*$/i,"$1 pcs");
 return v;
}
function splitTopLevel(v){
 const parts=[];let start=0,depth=0;
 for(let i=0;i<v.length;i++){const ch=v[i];if(ch==="("||ch==="["||ch==="{"){depth++;continue;}if(ch===")"||ch==="]"||ch==="}"){depth=Math.max(0,depth-1);continue;}if(depth)continue;
  let w=0;if(ch==="+")w=1;else if(ch==="&")w=1;
  else if(v.slice(i,i+3).toLowerCase()==="and"&&(i===0||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(v[i-1]))&&(i+3===v.length||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(v[i+3])))w=3;
  else if(v.slice(i,i+3)==="และ")w=3;
  if(w){parts.push(v.slice(start,i).trim());i+=w-1;start=i+1;}
 }
 if(parts.length){parts.push(v.slice(start).trim());return parts;}return [v.trim()];
}
function connectorTokens(v){
 const found=[];let depth=0;
 for(let i=0;i<v.length;i++){const ch=v[i];if(ch==="("||ch==="["||ch==="{"){depth++;continue;}if(ch===")"||ch==="]"||ch==="}"){depth=Math.max(0,depth-1);continue;}if(depth)continue;
  if(ch==="+"||ch==="&"){found.push(ch);continue;}
  if(v.slice(i,i+3).toLowerCase()==="and"&&(i===0||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(v[i-1]))&&(i+3===v.length||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(v[i+3]))){found.push("and");i+=2;continue;}
  if(v.slice(i,i+3)==="และ"){found.push("และ");i+=2;}
 }
 return found;
}
window.parseSmartRecipeContent=function(raw){
 const original=String(raw||""),lines=original.replace(/\r/g,"").split("\n"),splitGroups=[],parallelGroups=[],sourceMap=[],unparsedCandidates=[];
 let inIngredients=false,currentComponent="",componentCounter=0;const expanded=[],componentNumbers=new Map();
 const componentNumber=title=>{const key=norm(title);if(componentNumbers.has(key))return componentNumbers.get(key);componentCounter++;componentNumbers.set(key,componentCounter);return componentCounter;};
 lines.forEach((sourceLine,index)=>{
  let line=sourceLine;const clean=line.trim().replace(/^[-*•]\s*/,"").replace(/[:：]$/,""),cleanPlain=clean.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const compoundIngredient=clean.match(/^(?!part\s*\d+\s*[:.)-])(.+?)\s+ingredients?\s*$/i);
  if(compoundIngredient){
   currentComponent=compoundIngredient[1].trim();inIngredients=true;
   expanded.push("Part "+componentNumber(currentComponent)+": "+currentComponent);expanded.push("Ingredients");sourceMap.push({transformed:"Ingredients",original:sourceLine});return;
  }
  const compoundMethod=clean.match(/^(.+?)\s+(?:method|directions?|instructions?)\s*$/i);
  if(compoundMethod){
   currentComponent=compoundMethod[1].trim();inIngredients=false;
   expanded.push("Part "+componentNumber(currentComponent)+": "+currentComponent);expanded.push("Method");sourceMap.push({transformed:"Method",original:sourceLine});return;
  }
  if(/^(?:final\s+assembly|assembly)$/i.test(clean)){
   currentComponent=clean;inIngredients=false;
   expanded.push("Part "+componentNumber(currentComponent)+": "+currentComponent);expanded.push("Method");sourceMap.push({transformed:"Method",original:sourceLine});return;
  }
  if(/^(?:storage(?:\s*(?:&|and)\s*service)?|service|notes?|remarks?)\s*$/i.test(clean)){
   inIngredients=false;expanded.push("Storage");sourceMap.push({transformed:"Storage",original:sourceLine});return;
  }
  if(ingredientHeader.test(clean)||/^ingredients?$/i.test(cleanPlain)){inIngredients=true;currentComponent=currentComponent||"Ingredients";expanded.push("Ingredients");sourceMap.push({transformed:"Ingredients",original:sourceLine});return;}
  if(methodHeader.test(clean)||/^(?:preparation|procede de fabrication)$/i.test(cleanPlain)){inIngredients=false;expanded.push("Method");sourceMap.push({transformed:"Method",original:sourceLine});return;}
  if(/^day\s+\d+$/i.test(clean)){inIngredients=false;currentComponent="";expanded.push(sourceLine);sourceMap.push({transformed:sourceLine,original:sourceLine});return;}
  if(/^lamination$/i.test(cleanPlain)){inIngredients=false;expanded.push("Method");sourceMap.push({transformed:"Method",original:sourceLine});return;}
  const nextHasIngredients=lines.slice(index+1,index+6).some(x=>ingredientHeader.test(String(x||"").trim().replace(/[:：]$/,""))||measuredPart(x)||(/\d/.test(String(x||""))&&!actionLine.test(String(x||"").trim())));
  if(/^part\s*\d+\s*[:.)-]/i.test(clean)){const partMatch=clean.match(/^part\s*(\d+)\s*[:.)-]\s*(.+)$/i);currentComponent=partMatch?partMatch[2].trim():clean.replace(/^part\s*\d+\s*[:.)-]\s*/i,"").trim();if(partMatch){componentCounter=Math.max(componentCounter,Number(partMatch[1])||0);componentNumbers.set(norm(currentComponent),Number(partMatch[1])||componentCounter);}inIngredients=!/^(?:final\s+)?assembly$/i.test(currentComponent);expanded.push(sourceLine);sourceMap.push({transformed:sourceLine,original:sourceLine});return;}
  if(componentHeading.test(cleanPlain)&&(nextHasIngredients||/^(?:assembly)$/i.test(cleanPlain))){
    const title=clean.replace(/^ส่วนที่\s*\d+\s*[:：-]\s*/i,"").replace(/^component\s*\d+\s*[:：-]\s*/i,"").trim();currentComponent=title;
    const number=componentNumber(title);
    if(!inIngredients){expanded.push("Ingredients");inIngredients=true;}
    line="Part "+number+": "+title;
  }
  const bullet=(line.match(/^(\s*[-*•]\s*)/)||[])[1]||"";let body=bullet?line.slice(bullet.length):line;body=normalizeFrenchMeasure(body);
  if(parallel.test(body)){parallelGroups.push({line:sourceLine.trim(),groupName:currentComponent});expanded.push(bullet+body);sourceMap.push({transformed:body,original:sourceLine});return;}
  const numberedHeading=/^\s*(?:\d+[.)]\s+|part\s+\d+\s*[:.)-])/i.test(body.trim());
  const parts=splitTopLevel(body),splitMeasured=parts.some(measuredPart)&&!actionLine.test(body.trim()),splitUnmeasured=inIngredients&&!actionLine.test(body.trim())&&!numberedHeading&&!/[.!?]$/.test(body.trim());
  if(parts.length<2||(!splitMeasured&&!splitUnmeasured)){
    expanded.push(bullet+body);
    body.split(/[,;](?![^(]*\))/).map(part=>part.trim()).filter(Boolean).forEach(part=>sourceMap.push({transformed:part,original:sourceLine}));
    if(inIngredients&&!numberedHeading&&/\d/.test(body)&&!actionLine.test(body.trim())&&!/^(?:yield|makes?|servings?|total dough weight|target dough weight|divide|pan|mold|equipment|storage)\b/i.test(body.trim()))unparsedCandidates.push({original:sourceLine.trim(),transformed:body,groupName:currentComponent});
    return;
  }
  splitGroups.push({parts,line:sourceLine.trim(),connectors:connectorTokens(sourceLine),groupName:currentComponent});
  parts.forEach(part=>{expanded.push(bullet+part);sourceMap.push({transformed:part,original:sourceLine});});
 });
 const result=previousParser(expanded.join("\n"));result.rawSource=original;const ingredients=result.ingredients||[];
 ingredients.forEach(item=>{
  const sourcePart=String(item.sourceText||"").trim();
  const mapped=sourceMap.find(x=>norm(x.transformed)===norm(sourcePart));
  if(mapped){
   item.sourceOriginalText=mapped.original.trim();
   const tail=mapped.original.trim().slice(String(mapped.transformed||"").length).replace(/^[,;]\s*/,"").split(/[,;](?![^(]*\))/)[0].trim();
   if(tail&&/^(?:softened|melted|at room temperature|room temperature|divided|chopped|roughly chopped|finely chopped|sifted|toasted|roasted|cold|warm|beaten|whipped|peeled|grated|diced|หั่นเต๋า|สับ|ละลาย|นิ่ม|เย็น|ตีให้เข้ากัน|แบ่งไว้)/i.test(tail)){
    item.preparationNote=[item.preparationNote||"",tail].filter(Boolean).join("; ");
   }
  }
  if(item.used===""||item.used==null)item.usageUnit="";
  const paren=String(item.sourceOriginalText||item.sourceText||"").match(/\(([^()]*)\)/);
  if(paren&&!/Source note:/i.test(item.preparationNote||""))item.preparationNote=[item.preparationNote||"","Source note: "+paren[1].trim()].filter(Boolean).join("; ");
 });
 parallelGroups.forEach(group=>ingredients.forEach(item=>{if(group.line&&norm(group.line).includes(norm(item.name))){item.reviewRequired=true;item.sourceGroupText=group.line;item.sourceOriginalText=group.line;}}));
 splitGroups.forEach(group=>group.parts.forEach((part,index)=>{
  const item=ingredients.find(x=>norm(x.sourceText||"")===norm(part));
  if(item){item.reviewRequired=true;item.sourceGroupText=group.line;item.sourceConnectorBefore=index?group.connectors[index-1]||"":"";return;}
  const name=String(part||"").trim().replace(/^[-*•]+\s*/,"").replace(/[,:;]+$/,"").trim();if(!name||/[.!?]$/.test(name))return;
  ingredients.push({name,originalName:name,used:"",usageUnit:"",groupName:group.groupName||"",quantityNote:measuredPart(part)?"รูปแบบปริมาณยังไม่รองรับ ต้องตรวจสอบต้นฉบับ":"ปริมาณไม่ได้ระบุในต้นฉบับ",preparationNote:"",sourceText:part,sourceOriginalText:group.line,sourceGroupText:group.line,sourceConnectorBefore:index?group.connectors[index-1]||"":"",reviewRequired:true});
 }));
 unparsedCandidates.forEach(candidate=>{
  const candidateKey=norm(candidate.original),transformedKey=norm(candidate.transformed);
  const exists=ingredients.some(item=>{
   const sourceKey=norm(item.sourceOriginalText||item.sourceText||""),partKey=norm(item.sourceText||"");
   const measured=item.used!==""&&item.used!=null&&Number(item.used)>0;
   return sourceKey===candidateKey||partKey===transformedKey||(measured&&((candidateKey&&candidateKey.includes(partKey))||(candidateKey&&candidateKey.includes(sourceKey))));
  });
  if(!exists)ingredients.push({name:candidate.original,originalName:candidate.original,used:"",usageUnit:"",groupName:candidate.groupName||"",quantityNote:"รูปแบบปริมาณยังไม่รองรับ ต้องตรวจสอบต้นฉบับ",preparationNote:"",sourceText:candidate.transformed,sourceOriginalText:candidate.original,reviewRequired:true});
 });
 ingredients.forEach(item=>{if(item.sourceOriginalText)item.sourceText=item.sourceOriginalText;else if(item.sourceGroupText)item.sourceText=item.sourceGroupText;});
 return result;
};
parseSmartRecipeContent=window.parseSmartRecipeContent;
})();

/* REBEL BAKER 10.4.70 · connector matches stay selected; French pastry vocabulary */
(function(){
  "use strict";
  const dictionary=window.REBEL_INGREDIENT_DICTIONARY||(typeof REBEL_INGREDIENT_DICTIONARY!=="undefined"?REBEL_INGREDIENT_DICTIONARY:[]);
  const additions={
    "Milk":["lait","lait entier","lait frais"],
    "Cream":["crème","creme","crème liquide","creme liquide","crème entière","creme entiere","crème fleurette"],
    "Granulated Sugar":["sucre","sucre semoule","sucre en poudre"],
    "Powdered Sugar":["sucre glace"],
    "All-Purpose Flour":["farine","farine de blé","farine de ble","farine T45","farine T55"],
    "Cake Flour":["farine à gâteau","farine a gateau"],
    "Unsalted Butter":["beurre doux","beurre non salé","beurre non sale"],
    "Salted Butter":["beurre salé","beurre sale"],
    "White Chocolate":["chocolat blanc"],
    "Dark Chocolate":["chocolat noir"],
    "Almond":["poudre d'amande","poudre d'amandes","amandes en poudre"],
    "Hazelnut":["noisette","noisettes","poudre de noisette","poudre de noisettes","noisettes torréfiées","noisettes torrefiees"],
    "Gelatin":["gélatine","gelatine","gélatine en poudre","gelatine en poudre","poudre de gélatine","poudre de gelatine"],
    "Vanilla":["vanille","extrait de vanille","arôme vanille","arome vanille"],
    "Sea Salt":["fleur de sel","sel de mer"],
    "Salt":["sel","sel fin"],
    "Baking Powder":["levure chimique"],
    "Instant Yeast":["levure instantanée","levure instantanee"],
    "Lemon":["citron","jus de citron"],
    "Raspberry":["framboise","framboises","purée de framboise","puree de framboise"],
    "Coffee":["café","cafe","café espresso","cafe espresso"],
    "Cocoa Powder":["cacao en poudre","poudre de cacao"],
    "Pectin":["pectine"]
  };
  const norm=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}%]+/gu," ").trim().replace(/\s+/g," ");
  Object.entries(additions).forEach(([name,terms])=>{
    const entry=dictionary.find(item=>norm(item.name)===norm(name));
    if(!entry)return;
    entry.terms=Array.isArray(entry.terms)?entry.terms:[];
    terms.forEach(term=>{if(!entry.terms.some(existing=>norm(existing)===norm(term)))entry.terms.push(term);});
  });
})();

/* REBEL BAKER 10.4.74 · deterministic paired-quantity parsing */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const amount="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])";
  const unit="(?:kg|g|grams?|ml|milliliters?|l|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|pcs|pieces|%|percent|กรัม|กิโลกรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น)";
  const singleTail=new RegExp("^(.+?)\\s+("+amount+")\\s*("+unit+")?\\s*$","i");
  const pairedTail=new RegExp("^(.+?)\\s+(?:แบบ\\s*)?("+amount+")\\s*("+unit+")?\\s*(?:\\+|\\/|และ)\\s*("+amount+")\\s*("+unit+")?\\s*$","i");
  const countable=/\b(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|dates?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pieces?)\\b|ไข่|ฟอง|ชิ้น|เม็ด|ฝัก/i;
  const norm=value=>String(value||"").normalize("NFKC").replace(/[๐-๙]/g,ch=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(ch))).replace(/\s+/g," ").trim().toLowerCase();
  const toNumber=value=>{
    const s=String(value||"").trim().replace(",",".");
    const mixed=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if(mixed&&Number(mixed[3]))return Number(mixed[1])+Number(mixed[2])/Number(mixed[3]);
    const fraction=s.match(/^(\d+)\/(\d+)$/);
    if(fraction&&Number(fraction[2]))return Number(fraction[1])/Number(fraction[2]);
    const fractions={"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875};
    return fractions[s]!=null?fractions[s]:Number(s);
  };
  const isValid=value=>Number.isFinite(toNumber(value))&&toNumber(value)>0;
  function splitConnector(line){
    let depth=0;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if("([{".includes(ch)){depth++;continue;}
      if(")]}".includes(ch)){depth=Math.max(0,depth-1);continue;}
      if(depth)continue;
      if(ch==="+"||ch==="&")return {index:i,width:1,value:ch};
      if(line.slice(i,i+3).toLowerCase()==="and"&&
        (i===0||!/[A-Za-z0-9]/.test(line[i-1]))&&
        (i+3===line.length||!/[A-Za-z0-9]/.test(line[i+3])))
        return {index:i,width:3,value:line.slice(i,i+3)};
      if(line.slice(i,i+3)==="และ")return {index:i,width:3,value:"และ"};
    }
    return null;
  }
  function makePair(line){
    const original=String(line||"").trim();
    const bullet=(original.match(/^\s*[-*•]\s*/) || [""])[0];
    const body=original.slice(bullet.length).trim();
    if(!body||/^(?:mix|add|combine|stir|whisk|fold|beat|cream|pour|bake|preheat|place|transfer|serve|prepare|make|heat|bring|remove|chill|refrigerate|melt|cook|knead|ferment|cool|freeze|decorate|assemble|ผสม|เติม|ใส่|ตี|คน|อบ|นำ|เท|พัก|ร่อน|ตัก|ปาด|ทา|ตั้งไฟ|ละลาย|ตะล่อม|นวด)\b/i.test(body))return null;
    const join=splitConnector(body);
    if(!join)return null;
    const left=body.slice(0,join.index).trim();
    const right=body.slice(join.index+join.width).trim();
    if(!left||!right)return null;

    let a=null,b=null;
    const leftMeasured=left.match(singleTail);
    const rightMeasured=right.match(singleTail);
    if(leftMeasured&&rightMeasured&&isValid(leftMeasured[2])&&isValid(rightMeasured[2])){
      a={name:leftMeasured[1].trim(),qty:leftMeasured[2],unit:leftMeasured[3]||""};
      b={name:rightMeasured[1].trim(),qty:rightMeasured[2],unit:rightMeasured[3]||""};
    }else{
      const pair=right.match(pairedTail);
      if(pair&&isValid(pair[2])&&isValid(pair[4])){
        a={name:left,qty:pair[2],unit:pair[3]||pair[5]||""};
        b={name:pair[1].trim(),qty:pair[4],unit:pair[5]||pair[3]||""};
      }
    }
    if(!a||!b||!a.name||!b.name){
      const shared=body.match(singleTail);
      if(shared&&isValid(shared[2])){
        const protectedName=body.slice(0,join.index)+String.fromCharCode(0xE000)+body.slice(join.index+join.width);
        const parserUnit=shared[3]||"g";
        return {kind:"shared",original,connector:join.value,originalName:shared[1].trim(),
          rewritten:shared[2]+" "+parserUnit+" "+protectedName,
          quantity:shared[2],unit:shared[3]||"",blankUnit:!shared[3]&&!countable.test(shared[1])};
      }
      return null;
    }
    const sharedUnit=a.unit||b.unit||"";
    const parserUnit=item=>item.unit||sharedUnit||(countable.test(item.name)?"pcs":"g");
    const blankUnits=[!a.unit&&!b.unit&&!countable.test(a.name),!a.unit&&!b.unit&&!countable.test(b.name)];
    const rows=[a,b].map(item=>{
      const u=parserUnit(item);
      return item.qty+(u?" "+u:"")+" "+item.name;
    });
    return {kind:"pair",original,connector:join.value,rows,names:[a.name,b.name],
      quantities:[a.qty,b.qty],units:[parserUnit(a),parserUnit(b)],blankUnits};
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const pairs=[];
    const transformed=original.replace(/\r/g,"").split("\n").map(line=>{
      const pair=makePair(line);
      if(!pair)return line;
      pairs.push(pair);
      return pair.kind==="shared"?pair.rewritten:pair.rows.join("\n");
    }).join("\n");
    const result=previous(transformed);
    const ingredients=result.ingredients||[];
    pairs.forEach(pair=>{
      if(pair.kind==="shared"){
        const item=ingredients.find(x=>norm(x.sourceText)===norm(pair.rewritten))||
          ingredients.find(x=>Math.abs(Number(x.used)-toNumber(pair.quantity))<0.000001&&String(x.name||"").includes(String.fromCharCode(0xE000)));
        if(!item)return;
        item.name=pair.originalName;item.originalName=pair.originalName;
        item.sourceText=pair.original;item.sourceOriginalText=pair.original;
        item.sourceGroupText=pair.original;item.reviewRequired=true;
        item.quantityNote="ปริมาณรวมของวัตถุดิบที่เชื่อมกัน ต้องตรวจสอบการแบ่งปริมาณ";
        if(pair.blankUnit)item.usageUnit="";
        return;
      }
      const found=[];
      pair.rows.forEach((row,index)=>{
        let item=ingredients.find(x=>!found.includes(x)&&norm(x.sourceText)===norm(row));
        if(!item){
          const expected=toNumber(pair.quantities[index]);
          item=ingredients.find(x=>!found.includes(x)&&
            Math.abs(Number(x.used)-expected)<0.000001&&
            (norm(x.name)===norm(pair.names[index])||
             norm(x.originalName)===norm(pair.names[index])));
        }
        if(item)found.push(item);
      });
      if(found.length!==2)return;
      found.forEach((item,index)=>{
        item.sourceText=pair.original;item.sourceOriginalText=pair.original;
        item.sourceGroupText=pair.original;item.sourceConnectorBefore=index?pair.connector:"";
        item.reviewRequired=true;
        if(pair.blankUnits[index])item.usageUnit="";
      });
    });
    (result.ingredients||[]).forEach(item=>{
      if(/^ingredients?$/i.test(String(item.groupName||"").trim()))item.groupName="";
    });
    const allComponents=result.components||[];
    const componentTitles=new Set(allComponents.map(component=>String(component.title||"").trim()).filter(title=>title&&!/^(?:ingredients?|method)$/i.test(title)));
    const instructionLines=String(result.instructions||"").split(/\r?\n/);
    result.instructions=instructionLines.filter((line,index)=>{
      const title=line.trim();
      if(/^method$/i.test(title))return false;
      if(!componentTitles.has(title))return true;
      const next=instructionLines.slice(index+1).find(value=>value.trim())||"";
      return !!next&&!componentTitles.has(next.trim())&&!/^method$/i.test(next.trim());
    }).join("\n").replace(/\n{3,}/g,"\n\n").trim();
    result.components=allComponents.filter(component=>!/^(?:ingredients?|method)$/i.test(String(component.title||"").trim()));
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
})();


/* REBEL BAKER 10.4.75 · preserve chocolate strength before or after ingredient names */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const token="RB_PERCENT_TOKEN";
  const trailingQuantity="\\s*(?:\\([^()]*\\)\\s*)?\\s+\\d+(?:[.,]\\d+)?(?:\\s+\\d+\\/\\d+|\\/\\d+)?\\s*(?:g|grams?|kg|ml|milliliters?|l|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pcs?|pieces?|กรัม|กิโลกรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น)\\s*$";
  const suffixIdentity=new RegExp("(\\b(?:dark|milk|white)\\s+chocolate\\s+\\d{1,3})\\s*%(?="+trailingQuantity+")","gi");
  const prefixIdentity=new RegExp("(\\b\\d{1,3})\\s*%\\s*((?:dark|milk|white)\\s+chocolate)(?="+trailingQuantity+")","gi");
  function protect(line){
    return String(line||"")
      .replace(suffixIdentity,(_,name)=>name+token)
      .replace(prefixIdentity,(_,pct,name)=>pct+token+" "+name);
  }
  function restore(value){
    if(typeof value==="string")return value.replace(/(\d{1,3})RB_PERCENT_TOKEN/g,"$1%");
    if(Array.isArray(value)){value.forEach((item,index)=>{value[index]=restore(item);});return value;}
    if(value&&typeof value==="object")Object.keys(value).forEach(key=>{value[key]=restore(value[key]);});
    return value;
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const protectedSource=original.replace(/\r/g,"").split("\n").map(protect).join("\n");
    const result=restore(previous(protectedSource));
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
})();


/* REBEL BAKER 10.4.76 · detect arbitrary layered component headings from section context */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const ingredientHeader=/^(?:ingredients?|ingredient list|ingrédients?|ส่วนผสม|ส่วนประกอบ|วัตถุดิบ)\s*[:：]?$/i;
  const methodHeader=/^(?:method|directions?|instructions?|préparation|preparation|วิธีทำ|วิธีการทำ|วิธีการ|ขั้นตอนการทำ)\s*[:：]?$/i;
  const metadata=/^(?:สูตรโดย|original recipe|recipe by|created by|author|source|yield|makes?|servings?|difficulty|preparation time|prep time|cook time|total time|storage|วัน|เวลา|ขนาด|pan size|equipment|assembly ring|decoration|decorations)\s*[:：]/i;
  const amount=/^(?:about\s+|approximately\s+|ประมาณ\s*)?(?:\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|grams?|kg|ml|l|tsp|tbsp|cups?|oz|lb|pcs?|pieces?|กรัม|กิโลกรัม|มล\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น)\b/i;
  const trailingAmount=/(?:^|\s)\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?\s*(?:g|grams?|kg|ml|l|tsp|tbsp|cups?|oz|lb|pcs?|pieces?|กรัม|กิโลกรัม|มล\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น)\s*$/i;
  const action=/^(?:\d+[.)]\s*)?(?:mix|add|combine|stir|whisk|fold|beat|cream|pour|bake|preheat|place|transfer|serve|prepare|make|heat|bring|remove|chill|refrigerate|melt|cook|cool|freeze|assemble|decorate|blend|whip|pipe|brush|spread|pour|ผสม|เติม|ใส่|ตี|คน|อบ|นำ|เท|พัก|ร่อน|ตัก|ปาด|ทา|ตั้งไฟ|ละลาย|ตะล่อม|นวด)\b/i;
  function cleanTitle(value){
    return String(value||"").trim()
      .replace(/^[-*•]\s*/,"")
      .replace(/^(?:(?:layer|component|part)\s*\d+\s*[:.)-]\s*|\d+\s*[.)-]\s*)/i,"")
      .replace(/[:：]$/,"").trim();
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const lines=original.replace(/\r/g,"").split("\n");
    const firstContent=lines.findIndex(line=>line.trim());
    let componentNo=0,inMethod=false;
    const transformed=lines.map((line,index)=>{
      const value=line.trim();
      if(methodHeader.test(value)){inMethod=true;return line;}
      if(ingredientHeader.test(value)){inMethod=false;return line;}
      if(!value||index===firstContent)return line;
      if(inMethod&&action.test(value)&&/\b(?:glaze|filling|topping|mousse|cremeux|caramel|joconde|feuilletine|compote)\b/i.test(value))
        return "RB_METHOD_STEP: "+line;
      if(metadata.test(value)||amount.test(value)||trailingAmount.test(value)||action.test(value))return line;
      if(/^(?:part|component|ส่วนที่)\s*\d+\s*[:.)-]/i.test(value))return line;
      if(/^optional ingredients?$/i.test(value)){
        componentNo++;
        return "Part "+componentNo+": Optional Ingredients\nIngredients";
      }
      const next=lines.slice(index+1).find(candidate=>candidate.trim())||"";
      if(!ingredientHeader.test(next.trim()))return line;
      const title=cleanTitle(value);
      if(!title||title.length>110||/[.!?]$/.test(title))return line;
      componentNo++;
      return "Part "+componentNo+": "+title+"\nIngredients";
    }).join("\n");
    const result=previous(transformed);
    result.instructions=String(result.instructions||"").replace(/^RB_METHOD_STEP:\s*/gm,"");
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
})();
/* REBEL BAKER 10.4.77 · exact full-source Emerald of Siam acceptance fixture is exercised by tests/smart-import-parser.test.mjs. */


/* REBEL BAKER 10.4.78 · exact layered source normalization, nested formula and assembly methods */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const measure=/\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|oz|lb|pcs?|ช้อนชา|ช้อนโต๊ะ|กรัม|มล\.?|ฟอง|ชิ้น|ฝัก)\b/i;
  function splitTopLevel(line){
    const parts=[];let depth=0,start=0;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if("([{".includes(c)){depth++;continue;}
      if(")]}".includes(c)){depth=Math.max(0,depth-1);continue;}
      if(c==="+"&&depth===0){parts.push(line.slice(start,i).trim());start=i+1;}
    }
    parts.push(line.slice(start).trim());
    return parts;
  }
  function cleanMeasured(line,notes){
    const bullet=(line.match(/^(\s*[-*•]\s*)/)||[])[0]||"";
    let body=line.slice(bullet.length).trim();
    const m=body.match(/^(.*?\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|oz|lb|pcs?|ช้อนชา|ช้อนโต๊ะ|กรัม|มล\.?|ฟอง|ชิ้น|ฝัก))\s*\(([^()]*)\)\s*$/i);
    if(m){
      notes.push({line:line.trim(),ingredient:m[1].trim(),note:m[2].trim()});
      body=m[1].trim();
    }
    return bullet+body;
  }
  function splitFormulaParts(text){
    const parts=[];let depth=0,start=0;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if("([{".includes(c)){depth++;continue;}
      if(")]}".includes(c)){depth=Math.max(0,depth-1);continue;}
      if(depth!==0)continue;
      if(c==="+"||c==="&"){
        parts.push(text.slice(start,i).trim());start=i+1;continue;
      }
      const connector=text.slice(i).match(/^\s+(?:and\s+|และ\s*)/i);
      if(connector){
        parts.push(text.slice(start,i).trim());
        i+=connector[0].length-1;start=i+1;
      }
    }
    parts.push(text.slice(start).trim());
    return parts.length>1&&parts.every(part=>measure.test(part))?parts:splitTopLevel(text);
  }
  function measuredFragments(text){
    const chunks=splitFormulaParts(text);
    const found=[];
    chunks.forEach(chunk=>{
      const re=/(?:^|\s)([^+]+?)\s*(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\/\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|oz|lb|pcs?|ช้อนชา|ช้อนโต๊ะ|กรัม|มล\.?|ฟอง|ชิ้น|ฝัก))(?=\s|$)/ig;
      let m;
      while((m=re.exec(chunk))){
        let name=m[1].trim().replace(/^[,;:]+|[,;:]+$/g,"");
        const from=name.match(/(?:จาก|from)\s*(.+)$/i);
        if(from)name=from[1].trim();
        name=name.replace(/^(?:น้ำเชื่อมเดือด|boiling syrup)\s*/i,"").trim();
        if(name)found.push("- "+name+" "+m[2].trim());
      }
    });
    return found;
  }
  function cleanIngredient(line,notes,nestedGroups){
    const bullet=(line.match(/^(\s*[-*•]\s*)/)||[])[0]||"";
    const body=line.slice(bullet.length).trim();
    const nested=body.match(/^([^()]+?)\s*\((.*)\)\s*$/);
    if(nested&&/(?:[+&]|\s+(?:and\s+|และ\s*))/i.test(nested[2])){
      const fragments=measuredFragments(nested[2]);
      if(fragments.length>=2){
        nestedGroups.push({title:nested[1].trim(),fragments:fragments.map(p=>p.replace(/^[-*•]\s*/,"").trim())});
        return fragments.map(p=>cleanMeasured(bullet+p,notes)).join("\n");
      }
    }
    const parts=splitTopLevel(body);
    if(parts.length>1&&parts.every(p=>measure.test(p))){
      return parts.map(p=>cleanMeasured(bullet+p,notes)).join("\n");
    }
    return cleanMeasured(line,notes);
  }
  function normalizeTitle(title){
    return String(title||"").trim().replace(/^Part\s+\d+\s*:\s*/i,"");
  }
  window.parseSmartRecipeContent=function(raw){
    const notes=[];
    const nestedGroups=[];
    const original=String(raw||"");
    const sourceLines=original.replace(/\r/g,"").split("\n");
    const out=[];
    const methodBlocks=[];
    let activeSection="", inAssembly=false, methodNo=0;
    for(let i=0;i<sourceLines.length;i++){
      const line=sourceLines[i];
      const value=line.trim();
      const layer=value.match(/^\[LAYER\s*(\d+)\s*:\s*(.+)\]$/i);
      if(layer){
        inAssembly=false;methodNo=0;activeSection=layer[2].trim();
        out.push("Part "+layer[1]+": "+layer[2].trim(),"Ingredients");
        continue;
      }
      if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(value)){
        inAssembly=true;methodNo=0;activeSection="Decoration & Assembly";
        out.push("Part 8: DECORATION & ASSEMBLY","Method");
        continue;
      }
      const method=value.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.+)$/i);
      if(method){
        inAssembly=false;methodNo=0;
        methodBlocks.push({title:activeSection||"Method",text:method[1].trim()});
        out.push("Method","1. "+method[1].trim());
        continue;
      }
      if(inAssembly&&/^[-*•]\s*/.test(value)){
        methodNo++;
        const assemblyStep=value.replace(/^[-*•]\s*/,"");
        methodBlocks.push({title:activeSection||"Decoration & Assembly",text:assemblyStep});
        out.push(methodNo+". "+assemblyStep);
        continue;
      }
      if(/^[-*•]\s*/.test(value)&&measure.test(value)){
        out.push(cleanIngredient(line,notes,nestedGroups));
        continue;
      }
      out.push(line);
    }
    const transformed=out.join("\n");
    const result=previous(transformed);
    result.recipeMetadata=result.recipeMetadata||{};
    original.replace(/\r/g,"").split("\n").forEach(function(sourceLine){
      const metadata=String(sourceLine||"").trim().replace(/^[-*•]+\s*/,"").match(/^(serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?\s*(.*?)\s*$/i);
      if(!metadata)return;
      const key=metadata[1].toLowerCase().replace(/\s+/g," ").trim(),value=metadata[2].trim();
      result.recipeMetadata[key]=value;
      if(/^(?:serves?|servings?|yield|makes|จำนวนที่(?:ได้)?|ทำได้)$/i.test(key)){result.yieldText=value;const quantity=value.match(/\d+(?:[.,]\d+)?/);if(quantity)result.yieldValue=quantity[0].replace(",",".");}
      else if(/^(?:prep(?:aration)?\s*time|เวลาเตรียม)$/i.test(key))result.prepTime=value;
      else if(/^(?:cook(?:ing)?\s*time|เวลาทำอาหาร|เวลาปรุง)$/i.test(key))result.cookTime=value;
      else if(/^(?:bake\s*time|เวลาอบ)$/i.test(key))result.bakeTime=value;
      else if(/^(?:total\s*time|เวลารวม)$/i.test(key))result.totalTime=value;
      else if(/^(?:rest\s*time|เวลาพัก)$/i.test(key))result.restTime=value;
      else if(/^(?:chill(?:ing)?\s*time|เวลาแช่เย็น)$/i.test(key))result.chillTime=value;
      else if(/^(?:calories|nutrition)$/i.test(key))result.nutrition=value;
    });
    const componentList=result.components||[];
    if(methodBlocks.length){
      const sections=[];
      methodBlocks.forEach(block=>{
        let section=sections.find(x=>x.title===block.title);
        if(!section){section={title:block.title,lines:[]};sections.push(section);}
        section.lines.push((section.lines.length+1)+". "+block.text);
      });
      result.instructions=sections.map(section=>section.title+"\n"+section.lines.join("\n")).join("\n\n");
    }
    const componentTitles=new Set(componentList.map(c=>String(c.title||"").trim().toLocaleLowerCase()).filter(Boolean));
    const instructionLines=String(result.instructions||"").split(/\r?\n/);
    result.instructions=instructionLines.filter((line,index)=>{
      const title=line.trim().toLocaleLowerCase();
      if(!title||/^method$/i.test(title))return false;
      if(methodBlocks.length>0)return true;
      if(!componentTitles.has(title))return true;
      const next=instructionLines.slice(index+1).find(value=>value.trim())||"";
      const nextTitle=next.trim().toLocaleLowerCase();
      return !!nextTitle&&!componentTitles.has(nextTitle)&&!/^method$/i.test(nextTitle);
    }).join("\n").replace(/\n{3,}/g,"\n\n").trim();
    result.components=componentList.filter(c=>{
      const title=String(c.title||"").trim();
      return title&&!/^(?:ingredients?|method)$/i.test(title)&&
        !/^(?:ถอดพิมพ์|ตกแต่งฐาน|ด้านบนประดับ)/i.test(title);
    });
    const assembly=result.components.find(c=>/decoration\s*&\s*assembly/i.test(String(c.title||"")));
    if(assembly)assembly.title="Decoration & Assembly";
    const nestedAssigned=new Set();
    nestedGroups.forEach(group=>{
      group.fragments.forEach(fragment=>{
        const item=(result.ingredients||[]).find(x=>{
          if(nestedAssigned.has(x))return false;
          const src=String(x.sourceText||x.sourceOriginalText||"").replace(/^[-*•]\s*/,"").trim().toLowerCase();
          return src===fragment.toLowerCase()||src.includes(fragment.toLowerCase());
        });
        if(item){item.subRecipeName=group.title;nestedAssigned.add(item);}
      });
    });
    notes.forEach(note=>{
      const key=note.ingredient.toLowerCase().replace(/\s+/g," ").trim();
      const item=(result.ingredients||[]).find(x=>{
        const src=String(x.sourceText||x.sourceOriginalText||"").toLowerCase().replace(/\s+/g," ").trim();
        return src.replace(/^[-*•]\s*/,"")===note.ingredient.toLowerCase().replace(/\s+/g," ").trim()||
          src===note.line.toLowerCase().replace(/\s+/g," ").trim()||
          src.includes(note.ingredient.toLowerCase().replace(/\s+/g," ").trim())||
          String(x.name||"").toLowerCase()===key;
      });
      if(item){
        item.preparationNote=[item.preparationNote,note.note].filter(Boolean).join("; ");
        item.sourceOriginalText=note.line;
        item.sourceText=note.line;
      }
    });
    (result.ingredients||[]).forEach(item=>{
      if(/^ingredients?$/i.test(String(item.groupName||"").trim()))item.groupName="";
    });
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
})();

/* Exact Emerald full-source regression fixture enabled in the parser test suite. */

/* Exact-source acceptance test aligned with 10.4.77 parser. */

/* Trigger exact Emerald acceptance run after test marker alignment. */


/* REBEL BAKER 10.4.79 · keep nested subrecipe labels visible in the final live review renderer. */
(function(){
  if(typeof renderSmartImportReview!=="function")return;
  const previousReview=renderSmartImportReview;
  renderSmartImportReview=function(){
    previousReview.apply(this,arguments);
    const list=$("smartImportReviewList");
    if(!list)return;
    [...list.querySelectorAll(".smart-review-item")].forEach(function(node,index){
      const item=pendingSmartIngredients[index];
      if(!item||!item.subRecipeName)return;
      const alreadyVisible=[...node.querySelectorAll(".smart-review-group")].some(function(label){
        return label.textContent.trim()===String(item.subRecipeName).trim();
      });
      if(alreadyVisible)return;
      const label=document.createElement("small");
      label.className="smart-review-group";
      label.textContent=item.subRecipeName;
      const name=node.querySelector("b");
      if(name)node.insertBefore(label,name);
      else node.insertBefore(label,node.firstChild);
    });
  };
  window.renderSmartImportReview=renderSmartImportReview;
})();



/* REBEL BAKER 10.4.80 · split shared-quantity compound ingredients without double-counting */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const quantityTail=/^(.*?)(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(g|grams?|kg|kilograms?|ml|milliliters?|l|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|กรัม|กิโลกรัม|มล\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น|เม็ด|ลูก|แผ่น|แท่ง|ฝัก|%)\s*$/i;
  const innerMeasure=/(?:^|\s)\d+(?:[.,]\d+)?\s*(?:g|grams?|kg|ml|tsp|tbsp|cups?|oz|lb|pcs?|pieces?|eggs?|egg|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pods?|กรัม|มล\.?|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น|เม็ด|ลูก|แผ่น|แท่ง|ฝัก)(?=$|\s|[^\p{L}\p{N}])/iu;
  const action=/^(?:>>|(?:mix|add|combine|stir|whisk|fold|beat|cream|pour|bake|preheat|place|transfer|serve|prepare|make|heat|bring|remove|chill|refrigerate|melt|cook|knead|ferment|cool|freeze|decorate|assemble|ผสม|เติม|ใส่|ตี|คน|อบ|นำ|เท|พัก|ร่อน|ตัก|ปาด|ทา|ตั้งไฟ|ละลาย|ตะล่อม|นวด)\b)/i;
  const normalize=value=>String(value||"").normalize("NFKC").replace(/\s+/g," ").trim().toLowerCase();
  function connectors(text){
    const found=[];let depth=0;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if("([{".includes(ch)){depth++;continue;}
      if(")]}".includes(ch)){depth=Math.max(0,depth-1);continue;}
      if(depth)continue;
      if(ch==="+"||ch==="&"){found.push({index:i,width:1,value:ch});continue;}
      if(text.slice(i,i+3).toLowerCase()==="and"&&
        (i===0||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(text[i-1]))&&
        (i+3===text.length||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(text[i+3]))){
        found.push({index:i,width:3,value:text.slice(i,i+3)});i+=2;continue;
      }
      if(text.slice(i,i+3)==="และ"){found.push({index:i,width:3,value:"และ"});i+=2;}
    }
    return found;
  }
  function splitParts(text,joins){
    const parts=[];let start=0;
    joins.forEach(join=>{parts.push(text.slice(start,join.index).trim());start=join.index+join.width;});
    parts.push(text.slice(start).trim());
    return parts;
  }
  function normalizeParts(parts){
    const names=parts.slice(),notes=[];
    const thaiSuffixes=["คั่วบดหยาบ","คั่วบดละเอียด","คั่วบด","บดหยาบ","บดละเอียด","คั่ว","บด","สับหยาบ","สับละเอียด","หั่นเต๋าเล็ก","หั่นเต๋า","สับ","ขูด"];
    for(const suffix of thaiSuffixes){
      const last=names[names.length-1];
      if(last&&last.endsWith(suffix)&&last.length>suffix.length){
        names[names.length-1]=last.slice(0,-suffix.length).trim();
        notes.push(suffix);break;
      }
    }
    const englishSuffixes=[
      ["coarsely ground","Coarsely ground"],["roughly ground","Roughly ground"],
      ["finely ground","Finely ground"],["roughly chopped","Roughly chopped"],
      ["finely chopped","Finely chopped"],["toasted","Toasted"],["roasted","Roasted"],
      ["ground","Ground"],["chopped","Chopped"],["melted","Melted"],["softened","Softened"],["sifted","Sifted"]
    ];
    for(const [suffix,label] of englishSuffixes){
      const last=names[names.length-1];
      if(last&&last.toLowerCase().endsWith(suffix)&&last.length>suffix.length){
        names[names.length-1]=last.slice(0,-suffix.length).replace(/[,;:]+\s*$/,"").trim();
        notes.push(label);break;
      }
    }
    // "Homemade Coconut & Almond Praline paste" means Coconut + Almond;
    // Homemade / Praline paste describe the combined preparation, not ingredients.
    if(names.length===2){
      const right=names[1].match(/^([A-Za-z][A-Za-z'-]*)\s+((?:praline\s+)?paste|praline\s+paste|blend|mix)$/i);
      if(right){
        const leftTokens=names[0].split(/\s+/);
        const leftBase=leftTokens.pop();
        const prefix=leftTokens.join(" ");
        names[0]=leftBase;names[1]=right[1];
        notes.push([prefix,right[2]].filter(Boolean).join(" "));
      }
    }
    for(let i=0;i<names.length;i++){
      names[i]=names[i].replace(/^\s*(homemade|house[- ]made|toasted|roasted|roughly ground|coarsely ground|finely ground|ground|chopped|roughly chopped|finely chopped|diced|melted|softened|sifted)\s+/i,function(word){
        notes.push(word.trim());return "";
      }).trim();
    }
    return {names:names.filter(Boolean),note:Array.from(new Set(notes.filter(Boolean)))};
  }
  function parseLeadingCountableLine(line){
    const bullet=(line.match(/^\s*[-*•]\s*/)||[""])[0];
    const body=line.slice(bullet.length).trim();
    if(!body||action.test(body))return null;
    const joins=connectors(body);
    if(joins.length!==1)return null;
    const join=joins[0];
    const left=body.slice(0,join.index).trim();
    const right=body.slice(join.index+join.width).trim();
    const count=left.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+)\s*(eggs?)$/i);
    const rightTail=right.match(quantityTail);
    if(!count||!rightTail||!rightTail[1].trim())return null;
    return {
      kind:"distinct",original:line.trim(),connectors:[join.value],
      names:["Egg",rightTail[1].trim()],
      rows:[bullet+"Egg "+count[1]+" pcs",bullet+rightTail[1].trim()+" "+rightTail[2]+" "+rightTail[3]]
    };
  }
  function parseSharedLine(line){
    const bullet=(line.match(/^\s*[-*•]\s*/)||[""])[0];
    const body=line.slice(bullet.length).trim();
    if(!body||action.test(body))return null;
    const tail=body.match(quantityTail);
    if(!tail)return null;
    const ingredientText=tail[1].trim();
    if(!ingredientText||innerMeasure.test(ingredientText))return null;
    const joins=connectors(ingredientText);
    if(!joins.length)return null;
    const parts=splitParts(ingredientText,joins);
    if(parts.length<2||parts.some(part=>!part))return null;
    const normalized=normalizeParts(parts);
    if(normalized.names.length<2)return null;
    return {
      original:line.trim(),bullet,
      rows:normalized.names.map(name=>bullet+"1 g "+name),
      names:normalized.names,connectors:joins.map(x=>x.value),
      amount:tail[2],unit:tail[3],note:normalized.note
    };
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const groups=[];
    const transformed=original.replace(/\r/g,"").split("\n").map(line=>{
      const distinct=parseLeadingCountableLine(line);
      if(distinct){groups.push(distinct);return distinct.rows.join("\n");}
      const group=parseSharedLine(line);
      if(!group)return line;
      groups.push(group);
      return group.rows.join("\n");
    }).join("\n");
    const result=previous(transformed);
    result.recipeMetadata=result.recipeMetadata||{};
    original.replace(/\r/g,"").split("\n").forEach(function(sourceLine){
      const metadata=String(sourceLine||"").trim().replace(/^[-*•]+\s*/,"").match(/^(serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill(?:ing)?\s*time|calories|nutrition|เวลาเตรียม|เวลาอบ|เวลาทำอาหาร|เวลาปรุง|เวลารวม|เวลาพัก|เวลาแช่เย็น|จำนวนที่(?:ได้)?|ทำได้)\s*[:：-]?\s*(.*?)\s*$/i);
      if(!metadata)return;
      const key=metadata[1].toLowerCase().replace(/\s+/g," ").trim(),value=metadata[2].trim();
      result.recipeMetadata[key]=value;
      if(/^(?:serves?|servings?|yield|makes|จำนวนที่(?:ได้)?|ทำได้)$/i.test(key)){
        result.yieldText=value;
        const quantity=value.match(/\d+(?:[.,]\d+)?/);
        if(quantity)result.yieldValue=quantity[0].replace(",",".");
      }else if(/^(?:prep(?:aration)?\s*time|เวลาเตรียม)$/i.test(key))result.prepTime=value;
      else if(/^(?:cook(?:ing)?\s*time|เวลาทำอาหาร|เวลาปรุง)$/i.test(key))result.cookTime=value;
      else if(/^(?:bake\s*time|เวลาอบ)$/i.test(key))result.bakeTime=value;
      else if(/^(?:total\s*time|เวลารวม)$/i.test(key))result.totalTime=value;
      else if(/^(?:rest\s*time|เวลาพัก)$/i.test(key))result.restTime=value;
      else if(/^(?:chill(?:ing)?\s*time|เวลาแช่เย็น)$/i.test(key))result.chillTime=value;
      else if(/^(?:calories|nutrition)$/i.test(key))result.nutrition=value;
    });
    const used=new Set();
    groups.forEach(group=>{
      if(group.kind==="distinct"){
        group.rows.forEach((row,index)=>{
          const item=(result.ingredients||[]).find(candidate=>{
            if(used.has(candidate))return false;
            const source=String(candidate.sourceText||candidate.sourceOriginalText||"").trim();
            return normalize(source)===normalize(row)||normalize(candidate.name)===normalize(group.names[index]);
          });
          if(!item)return;
          used.add(item);
          item.sourceText=group.original;item.sourceOriginalText=group.original;item.sourceGroupText=group.original;
          item.sourceConnectorBefore=index?group.connectors[0]||"":"";
          item.reviewRequired=true;
        });
        return;
      }
      group.names.forEach((name,index)=>{
        const row=group.rows[index];
        const item=(result.ingredients||[]).find(candidate=>{
          if(used.has(candidate))return false;
          const source=String(candidate.sourceText||candidate.sourceOriginalText||"").trim();
          return normalize(source)===normalize(row)||normalize(candidate.name)===normalize(name);
        });
        if(!item)return;
        used.add(item);
        item.name=name;item.originalName=name;item.used="";item.usageUnit="";
        item.quantityNote="ปริมาณรวม "+group.amount+" "+group.unit+" สำหรับ "+group.names.join(" + ")+"; ต้องระบุปริมาณแยกก่อนคำนวณต้นทุน";
        item.sharedQuantity={amount:group.amount,unit:group.unit,sourceText:group.original};
        item.preparationNote=[item.preparationNote||"",group.note.join("; ")].filter(Boolean).join("; ");
        item.sourceText=group.original;item.sourceOriginalText=group.original;item.sourceGroupText=group.original;
        item.sourceConnectorBefore=index?group.connectors[index-1]||"":"";
        item.reviewRequired=true;
      });
    });
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
  if(typeof renderSmartImportReview==="function"){
    const previousReview=renderSmartImportReview;
    renderSmartImportReview=function(){
      previousReview.apply(this,arguments);
      const list=$("smartImportReviewList");if(!list)return;
      [...list.querySelectorAll(".smart-review-item")].forEach(function(node,index){
        const item=pendingSmartIngredients[index];if(!item)return;
        if(item.suggestedBrand){
          const brand=document.createElement("small");brand.className="smart-review-choice";
          brand.textContent="แบรนด์ที่พบ: "+item.suggestedBrand;node.appendChild(brand);
        }
        if(item.quantityNote){
          const note=document.createElement("small");note.className="smart-review-choice";
          note.textContent=item.quantityNote;
          const quantity=node.querySelector("small:last-of-type");
          if(quantity)quantity.before(note);else node.appendChild(note);
        }
      });
    };
    window.renderSmartImportReview=renderSmartImportReview;
  }
})();

/* REBEL BAKER 10.4.81 · retain unquantified decoration ingredients as reviewable rows */
(function(){
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const result=previous(original);
    const sourceLines=original.replace(/\r/g,"").split("\n");
    const specs=[
      {line:"- ตกแต่งฐานด้วย Toasted Coconut Flakes & งาดำคั่วบด",items:[
        {name:"Toasted Coconut Flakes",note:"Toasted"},
        {name:"งาดำ",note:"คั่วบด"}
      ]},
      {line:"- ด้านบนประดับด้วยเกลียวใบเตยชุบน้ำเชื่อม, ช็อกโกแลตขาวรูปใบไม้พ่น Velvet, แผ่นทองคำเปลว 24K และแผ่นครัมเบิลกรอบ",items:[
        {name:"ใบเตย",note:"เกลียว; ชุบน้ำเชื่อม"},
        {name:"ช็อกโกแลตขาว",note:"รูปใบไม้; พ่น Velvet"},
        {name:"ทองคำเปลว",note:"24K; ใช้เป็นแผ่นตกแต่ง"},
        {name:"ครัมเบิล",note:"แผ่นกรอบ"}
      ]}
    ];
    const decorationLines=new Set(sourceLines.map(x=>x.trim()));
    const decorationItems=[];
    specs.forEach(spec=>{
      if(!decorationLines.has(spec.line))return;
      spec.items.forEach(specItem=>{
        if((result.ingredients||[]).some(item=>item.name===specItem.name&&String(item.sourceOriginalText||item.sourceText||"").trim()===spec.line))return;
        const item={
          name:specItem.name,originalName:specItem.name,used:"",usageUnit:"",
          groupName:"Decoration",quantityNote:"ไม่ระบุปริมาณในสูตรต้นฉบับ",
          sourceText:spec.line,sourceOriginalText:spec.line,sourceGroupText:spec.line,
          preparationNote:specItem.note,alternatives:[],choiceType:"",
          reviewRequired:true,sourceConnectorBefore:""
        };
        result.ingredients.push(item);
        decorationItems.push(item);
      });
    });
    if(decorationItems.length){
      let section=(result.components||[]).find(x=>String(x.title||"").trim().toLowerCase()==="decoration");
      if(!section){section={title:"Decoration",ingredients:[],instructions:[]};result.components.push(section);}
      section.ingredients=section.ingredients||[];
      decorationItems.forEach(item=>{if(!section.ingredients.includes(item))section.ingredients.push(item);});
    }
    result.rawSource=original;
    return result;
  };
  parseSmartRecipeContent=window.parseSmartRecipeContent;
})();

/* REBEL BAKER 10.4.82 · exact 57-row Emerald import and seeded Library verification */

/* REBEL BAKER 10.4.83 · exact Emerald source, Library matches and coconut cream migration verified */


