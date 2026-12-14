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
        if(existingSection){
          // Keep the base parser's ingredient assignments intact; only attach methods here.
          existingSection.instructions=section.methods.slice();
        }else{
          existing.push({title:section.title,ingredients:[],instructions:section.methods.slice()});
        }
      });
      result.components=existing;
      const methodSections=sections.filter(section=>section.methods.length);
      if(methodSections.length){
        result.instructions=methodSections.map(section=>
          section.title+"\n"+section.methods.map((line,index)=>(index+1)+". "+line).join("\n")
        ).join("\n\n");
      }
      result.rawSource=original;
      return result;
    };
  }

  /* Give every review row a searchable, explicit Library picker. */
  function searchLibrary(query){
    const q=norm(query);
    if(!q||typeof db==="undefined"||!Array.isArray(db.ingredients))return [];
    return db.ingredients.filter(item=>{
      if(item.hidden)return false;
      const haystack=ingredientNames(item).concat([norm(item.brand),norm(item.brandName)]).filter(Boolean);
      return haystack.some(value=>value.includes(q));
    }).sort((a,b)=>{
      const aExact=ingredientNames(a).includes(q)?0:1;
      const bExact=ingredientNames(b).includes(q)?0:1;
      return aExact-bExact||clean(a.name).localeCompare(clean(b.name));
    });
  }
  window.rbSmartSearchLibrary=function(index){
    const node=document.querySelector('.smart-review-item [data-smart-search-index="'+index+'"]')?.closest(".rb-smart-library-search");
    if(!node)return;
    const input=node.querySelector("input");
    const results=node.querySelector("select");
    const status=node.querySelector(".rb-smart-search-status");
    const matches=searchLibrary(input.value);
    results.innerHTML='<option value="">เลือกวัตถุดิบจากผลการค้นหา</option>'+
      matches.map(item=>'<option value="lib:'+String(item.id).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'">'+
        escValue(item.name)+(item.brand?" · "+escValue(item.brand):"")+
        (item.type?" · "+escValue(item.type):"")+'</option>').join("");
    results.hidden=false;
    status.textContent=matches.length
      ? "พบ "+matches.length+" รายการใน Library"
      : "ไม่พบรายการนี้ใน Library ลองคำค้นอื่น หรือเลือกเพิ่มใหม่";
  };
  const previousRender=window.renderSmartImportReview;
  if(typeof previousRender==="function"){
    window.renderSmartImportReview=function(){
      previousRender.apply(this,arguments);
      const list=document.getElementById("smartImportReviewList");
      if(!list)return;
      [...list.querySelectorAll(".smart-review-item")].forEach((node,index)=>{
        const item=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients[index]:null;
        // An exact/unique Library match is already resolved. Do not show a search
        // control unless this ingredient genuinely needs the user to find a match.
        if(item&&item.matchId){
          node.querySelector(".rb-smart-library-search")?.remove();
          return;
        }
        if(node.querySelector(".rb-smart-library-search"))return;
        const control=node.querySelector("[data-smart-index]");
        if(!control)return;
        const wrap=document.createElement("div");
        wrap.className="rb-smart-library-search";
        wrap.innerHTML=
          '<div class="rb-smart-search-controls">'+
            '<input type="search" data-smart-search-index="'+index+'" placeholder="ค้นหาใน Library" autocomplete="off">'+
            '<button type="button" class="secondary">ค้นหา</button>'+
          '</div>'+
          '<select hidden aria-label="ผลการค้นหา Library"></select>'+
          '<small class="rb-smart-search-status">ค้นหาชื่อไทย ชื่ออังกฤษ Alias หรือแบรนด์ใน Library ได้</small>';
        const button=wrap.querySelector("button");
        const input=wrap.querySelector("input");
        const results=wrap.querySelector("select");
        const run=()=>window.rbSmartSearchLibrary(index);
        button.addEventListener("click",run);
        input.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();run();}});
        results.addEventListener("change",()=>{
          if(!results.value)return;
          const option=results.selectedOptions[0];
          const libraryId=results.value.slice(4);
          const item=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients[index]:null;
          if(!item||!libraryId)return;
          item.matchId=libraryId;
          item.choice="matched";
          if(control.tagName==="SELECT"){
            let matchedOption=control.querySelector('option[value="matched"]');
            if(!matchedOption){
              matchedOption=new Option("จับคู่จาก Library: "+option.textContent,"matched");
              control.add(matchedOption);
            }
          }
          control.value="matched";
          control.dispatchEvent(new Event("change",{bubbles:true}));
          wrap.remove();
        });
        node.appendChild(wrap);
      });
    };
  }

  /* Do not create a second Library record when an exact name or alias already exists. */
  const previousApply=window.applySmartImportReview;
  if(typeof previousApply==="function"){
    window.applySmartImportReview=function(){
      const list=document.getElementById("smartImportReviewList");
      const controls=list?[...list.querySelectorAll("[data-smart-index]")]:[];
      for(const control of controls){
        if(control.value!=="new")continue;
        const item=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients[Number(control.dataset.smartIndex)]:null;
        if(!item)continue;
        const key=norm(item.name);
        const exact=(db.ingredients||[]).filter(lib=>ingredientNames(lib).includes(key));
        if(exact.length===1){
          control.value="lib:"+exact[0].id;
        }else if(exact.length>1){
          alert('พบวัตถุดิบชื่อ "'+item.name+'" มากกว่าหนึ่งรายการใน Library กรุณาใช้ช่องค้นหาเพื่อเลือกให้ถูกต้องก่อน');
          const search=control.closest(".smart-review-item")?.querySelector("input[type=search]");
          if(search)search.focus();
          return;
        }else if(typeof window.rebelSmartCandidates==="function"){
          const candidates=window.rebelSmartCandidates(item.name)||[];
          if(candidates.length===1)control.value="lib:"+candidates[0].id;
          else if(candidates.length>1){
            alert('พบวัตถุดิบที่อาจตรงกันหลายรายการ กรุณาค้นหาและเลือกจาก Library ก่อน เพื่อป้องกันรายการซ้ำ');
            const search=control.closest(".smart-review-item")?.querySelector("input[type=search]");
            if(search)search.focus();
            return;
          }
        }
      }
      return previousApply.apply(this,arguments);
    };
  }

  /* Never learn an alias already owned by a different Library record. */
  if(typeof window.rebelLearnAlias==="function"){
    const previousLearn=window.rebelLearnAlias;
    window.rebelLearnAlias=function(item,alias){
      const key=norm(alias);
      if(!key||!item)return false;
      const conflict=(db.ingredients||[]).some(other=>
        other!==item&&ingredientNames(other).includes(key)
      );
      if(conflict)return false;
      return previousLearn(item,alias);
    };
  }

  const style=document.createElement("style");
  style.textContent=
    ".rb-smart-library-search{display:grid;gap:7px;margin-top:9px;padding-top:8px;border-top:1px solid #e5e7eb}"+
    ".rb-smart-search-controls{display:flex;gap:7px;align-items:center}"+
    ".rb-smart-search-controls input{min-width:0;flex:1;width:100%;padding:10px 11px;border:1px solid #cbd5e1;border-radius:10px;font:inherit;font-size:14px;background:#fff;color:#17202a}"+
    ".rb-smart-search-controls button{white-space:nowrap;padding:9px 12px}"+
    ".rb-smart-library-search select{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#17202a}"+
    ".rb-smart-search-status{display:block;color:#64748b;font-size:12px;line-height:1.45}";
  document.head.appendChild(style);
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
  const looksLikeMeasuredIngredient=/^(?:add|mix|melt|cream|beat|whisk|fold|pour|place|prepare|heat|bake|cook|stir|sift|blend|ตี|ผสม|ใส่|เท|ร่อน)\s+(?:\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cup|กรัม|มล|ช้อนชา|ช้อนโต๊ะ|ฟอง|pcs?)\b/i;
  // Thai text has no ASCII word boundaries, so Thai method verbs need their
  // own anchored detector instead of being placed inside the English \\b regex.
  const thaiMethodVerb=/^(?:ตี|ผสม|ใส่|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|พักให้|ตีจน|ผสมจน|คนจน|นวดจน|อบจน|แช่จน)/i;  // Catch continuation/result sentences that do not begin with an imperative verb.
  const englishMethodCue=/^(?:(?:once|when|while|until|after|before|as soon as)\b|(?:continue|repeat|allow|leave|let|keep|ensure|make sure|meanwhile|at this point|next|then|finally|gently|carefully|gradually)\b|the (?:mixture|dough|batter|custard|caramel|ganache|cream|meringue|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|until|then|before|after|is|are|has|have|will|can|must|be|becomes|reaches|looks|turns)\b)/i;
  const thaiMethodCue=/^(?:จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|ให้(?:นำ|พัก|ตั้ง|คน|ตี|เท|ใส่|ผสม|ร่อน|อบ|แช่|แบ่ง|ตัก|หยอด|บีบ|โรย)|ส่วนผสม(?:จะ|ต้อง|ควร)|แป้ง(?:จะ|ต้อง|ควร)|เนื้อ(?:จะ|ต้อง|ควร))/i;
  const isMethodLine=line=>{
    const stripped=clean(line).replace(/^(?:\s*(?:[-*•]+|\d+[.)])\s*)+/,"");
    if(/^(?:cream|glaze)$/i.test(stripped))return false;
    return (verb.test(stripped)||thaiMethodVerb.test(stripped)||englishMethodCue.test(stripped)||thaiMethodCue.test(stripped))
      && !looksLikeMeasuredIngredient.test(stripped);
  };
  window.parseSmartRecipeContent=function(raw){
    const original=String(raw||"");
    const result=previous(original)||{};
    const lines=original.replace(/\r/g,"").split("\n");
    const methods=[];
    const methodKeys=new Set();
    let mode="ingredients";
    const add=(line)=>{
      const value=clean(line);
      if(!value)return;
      const k=normalize(value);
      if(!k||methodKeys.has(k))return;
      methodKeys.add(k);
      methods.push(value);
    };
    for(const rawLine of lines){
      const line=clean(rawLine);
      if(!line)continue;
      const stripped=line.replace(/^#{1,6}\s*/,"").replace(/^\s*\d+[.)]\s*/,"").replace(/^[-*•]+\s*/,"").trim();
      const label=stripped.replace(/[:：]\s*$/,"").trim();
      const inline=stripped.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
      if(inline){mode="instructions";add(inline[1]);continue;}
      if(componentHeading.test(stripped)){
        mode=/^\[DECORATION/i.test(stripped)?"instructions":"ingredients";
        continue;
      }
      if(methodHeading.test(label)){mode="instructions";continue;}
      if(ingredientHeading.test(label)){mode="ingredients";continue;}
      if(stopHeading.test(label)){mode="notes";continue;}
      if(mode==="notes")continue;
      if(mode==="instructions"){add(line);continue;}
      if(isMethodLine(stripped)){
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
        // A measured ingredient row must never be discarded because its name
        // is also an action verb (e.g. cream, glaze, or butter).
        if(used!==""&&used!=null&&Number.isFinite(Number(used)))return false;
        // Decoration materials can be named inside a method sentence. Keep
        // those ingredient rows while the complete sentence remains in Method.
        if(/^decoration$/i.test(groupName))return false;
        // Explicit inline Method lines must never become ingredient review rows.
        if([sourceOriginal,sourceText,sourceGroup].some(line=>
          /^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]/i.test(line)))return true;
        // The base parser can split one Thai instruction into several ingredient
        // fragments. Match action verbs on direct source lines, not only exact
        // whole-line keys. Group context remains exact-only to protect ingredients.
        const directSourceLines=[sourceOriginal,sourceText].filter(Boolean);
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
      const existing=String(result.instructions||"").trim();
      const existingKeys=new Set(existing.split("\n").map(normalize).filter(Boolean));
      const missing=methods.filter(line=>!existingKeys.has(normalize(line)));
      result.instructions=[existing,...missing].filter(Boolean).join("\n");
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
      if(item&&item.used!==""&&item.used!=null&&Number.isFinite(Number(item.used)))return false;
      // Decoration rows are real, intentionally unquantified ingredients.
      // Their source sentences often begin with action verbs such as ตกแต่ง,
      // so method recovery must never delete them from the ingredient review.
      if(/^decoration$/i.test(clean(item&&item.groupName)))return false;
      const sources=[item&&item.sourceOriginalText,item&&item.sourceText,item&&item.sourceGroupText];
      return sources.some(source=>source&&isMethod(source));
    };
    result.ingredients=(Array.isArray(result.ingredients)?result.ingredients:[]).filter(item=>!isMethodIngredient(item));
    if(Array.isArray(result.components)){
      result.components.forEach(component=>{
        if(Array.isArray(component.ingredients))component.ingredients=component.ingredients.filter(item=>!isMethodIngredient(item));
      });
    }
    const existing=String(result.instructions||"").trim();
    const existingKeys=new Set(existing.split("\n").map(normalize).filter(Boolean));
    result.instructions=[existing,...methods.filter(line=>!existingKeys.has(normalize(line)))].filter(Boolean).join("\n");
    result.rawSource=original;
    return result;
  };
})();


