/* REBEL BAKER 10.5.17 · structured method-ingredient reasoning.
   Recover ingredient entities mentioned in compound Method clauses while keeping
   the original Method sentence untouched. This layer does not alter Recipe UI. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=v=>String(v==null?"":v).trim();
  const norm=v=>clean(v).normalize("NFKC").toLocaleLowerCase()
    .replace(/[‐‑‒–—]/g,"-").replace(/[()[\]]/g," ")
    .replace(/[.,;:!?]/g," ").replace(/\s+/g," ").trim();
  const baseCandidates=window.rbPureSmartCandidates;
  if(typeof baseCandidates==="function"){
    const safeAliases={
      "เหลือทะเลผง":"sea salt",
      "เกลือทะเลผง":"sea salt",
      "ผงเกลือทะเล":"sea salt",
      "เกลือทะเลป่น":"sea salt",
      "sea salt powder":"sea salt",
      "fine sea salt":"sea salt",
      "fine sea salt powder":"sea salt"
    };
    window.rbPureSmartCandidates=function(name){
      const key=norm(name),canonical=safeAliases[key];
      if(!canonical)return baseCandidates(name);
      const found=baseCandidates(canonical);
      if(!Array.isArray(found))return [];
      return found.filter(item=>{
        const names=[item&&item.name,item&&item.nameTh,item&&item.nameEn]
          .concat(item&&Array.isArray(item.aliases)?item.aliases:[]).map(norm);
        return names.some(value=>["sea salt","เกลือทะเล","fine sea salt"].includes(value));
      });
    };
  }
  const units="g|grams?|kg|kilograms?|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lb|lbs|pounds?|pcs?|pieces?|each|ea|eggs?|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pods?|กรัม|กิโลกรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น|เม็ด|ลูก|แผ่น|แท่ง|ฝัก";
  const amountTail=new RegExp("^(.*?)(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\\s*("+units+")\\s*$","i");
  const unitMap={"gram":"g","grams":"g","กิโลกรัม":"kg","มล":"ml","มล.":"ml","milliliter":"ml","milliliters":"ml","millilitre":"ml","millilitres":"ml","liter":"L","liters":"L","litre":"L","litres":"L","teaspoon":"tsp","teaspoons":"tsp","ช้อนชา":"tsp","tablespoon":"tbsp","tablespoons":"tbsp","ช้อนโต๊ะ":"tbsp","pieces":"pcs","piece":"pcs","each":"pcs","ea":"pcs","egg":"pcs","eggs":"pcs","banana":"pcs","bananas":"pcs","apple":"pcs","apples":"pcs","orange":"pcs","oranges":"pcs","lemon":"pcs","lemons":"pcs","lime":"pcs","limes":"pcs","clove":"pcs","cloves":"pcs","slice":"pcs","slices":"pcs","sheet":"pcs","sheets":"pcs","leaf":"pcs","leaves":"pcs","sprig":"pcs","sprigs":"pcs","stick":"pcs","sticks":"pcs","pod":"pcs","pods":"pcs","ฟอง":"pcs","ชิ้น":"pcs","เม็ด":"pcs","ลูก":"pcs","แผ่น":"pcs","แท่ง":"pcs","ฝัก":"pcs","กรัม":"g","ลิตร":"L"};
  const actionPrefix=/^(?:mix|combine|whisk|beat|whip|fold|stir|add|use|choose|select|substitute|blend|cream|melt|pour|prepare|heat|cook|knead|emulsify|rub|toss|coat|incorporate|place|transfer|bring|bake|chill|freeze|assemble|sift|sprinkle|pipe|spread|brush|drizzle|press|shape|roll|cut|slice|grate|crush|grind|toast|roast|boil|simmer|reduce|strain|cool|refrigerate|decorate|layer|stack|fill|cover|seal|dip|ตี|ผสม|นำไปผสม|นำส่วนผสม|นำ|คน|ตะล่อม|คลุก|ละลาย|เติม|ใส่|ใช้|เลือก|แทน|ปั่น|นวด|บด|คั่ว|หั่น|เท|ตั้ง|แช่|อบ|พัก|กวน|ร่อน|โรย|ปาด|บีบ|ประกอบ|ทา|พรม|เคลือบ|หยอด|ตัก|ตัด|แยก|สับ|ต้ม|นึ่ง|ลวก|กรอง|คลุกเคล้า|ชง)/i;
  function numericAmount(raw){
    const value=String(raw||"").replace(/,/g,".");
    if(/^\d+\s+\d+\/\d+$/.test(value)){const p=value.split(/\s+/),f=p[1].split("/");return Number(p[0])+Number(f[0])/Number(f[1]);}
    if(/^\d+\/\d+$/.test(value)){const f=value.split("/");return Number(f[0])/Number(f[1]);}
    if(/^[½⅓⅔¼¾⅛⅜⅝⅞]$/.test(value))return {"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875}[value];
    return Number(value);
  }
  function quantity(segment){
    const source=clean(segment).replace(/^(?:remaining|the|some|additional|extra)\s+/i,"");
    const eggPart=source.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|[½⅓⅔¼¾⅛⅜⅝⅞])\s*eggs?\s+(yolks?|whites?)$/i);
    if(eggPart)return {text:"egg "+eggPart[2].replace(/s$/i,""),used:numericAmount(eggPart[1]),unit:"pcs"};
    const countable=source.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:(ripe|large|small|medium)\s+)?(eggs?|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pods?)$/i);
    if(countable){
      const plural=countable[3].toLowerCase(),singular={eggs:"egg",bananas:"banana",apples:"apple",oranges:"orange",lemons:"lemon",limes:"lime",cloves:"clove",slices:"slice",sheets:"sheet",leaves:"leaf",sprigs:"sprig",sticks:"stick",pods:"pod"};
      return {text:[countable[2],singular[plural]||plural].filter(Boolean).join(" "),used:numericAmount(countable[1]),unit:"pcs"};
    }
    const leading=source.match(new RegExp("^(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\\s*("+units+")\\s+(.+)$","i"));
    if(leading)return {text:clean(leading[3]),used:numericAmount(leading[1]),unit:unitMap[leading[2].toLowerCase()]||leading[2].toLowerCase()};
    const m=source.match(amountTail);
    if(!m)return {text:source,used:"",unit:""};
    const n=numericAmount(m[2]),u=m[3].toLowerCase();
    return {text:clean(m[1]),used:Number.isFinite(n)&&n>0?n:"",unit:unitMap[u]||u};
  }
  function connectors(text){
    const found=[];let depth=0;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if("([{".includes(c)){depth++;continue;}
      if(")]}".includes(c)){depth=Math.max(0,depth-1);continue;}
      if(depth)continue;
      let value="",width=0;
      if(c==="+"||c==="&"){value=c;width=1;}
      else if(c===","&&i>0&&i+1<text.length&&!/\d/.test(text[i-1])&&!/\d/.test(text[i+1])&&/[A-Za-z\u0E00-\u0E7F]/u.test(text.slice(i+1).trim()[0]||"")){value=",";width=1;}
      else if(text.slice(i,i+4).toLowerCase()==="with"&&(i===0||!/[A-Za-z0-9]/.test(text[i-1]))&&(i+4===text.length||!/[A-Za-z0-9]/.test(text[i+4]))){value="with";width=4;}
      else if(text.slice(i,i+3).toLowerCase()==="and"&&(i===0||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(text[i-1]))&&(i+3===text.length||!/[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/u.test(text[i+3]))){value="and";width=3;}
      else if(text.slice(i,i+3)==="กับ"){value="กับ";width=3;}
      else if(text.slice(i,i+3)==="และ"){value="และ";width=3;}
      else if(text.slice(i,i+2).toLowerCase()==="or"&&(i===0||!/[A-Za-z0-9]/.test(text[i-1]))&&(i+2===text.length||!/[A-Za-z0-9]/.test(text[i+2]))){value="or";width=2;}
      else if(text.slice(i,i+4)==="หรือ"){value="หรือ";width=4;}
      if(width){found.push({index:i,width,value});i+=width-1;}
    }
    return found;
  }
  const split=(text,joins)=>{const parts=[];let start=0;joins.forEach(j=>{parts.push(clean(text.slice(start,j.index)));start=j.index+j.width;});parts.push(clean(text.slice(start)));return parts;};
  function methodBody(line){
    let value=clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"");
    value=value.replace(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,"");
    value=value.replace(/^(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,"");
    const verb=value.match(actionPrefix);if(verb)value=clean(value.slice(verb[0].length));
    return value;
  }
  function isActionLine(line){
    const value=clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
      .replace(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,"");
    return actionPrefix.test(value)||/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]/i.test(clean(line));
  }
  function methodEvidence(line){
    return norm(clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
      .replace(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,""));
  }
  function libraryTerms(){
    const out=[],add=(term,canonical,lib)=>{const key=norm(term);if(key&&key.length>=2)out.push({key,canonical,lib});};
    const library=typeof db!=="undefined"&&db&&Array.isArray(db.ingredients)?db.ingredients:[];
    library.filter(x=>!x.hidden).forEach(lib=>{
      const canonical=clean(lib.nameEn||lib.name||lib.nameTh);
      [lib.name,lib.nameTh,lib.nameEn].concat(Array.isArray(lib.aliases)?lib.aliases:[]).filter(Boolean).forEach(term=>add(term,canonical,lib));
    });
    if(typeof REBEL_INGREDIENT_DICTIONARY!=="undefined"&&Array.isArray(REBEL_INGREDIENT_DICTIONARY)){
      REBEL_INGREDIENT_DICTIONARY.forEach(entry=>(entry.terms||[]).forEach(term=>add(term,clean(entry.name),null)));
    }
    const unique=new Map();out.sort((a,b)=>b.key.length-a.key.length).forEach(item=>{const id=item.key+"|"+norm(item.canonical);if(!unique.has(id))unique.set(id,item);});
    return Array.from(unique.values()).sort((a,b)=>b.key.length-a.key.length);
  }
  function findTerm(segment,terms){
    const value=quantity(segment).text.replace(/^(?:of|the|a|an)\s+/i,"");
    const key=norm(value);if(!key)return null;
    const exact=terms.filter(t=>t.key===key);
    if(exact.length){const groups=new Map();exact.forEach(t=>groups.set(norm(t.canonical),t));return groups.size===1?Array.from(groups.values())[0]:null;}
    const matches=terms.filter(t=>{
      const at=key.indexOf(t.key);if(at<0)return false;
      const before=key.slice(0,at),after=key.slice(at+t.key.length);
      return (!before||/[\s,/-]$/.test(before))&&(!after||/^[\s,/-]/.test(after));
    });
    if(!matches.length)return null;
    const longest=matches[0].key.length,best=matches.filter(t=>t.key.length===longest),groups=new Map();
    best.forEach(t=>groups.set(norm(t.canonical),t));return groups.size===1?Array.from(groups.values())[0]:null;
  }
  const genericFamilies={
    sugar:["sugar","น้ำตาล"],butter:["butter","เนย"],milk:["milk","นม"],
    flour:["flour","แป้ง"],salt:["salt","เกลือ"],cream:["cream","ครีม"],
    chocolate:["chocolate","ช็อกโกแลต"],egg:["egg","ไข่"],honey:["honey","น้ำผึ้ง"],
    caramel:["caramel","คาราเมล"],water:["water","น้ำ","น้ำเปล่า","น้ำอุ่น","น้ำร้อน"],oil:["oil","น้ำมัน"],
    vanilla:["vanilla","วานิลลา"],cocoa:["cocoa","โกโก้"],coffee:["coffee","กาแฟ","ผงกาแฟ","กาแฟผง","coffee powder","instant coffee powder"]
  };
  function genericFamily(source){
    let key=norm(quantity(source).text);
    key=key.replace(/^(?:remaining|the|some|additional|extra|warm|cold|hot|melted|softened)\s+/i,"");
    key=key.replace(/^\d+(?:[.,]\d+)?\s*(?:g|grams?|kg|ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|tsp|teaspoons?|tbsp|tablespoons?|cups?)\s+/i,"");
    key=key.replace(/^(?:remaining|the|some|additional|extra)\s+/i,"");
    for(const [family,words] of Object.entries(genericFamilies)){
      for(const word of words){
        if(key===word)return family;
        if(key.startsWith(word+" ")){
          const rest=key.slice(word.length).trim();
          if(/^(?:together(?: in (?:a|the) [a-z]+)?|in (?:a|the) [a-z]+|gradually|slowly|well|to taste|at room temperature|melted|softened|ให้ละลาย|จนละลาย|ให้เข้ากัน|จนเข้ากัน)$/i.test(rest))return family;
        }
      }
    }
    return "";
  }
  function hasFamilyName(name,family){
    const key=norm(name);
    return (genericFamilies[family]||[]).some(word=>{
      if(/[\u0E00-\u0E7F]/.test(word))return word==="น้ำ"?key===word:key.includes(word);
      return new RegExp("(^|\\s)"+word+"(\\s|$)","i").test(key);
    });
  }
  function isAlreadyRepresented(part,canonical,existingNames,existingItems){
    if(existingNames.has(norm(canonical)))return true;
    const family=genericFamily(part);
    return !!family&&existingItems.some(item=>hasFamilyName(item.name,family));
  }
  function activeGroup(lines,index,components){
    let current="";
    for(let i=0;i<=index;i++){
      const raw=clean(lines[i]);
      let m=raw.match(/^\[LAYER\s*\d+\s*:\s*(.+?)\]$/i);
      if(m){current=clean(m[1]);continue;}
      const heading=raw.replace(/^#{1,6}\s*/,"").replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"").replace(/[:：]\s*$/,"").trim();
      m=heading.match(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*(.+)$/i);
      if(m){current=clean(m[1]);continue;}
      const candidate=(components||[]).find(component=>norm(component.title)===norm(heading));
      if(candidate)current=clean(candidate.title);
      if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(raw))current="Decoration & Assembly";
    }
    const exact=(components||[]).find(component=>norm(component.title)===norm(current));
    return exact?exact.title:current;
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const prepRecords=[];
    const preparation=/^(?:(?:and|&|,|\s)+)?(?:peeled|mashed|beaten|softened|melted|chopped|diced|sifted|grated|crushed|minced|drained|rinsed|toasted|roasted)(?:\s+(?:(?:and|&|,|then)\s+)?(?:peeled|mashed|beaten|softened|melted|chopped|diced|sifted|grated|crushed|minced|drained|rinsed|toasted|roasted))*$/i;
    const parseInput=original.replace(/\r/g,"").split("\n").map(line=>{
      const originalLine=line.trim();
      const bullet=(line.match(/^\s*(?:[-*•]\s*)+/)||[""])[0];
      let body=line.slice(bullet.length).trim();
      body=body.replace(/^[\"'“”‘’]+\s*/,"").replace(/\s*[\"'“”‘’]+$/,"").trim();
      if(/^(?:peeled|mashed|beaten|softened|melted|chopped|diced|sifted|grated|crushed|minced|drained|rinsed|toasted|roasted)$/i.test(body))return "";
      const pinch=body.match(/^(?:a\s+)?(pinch|dash)\s+of\s+(.+?)(?:\s*\(([^)]*)\))?$/i);
      if(pinch){
        const ingredient=clean(pinch[2]).replace(/[.,;:]+$/,"");
        const rewritten=bullet+"1 g "+ingredient;
        prepRecords.push({original:originalLine,cleaned:rewritten.trim(),name:ingredient,quantityNote:clean(pinch[1])+" of (approximate quantity)"+(pinch[3]?" · "+clean(pinch[3]):""),pinch:true});
        return rewritten;
      }
      const comma=body.lastIndexOf(",");
      if(comma>=0){
        const note=body.slice(comma+1).trim();
        if(preparation.test(note)){
          body=body.slice(0,comma).trim();
          const ingredientName=body.replace(/^\d+(?:[.,]\d+)?\s*(?:g|grams?|kg|ml|l|tsp|tbsp|cups?)?\s*/i,"");
          prepRecords.push({original:originalLine,cleaned:(bullet+body).trim(),name:ingredientName,preparationNote:note.replace(/^(?:and|&)\s*/i,"")});
        }
      }
      const normalized=(bullet+body).trim();
      if(normalized!==originalLine&&!prepRecords.some(record=>record.original===originalLine)){
        prepRecords.push({original:originalLine,cleaned:normalized,name:body});
      }
      return normalized;
    }).join("\n");
    const result=previous(parseInput)||{};
    if(!Array.isArray(result.ingredients))result.ingredients=[];
    if(!Array.isArray(result.components))result.components=[];
    const lines=parseInput.split("\n"),terms=libraryTerms();
    prepRecords.forEach(record=>{
      const item=result.ingredients.find(candidate=>{
        const source=clean(candidate.sourceOriginalText||candidate.sourceText||candidate.sourceGroupText);
        return source===record.cleaned||norm(candidate.name)===norm(record.name)||norm(candidate.name).includes(norm(record.name));
      });
      if(!item)return;
      item.sourceText=record.original;item.sourceOriginalText=record.original;item.sourceGroupText=record.original;
      if(record.preparationNote)item.preparationNote=[item.preparationNote,record.preparationNote].filter(Boolean).join("; ");
      if(record.quantityNote){item.used="";item.usageUnit="";item.quantityNote=record.quantityNote;}
      if(record.pinch)item.originalName=record.name;
    });
    if(!terms.length){result.rawSource=original;return result;}
    const methodKeys=new Set(String(result.instructions||"").split(/\r?\n/).map(methodEvidence).filter(Boolean));
    lines.forEach((line,index)=>{
      if(!isActionLine(line)||!methodKeys.has(methodEvidence(line)))return;
      const body=methodBody(line),joins=connectors(body);
      if(!joins.length)return;
      const parts=split(body,joins);if(parts.length<2||parts.some(p=>!p))return;
      const parsed=parts.map(p=>({part:p,qty:quantity(p),term:findTerm(p,terms)}));
      if(parsed.some(p=>!p.term))return;
      const isAlternative=joins.some(j=>j.value==="or"||j.value==="หรือ");
      if(isAlternative&&!joins.every(j=>j.value==="or"||j.value==="หรือ"||j.value===","))return;
      const source=clean(line),group=activeGroup(lines,index,result.components);
      const existing=result.ingredients.filter(item=>clean(item.sourceOriginalText||item.sourceText||item.sourceGroupText)===source);
      const existingInGroup=result.ingredients.filter(item=>!group||!clean(item.groupName)||norm(item.groupName)===norm(group));
      const alreadyNames=new Set([...existing,...existingInGroup].map(item=>norm(item.name)));
      const makeItem=(p,idx)=>{
        const item={name:p.term.canonical,originalName:p.part,used:p.qty.used,usageUnit:p.qty.unit,groupName:group,
          quantityNote:"",preparationNote:"",sourceText:source,sourceOriginalText:source,sourceGroupText:source,
          sourceConnectorBefore:idx?joins[idx-1].value:"",reviewRequired:true,alternatives:[],choiceType:""};
        if(!item.used&&idx===parts.length-1){
          const tail=quantity(body),hasTotalCue=/(?:รวม|ทั้งหมด|total|combined|in total)\s*$/i.test(body);
          if(tail.used&&!hasTotalCue){item.used=tail.used;item.usageUnit=tail.unit;item.quantityNote="ปริมาณอยู่ท้ายชื่อวัตถุดิบรายการนี้ โปรดตรวจสอบก่อนคำนวณต้นทุน";}
        }
        return item;
      };
      if(isAlternative){
        const first=makeItem(parsed[0],0);
        first.choiceType="one-of";first.alternatives=parsed.map(p=>p.term.canonical);
        first.alternativeDetails=parsed.map(p=>({name:p.term.canonical,source:p.part,preparationNote:"",ingredientId:p.term.lib?String(p.term.lib.id):""}));
        first.used="";first.usageUnit="";first.quantityNote="ต้นฉบับระบุเป็นตัวเลือก ใช้เพียงหนึ่งรายการ";
        if(!alreadyNames.has(norm(first.name)))result.ingredients.push(first);
        return;
      }
      parsed.forEach((p,i)=>{
        const item=makeItem(p,i);if(isAlreadyRepresented(p.part,item.name,alreadyNames,existingInGroup))return;
        if(!item.used&&!item.usageUnit)item.quantityNote="ไม่ระบุปริมาณแยกในข้อความต้นฉบับ";
        result.ingredients.push(item);alreadyNames.add(norm(item.name));
        if(group){
          let component=result.components.find(c=>norm(c.title)===norm(group));
          if(!component){component={title:group,ingredients:[],instructions:[]};result.components.push(component);}
          if(!Array.isArray(component.ingredients))component.ingredients=[];
          component.ingredients.push(item);
        }
      });
    });
    result.rawSource=original;return result;
  };
})();