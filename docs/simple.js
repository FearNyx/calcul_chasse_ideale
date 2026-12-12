"use strict";
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString("fr-FR");
const decimal=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:3});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const colors=["#337ab7","#398439","#a66b17"];
const inputs=[1,2,3].map(i=>$("target"+i));
const pageSize=15;
let page=0,solutions=[],timer,optimal=false;

function readTarget() {
  const values=inputs.map(e=>e.valueAsNumber);
  if(values.some(v=>!Number.isFinite(v)||v<0||v>100||Math.abs(v*100-Math.round(v*100))>1e-6))
    throw Error("Les proportions doivent être comprises entre 0 et 100 %, au centième près.");
  const target=values.map(v=>Math.round(v*100));
  if(!FleetSolver.validTarget(target))throw Error("La composition cible doit totaliser exactement 100 %.");
  return target;
}
function updateBar(){
  const raw=inputs.map(e=>e.valueAsNumber),sum=raw.reduce((a,b)=>a+b,0);
  $("target-sum").textContent=raw.every(v=>v===33.33)?"100 % · équilibre exact 1:1:1":Number.isFinite(sum)?decimal(sum)+" %":"—";
  $("target-sum").classList.toggle("invalid",!raw.every(v=>v===33.33)&&(!Number.isFinite(sum)||Math.abs(sum-100)>1e-7));
  $("target-bar").innerHTML=raw.map((v,i)=>'<i style="width:'+Math.min(100,Math.max(0,Number.isFinite(v)?v:0))+'%;background:'+colors[i]+'"></i>').join("");
}
function render(){
  const total=solutions.length,pages=Math.max(1,Math.ceil(total/pageSize));
  page=Math.min(page,pages-1);
  $("result-summary").innerHTML='<strong>'+fmt(total)+'</strong> solution'+(total===1?" exacte":"s exactes")+' · Classement : capacité totale de nef. '+(total?(optimal?'Minimum global démontré.':'Minimum non certifié : limite de recherche atteinte.'):'')+'';
  $("simple-table").hidden=total===0;
  $("empty-results").hidden=total>0;
  $("empty-results").textContent=$("input-error").textContent?"Corrigez la composition cible.":"Aucune combinaison exacte avec le catalogue disponible.";
  $("results").innerHTML=solutions.slice(page*pageSize,(page+1)*pageSize).map((s,i)=>
    '<tr><td class="simple-rank">'+(page*pageSize+i+1)+'</td><td class="simple-ships">'+s.items.map(({ship,quantity})=>'<span><strong>'+fmt(quantity)+'</strong> × '+esc(ship.name)+'</span>').join("")+'</td><td>'+fmt(s.max)+'</td><td>'+decimal(s.average)+'</td><td>'+fmt(s.count)+'</td><td>'+fmt(s.capacity)+'</td></tr>'
  ).join("");
  $("pagination").innerHTML=total>pageSize?'<button class="secondary" id="prev" '+(page===0?"disabled":"")+'>← Précédent</button><span>Page '+(page+1)+' / '+fmt(pages)+'</span><button class="secondary" id="next" '+(page>=pages-1?"disabled":"")+'>Suivant →</button>':"";
  if($("prev"))$("prev").onclick=()=>{page--;render();};
  if($("next"))$("next").onclick=()=>{page++;render();};
}
function compute(){
  clearTimeout(timer);
  updateBar();
  try{
    const r=FleetSolver.solve(CATALOGUE,readTarget(),"capacity");solutions=r.solutions;optimal=r.optimal;
    $("input-error").textContent="";
  }catch(e){solutions=[];optimal=false;$("input-error").textContent=e.message;}
  page=0;render();
}
inputs.forEach(input=>input.addEventListener("input",()=>{updateBar();clearTimeout(timer);timer=setTimeout(compute,120);}));
$("balance").onclick=()=>{if([1,2,3].every(i=>$("target"+i).valueAsNumber===33.33)){compute();return;}const v=100-inputs[0].valueAsNumber-inputs[1].valueAsNumber;if(Number.isFinite(v)&&v>=0&&v<=100)inputs[2].value=String(Math.round(v*100)/100);compute();};
$("solve").onclick=compute;
compute();
