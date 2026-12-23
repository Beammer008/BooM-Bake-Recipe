/* REBEL BAKER · Smart Import four-layer pipeline */
(function(){
"use strict";
const clean=v=>String(v==null?"":v).trim();
const norm=v=>clean(v).normalize("NFKC").toLocaleLowerCase().replace(/[‐‑‒–—]/g,"-").replace(/[×✕]/g,"x").replace(/[()[\]{}]/g," ").replace(/[.,;:!?]/g," ").replace(/[^\p{L}\p{M}\p{N}%]+/gu," ").replace(/\s+/g," ").trim();
const metadataKey=/^(?:serves?|servings?|yield|makes|prep(?:aration)?\s*time|cook(?:ing)?\s*time|bake\s*time|total\s*time|rest\s*time|chill\s*time|proof(?:ing)?\s*time|temperature|oven\s*temperature|calories|nutrition|website|source|recipe\s*source|url|reference|author|difficulty|equipment|tools|pan|pan\s*size|tray\s*size|tin\s*size|mold\s*size|batch\s*weight|dough\s*weight|total\s*dough\s*weight|total\s*d[eé]trempe\s*weight|เวลาเตรียม|เวลาอบ|เวลาทำ|เวลาพัก|เวลาแช่เย็น|จำนวนที่|ทำได้|อุณหภูมิ|แคลอรี|โภชนาการ|อุปกรณ์|พิมพ์|ถาด|ที่มา)$/i;
const methodHeading=/^(?:method(?:\s+\d+(?:\s*[-–]\s*\d+)?)?|directions?|instructions?|steps?|preparation|procedure|assembly|final assembly|decoration\s*(?:&|and)\s*assembly|master\s+execution\s+timeline|execution\s+timeline|production\s+timeline|master\s+timeline|ลำดับเวลาการทำงาน|ไทม์ไลน์การทำงาน|วิธีทำ|วิธีการทำ|ขั้นตอน(?:การทำ)?)$/i;
const ingredientHeading=/^(?:ingredients?|ingredient list|วัตถุดิบ|ส่วนผสม|ส่วนประกอบ)$/i;
const phasePartHeading=/^(?:phase|part|component)\s*(?:#?\s*)?(?:\d+|[ivxlcdm]+|[a-z])(?:\s*[:.)–—-]\s*(.*))?$/i;
const categoryHeading=/^(?:for\s+(?:the\s+)?(?:cake|dough|filling|topping|frosting|icing|buttercream|ganache|syrup|sauce|crumble|biscuit|sponge|decoration|assembly|glaze|base|mousse|custard|pastry|praline|crunch|caramel|compote|insert|coating|cream)|(?:cake|dough|filling|topping|frosting|icing|buttercream|ganache|syrup|sauce|crumble|biscuit|sponge|decoration|assembly|glaze|base|mousse|custard|pastry|praline|crunch|caramel|compote|insert|coating)\s*[:：]?)$/i;
const isCategoryHeading=value=>categoryHeading.test(value)||(/^[A-Z][A-Z0-9 &/'()-]{2,55}$/.test(value)&&/[A-Z]/.test(value));
 const notesHeading=/^(?:notes?|tips?|baker'?s notes|storage|references?|sources?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา)$/i;
const promptNoise=/^(?:ห้ามคัดลอก|ให้ทดสอบ|ผ่านแอป|ต้นฉบับ|หมายเหตุ|คำแนะนำ|คำสั่ง|โปรด|กรุณา|copy this|do not copy|please test|test this|source note|instruction|introduction|here is|below is|recipe follows)\b/i;
const methodStart=/^(?:\d+[.)]\s*)?(?:(?:preheat|pre-heat|prepare|mix|combine|whisk|beat|cream|whip|fold|stir|melt|pour|add|heat|warm|boil|emulsify|bake|cook|chill|freeze|refrigerate|blend|knead|sift|strain|spread|pipe|brush|sprinkle|assemble|decorate|divide|transfer|reserve|set aside|line|grease|cool|let|remove|place|cover|wrap|reduce|fill|insert|serve|rest|proof|roll(?:\s+out)?|shape|portion)\b|(?:อุ่นเตา|เตรียม|ผสม|ตี|คน|ละลาย|อุ่น|ร่อน|เท|ใส่|เติม|ตั้งไฟ|อบ|นึ่ง|ต้ม|เคี่ยว|แช่|พัก|แบ่ง|คลึง|พับ|หมัก|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง|ปั่น|กรอง|เคาะ|ทา|คลุม|ห่อ|ตัก|ล้าง|ปอก|หั่น|บด|คั่ว|ทอด|ย่าง|ลวก|นำไป|นำ|จากนั้น|ต่อมา|รีด|ขึ้นรูป|ตัดแบ่ง))/i;
const timedMethod=/\b(?:until|for\s+\d+(?:[.,]\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)|at\s+\d+(?:[.,]\d+)?\s*°\s*[cf])\b|\d+(?:[.,]\d+)?\s*°\s*[cf]|จนเข้ากัน|เป็นเวลา|\bนาที\b|\bองศา\b/i;
function hasMeasuredIngredient(v){const candidate=clean(v).replace(/^\s*(?:[-*•·]+)\s*/,"").replace(/\s*\[[^\]]*\]\s*$/,"").replace(/\s*\([^()]*\)\s*$/,"").trim();return new RegExp("^(?:"+amountPattern+")\\s*(?:"+unitPattern+")?\\s+.+$","i").test(candidate)||new RegExp("^.+\\s+(?:"+amountPattern+")\\s*(?:"+unitPattern+")$","i").test(candidate)||new RegExp("^.+?\\s*(?:::|->|=|:|\\s+x)\\s*(?:"+amountPattern+")\\s*(?:"+unitPattern+")$","i").test(candidate);}
const methodActionAnywhere=/(?:^|[\s,])(?:preheat|prepare|mix|combine|whisk|beat|cream|whip|fold|stir|melt|pour|add|heat|warm|boil|emulsify|bake|cook|chill|freeze|refrigerate|blend|knead|sift|strain|spread|pipe|brush|sprinkle|assemble|decorate|divide|transfer|reserve|line|grease|remove|place|cover|wrap|reduce|fill|insert|rest|proof|roll(?:\s+out)?|shape|portion)\b|(?:รีด|แบ่ง|คลึง|ขึ้นรูป|ตัดแบ่ง|พับ|หมัก|พัก|แช่|อบ|นึ่ง|ต้ม|เคี่ยว|ปาด|เกลี่ย|บีบ|หยอด|โรย|ประกอบ|ตกแต่ง)/i;
const methodSequenceCue=/(?:\b(?:then|and then|before|after|while|once|until|next|finally|meanwhile)\b|แล้ว|จากนั้น|ต่อมา|ก่อน|หลังจาก|ระหว่างนั้น|พักไว้|พักต่อ|จนกระทั่ง)/i;
const methodSubjectClause=/^(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:(?:being|be)\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)(?:\s+(?:and|then)\s+(?:then\s+)?(?:poured|mixed|combined|whisked|beaten|folded|stirred|heated|warmed|boiled|baked|cooked|chilled|blended|kneaded|sifted|strained|spread|piped|brushed|transferred|reduced|filled|rested|proofed|rolled|shaped))?\b/i;
function isSentenceLike(v){return /[.!?\u3002]\s*$/.test(v)||methodSequenceCue.test(v)||timedMethod.test(v)||clean(v).split(/\s+/).length>8;}
function verbNounIngredient(v){return /^(?:cream|warm)\b/i.test(clean(v))&&hasMeasuredIngredient(v)&&!isSentenceLike(v);}
function isMethodSentence(v){return (methodStart.test(v)&&!verbNounIngredient(v))||methodSubjectClause.test(v)||(methodActionAnywhere.test(v)&&methodSequenceCue.test(v))||/^(?:the\s+)?(?:mixture|batter|dough|cream|custard|ganache)\s+(?:is|are|should|must|will)\b/i.test(v)||(v.length>=36&&timedMethod.test(v)&&methodActionAnywhere.test(v)&&!hasMeasuredIngredient(v));}
const prepWords=/^(?:(?:and|&|then|,)\s*)?(?:peeled|mashed|beaten|softened|melted|chopped|diced|sliced|grated|crushed|minced|sifted|drained|rinsed|toasted|roasted|cooled|divided|dried|seeded|room[- ]temperature|at room temperature|ตี(?:ให้เข้ากัน)?|นิ่ม|ละลาย|สับ|หั่นเต๋า|หั่น|บด|ร่อน|เย็น|อุ่น|คั่ว|ปอก|แกะ|ลวก|คุณภาพสูง)(?:\s+(?:(?:and|&|then)\s+)?(?:peeled|mashed|beaten|softened|melted|chopped|diced|sliced|grated|crushed|minced|sifted|drained|rinsed|toasted|roasted|cooled|divided|dried|seeded))*$/i;
const unitMap={g:"g",gram:"g",grams:"g",กรัม:"g",kg:"kg",kilogram:"kg",kilograms:"kg",กิโลกรัม:"kg",ml:"ml",milliliter:"ml",milliliters:"ml",millilitre:"ml",millilitres:"ml",มล:"ml","มล.":"ml",มิลลิลิตร:"ml",l:"L",liter:"L",liters:"L",litre:"L",litres:"L",ลิตร:"L","%":"%",tsp:"tsp",teaspoon:"tsp",teaspoons:"tsp",ช้อนชา:"tsp",tbsp:"tbsp",tablespoon:"tbsp",tablespoons:"tbsp",ช้อนโต๊ะ:"tbsp",cup:"cup",cups:"cup",ถ้วย:"cup",oz:"oz",ounce:"oz",ounces:"oz",lb:"lb",lbs:"lb",pound:"lb",pounds:"lb",pcs:"pcs",pc:"pcs",piece:"pcs",pieces:"pcs",package:"package",packages:"package",pack:"package",packs:"package",packet:"package",packets:"package",each:"pcs",ea:"pcs",egg:"pcs",eggs:"pcs",ฟอง:"pcs",ชิ้น:"pcs",เม็ด:"pcs",ลูก:"pcs",แผ่น:"pcs",แท่ง:"pcs",ฝัก:"pcs"};
const unitPattern=Object.keys(unitMap).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^$()|[\]\\]/g,"\\$&")).join("|");
const amountPattern="\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞]",rangeAmount="(?:\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|[½⅓⅔¼¾⅛⅜⅝⅞])";
const countable=/\b(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|pears?|peaches?|dates?|avocados?|potatoes?|tomatoes?|cloves?|slices?|sheets?|leaves?|sprigs?|sticks?|pieces?|nuts?|cashews?)\b|ไข่|ฟอง|ชิ้น|เม็ด|ลูก|ฝัก/i;
const fractionMap={"½":.5,"⅓":1/3,"⅔":2/3,"¼":.25,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875};
function amountNumber(v){const raw=String(v||""),s=/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)?raw.replace(/,/g,""):raw.replace(/,/g,".");if(fractionMap[s]!=null)return fractionMap[s];if(/^\d+\s+\d+\/\d+$/.test(s)){const p=s.split(/\s+/),f=p[1].split("/");return Number(p[0])+Number(f[0])/Number(f[1]);}if(/^\d+\/\d+$/.test(s)){const p=s.split("/");return Number(p[0])/Number(p[1]);}return Number(s);}
function stripMarkers(v){return clean(v).replace(/^\s*(?:(?:[-*•·]+)|(?:\d+[.)](?=\s|$)))\s*/,"").replace(/^[\"'“”‘’]+\s*/,"").replace(/\s*[\"'“”‘’]+$/,"").trim();}
// Outline labels are structural, not ingredient amounts.
function outlineHeading(raw){
 const v=clean(raw).replace(/^\s*[-*•·]+\s*/,"").replace(/^#{1,6}\s*/,"");
 const m=v.match(/^(?:(?:part|step|phase|component)\s+\d+(?:\.\d+)*|\d+(?:\.\d+)+|\d+[.)])\s*[:：.)–—-]?\s+(.+)$/i);
 if(!m)return null;
 const label=m[1].trim();
 // A decimal followed by a unit is a measured ingredient, not an outline.
 if(new RegExp("^(?:"+unitPattern+")(?=\\s|$|[.,])","i").test(label))return null;
 if(!label||!/[\p{L}]/u.test(label))return null;
 if(new RegExp("^(?:"+amountPattern+")\\s*(?:"+unitPattern+")(?=\\s|$|[.,])","i").test(label))return null;
 return label;
}
const titleCaseSubgroup=/^[A-Z][A-Za-z'’/-]*(?:\s+(?:(?:of|and|the|for|with|in|on|to)|[A-Z][A-Za-z'’/-]*)){1,6}$/;
function isTitleCaseSubgroupHeading(value,nextLine){
const candidate=clean(value).replace(/^#{1,6}\s*/,"").trim();
if(!titleCaseSubgroup.test(candidate)||/(?:^|\s)to taste$/i.test(candidate)||/^(?:a\s+)?pinch(?:\s+of\s+.+)?$/i.test(candidate))return false;
const next=stripMarkers(nextLine||"").replace(/^>\s*/,"").replace(/[:：]\s*$/,"").trim();
if(!next)return false;
const nestedHeading=ingredientHeading.test(next)||methodHeading.test(next)||notesHeading.test(next)||phasePartHeading.test(next)||isCategoryHeading(next)||titleCaseSubgroup.test(next);
if(nestedHeading)return true;
return hasMeasuredIngredient(next)||
  new RegExp("^(?:"+amountPattern+")\\s+(?:ripe\\s+)?(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|pieces?)$","i").test(next);
}
function normalizeDelimitedIngredient(raw){
 const value=stripMarkers(raw),qty="(?:"+amountPattern+")\\s*(?:"+unitPattern+")";
 let match=value.match(new RegExp("^(.+?)\\s*(?:::|->|=|:)\\s*("+qty+"\\b.*)$","i"));
 if(match&&!new RegExp("^(?:"+amountPattern+")\\s*(?:"+unitPattern+")","i").test(match[1].trim()))return clean(match[2]+" "+match[1]);
 match=value.match(new RegExp("^("+qty+")\\s*(?:::|->|=|:)\\s*(.+)$","i"));
 if(match)return clean(match[1]+" "+match[2]);
 return value;
}
function structuralBracketLabel(value){
 const m=clean(value).match(/^(SECTION|GATE|STAGE)\s*(?:#?\d+(?:\.\d+)*)?\s*(?:::|->|=|:|[-–—])?\s*(.*)$/i);
 return m?{kind:m[1].toLowerCase(),label:clean(m[2]||m[1])}:null;
}
function classifyLine(raw,ctx){
ctx=ctx||{};const line=clean(raw),v=stripMarkers(raw),normalized=normalizeDelimitedIngredient(raw);if(!line)return {type:"noise",raw:line,text:"",reason:"blank_line"};
if(/^={3,}(?:.*={3,})?$/.test(v))return {type:"structural_divider",raw:line,text:v,reason:"equals_divider"};
const bracket=v.match(/^\[\s*(.+?)\s*\]$/);if(bracket)return {type:"section_header",raw:line,text:bracket[1].trim(),groupName:bracket[1].trim()};
const heading=v.replace(/^#{1,6}\s*/,"").replace(/[:：]\s*$/,"").trim();
if(ingredientHeading.test(heading))return {type:"section_header",raw:line,text:heading,section:"ingredients",groupName:""};
if(/(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:(?:being|be)\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)\b/i.test(v))return {type:"method",raw:line,text:line};
if(/^(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:being\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)\b/i.test(v))return {type:"method",raw:line,text:line};
const phaseMatch=phasePartHeading.exec(heading);if(phaseMatch)return {type:"section_header",raw:line,text:heading,section:"subgroup",groupName:clean(phaseMatch[1]||heading)};
if(isCategoryHeading(heading))return {type:"section_header",raw:line,text:heading,section:"subgroup",groupName:heading.replace(/[:：]\s*$/,"").trim()};
if(methodHeading.test(heading))return {type:"method",raw:line,text:line,section:"method",heading:true};
if(notesHeading.test(heading)||/^(?:notes?|tips?|baker'?s notes|storage|references?|sources?|หมายเหตุ|เคล็ดลับ|การเก็บรักษา)\s*[:：]/i.test(heading))return {type:"metadata",raw:line,text:line,section:"notes"};
if(/^(?:store\b|keep\b|avoid\b|storage\b|เก็บ|ควรเก็บ|หลีกเลี่ยง|ใช้ภายใน|อายุการเก็บรักษา)/i.test(v))return {type:"metadata",raw:line,text:line,section:"notes"};
 if(/^(?:equipment|tools|อุปกรณ์)$/i.test(heading))return {type:"metadata",raw:line,text:line,section:"metadata"};
if(/^https?:\/\/\S+$/i.test(v)||/^www\.\S+$/i.test(v))return {type:"noise",raw:line,text:v,url:v};
const meta=v.match(/^([^:：]{2,40})\s*[:：]\s*(.+)$/);if(meta&&metadataKey.test(meta[1].trim()))return {type:"metadata",raw:line,text:line,key:meta[1].trim(),value:meta[2].trim()};
if(/^(?:สำหรับ\s*(?:ถาด|พิมพ์|อบ|ทา|ตกแต่ง)|(?:ถาด|พิมพ์)\s*\d+(?:\.\d+)?\s*[x×]\s*\d+)/i.test(v)||/^(?:for\s+(?:an?\s+)?\d+(?:\.\d+)?\s*[x×]\s*\d+.*(?:pan|tin|tray|mold|mould)|(?:pan|tin|tray|mold|mould)\s*(?:size)?\s*[:：])/i.test(v))return {type:"metadata",raw:line,text:line,key:"pan"};
if(promptNoise.test(v)||/^>>\s*(?:source|note|คำแนะนำ)/i.test(v))return {type:"noise",raw:line,text:v};
if(/^(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:being\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)\b/i.test(v))return {type:"method",raw:line,text:line};
if(isMethodSentence(v))return {type:"method",raw:line,text:line};
if(ctx.mode==="method")return {type:"method",raw:line,text:line};
 if(ctx.mode==="notes")return {type:"metadata",raw:line,text:line,section:"notes"};
if((ctx.mode==="ingredients"||ctx.mode==="auto")&&isTitleCaseSubgroupHeading(v,ctx.nextLine))return {type:"section_header",raw:line,text:heading,section:"subgroup",groupName:heading};
const measured=new RegExp("^(?:"+rangeAmount+")\\s*(?:to|[-–])\\s*(?:"+rangeAmount+")\\s*(?:"+unitPattern+")\\s+.+$","i").test(normalized)||new RegExp("^(?:"+amountPattern+")\\s*(?:"+unitPattern+")?\\s+.+$","i").test(normalized)||new RegExp("^.+\\s+(?:"+amountPattern+")\\s*(?:"+unitPattern+")$","i").test(normalized)||new RegExp("^(?:"+amountPattern+")\\s+(?:ripe\\s+)?(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|pieces?)$","i").test(normalized);
if(/^(?:a\s+)?pinch\s+of\s+.+$/i.test(v)||/^(?:หยิบมือ|เล็กน้อย)\s*(?:ของ)?\s*.+/.test(v)||/(?:หยิบมือ|เล็กน้อย)$/.test(v))return {type:"ingredient_candidate",raw:line,text:v,groupName:ctx.groupName||""};
if(measured)return {type:"ingredient_candidate",raw:line,text:v,groupName:ctx.groupName||""};
if(ctx.mode==="ingredients"&&v.length<=80&&/[:：]\s*$/.test(v))return {type:"section_header",raw:line,text:v.replace(/[:：]\s*$/,"").trim(),section:"subgroup",groupName:ctx.groupName||""};
if(ctx.mode==="ingredients"&&v.length<=100&&!/[.!?。]$/.test(v)&&!promptNoise.test(v)&&!/^https?:/i.test(v))return {type:"ingredient_candidate",raw:line,text:v,groupName:ctx.groupName||""};
return {type:"noise",raw:line,text:v};
}
// Keep measured decimal rows and numbered subgroup headings distinct without changing the core classifier.
const classifyLineBase=classifyLine;
function measuredDecimalOrCount(v){const value=stripMarkers(v).replace(/\s*\[[^\]]*\]\s*$/,"").replace(/\s*\([^()]*\)\s*$/,"").trim();return new RegExp("^\\d+\\.\\d+\\s+(?:"+unitPattern+")\\s+.+$","i").test(value)||new RegExp("^\\d+\\.\\d+\\s+(?:eggs?|bananas?|apples?|oranges?|lemons?|limes?|cloves?|slices?|pieces?)$","i").test(value);}
classifyLine=function(raw,ctx){ctx=ctx||{};const line=clean(raw),v=stripMarkers(raw),numbered=v.match(/^\d+(?:\.\d+)+\s+(.+)$/);if(ctx.mode==="method")return {type:"method",raw:line,text:line,section:"method"};const metadataMatch=v.match(/^([^:：]{2,40})\s*[:：]\s*(.+)$/);if(metadataMatch&&metadataKey.test(metadataMatch[1].trim()))return classifyLineBase(raw,ctx);if((ctx.mode==="ingredients"||ctx.mode==="auto")&&numbered&&!measuredDecimalOrCount(v))return {type:"section_header",raw:line,text:numbered[1].trim(),section:"subgroup",groupName:numbered[1].trim()};if((ctx.mode==="ingredients"||ctx.mode==="auto")&&hasMeasuredIngredient(v)){if((methodStart.test(v)&&!verbNounIngredient(v))||methodSubjectClause.test(v))return classifyLineBase(raw,ctx);return {type:"ingredient_candidate",raw:line,text:v,groupName:ctx.groupName||""};}return classifyLineBase(raw,ctx);};
const outlineHeadingBase=outlineHeading;
outlineHeading=function(raw){const v=clean(raw).replace(/^\s*[-*•·]+\s*/,"").replace(/^#{1,6}\s*/,"");if(measuredDecimalOrCount(v))return null;return outlineHeadingBase(raw);};
const ignored=new Set(["ripe","golden","ground","hot","warm","cold","ice","unsalted","salted","softened","melted","room","temperature","coarse","ตี","นิ่ม","ละลาย","สับ","หั่นเต๋า","หั่น","บด","ร่อน","เย็น","อุ่น","คั่ว","ปอก","แกะ","ลวก","คุณภาพสูง","softened","melted","beaten","peeled","chopped","mashed","fresh","large","small","medium","organic","raw","fine","finely","roughly","toasted","roasted","sifted","divided","diced","sliced","grated","crushed","minced"]);
function titleCaseName(v){return clean(v).replace(/(^|[\s/-])([\p{L}])/gu,(_,sep,letter)=>sep+letter.toLocaleUpperCase());}
function singularizeWord(word){const w=String(word||"");if(w.length>4&&w.endsWith("ies"))return w.slice(0,-3)+"y";if(w.length>4&&/(?:ches|shes|xes|zes|oes)$/.test(w))return w.slice(0,-2);if(w.length>3&&w.endsWith("s")&&!/(?:ss|us|is|os)$/.test(w))return w.slice(0,-1);return w;}
function singularizePhrase(value){return norm(value).split(" ").map(singularizeWord).join(" ");}
function coreNameOf(v){return norm(v).split(" ").filter(x=>x&&!ignored.has(x)).map(singularizeWord).join(" ");}
function extractIngredient(raw,groupName){
const original=clean(raw),source=stripMarkers(original);if(!source)return null;let body=source,prep=[],asNeededNote="";
body=body.replace(/\(([^()]*)\)/g,(_,n)=>{prep.push(n.trim());return " ";}).replace(/\[([^\]]*)\]/g,(_,n)=>{prep.push(n.trim());return " ";}).trim();
body=body.replace(new RegExp("^(.+?)\\s*(?:::|->|=|:|\\s+x)\\s*("+amountPattern+")\\s*("+unitPattern+")\\s*$","i"),"$2 $3 $1");
const comma=body.match(/,\s*(.+)$/);if(comma&&prepWords.test(comma[1].trim())){prep.push(comma[1].trim().replace(/^(?:and|&)\s*/i,""));body=body.slice(0,comma.index).trim();}
const trailingPrep=body.match(/\s+((?:peeled|mashed|beaten|softened|melted|chopped|diced|sliced|grated|crushed|minced|sifted|drained|rinsed|toasted|roasted|cooled|divided|dried|seeded)(?:\s+(?:and|&|then)\s+(?:peeled|mashed|beaten|softened|melted|chopped|diced|sliced|grated|crushed|minced|sifted|drained|rinsed|toasted|roasted|cooled|divided|dried|seeded))*)$/i);if(trailingPrep){prep.push(trailingPrep[1]);body=body.slice(0,trailingPrep.index).trim();}
const thaiPrep=body.match(/(ตี(?:ให้เข้ากัน)?|นิ่ม|ละลาย|สับ|หั่นเต๋า|หั่น|บด|ร่อน|เย็น|อุ่น|คั่ว|ปอก|แกะ|ลวก|คุณภาพสูง)$/);if(thaiPrep){prep.push(thaiPrep[1]);body=body.slice(0,-thaiPrep[1].length).trim();}
const purpose=body.match(/\s+(สำหรับ.+)$/);if(purpose){prep.push(purpose[1].trim());body=body.slice(0,purpose.index).trim();}
const asNeeded=body.match(/\s+(ปริมาณตาม.+)$/);if(asNeeded){asNeededNote=asNeeded[1].replace(/^ปริมาณ/,"").trim();body=body.slice(0,asNeeded.index).trim();}
const approximate=body.match(/(?:\s+approximately|\s+approx\.?|\s+about|\s+around|\s+roughly|ประมาณ)$/i);if(approximate)body=body.slice(0,approximate.index).trim();
let quantityNote=asNeededNote,used="",usageUnit="",name="";
const pinch=body.match(/^(?:a\s+)?pinch\s+of\s+(.+)$/i),thaiVague=body.match(/^(หยิบมือ|เล็กน้อย)\s*(?:ของ)?\s*(.+)$/),thaiTail=body.match(/^(.+?)\s+(หยิบมือ|เล็กน้อย)$/);
if(pinch||thaiVague||thaiTail){name=clean((pinch&&pinch[1])||(thaiVague&&thaiVague[2])||(thaiTail&&thaiTail[1])).replace(/[,:;]+$/,"");quantityNote=pinch?(/^a\s+/i.test(body)?"A pinch":"Pinch"):(thaiVague&&thaiVague[1]||thaiTail&&thaiTail[2]);}
else{
const rangeStart=new RegExp("^("+rangeAmount+")\\s*(?:to|[-–])\\s*("+rangeAmount+")\\s*("+unitPattern+")\\s+(.+)$","i").exec(body);
if(rangeStart){used=amountNumber(rangeStart[1]);usageUnit=unitMap[rangeStart[3].toLowerCase()]||"";quantityNote=rangeStart[1]+"–"+rangeStart[2]+" "+rangeStart[3];name=clean(rangeStart[4]);}
else{
const start=new RegExp("^("+amountPattern+")\\s*("+unitPattern+")?\\s+(.+)$","i").exec(body),end=new RegExp("^(.+?)\\s+("+amountPattern+")\\s*("+unitPattern+")$","i").exec(body);
if(start){used=amountNumber(start[1]);usageUnit=unitMap[(start[2]||"").toLowerCase()]||"";name=clean(start[3]);}
else if(end&&end[3]!=="%"){name=clean(end[1]);used=amountNumber(end[2]);usageUnit=unitMap[end[3].toLowerCase()]||"";}
else{const count=new RegExp("^("+amountPattern+")\\s+(.+)$","i").exec(body);if(count&&countable.test(count[2])){used=amountNumber(count[1]);usageUnit="pcs";name=clean(count[2]);}else name=body;}
}
if(used!==""&&(!Number.isFinite(Number(used))||Number(used)<=0))return null;
if(used!==""&&!usageUnit){if(countable.test(name))usageUnit="pcs";else return null;}
}
const beurreNoisettePrep=name.match(/^(เนยจืด|เนย)\s*(เคี่ยวจนเป็นสีน้ำตาล)$/);if(beurreNoisettePrep){name=beurreNoisettePrep[1];prep.unshift(beurreNoisettePrep[2]);}const thaiNamePrep=name.match(/(ตี(?:ให้เข้ากัน)?|นิ่ม|ละลาย|สับ|หั่นเต๋า|หั่น|บด|ร่อน|เย็น|อุ่น|คั่ว|ปอก|แกะ|ลวก|คุณภาพสูง)$/);if(thaiNamePrep){prep.push(thaiNamePrep[1]);name=name.slice(0,-thaiNamePrep[1].length).trim();}
name=clean(name).replace(/^(?:of|the)\s+/i,"").replace(/[,:;]+$/,"");if(!name||name.length>120||/^https?:/i.test(name))return null;name=titleCaseName(name);
return {name,coreName:coreNameOf(name),used,usageUnit:quantityNote&&/^(?:A pinch|Pinch|หยิบมือ|เล็กน้อย)$/i.test(quantityNote)?"":(usageUnit||""),groupName:groupName||"",quantityNote,preparationNote:prep.join("; "),sourceText:original,sourceOriginalText:original};
}
const aliases={"golden caster sugar":"caster sugar","ripe banana":"banana","ripe bananas":"banana","แป้งขนมปัง":"bread flour","น้ำมันมะกอก":"olive oil","เกลือ":"salt","น้ำ":"water","น้ำเปล่า":"water","น้ำอุ่น":"water","hot water":"water","warm water":"water","cold water":"water","อัลมอนด์ป่น":"almond","espresso":"coffee","espresso เข้มข้น":"coffee","น้ำตาลไอซิ่ง":"icing sugar","ไข่ไก่":"egg","แป้งเค้ก":"cake flour","ไข่ขาว":"egg white","เนย":"butter","เนยจืด":"butter","เนยสด":"butter","เนยจืดละลาย":"butter","เนยจืดนิ่ม":"butter","unsalted butter":"butter","salted butter":"butter","butter":"butter","น้ำ":"water","water":"water","เกลือ":"salt","salt":"salt","น้ำตาล":"sugar","sugar":"sugar","cocoa powder":"cocoa powder","ผงโกโก้":"cocoa powder","วิปปิ้งครีม":"whipping cream","วิปครีม":"whipping cream","caster sugar":"caster sugar"};
function categoryKey(v){const k=norm(v).replace(/\s+/g,"_");const map={sugar:"sweeteners",sugars:"sweeteners",sweetener:"sweeteners",fruit:"fruits","fats_oils":"fats_oils","fats_and_oils":"fats_oils","flour_and_starch":"flour_grains",seasonings:"spices_seasonings",spices:"spices_seasonings"};return map[k]||k;}
function categoryOf(v){try{return categoryKey(typeof window.rbIngredientClassify==="function"?window.rbIngredientClassify(v):"");}catch(e){return "";}}
function libraryCategory(x){return categoryKey(x&&(x.systemCategoryId||x.categoryId||x.type||""));}
function displayLibraryName(lib,source){const sourceKey=norm(source);if(sourceKey.includes(norm("อัลมอนด์ป่น")))return lib.nameEn||lib.name||lib.nameTh||"";const thai=/[\u0E00-\u0E7F]/.test(String(source||""))&&!/[A-Za-z]/.test(String(source||""));return thai?(lib.nameTh||lib.name||lib.nameEn||""):(lib.nameEn||lib.name||lib.nameTh||"");}
function matchLibrary(name,library){
const libs=(Array.isArray(library)?library:[]).filter(x=>x&&!x.hidden),source=norm(name),sourceSingular=singularizePhrase(name),core=coreNameOf(name),category=categoryOf(core||name),ranked=[];const resolverIds=new Set();const chocolateChipSource=/\b(?:dark\s+)?chocolate\s+chips?\b/i.test(String(name||""));try{const candidateFn=typeof window.rebelSmartCandidates==="function"?window.rebelSmartCandidates:null;const recognizer=typeof window.recognizeRebelIngredient==="function"?window.recognizeRebelIngredient:null;const inputs=[name,core,sourceSingular];if(recognizer){const recognized=recognizer(name);if(recognized&&recognized.canonical)inputs.push(recognized.canonical);}if(candidateFn)inputs.filter(Boolean).forEach(input=>{const found=candidateFn(input);if(Array.isArray(found))found.forEach(item=>{if(item&&item.id)resolverIds.add(String(item.id));});});}catch(e){}
const canonicalTerms=x=>[x.name,x.nameTh,x.nameEn].filter(Boolean).map(norm);
const aliasTerms=x=>(Array.isArray(x.aliases)?x.aliases:[]).concat(Array.isArray(x.terms)?x.terms:[]).filter(Boolean).map(norm);
libs.forEach(lib=>{
const canonical=canonicalTerms(lib),aliasesForLib=aliasTerms(lib),same=!category||category==="others"||!libraryCategory(lib)||libraryCategory(lib)===category;
const chocolateChipCanonical=canonical.some(term=>singularizePhrase(term)==="chocolate chip"&&!/\bdark\s+chocolate\b/i.test(term));
if(chocolateChipSource&&!chocolateChipCanonical)return;
const chocolateChipScore=canonical.includes("chocolate chips")?102:101;
if(chocolateChipSource&&chocolateChipCanonical&&same)ranked.push({lib,score:chocolateChipScore,reason:"specific_chocolate_chips"});
if(resolverIds.has(String(lib.id))&&same)ranked.push({lib,score:97,reason:"library_resolver"});if((canonical.includes(source)||canonical.some(term=>singularizePhrase(term)===sourceSingular))&&same)ranked.push({lib,score:100,reason:"exact"});
if((aliasesForLib.includes(source)||aliasesForLib.some(term=>singularizePhrase(term)===sourceSingular))&&same)ranked.push({lib,score:94,reason:"library_alias"});
const aliasEntry=Object.entries(aliases).find(([key])=>norm(key)===source||norm(key)===sourceSingular||singularizePhrase(key)===sourceSingular||norm(key)===core);const alias=aliasEntry&&aliasEntry[1];if(alias&&canonical.some(term=>term===norm(alias)||singularizePhrase(term)===singularizePhrase(alias))&&same)ranked.push({lib,score:96,reason:"bilingual_alias"});
const libCore=coreNameOf(lib.nameEn||lib.name||lib.nameTh||"");if(core&&libCore===core&&same)ranked.push({lib,score:92,reason:"normalized_core"});
const st=new Set(core.split(" ").filter(Boolean)),lt=new Set(libCore.split(" ").filter(Boolean)),overlap=st.size?[...st].filter(t=>lt.has(t)).length/st.size:0;
if(st.size&&st.size===lt.size&&overlap===1&&same)ranked.push({lib,score:90,reason:"token_overlap"});
});
const byId=new Map();ranked.forEach(x=>{const id=String(x.lib.id);if(!byId.has(id)||byId.get(id).score<x.score)byId.set(id,x);});
const sorted=[...byId.values()].sort((a,b)=>b.score-a.score);if(!sorted.length)return {match:null,candidates:[],score:0,reason:"unmatched"};
const best=sorted.filter(x=>x.score===sorted[0].score);if(best.length!==1)return {match:null,candidates:sorted.map(x=>x.lib),score:sorted[0].score,reason:"ambiguous"};
return {match:sorted[0].score>=90?sorted[0].lib:null,candidates:sorted.map(x=>x.lib),score:sorted[0].score,reason:sorted[0].reason};
}
const previousParser=window.parseSmartRecipeContent;if(typeof previousParser!=="function")return;
function parserLibraryPool(){
const actual=typeof db!=="undefined"&&Array.isArray(db.ingredients)?db.ingredients:[];
let dictionary=[];try{if(typeof REBEL_INGREDIENT_DICTIONARY!=="undefined"&&Array.isArray(REBEL_INGREDIENT_DICTIONARY))dictionary=REBEL_INGREDIENT_DICTIONARY;else if(Array.isArray(window.REBEL_INGREDIENT_DICTIONARY))dictionary=window.REBEL_INGREDIENT_DICTIONARY;}catch(e){}
const existing=new Set();actual.filter(Boolean).forEach(x=>[x.name,x.nameEn,x.nameTh,...(Array.isArray(x.aliases)?x.aliases:[]),...(Array.isArray(x.terms)?x.terms:[])].map(norm).filter(Boolean).forEach(v=>existing.add(v)));
const fallback=dictionary.filter(x=>x&&x.name&&!existing.has(norm(x.name))).map((x,index)=>Object.assign({},x,{id:x.id||"system:"+norm(x.name)+":"+index,aliases:(Array.isArray(x.aliases)?x.aliases:[]).concat(Array.isArray(x.terms)?x.terms:[])}));
return actual.concat(fallback);
}
function parsePipeline(raw){
const source=String(raw||"");const priorParsing=!!window.rbSmartImportParsing;window.rbSmartImportParsing=true;let base;try{base=previousParser(source)||{};}finally{window.rbSmartImportParsing=priorParsing;}const priorRows=Array.isArray(base.ingredients)?base.ingredients.slice():[],priorComponents=Array.isArray(base.components)?base.components.slice():[],lines=source.replace(/\r/g,"").split("\n");
let mode="auto",group="",seen=false,explicitSectionMode="",firstContentIndex=lines.findIndex(candidate=>clean(candidate));const rows=[],methods=[],metadata={...(base.recipeMetadata||{})},classified=[];
lines.forEach((rawLine,index)=>{
const earlyValue=stripMarkers(rawLine);if(base.recipeName&&norm(earlyValue)===norm(base.recipeName)&&index===firstContentIndex&&earlyValue===earlyValue.toLocaleUpperCase()){classified.push({index,type:"metadata",raw:rawLine,text:earlyValue,section:"recipe_title",reason:"retained_recipe_title"});return;}const earlyBracket=earlyValue.match(/^\[\s*(.+?)\s*\]$/);
if(earlyBracket){const earlyLabel=earlyBracket[1].replace(/[:：]\s*$/,"").trim(),explicit=earlyLabel.match(/^SECTION\s+(I{1,3}|IV|V|[0-9]+)\b\s*:?[\s]*(.*)$/i);if(explicit){const sectionNumber=explicit[1].toUpperCase();mode=sectionNumber==="I"||sectionNumber==="1"?"ingredients":"method";explicitSectionMode=mode;group="";classified.push({index,type:"section_header",raw:rawLine,text:earlyLabel,section:mode,heading:true});if(mode==="method")methods.push(clean(rawLine));return;}if(explicitSectionMode==="method"){const structural=structuralBracketLabel(earlyLabel);classified.push(structural?{index,type:"section_header",raw:rawLine,text:structural.label,section:structural.kind,groupName:"",structuralKind:structural.kind}:{index,type:"method",raw:rawLine,text:rawLine,section:"method"});methods.push(clean(rawLine));return;}}
if(explicitSectionMode==="method"){classified.push({index,type:"method",raw:rawLine,text:rawLine,section:"method"});methods.push(clean(rawLine));return;}
const v=stripMarkers(rawLine),br=v.match(/^\[\s*(.+?)\s*\]$/);
if(base.recipeName&&norm(v)===norm(base.recipeName)&&!isTitleCaseSubgroupHeading(v,lines.slice(index+1).find(candidate=>clean(candidate)))){classified.push({index,type:"metadata",raw:rawLine,text:v,section:"recipe_title",reason:"retained_recipe_title"});return;}
if(/^={3,}(?:.*={3,})?$/.test(v)){classified.push({index,type:"structural_divider",raw:rawLine,text:v,reason:"equals_divider"});return;}
if(br){const rawLabel=br[1].replace(/[:：]\s*$/,"").trim(),structural=structuralBracketLabel(rawLabel),label=structural?structural.label:rawLabel,metadataHeader=/^(?:equipment|tools|อุปกรณ์)$/i.test(label);group=ingredientHeading.test(label)||notesHeading.test(label)||methodHeading.test(label)||metadataHeader?"":label;mode=ingredientHeading.test(label)||/ส่วนผสม/i.test(label)?"ingredients":methodHeading.test(label)?"method":notesHeading.test(label)?"notes":metadataHeader?"metadata":"ingredients";classified.push({index,...(structural?{type:"section_header",raw:rawLine,text:label,section:structural.kind,groupName:group,structuralKind:structural.kind}:mode==="method"?{type:"method",raw:rawLine,text:rawLine,section:"method",heading:true}:metadataHeader?{type:"metadata",raw:rawLine,text:rawLine,section:"metadata"}:classifyLine(rawLine,{mode,groupName:group}))});return;}
const heading=v.replace(/^#{1,6}\s*/,"").replace(/[:：]\s*$/,"").trim();
const outline=outlineHeading(rawLine);
 if(outline&&mode!=="method"){
   group=outline;mode="ingredients";seen=true;
   classified.push({index,type:"section_header",raw:rawLine,text:heading,section:"subgroup",groupName:group});return;
 }
 if(ingredientHeading.test(heading)){mode="ingredients";group="";seen=true;classified.push({index,...classifyLine(rawLine,{mode,groupName:group})});return;}
if(/(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:(?:being|be)\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)\b/i.test(v)){mode="method";group="";methods.push(clean(rawLine));classified.push({index,type:"method",raw:rawLine,text:rawLine,section:"method"});return;}
const phasePart=phasePartHeading.exec(heading);if(phasePart){group=clean(phasePart[1]||heading);mode="ingredients";seen=true;classified.push({index,type:"section_header",raw:rawLine,text:heading,section:"subgroup",groupName:group});return;}
if(methodHeading.test(heading)){mode="method";group="";classified.push({index,...classifyLine(rawLine,{mode,groupName:group})});return;}
 if(notesHeading.test(heading)){mode="notes";group="";classified.push({index,...classifyLine(rawLine,{mode,groupName:group})});return;}
const nestedIngredientHeading=/^(?:egg yolks?|egg whites?)$/i.test(heading);if(nestedIngredientHeading){classified.push({index,type:"section_header",raw:rawLine,text:heading,section:"subgroup",groupName:group});return;}const priorComponent=priorComponents.find(component=>norm(component.title)===norm(heading));if(priorComponent){group=clean(priorComponent.title);mode="ingredients";classified.push({index,type:"section_header",raw:rawLine,text:heading,groupName:group});return;}
const nextRawLine=lines.slice(index+1).find(candidate=>clean(candidate))||"";
const implicitMethod=/^(?:the\s+)?(?:dough|mixture|batter|cream|custard|ganache|filling|syrup|sauce|meringue|whipped\s+cream)\s+(?:is|are|was|were|should|must|will|has\s+been|have\s+been)\s+(?:(?:being|be)\s+)?(?:mixed|combined|whisked|beaten|creamed|whipped|folded|stirred|melted|heated|warmed|boiled|emulsified|baked|cooked|chilled|frozen|refrigerated|blended|kneaded|sifted|strained|spread|piped|brushed|assembled|decorated|divided|transferred|reduced|filled|rested|proofed|rolled|shaped|portioned)\b/i.test(v);
if(implicitMethod){classified.push({index,type:"method",raw:rawLine,text:rawLine,section:"method"});methods.push(clean(rawLine));mode="method";group="";return;}
const item=classifyLine(rawLine,{mode,groupName:group,nextLine:nextRawLine});classified.push({index,...item});
if(item.type==="section_header"){if(item.section==="subgroup"&&mode==="auto")mode="ingredients";group=clean(item.groupName||item.text||"");if(ingredientHeading.test(heading))group="";return;}
if(item.type==="metadata"&&item.section==="metadata"){group="";return;}
if(item.type==="metadata"&&item.section==="notes"){mode="notes";group="";return;}
 if(item.type==="metadata"&&item.key){metadata[norm(item.key).replace(/\s+/g,"_")]=item.value;if(/^(?:serves?|servings?|yield|makes|จำนวนที่|ทำได้)$/i.test(item.key)){const yieldMatch=String(item.value||"").replace(/^(?:approximately|about|around|roughly|ประมาณ)\s*/i,"").match(/^\d+(?:\s*[-–ถึง]\s*\d+)?/);const normalizedYield=yieldMatch?yieldMatch[0].replace(/\s+/g,""):item.value;base.yieldValue=base.yieldValue||normalizedYield;base.servings=base.servings||base.yieldValue;}if(/^prep/i.test(item.key))base.prepTime=item.value;if(/^(?:cook|bake)/i.test(item.key))base.cookTime=item.value;if(/^total/i.test(item.key))base.totalTime=item.value;if(/^website|^source|^url|^reference/i.test(item.key)&&/^(?:https?:\/\/|www\.)/i.test(item.value))base.website=base.website||item.value;}
if(item.type==="method"){methods.push(clean(rawLine));mode="method";return;}
if(item.type==="ingredient_candidate"){
const nestedLine=rawLine.trim().replace(/^[-*•]\s*/,"").match(/^([^()]+?)\s*\((.*)\)\s*$/);
if(nestedLine&&/\d/.test(nestedLine[2])&&/[+&]/.test(nestedLine[2])){
const nestedRows=priorRows.filter(old=>norm(old.subRecipeName)===norm(nestedLine[1])&&Number(old.used)>0);
if(nestedRows.length>=2){
nestedRows.forEach(old=>{const copy=Object.assign({},old);copy.groupName=group||copy.groupName||"";copy.sourceGroupText=rawLine.trim();copy.sourceOriginalText=rawLine.trim();copy.sourceText=rawLine.trim();copy.coreName=coreNameOf(copy.name);rows.push(copy);});
seen=true;return;
}
}
const groupedRows=priorRows.filter(old=>{
const groupedSource=old.sourceGroupText||old.sourceOriginalText||"";
return !!groupedSource&&norm(groupedSource)===norm(rawLine);
});
const oneOf=groupedRows.some(old=>old.choiceType==="one-of"||(Array.isArray(old.alternativeDetails)&&old.alternativeDetails.length>1)||(Array.isArray(old.alternatives)&&old.alternatives.length>1));
const nestedCompound=/\([^)]*\d[^)]*(?:[+&]|\band\b|และ)[^)]*\)/i.test(rawLine);
const connector=/[+&]/.test(rawLine)||groupedRows.some(old=>!!old.sourceConnectorBefore);
const priorSpecial=(oneOf||nestedCompound||connector)?groupedRows:[];
if(priorSpecial.length){
priorSpecial.forEach(old=>{const copy=Object.assign({},old);copy.groupName=group||copy.groupName||copy.subRecipeName||"";copy.coreName=coreNameOf(copy.name);rows.push(copy);});
seen=true;return;
}
const compoundParts=rawLine.trim().replace(/^[-*•]\s*/,"").split(/\s+\+\s+/);
if(compoundParts.length>1){
const splitRows=compoundParts.map(part=>extractIngredient(normalizeDelimitedIngredient(part),group));
if(splitRows.every(part=>part&&part.used!==""&&part.usageUnit)){
splitRows.forEach((part,index)=>{
const sourcePart=compoundParts[index].trim();part.sourceText=sourcePart;part.sourceOriginalText=sourcePart;part.sourceGroupText=rawLine.trim();part.sourceConnectorBefore=index?"+":"";
const resolvedPart=matchLibrary(part.name,parserLibraryPool());
if(resolvedPart.match){part.name=displayLibraryName(resolvedPart.match,part.name);part.coreName=coreNameOf(part.name);part.categoryId=resolvedPart.match.categoryId||resolvedPart.match.systemCategoryId||resolvedPart.match.type||part.categoryId||"";}
rows.push(part);
});
seen=true;return;
}
}
const parsed=extractIngredient(normalizeDelimitedIngredient(rawLine),group);if(parsed){parsed.sourceText=rawLine;parsed.sourceOriginalText=rawLine;const sourceIngredientName=parsed.name;
const prior=priorRows.find(old=>[old.sourceOriginalText,old.sourceText,old.sourceGroupText].filter(Boolean).some(value=>norm(value)===norm(rawLine)))||priorRows.find(old=>{const legacyName=old.originalName||old.name;return !!legacyName&&norm(legacyName)===norm(parsed.name)&&Number(old.used)===Number(parsed.used)&&norm(old.usageUnit||"")===norm(parsed.usageUnit||"")&&(!group||norm(old.groupName||old.subRecipeName||"")===norm(group));});
if(prior){
if(!parsed.groupName){const priorGroup=prior.groupName||prior.subRecipeName||"";parsed.groupName=/^(?:equipment|tools|อุปกรณ์)$/i.test(priorGroup)?"":priorGroup;}
if(prior.subRecipeName)parsed.subRecipeName=prior.subRecipeName;
if(prior.originalName)parsed.originalName=prior.originalName;
if(prior.suggestedBrand)parsed.suggestedBrand=prior.suggestedBrand;
if(Array.isArray(prior.suggestedAliases)&&prior.suggestedAliases.length)parsed.suggestedAliases=prior.suggestedAliases.slice();
if(prior.categoryId)parsed.categoryId=prior.categoryId;
if(prior.name&&(prior.suggestedBrand||(prior.suggestedAliases&&prior.suggestedAliases.length)||(prior.originalName&&norm(prior.name)!==norm(parsed.name))))parsed.name=prior.name;
parsed.coreName=coreNameOf(parsed.name);
}
const library=parserLibraryPool(),legacyDisplay=({"อัลมอนด์ป่น":"Almond Flour","ผงอัลมอนด์":"Almond Flour","ground almond":"Almond Flour","ground almonds":"Almond Flour","almond flour":"Almond Flour","almond meal":"Almond Flour","espresso":"Coffee","espresso เข้มข้น":"Coffee"})[norm(sourceIngredientName)]||"";const resolved=matchLibrary(sourceIngredientName||parsed.originalName||parsed.name,library);if(resolved.match){parsed.name=displayLibraryName(resolved.match,sourceIngredientName);parsed.coreName=coreNameOf(parsed.name);parsed.categoryId=resolved.match.categoryId||resolved.match.systemCategoryId||resolved.match.type||parsed.categoryId||"";}else if(legacyDisplay){parsed.name=legacyDisplay;parsed.coreName=coreNameOf(parsed.name);}
rows.push(parsed);seen=true;
}
}
});
// Lossless per-line accounting: every source line is retained, routed, structurally skipped, or explicitly reported.
 const candidateLines=classified.filter(item=>item.type==="ingredient_candidate");
 const rowsForLine=item=>rows.filter(row=>[row.sourceOriginalText,row.sourceText,row.sourceGroupText].some(source=>source&&norm(source)===norm(item.raw)));
 const missingCandidates=candidateLines.filter(item=>rowsForLine(item).length===0);
 const plusLines=candidateLines.filter(item=>/\s+\+\s+/.test(item.raw));
 const splitPlusRows=plusLines.reduce((sum,item)=>sum+rowsForLine(item).length,0);
 const structuralHeaders=classified.filter(item=>item.type==="section_header"||item.type==="structural_divider");
 const skippedLines=classified.filter(item=>["noise","metadata","method"].includes(item.type)).map(item=>({line:item.index+1,raw:item.raw,reason:item.reason||(item.type==="method"?"routed_to_instructions":item.type==="metadata"?"routed_to_metadata":"unclassified_or_prompt_noise"),type:item.type}));
 const droppedLines=missingCandidates.map(item=>({line:item.index+1,raw:item.raw,reason:"candidate_not_converted_to_draft_item"})).concat(skippedLines.filter(item=>item.type==="noise"));
 const splitSourceLines=plusLines.filter(item=>rowsForLine(item).length>1).map(item=>({line:item.index+1,raw:item.raw,reason:"split_into_independent_plus_rows",draftItems:rowsForLine(item).length}));
 const mergedLines=[];
 const measuredSources=candidateLines.filter(item=>hasMeasuredIngredient(normalizeDelimitedIngredient(item.raw)));
 base.smartImportDiagnostics={rawLines:lines.length,headersGatesStagesSkipped:structuralHeaders.length,headerLines:structuralHeaders.map(item=>({line:item.index+1,raw:item.raw,kind:item.structuralKind||item.section||item.type})),candidateIngredientLines:candidateLines.length,splitPlusRows,splitSourceLineCount:splitSourceLines.length,splitSourceLines,droppedLineCount:droppedLines.length,droppedLines,mergedLineCount:mergedLines.length,mergedLines,finalDraftItems:rows.length,measuredSourceLines:measuredSources.length,missingMeasuredLines:missingCandidates.map(item=>({index:item.index+1,raw:item.raw,reason:"candidate_not_converted_to_draft_item"})),skippedLines};
 base.recipeMetadata=metadata;base.ingredients=rows;
if(Array.isArray(base.components)){const activeGroups=new Set(rows.map(item=>norm(item.groupName)).filter(Boolean));base.components=base.components.filter(c=>activeGroups.has(norm(c.title)));base.components.forEach(c=>{c.ingredients=[];});rows.forEach(item=>{if(!item.groupName)return;let c=base.components.find(x=>norm(x.title)===norm(item.groupName));if(!c){c={title:item.groupName,ingredients:[],instructions:[]};base.components.push(c);}c.ingredients.push(item);});}
{const ingredientSources=new Set(rows.map(item=>norm(item.sourceOriginalText||item.sourceText||"")).filter(Boolean));if(typeof base.instructions==="string"&&base.instructions)base.instructions=base.instructions.split(/\r?\n/).filter(line=>!ingredientSources.has(norm(line))).join("\n");}
if(methods.length){const old=String(base.instructions||"").split(/\r?\n/).map(clean).filter(Boolean),all=[...old,...methods].filter((x,i,a)=>a.findIndex(y=>norm(y)===norm(x))===i);base.instructions=all.join("\n");}
base.rawSource=source;base.pipeline={layers:4,classifiedLines:classified};return base;
}
window.rbSmartImportClassifyLine=classifyLine;window.rbSmartImportExtractIngredient=extractIngredient;window.rbSmartImportMatchLibrary=matchLibrary;window.rbSmartImportPipeline={classifyLine,extractIngredient,matchLibrary,coreNameOf,parse:parsePipeline};
window.parseSmartRecipeContent=parsePipeline;if(typeof parseSmartRecipeContent==="function")parseSmartRecipeContent=parsePipeline;
const oldImport=window.importSmartIngredients||(typeof importSmartIngredients==="function"?importSmartIngredients:null);
if(oldImport){const wrapped=function(){const hiddenSnapshot=new Set(typeof db!=="undefined"&&Array.isArray(db.ingredients)?db.ingredients.filter(x=>x&&x.hidden).map(x=>String(x.id)):[]);const previousFlag=!!window.rbSmartImportParsing;window.rbSmartImportParsing=true;try{let result=oldImport.apply(this,arguments);let hiddenRestored=false;if(typeof db!=="undefined"&&Array.isArray(db.ingredients))db.ingredients.forEach(x=>{if(x&&hiddenSnapshot.has(String(x.id))&&!x.hidden){x.hidden=true;hiddenRestored=true;}});if(hiddenRestored&&typeof persist==="function")persist();const pending=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients:window.pendingSmartIngredients;if(!Array.isArray(pending))return result;pending.forEach(item=>{if(item.choiceType==="one-of"||(Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length>1)){item.matchId="";item.choice="recipe";item.coreName=item.coreName||coreNameOf(item.name);return;}const recognition=typeof window.recognizeRebelIngredient==="function"?window.recognizeRebelIngredient(item.originalName||item.sourceOriginalText||item.sourceText||item.name):null;if(recognition&&recognition.brand&&!item.suggestedBrand)item.suggestedBrand=recognition.brand;if(recognition&&Array.isArray(recognition.aliases)&&recognition.aliases.length&&!item.suggestedAliases)item.suggestedAliases=recognition.aliases;const resolved=matchLibrary(item.name||item.originalName||item.coreName||item.sourceOriginalText||item.sourceText,typeof db!=="undefined"?db.ingredients:[]);item.matchId=resolved.match?resolved.match.id:"";if(resolved.match)item.categoryId=resolved.match.categoryId||resolved.match.systemCategoryId||item.categoryId||"";item.choice=resolved.match?"matched":"recipe";item.candidateIds=resolved.candidates.map(x=>x.id);item.matchScore=resolved.score;item.matchReason=resolved.reason;item.coreName=item.coreName||coreNameOf(item.name);});if(typeof renderSmartImportReview==="function")renderSmartImportReview();return result;}finally{window.rbSmartImportParsing=previousFlag;}};window.importSmartIngredients=wrapped;if(typeof importSmartIngredients==="function")importSmartIngredients=wrapped;}
function appendText(parent,tag,className,value){const node=document.createElement(tag);if(className)node.className=className;node.textContent=String(value==null?"":value);parent.appendChild(node);return node;}
function renderPipelineReview(){
const list=document.getElementById("smartImportReviewList");if(!list)return;const pending=typeof pendingSmartIngredients!=="undefined"?pendingSmartIngredients:[];list.replaceChildren();
pending.forEach((item,index)=>{
const card=document.createElement("div");card.className="smart-review-item";card.dataset.smartReviewIndex=String(index);
[item.groupName,item.subRecipeName].filter(Boolean).forEach(v=>{const n=document.createElement("small");n.className="smart-review-group";n.textContent=v;card.appendChild(n);});
const name=document.createElement("b");name.textContent=item.name||"";card.appendChild(name);
const source=item.sourceGroupText||item.sourceOriginalText||item.sourceText;if(source){const n=document.createElement("small");n.className="smart-review-source";n.textContent="ต้นฉบับ: "+source;card.appendChild(n);}
if(item.preparationNote){const n=document.createElement("small");n.className="smart-review-prep";n.textContent=item.preparationNote;card.appendChild(n);}
const matched=item.matchId&&(typeof db!=="undefined"?db.ingredients:[]).find(x=>String(x.id)===String(item.matchId)&&!x.hidden);
const qty=item.quantityNote||(Number(item.used)>0?item.used+" "+(item.usageUnit||""):"ยังไม่ระบุปริมาณ");
const q=document.createElement("small");q.className="smart-review-quantity";q.textContent=qty+" · "+(matched?"พบชื่อหลักใน Library":"รอตรวจสอบใน Library");card.appendChild(q);
const select=document.createElement("select");select.dataset.smartIndex=String(index);
if(item.choiceType==="one-of"&&Array.isArray(item.alternativeDetails)&&item.alternativeDetails.length>1){select.add(new Option("เก็บตัวเลือกทั้งหมดไว้ในสูตร","recipe",true,true));item.alternativeDetails.forEach((d,i)=>{select.add(new Option("เลือก "+(d.source||d.name||("ตัวเลือก "+(i+1))),"alternative:"+i));(d.candidateIds||[]).forEach(id=>{const lib=db.ingredients.find(x=>String(x.id)===String(id)&&!x.hidden);if(lib)select.add(new Option("ใช้ "+(lib.nameEn||lib.name||lib.nameTh||""),"alternative-lib:"+i+":"+lib.id));});if(!d.ingredientId)select.add(new Option("เพิ่ม "+(d.name||d.source)+" เข้า Library","alternative-new:"+i));});}
else{select.add(new Option(matched?displayLibraryName(matched,item.name):"ใช้เฉพาะสูตรนี้ · รอตรวจสอบ",matched?"matched":"recipe",true,true));const cat=categoryKey(item.categoryId||(matched&&(matched.categoryId||matched.type))||categoryOf(item.coreName||item.name)),pool=(typeof db!=="undefined"?db.ingredients:[]).filter(lib=>{const libCat=categoryKey(lib.categoryId||lib.type);return !lib.hidden&&(!cat||cat==="others"||!libCat||libCat===cat);});if(matched)pool.forEach(lib=>{if(String(lib.id)!==String(matched.id))select.add(new Option(lib.nameEn||lib.name||lib.nameTh||"","lib:"+lib.id));});select.add(new Option("เพิ่มเข้า My Ingredients","create"));}
if(!matched&&item.choiceType!=="one-of"){const search=document.createElement("input");search.type="search";search.className="rb-smart-library-search";search.autocomplete="off";search.placeholder="ค้นหาใน Library หมวดนี้...";search.setAttribute("aria-label","ค้นหาวัตถุดิบในหมวดเดียวกัน");if(typeof window.rbSmartFilterLibraryOptions==="function")search.addEventListener("input",()=>window.rbSmartFilterLibraryOptions(search));card.appendChild(search);}
select.add(new Option("ข้ามรายการนี้ / Ignore","skip"));card.appendChild(select);
const skip=document.createElement("button");skip.type="button";skip.className="rb-smart-skip";skip.textContent="ข้ามรายการ";skip.setAttribute("aria-pressed","false");let choiceBeforeSkip=select.value;skip.addEventListener("click",()=>{const skipped=select.value!=="skip";if(skipped){choiceBeforeSkip=select.value;select.value="skip";}else select.value=choiceBeforeSkip;card.classList.toggle("is-skipped",skipped);skip.textContent=skipped?"ยกเลิกการข้าม":"ข้ามรายการ";skip.setAttribute("aria-pressed",String(skipped));});card.appendChild(skip);list.appendChild(card);
});
const preview=document.getElementById("smartImportContentPreview");if(preview){const c=typeof pendingSmartRecipeContent!=="undefined"?(pendingSmartRecipeContent||{}):{};preview.replaceChildren();if(c.recipeName)appendText(preview,"b","",c.recipeName);for(const [label,value] of [["Original recipe / Credit",c.sourceCredit],["Composition overview",c.composition],["วิธีทำที่อ่านได้",c.instructions],["หมายเหตุ",c.notes],["Production Details",c.productionDetails]])if(value){const section=document.createElement("div");appendText(section,"strong","",label);appendText(section,"p","",value);preview.appendChild(section);}if(!preview.childNodes.length)appendText(preview,"small","","ไม่มีวิธีทำหรือหมายเหตุในข้อความที่นำเข้า");preview.hidden=false;}
}
window.renderSmartImportReview=renderPipelineReview;if(typeof renderSmartImportReview==="function")renderSmartImportReview=renderPipelineReview;
})();