/* REBEL BAKER 10.5.4 · matched Library rows remain editable until Apply.
   Rebuild the final review control for every row, including automatic matches. */
(function(){
  "use strict";
  const previousRender=window.renderSmartImportReview;
  if(typeof previousRender!=="function")return;
  window.renderSmartImportReview=function(){
    previousRender.apply(this,arguments);
    const list=document.getElementById("smartImportReviewList");
    if(!list||typeof pendingSmartIngredients==="undefined"||typeof db==="undefined")return;
    const rows=[...list.querySelectorAll(".smart-review-item")];
    rows.forEach((row,index)=>{
      const item=pendingSmartIngredients[index];
      if(!item)return;
      row.querySelectorAll("[data-smart-index],.smart-auto-match,.rb-smart-library-search").forEach(node=>node.remove());
      const select=document.createElement("select");
      select.dataset.smartIndex=String(index);
      select.setAttribute("aria-label","เลือกหรือเปลี่ยนวัตถุดิบ Library สำหรับ "+String(item.name||""));
      select.className="rb-smart-match-select";
      const add=(value,label,selected)=>{
        const option=document.createElement("option");
        option.value=value;
        option.textContent=label;
        option.selected=!!selected;
        select.appendChild(option);
      };
      const matched=item.matchId?db.ingredients.find(x=>String(x.id)===String(item.matchId)):null;
      if(matched)add("matched","จับคู่อัตโนมัติ · "+matched.name,true);
      db.ingredients.filter(lib=>!lib.hidden).forEach(lib=>{
        add("lib:"+String(lib.id),"ใช้ "+String(lib.name)+(lib.brand?" · "+lib.brand:""),false);
      });
      add("new","เพิ่มเป็นวัตถุดิบใหม่ใน Library",!matched);
      add("skip","ไม่ใส่รายการนี้",false);
      const status=row.querySelector("small:not(.smart-review-group):not(.smart-review-source):not(.smart-review-choice)");
      if(status&&status.parentNode===row)status.insertAdjacentElement("afterend",select);
      else row.appendChild(select);
    });
  };
  const style=document.createElement("style");
  style.textContent=".rb-smart-match-select{display:block;width:100%;max-width:100%;margin-top:8px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#17202a;font:inherit;font-size:14px}";
  document.head.appendChild(style);
})();

