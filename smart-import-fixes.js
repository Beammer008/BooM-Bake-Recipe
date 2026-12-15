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
  const methodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|assembly(?: and finishing)?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
  const ingredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
  const stopHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา|references?|sources?)$/i;
  const componentHeading=/^(?:\[LAYER\s*\d+\s*:\s*.+\]|layer\s*\d+\s*[:：.-]\s*.+|component\s*\d*\s*[:：.-]\s*.+|part\s*\d*\s*[:：.-]\s*.+|day\s*\d+\s*[:：.-]?\s*.+|\[DECORATION\s*&\s*ASSEMBLY\])$/i;
  const verb=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|bring to a boil|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|caramelize|caramelise|fill|insert|finish|serve|พัก|เตรียม|วอร์ม|อุ่น|ตี|ผสม|ร่อน|คน|เท|ใส่|นำไป|นำเข้า|นำออก|แช่เย็น|แช่แข็ง|อบ|นึ่ง|ต้ม|เคี่ยว|กรอง|ปาด|เกลี่ย|หยอด|บีบ|ตัด|แบ่ง|ขึ้นรูป|คลึง|พับ|หมัก|ทาหน้า|โรย|ประกอบ|ตกแต่ง|ละลาย|ยกลง|นำส่วนผสม|ผสมให้|ตีจน|คนจน|อบจน|นำพิมพ์|นำเค้ก|แช่ไว้)\b/i;
  const looksLikeMeasuredIngredient=/^(?:cream(?:\s+(?:cheese|of\s+[a-z][a-z -]*?))?\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|glaze\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|tsp|tbsp|cup|grams?|milliliters?|millilitres?|กรัม|มล|ช้อนชา|ช้อนโต๊ะ)\b|(?:add|mix|melt|cream|beat|whisk|fold|pour|place|prepare|heat|bake|cook|stir|sift|blend|ตี|ผสม|ใส่|เท|ร่อน)\s+(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ|ฟอง|pcs?)\b)/i;
  // Thai text has no ASCII word boundaries, so Thai method verbs need their
  // own anchored detector instead of being placed inside the English \\b regex.
  const thaiMethodVerb=/^(?:ตี|ผสม|ใส่|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|พักให้|ตีจน|ผสมจน|คนจน|นวดจน|อบจน|แช่จน)/i;  // Catch continuation/result sentences that do not begin with an imperative verb.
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
      if(knownTitle&&!isMethodLine(stripped)){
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
        const actionPrefix=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve)\b/i;
        const thaiActionPrefix=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด)/;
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
  const thaiAction=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|พักให้|ตีจน|ผสมจน|คนจน|นวดจน|อบจน|แช่จน)/;
  const durationAction=/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน)/;
  const englishAction=/^(?:preheat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|press|drain|rinse|cover|wrap|reduce|fill|insert|finish|serve)\b/i;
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
      const actionPrefix=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve)\b/i;
      const thaiActionPrefix=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด)/;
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
  const actionStart=/^(?:preheat|pre-heat|prepare|mix|combine|cream|whisk|melt|whip|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|sandwich|press|drain|rinse|remove|cover|wrap|reheat|reduce|fill|insert|finish|serve|พัก|เตรียม|วอร์ม|อุ่น|ตี|ผสม|นวด|ตะล่อม|ร่อน|คน|เท|ใส่|นำไป|นำเข้า|นำออก|แช่เย็น|แช่แข็ง|อบ|นึ่ง|ต้ม|เคี่ยว|กรอง|ปาด|เกลี่ย|หยอด|บีบ|ตัด|แบ่ง|ขึ้นรูป|คลึง|พับ|หมัก|ทาหน้า|โรย|ประกอบ|ตกแต่ง|ละลาย|ยกลง|ปั่น|ตั้งไฟ|เคาะ|ทิ้งไว้|คลุม|ห่อ)(?:\b|\s|$)/i;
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
  function getDetectedCategory(name,item){
    // An explicit, unambiguous automatic Library match is the strongest
    // category evidence. Do not let a weaker name classifier override it.
    const matchedId=item&&item.matchId;
    if(matchedId){
      const matched=(db.ingredients||[]).find(lib=>String(lib.id)===String(matchedId)&&!lib.hidden);
      if(matched){
        const matchedCategory=matched.categoryId||matched.type||"";
        if(matchedCategory)return matchedCategory;
      }
    }
    const category=typeof window.rbIngredientClassify==="function"?window.rbIngredientClassify(name):"";
    if(!category)return "";
    // The classifier's "others" value is its unknown fallback. If there is no
    // visible Library match, let the user search all categories instead.
    if(String(category).toLowerCase()==="others"){
      const matches=typeof window.rbPureSmartCandidates==="function"?window.rbPureSmartCandidates(name):[];
      const visible=(Array.isArray(matches)?matches:[]).filter(item=>item&&!item.hidden);
      if(!visible.length)return "";
      const categories=Array.from(new Set(visible.map(item=>item.categoryId||item.type).filter(Boolean).map(value=>String(value).toLowerCase())));
      if(categories.length===1)return categories[0];
      return "";
    }
    return category;
  }
  window.rbSmartImportCategory=getDetectedCategory;

  function getCandidates(item){
    const ids=Array.isArray(item.candidateIds)?item.candidateIds:[];
    const category=getDetectedCategory(item.name,item);
    const sameCategory=lib=>[lib.categoryId,lib.type].filter(Boolean).some(value=>String(value).toLowerCase()===String(category||"").toLowerCase());
    const fromIds=ids.map(id=>(db.ingredients||[]).find(lib=>String(lib.id)===String(id)&&!lib.hidden))
      .filter(lib=>lib&&(!category||sameCategory(lib)));
    if(category){
      const byCategory=(db.ingredients||[]).filter(lib=>!lib.hidden&&sameCategory(lib));
      return Array.from(new Map([...fromIds,...byCategory].map(lib=>[String(lib.id),lib])).values());
    }
    // If classification is unavailable, preserve known candidates first but
    // keep the full visible Library searchable rather than silently narrowing it.
    const allVisible=(db.ingredients||[]).filter(lib=>!lib.hidden);
    return Array.from(new Map([...fromIds,...allVisible].map(lib=>[String(lib.id),lib])).values());
  }

  window.rbSmartToggleLibrarySearch=function(button){
    const row=button&&button.closest?button.closest(".smart-review-item"):null;
    const input=row&&row.querySelector(".rb-smart-library-search");
    if(!input)return;
    input.hidden=!input.hidden;
    button.setAttribute("aria-expanded",String(!input.hidden));
    input.value="";
    window.rbSmartFilterLibraryOptions(input);
    if(!input.hidden)input.focus();
  };
  window.rbSmartFilterLibraryOptions=function(input){
    const row=input&&input.closest?input.closest(".smart-review-item"):null;
    const select=row&&row.querySelector('select[data-smart-index]');
    if(!select)return;
    const query=clean(input.value).toLocaleLowerCase();
    Array.from(select.options).forEach(option=>{
      if(!option.dataset.searchName)return;
      option.hidden=!!query&&!option.dataset.searchName.includes(query);
    });
    select.size=query?Math.min(6,Math.max(2,Array.from(select.options).filter(option=>!option.hidden).length)):1;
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
            options+='<option value="lib:'+escape(candidate.id)+'" data-search-name="'+escape(display(candidate).toLocaleLowerCase())+'">'+escape(display(candidate))+'</option>';
          });
          if(!matched)options+='<option value="create">เพิ่มเข้า My Ingredients</option>';
          else options+='<option value="recipe">ใช้เฉพาะสูตรนี้</option><option value="create">เพิ่มเข้า My Ingredients</option>';
        }
        options+='<option value="skip">ไม่ใส่รายการนี้</option>';
        const classifiedCategory=getDetectedCategory(item.name,item);
        const searchPlaceholder=classifiedCategory?"ค้นหาใน Library หมวดนี้...":"ค้นหาใน Library ทั้งหมด...";
        const searchAria=classifiedCategory?"ค้นหาวัตถุดิบในหมวดเดียวกัน":"ค้นหาวัตถุดิบทั้งหมดใน Library";
        const searchNeeded=item.choiceType!=="one-of";
        const search=searchNeeded
          ?'<button type="button" class="rb-smart-library-search-toggle" aria-expanded="false" onclick="rbSmartToggleLibrarySearch(this)">ค้นหา Library</button><input class="rb-smart-library-search" type="search" autocomplete="off" placeholder="'+searchPlaceholder+'" oninput="rbSmartFilterLibraryOptions(this)" aria-label="'+searchAria+'" hidden>'
          :"";
        const groupLabels=[item.groupName,item.subRecipeName].filter(Boolean)
          .map(value=>'<small class="smart-review-group">'+escape(value)+'</small>').join("");
        const source=item.sourceGroupText||item.sourceOriginalText||item.sourceText||"";
        const sourceHtml=source?'<small class="smart-review-source">ต้นฉบับ: '+escape(source)+'</small>':"";
        const alternatives=item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)
          ?'<small class="smart-review-choice">ตัวเลือกหนึ่งอย่าง: '+item.alternativeDetails.map(x=>escape(x.source||x.name||"")).join(" / ")+'</small>':"";
        const status=matched?"พบชื่อหลักใน Library":(candidates.length?(classifiedCategory?"พบรายการในหมวดเดียวกัน":"พบรายการใน Library"):(classifiedCategory?"ยังไม่พบรายการในหมวดนี้":"ยังไม่พบรายการใน Library"));

        const quantity=Number(item.used)>0?item.used+" "+escape(item.usageUnit):"ยังไม่ระบุปริมาณ";
        return '<div class="smart-review-item">'+groupLabels+'<b>'+escape(item.name)+'</b>'+sourceHtml+alternatives+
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

  /* Normalize Smart Import matches through the same final recipe resolver.
     Keep the source label intact, but attach the canonical Library record. */
  const originalImport=window.importSmartIngredients;
  if(typeof originalImport==="function"){
    window.importSmartIngredients=function(){
      const previousRows=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients:null;
      const previousContent=typeof pendingSmartRecipeContent!=="undefined"?pendingSmartRecipeContent:null;
      const result=originalImport.apply(this,arguments);
      const core=window.rbIngredientCore;
      const rows=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients:null;
      const content=typeof pendingSmartRecipeContent!=="undefined"?pendingSmartRecipeContent:null;
      // Resolve only rows created by this successful parse. An empty/failed paste
      // must never reprocess stale rows from a previous import attempt.
      const freshSuccessfulParse=Array.isArray(rows)&&rows.length>0&&rows!==previousRows&&
        content&&content!==previousContent&&Array.isArray(content.ingredients)&&content.ingredients.length>0;
      if(freshSuccessfulParse&&core&&typeof core.parseName==="function"&&typeof window.rbPureSmartCandidates==="function"){
        rows.forEach(item=>{
          if(!item||item.choiceType==="one-of")return;
          const raw=clean(item.name);
          const parsed=core.parseName(raw);
          let base=clean(parsed&&parsed.base);
          if(/^วิปปิ้งครีมตี$/i.test(base)||/^วิปปิ้งครีมตี(?:\\s|$)/i.test(raw))base="วิปปิ้งครีม";
          // Use visible candidates only. IngredientCore.resolve intentionally unhides
          // hidden records for recipe restoration, which Smart Import must not do.
          const candidates=(window.rbPureSmartCandidates(base||raw)||[]).filter(match=>match&&!match.hidden);
          const match=candidates.length===1?candidates[0]:null;
          if(match){
            item.matchId=String(match.id);
            item.choice="matched";
            item.candidateIds=Array.from(new Set([...(item.candidateIds||[]),String(match.id)]));
          }
        });
        if(typeof window.renderSmartImportReview==="function")window.renderSmartImportReview();
      }
      return result;
    };
  }
  }
})();



