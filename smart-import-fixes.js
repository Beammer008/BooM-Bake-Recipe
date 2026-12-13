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
          lineGroups[index]=active;
          return;
        }
        if(/^\[DECORATION\s*&\s*ASSEMBLY\]$/i.test(value)){
          active="Decoration & Assembly";
          inAssembly=true;
          ensure(active);
          lineGroups[index]=active;
          return;
        }
        lineGroups[index]=active;
        const method=value.match(/^>>\s*(?:วิธีทำ|method|directions?|instructions?)\s*[:：]\s*(.*)$/i);
        if(method&&active){
          ensure(active).methods.push(method[1].trim());
          return;
        }
        if(inAssembly&&/^[-*•]\s*/.test(value)){
          ensure(active).methods.push(value.replace(/^[-*•]\s*/,""));
        }
      });
      function sourceFor(item){
        return [item.sourceOriginalText,item.sourceText,item.sourceGroupText]
          .map(value=>norm(String(value||"").replace(/^[-*•]\s*/,""))).filter(Boolean);
      }
      (result.ingredients||[]).forEach(item=>{
        const sources=sourceFor(item);
        let found=-1;
        for(let i=0;i<lines.length;i++){
          const line=norm(lines[i].replace(/^[-*•]\s*/,""));
          if(line&&sources.some(source=>source===line||source.includes(line)||line.includes(source))){
            found=i;
            if(lineGroups[i])break;
          }
        }
        const group=found>=0?lineGroups[found]:"";
        if(group){
          item.groupName=group==="Decoration & Assembly"?"Decoration":group;
          const section=ensure(group);
          if(!section.ingredients.includes(item))section.ingredients.push(item);
        }
      });
      const existing=Array.isArray(result.components)?result.components:[];
      sections.forEach(section=>{
        const existingSection=existing.find(item=>norm(item.title)===norm(section.title));
        if(existingSection){
          existingSection.ingredients=section.ingredients;
          existingSection.instructions=section.methods.slice();
        }else{
          existing.push({title:section.title,ingredients:section.ingredients,instructions:section.methods.slice()});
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
        if(node.querySelector(".rb-smart-library-search"))return;
        const control=node.querySelector("[data-smart-index]");
        if(!control)return;
        const wrap=document.createElement("div");
        wrap.className="rb-smart-library-search";
        wrap.innerHTML=
          '<div class="rb-smart-search-controls">'+
            '<input type="search" data-smart-search-index="'+index+'" placeholder="ค้นหาใน Library เช่น Almond" autocomplete="off">'+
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
          wrap.querySelector(".rb-smart-search-status").textContent="เลือกแล้ว: "+option.textContent;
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