/* REBEL BAKER 10.5.5 · rebuild Method in original source order.
   Preserve component titles when their source contains a method section. */
(function(){
  "use strict";
  const previous=window.parseSmartRecipeContent;
  if(typeof previous!=="function")return;
  const clean=value=>String(value==null?"":value).trim();
  const normalize=value=>clean(value).normalize("NFKC").toLocaleLowerCase()
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"")
    .replace(/[：:]+$/,"").replace(/\s+/g," ").trim();
  const methodHeading=/^(?:method|directions?|instructions?|steps?|step by step instructions?|assembly(?: and finishing)?|วิธีทำ(?:อย่างละเอียด|แบบละเอียด)?|ขั้นตอน(?:การทำ)?|วิธีการทำ)$/i;
  const ingredientHeading=/^(?:ingredients?|ส่วนผสม|วัตถุดิบ|ส่วนประกอบ)$/i;
  const notesHeading=/^(?:notes?|baker'?s notes|tips?|storage(?:\s*&\s*service)?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา|references?|sources?)$/i;
  const componentHeading=/^(?:\[LAYER\s*\d+\s*:\s*.+\]|layer\s*\d+\s*[:：.-]\s*.+|component\s*\d*\s*[:：.-]\s*.+|part\s*\d*\s*[:：.-]\s*.+|day\s*\d+\s*[:：.-]?\s*.+|\[DECORATION\s*&\s*ASSEMBLY\])$/i;
  const thaiAction=/^(?:ตี|ผสม|นวด|ตะล่อม|คน|เท|ร่อน|อบ|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ละลาย|อุ่น|เตรียม|ขึ้นรูป|นำไป|นำเข้า|นำออก|ยกลง|ปั่น|กรอง|ตั้งไฟ|เคาะ|ทา|ทิ้งไว้|คลุม|ห่อ|ตัด|ทยอย|ค่อย\s*ๆ)/;
  const englishAction=/^(?:preheat|pre-heat|combine|cream|whisk|mix|melt|whip|prepare|heat|bake|cook|stir|fold|pour|spread|pipe|add|place|roast|toast|hydrate|emulsify|blend|strain|sieve|beat|knead|ferment|cool|chill|refrigerate|freeze|unmould|unmold|spray|glaze|decorate|assemble|divide|transfer|reserve|set aside|line|grease|sift|simmer|temper|bloom|dissolve|roll|cut|shape|rest|proof|brush|sprinkle|layer|press|drain|rinse|cover|wrap|reduce|fill|insert|finish|serve)\b/i;
  const continuation=/^(?:จากนั้น|ต่อมา|ระหว่างนั้น|เมื่อ|หลังจาก|ก่อน(?:นำ|จะ)?|จน(?:กระทั่ง)?|ค่อย\s*ๆ|ทยอย|once\b|when\b|while\b|until\b|after\b|before\b|continue\b|repeat\b|allow\b|leave\b|let\b|keep\b|ensure\b|meanwhile\b|next\b|then\b|finally\b)/i;
  const englishResult=/^the (?:mixture|dough|batter|custard|caramel|ganache|cream|meringue|syrup|cake|mousse|insert|base|crust|filling|glaze|sponge|pastry)\b.*\b(?:should|until|then|before|after|is|are|has|have|will|can|must|be|becomes|reaches|looks|turns)\b/i;
  const isMethod=line=>{
    const value=clean(line).replace(/^\s*(?:[-*•]+|\d+[.)])\s*/,"");
    if(!value||/^(?:cream|glaze)$/i.test(value))return false;
    return thaiAction.test(value)||englishAction.test(value)||continuation.test(value)||englishResult.test(value)
      ||/(?:อุ่น|ต้ม|เคี่ยว|พัก|แช่|หมัก|อบ|นึ่ง|ตี|ผสม|คน|นวด).*\d+(?:[.,]\d+)?\s*(?:ชั่วโมง|ชม\.?|นาที|น\.?|วัน)/.test(value);
  };
  window.parseSmartRecipeContent=function(raw){
    const source=String(raw||"").replace(/\r/g,"").split("\n");
    const result=previous(raw)||{};
    const ordered=[];
    const seen=new Set();
    let mode="ingredients";
    let pendingComponentTitle="";
    const componentTitle=value=>{
      const text=clean(value);
      const layer=text.match(/^\[LAYER\s*\d+\s*:\s*(.+)\]$/i);
      if(layer)return layer[1].trim();
      if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(text))return "Decoration & Assembly";
      const numbered=text.match(/^\d+[.)]\s+(.+)$/);
      if(numbered)return numbered[1].trim();
      const prefixed=text.match(/^(?:COMPONENT|PART|LAYER|DAY)\s*\d*\s*[:：.-]\s*(.+)$/i);
      if(prefixed)return prefixed[1].trim();
      return "";
    };
    const push=line=>{
      const value=clean(line);
      if(!value)return;
      const key=normalize(value);
      if(!key||seen.has(key))return;
      seen.add(key);
      ordered.push(value);
    };
    const flushComponentTitle=()=>{
      if(pendingComponentTitle){push(pendingComponentTitle);pendingComponentTitle="";}
    };
    for(let sourceIndex=0;sourceIndex<source.length;sourceIndex++){
      const rawLine=source[sourceIndex];
      const line=clean(rawLine);
      if(!line)continue;
      const heading=line.replace(/^#{1,6}\s*/,"").replace(/^\s*[-*•]+\s*/,"").replace(/[:：]\s*$/,"").trim();
      const nextHeading=clean(source[sourceIndex+1]).replace(/^#{1,6}\s*/,"").replace(/^\s*[-*•]+\s*/,"").replace(/[:：]\s*$/,"").trim();
      const numberedComponent=/^\d+[.)]\s+.+$/.test(heading)&&ingredientHeading.test(nextHeading);
      const inline=line.match(/^\s*>>\s*(?:method|directions?|instructions?|วิธีทำ)\s*[:：]\s*(.*)$/i);
      if(inline){flushComponentTitle();mode="method";push(inline[1]);continue;}
      if(methodHeading.test(heading)){flushComponentTitle();mode="method";continue;}
      if(ingredientHeading.test(heading)){mode="ingredients";continue;}
      if(notesHeading.test(heading)){mode="notes";continue;}
      if(componentHeading.test(heading)||numberedComponent){mode="ingredients";pendingComponentTitle=componentTitle(heading);continue;}
      if(mode==="notes")continue;
      if(mode==="method"){push(line);continue;}
      if(isMethod(line)){flushComponentTitle();mode="method";push(line);}
    }
    if(ordered.length)result.instructions=ordered.join("\n");
    result.rawSource=String(raw||"");
    return result;
  };
})();
