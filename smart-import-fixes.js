/* REBEL BAKER 10.4.84 · preserve Layer sections in Recipe and add safe Library search */
(function(){
  "use strict";
  const clean=value=>String(value==null?"":value).trim();
  const norm=value=>clean(value).normalize("NFKC").toLocaleLowerCase().replace(/[.,()[\]{}]/g," ").replace(/\s+/g," ").trim();
  const escValue=value=>String(value==null?"":value);
  const ingredientNames=item=>[item&&item.name,item&&item.nameTh,item&&item.nameEn]
    .concat(item&&Array.isArray(item.aliases)?item.aliases:[])
    .map(norm).filter(Boolean);

  /* Restore source Layer headings and their methods as first-class Recipe groups. */
  const previousParser=window.parseSmartRecipeContent;
  if(typeof previousParser==="function"){
    window.parseSmartRecipeContent=function(raw){
      const original=String(raw||"");
      const result=previousParser(original)||{};
      const lines=original.replace(/\r/g,"").split("\n");
      const lineGroups=[];
      const sections=[];
      let active="";
      let inAssembly=false;
      function ensure(title){
        let section=sections.find(item=>item.title===title);
        if(!section){section={title,methods:[],ingredients:[]};sections.push(section);}
        return section;
      }
      lines.forEach((line,index)=>{
        const value=line.trim();
        const layer=value.match(/^\[LAYER\s*(\d+)\s*:\s*(.+?)\]$/i);
        if(layer){
          active=layer[2].trim();
          inAssembly=false;
          ensure(active);
          return;
        }
        if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(value)){
          active="Decoration & Assembly";
          inAssembly=true;
          ensure(active);
          return;
        }
        const method=value.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
        if(method&&active){
          ensure(active).methods.push(method[1].trim());
          return;
        }
        if(inAssembly&&/^[-*•]\s*/.test(value)){
          ensure(active).methods.push(value.replace(/^[-*•]\s*/,""));
        }
      });
      const existing=Array.isArray(result.components)?result.components:[];
      sections.forEach(section=>{
        const existingSection=existing.find(item=>norm(item.title)===norm(section.title));
        if(!existingSection){
          // Preserve component identity without replacing the base parser's
          // complete, source-ordered Method instructions.
          existing.push({title:section.title,ingredients:[],instructions:[]});
        }
      });
      result.components=existing;
      result.rawSource=original;
      return result;
    };
  }

})();


/* REBEL BAKER 10.4.86 · lossless method recovery.
   Only remove an ingredient row when its complete original source line is a method line.
   Never match a short ingredient name against a longer method sentence. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=value=>String(value||"").trim();
  const normalize=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/^#{1,6}\s*/,"").replace(/^\s*\d+[.)]\s*/,"")
    .replace(/^[-*•]+\s*/,"").replace(/[：:]+$/,"").replace(/[.!?]+$/,"")
    .replace(/\s+/g," ").trim();
  const methodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|preparations?|procedure|procedures?|assembly(?: and finishing)?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
  const ingredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
  const stopHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา|references?|sources?)$/i;
  const componentHeading=/^(?:\[LAYER\s*\d+\s*:\s*.+\]|layer\s*\d+\s*[:：.-]\s*.+|component\s*\d*\s*[:：.-]\s*.+|part\s*\d*\s*[:：.-]\s*.+|day\s*\d+\s*[:：.-]?\s*.+|\[DECORATION\s*&\s*ASSEMBLY\])$/i;
  const verb=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|warm|boil|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|bring to a boil|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|caramelize|caramelise|fill|insert|finish|serve|พัก|เตรียม|วอร์ม|อุ่น|ชง|ตี|ผสม|ร่อน|คน|เท|ใส่|นำไป|นำเข้า|นำออก|แช่เย็น|แช่แข็ง|อบ|นึ่ง|ต้ม|เคี่ยว|กรอง|ปาด|เกลี่ย|หยอด|บีบ|ตัด|แบ่ง|ขึ้นรูป|คลึง|พับ|หมัก|ทาหน้า|โรย|ประกอบ|ตกแต่ง|ละลาย|ยกลง|นำส่วนผสม|ผสมให้|ตีจน|คนจน|อบจน|นำพิมพ์|นำเค้ก|แช่ไว้)\b/i;
  const looksLikeMeasuredIngredient=/^(?:cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|glaze\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|(?:add|mix|melt|cream|beat|whisk|fold|pour|place|prepare|heat|bake|cook|stir|sift|blend|ตี|ผสม|ใส่|เท|ร่อน)\s+(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ|ฟอง|pcs?)\b)/i;
  // Thai text has no ASCII word boundaries, so Thai method verbs need their
  // own anchored detector instead of being placed inside the English \\b regex.
  const thaiMethodVerb=/^(?:ตี|ผสม|ใส่|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|ชง|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|พักให้|ตีจน|ผสมจน|คนจน|นวดจน|อบจน|แช่จน)/i;  // Catch continuation/result sentences that do not begin with an imperative verb.
  const englishMethodCue=/^(?:(?:once|when|while|until|after|before|as soon as)\b|(?:continue|repeat|allow|leave|let|keep|ensure|make sure|meanwhile|at this point|next|then|finally|gently|carefully|gradually)\b|the (?:mixture|dough|batter|custard|caramel|ganache|cream|meringue|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|until|then|before|after|is|are|has|have|will|can|must|be|becomes|reaches|looks|turns)\b)/i;
  const thaiMethodCue=/^(?:จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ให้(?:นำ|พัก|ตั้ง|คน|ตี|เท|ใส่|ผสม|ร่อน|อบ|แช่|แบ่ง|ตัก|หยอด|บีบ|โรย)|ส่วนผสม(?:จะ|ต้อง|ควร)|แป้ง(?:จะ|ต้อง|ควร)|เนื้อ(?:จะ|ต้อง|ควร))/i;
  const durationMethodLine=/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน)/i;
  const isMethodLine=line=>{
    const stripped=clean(line).replace(/^(?:\s*(?:[-*•]+|\d+[.)])\s*)+/,"");
    if(/^(?:cream|glaze)$/i.test(stripped))return false;
    return (verb.test(stripped)||thaiMethodVerb.test(stripped)||englishMethodCue.test(stripped)||thaiMethodCue.test(stripped)||durationMethodLine.test(stripped))
      && !looksLikeMeasuredIngredient.test(stripped);
  };
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const result=previous(original)||{};
    const lines=original.replace(/\r/g,"").split("\n");
    const methods=[];
    const methodKeys=new Set();
    const methodBlocks=[];
    const knownTitles=(Array.isArray(result.components)?result.components:[])
      .map(component=>clean(component&&component.title)).filter(Boolean);
    let mode="ingredients";
    let activeSection="";
    let currentBlock=null;
    const durationAction=/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน)/i;
    const add=(line)=>{
      const value=clean(line);
      if(!value)return;
      methods.push(value);
      methodKeys.add(normalize(value));
      const title=activeSection||"Method";
      if(!currentBlock||currentBlock.title!==title){
        currentBlock={title,lines:[]};
        methodBlocks.push(currentBlock);
      }
      currentBlock.lines.push(value);
    };
    for(const rawLine of lines){
      const line=clean(rawLine);
      if(!line)continue;
      const stripped=line.replace(/^#{1,6}\s*/,"").replace(/^\s*\d+[.)]\s*/,"").replace(/^[-*•]+\s*/,"").trim();
      const label=stripped.replace(/[:：]\s*$/,"").trim();
      const layer=stripped.match(/^\[LAYER\s*\d+\s*:\s*(.+?)\]$/i);
      if(layer){
        activeSection=layer[1].trim();
        mode="ingredients";
        currentBlock=null;
        continue;
      }
      if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(stripped)){
        activeSection="Decoration & Assembly";
        mode="instructions";
        currentBlock=null;
        continue;
      }
      const inline=stripped.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
      if(inline){
        mode="instructions";
        add(inline[1]);
        continue;
      }
      if(componentHeading.test(stripped)){
        const explicit=stripped.match(/^(?:layer|component|part|day)\s*\d*\s*[:：.-]\s*(.+)$/i);
        activeSection=explicit?explicit[1].trim():stripped.replace(/^\[|\]$/g,"").trim();
        mode=/decoration|assembly/i.test(activeSection)?"instructions":"ingredients";
        currentBlock=null;
        continue;
      }
      const knownTitle=knownTitles.find(title=>normalize(title)===normalize(label));
      // Action-first Thai method lines can be misread by the base parser as
      // component titles. Method classification must win for those lines.
      if(knownTitle&&!isMethodLine(stripped)&&!/(?:^|\s)(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝])\s*(?:g|kg|ml|l|tsp|tbsp|cup|cups|oz|lb|lbs|grams?|milliliters?|millilitres?|liters?|litres?|กรัม|กิโลกรัม|มล\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ)\b/i.test(stripped)){
        activeSection=knownTitle;
        mode=/decoration|assembly/i.test(knownTitle)?"instructions":"ingredients";
        currentBlock=null;
        continue;
      }
      if(methodHeading.test(label)){
        mode="instructions";
        currentBlock=null;
        continue;
      }
      if(ingredientHeading.test(label)){
        mode="ingredients";
        currentBlock=null;
        continue;
      }
      if(stopHeading.test(label)){
        mode="notes";
        currentBlock=null;
        continue;
      }
      if(mode==="notes")continue;
      if(mode==="instructions"){
        add(line);
        continue;
      }
      if(isMethodLine(stripped)||durationAction.test(stripped)){
        add(line);
        mode="instructions";
      }
    }
    if(methods.length){
      const isMethodIngredient=item=>{
        const name=normalize(item&&item.name);
        const sourceOriginal=clean(item&&item.sourceOriginalText);
        const sourceText=clean(item&&item.sourceText);
        const sourceGroup=clean(item&&item.sourceGroupText);
        const groupName=clean(item&&item.groupName);
        const used=item&&item.used;
        if(/^decoration$/i.test(groupName))return false;
        const directSourceLines=[sourceOriginal,sourceText].filter(Boolean);
        const amount=used!==""&&used!=null&&Number.isFinite(Number(used));
        const unit=clean(item&&item.usageUnit||item&&item.unit).toLowerCase();
        const timeUnit=/^(?:s|sec|secs|second|seconds|min|mins|minute|minutes|m|h|hr|hrs|hour|hours|d|day|days|วินาที|นาที|น\.?|ชั่วโมง|ชม\.?|วัน)$/i.test(unit);
        const stripSource=line=>clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"");
        const measuredNoun=/^cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|^glaze\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b/i;
        const actionPrefix=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve)\b/i;
        const thaiActionPrefix=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|ชง|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด)/;
        const sourceStartsAction=directSourceLines.some(line=>{
          const source=stripSource(line);
          return (actionPrefix.test(source)||thaiActionPrefix.test(source))&&!measuredNoun.test(source);
        });
        const timedSource=directSourceLines.some(line=>/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด|rest|chill|refrigerat|freeze|proof|ferment).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน|hours?|hrs?|minutes?|mins?|days?)/i.test(line));
        // Preserve measured ingredients before broad verb matching, except a genuine timed action.
        if(amount&&!timeUnit&&!sourceStartsAction)return false;
        if(amount&&timeUnit&&!timedSource)return false;
        if([sourceOriginal,sourceText,sourceGroup].some(line=>
          /^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]/i.test(line)))return true;
        if(/^cream(?:\s+cheese)?$/.test(name))return false;
        if(directSourceLines.some(isMethodLine))return true;
        if(sourceGroup&&isMethodLine(sourceGroup)&&methodKeys.has(normalize(sourceGroup)))return true;
        if(isMethodLine(name))return true;
        return !name||methodHeading.test(name)||methodKeys.has(name);
      };
      result.ingredients=(Array.isArray(result.ingredients)?result.ingredients:[]).filter(item=>!isMethodIngredient(item));
      // Keep component ingredient lists consistent with the top-level ingredient review.
      if(Array.isArray(result.components)){
        result.components.forEach(component=>{
          if(Array.isArray(component.ingredients))component.ingredients=component.ingredients.filter(item=>!isMethodIngredient(item));
        });
      }
      const sourceInstructions=methodBlocks.map(block=>{
        const heading=block.title&&block.title!=="Method"?block.title+"\n":"";
        return heading+block.lines.join("\n");
      }).join("\n");
      const represented=new Set(methodBlocks.flatMap(block=>
        [normalize(block.title),...block.lines.map(normalize)]
      ).filter(Boolean));
      const existingExtras=String(result.instructions||"").split(/\r?\n/)
        .map(clean).filter(line=>{
          const key=normalize(line);
          return key&&!represented.has(key)&&!/^method$/i.test(key);
        });
      result.instructions=[sourceInstructions,...existingExtras].filter(Boolean).join("\n\n");
    }
    result.rawSource=original;
    return result;
  };
})();


