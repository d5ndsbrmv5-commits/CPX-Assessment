/* CPX-Assessment: pure clinical arithmetic; no network, storage or DOM. */
(function(root){
"use strict";
const NUMBERS={
 age:{label:"年齢",min:18,max:120,int:true},height:{label:"身長",min:80,max:250},weight:{label:"体重",min:15,max:350},
 peakVO2:{label:"Peak VO₂",min:.01,max:15000,vo2:true},atVO2:{label:"AT VO₂",min:.01,max:15000,vo2:true},
 rcVO2:{label:"RC VO₂",min:.01,max:15000,vo2:true},refPeak:{label:"装置基準 Peak VO₂",min:.1,max:100},
 refAT:{label:"装置基準 AT VO₂",min:.1,max:100},rer:{label:"Peak RER",min:.1,max:3},
 peakWR:{label:"Peak WR",min:0,max:1000},atWR:{label:"AT WR",min:0,max:1000},
 ramp:{label:"Ramp",min:.1,max:100},duration:{label:"負荷時間",min:.1,max:120},
 slope:{label:"VE/VCO₂ slope",min:.1,max:200},nadir:{label:"VE/VCO₂ minimum",min:.1,max:200},ratioAT:{label:"AT VE/VCO₂",min:.1,max:200},
 petRest:{label:"安静 PETCO₂",min:1,max:100},petAT:{label:"AT PETCO₂",min:1,max:100},petPeak:{label:"Peak PETCO₂",min:1,max:100},
 vePeak:{label:"Peak VE",min:.1,max:350},oues:{label:"OUES",min:.1,max:20000},
 vo2wr:{label:"ΔVO₂/ΔWR",min:-30,max:50,signed:true},
 hrRest:{label:"安静 HR",min:10,max:300},hrAT:{label:"AT HR",min:10,max:300},hrPeak:{label:"Peak HR",min:10,max:300},hrRecovery:{label:"終了1分後 HR",min:10,max:300},
 sbpRest:{label:"安静 SBP",min:20,max:350},dbpRest:{label:"安静 DBP",min:10,max:250},
 sbpPeak:{label:"Peak SBP",min:20,max:350},dbpPeak:{label:"Peak DBP",min:10,max:250},
 spoRest:{label:"安静 SpO₂",min:0,max:100},spoAT:{label:"AT SpO₂",min:0,max:100},spoPeak:{label:"Peak SpO₂",min:0,max:100},spoMin:{label:"運動中最低 SpO₂",min:0,max:100},
 borgDyspnea:{label:"息切れ Borg RPE",min:6,max:20,int:true},borgLeg:{label:"下肢疲労 Borg RPE",min:6,max:20,int:true}
};
const OPTIONS={
 sex:{m:"男性",f:"女性"},modality:{cycle:"自転車エルゴメータ",treadmill:"トレッドミル",other:"その他"},
 context:{general:"一般・未分類",hf:"慢性心不全（安定期）",pah:"PAH",pah_chd:"先天性心疾患関連PAH"},
 unit:{mlkg:"mL/kg/min",mlmin:"mL/min",lmin:"L/min"},
 atStatus:{unclear:"判定不能",notdone:"未評価"},rhythm:{sr:"洞調律",af:"心房細動",paced:"ペーシング",other:"その他"},
 beta:{y:"あり",n:"なし"},oxygen:{room:"室内気",oxygen:"酸素投与下"},
 slopeMethod:{all:"全負荷区間",preRC:"RCまで",device:"装置既定"},
 pulsePattern:{rising:"上昇維持",plateau:"平坦化",fall:"低下"},
 eov:{y:"あり",n:"なし"},
 ecg:{none:"明らかな異常なし",st:"ST変化",arrhythmia:"不整脈",both:"ST変化・不整脈",other:"その他の異常"},
 stop:{leg:"下肢疲労",dyspnea:"呼吸困難",fatigue:"全身疲労",chest:"胸部症状",hemodynamic:"血行動態・SpO₂",ecg:"心電図変化・不整脈",planned:"予定負荷到達",other:"その他"},
 recovery:{active:"運動継続・クールダウン",passive:"運動停止",other:"その他"},
 capacityJudgement:{auto:"自動（%pred参考区分）",normal:"正常範囲",mild:"軽度低下",moderate:"中等度低下",severe:"高度低下",hold:"判定保留"},
 ventilationJudgement:{auto:"自動（slope参考判定）",normal:"正常範囲",low:"低下",hold:"判定保留"},
 pulseJudgement:{normal:"正常",abnormal:"異常"},hrJudgement:{normal:"正常",abnormal:"異常"},bpJudgement:{normal:"正常",abnormal:"異常"},
 significantArrhythmia:{no:"なし",yes:"あり"},significantST:{no:"なし",yes:"あり"},significantSpO2:{no:"なし",yes:"あり"},
 limiter:{cardiac:"心血管系",respiratory:"呼吸系",deconditioning:"deconditioning（廃用・体力低下）",
 cardiacRespiratory:"心血管系・呼吸系",cardiacDeconditioning:"心血管系・deconditioning",respiratoryDeconditioning:"呼吸系・deconditioning",
 mixed:"心血管系・呼吸系・deconditioning",none:"明らかな制限因子なし",hold:"判定保留"}
};
const valid=n=>Number.isFinite(n);
const both=(a,b,fn)=>valid(a)&&valid(b)?fn(a,b):null;
const fmt=(n,d=1)=>valid(n)?(Number(n.toFixed(d))===0?(0).toFixed(d):n.toFixed(d)):"—";
function parse(raw,spec,maxOverride){
 const t=String(raw??"").normalize("NFKC").trim().replace(/^−/,"-");
 if(!t)return {value:null,error:""};
 const re=spec.signed?/^-?(?:\d+(?:\.\d*)?|\.\d+)$/:/^(?:\d+(?:\.\d*)?|\.\d+)$/;
 if(!re.test(t))return {value:null,error:"数値を確認してください"};
 const value=Number(t),max=maxOverride??spec.max;
 if(!valid(value)||value<spec.min||value>max||(spec.int&&!Number.isInteger(value)))return {value:null,error:spec.min+"〜"+max+"の"+(spec.int?"整数":"範囲")+"で入力"};
 return {value,error:""};
}
// JCS/JACR 2021 Table 8; guard original healthy adult study ages and modality.
function jcsRef(age,sex,modality){
 if(modality!=="cycle"||!valid(age)||age<20||(sex==="m"?age>78:sex==="f"?age>76:true))return null;
 return sex==="m"?{peak:42.29-.272*age,at:21.44-.1*age,slope:22.17+.080*age,nadir:21.03+.118*age}:
 {peak:35.38-.196*age,at:19.35-.069*age,slope:24.02+.055*age,nadir:25.27+.055*age};
}
function weber(v){return v>20?"A":v>=16?"B":v>=10?"C":"D"}
function vent(v){return v<30?"I":v<36?"II":v<45?"III":"IV"}
function jcsSeverity(p){return p>=80?"基準値比正常域":p>=60?"軽度":p>=40?"中等度":"重度"}
function pahPeak(v){return v>15?"低リスク帯":v>=11?"中間リスク帯":"高リスク帯"}
function pahPercent(v){return v>65?"低リスク帯":v>=35?"中間リスク帯":"高リスク帯"}
function pahSlope(v){return v<36?"低リスク帯":v<=44?"中間リスク帯":"高リスク帯"}
function calculate(raw){
 const opt={};for(const [k,items] of Object.entries(OPTIONS))opt[k]=Object.hasOwn(items,raw[k])?raw[k]:"";
 opt.unit=opt.unit||"mlkg";opt.context=opt.context||"general";
 opt.capacityJudgement=opt.capacityJudgement||"auto";opt.ventilationJudgement=opt.ventilationJudgement||"auto";
 const v={},errors={};
 for(const [k,s] of Object.entries(NUMBERS)){
  const max=s.vo2?({mlkg:120,mlmin:15000,lmin:15}[opt.unit]):undefined;
  const p=parse(raw[k],s,max);v[k]=p.value;errors[k]=p.error;
 }
 const warnings=[];
 function invalid(k,msg){if(valid(v[k])){errors[k]=msg;v[k]=null;}}
 if(opt.atStatus&&valid(v.atVO2))invalid("atVO2","AT未評価・判定不能の選択と矛盾");
 if(valid(v.atVO2)&&valid(v.peakVO2)&&v.atVO2>v.peakVO2)invalid("atVO2","AT VO₂はPeak VO₂以下");
 if(valid(v.rcVO2)&&((valid(v.peakVO2)&&v.rcVO2>v.peakVO2)||(valid(v.atVO2)&&v.rcVO2<v.atVO2)))invalid("rcVO2","RCとAT・Peakの大小関係を確認");
 if(valid(v.atWR)&&valid(v.peakWR)&&v.atWR>v.peakWR)invalid("atWR","AT WRはPeak WR以下");
 if(opt.atStatus){if(valid(v.atWR))invalid("atWR","ATの判定条件を確認");if(valid(v.hrAT))invalid("hrAT","ATの判定条件を確認");if(valid(v.petAT))invalid("petAT","ATの判定条件を確認");if(valid(v.ratioAT))invalid("ratioAT","ATの判定条件を確認");if(valid(v.spoAT))invalid("spoAT","ATの判定条件を確認");}
 if(valid(v.sbpRest)&&valid(v.dbpRest)&&v.dbpRest>=v.sbpRest)invalid("dbpRest","DBPはSBP未満");
 if(valid(v.sbpPeak)&&valid(v.dbpPeak)&&v.dbpPeak>=v.sbpPeak)invalid("dbpPeak","DBPはSBP未満");
 if(valid(v.spoMin)&&[v.spoAT,v.spoPeak].some(n=>valid(n)&&n<v.spoMin))invalid("spoMin","運動中最低値はAT・Peak以下");
 const {age,height,weight}=v,sex=opt.sex;
 function toVO2(x){
  if(!valid(x))return {relative:null,absolute:null};
  if(opt.unit==="mlkg")return {relative:x,absolute:valid(weight)?x*weight:null};
  const abs=opt.unit==="lmin"?x*1000:x;
  return {relative:valid(weight)?abs/weight:null,absolute:abs};
 }
 const peak=toVO2(v.peakVO2),at=toVO2(v.atVO2),rc=toVO2(v.rcVO2);
 const refs=jcsRef(age,sex,opt.modality);
 const refPeak=v.refPeak??refs?.peak??null,refAT=v.refAT??refs?.at??null;
 const refPeakSource=valid(v.refPeak)?"装置・手入力":refs?"JCS/JACR 日本人基準":"";
 const refATSource=valid(v.refAT)?"装置・手入力":refs?"JCS/JACR 日本人基準":"";
 const pctPeak=both(peak.relative,refPeak,(x,y)=>100*x/y),pctAT=both(at.relative,refAT,(x,y)=>100*x/y);
 const predHR=valid(age)?220-age:null;
 const hrDelta=both(v.hrPeak,v.hrRest,(x,y)=>x-y);
 const hrReserve=valid(predHR)&&valid(hrDelta)&&valid(v.hrRest)&&predHR>v.hrRest?100*hrDelta/(predHR-v.hrRest):null;
 const hrPct=both(v.hrPeak,predHR,(x,y)=>100*x/y);
 const minSpO2=v.spoMin??null;
 const results=[
  {key:"peakPct",group:"capacity",label:"% predicted Peak VO₂",value:pctPeak,unit:"%",digits:1,detail:valid(refPeak)?"基準 "+fmt(refPeak,1)+" mL/kg/min・"+refPeakSource:"年齢・性別・負荷様式または装置基準値が必要"},
  {key:"atPct",group:"capacity",label:"% predicted AT",value:pctAT,unit:"%",digits:1,detail:valid(refAT)?"基準 "+fmt(refAT,1)+" mL/kg/min・"+refATSource:""},
  {key:"peakMets",group:"capacity",label:"Peak METs",value:valid(peak.relative)?peak.relative/3.5:null,unit:"METs",digits:1,detail:"VO₂/3.5"},
  {key:"atMets",group:"capacity",label:"AT METs",value:valid(at.relative)?at.relative/3.5:null,unit:"METs",digits:1,detail:"VO₂/3.5"},
  {key:"atFrac",group:"capacity",label:"AT/Peak VO₂",value:both(v.atVO2,v.peakVO2,(x,y)=>100*x/y),unit:"%",digits:1,detail:"実測Peakに対する比"},
  {key:"rer",group:"capacity",label:"Peak RER",value:v.rer,unit:"",digits:2,detail:valid(v.rer)?v.rer>=1.10?"1.10以上":"1.10未満（負荷・終了理由を確認）":""},
  {key:"slope",group:"vent",label:"VE/VCO₂ slope",value:v.slope,unit:"",digits:1,detail:refs?"年齢・性別基準 "+fmt(refs.slope,1)+"（平均基準）":""},
  {key:"nadir",group:"vent",label:"VE/VCO₂ minimum",value:v.nadir,unit:"",digits:1,detail:refs?"年齢・性別基準 "+fmt(refs.nadir,1)+"（平均基準）":""},
  {key:"petDelta",group:"vent",label:"PETCO₂変化（AT−安静）",value:both(v.petAT,v.petRest,(x,y)=>x-y),unit:"mmHg",digits:1,detail:""},
  {key:"oPulse",group:"circulation",label:"Peak O₂ pulse",value:both(peak.absolute,v.hrPeak,(x,y)=>x/y),unit:"mL/beat",digits:1,detail:"同時相VO₂/HR"},
  {key:"atPulse",group:"circulation",label:"AT O₂ pulse",value:both(at.absolute,v.hrAT,(x,y)=>x/y),unit:"mL/beat",digits:1,detail:"同時相VO₂/HR"},
  {key:"hrPct",group:"circulation",label:"予測最大HR比",value:hrPct,unit:"%",digits:1,detail:valid(predHR)?"220−年齢 = "+predHR+" bpm（参考）":"220−年齢（参考）"},
  {key:"hrReserve",group:"circulation",label:"HR予備能使用率",value:hrReserve,unit:"%",digits:1,detail:"(Peak−安静)/(220−年齢−安静)・参考"},
  {key:"hrRecovery",group:"circulation",label:"HR recovery 1分",value:both(v.hrPeak,v.hrRecovery,(x,y)=>x-y),unit:"bpm",digits:0,detail:"Peak HR−終了1分後HR"},
  {key:"sbpDelta",group:"circulation",label:"収縮期血圧変化",value:both(v.sbpPeak,v.sbpRest,(x,y)=>x-y),unit:"mmHg",digits:0,detail:"Peak−安静"},
  {key:"spoDelta",group:"oxygen",label:"SpO₂変化（Peak−安静）",value:both(v.spoPeak,v.spoRest,(x,y)=>x-y),unit:"pt",digits:1,detail:"パーセントポイント"},
  {key:"spoNadirDelta",group:"oxygen",label:"SpO₂変化（最低−安静）",value:both(minSpO2,v.spoRest,(x,y)=>x-y),unit:"pt",digits:1,detail:"運動中最低値のみ使用"}
 ];
 const R=Object.fromEntries(results.map(r=>[r.key,r.value]));
 const evals=[];
 const add=(group,title,body,tone="neutral")=>evals.push({group,title,body,tone});
 const anyInput=Object.values(v).some(valid);
 const effort=!valid(v.rer)?"RER未入力":v.rer>=1.1?"RER ≥1.10": "RER <1.10";
 if(valid(v.rer))add("負荷の質","Peak RER "+fmt(v.rer,2),v.rer>=1.1?"JCS/JACRの十分な負荷を支持する指標に到達。症状・終了理由・測定品質と併せて評価。":"十分な負荷の目安1.10未満。症候限界や病態を考慮し、Peak VO₂の過小評価に注意。",v.rer>=1.1?"ok":"caution");
 if(opt.atStatus==="unclear")add("負荷の質","AT判定不能","AT関連の計算値を出力しません。波形・方法を確認。","caution");
 if(valid(pctPeak))add("運動耐容能","Peak VO₂：基準値比 "+fmt(pctPeak,1)+"%",(pctPeak<80?"基準値比80%未満。":"基準値比80%以上。")+" "+refPeakSource+"。基準値・努力度・体格・病態を踏まえ評価。",pctPeak<80?"caution":"neutral");
 if(valid(pctAT))add("運動耐容能","AT：基準値比 "+fmt(pctAT,1)+"%","AT測定値と基準値との比較。単一指標で運動制限の機序は決定しません。");
 if(valid(v.slope)&&refs)add("換気効率","VE/VCO₂ slope "+fmt(v.slope,1),"JCS/JACR年齢・性別基準値 "+fmt(refs.slope,1)+"。基準は平均的参照値であり、正常上限ではありません。");
 if(valid(R.petDelta))add("換気効率","PETCO₂のATまでの変化 "+fmt(R.petDelta,1)+" mmHg",R.petDelta<0?"ATに向けて低下。換気血流不均衡、過換気、肺循環等を含め波形と合わせて評価。":"安静値・AT値・Peak値の推移を確認。肺循環疾患の有無はこの指標のみで診断できません。",R.petDelta<0?"caution":"neutral");
 if(opt.pulsePattern)add("循環応答","O₂ pulse："+OPTIONS.pulsePattern[opt.pulsePattern],opt.pulsePattern==="rising"?"経時的な上昇を記録。":"平坦化・低下は酸素運搬応答の異常を示唆し得ます。虚血・一回拍出量・動静脈酸素較差・波形等を総合評価。",opt.pulsePattern==="rising"?"neutral":"caution");
 if(valid(v.vo2wr)&&opt.modality==="cycle")add("循環応答","ΔVO₂/ΔWR "+fmt(v.vo2wr,1)+" mL/min/W",v.vo2wr<10?"10未満：酸素運搬・利用の低下を示唆し得ます。機序は非特異的。":"入力した実測回帰傾きを記録。",v.vo2wr<10?"caution":"neutral");
 if(valid(hrReserve)||valid(hrPct))add("循環応答","心拍応答（参考）","年齢推定式220−年齢を使用。β遮断薬・AF・ペーシング・負荷の程度を考慮。自動的な変時性不全診断は行いません。");
 if(valid(R.sbpDelta)&&R.sbpDelta<0)add("循環応答","Peak SBPが安静時より低下","測定精度、負荷中の血圧経過、症状・心電図を照合。","caution");
 if(valid(R.spoDelta)||valid(R.spoNadirDelta))add("酸素化","SpO₂の推移","安静・AT・Peak・最低値と酸素投与条件を比較。先天性心疾患・シャント患者では基礎値を考慮し、一律の正常・異常判定は行いません。");
 if(opt.eov==="y")add("換気効率","EOVあり（観察所見）","運動時周期性換気。慢性心不全では予後に関連する所見。元波形を確認。","caution");
 if(opt.ecg&&opt.ecg!=="none")add("心電図","検査時心電図："+OPTIONS.ecg[opt.ecg],"入力した観察所見。原波形と症状を照合。","caution");
 if(opt.context==="hf"){
  if(valid(pctPeak))add("心不全・参考分類","JCS/JACR 基準値比："+jcsSeverity(pctPeak),fmt(pctPeak,1)+"%（"+refPeakSource+"、"+effort+"）。安定期心不全の運動耐容能による参考分類。","neutral");
  if(valid(peak.relative))add("心不全・参考分類","Weber class "+weber(peak.relative),fmt(peak.relative,1)+" mL/kg/min（"+effort+"）。単独で重症度・治療適応を確定しません。");
  if(valid(v.slope))add("心不全・参考分類","Ventilatory class "+vent(v.slope),"VE/VCO₂ slope "+fmt(v.slope,1)+"。慢性心不全の予後指標の一つ。");
 }
 if(opt.context==="pah"||opt.context==="pah_chd"){
  if(valid(peak.relative))add("PAH・個別指標","Peak VO₂："+pahPeak(peak.relative),fmt(peak.relative,1)+" mL/kg/min（"+effort+"）。ESC/ERS 2022 Table 16の個別閾値。");
  if(valid(pctPeak))add("PAH・個別指標","% predicted Peak VO₂："+pahPercent(pctPeak),fmt(pctPeak,1)+"%（"+refPeakSource+"）。基準式によって比率が変わります。");
  if(valid(v.slope))add("PAH・個別指標","VE/VCO₂ slope："+pahSlope(v.slope),fmt(v.slope,1)+"。患者全体のリスク判定ではありません。");
  if(anyInput)add("PAH・個別指標","総合リスク評価は別途必要","CPXの個別指標のみ。WHO-FC・6MWD・BNP/NT-proBNP・画像・血行動態等を統合。先天性心疾患関連PAH・Eisenmengerではシャントや酸素化を考慮し、閾値を機械的に適用しない。","caution");
 }
 if(!refs&&(valid(age)||valid(v.peakVO2)||valid(v.atVO2)))warnings.push("JCS/JACR日本人基準は自転車エルゴメータ、男性20〜78歳・女性20〜76歳に限定。範囲外では装置の基準値を入力してください。");
 if(opt.unit!=="mlkg"&&!valid(weight)&&[v.peakVO2,v.atVO2,v.rcVO2].some(valid))warnings.push("絶対VO₂から体重補正値を算出するには体重が必要です。");
 if(opt.unit==="mlkg"&&!valid(weight)&&[v.peakVO2,v.atVO2].some(valid))warnings.push("O₂ pulseの算出には体重が必要です。");
 if(opt.modality!=="cycle"&&valid(v.vo2wr))warnings.push("ΔVO₂/ΔWRは原則自転車エルゴメータで解釈します。");
 if(valid(v.spoRest)&&valid(v.spoPeak)&&!opt.oxygen)warnings.push("SpO₂の比較には酸素投与条件の確認が必要です。");
 if(anyInput&&!valid(v.rer)&&valid(peak.relative))warnings.push("Peak RERが未入力です。負荷の程度は未評価。");
 return {values:v,options:opt,errors,refs,refPeak,refAT,refPeakSource,refATSource,peak,at,rc,results,evals,warnings};
}
// A second, short chart-ready narrative. Numeric criteria are reference rules;
// clinician selections override them. No automatic diagnosis of the mechanism.
function narrativeReport(s){
 const v=s.values,o=s.options,r=Object.fromEntries(s.results.map(x=>[x.key,x.value]));
 const judgementKeys=["pulseJudgement","hrJudgement","bpJudgement","significantArrhythmia","significantST","significantSpO2","limiter"];
 if(![v.peakVO2,v.atVO2,v.slope,v.hrAT,v.hrPeak,v.spoRest,v.spoPeak].some(valid)&&
    o.capacityJudgement==="auto"&&o.ventilationJudgement==="auto"&&!judgementKeys.some(k=>o[k]))return "測定値または所見の判定を入力すると、文章形式のレポートが表示されます。";
 const num=(x,d=1,unit="")=>valid(x)?fmt(x,d)+(unit?" "+unit:""):"未入力・算出不可";
 const pct=valid(r.peakPct)?fmt(r.peakPct,1)+" %pred":"%pred未算出";
 let capacity="",capacitySource="";
 if(o.capacityJudgement==="auto"&&valid(r.peakPct)){
  capacity=r.peakPct>=80?"正常範囲":r.peakPct>=60?"軽度低下":r.peakPct>=40?"中等度低下":"高度低下";
  capacitySource="（JCS/JACR心不全基準を参考にした%pred区分）";
 }else if(o.capacityJudgement!=="auto"&&o.capacityJudgement!=="hold"){
  capacity=OPTIONS.capacityJudgement[o.capacityJudgement];capacitySource="（医師判定）";
 }
 let ventilation="",ventSource="";
 if(o.ventilationJudgement==="auto"&&valid(v.slope)){
  ventilation=v.slope<30?"正常範囲":"低下を示唆";
  ventSource="（slope 30を目安とした参考評価）";
 }else if(o.ventilationJudgement!=="auto"&&o.ventilationJudgement!=="hold"){
  ventilation=OPTIONS.ventilationJudgement[o.ventilationJudgement];ventSource="（医師判定）";
 }
 const capLine="Peak VO₂："+num(s.peak.relative,1,"mL/kg/min")+"（"+pct+"）。運動耐容能は"+(capacity?capacity+capacitySource:"判定保留")+"。";
 const effortNote=capacity&&o.capacityJudgement==="auto"&&(!valid(v.rer)||v.rer<1.1)?
  "（"+(!valid(v.rer)?"Peak RER未入力":"Peak RER "+fmt(v.rer,2)+"（1.10未満）")+"：負荷の程度を要確認）":"";
 const atLine=o.atStatus?"AT："+OPTIONS.atStatus[o.atStatus]+"。":
  "AT："+num(s.at.relative,1,"mL/kg/min")+"（"+num(r.atMets,1,"METs")+"）、AT時 HR "+num(v.hrAT,0,"bpm")+"。";
 const ventLine="VE/VCO₂ slope："+num(v.slope,1)+"。換気効率は"+(ventilation?ventilation+ventSource:"判定保留")+"。";
 const responses=[["O₂ pulse",o.pulseJudgement],["心拍応答",o.hrJudgement],["血圧応答",o.bpJudgement]];
 const responseLine=responses.every(([,k])=>k==="normal")?"O₂ pulseおよび心拍・血圧応答は正常（医師判定）。":
  responses.map(([label,k])=>label+"は"+(k?OPTIONS.pulseJudgement[k]:"未評価")).join("、")+"。";
 const findings=[["有意な不整脈",o.significantArrhythmia],["ST変化",o.significantST],["SpO₂低下",o.significantSpO2]];
 const findingLine=findings.every(([,k])=>k==="no")?"運動中に有意な不整脈・ST変化・SpO₂低下なし。":
  "運動中の"+findings.map(([label,k])=>label+(k?OPTIONS.significantArrhythmia[k]:"未評価")).join("、")+"。";
 const capConclusion=capacity==="正常範囲"?"運動耐容能は正常範囲":capacity?"運動耐容能は低下":"運動耐容能の判定は保留";
 let conclusion="以上より、"+capConclusion+(capacity==="正常範囲"?"である。":capacity?"している。":"。");
 if(o.limiter&&o.limiter!=="hold"&&o.limiter!=="none"){
  conclusion="以上より、"+(capacity==="正常範囲"?"運動耐容能は正常範囲だが、":capacity?"運動耐容能は低下しており、":"運動耐容能の判定は保留。")+"主な運動制限因子として"+OPTIONS.limiter[o.limiter]+"が示唆される（医師判定）。";
 }else if(o.limiter==="none"){
  conclusion+="主な運動制限因子は明らかでない（医師判定）。";
 }else conclusion+="主な運動制限因子の判定は保留。";
 return [capLine+(effortNote?" "+effortNote:""),atLine,ventLine,responseLine,findingLine,"",conclusion].join("\n");
}
const api={NUMBERS,OPTIONS,calculate,narrativeReport,jcsRef,weber,vent,jcsSeverity,pahPeak,pahPercent,pahSlope,fmt};
if(typeof module==="object"&&module.exports)module.exports=api;else root.CPXCalculator=api;
})(typeof globalThis!=="undefined"?globalThis:this);
