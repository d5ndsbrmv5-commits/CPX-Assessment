"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const engine=window.CPXCalculator,form=$("clinical-form");
 const keys=Object.keys(engine.NUMBERS),options=Object.keys(engine.OPTIONS);
 const node=(tag,cls,text)=>{
  const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;
 };
 const fmt=engine.fmt,valid=Number.isFinite;
 const cards={};
 function read(){
  const raw={};for(const k of [...keys,...options])raw[k]=$(k).value;return raw;
 }
 function init(){
  const state=engine.calculate({});
  for(const r of state.results){
   const card=node("article","result-card");
   const label=node("div","result-label",r.label),value=node("div","result-value","—"),unit=node("div","result-unit",r.unit),detail=node("div","result-detail");
   value.id="result-"+r.key;card.append(label,value,unit,detail);$(r.group+"-results").append(card);
   cards[r.key]={value,unit,detail};
  }
 }
 function updateRefs(state){
  const peak=state.refPeak,at=state.refAT;
  $("ref-peak-display").textContent=fmt(peak,1);$("ref-at-display").textContent=fmt(at,1);
  const sources=[...new Set([state.refPeakSource,state.refATSource].filter(Boolean))];
  $("ref-source").textContent=sources.length?sources.map(v=>v.includes("装置")?"装置基準":"JCS基準").join(" / "):"未算出";
 }
 function update(){
  const s=engine.calculate(read());updateRefs(s);
  for(const [key,error] of Object.entries(s.errors)){
   $(key+"-error").textContent=error;$(key).setAttribute("aria-invalid",error?"true":"false");
  }
  let count=0;
  for(const r of s.results){
   const c=cards[r.key],display=valid(r.value);
   if(display)count++;
   c.value.textContent=fmt(r.value,r.digits);
   c.value.classList.toggle("missing",!display);c.unit.textContent=r.unit;c.detail.textContent=r.detail;
  }
  $("result-count").textContent=count+" 項目";
  const warnings=[...s.warnings];
  if(Object.values(s.errors).some(Boolean))warnings.unshift("不整合・範囲外の入力は該当する計算から除外しました。入力欄を確認してください。");
  $("warnings").replaceChildren(...warnings.map(t=>node("p","",t)));
  const evaluations=$("eval-list");
  if(!s.evals.length)evaluations.replaceChildren(node("p","empty-state","測定値を入力すると、評価所見が表示されます。"));
  else{
   const groups=new Map();
   for(const e of s.evals){
    if(!groups.has(e.group))groups.set(e.group,[]);
    groups.get(e.group).push(e);
   }
   evaluations.replaceChildren(...Array.from(groups,([group,items])=>{
    const section=node("div","eval-group");
    section.append(node("h3","eval-group-label",group));
    for(const e of items){
     const box=node("div","eval-card "+e.tone);box.append(node("strong","",e.title),node("p","",e.body));section.append(box);
    }
    return section;
   }));
  }
  $("chart-text").textContent=report(s);
  $("narrative-text").textContent=engine.narrativeReport(s);
 }
 function report(s){
  const v=s.values,o=s.options,R=Object.fromEntries(s.results.map(r=>[r.key,r]));
  const chunks=[];
  function line(key,unit="",label="",digits=null){
   const value=v[key];return valid(value)?(label||engine.NUMBERS[key].label)+"："+(digits===null?String(value):fmt(value,digits))+(unit?" "+unit:""):null;
  }
  function option(key,label){return o[key]?(label||key)+"："+engine.OPTIONS[key][o[key]]:null;}
  function result(key){
   const r=R[key];return valid(r.value)?r.label+"："+fmt(r.value,r.digits)+(r.unit?" "+r.unit:""):null;
  }
  function group(label,ls){ls=ls.filter(Boolean);if(ls.length)chunks.push("【"+label+"】\n"+ls.join("\n"))}
  const unit=engine.OPTIONS.unit[o.unit];
  const hasMeasurements=keys.some(k=>valid(v[k]))||["atStatus","pulsePattern","eov","ecg","stop"].some(k=>o[k]);
  if(!hasMeasurements)return "測定値を入力してください。";
  group("基本・負荷条件",[line("age","歳"),option("sex","性別"),line("height","cm"),line("weight","kg"),option("modality","負荷方式"),option("context","評価対象"),line("ramp","W/min"),line("duration","分")]);
  const peakExtra=o.unit!=="mlkg"&&valid(s.peak.relative)?"Peak VO₂（体重補正）："+fmt(s.peak.relative,1)+" mL/kg/min":null;
  const atExtra=o.unit!=="mlkg"&&valid(s.at.relative)?"AT VO₂（体重補正）："+fmt(s.at.relative,1)+" mL/kg/min":null;
  group("運動耐容能",[
   line("peakVO2",unit),peakExtra,result("peakPct"),valid(s.refPeak)&&valid(v.peakVO2)?"Peak基準値："+fmt(s.refPeak,1)+" mL/kg/min（"+s.refPeakSource+"）":null,
   line("atVO2",unit),atExtra,option("atStatus","AT"),result("atPct"),valid(s.refAT)&&valid(v.atVO2)?"AT基準値："+fmt(s.refAT,1)+" mL/kg/min（"+s.refATSource+"）":null,
   line("rcVO2",unit),o.unit!=="mlkg"&&valid(s.rc.relative)?"RC VO₂（体重補正）："+fmt(s.rc.relative,1)+" mL/kg/min":null,
   result("peakMets"),result("atMets"),result("atFrac"),line("rer","","Peak RER",2),line("peakWR","W"),line("atWR","W")
  ]);
  group("換気効率・呼吸応答",[
   line("slope"),option("slopeMethod","Slope算出範囲"),valid(v.slope)&&s.refs?"SlopeのJCS基準："+fmt(s.refs.slope,1):null,
   line("nadir"),valid(v.nadir)&&s.refs?"MinimumのJCS基準："+fmt(s.refs.nadir,1):null,line("ratioAT"),
   line("petRest","mmHg"),line("petAT","mmHg"),line("petPeak","mmHg"),result("petDelta"),
   line("vePeak","L/min"),line("oues","mL/min"),line("vo2wr","mL/min/W"),option("eov","EOV")
  ]);
  const bp=(k1,k2,label)=>valid(v[k1])||valid(v[k2])?label+"："+(v[k1]??"—")+"/"+(v[k2]??"—")+" mmHg":null;
  group("循環応答",[
   option("rhythm","心調律"),option("beta","β遮断薬"),line("hrRest","bpm"),line("hrAT","bpm"),line("hrPeak","bpm"),line("hrRecovery","bpm"),option("recovery","回復条件"),
   result("hrPct"),result("hrReserve"),result("hrRecovery"),bp("sbpRest","dbpRest","安静血圧"),bp("sbpPeak","dbpPeak","Peak血圧"),result("sbpDelta"),
   result("atPulse"),result("oPulse"),option("pulsePattern","O₂ pulse波形")
  ]);
  group("酸素化・終了所見",[option("oxygen","酸素投与条件"),line("spoRest","%"),line("spoAT","%"),line("spoPeak","%"),line("spoMin","%"),result("spoDelta"),result("spoNadirDelta"),option("ecg","負荷時心電図"),option("stop","終了理由"),line("borgDyspnea","点（6〜20）"),line("borgLeg","点（6〜20）")]);
  group("評価（参考）",s.evals.map(e=>"・"+e.title+"："+e.body));
  group("確認事項",s.warnings.map(w=>"・"+w));
  return "CPX検査レポート\n"+chunks.join("\n\n");
 }
 const vo2Fields=["peakVO2","atVO2","rcVO2"];
 let previousUnit="mlkg";
 function showUnits(){
  const unit=$("unit").value;
  const placeholders={mlkg:["14.5","9.5","12.5"],mlmin:["870","570","750"],lmin:["0.87","0.57","0.75"]};
  document.querySelectorAll(".vo2-unit").forEach(e=>e.textContent=engine.OPTIONS.unit[unit]);
  vo2Fields.forEach((k,i)=>$(k).placeholder=placeholders[unit][i]);
 }
 // A unit change must not silently reinterpret entered numbers.
 function changeUnit(){
  if($("unit").value===previousUnit)return;
  if(vo2Fields.some(k=>$(k).value.trim()!=="")&&!window.confirm("VO₂の入力単位を変更します。Peak・AT・RCの入力値をクリアして続行しますか？")){
   $("unit").value=previousUnit;return;
  }
  vo2Fields.forEach(k=>$(k).value="");
  previousUnit=$("unit").value;showUnits();
 }
 function clear(){
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  form.reset();keys.forEach(k=>$(k).value="");previousUnit=$("unit").value;showUnits();update();
 }
 init();
 form.addEventListener("input",event=>{if(event.target.id!=="unit")update()});
 form.addEventListener("change",event=>{if(event.target.id==="unit")changeUnit();update()});
 form.addEventListener("submit",e=>e.preventDefault());
 $("clear").addEventListener("click",()=>{if(window.confirm("入力内容・評価結果をすべて消去しますか？")){clear();window.scrollTo({top:0,behavior:"smooth"})}});
 $("jump").addEventListener("click",()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();$("results").focus({preventScroll:true});$("results").scrollIntoView({block:"start",behavior:"smooth"})});
 addEventListener("pagehide",clear);addEventListener("pageshow",clear);clear();
 const status=$("offline-status");
 if(!("serviceWorker" in navigator)){status.textContent="オフライン準備にはHTTPSで開いてください。";return}
 const mark=()=>status.textContent=navigator.serviceWorker.controller?"オフライン用ファイル準備済み":"オフライン準備中…";
 navigator.serviceWorker.addEventListener("controllerchange",mark);
 navigator.serviceWorker.register("./sw.js").then(()=>{mark();return navigator.serviceWorker.ready}).then(mark).catch(()=>{status.textContent="オフライン準備に失敗：通信環境を確認してください。"});
})();