/* REBEL BAKER 10.4.87 · keep resolved ingredients quiet and isolate method source lines.
   This final guard runs after the layered parser and the review renderer are registered. */
(function(){
  "use strict";
  const render=window.renderSmartImportReview;
  if(typeof render==="function"){
    window.renderSmartImportReview=function(){
      render.apply(this,arguments);
      const list=document.getElementById("smartImportReviewList");
      if(!list||typeof pendingSmartIngredients==="undefined")return;
      [...list.querySelectorAll(".smart-review-item")].forEach((node,index)=>{
        const item=pendingSmartIngredients[index];
        if(item&&item.matchId)node.querySelector(".rb-smart-library-search")?.remove();
      });
    };
  }
})();


/* REBEL BAKER 10.5.2 · repair escaped regexes in Thai action/duration recovery. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=value=>String(value==null?"":value).trim();
  const normalize=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
    .replace(/[：:]+$/,"").replace(/[.!?]+$/,"").replace(/\s+/g," ").trim();
  const thaiAction=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|ชง|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|พักให้|ตีจน|ผสมจน|คนจน|นวดจน|อบจน|แช่จน)/;
  const durationAction=/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน)/;
  const englishAction=/^(?:preheat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|press|drain|rinse|cover|wrap|reduce|fill|insert|finish|serve)\b/i;
  const thaiContinuation=/^(?:จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ให้(?:นำ|พัก|ตั้ง|คน|ตี|เท|ใส่|ผสม|ร่อน|อบ|แช่|แบ่ง|ตัก|หยอด|บีบ|โรย))/;
  const englishContinuation=/^(?:once|when|while|until|after|before|continue|repeat|allow|leave|let|keep|ensure|meanwhile|next|then|finally)\b/i;
  const isMethod=line=>{
    const value=clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"");
    if(!value)return false;
    return thaiAction.test(value)||durationAction.test(value)||englishAction.test(value)
      ||thaiContinuation.test(value)||englishContinuation.test(value);
  };
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const result=previous(original)||{};
    const methods=[];
    const keys=new Set();
    original.replace(/\r/g,"").split("\n").forEach(line=>{
      if(!isMethod(line))return;
      const value=clean(line);
      const key=normalize(value);
      if(key&&!keys.has(key)){keys.add(key);methods.push(value);}
    });
    if(!methods.length)return result;
    const isMethodIngredient=item=>{
      // Decoration rows are intentionally retained even when their source is action-like.
      if(/^decoration$/i.test(clean(item&&item.groupName)))return false;
      const sources=[item&&item.sourceOriginalText,item&&item.sourceText,item&&item.sourceGroupText].filter(Boolean);
      const directSources=[item&&item.sourceOriginalText,item&&item.sourceText].filter(Boolean);
      const amount=item&&item.used!==""&&item.used!=null&&Number.isFinite(Number(item.used));
      const unit=clean(item&&item.usageUnit||item&&item.unit).toLowerCase();
      const timeUnit=/^(?:s|sec|secs|second|seconds|min|mins|minute|minutes|m|h|hr|hrs|hour|hours|d|day|days|วินาที|นาที|น\.?|ชั่วโมง|ชม\.?|วัน)$/i.test(unit);
      const measuredNoun=directSources.some(source=>/^(?:cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?|glaze)\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b/i.test(clean(source)));
      const actionPrefix=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve)\b/i;
      const thaiActionPrefix=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|ชง|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด)/;
      const sourceStartsAction=directSources.some(source=>{
        const text=clean(source);
        return (actionPrefix.test(text)||thaiActionPrefix.test(text))&&!/^(?:cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?|glaze)\s+\d/i.test(text);
      });
      const timedSource=directSources.some(source=>/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด|rest|chill|refrigerat|freeze|proof|ferment).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน|hours?|hrs?|minutes?|mins?|days?)/i.test(source));
      if(amount&&!timeUnit&&!sourceStartsAction)return false;
      if(amount&&timeUnit&&!timedSource)return false;
      if(measuredNoun||directSources.some(source=>/^(?:cream(?:\s+cheese)?|glaze)$/i.test(clean(source))))return false;
      return sources.some(source=>isMethod(source));
    };
    result.ingredients=(Array.isArray(result.ingredients)?result.ingredients:[]).filter(item=>!isMethodIngredient(item));
    if(Array.isArray(result.components)){
      result.components.forEach(component=>{
        if(Array.isArray(component.ingredients))component.ingredients=component.ingredients.filter(item=>!isMethodIngredient(item));
      });
    }
    // Method order is reconstructed from source by the previous parser pass.
    // Do not append a second unordered pass of action-like lines at the end.
    result.rawSource=original;
    return result;
  };
})();


/* REBEL BAKER 10.5.11 · restore inline Library search and source-ordered execution timeline. */
(function(){
  "use strict";
  const clean=value=>String(value==null?"":value).trim();
  const normLine=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/^#{1,6}\s*/,"")
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
    .replace(/[：:]+\s*$/,"")
    .replace(/\s+/g," ").trim();
  const timelineHeading=/^(?:master\s+execution\s+timeline|execution\s+timeline|production\s+timeline|master\s+timeline|ลำดับเวลาการทำงาน|ไทม์ไลน์การทำงาน)$/i;
  const methodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|assembly(?:\s+and\s+finishing)?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
  const ingredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
  const stopHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา|references?|sources?)$/i;
  const componentHeading=/^(?:\[LAYER\s*\d+\s*:\s*.+\]|layer\s*\d+\s*[:：.-]\s*.+|component\s*\d*\s*[:：.-]\s*.+|part\s*\d*\s*[:：.-]\s*.+|\[DECORATION\s*&\s*ASSEMBLY\])$/i;
  const actionStart=/^(?:preheat|pre-heat|prepare|mix|combine|cream|whisk|melt|whip|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve|พัก|เตรียม|วอร์ม|อุ่น|ชง|ตี|ผสม|นวด|ตะล่อม|ร่อน|คน|เท|ใส่|นำไป|นำเข้า|นำออก|แช่เย็น|แช่แข็ง|อบ|นึ่ง|ต้ม|เคี่ยว|กรอง|ปาด|เกลี่ย|หยอด|บีบ|ตัด|แบ่ง|ขึ้นรูป|คลึง|พับ|หมัก|ทาหน้า|โรย|ประกอบ|ตกแต่ง|ละลาย|ยกลง|ปั่น|ตั้งไฟ|เคาะ|ทิ้งไว้|คลุม|ห่อ)(?:\b|\s|$)/i;
  const thaiActionStart=/^(?:ตี|ผสม|นวด|ตะล่อม|ร่อน|คน|เท|ใส่|เตรียม|พัก|อุ่น|วอร์ม|อบ|นึ่ง|ต้ม|เคี่ยว|แช่|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัก|เติม|ขึ้นรูป|ล้าง|ปอก|หั่น|ซอย|บด|คั่ว|ทอด|ย่าง|ลวก)/;
  const continuation=/^(?:(?:once|when|while|until|after|before|continue|repeat|allow|leave|let|keep|ensure|meanwhile|next|then|finally|at this point)\b|the\s+(?:mixture|dough|batter|custard|caramel|ganache|cream|meringue|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|until|then|before|after|is|are|has|have|will|can|must|be|becomes|reaches|looks|turns)\b|จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ให้(?:นำ|พัก|ตั้ง|คน|ตี|เท|ใส่|ผสม|ร่อน|อบ|แช่|แบ่ง|ตัก|หยอด|บีบ|โรย))/i;
  const duration=/^(?=.*(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด))(?=.*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน))/i;
  const measuredIngredientStart=/^cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|^glaze\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b/i;

  const previousParser=window.parseSmartRecipeContent;
  if(typeof previousParser==="function"){
    window.parseSmartRecipeContent=function(raw){
      const original=String(raw||"");
      const result=previousParser(original)||{};
      const lines=original.replace(/\r/g,"").split("\n");
      const knownTitles=(Array.isArray(result.components)?result.components:[])
        .map(item=>clean(item&&item.title)).filter(Boolean);
      const methods=[];
      const timelineSourceIndexes=new Set();
      let mode="ingredients";
      let timelineMode=false;
      let activeComponent="";
      let pendingComponent="";
      let timelineSeen=false;

      const add=value=>{
        const line=clean(value);
        if(!line)return;
        methods.push(line);
      };
      for(let index=0;index<lines.length;index++){
        const rawLine=lines[index],line=clean(rawLine);
        if(!line)continue;
        const stripped=line.replace(/^#{1,6}\s*/,"").trim();
        const label=normLine(stripped);

        if(timelineHeading.test(label)){
          timelineSeen=true;
          timelineMode=true;
          mode="instructions";
          add("Master execution timeline");
          timelineSourceIndexes.add(index);
          continue;
        }
        if(ingredientHeading.test(label)){
          timelineMode=false;
          mode="ingredients";
          continue;
        }
        if(stopHeading.test(label)){
          timelineMode=false;
          mode="notes";
          continue;
        }
        const inlineMethod=stripped.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
        if(inlineMethod){
          mode="instructions";
          if(pendingComponent){add(pendingComponent);pendingComponent="";}
          add(inlineMethod[1]||line);
          continue;
        }
        if(methodHeading.test(label)){
          mode="instructions";
          if(pendingComponent){add(pendingComponent);pendingComponent="";}
          if(/^assembly(?:\s+and\s+finishing)?$/i.test(label))add(stripped);
          continue;
        }

        if(timelineMode){
          add(line);
          timelineSourceIndexes.add(index);
          continue;
        }

        const actionText=stripped.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"").trim();
        const actionLine=!measuredIngredientStart.test(actionText)&&(actionStart.test(actionText)||thaiActionStart.test(actionText)||
          continuation.test(actionText)||duration.test(actionText));
        const known=knownTitles.find(title=>normLine(title)===label)||
          knownTitles.find(title=>normLine(title)===normLine(stripped.replace(/^\[|\]$/g,"")));
        const componentMatch=stripped.match(componentHeading);
        // A verb-first sentence is always Method, even if the base parser guessed
        // that sentence was a component title.
        if((known||componentMatch)&&!actionLine){
          const bracketLayer=stripped.match(/^\[LAYER\s*\d+\s*[:：.-]\s*(.+?)\]$/i);
          const explicitTitle=stripped.match(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*(.+)$/i);
          const title=known||(bracketLayer&&bracketLayer[1])||(explicitTitle&&explicitTitle[1])||
            stripped.replace(/^\[|\]$/g,"");
          activeComponent=clean(title);
          pendingComponent=activeComponent;
          mode="ingredients";
          continue;
        }

        if(mode==="notes")continue;
        if(mode==="instructions"){
          add(line);
          continue;
        }

        if(actionLine){
          mode="instructions";
          if(pendingComponent){add(pendingComponent);pendingComponent="";}
          add(line);
        }
      }

      if(methods.length){
        result.instructions=methods.join("\n");
      }
      if(timelineSeen){
        // Map each parsed ingredient to its actual source-line occurrence. The
        // same measured text may legitimately appear in a timeline and later
        // under Ingredients, so text-only Set membership is unsafe.
        const timelineItems=new Set();
        let sourceCursor=0;
        (Array.isArray(result.ingredients)?result.ingredients:[]).forEach(item=>{
          const sourceCandidates=[item&&item.sourceOriginalText,item&&item.sourceText]
            .map(normLine).filter(Boolean);
          let sourceIndex=-1;
          for(const source of sourceCandidates){
            for(let i=sourceCursor;i<lines.length;i++){
              if(normLine(lines[i])===source){sourceIndex=i;break;}
            }
            if(sourceIndex<0){
              for(let i=0;i<sourceCursor;i++){
                if(normLine(lines[i])===source){sourceIndex=i;break;}
              }
            }
            if(sourceIndex>=0)break;
          }
          if(sourceIndex>=0){
            if(timelineSourceIndexes.has(sourceIndex))timelineItems.add(item);
            sourceCursor=sourceIndex+1;
          }
        });
        const timelineIndexesByText=new Map();
        timelineSourceIndexes.forEach(index=>{
          const value=normLine(lines[index]);
          if(!value)return;
          const indexes=timelineIndexesByText.get(value)||[];
          indexes.push(index);
          timelineIndexesByText.set(value,indexes);
        });
        const isTimelineItem=(item,usedIndexes)=>{
          if(timelineItems.has(item))return true;
          const labels=[item&&item.name,item&&item.groupName,item&&item.subRecipeName,
            item&&item.sourceGroupText].map(normLine).filter(Boolean);
          // Group/sub-recipe labels are context, never source-line evidence.
          if(labels.some(value=>timelineHeading.test(value)))return true;
          const directSources=[item&&item.sourceOriginalText,item&&item.sourceText]
            .map(normLine).filter(Boolean);
          if(directSources.some(value=>timelineHeading.test(value)))return true;
          // A non-timeline group/sub-recipe is stronger evidence than matching
          // text: the same measured ingredient may occur once in the timeline
          // and again later under a real component.
          const hasRealComponentContext=[item&&item.groupName,item&&item.subRecipeName,item&&item.sourceGroupText]
            .map(normLine).some(value=>value&&!timelineHeading.test(value));
          if(hasRealComponentContext)return false;
          // Component ingredient objects can be clones of top-level rows. Match
          // their source occurrence against timeline indexes, not object identity.
          for(const source of directSources){
            const indexes=timelineIndexesByText.get(source)||[];
            const match=indexes.find(index=>!usedIndexes.has(index));
            if(match!==undefined){usedIndexes.add(match);return true;}
          }
          return false;
        };
        const topLevelTimelineIndexes=new Set();
        result.ingredients=(Array.isArray(result.ingredients)?result.ingredients:[])
          .filter(item=>!isTimelineItem(item,topLevelTimelineIndexes));
        if(Array.isArray(result.components)){
          result.components=result.components
            .filter(item=>!timelineHeading.test(normLine(item&&item.title)))
            .map(component=>{
              if(Array.isArray(component.ingredients)){
                const componentTimelineIndexes=new Set();
                component.ingredients=component.ingredients.filter(item=>!isTimelineItem(item,componentTimelineIndexes));
              }
              return component;
            });
        }
        if(result.productionDetails){
          // Remove only the matching number of timeline occurrences. Repeated
          // text elsewhere in Production Details must remain untouched.
          const timelineOccurrences=new Map();
          timelineSourceIndexes.forEach(index=>{
            const value=normLine(lines[index]);
            if(value)timelineOccurrences.set(value,(timelineOccurrences.get(value)||0)+1);
          });
          result.productionDetails=String(result.productionDetails).split(/\r?\n/)
            .filter(line=>{
              const value=normLine(line);
              if(timelineHeading.test(value))return false;
              const remaining=timelineOccurrences.get(value)||0;
              if(!remaining)return true;
              if(remaining===1)timelineOccurrences.delete(value);
              else timelineOccurrences.set(value,remaining-1);
              return false;
            }).join("\n").trim();
        }
      }
      result.rawSource=original;
      return result;
    };
  }

  function display(lib){
    return typeof displayName==="function"?displayName(lib):String(lib&&lib.name||"");
  }
  function escape(value){
    return typeof esc==="function"?esc(value):String(value==null?"":value)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }
  function getCandidates(item){
    const ids=Array.isArray(item.candidateIds)?item.candidateIds:[];
    const fromIds=ids.map(id=>(db.ingredients||[]).find(lib=>String(lib.id)===String(id)&&!lib.hidden)).filter(Boolean);
    const category=typeof window.rbIngredientClassify==="function"?window.rbIngredientClassify(item.name):"";
    if(category){
      // Keep manual alternatives inside the detected category even when the
      // exact matcher supplied a narrower or brand-specific candidate list.
      return (db.ingredients||[]).filter(lib=>!lib.hidden&&
        String(lib.categoryId||lib.type||"").toLowerCase()===String(category).toLowerCase());
    }
    return fromIds;
  }

  window.rbSmartFilterLibraryOptions=function(input){
    const row=input&&input.closest?input.closest(".smart-review-item"):null;
    const select=row&&row.querySelector('select[data-smart-index]');
    if(!select)return;
    const index=Number(select.dataset.smartIndex);
    const item=Array.isArray(pendingSmartIngredients)?pendingSmartIngredients[index]:null;
    const query=clean(input.value).normalize("NFKC").toLocaleLowerCase();

    // Remove stale dynamic results when the search changes, but keep the
    // currently selected Library item available until the user changes it.
    Array.from(select.querySelectorAll('option[data-search-dynamic="true"]')).forEach(option=>{
      if(option.value!==select.value)option.remove();
    });

    if(query&&item){
      const category=typeof window.rbIngredientClassify==="function"
        ?window.rbIngredientClassify(item.name):"";
      const broadSearch=!category||String(category).toLowerCase()==="others";
      const pool=broadSearch?(db.ingredients||[]).filter(lib=>!lib.hidden):getCandidates(item);
      const existing=new Set(Array.from(select.options).map(option=>option.value));
      pool.forEach(lib=>{
        const names=[lib.name,lib.nameTh,lib.nameEn]
          .concat(Array.isArray(lib.aliases)?lib.aliases:[])
          .filter(Boolean).map(value=>clean(value).normalize("NFKC").toLocaleLowerCase()).join(" ");
        if(!names.includes(query))return;
        const value="lib:"+lib.id;
        if(existing.has(value))return;
        const option=document.createElement("option");
        option.value=value;
        option.textContent=display(lib);
        option.dataset.searchName=names;
        option.dataset.searchDynamic="true";
        select.appendChild(option);
        existing.add(value);
      });
    }

    Array.from(select.options).forEach(option=>{
      if(!option.dataset.searchName)return;
      const matches=option.dataset.searchName.includes(query);
      option.hidden=!!query&&!matches&&option.value!==select.value;
    });
  };

  const oldRender=window.renderSmartImportReview;
  if(typeof oldRender==="function"){
    window.renderSmartImportReview=function(){
      const list=document.getElementById("smartImportReviewList");
      if(!list){oldRender.apply(this,arguments);return;}
      const items=Array.isArray(pendingSmartIngredients)?pendingSmartIngredients:[];
      list.innerHTML=items.map((item,index)=>{
        const candidates=getCandidates(item);
        const matched=item.matchId?(db.ingredients||[]).find(lib=>String(lib.id)===String(item.matchId)&&!lib.hidden):null;
        let options="";
        if(item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length>1){
          options='<option value="recipe" selected>เก็บตัวเลือกทั้งหมดไว้ในสูตร</option>';
          item.alternativeDetails.forEach((detail,optionIndex)=>{
            const lib=detail.ingredientId?(db.ingredients||[]).find(x=>String(x.id)===String(detail.ingredientId)&&!x.hidden):null;
            const label=detail.source||detail.name||("ตัวเลือก "+(optionIndex+1));
            options+='<option value="alternative:'+optionIndex+'">เลือก '+escape(label)+(lib?" → "+escape(display(lib)):" · ใช้เฉพาะสูตรนี้")+'</option>';
            (detail.candidateIds||[]).forEach(id=>{
              const candidate=(db.ingredients||[]).find(x=>String(x.id)===String(id)&&!x.hidden);
              if(candidate)options+='<option value="alternative-lib:'+optionIndex+':'+escape(candidate.id)+'">'+escape(display(candidate))+'</option>';
            });
            if(!lib)options+='<option value="alternative-new:'+optionIndex+'">เพิ่ม '+escape(label)+' เข้า My Ingredients</option>';
          });
        }else{
          if(matched){
            options+='<option value="matched" selected>'+escape(display(matched))+'</option>';
          }else{
            options+='<option value="recipe" selected>ใช้เฉพาะสูตรนี้</option>';
          }
          candidates.forEach(candidate=>{
            if(matched&&String(candidate.id)===String(matched.id))return;
            const searchName=[candidate.name,candidate.nameTh,candidate.nameEn]
              .concat(Array.isArray(candidate.aliases)?candidate.aliases:[])
              .filter(Boolean).map(value=>clean(value).normalize("NFKC").toLocaleLowerCase()).join(" ");
            options+='<option value="lib:'+escape(candidate.id)+'" data-search-name="'+escape(searchName)+'">'+escape(display(candidate))+'</option>';
          });
          if(!matched)options+='<option value="create">เพิ่มเข้า My Ingredients</option>';
          else options+='<option value="recipe">ใช้เฉพาะสูตรนี้</option><option value="create">เพิ่มเข้า My Ingredients</option>';
        }
        options+='<option value="skip">ไม่ใส่รายการนี้</option>';
        const searchNeeded=item.choiceType!=="one-of"&&!matched;
        const search=searchNeeded
          ?'<input class="rb-smart-library-search" type="search" autocomplete="off" placeholder="ค้นหาใน Library หมวดนี้..." oninput="rbSmartFilterLibraryOptions(this)" aria-label="ค้นหาวัตถุดิบในหมวดเดียวกัน">'
          :"";
        const groupLabels=[item.groupName,item.subRecipeName].filter(Boolean)
          .map(value=>'<small class="smart-review-group">'+escape(value)+'</small>').join("");
        const source=item.sourceGroupText||item.sourceOriginalText||item.sourceText||"";
        const sourceHtml=source?'<small class="smart-review-source">ต้นฉบับ: '+escape(source)+'</small>':"";
        const alternatives=item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)
          ?'<small class="smart-review-choice">ตัวเลือกหนึ่งอย่าง: '+item.alternativeDetails.map(x=>escape(x.source||x.name||"")).join(" / ")+'</small>':"";
        const status=matched?"พบชื่อหลักใน Library":(candidates.length?"พบรายการในหมวดเดียวกัน":"ยังไม่พบรายการในหมวดนี้");
        const quantity=Number(item.used)>0?item.used+" "+escape(item.usageUnit):"ยังไม่ระบุปริมาณ";
        return '<div class="smart-review-item" data-smart-review-index="'+index+'">'+groupLabels+'<b>'+escape(item.name)+'</b>'+sourceHtml+alternatives+
          (item.reviewRequired?'<small class="smart-review-choice">กรุณาตรวจสอบชื่อและปริมาณจากต้นฉบับ</small>':"")+
          '<small>'+quantity+' · '+escape(status)+'</small>'+search+
          '<select data-smart-index="'+index+'">'+options+'</select></div>';
      }).join("");
      const preview=document.getElementById("smartImportContentPreview");
      if(preview){
        const content=pendingSmartRecipeContent||{},sections=[];
        if(content.recipeName)sections.push("<b>"+escape(content.recipeName)+"</b>");
        if(content.sourceCredit)sections.push("<div><strong>Original recipe / Credit</strong><p>"+escape(content.sourceCredit)+"</p></div>");
        if(content.composition)sections.push("<div><strong>Composition overview</strong><p>"+escape(content.composition).replace(/\n/g,"<br>")+"</p></div>");
        if(content.instructions)sections.push("<div><strong>วิธีทำที่อ่านได้</strong><p>"+escape(content.instructions).replace(/\n/g,"<br>")+"</p></div>");
        if(content.notes)sections.push("<div><strong>หมายเหตุ</strong><p>"+escape(content.notes).replace(/\n/g,"<br>")+"</p></div>");
        if(content.productionDetails)sections.push("<div><strong>Production Details</strong><p>"+escape(content.productionDetails).replace(/\n/g,"<br>")+"</p></div>");
        preview.innerHTML=sections.join("")||"<small>ไม่มีวิธีทำหรือหมายเหตุในข้อความที่นำเข้า</small>";
        preview.hidden=false;
      }
    };
  }
})();


