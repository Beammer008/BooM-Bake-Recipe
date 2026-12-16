/* REBEL BAKER 10.5.23 · unified Smart Import parser
   Parse source once, preserve component boundaries and method order, and never
   treat action-led method sentences as ingredient rows. */
(function(){
"use strict";
function parseSmartRecipeContent(raw){
 const lines=String(raw||"").replace(/\r/g,"").split("\n"),out={recipeName:"",yieldValue:"",ingredients:[],instructions:"",productionDetails:"",notes:"",website:"",youtube:"",sourceCredit:"",composition:"",components:[],rawSource:String(raw||"")};
 const clean=s=>String(s||"").replace(/\u00a0/g," ").trim(),norm=s=>clean(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}%]+/gu," ").trim();
 const qty="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])",units="g|grams?|kg|kilograms?|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|each|ea|pods?|eggs?|yolks?|whites?|leaves?|sprigs?|sticks?|slices?|sheets?|cloves?|pinches?|drops?|ฟอง|ชิ้น|เม็ด|ฝัก|ใบ|ก้าน|กลีบ|ลูก|แผ่น|แท่ง|หัว|ซอง|กระป๋อง|ขวด|ห่อ|กรัม|กก\\.?|กิโลกรัม|มล\\.?|ลิตร|ช้อนโต๊ะ|ช้อนชา|ถ้วย";
 const qtyRx=new RegExp("^("+qty+")\\s*("+units+")?\\s+(.+)$","i"),tailRx=new RegExp("^(.+?)\\s+("+qty+")\\s*("+units+")$","i");
 const countable=/\b(?:egg|eggs|yolk|yolks|white|whites|banana|bananas|apple|apples|orange|oranges|lemon|lemons|lime|limes|clove|cloves|pod|pods|leaf|leaves|sprig|sprigs|stick|sticks|slice|slices|sheet|sheets|piece|pieces)\b|ไข่|ฟอง|ชิ้น|เม็ด|ฝัก|ใบ|กลีบ/i,time=/^(?:sec|secs|second|seconds|min|mins|minute|minutes|hour|hours|hr|hrs|day|days|นาที|ชั่วโมง|วัน)$/i;
 function number(s){let v=String(s).replace(",",".");const f={"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875};v=v.replace(/(\d+)\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g,(_,a,b)=>Number(a)+f[b]);let m=v.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(m)return +m[1]+(+m[2]/+m[3]);m=v.match(/^(\d+)\/(\d+)$/);return m?+m[1]/+m[2]:Number(v);}
 function getQty(line){let s=clean(line).replace(/^[*•]\s*/,"").replace(/^\d+[.)]\s+/,"").replace(/\s*\.{2,}\s*/g," ").trim(),m=s.match(qtyRx),n="",u="",name="";if(m){n=m[1];u=m[2]||"";name=m[3];}else if((m=s.match(tailRx))){name=m[1];n=m[2];u=m[3];}if(!n||!name||time.test(u))return null;if(!u&&countable.test(name))u="pcs";if(!u)return null;let itemName=clean(name).replace(/^(?:of|the)\s+/i,"");let unit=/^(?:gram|grams)$/i.test(u)?"g":u.toLowerCase();if(/^(?:egg|eggs|yolk|yolks|white|whites|pod|pods|leaf|leaves|sprig|sprigs|stick|sticks|slice|slices|sheet|sheets|clove|cloves)$/i.test(unit))unit="pcs";if(/^yolks?$/i.test(itemName)&&unit==="pcs")itemName="Egg yolk";else if(/^whites?$/i.test(itemName)&&unit==="pcs")itemName="Egg white";return{name:itemName,used:number(n),usageUnit:unit};}
 const ingredientHead=/^(?:ingredients?|ingredient list|ingredients preparation|ingredients and preparation|ส่วนผสม|วัตถุดิบ)$/i,methodHead=/^(?:method|directions?|instructions?|preparation|steps?|step by step instructions?|วิธีทำ|ขั้นตอนการทำ|ขั้นตอน|วิธีประกอบ)$/i,notesHead=/^(?:notes?|tips?|หมายเหตุ|เคล็ดลับ|storage|shelf life)$/i;
 const meta=/^(?:total weight|total dough weight|yield|makes|servings?|for\s+\d+\s+servings?|main recipe|specific material|specific equipment|composition|step\s*\d+|day\s*\d+|equipment|tools|utensils|pan size|mold size|mould size|tin size|size|diameter|difficulty|preparation time|total time|bake time)$/i;
  const action=/^(?:preheat|combine|cream|whisk|mix|melt|whip|prepare|heat|warm|boil|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|assembling|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|press|drain|rinse|remove|cover|wrap|reduce|fill|insert|finish|serve|allow|leave|let|continue|repeat|ensure|meanwhile|then|finally|once|when|while|until|after|before|make|turn out|to make|to use|the mixture|the dough|the mousse)\b/i;
  const thaiAction=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|ชง|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|ทา|ตัด|เติม|คลุก)/;
  const isAction=value=>action.test(String(value||""))||thaiAction.test(String(value||""));
 const componentWord=/\b(?:insert|entremet|entremets|confit|cremeux|crémeux|mousse|glaze|ganache|dacquoise|sponge|biscuit|sabl[eé]|choux|pralin[eé]|crunch|base|shell|curd|compote|joconde|streusel|crumble|syrup|buttercream|filling|topping|decoration|assembly|assembling|finishing|sauce|pastry|cake|meringue|marshmallow|layer|component|part|ชั้น|ไส้|มูส|กานาช|คาราเมล|ซอส|ฐาน|ตกแต่ง|ประกอบ)\b/i;
 let mode="ingredients",activeTitle="",firstContent=true,creditPending=false,composition=false,blocks=[],block=null;
 function getComponent(title){title=clean(title).replace(/^for the /i,"").replace(/[:：]$/,"").replace(/\s*\((?:\d+\s+days? before|1 day before|2 days? before)\)\s*$/i,"").trim();if(!title)return null;let c=out.components.find(x=>norm(x.title)===norm(title));if(!c){c={title,ingredients:[],instructions:[]};out.components.push(c);}activeTitle=c.title;return c;}
 function current(){return getComponent(activeTitle||"Ingredients");}
 function addMethod(line){if(!block||block.title!==activeTitle){block={title:activeTitle||"Method",lines:[]};blocks.push(block);}block.lines.push(clean(line));current().instructions.push(clean(line));recoverMethodIngredients(line);}
 function addIngredient(line,unquantified){const raw=clean(line).replace(/^[*•]\s*/,"").replace(/^\d+[.)]\s+/,"");if(!raw||meta.test(raw)||/^total\s+(?:weight|dough weight|laminated dough weight)\b/i.test(raw)||ingredientHead.test(raw))return false;const q=getQty(raw),actionLine=isAction(raw.replace(/^[*•-]\s*/,""));if(!q&&actionLine)return false;if(q){const ors=q.name.split(/\s+(?:or|หรือ)\s+/i);if(ors.length>1){const details=ors.map(x=>({name:clean(x),source:clean(x),ingredientId:"",preparationNote:""})),item={name:details[0].name,used:q.used,usageUnit:q.usageUnit,groupName:activeTitle||"Ingredients",sourceText:raw,sourceOriginalText:raw,originalName:details[0].name,choiceType:"one-of",alternatives:details.map(x=>x.name),alternativeDetails:details,reviewRequired:true};out.ingredients.push(item);current().ingredients.push(item);return true;}const ands=q.name.split(/\s*(?:&|\+)\s*|\s+(?:and|และ)\s+/i).filter(Boolean);if(ands.length>1){const last=ands[ands.length-1].split(/\s+/),descriptorIndex=last.findIndex(w=>/^(?:powder|flour|paste|pralin[eé]|purée|puree|extract|oil|cream|syrup|juice|zest|gel)$/i.test(w));const suffix=descriptorIndex>=0?last.slice(descriptorIndex).join(" "):"";if(suffix)ands[0]=ands[0]+" "+suffix;ands.forEach(x=>{const item={name:clean(x),used:"",usageUnit:"",groupName:activeTitle||"Ingredients",quantityNote:"ปริมาณรวม "+q.used+" "+q.usageUnit+" เป็นของส่วนผสมรวม ต้นฉบับไม่ได้แยกปริมาณ",sourceText:raw,sourceOriginalText:raw,originalName:clean(x),reviewRequired:true};out.ingredients.push(item);current().ingredients.push(item);});return true;}const item={name:q.name,used:q.used,usageUnit:q.usageUnit,groupName:activeTitle||"Ingredients",sourceText:raw,sourceOriginalText:raw,originalName:q.name};out.ingredients.push(item);current().ingredients.push(item);return true;}if(!unquantified||actionLine||raw.length>100||/[.!?]$/.test(raw))return false;let itemName=raw.replace(/[:：]$/,"").replace(/\\s+(?:approximately|approx\\.?|about|around|roughly|ประมาณ)$/i,"").trim(),preparationNote="";
   try{
    const parsedName=window.rbIngredientCore&&typeof window.rbIngredientCore.parseName==="function"?window.rbIngredientCore.parseName(itemName):null;
    if(parsedName&&parsedName.base){
     const match=typeof window.rbResolveRecipeIngredient==="function"?window.rbResolveRecipeIngredient(parsedName.base):null;
     if(match){const thai=/[\\u0E00-\\u0E7F]/.test(itemName);itemName=thai?(match.nameTh||match.name||match.nameEn):(match.nameEn||match.name||match.nameTh);}
     else itemName=parsedName.base;
     preparationNote=Array.isArray(parsedName.note)?parsedName.note.join("; "):"";
    }
   }catch(_){}
   const item={name:itemName,used:"",usageUnit:"",groupName:activeTitle||"Ingredients",quantityNote:"ต้นฉบับไม่ได้ระบุปริมาณ",sourceText:raw,sourceOriginalText:raw,originalName:raw,preparationNote};out.ingredients.push(item);current().ingredients.push(item);return true;}
 function titleOf(s){return clean(s).replace(/^#{1,6}\s*/,"").replace(/^\d+\s*[.)]\s*/,"").replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"").replace(/^\[LAYER\s*\d+\s*:\s*/i,"").replace(/\]$/,"").replace(/^for the /i,"").replace(/[:：]$/,"").replace(/\s*\((?:\d+\s+days? before|1 day before|2 days? before)\)\s*$/i,"").trim();}
 function isComponent(s,i){const title=titleOf(s);if(!title||/^\s*[*•-]\s+/.test(s)||getQty(s)||title.length>90||/[.!?]$/.test(title)||meta.test(title))return false;if(/^(?:layer|component|part)\s*\d*\s*[:：.-]/i.test(s)||/^\[LAYER\s*\d+\s*:/i.test(s))return true;if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(s)||/^(?:assembly|assembling(?: and freezing)?|assembly and finishing|decoration|finishing)$/i.test(title))return true;let hasQty=false;for(const candidate of lines.slice(i+1,i+5)){const value=clean(candidate);if(!value)continue;if(ingredientHead.test(value)||getQty(value)&&!isAction(value)){hasQty=true;break;}if(/^[*•-]\s+/.test(value)||isAction(value)||/^(?:step|day|assembly|assembling)/i.test(value))break;}return componentWord.test(title)&&(hasQty||title===title.toUpperCase()||/[:：]$/.test(clean(s)));}
 for(let i=0;i<lines.length;i++){const raw=clean(lines[i]);if(!raw||/^[\s\-—–_=*•·.]+$/.test(raw))continue;const line=raw.replace(/^#{1,6}\s*/,"").trim(),label=line.replace(/^[-*•]\s*/,"").replace(/[:：]$/,"").trim(),actionLine=line.replace(/^[*•-]\s*/,"");const sectionOnly=/(?:confit|crémeux|cremeux|mousse|glaze|ganache|dacquoise|sponge|biscuit|sablé|sable|choux|crunch|base|shell|insert|filling|topping|syrup|curd|compote|joconde|streusel|crumble|buttercream|assembly|decoration|finishing)$/i.test(titleOf(label));if(firstContent&&!meta.test(label)&&!ingredientHead.test(label)&&!methodHead.test(label)&&!notesHead.test(label)&&!sectionOnly){out.recipeName=label;firstContent=false;continue;}firstContent=false;
 const credit=label.match(/^(?:original recipe|recipe by|created by|author|สูตรโดย|ผู้เขียน)\s*[:：]?\s*(.*)$/i);if(credit){if(credit[1])out.sourceCredit=credit[1];else creditPending=true;continue;}if(creditPending){if(!getQty(line)){out.sourceCredit=label;creditPending=false;continue;}creditPending=false;}
 if(/^composition$/i.test(label)){composition=true;continue;}if(composition){if(ingredientHead.test(label)||isComponent(line,i))composition=false;else{out.composition+=(out.composition?"\n":"")+raw;continue;}}
 const y=label.match(/^(?:yield|makes|servings?)\s*[:：]?\s*(\d+(?:\.\d+)?)/i);if(y){out.yieldValue=y[1];continue;}if(meta.test(label))continue;
 if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(label)){getComponent("Decoration & Assembly");mode="instructions";block=null;continue;}if(/^\[LAYER\s*\d+\s*:/i.test(label)){getComponent(titleOf(label));mode="ingredients";block=null;continue;}
 if(ingredientHead.test(label)){mode="ingredients";continue;}if(methodHead.test(label)){mode="instructions";block=null;if(!activeTitle||norm(activeTitle)==="ingredients")getComponent("Method");continue;}if(notesHead.test(label)){mode="notes";continue;}
 if(isComponent(line,i)){const title=titleOf(line);getComponent(title);firstContent=false;mode=/^(?:assembly|assembling|decoration|finishing)/i.test(title)?"instructions":"ingredients";block=null;continue;}
 if(mode==="notes"){out.notes+=(out.notes?"\n":"")+raw;continue;}if(mode==="references")continue;
 if(/^>>\s*(?:method|directions?|instructions?|วิธีทำ)\s*[:：]/i.test(line)){mode="instructions";block=null;if(!activeTitle||norm(activeTitle)==="ingredients")getComponent("Method");addMethod(raw);continue;}
 const q=getQty(line);if(mode==="instructions"){if(q&&!isAction(actionLine)&&!/^assembly|assembling|decoration/i.test(activeTitle)){if(addIngredient(raw,false)){mode="ingredients";block=null;}continue;}if(/^\d+(?:\.\d+)?$/.test(label))continue;addMethod(raw);continue;}
 if(q&&!isAction(actionLine)){addIngredient(raw,false);continue;}if(isAction(actionLine)){mode="instructions";addMethod(raw);continue;}if(mode==="ingredients")addIngredient(raw,true);
 }
 out.instructions=blocks.map(b=>(b.title&&b.title!=="Method"?b.title+"\n":"")+b.lines.join("\n")).join("\n\n");
 // Recover only explicit measured ingredient quantities in method sentences.
 // Component weights, temperatures, durations and placement measurements are excluded.
 function recoverMethodIngredients(line){
   const raw=clean(line),body=raw.replace(/^[*•-]\s*/,"").replace(/^\d+[.)]\s*/,"");
   if(!isAction(body))return;
   const unitPattern="g|grams?|kg|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|ฟอง|ชิ้น|กรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ";
   const quantityPattern="\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|[½⅓⅔¼¾⅛⅜⅝⅞]";
   const measured=new RegExp("("+quantityPattern+")\\s*("+unitPattern+")\\s+(?:of\\s+)?([^,;.!?]+?)(?=\\s+(?:and|or|plus|และ|หรือ)\\s+|[,;.!?]|$)","gi");
   const candidates=[];
   let match;
   while((match=measured.exec(body))){
     let name=clean(match[3]).replace(/\b(?:and|or|plus|และ|หรือ|into|onto|at|for|to|until|then|before|after|to obtain|to form|so that)\b.*$/i,"").replace(/[.)]+$/,"").trim();
     if(!name||/^(?:into|onto|at|for|to)\b/i.test(name))continue;
     if(/\b(?:mousse|crémeux|cremeux|sponge|cake|insert|glaze|ring|mold|mould|tray|mixture|batter|dough|base)\b/i.test(name))continue;
     const amount=number(match[1]),unit=/^(?:gram|grams)$/i.test(match[2])?"g":match[2].toLowerCase();
     if(!(amount>0)||time.test(unit))continue;
     candidates.push({name,used:amount,usageUnit:unit});
   }
   const trailing=new RegExp("([A-Za-zÀ-ÖØ-öø-ÿก-๙][A-Za-zÀ-ÖØ-öø-ÿก-๙' -]{1,70}?)\\s*\\(("+quantityPattern+")\\s*("+unitPattern+")\\)","gi");
   while((match=trailing.exec(body))){
     const name=clean(match[1]).replace(/^(?:add|mix|combine|stir|whisk|fold|sprinkle|place|use|the|some|a|an)\s+/i,"");
     if(!name||/\b(?:mousse|crémeux|cremeux|sponge|cake|insert|glaze|mixture|batter|dough|base)\b/i.test(name))continue;
     const amount=number(match[2]),unit=/^(?:gram|grams)$/i.test(match[3])?"g":match[3].toLowerCase();
     if(amount>0)candidates.push({name,used:amount,usageUnit:unit});
   }
   candidates.forEach(candidate=>{
     const canonical=norm(candidate.name);
     if(!canonical||out.ingredients.some(item=>norm(item.name)===canonical&&(norm(item.groupName)===norm(activeTitle)||!item.groupName)))return;
     let library=[];
     if(typeof window.rbPureSmartCandidates==="function"){
       try{library=window.rbPureSmartCandidates(candidate.name)||[];}catch(_){library=[];}
     }
     const unique=new Map(library.filter(x=>x&&!x.hidden).map(x=>[String(x.id),x]));
     const found=unique.size===1?Array.from(unique.values())[0]:null;
     const item={name:found?(found.nameEn||found.name||found.nameTh):candidate.name,used:candidate.used,usageUnit:candidate.usageUnit,
       groupName:activeTitle||"Method",sourceText:raw,sourceOriginalText:raw,sourceGroupText:raw,originalName:candidate.name,
       ingredientId:found?found.id:"",reviewRequired:true,quantityNote:"ดึงปริมาณจากวิธีทำ โปรดตรวจสอบว่าไม่ซ้ำกับยอดรวมในรายการส่วนผสม"};
     out.ingredients.push(item);current().ingredients.push(item);
   });
 }
 return out;
}
window.parseSmartRecipeContent=parseSmartRecipeContent;
})();