/* REBEL BAKER 10.5.15 · final Recipe Smart Import popup flow.
   Certain matches stay automatic; uncertain names require an explicit Library search.
   Never render the whole Library as a dropdown. */
(function(){
  "use strict";
  if(typeof document==="undefined"||typeof document.getElementById!=="function")return;
  const list=document.getElementById("smartImportReviewList");
  if(!list)return;
  const clean=value=>String(value==null?"":value).trim();
  const normValue=value=>clean(value).normalize("NFKC").toLocaleLowerCase().replace(/\s+/g," ");
  const escValue=value=>typeof esc==="function"?esc(value):clean(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const visible=()=>Array.isArray(db.ingredients)?db.ingredients.filter(x=>x&&!x.hidden):[];
  const categoryFor=item=>typeof window.rbSmartImportCategory==="function"?(window.rbSmartImportCategory(item.name,item)||""):(typeof window.rbIngredientClassify==="function"?(window.rbIngredientClassify(item.name)||""):"");
  const inCategory=(lib,category)=>!category||[lib.categoryId,lib.type].filter(Boolean).some(value=>String(value).toLowerCase()===String(category).toLowerCase());
  const shown=lib=>typeof displayName==="function"?displayName(lib):String(lib.name||"");

  function renderSmartReview(){
    const items=Array.isArray(pendingSmartIngredients)?pendingSmartIngredients:[];
    list.innerHTML=items.map((item,index)=>{
      const matched=item.matchId&&visible().find(lib=>String(lib.id)===String(item.matchId));
      const qty=Number(item.used)>0?item.used+" "+escValue(item.usageUnit):"ยังไม่ระบุปริมาณ";
      const groups=[item.groupName,item.subRecipeName].filter(Boolean).map(value=>'<small class="smart-review-group">'+escValue(value)+'</small>').join("");
      const source=item.sourceGroupText||item.sourceOriginalText||item.sourceText||"";
      const sourceHtml=source?'<small class="smart-review-source">ต้นฉบับ: '+escValue(source)+'</small>':"";
      const review=item.reviewRequired?'<small class="smart-review-choice">กรุณาตรวจสอบชื่อและปริมาณจากต้นฉบับ</small>':"";
      const brand=item.suggestedBrand?'<small class="smart-review-choice">แบรนด์ที่พบ: '+escValue(item.suggestedBrand)+'</small>':"";
      const quantityNote=item.quantityNote?'<small class="smart-review-choice">'+escValue(item.quantityNote)+'</small>':"";

      if(item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length>1){
        let options='<option value="recipe" selected>เก็บตัวเลือกทั้งหมดไว้ในสูตร</option>';
        item.alternativeDetails.forEach((detail,optionIndex)=>{
          const lib=detail.ingredientId&&visible().find(x=>String(x.id)===String(detail.ingredientId));
          const label=detail.source||detail.name||("ตัวเลือก "+(optionIndex+1));
          options+='<option value="alternative:'+optionIndex+'">เลือก '+escValue(label)+(lib?" → "+escValue(shown(lib)):" · ใช้เฉพาะสูตรนี้")+'</option>';
          (detail.candidateIds||[]).forEach(id=>{
            const candidate=visible().find(x=>String(x.id)===String(id));
            if(candidate)options+='<option value="alternative-lib:'+optionIndex+':'+escValue(candidate.id)+'">เลือก '+escValue(shown(candidate))+'</option>';
          });
          if(!lib)options+='<option value="alternative-new:'+optionIndex+'">เลือก '+escValue(label)+' และเพิ่มเข้า My Ingredients</option>';
        });
        options+='<option value="skip">ไม่ใช้รายการนี้</option>';
        const alt='<small class="smart-review-choice">ตัวเลือกหนึ่งอย่าง: '+item.alternativeDetails.map(x=>escValue(x.source||x.name||"")).join(" / ")+'</small>';
        return '<div class="smart-review-item">'+groups+'<b>'+escValue(item.name)+'</b>'+sourceHtml+alt+review+brand+quantityNote+'<small>'+qty+'</small><select data-smart-index="'+index+'">'+options+'</select></div>';
      }

      if(matched){
        return '<div class="smart-review-item">'+groups+'<b>'+escValue(item.name)+'</b>'+sourceHtml+review+brand+quantityNote+'<small>'+qty+'</small>'+
          '<select data-smart-index="'+index+'" hidden><option value="matched" selected>matched</option></select>'+
          '<div class="rb-smart-auto-match"><small>พบชื่อหลักใน Library</small>✓ จับคู่อัตโนมัติ: <strong>'+escValue(shown(matched))+'</strong></div></div>';
      }

      const searchCategory=categoryFor(item);
      const searchPlaceholder=searchCategory?"ค้นหาใน Library หมวดนี้...":"ค้นหาใน Library ทั้งหมด...";
      return '<div class="smart-review-item" data-smart-review-index="'+index+'">'+groups+'<b>'+escValue(item.name)+'</b>'+sourceHtml+review+brand+quantityNote+
        '<small>'+qty+' · รอเลือกจาก Library</small>'+
        '<select data-smart-index="'+index+'" hidden><option value="" selected></option><option value="recipe">recipe</option><option value="skip">skip</option></select>'+
        '<button type="button" class="rb-smart-library-search-toggle" data-smart-action="search-toggle" aria-expanded="false">ค้นหาใน Library</button>'+
        '<div class="rb-smart-search-panel" hidden><input class="rb-smart-library-search" type="search" autocomplete="off" placeholder="'+searchPlaceholder+'" aria-label="ค้นหาวัตถุดิบใน Library">'+
        '<div class="rb-smart-search-results" aria-live="polite"></div>'+
        '<div class="rb-smart-no-result-actions" hidden><small>ไม่พบรายการใน Library</small>'+
        '<button type="button" class="rb-smart-choice-button" data-smart-action="recipe">ใช้เฉพาะสูตรนี้</button>'+
        '<button type="button" class="rb-smart-choice-button rb-smart-skip-button" data-smart-action="skip">ไม่ใช้รายการนี้</button></div></div>'+
        '<div class="rb-smart-selection" aria-live="polite"></div></div>';
    }).join("");

    const preview=document.getElementById("smartImportContentPreview");
    if(preview){
      const content=pendingSmartRecipeContent||{},sections=[];
      if(content.recipeName)sections.push("<b>"+escValue(content.recipeName)+"</b>");
      if(content.sourceCredit)sections.push("<div><strong>Original recipe / Credit</strong><p>"+escValue(content.sourceCredit)+"</p></div>");
      if(content.composition)sections.push("<div><strong>Composition overview</strong><p>"+escValue(content.composition).replace(/\n/g,"<br>")+"</p></div>");
      if(content.instructions)sections.push("<div><strong>วิธีทำที่อ่านได้</strong><p>"+escValue(content.instructions).replace(/\n/g,"<br>")+"</p></div>");
      if(content.notes)sections.push("<div><strong>หมายเหตุ</strong><p>"+escValue(content.notes).replace(/\n/g,"<br>")+"</p></div>");
      if(content.productionDetails)sections.push("<div><strong>Production Details</strong><p>"+escValue(content.productionDetails).replace(/\n/g,"<br>")+"</p></div>");
      preview.innerHTML=sections.join("")||"<small>ไม่มีวิธีทำหรือหมายเหตุในข้อความที่นำเข้า</small>";
      preview.hidden=false;
    }
  }

  function updateResults(input){
    const row=input.closest(".smart-review-item");if(!row)return;
    const results=row.querySelector(".rb-smart-search-results"),actions=row.querySelector(".rb-smart-no-result-actions");
    const query=normValue(input.value);results.innerHTML="";actions.hidden=true;
    if(!query){results.innerHTML='<small class="rb-smart-search-hint">พิมพ์ชื่อวัตถุดิบที่ต้องการค้นหา</small>';return;}
    const item=pendingSmartIngredients[Number(row.dataset.smartReviewIndex)],category=item?categoryFor(item):"";
    const names=lib=>[lib.name,lib.nameTh,lib.nameEn].concat(Array.isArray(lib.aliases)?lib.aliases:[]);
    const found=visible().filter(lib=>inCategory(lib,category)&&names(lib).some(value=>normValue(value).includes(query)))
      .sort((a,b)=>{
        const exact=lib=>names(lib).some(value=>normValue(value)===query)?0:1;
        return exact(a)-exact(b)||shown(a).localeCompare(shown(b),undefined,{sensitivity:"base",numeric:true});
      }).slice(0,8);
    if(!found.length){
      results.innerHTML='<small class="rb-smart-search-hint">ไม่พบชื่อที่ตรงกับคำค้นหา</small>';
      actions.hidden=false;return;
    }
    results.innerHTML=found.map(lib=>'<button type="button" class="rb-smart-search-result" data-smart-action="choose-library" data-library-id="'+escValue(lib.id)+'"><span>'+escValue(shown(lib))+'</span><small>'+escValue(lib.type||lib.categoryId||"")+'</small></button>').join("");
  }

  if(!list.dataset.rbSmartSearchBound){
    list.dataset.rbSmartSearchBound="1";
    list.addEventListener("click",event=>{
      const button=event.target.closest("button[data-smart-action]");if(!button||!list.contains(button))return;
      const row=button.closest(".smart-review-item");if(!row)return;
      const select=row.querySelector('select[data-smart-index]'),selection=row.querySelector(".rb-smart-selection"),panel=row.querySelector(".rb-smart-search-panel"),action=button.dataset.smartAction;
      if(action==="search-toggle"){
        const input=row.querySelector(".rb-smart-library-search");panel.hidden=!panel.hidden;
        button.setAttribute("aria-expanded",String(!panel.hidden));
        button.textContent=panel.hidden?(select.value.startsWith("lib:")?"เปลี่ยนการจับคู่":"ค้นหาใน Library"):"ปิดการค้นหา";
        if(!panel.hidden){input.value="";updateResults(input);input.focus();}return;
      }
      if(action==="choose-library"){
        const lib=visible().find(x=>String(x.id)===String(button.dataset.libraryId));if(!lib)return;
        const value="lib:"+lib.id;
        let option=[...select.options].find(x=>x.value===value);
        if(!option){option=document.createElement("option");option.value=value;option.textContent=shown(lib);select.appendChild(option);}
        select.value=value;
        selection.innerHTML='<span class="rb-smart-selected-label">เลือกจาก Library: <strong>'+escValue(shown(lib))+'</strong></span>';
        panel.hidden=true;
        const toggle=row.querySelector('[data-smart-action="search-toggle"]');toggle.textContent="เปลี่ยนการจับคู่";toggle.setAttribute("aria-expanded","false");return;
      }
      if(action==="recipe"||action==="skip"){
        select.value=action;
        selection.innerHTML='<span class="rb-smart-selected-label">'+(action==="recipe"?"✓ ใช้เฉพาะสูตรนี้":"รายการนี้จะไม่ถูกนำเข้า")+'</span>';
        panel.hidden=true;
        const toggle=row.querySelector('[data-smart-action="search-toggle"]');toggle.textContent="เปลี่ยนการเลือก";toggle.setAttribute("aria-expanded","false");
      }
    });
    list.addEventListener("input",event=>{
      if(event.target.classList.contains("rb-smart-library-search"))updateResults(event.target);
    });
  }

  window.renderSmartImportReview=renderSmartReview;
  const previousApply=window.applySmartImportReview;
  if(typeof previousApply==="function"){
    window.applySmartImportReview=function(){
      const unresolved=[...list.querySelectorAll('select[data-smart-index]')].find(select=>
        select.value===""&&pendingSmartIngredients[Number(select.dataset.smartIndex)]?.choiceType!=="one-of"
      );
      if(unresolved){
        alert("กรุณาค้นหาใน Library แล้วเลือกวัตถุดิบ หรือเลือกใช้เฉพาะสูตรนี้ / ไม่ใช้รายการนี้");
        unresolved.closest(".smart-review-item")?.querySelector('[data-smart-action="search-toggle"]')?.click();
        return;
      }
      return previousApply.apply(this,arguments);
    };
  }
})();