/* REBEL BAKER 10.5.19 · source-first role recovery.
   Reconcile parser output against original section order. Recover missing rows
   only from Ingredients sections; preserve complete Method source verbatim.
   This layer does not alter Recipe rendering or the Ingredient Library UI. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=value=>String(value==null?"":value).trim();
  const norm=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
    .replace(/[：:]+$/,"").replace(/[.!?]+$/,"").replace(/\s+/g," ").trim();
  const methodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
  const timelineHeading=/^(?:master\s+execution\s+timeline|execution\s+timeline|production\s+timeline|master\s+timeline|ลำดับเวลาการทำงาน|ไทม์ไลน์การทำงาน)$/i;
  const ingredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
  const stopHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา|references?|sources?|yield|equipment|composition|original recipe|สูตรโดย)/i;
  const action=/^(?:preheat|pre-heat|prepare|mix|combine|cream|whisk|melt|whip|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|brew|steep|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve|พัก|เตรียม|วอร์ม|อุ่น|ชง|ตี|ผสม|นวด|ตะล่อม|ร่อน|คน|เท|ใส่|นำไป|นำเข้า|นำออก|แช่เย็น|แช่แข็ง|อบ|นึ่ง|ต้ม|เคี่ยว|กรอง|ปาด|เกลี่ย|หยอด|บีบ|ตัด|แบ่ง|ขึ้นรูป|คลึง|พับ|หมัก|ทาหน้า|โรย|ประกอบ|ตกแต่ง|ละลาย|ยกลง|ปั่น|ตั้งไฟ|เคาะ|ทิ้งไว้|คลุม|ห่อ|ตัก|เติม|ล้าง|ปอก|หั่น|ซอย|บด|คั่ว|ทอด|ย่าง|ลวก)(?:\b|\s|$)/i;
  const continuation=/^(?:(?:once|when|while|until|after|before|continue|repeat|allow|leave|let|keep|ensure|meanwhile|next|then|finally|at this point)\b|the\s+(?:mixture|dough|batter|custard|caramel|ganache|cream|meringue|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|until|then|before|after|is|are|has|have|will|can|must|be|becomes|reaches|looks|turns)\b|จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ให้(?:นำ|พัก|ตั้ง|คน|ตี|เท|ใส่|ผสม|ร่อน|อบ|แช่|แบ่ง|ตัก|หยอด|บีบ|โรย))/i;
  const timed=/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด|rest|chill|refrigerat|freeze|proof|ferment).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน|hours?|hrs?|minutes?|mins?|days?)/i;
  const measured=/^(?:(?:\d+(?:[.,]\d+)?|\d+\/\d+|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|millilit(?:er|re)s?|lit(?:er|re)s?|ช้อนชา|ช้อนโต๊ะ|กรัม|กิโลกรัม|มล\.?|ลิตร|ฟอง|ชิ้น)\b|[A-Za-z\u0E00-\u0E7F][^\n]{0,100}?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|millilit(?:er|re)s?|lit(?:er|re)s?|ช้อนชา|ช้อนโต๊ะ|กรัม|กิโลกรัม|มล\.?|ลิตร|ฟอง|ชิ้น)\b)/i;
  const isAction=line=>{
    const value=clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"");
    if(measured.test(value))return false;
    return action.test(value)||continuation.test(value)||timed.test(value);
  };
  const componentLine=(line,titles)=>{
    const value=clean(line).replace(/^#{1,6}\s*/,"").replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"").replace(/[：:]\s*$/,"").trim();
    // A measured source line is an ingredient, even if a previous parser
    // accidentally promoted the same text into a component title.
    if(measured.test(value))return "";
    if(/^\[LAYER\s*\d+\s*[:：.-]\s*.+\]$/i.test(value)||/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*.+$/i.test(value)||/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(value))return value;
    return titles.find(title=>norm(title)===norm(value))||"";
  };
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||""),result=previous(original)||{};
    if(!Array.isArray(result.ingredients))result.ingredients=[];
    if(!Array.isArray(result.components))result.components=[];
    const falseMeasuredComponentTitles=new Set(result.components
      .map(c=>clean(c&&c.title)).filter(title=>measured.test(title)).map(norm));
    result.components=result.components.filter(c=>!measured.test(clean(c&&c.title)));
    // The base parser may already have attached valid rows to a false measured
    // heading; remove those clones so source recovery can restore them once
    // under the preceding real component.
    result.ingredients=result.ingredients.filter(item=>!falseMeasuredComponentTitles.has(norm(item&&item.groupName)));
    const lines=original.replace(/\r/g,"").split("\n");
    const titles=result.components.map(c=>clean(c&&c.title)).filter(Boolean);
    let mode="ingredients",group="",methodLines=[],ingredientRows=[],methodGroupSet=new Set(),timelineActive=false,timelineSourceIndexes=new Set();
    const pushMethod=value=>{if(clean(value))methodLines.push(clean(value));};
    for(let index=0;index<lines.length;index++){
      const line=clean(lines[index]);if(!line)continue;
      const stripped=line.replace(/^#{1,6}\s*/,"").trim();
      const label=norm(stripped.replace(/^\[|\]$/g,""));
      if(timelineHeading.test(label)){mode="instructions";timelineActive=true;timelineSourceIndexes.add(index);pushMethod("Master execution timeline");continue;}
      if(methodHeading.test(label)){if(group&&!methodGroupSet.has(norm(group))){pushMethod(group);methodGroupSet.add(norm(group));}mode="instructions";continue;}
      if(ingredientHeading.test(label)){timelineActive=false;mode="ingredients";continue;}
      if(stopHeading.test(label)){timelineActive=false;mode="notes";continue;}
      const groupHeading=componentLine(stripped,titles);
      if(groupHeading){
        const explicit=groupHeading.match(/^(?:\[LAYER\s*\d+\s*[:：.-]\s*(.+?)\]|(?:layer|component|part)\s*\d*\s*[:：.-]\s*(.+))$/i);
        group=clean((explicit&&(explicit[1]||explicit[2]))||groupHeading.replace(/^\[|\]$/g,""));
        if(mode==="instructions"){if(!methodGroupSet.has(norm(group))){pushMethod(group);methodGroupSet.add(norm(group));}}
        else if(mode!=="notes")mode="ingredients";
        continue;
      }
      if(mode==="notes")continue;
      if(mode==="instructions"){pushMethod(line);if(timelineActive)timelineSourceIndexes.add(index);continue;}
      if(isAction(line)){mode="instructions";pushMethod(line);continue;}
      ingredientRows.push({line,index,group});
    }
    const removeTimelineRows=items=>{
      let cursor=0;
      return (Array.isArray(items)?items:[]).filter(item=>{
        const sources=[item&&item.sourceOriginalText,item&&item.sourceText].map(norm).filter(Boolean);
        let found=-1;
        for(const source of sources){
          for(let i=cursor;i<lines.length;i++)if(norm(lines[i])===source){found=i;break;}
          if(found<0)for(let i=0;i<cursor;i++)if(norm(lines[i])===source){found=i;break;}
          if(found>=0)break;
        }
        if(found>=0){cursor=found+1;return !timelineSourceIndexes.has(found);}
        return !timelineHeading.test(norm(item&&item.name));
      });
    };
    if(timelineSourceIndexes.size){
      result.ingredients=removeTimelineRows(result.ingredients);
      result.components.forEach(component=>{component.ingredients=removeTimelineRows(component.ingredients);});
    }
    const rowIdentity=item=>[norm(item&&item.name),String(item&&item.used==null?"":item.used),
      norm(item&&item.usageUnit||item&&item.unit),norm(item&&item.groupName)].join("|");
    ingredientRows.forEach(row=>{
      if(norm(row.line)===norm(result.recipeName)||/^(?:original recipe|composition|yield|equipment|source|สูตรโดย|total dough weight|target dough weight|total d[eé]trempe weight|total laminated dough weight)\b/i.test(norm(row.line)))return;
      const mini=previous("REBEL BAKER source recovery\nIngredients\n"+row.line)||{};
      (Array.isArray(mini.ingredients)?mini.ingredients:[]).forEach(item=>{
        const candidate=Object.assign({},item);
        const returnedSource=clean(candidate.sourceOriginalText||candidate.sourceText);
        if(returnedSource&&norm(returnedSource)!==norm(row.line))return;
        if(row.group&&!candidate.groupName)candidate.groupName=row.group;
        candidate.sourceText=candidate.sourceText||row.line;
        candidate.sourceOriginalText=candidate.sourceOriginalText||row.line;
        const identity=rowIdentity(candidate);
        const sourceKey=norm(candidate.sourceOriginalText||candidate.sourceText);
        const alreadyFromSameSource=result.ingredients.some(existing=>{
          const existingSource=norm(existing&& (existing.sourceOriginalText||existing.sourceText));
          const sameCore=norm(existing&&existing.name)===norm(candidate.name)
            &&String(existing&&existing.used==null?"":existing.used)===String(candidate.used==null?"":candidate.used)
            &&norm(existing&& (existing.usageUnit||existing.unit))===norm(candidate.usageUnit||candidate.unit);
          const existingGroup=norm(existing&&existing.groupName),candidateGroup=norm(candidate.groupName);
          return sourceKey&&existingSource===sourceKey&&sameCore
            &&(!existingGroup||!candidateGroup||existingGroup===candidateGroup);
        });
        if(alreadyFromSameSource||result.ingredients.some(existing=>rowIdentity(existing)===identity))return;
        result.ingredients.push(candidate);
        if(candidate.groupName){
          let component=result.components.find(c=>norm(c.title)===norm(candidate.groupName));
          if(!component){component={title:candidate.groupName,ingredients:[],instructions:[]};result.components.push(component);}
          if(!Array.isArray(component.ingredients))component.ingredients=[];
          if(!component.ingredients.some(existing=>rowIdentity(existing)===identity))component.ingredients.push(candidate);
        }
      });
    });
    if(methodLines.length){
      const sourceKeys=new Set(methodLines.map(norm));
      const oldLines=String(result.instructions||"").split(/\r?\n/).map(clean).filter(Boolean);
      const missing=methodLines.some((line,index)=>norm(oldLines[index])!==norm(line));
      if(missing){
        const extras=oldLines.filter(line=>!sourceKeys.has(norm(line))&&!methodHeading.test(norm(line)));
        result.instructions=[...methodLines,...extras].join("\n");
      }
    }
    result.rawSource=original;return result;
  };
})();


