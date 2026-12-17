/* REBEL BAKER 10.5.24 · unified Smart Import parser
   Parse source once, preserve component boundaries and method order, and never
   treat action-led method sentences as ingredient rows. */
(function(){
"use strict";
function parseSmartRecipeContent(raw){
 const lines=String(raw||"").replace(/\r/g,"").split("\n"),out={recipeName:"",yieldValue:"",ingredients:[],instructions:"",productionDetails:"",notes:"",website:"",youtube:"",sourceCredit:"",composition:"",components:[],rawSource:String(raw||"")};
 const clean=s=>String(s||"").replace(/\u00a0/g," ").trim(),norm=s=>clean(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}%]+/gu," ").trim();
 const qty="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|[๐-๙\\d]+\\s+[๐-๙\\d]+\\/[๐-๙\\d]+|[๐-๙\\d]+\\/[๐-๙\\d]+|\\d+(?:[.,]\\d+)?|[๐-๙\\d]+(?:[.,][๐-๙\\d]+)?|[½⅓⅔¼¾⅛⅜⅝⅞])",units="%|g|grams?|kg|kilograms?|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|packages?|packs?|each|ea|pods?|pod\\(s\\)|eggs?|yolks?|whites?|leaves?|sprigs?|sticks?|slices?|sheets?|cloves?|pinches?|drops?|oeufs?|œufs?|gousses?|pincées?|pincees?|ฟอง|ชิ้น|เม็ด|ฝัก|ใบ|ก้าน|กลีบ|ลูก|แผ่น|แท่ง|หัว|ซอง|กระป๋อง|ขวด|ห่อ|กรัม|กก\\.?|กิโลกรัม|มล\\.?|ลิตร|ช้อนโต๊ะ|ช้อนชา|ถ้วย|ก\\.?|ชช\\.?|ชต\\.?";
 const qtyRx=new RegExp("^("+qty+")\\s*("+units+")?\\s+(.+)$","i"),tailRx=new RegExp("^(.+?)\\s+("+qty+")\\s*("+units+")$","i"),rangeRx=new RegExp("^(?:about|approximately|approx\\.?|around|roughly|circa)?\\s*("+qty+")\\s*(?:to|[-–—])\\s*("+qty+")\\s*("+units+")\\s+(.+)$","i"),unitOnlyRx=new RegExp("^("+qty+")\\s+(oeufs?|œufs?|eggs?)$","i"),amountOnlyRx=new RegExp("^("+qty+")\\s*("+units+")$","i");
 const countable=/\b(?:egg|eggs|oeuf|oeufs|œuf|œufs|yolk|yolks|white|whites|banana|bananas|apple|apples|orange|oranges|lemon|lemons|lime|limes|clove|cloves|pod|pods|gousse|gousses|leaf|leaves|sprig|sprigs|stick|sticks|slice|slices|sheet|sheets|piece|pieces|pincée|pincées|pincee|pincees)\b|ไข่|ฟอง|ชิ้น|เม็ด|ฝัก|ใบ|กลีบ/i,time=/^(?:sec|secs|second|seconds|min|mins|minute|minutes|hour|hours|hr|hrs|day|days|นาที|ชั่วโมง|วัน)$/i;
function number(s){let v=String(s).replace(/[๐-๙]/g,d=>String("๐๑๒๓๔๕๖๗๘๙".indexOf(d))).replace(",",".");const f={"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875};v=v.replace(/(\d+)\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g,(_,a,b)=>Number(a)+f[b]);let m=v.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(m)return +m[1]+(+m[2]/+m[3]);m=v.match(/^(\d+)\/(\d+)$/);return m?+m[1]/+m[2]:Number(v);}
function canonicalUnit(value){const unit=String(value||"").toLowerCase(),aliases={"gram":"g","grams":"g","ก":"g","ก.":"g","กก":"kg","กก.":"kg","มล":"ml","มล.":"ml","ช้อนชา":"tsp","ชช":"tsp","ชช.":"tsp","ช้อนโต๊ะ":"tbsp","ชต":"tbsp","ชต.":"tbsp","oeuf":"pcs","oeufs":"pcs","œuf":"pcs","œufs":"pcs","pod(s)":"pcs","gousse":"pcs","gousses":"pcs","pincée":"pinch","pincées":"pinch","pincee":"pinch","pincees":"pinch"};return aliases[unit]||unit;}
function getQty(line){
   let s=clean(line).replace(/[.!?]+$/,"").replace(/^[*•]\s*/,"").replace(/^\d+[.)]\s+/,"").replace(/\s*\.{2,}\s*/g," ").trim();
   const approximate=/^(?:about|approximately|approx\.?|around|roughly|circa)\s+/i.test(s);
   s=s.replace(/^(?:about|approximately|approx\.?|around|roughly|circa)\s+/i,"");
   let m=s.match(rangeRx);
   if(m){
     const unit=canonicalUnit(m[3]);
     return {name:clean(m[4]),used:"",usageUnit:"",quantityNote:"Range in source: "+m[1]+" to "+m[2]+" "+m[3],
       quantityRange:{min:number(m[1]),max:number(m[2]),unit},approximate,reviewRequired:true};
   }
   m=s.match(unitOnlyRx);
   if(m)return {name:"Egg",used:number(m[1]),usageUnit:"pcs",approximate,quantityNote:approximate?"Approximate quantity in source":""};
   let n="",u="",name="";
   m=s.match(qtyRx);
   if(m){n=m[1];u=m[2]||"";name=m[3];}
   // A leading percentage can describe an ingredient (e.g. 35% fat cream),
   // not its recipe quantity. Prefer a trailing measured amount when present.
   if(u==="%"&&!/(?:dark\s+)?chocolate|ช็อกโกแลต/i.test(name)){
     const trailingAmount=s.match(tailRx);
     if(trailingAmount){name=trailingAmount[1];n=trailingAmount[2];u=trailingAmount[3];}
   }
   else if(!m&&(m=s.match(tailRx))){name=m[1];n=m[2];u=m[3];}
   if(u==="%"&&/(?:dark\s+)?chocolate|ช็อกโกแลต/i.test(name))return null;
   if(!n||!name||time.test(u))return null;
   if(!u&&countable.test(name))u="pcs";
   if(!u)return null;
   const itemName=clean(name).replace(/^(?:of|the|de|du|des|la|le|les)\s+/i,"").replace(/^d['’]\s*/i,"");
   let unit=canonicalUnit(u);
   if(/^(?:egg|eggs|oeuf|oeufs|œuf|œufs|yolk|yolks|white|whites|pod|pods|gousse|gousses|leaf|leaves|sprig|sprigs|stick|sticks|slice|slices|sheet|sheets|clove|cloves)$/i.test(unit))unit="pcs";
   let finalName=itemName;
   if(/^yolks?$/i.test(finalName)&&unit==="pcs")finalName="Egg yolk";
   else if(/^whites?$/i.test(finalName)&&unit==="pcs")finalName="Egg white";
   return {name:finalName,used:number(n),usageUnit:unit,approximate,
     quantityNote:approximate?"Approximate quantity in source":""};
 }
  const ingredientHead=/^(?:ingredients?|ingrédients?|ingredient list|ingredients preparation|ingredients and preparation|used products|produits utilisés|ส่วนผสม|วัตถุดิบ)$/i,methodHead=/^(?:method|directions?|instructions?|preparation|préparation|préparations?|steps?|step by step instructions?|étapes?|etapes?|วิธีทำ|ขั้นตอนการทำ|ขั้นตอน|วิธีประกอบ)(?:\s+\d+(?:\s*[-–]\s*\d+)?)?$/i,notesHead=/^(?:notes?|tips?|หมายเหตุ|เคล็ดลับ|storage|shelf life)$/i;
 const meta=/^(?:total weight|total dough weight|yield|makes|servings?|for\s+\d+\s+servings?|main recipe|specific material|specific equipment|composition|step\s*\d+|day\s*\d+|equipment|tools|utensils|matériel|matériels|équipement|équipements|pan size|mold size|mould size|tin size|size|diameter|difficulty|preparation time|total time|bake time)$/i;
  const action=/^(?:preheat|combine|cream|whisk|mix|melt|whip|prepare|heat|warm|boil|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|assembling|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|press|drain|rinse|remove|cover|wrap|reduce|fill|insert|finish|serve|allow|leave|let|continue|repeat|ensure|meanwhile|then|finally|once|when|while|until|after|before|make|turn out|to make|to use|the mixture|the dough|the mousse|faire|réserver|chauffer|ajouter|mélanger|fouetter|verser|incorporer|cuire|laisser|monter|battre|préparer|réduire|refroidir|tamiser|fondre|étaler|démouler)\b/i;
const thaiAction=/^(?:ตี(?=(?:ไข่|เนย|ครีม|วิป|ส่วนผสม|จน|ให้))|ผสม(?=(?:ส่วนผสม|แป้ง|เนย|ไข่|ครีม|น้ำ|จน|ให้))|นวด(?=(?:แป้ง|โด|จน|ให้))|ตะล่อม(?=(?:ส่วนผสม|แป้ง|ไข่ขาว|จน|ให้))|คน(?=(?:ส่วนผสม|จน|ให้|ตลอด))|เท(?=(?:ส่วนผสม|ลง|ใส่|ลงใน))|ร่อน(?=(?:แป้ง|ผง|ส่วนผสม))|อบ(?=(?:\s|ที่|จน|เค้ก|ขนม|ต่อ|ไฟ|ประมาณ))|ต้ม(?=(?:นม|น้ำ|ครีม|ส่วนผสม|จน|ให้))|เคี่ยว(?=(?:ส่วนผสม|ซอส|น้ำเชื่อม|จน|ให้))|แช่(?=(?:เจลาติน|เย็น|แข็ง|น้ำ|ตู้))|พัก(?=(?:แป้ง|โด|ส่วนผสม|ให้|จน|ไว้))|แบ่ง(?=(?:แป้ง|โด|ส่วนผสม|เป็น))|คลึง(?=(?:แป้ง|โด))|พับ(?=(?:แป้ง|โด|ส่วนผสม))|หมัก(?=(?:แป้ง|โด|จน|ไว้))|ปาด(?=(?:ครีม|ส่วนผสม|หน้า|ให้))|เกลี่ย(?=(?:ส่วนผสม|ให้))|บีบ(?=(?:ครีม|ส่วนผสม|ลง|เป็น))|หยอด(?=(?:ส่วนผสม|ลง|ใส่))|โรย(?=(?:น้ำตาล|ผง|ถั่ว|หน้า|ลง))|ประกอบ(?=(?:เค้ก|ชั้น|เข้าด้วยกัน))|ตกแต่ง(?=(?:หน้า|ด้วย|ให้))|ละลาย(?=(?:เนย|ช็อกโกแลต|น้ำตาล|เจลาติน|ส่วนผสม))|อุ่น(?=(?:นม|ครีม|น้ำ|เตา|ส่วนผสม|ให้))|ชง(?=(?:กาแฟ|ชา|โกโก้))|เตรียม(?=(?:ส่วนผสม|พิมพ์|ถาด|เตา|อุปกรณ์))|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น(?=(?:ส่วนผสม|ผลไม้|ให้))|กรอง(?=(?:ส่วนผสม|ซอส|ครีม))|ตั้งไฟ|ทา(?=(?:เนย|น้ำมัน|พิมพ์|ถาด|หน้า|ด้วย))|ตัด(?=(?:แบ่ง|เป็น|ชิ้น|ขอบ))|เติม(?=(?:น้ำ|นม|ส่วนผสม|น้ำตาล|ลง))|คลุก(?=(?:ส่วนผสม|แป้ง|ให้)))/u;
  const isAction=value=>action.test(String(value||""))||thaiAction.test(String(value||""));
 const componentWord=/\b(?:insert|entremet|entremets|confit|cremeux|crémeux|mousse|glaze|ganache|dacquoise|sponge|biscuit|sabl[eé]|choux|pralin[eé]|crunch|croustillant|base|shell|curd|compote|joconde|streusel|crumble|syrup|buttercream|frosting|filling|topping|decoration|assembly|assembling|finishing|sauce|pastry|cake|dough|caramel|meringue|marshmallow|layer|component|part|ชั้น|ไส้|มูส|กานาช|คาราเมล|ซอส|ฐาน|ตกแต่ง|ประกอบ)(?:\b|$)/i;
 let mode="ingredients",activeTitle="",firstContent=true,creditPending=false,composition=false,blocks=[],block=null;
 function getComponent(title){title=clean(title).replace(/^for the /i,"").replace(/[:：]$/,"").replace(/\s*\((?:\d+\s+days? before|1 day before|2 days? before)\)\s*$/i,"").trim();if(!title)return null;let c=out.components.find(x=>norm(x.title)===norm(title));if(!c){c={title,ingredients:[],instructions:[],subheadings:[]};out.components.push(c);}activeTitle=c.title;return c;}
 function current(){return getComponent(activeTitle||"Ingredients");}
 function addMethod(line){const content=clean(line).replace(/^>>\s*(?:method|directions?|instructions?|วิธีทำ)\s*[:：]\s*/i,"").replace(/^[-*•]\s*/,"");if(!content)return;if(!block||block.title!==activeTitle){block={title:activeTitle||"Method",lines:[]};blocks.push(block);}block.lines.push(content);current().instructions.push(content);recoverMethodIngredients(content);}
 function splitConnector(value,kind){
   const text=clean(value),parts=[];let depth=0,start=0;
   for(let i=0;i<text.length;i++){
     const ch=text[i];
     if(ch==="("||ch==="["||ch==="{"){depth++;continue;}
     if(ch===")"||ch==="]"||ch==="}"){depth=Math.max(0,depth-1);continue;}
     if(depth)continue;
     let width=0;
     if(kind==="or"){
       if(text.slice(i,i+2).toLowerCase()==="or"&&(i===0||!/[A-Za-z0-9]/.test(text[i-1]))&&(i+2===text.length||!/[A-Za-z0-9]/.test(text[i+2])))width=2;
       else if(text.slice(i,i+4)==="หรือ")width=4;else if(text.slice(i,i+2).toLowerCase()==="ou"&&(i===0||!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(text[i-1]))&&(i+2===text.length||!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(text[i+2])))width=2;
     }else{
       if(ch==="&"||ch==="+")width=1;
       else if(text.slice(i,i+3).toLowerCase()==="and"&&(i===0||!/[A-Za-z0-9]/.test(text[i-1]))&&(i+3===text.length||!/[A-Za-z0-9]/.test(text[i+3])))width=3;
       else if(text.slice(i,i+3)==="และ")width=3;else if(text.slice(i,i+2).toLowerCase()==="et"&&(i===0||!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(text[i-1]))&&(i+2===text.length||!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(text[i+2])))width=2;
     }
     if(width){parts.push(clean(text.slice(start,i)));i+=width-1;start=i+1;}
   }
   if(!parts.length)return [text];
   parts.push(clean(text.slice(start)));
   return parts.filter(Boolean);
 }
 function normalizeIngredientName(value){
   const source=clean(value);let name=source,ingredientId="",preparationNote="";
   const breakdownMatch=source.match(/\s*\(([^()]*(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|grams?|kg|ml|tsp|tbsp|cups?|oz|lb|กรัม|มล\.?|ช้อนชา|ช้อนโต๊ะ)[^()]*)\)\s*$/i);
   const sourceWithoutBreakdown=breakdownMatch?source.slice(0,breakdownMatch.index).trim():source;
   const leadingBreakdownMatch=sourceWithoutBreakdown.match(/^\s*\(([^()]*(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|grams?|kg|ml|tsp|tbsp|cups?|oz|lb|กรัม|มล\.?|ช้อนชา|ช้อนโต๊ะ)[^()]*)\)\s*/i);
   const sourceWithoutLeadingBreakdown=leadingBreakdownMatch?sourceWithoutBreakdown.slice(leadingBreakdownMatch[0].length).trim():sourceWithoutBreakdown;
   const sourceWithoutArticles=sourceWithoutLeadingBreakdown.replace(/^(?:of|de|du|des|la|le|les)\s+/i,"").replace(/^d['’]\s*/i,"");
   const sourceWithoutPurpose=sourceWithoutArticles.replace(/\s+(?:pour faire|pour réaliser|to make|for making)\b.*$/i,"");
   const normalizedSource=sourceWithoutPurpose.replace(/^(?:warm|warmed|heated)\s+/i,"");
   const prefixNote=normalizedSource!==sourceWithoutPurpose?"Warm":"";
   const breakdownNote=[breakdownMatch?"Quantity breakdown: "+breakdownMatch[1]:"",leadingBreakdownMatch?"Quantity breakdown: "+leadingBreakdownMatch[1]:""].filter(Boolean).join("; ");
   const purposeNote=sourceWithoutPurpose!==sourceWithoutArticles?"Purpose: "+sourceWithoutArticles.slice(sourceWithoutPurpose.length).trim():"";
   if(/^(?:fine|extra fine|superfine)\s+almond flour$/i.test(sourceWithoutPurpose)){
     name=sourceWithoutPurpose;
     preparationNote=[breakdownNote,purposeNote,prefixNote].filter(Boolean).join("; ");
     return {name,ingredientId:"",preparationNote,reviewRequired:true,forceManualMatch:true};
   }
   try{
     const parser=window.rbIngredientCore;
     const parsed=parser&&typeof parser.parseName==="function"?parser.parseName(normalizedSource):null;
     const sourceKey=norm(source),baseKey=norm(parsed&&parsed.base||"");
     const almondAliases=["almond flour","almond meal","ground almond","ground almonds","almond powder","white almond powder","อัลมอนด์ป่น","ผงอัลมอนด์"];
     const coffeeAliases=["espresso","espresso coffee","espresso powder","เอสเพรสโซ","เอสเปรสโซ"];
     const forcedCanonical=almondAliases.includes(sourceKey)||almondAliases.includes(baseKey)?"Almond":
       coffeeAliases.includes(sourceKey)||coffeeAliases.includes(baseKey)?"Coffee":"";
     const lookupName=forcedCanonical||(parsed&&parsed.base)||normalizedSource;
     if(forcedCanonical||parsed&&parsed.base)name=forcedCanonical||parsed.base;
     preparationNote=[breakdownNote,purposeNote,prefixNote,...(Array.isArray(parsed&&parsed.note)?parsed.note:[])].filter(Boolean).join("; ");
     let candidates=[];
     if(typeof window.rbPureSmartCandidates==="function"){
       // Try the complete normalized phrase first to preserve identity terms,
       // then the parsed base as a safe fallback for aliases and descriptors.
       const lookups=[...new Set([normalizedSource,lookupName].map(clean).filter(Boolean))];
       for(const candidateName of lookups){
         try{candidates=window.rbPureSmartCandidates(candidateName)||[];}catch(_){candidates=[];}
         candidates=candidates.filter(item=>item&&!item.hidden);
         if(candidates.length)break;
       }
     }
     const unique=new Map(candidates.filter(item=>item&&item.id!=null).map(item=>[String(item.id),item]));
     const found=unique.size===1?Array.from(unique.values())[0]:null;
     if(found){
       const sourceIsThai=/[\u0E00-\u0E7F]/.test(source);
       const recordName=clean(found.name);
       const recordIsThai=/[\u0E00-\u0E7F]/.test(recordName);
       const english=clean(found.nameEn)||(!recordIsThai?recordName:"");
       const thai=clean(found.nameTh)||(recordIsThai?recordName:"");
       name=forcedCanonical||(sourceIsThai?(thai||english||lookupName):(english||thai||lookupName));
       ingredientId=found.id==null?"":found.id;
     }
   }catch(_){}
   return {name,ingredientId,preparationNote};
 }
 function splitPart(value){
   const part=clean(value).replace(/^(?:homemade|house[- ]made)\s+/i,"").replace(/\s+praline\s+paste$/i,"").replace(/^[,;]\s*|[,;]\s*$/g,"").trim();
   if(/^(?:softened|melted|diced|chopped|sifted|toasted|roasted|chilled|warmed|beaten|sieved|grated|crushed|finely|coarsely|roughly|at room temperature|room temperature|to taste|as needed|ramolli|ramollie|fondu|fondue|haché|hachée|hachés|hachées|tamisé|tamisée|torréfié|torréfiée|refroidi|refroidie|battu|battue)$/i.test(part))return "";
   return part;
 }
 function isSingleCompoundProductName(name,parts){
   const productEnding=/\b(?:purée|puree|praliné|praline|paste|flour|powder|meal|mix|blend|cream|milk|butter|sugar|chocolate|syrup|sauce|gel|glaze|curd|dough|pastry|cheese|yogurt|juice|oil|water|extract|essence|mousse|ganache|vanilla|eggs?)\s*$/i;
   const stripNote=value=>clean(value).replace(/\s*\([^()]*\)\s*$/,"").trim();
   const cleanName=stripNote(name),cleanParts=parts.map(stripNote);
   return cleanParts.length>1&&cleanParts.filter(part=>productEnding.test(part)).length===1&&productEnding.test(cleanName);
 }
 function addIngredient(line,unquantified){
   const raw=clean(line).replace(/^[-*•]\s*/,"").replace(/^\d+[.)]\s+/,"");
   if(!raw||meta.test(raw)||/^total\s+.*weight\b/i.test(raw)||ingredientHead.test(raw))return false;
   const nested=raw.match(/^(.+?)\s*\(([^()]*)\)\s*$/);
   if(nested){
     const parts=nested[2].split(/\s*(?:\+|&|\band\b|และ|\bet\b)\s*/i).map(clean).filter(Boolean);
     const nestedItems=parts.map(part=>({part,quantity:getQty(part)}));
     if(!getQty(nested[1])&&nestedItems.length>1&&nestedItems.every(entry=>entry.quantity)){
       nestedItems.forEach(entry=>{
         const quantity=entry.quantity,normalized=normalizeIngredientName(quantity.name);
         const item={name:normalized.name,used:quantity.used||"",usageUnit:quantity.usageUnit||"",
           groupName:activeTitle||"Ingredients",subRecipeName:clean(nested[1]),
           sourceText:entry.part,sourceOriginalText:raw,sourceGroupText:raw,originalName:quantity.name,
           ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,
           quantityNote:quantity.quantityNote||"",quantityRange:quantity.quantityRange||null,reviewRequired:true};
         out.ingredients.push(item);current().ingredients.push(item);
       });
       return true;
     }
   }
   const measuredParts=splitConnector(raw,"and").map(clean).filter(Boolean);
   const measuredItems=measuredParts.map(part=>({part,quantity:getQty(part)}));
   if(measuredItems.length>1&&measuredItems.every(entry=>entry.quantity)){
     measuredItems.forEach(entry=>{
       const quantity=entry.quantity,normalized=normalizeIngredientName(quantity.name);
       const item={name:normalized.name,used:quantity.used||"",usageUnit:quantity.usageUnit||"",
         groupName:activeTitle||"Ingredients",sourceText:entry.part,sourceOriginalText:raw,sourceGroupText:raw,
         originalName:quantity.name,ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,
         quantityNote:quantity.quantityNote||"",quantityRange:quantity.quantityRange||null,
         reviewRequired:!!quantity.reviewRequired||!!quantity.approximate};
       out.ingredients.push(item);current().ingredients.push(item);
     });
     return true;
   }
   const q=getQty(raw),actionLine=isAction(raw.replace(/^[-*•]\s*/,""));
   const compact=raw.match(/^(.+?)\s*(?:\+|&|\band\b|และ)\s*(.+?)\s+([0-9๐-๙]+(?:[.,][0-9๐-๙]+)?)\s*\+\s*([0-9๐-๙]+(?:[.,][0-9๐-๙]+)?)$/i);
   if(compact){
     [compact[1],compact[2]].forEach((part,index)=>{
       const normalized=normalizeIngredientName(clean(part));
       const item={name:normalized.name,used:number(compact[index+3]),usageUnit:"",groupName:activeTitle||"Ingredients",
         sourceText:raw,sourceOriginalText:raw,originalName:clean(part),ingredientId:normalized.ingredientId,
         preparationNote:normalized.preparationNote,reviewRequired:true};
       out.ingredients.push(item);current().ingredients.push(item);
     });
     return true;
   }
   if(q){
     const ors=splitConnector(q.name,"or");
     if(ors.length>1){
       const details=ors.map(part=>{const normalized=normalizeIngredientName(splitPart(part));return {name:normalized.name,source:clean(part),ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote};});
       const item={name:details[0].name,used:q.used||"",usageUnit:q.usageUnit||"",groupName:activeTitle||"Ingredients",sourceText:raw,sourceOriginalText:raw,originalName:q.name,choiceType:"one-of",alternatives:details.map(x=>x.name),alternativeDetails:details,quantityNote:q.quantityNote||"",quantityRange:q.quantityRange||null,reviewRequired:true};
       out.ingredients.push(item);current().ingredients.push(item);return true;
     }
     const ands=splitConnector(q.name,"and").map(splitPart).filter(Boolean);
     if(ands.length>1&&!isSingleCompoundProductName(q.name,ands)){
       ands.forEach(part=>{
         const normalized=normalizeIngredientName(part);
         const item={name:normalized.name,used:"",usageUnit:"",groupName:activeTitle||"Ingredients",quantityNote:q.quantityNote||("ปริมาณรวม "+q.used+" "+q.usageUnit+" เป็นของส่วนผสมรวม ต้นฉบับไม่ได้แยกปริมาณ"),quantityRange:q.quantityRange||null,sourceText:raw,sourceOriginalText:raw,originalName:part,ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,reviewRequired:true};
         out.ingredients.push(item);current().ingredients.push(item);
       });
       return true;
     }
     const normalized=normalizeIngredientName(q.name);
     const item={name:normalized.name,used:q.used||"",usageUnit:q.usageUnit||"",groupName:activeTitle||"Ingredients",sourceText:raw,sourceOriginalText:raw,originalName:q.name,ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,quantityNote:q.quantityNote||"",quantityRange:q.quantityRange||null,reviewRequired:!!q.reviewRequired||!!q.approximate||!!normalized.reviewRequired,forceManualMatch:!!normalized.forceManualMatch};
     out.ingredients.push(item);current().ingredients.push(item);return true;
   }
   if(!unquantified||actionLine||raw.length>100||/[.!?]$/.test(raw))return false;
   const ors=splitConnector(raw.replace(/[:：]$/,""),"or");
   if(ors.length>1){
     const details=ors.map(part=>{const normalized=normalizeIngredientName(splitPart(part));return {name:normalized.name,source:clean(part),ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote};});
     const item={name:details[0].name,used:"",usageUnit:"",groupName:activeTitle||"Ingredients",sourceText:raw,sourceOriginalText:raw,originalName:raw,choiceType:"one-of",alternatives:details.map(x=>x.name),alternativeDetails:details,reviewRequired:true};
     out.ingredients.push(item);current().ingredients.push(item);return true;
   }
   const ands=splitConnector(raw.replace(/[:：]$/,""),"and").map(splitPart).filter(Boolean);
   if(ands.length>1&&!isSingleCompoundProductName(raw,ands)){
     ands.forEach(part=>{
       const normalized=normalizeIngredientName(part);
       const item={name:normalized.name,used:"",usageUnit:"",groupName:activeTitle||"Ingredients",quantityNote:"ต้นฉบับไม่ได้ระบุปริมาณแยกสำหรับวัตถุดิบแต่ละตัว",sourceText:raw,sourceOriginalText:raw,originalName:part,ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,reviewRequired:true};
       out.ingredients.push(item);current().ingredients.push(item);
     });
     return true;
   }
   const normalized=normalizeIngredientName(raw.replace(/[:：]$/,""));
   const item={name:normalized.name,used:"",usageUnit:"",groupName:activeTitle||"Ingredients",quantityNote:"ต้นฉบับไม่ได้ระบุปริมาณ",sourceText:raw,sourceOriginalText:raw,originalName:raw,ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote};
   out.ingredients.push(item);current().ingredients.push(item);return true;
 }
 function titleOf(s){return clean(s).replace(/^#{1,6}\s*/,"").replace(/^\d+\s*[.)]\s*/,"").replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"").replace(/^\[LAYER\s*\d+\s*:\s*/i,"").replace(/\]$/,"").replace(/^for the /i,"").replace(/[:：]$/,"").replace(/\s*\((?:\d+\s+days? before|1 day before|2 days? before)\)\s*$/i,"").trim();}
 function isComponent(s,i){const title=titleOf(s);if(!title||/^\s*[*•-]\s+/.test(s)||getQty(s)||title.length>90||/[.!?]$/.test(title)||meta.test(title))return false;if(/^(?:layer|component|part)\s*\d*\s*[:：.-]/i.test(s)||/^\[LAYER\s*\d+\s*:/i.test(s))return true;if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(s))return true;let hasQty=false;for(const candidate of lines.slice(i+1,i+5)){const inputTagged=/^\s*\[Input\]\s*/i.test(candidate);const value=clean(candidate).replace(/^\[Input\]\s*/i,"");if(!value)continue;if(inputTagged&&!getQty(value))break;if(ingredientHead.test(value)||getQty(value)&&!isAction(value)){hasQty=true;break;}if(/^[*•-]\s+/.test(value)||isAction(value)||/^(?:step|day|assembly|assembling)/i.test(value))break;}const assemblyLike=/^(?:final\s+)?assembly(?:\s+and\s+finishing)?$|^(?:assembling(?: and freezing)?|decoration|finishing)$/i.test(title);return componentWord.test(title)&&(hasQty||(!assemblyLike&&(title===title.toUpperCase()||/[:：]$/.test(clean(s)))));}
 for(let i=0;i<lines.length;i++){const sourceLine=clean(lines[i]);const inputTagged=/^\[Input\]\s*/i.test(sourceLine);const raw=sourceLine.replace(/^\[Input\]\s*/i,"");if(!raw||/^[\s\-—–_=*•·.]+$/.test(raw))continue;const line=raw.replace(/^#{1,6}\s*/,"").trim(),label=line.replace(/^[-*•]\s*/,"").replace(/[:：]$/,"").trim(),actionLine=line.replace(/^[*•-]\s*/,"");const sectionOnly=/(?:confit|crémeux|cremeux|mousse|glaze|ganache|dacquoise|sponge|biscuit|sablé|sable|choux|crunch|base|shell|insert|filling|topping|syrup|curd|compote|joconde|streusel|crumble|buttercream|assembly|decoration|finishing)$/i.test(titleOf(label));if(firstContent&&!getQty(line)&&!isAction(actionLine)&&!meta.test(label)&&!ingredientHead.test(label)&&!methodHead.test(label)&&!notesHead.test(label)&&!sectionOnly){out.recipeName=label;firstContent=false;continue;}firstContent=false;
 const credit=label.match(/^(?:original recipe|recipe by|created by|author|สูตรโดย|ผู้เขียน)\s*[:：]?\s*(.*)$/i);if(credit){if(credit[1])out.sourceCredit=credit[1];else creditPending=true;continue;}if(creditPending){if(!getQty(line)){out.sourceCredit=label;creditPending=false;continue;}creditPending=false;}
 if(/^composition$/i.test(label)){composition=true;continue;}if(composition){if(ingredientHead.test(label)||isComponent(line,i))composition=false;else{out.composition+=(out.composition?"\n":"")+raw;continue;}}
 const y=label.match(/^(?:yield|makes|servings?)\s*[:：]?\s*(\d+(?:\.\d+)?)/i);if(y){out.yieldValue=y[1];continue;}if(/^(?:makes|yield|servings?)\b/i.test(label)){out.productionDetails+=(out.productionDetails?"\n":"")+raw;continue;}if(/^total\s+.*weight\b/i.test(label)){out.productionDetails+=(out.productionDetails?"\n":"")+raw;continue;}if(/^(?:equipment|tools|utensils|matériel|matériels|équipement|équipements)$/i.test(label)){mode="references";continue;}if(meta.test(label))continue;
 if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(label)){getComponent("Decoration & Assembly");mode="instructions";block=null;continue;}if(/^\[LAYER\s*\d+\s*:/i.test(label)){getComponent(titleOf(label));mode="ingredients";block=null;continue;}
 if(ingredientHead.test(label)){mode="ingredients";continue;}if(methodHead.test(label)){mode="instructions";block=null;if(!activeTitle||norm(activeTitle)==="ingredients")getComponent("Method");continue;}if(notesHead.test(label)){mode="notes";out.notes+=(out.notes?"\n":"")+label;continue;}if(/^(?:final\s+)?assembly(?:\s+and\s+finishing)?$|^(?:assembling(?: and freezing)?|decoration|finishing)$/i.test(titleOf(label))&&!isComponent(line,i)){mode="instructions";block=null;addMethod(raw);continue;}
 if(isComponent(line,i)&&!(mode==="instructions"&&inputTagged)){const title=titleOf(line);getComponent(title);firstContent=false;mode="ingredients";block=null;continue;}if(mode==="ingredients"&&/[:：]$/.test(raw)&&!getQty(line)){const component=current();component.subheadings=component.subheadings||[];component.subheadings.push(label);continue;}
 if(mode==="notes"){out.notes+=(out.notes?"\n":"")+raw;continue;}if(mode==="references")continue;
 if(/^>>\s*(?:method|directions?|instructions?|วิธีทำ)\s*[:：]/i.test(line)){mode="instructions";block=null;if(!activeTitle||norm(activeTitle)==="ingredients")getComponent("Method");addMethod(raw);continue;}
 if(mode==="ingredients"){const amountOnly=line.match(amountOnlyRx);const standaloneCountable=!!(amountOnly&&/^(?:eggs?|yolks?|whites?)$/i.test(amountOnly[2]));if(amountOnly&&!standaloneCountable){const next=clean(lines[i+1]).replace(/^\[Input\]\s*/i,"").replace(/^#{1,6}\s*/,"").trim();const nextStartsWithMeasure=new RegExp("^("+qty+")\\s*("+units+")\\s+.+$","i").test(next);const percentDescriptor=/^\d+(?:[.,]\d+)?\s*%\s+/i.test(next);if(next&&!ingredientHead.test(next)&&!methodHead.test(next)&&!notesHead.test(next)&&!isAction(next)&&!amountOnlyRx.test(next)&&(!nextStartsWithMeasure||percentDescriptor)){addIngredient(amountOnly[1]+" "+amountOnly[2]+" "+next,false);i++;continue;}}}const q=getQty(line);if(mode==="instructions"){if(q&&!isAction(actionLine)&&!/^assembly|assembling|decoration/i.test(activeTitle)){if(addIngredient(raw,false)){mode="ingredients";block=null;}continue;}if(/^\d+(?:\.\d+)?$/.test(label))continue;addMethod(raw);continue;}
 if(q){addIngredient(raw,false);continue;}if(isAction(actionLine)&&!normalizeIngredientName(actionLine).ingredientId){mode="instructions";if(!activeTitle||norm(activeTitle)==="ingredients")getComponent("Method");block=null;addMethod(raw);continue;}if(mode==="ingredients")addIngredient(raw,true);
 }
 const methodBody=blocks.map(b=>(b.title&&b.title!=="Method"?b.title+"\n":"")+b.lines.join("\n")).join("\n\n");const methodLineSet=new Set(methodBody.split("\n").map(clean));const missingComponentTitles=out.components.map(component=>component.title).filter(title=>!methodLineSet.has(title)&&!["ingredients","method"].includes(norm(title)));out.instructions=[...missingComponentTitles,methodBody].filter(Boolean).join("\n\n");
 // Recover only explicit measured ingredient quantities in method sentences.
 // Component weights, temperatures, durations and placement measurements are excluded.
 function recoverMethodIngredients(line){
   const raw=clean(line),body=raw.replace(/^[*•-]\s*/,"").replace(/^\d+[.)]\s*/,"").replace(/[.!?]+$/,"");
   if(!isAction(body))return;
   const unitPattern="g|grams?|kg|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|ฟอง|ชิ้น|กรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ก\\.?|ชช\\.?|ชต\\.?";
   const quantityPattern="\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|[๐-๙\\d]+\\s+[๐-๙\\d]+\\/[๐-๙\\d]+|[๐-๙\\d]+\\/[๐-๙\\d]+|[๐-๙\\d]+|[½⅓⅔¼¾⅛⅜⅝⅞]";
   const measured=new RegExp("("+quantityPattern+")\\s*("+unitPattern+")\\s+(?:of\\s+)?([^,;.!?]+?)(?=\\s+(?:and|or|plus|et|ou|และ|หรือ)\\s+|[,;.!?]|$)","gi");
   const trailingMeasured=new RegExp("^(?:warm|heat|heat up|boil|melt|add|mix|combine|stir|whisk|fold|prepare|pour|use|place|blend|cream|beat|whip)\\s+(.+?)\\s+("+quantityPattern+")\\s*("+unitPattern+")$","i");
   const thaiTrailingMeasured=new RegExp("^(?:อุ่น|ต้ม|เคี่ยว|ละลาย|เติม|ผสม|คน|ตี|เท|ใส่)(.+?)\\s*("+quantityPattern+")\\s*("+unitPattern+")$","i");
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
   let tail=body.match(trailingMeasured);
   if(tail)candidates.push({name:clean(tail[1]),used:number(tail[2]),usageUnit:tail[3].toLowerCase()});
   tail=body.match(thaiTrailingMeasured);
   if(tail)candidates.push({name:clean(tail[1]),used:number(tail[2]),usageUnit:tail[3].toLowerCase()});
   const trailing=new RegExp("([A-Za-zÀ-ÖØ-öø-ÿก-๙][A-Za-zÀ-ÖØ-öø-ÿก-๙' -]{1,70}?)\\s*\\(("+quantityPattern+")\\s*("+unitPattern+")\\)","gi");
   while((match=trailing.exec(body))){
     const name=clean(match[1]).replace(/^(?:add|mix|combine|stir|whisk|fold|sprinkle|place|use|the|some|a|an)\s+/i,"");
     if(!name||/\b(?:mousse|crémeux|cremeux|sponge|cake|insert|glaze|mixture|batter|dough|base)\b/i.test(name))continue;
     const amount=number(match[2]),unit=/^(?:gram|grams)$/i.test(match[3])?"g":match[3].toLowerCase();
     if(amount>0)candidates.push({name,used:amount,usageUnit:unit});
   }
   candidates.forEach(candidate=>{
     const normalized=normalizeIngredientName(candidate.name);
     const canonical=norm(normalized.name);
     if(!canonical)return;
     const unitAliases={"gram":"g","grams":"g","ก":"g","ก.":"g","กก":"kg","กก.":"kg","มล":"ml","มล.":"ml","ช้อนชา":"tsp","ชช":"tsp","ชช.":"tsp","ช้อนโต๊ะ":"tbsp","ชต":"tbsp","ชต.":"tbsp"};
     const usageUnit=unitAliases[String(candidate.usageUnit||"").toLowerCase()]||String(candidate.usageUnit||"").toLowerCase();
     const sameGroup=out.ingredients.some(item=>{
       const sameScope=norm(item.groupName)===norm(activeTitle)||!item.groupName||norm(activeTitle)==="method";
       const sameId=normalized.ingredientId&&String(item.ingredientId||"")===String(normalized.ingredientId);
       return sameScope&&(sameId||norm(item.name)===canonical);
     });
     if(sameGroup)return;
     const item={name:normalized.name,used:candidate.used,usageUnit,
       groupName:activeTitle||"Method",sourceText:raw,sourceOriginalText:raw,sourceGroupText:raw,originalName:candidate.name,
       ingredientId:normalized.ingredientId,preparationNote:normalized.preparationNote,reviewRequired:true,quantityNote:"ดึงปริมาณจากวิธีทำ โปรดตรวจสอบว่าไม่ซ้ำกับยอดรวมในรายการส่วนผสม"};
     out.ingredients.push(item);current().ingredients.push(item);
   });
 }
 return out;
}
parseSmartRecipeContent.parserId="rb-smart-import-core-unified";
window.parseSmartRecipeContent=parseSmartRecipeContent;
})();