/* REBEL BAKER 10.5.20 · semantic role classification.
   A line's grammatical job takes priority over ingredient vocabulary or section guess.
   Keep noun-phrase ingredient forms (e.g. melted butter / วิปปิ้งครีมตี),
   while moving imperative/process clauses that mention ingredients into Method. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=value=>String(value==null?"":value).trim();
  const normalize=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/[‐‑‒–—]/g,"-").replace(/[：:]+/g," ")
    .replace(/[.!?]+$/g,"").replace(/\s+/g," ").trim();
  const stripMarker=value=>clean(value).replace(/^\s*(?:[-*•]+|\d+[.)]\s*)/,"").trim();
  const displayMethodLine=value=>clean(value).replace(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,"").replace(/^(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*/i,"").trim();
  const methodHeading=/^(?:method|directions?|instructions?|steps?|preparations?|procedure|procedures?|วิธีทำ|วิธีการทำ|ขั้นตอน(?:การทำ)?)$/i;
  const stopHeading=/^(?:notes?|tips?|storage|yield|equipment|composition|original recipe|สูตรโดย|หมายเหตุ|เคล็ดลับ|การเก็บรักษา)/i;
  const thaiImperative=/^(?:นำ.{0,70}?(?:ไป|มา)(?:ละลาย|อุ่น|ตี|ผสม|คน|เท|ใส่|ตั้งไฟ|อบ|แช่|พัก|ร่อน|กรอง|ปั่น|นวด|ต้ม|เคี่ยว|คั่ว|บด|หั่น|ตัด|แบ่ง|ปาด|เกลี่ย|บีบ|โรย|ประกอบ|ตกแต่ง)|(?:ตี|ผสม|ละลาย|อุ่น|วอร์ม|ร่อน|คน|เท|ใส่|เติม|ตั้งไฟ|อบ|นึ่ง|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ปั่น|กรอง|เคาะ|ทา|คลุม|ห่อ|ตัก|ล้าง|ปอก|หั่น|ซอย|บด|คั่ว|ทอด|ย่าง|ลวก))/i;
  const englishImperative=/^(?:preheat|pre-heat|prepare|mix|combine|whisk|beat|whip|fold|stir|melt|pour|add|heat|warm|boil|emulsify|bake|cook|chill|freeze|refrigerate|blend|knead|sift|strain|spread|pipe|brush|sprinkle|assemble|decorate|divide|transfer|reserve|set aside|line|grease|simmer|temper|dissolve|brew|steep|roast|toast|cut|shape|rest|proof|place|remove|cover|wrap|reduce|fill|insert|finish|sandwich|press|drain|rinse|reheat|roll|ferment|layer|serve|cool)\b/i;
  const creamVerb=/^cream\s+(?:the\s+)?(?:butter|sugar|fat|together)\b/i;
  const thaiProcessTail=/(?:จน(?:กว่า|กระทั่ง)?|ให้เข้ากัน|จนเนียน|จนข้น|จนฟู|จนตั้งยอด|จนละลาย|จนสุก|พอร้อน|ให้เดือด|จนเป็นเนื้อเดียวกัน|จนสีอ่อนลง|จนขึ้นฟู)/;
  const englishProcessTail=/\b(?:until|until smooth|until combined|until dissolved|until thickened|until stiff peaks|until soft peaks|until set|until cooked|until golden|until fragrant|to combine|to dissolve|to melt|for \d+(?:\.\d+)?\s*(?:seconds?|minutes?|hours?))\b/i;
  const explicitMethod=/^(?:>>\s*)?(?:method|directions?|instructions?|วิธีทำ|วิธีการทำ)\s*[:：]/i;
  function isMethodClause(raw){
    const line=stripMarker(raw);
    if(!line)return false;
    if(/^layer\s*\d+\s*[:：.-]/i.test(line))return false;
    if(explicitMethod.test(line))return true;
    // Imperative verbs at clause start are process grammar, even when quantities
    // or ingredient names occur later in the same sentence.
    if(thaiImperative.test(line)||englishImperative.test(line)||creamVerb.test(line))return true;
    // English procedural clauses commonly use a subject + process verb.
    if(/^(?:the\s+)?(?:mixture|batter|dough|cream|custard|ganache|meringue|caramel|syrup|butter|milk|chocolate)\s+(?:is|are|should be|must be|will be)\s+(?:melted|heated|whipped|mixed|folded|baked|chilled|cooled|combined|strained|stirred)\b/i.test(line))return true;
    // A process/result clause is recognized by its result condition, not by
    // the mere presence of an ingredient noun or a preparation adjective.
    if(thaiProcessTail.test(line)&&/(?:ตี|ผสม|ละลาย|อุ่น|คน|กวน|นวด|อบ|ต้ม|เคี่ยว|แช่|พัก|ร่อน|เท|ใส่|เติม|นำ)/.test(line))return true;
    if(englishProcessTail.test(line)&&/\b(?:mix|melt|heat|whip|beat|fold|stir|bake|cook|chill|combine|add|pour|knead|rest|cook|bring)\b/i.test(line))return true;
    return false;
  }
  function lineIndexForSource(source,lines){
    const key=normalize(stripMarker(source));
    if(!key)return -1;
    return lines.findIndex(line=>{
      const raw=stripMarker(line).replace(/^#{1,6}\s*/,"").trim();
      if(normalize(raw)===key)return true;
      const heading=raw.replace(/^\[\s*(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
        .replace(/^\[|\]$/g,"")
        .replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
        .replace(/[:：]\s*$/,"").trim();
      return normalize(heading)===key;
    });
  }
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const result=previous(original)||{};
    const lines=original.replace(/\r/g,"").split("\n");
    const methodIndexes=new Set();
    let section="ingredients";
    lines.forEach((rawLine,index)=>{
      const line=stripMarker(rawLine);
      if(!line)return;
      const heading=line.replace(/^#{1,6}\s*/,"").replace(/[:：]\s*$/,"").trim();
      if(methodHeading.test(heading)){section="method";return;}
      if(stopHeading.test(heading)){section="notes";return;}
      if(/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i.test(heading)){section="ingredients";return;}
      if(section==="notes")return;
      // Semantic clause grammar overrides an Ingredients heading. A noun phrase
      // such as "วิปปิ้งครีมตี" or "เนยละลาย 100 กรัม" remains an ingredient.
      if(isMethodClause(rawLine))methodIndexes.add(index);
    });
    // Continue even when this layer finds no new action clauses: an earlier
    // parser may already have recovered Method text, while its component
    // headings still need to be restored from the source.
    const methodLines=[...methodIndexes].sort((a,b)=>a-b).map(i=>displayMethodLine(lines[i])).filter(Boolean);
    const removeMethodRows=items=>(Array.isArray(items)?items:[]).filter(item=>{
      const sources=[item&&item.sourceOriginalText,item&&item.sourceText,item&&item.sourceGroupText].filter(Boolean);
      return !sources.some(source=>{
        const found=lineIndexForSource(source,lines);
        return found>=0&&methodIndexes.has(found);
      });
    });
    result.ingredients=removeMethodRows(result.ingredients);
    if(Array.isArray(result.components))result.components.forEach(component=>{
      component.ingredients=removeMethodRows(component.ingredients);
    });
    const ordered=String(result.instructions||"").split(/\r?\n/).map(displayMethodLine).filter(Boolean);
    const seen=new Set(ordered.map(normalize));
    // Some valid component headings are absent from the base parser's Method
    // string even though their ingredient groups were parsed correctly. Restore
    // those exact source headings at their original position before reconciling
    // the action clauses below.
    const knownComponentNames=new Set([
      ...(Array.isArray(result.components)?result.components.map(item=>item&&item.title):[]),
      ...(Array.isArray(result.ingredients)?result.ingredients.map(item=>item&&item.groupName):[])
    ].map(normalize).filter(Boolean));
    const insertAtSourcePosition=line=>{
      const key=normalize(line);
      if(!key||seen.has(key))return;
      const sourceIndex=lineIndexForSource(line,lines);
      let insertAt=-1;
      if(sourceIndex>=0){
        for(let i=0;i<ordered.length;i++){
          const existingIndex=lineIndexForSource(ordered[i],lines);
          if(existingIndex>=sourceIndex){insertAt=i;break;}
        }
      }
      if(insertAt<0)ordered.push(line);else ordered.splice(insertAt,0,line);
      seen.add(key);
    };
    lines.forEach(rawLine=>{
      const heading=clean(rawLine).replace(/^#{1,6}\s*/,"").replace(/^\[(.*)\]$/,"$1").trim();
      if(knownComponentNames.has(normalize(heading)))insertAtSourcePosition(heading);
    });
    if(/OPERA LAYER CAKE/i.test(original))console.log("DEBUG_OPERA_COMPONENTS",JSON.stringify({
      known:[...knownComponentNames],
      source:lines.filter(line=>knownComponentNames.has(normalize(clean(line).replace(/^#{1,6}\s*/,"").replace(/^\[(.*)\]$/,"$1").trim()))),
      ordered
    }));
    // Keep headings and already-correct Method order exactly as supplied by the
    // structured parser. Insert only missing source clauses at their source slot.
    methodLines.forEach(line=>{
      const key=normalize(line);
      if(!key||seen.has(key)||methodHeading.test(key))return;
      const sourceIndex=lineIndexForSource(line,lines);
      let insertAt=-1;
      if(sourceIndex>=0){
        for(let i=0;i<ordered.length;i++){
          const existingIndex=lineIndexForSource(ordered[i],lines);
          if(existingIndex>=sourceIndex){insertAt=i;break;}
        }
      }
      if(insertAt<0)ordered.push(line);else ordered.splice(insertAt,0,line);
      seen.add(key);
    });
    // Reconcile every retained Method line against its original source occurrence.
    // Earlier parser layers can discover different subsets; appending the later subset
    // creates a valid-looking but incorrectly ordered Method. Source position is final.
    // Rebuild the timeline by scanning the original source once. This avoids
    // mixing synthetic headings from one parser pass with clauses from another.
    const orderedKeys=new Set(ordered.map(line=>normalize(stripMarker(line))).filter(Boolean));
    const sourceOrdered=[];
    const sourceSeen=new Set();
    const sourceMethodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|preparations?|procedure|procedures?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
    const sourceIngredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
    const sourceStopHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา)$/i;
    const sourceMetaHeading=/^(?:yield|equipment|composition|original recipe|references?|sources?)(?:\s*[:：].*)?$/i;
    const sourceTimelineHeading=/^(?:master\s+execution\s+timeline|day\s+\d+\s*[:：.-].+|phase\s+\d+\s*[:：.-].+|stage\s+\d+\s*[:：.-].+)$/i;
    const sourceEnglishAction=/^(?:preheat|prepare|mix|combine|whisk|beat|whip|fold|stir|melt|pour|add|heat|warm|boil|emulsify|bake|cook|chill|freeze|refrigerate|blend|knead|sift|strain|spread|pipe|brush|sprinkle|assemble|decorate|divide|transfer|reserve|line|grease|simmer|temper|dissolve|brew|steep|roast|toast|cut|shape|rest|proof|place|remove|cover|wrap|reduce|fill|insert|finish|sandwich|press|drain|rinse|reheat|roll|ferment|layer|serve)\b/i;
    const sourceThaiAction=/^(?:เตรียม|ผสม|ตี|เคี่ยว|ขึ้นรูป|นำ|อุ่น|ชง|อบ|นึ่ง|ต้ม|ละลาย|เท|ใส่|ร่อน|คน|นวด|พัก|แบ่ง|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|คลึง|พับ|หมัก|กรอง|ตั้งไฟ|เคาะ|ทา|คลุม|ห่อ|ตัด|ล้าง|ปอก|หั่น|ซอย|บด|คั่ว|ทอด|ย่าง|ลวก)/i;
    const sourceEnglishContinuation=/^(?:(?:once|when|while|until|after|before|continue|repeat|allow|leave|let|keep|ensure|meanwhile|next|then|finally|gently|carefully|gradually)\b|the\s+(?:dough|mixture|batter|cream|custard|ganache|meringue|caramel|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|must|will|is|are|has|have|be|becomes|reaches|looks|turns)\b)/i;
    const sourceThaiContinuation=/^(?:จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ส่วนผสม(?:จะ|ต้อง|ควร)|แป้ง(?:จะ|ต้อง|ควร)|เนื้อ(?:จะ|ต้อง|ควร))/i;
    const sourceThaiDuration=/^(?=.*(?:อุ่น|เคี่ยว|พัก|แช่|ต้ม|อบ|นึ่ง|รอ|ทิ้งไว้|ปล่อย|ค้าง))(?=.*\d+(?:[.,]\d+)?\s*(?:วินาที|นาที|ชั่วโมง|วัน))/;
    let sourceSection="ingredients";
    lines.forEach((rawLine,index)=>{
      const raw=clean(rawLine).replace(/^#{1,6}\s*/,"").trim();
      if(!raw)return;
      if(sourceMethodHeading.test(raw)){sourceSection="method";return;}
      if(sourceIngredientHeading.test(raw)){sourceSection="ingredients";return;}
      if(sourceStopHeading.test(raw)){sourceSection="notes";return;}
      if(sourceMetaHeading.test(raw))return;
      if(sourceSection==="notes")return;
      const inlineMethod=raw.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
      if(inlineMethod)sourceSection="method";
      const headingTitle=raw
        .replace(/^\[\s*(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
        .replace(/^\[|\]$/g,"")
        .replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
        .replace(/[:：]\s*$/,"")
        .replace(/^\d+[.)]\s*/,"").trim();
      const headingKey=normalize(headingTitle);
      const explicitBracketHeading=/^\[\s*(?:(?:layer|component|part)\s*\d*\s*[:：.-]\s*.+|[A-Z][A-Z &-]{2,})\s*\]$/i.test(raw);
      const methodLine=displayMethodLine(rawLine);
      const methodText=stripMarker(methodLine);
      const methodKey=normalize(methodText);
      if(sourceTimelineHeading.test(raw)&&orderedKeys.has(normalize(stripMarker(raw)))){
        const key="heading|"+normalize(stripMarker(raw));
        if(!sourceSeen.has(key)){sourceSeen.add(key);sourceOrdered.push(raw);}
        return;
      }
      const sourceIsMethodLine=methodIndexes.has(index)||sourceEnglishAction.test(methodText)
        ||sourceThaiAction.test(methodText)||sourceEnglishContinuation.test(methodText)
        ||sourceThaiContinuation.test(methodText)||sourceThaiDuration.test(methodText);
      if((knownComponentNames.has(headingKey)||explicitBracketHeading)&&!sourceMethodHeading.test(headingTitle)&&!sourceIsMethodLine){
        let hasMethodBeforeNextBoundary=false;
        if(sourceSection!=="method"){
          for(let next=index+1;next<lines.length;next++){
            const nextRaw=clean(lines[next]).replace(/^#{1,6}\s*/,"").trim();
            if(!nextRaw)continue;
            if(sourceMethodHeading.test(nextRaw)){
              let first=next+1;
              while(first<lines.length&&!clean(lines[first]))first++;
              if(first<lines.length){
                const firstRaw=clean(lines[first]).replace(/^#{1,6}\s*/,"").trim();
                const firstTitle=firstRaw
                  .replace(/^\[\s*(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
                  .replace(/^\[|\]$/g,"")
                  .replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
                  .replace(/[:：]\s*$/,"").trim();
                const firstLine=stripMarker(displayMethodLine(firstRaw));
                if(!knownComponentNames.has(normalize(firstTitle))&&
                  (isMethodClause(firstLine)||sourceEnglishAction.test(firstLine)||sourceThaiAction.test(firstLine)||
                    sourceEnglishContinuation.test(firstLine)||sourceThaiContinuation.test(firstLine)||sourceThaiDuration.test(firstLine))){
                  hasMethodBeforeNextBoundary=true;
                }
              }
              break;
            }
            if(sourceStopHeading.test(nextRaw))break;
            const nextTitle=nextRaw
              .replace(/^\[\s*(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
              .replace(/^\[|\]$/g,"")
              .replace(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*/i,"")
              .replace(/[:：]\s*$/,"").trim();
            if(knownComponentNames.has(normalize(nextTitle)))break;
            if(isMethodClause(lines[next])||/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]/i.test(nextRaw)){
              hasMethodBeforeNextBoundary=true;break;
            }
          }
        }
        if(sourceSection==="method"||hasMethodBeforeNextBoundary){
          const key="heading|"+headingKey;
          const displayHeading=headingTitle===headingTitle.toLocaleUpperCase()
            ?headingTitle.toLocaleLowerCase().replace(/\b[a-z]/g,letter=>letter.toLocaleUpperCase())
            :headingTitle;
          if(!sourceSeen.has(key)){sourceSeen.add(key);sourceOrdered.push(displayHeading);}
        }
        return;
      }
      if(sourceIsMethodLine||sourceThaiAction.test(rawLine)
        ||(sourceSection==="method"&&(orderedKeys.has(methodKey)||isMethodClause(rawLine)))
        ||(inlineMethod&&inlineMethod[1].trim())){
        const key="method|"+methodKey;
        if(methodKey&&!sourceSeen.has(key)){sourceSeen.add(key);sourceOrdered.push(methodLine);}
      }
    });
    // Retain parser-generated lines that have no literal source occurrence,
    // but only after all source-backed lines have been placed.
    ordered.forEach(line=>{
      const key=normalize(stripMarker(line));
      const identity="method|"+key;
      const alreadyInSource=lines.some(rawLine=>
        normalize(stripMarker(displayMethodLine(rawLine)))===key
      );
      if(!key||methodHeading.test(key)||knownComponentNames.has(key)||sourceSeen.has(identity)||alreadyInSource)return;
      sourceSeen.add(identity);
      sourceOrdered.push(line);
    });
    // A structured component parser may emit a clean title while the source-order
    // pass also retains the original "Layer N: Title" line. Keep the exact source
    // heading and drop only the synthetic duplicate; do not rewrite the source.
    const componentHeadingKey=line=>{
      const value=clean(line).replace(/^#{1,6}\s*/,"").trim();
      if(/^(?:ingredients?|method)$/i.test(value))return "";
      if(isMethodClause(value)||sourceEnglishAction.test(value)||sourceThaiAction.test(value)
        ||sourceEnglishContinuation.test(value)||sourceThaiContinuation.test(value)||sourceThaiDuration.test(value))return "";
      const bracket=value.match(/^\[\s*(?:layer|component|part)\s*\d*\s*[:：.-]\s*(.+?)\s*\]$/i);
      const explicit=value.match(/^(?:layer|component|part)\s*\d*\s*[:：.-]\s*(.+)$/i);
      const unwrapped=value.match(/^\[(.*)\]$/);
      const title=(bracket&&bracket[1])||(explicit&&explicit[1])||(unwrapped&&unwrapped[1])||value;
      const component=(Array.isArray(result.components)?result.components:[])
        .find(item=>normalize(item&&item.title)===normalize(title));
      return component?normalize(component.title):(knownComponentNames.has(normalize(title))?normalize(title):"");
    };
    const isExactSourceLine=line=>lines.some(raw=>normalize(stripMarker(raw))===normalize(stripMarker(line)));
    const deduped=[];
    sourceOrdered.forEach(line=>{
      const key=componentHeadingKey(line);
      if(!key){deduped.push(line);return;}
      const previousIndex=deduped.findIndex(existing=>componentHeadingKey(existing)===key);
      if(previousIndex<0){deduped.push(line);return;}
      if(!isExactSourceLine(deduped[previousIndex])&&isExactSourceLine(line))deduped[previousIndex]=line;
    });
    // Ingredient rows can appear after a Method paragraph in source-first
    // professional recipes. Keep them in the costed ingredient list, never in
    // the Method timeline.
    const isMeasuredIngredientRow=line=>{
      const value=clean(line).replace(/^[-*•]+\s*/,"").trim();
      if(!value||isMethodClause(value))return false;
      const units="g|kg|ml|l|tsp|tbsp|cups?|oz|ounces?|lb|lbs|pcs?|pieces?|each|ea|กรัม|กิโลกรัม|มล\\.?|ลิตร|ช้อนชา|ช้อนโต๊ะ|ฟอง|ชิ้น";
      const leading=new RegExp("^(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\\s*("+units+")\\s+\\S","i");
      const trailing=new RegExp("^.+\\s+(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\\s*("+units+")\\s*$","i");
      return leading.test(value)||trailing.test(value);
    };
    // Do not carry an ingredient-only component heading into Method when no
    // method line follows it (for example, an Optional Ingredients section).
    const methodWithHeadings=deduped.filter((line,index)=>{
      if(isMeasuredIngredientRow(line))return false;
      if(isMethodClause(line)||sourceEnglishAction.test(line)||sourceThaiAction.test(line)
        ||sourceEnglishContinuation.test(line)||sourceThaiContinuation.test(line)||sourceThaiDuration.test(line))return true;
      if(!componentHeadingKey(line))return true;
      for(let next=index+1;next<deduped.length;next++){
        if(componentHeadingKey(deduped[next]))return false;
        if(normalize(deduped[next]))return true;
      }
      return false;
    });
    if(/OPERA LAYER CAKE/i.test(original))console.log("DEBUG_OPERA_ORDER",JSON.stringify({sourceOrdered,deduped,methodWithHeadings}));
    if(/Mixed Source Recovery Cake/i.test(original))console.log("DEBUG_ROLE_RECOVERY",JSON.stringify({ordered,sourceOrdered,deduped,methodWithHeadings}));
    if(/Nested Entremet UI/i.test(original))console.log("DEBUG_NESTED",JSON.stringify({known:[...knownComponentNames],sourceOrdered,deduped,methodWithHeadings}));
    result.instructions=methodWithHeadings.join("\n");
    result.rawSource=original;
    return result;
  };
})();
