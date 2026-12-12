"use strict";
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString("fr-FR");
const pct=n=>(n/100).toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2})+" %";
const decimal=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:3});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels=["T1 · Escorteurs","T2 · Intercepteurs","T3 · Assauts"], colors=["#337ab7","#398439","#a66b17"];
const filterFields=[["faction","Faction"],["type","Type"],["chassis","Châssis"]];
const pageSize=8;
let currentPool=[],currentTarget=null,solutions=[],selected=new Map(),active=null,page=0,tested=0,optimal=false,nodes=0,lastKey="",calculationTimer;
const keyOf=s=>s.items.map(i=>i.ship.id).join("-");
function readPercent(el){
  const n=el.valueAsNumber, rounded=Math.round(n*100);
  if(!Number.isFinite(n)||n<0||n>100||Math.abs(n*100-rounded)>1e-6) throw Error("Les proportions doivent être comprises entre 0 et 100 %, au centième près.");
  return rounded;
}
function target(){const t=[1,2,3].map(i=>readPercent($("target"+i))); if(!FleetSolver.validTarget(t))throw Error("La composition cible doit totaliser exactement 100 %."); return t;}
function filterPool(){
  const allowed={};
  filterFields.forEach(([key])=>allowed[key]=new Set([...document.querySelectorAll('input[data-filter="'+key+'"]:checked')].map(e=>e.value)));
  const max=$("max-cap").value===""?Infinity:$("max-cap").valueAsNumber;
  if(!(max===Infinity||Number.isSafeInteger(max)&&max>0))throw Error("La capacité maximale doit être un entier strictement positif.");
  const limits=[1,2,3].map(i=>[readPercent($("min"+i)),readPercent($("max"+i))]);
  if(limits.some(([a,b])=>a>b))throw Error("Les minima de profil doivent être inférieurs ou égaux aux maxima.");
  return CATALOGUE.filter(s=>filterFields.every(([key])=>allowed[key].has(s[key]))&&s.capacity<=max&&s.profile.every((p,i)=>p>=limits[i][0]&&p<=limits[i][1]));
}
function makeFilters(){
  for(const [key,label] of filterFields){
    const values=[...new Set(CATALOGUE.map(s=>s[key]))].sort((a,b)=>a.localeCompare(b,"fr"));
    const d=document.createElement("details");d.className="filter";
    d.innerHTML='<summary>'+label+' <span id="status-'+key+'"></span></summary><div class="filter-options"></div><div class="filter-actions"><button type="button" class="subtle" data-toggle="all">Tout</button><button type="button" class="subtle" data-toggle="none">Aucun</button></div>';
    for(const value of values){const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.checked=true;c.dataset.filter=key;c.value=value;l.append(c,document.createTextNode(value));d.querySelector(".filter-options").append(l);}
    d.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=()=>{d.querySelectorAll("input").forEach(i=>i.checked=b.dataset.toggle==="all");schedule();});
    $("categorical-filters").append(d);
  }
  $("profile-filters").innerHTML='<span></span><span class="muted small">Min. %</span><span class="muted small">Max. %</span>'+[1,2,3].map(i=>'<span class="small">T'+i+'</span><input aria-label="T'+i+' minimum" id="min'+i+'" type="number" min="0" max="100" step="0.01" value="0"><input aria-label="T'+i+' maximum" id="max'+i+'" type="number" min="0" max="100" step="0.01" value="100">').join("");
}
function updateStatus(){
  filterFields.forEach(([key])=>{const c=[...document.querySelectorAll('input[data-filter="'+key+'"]')];$("status-"+key).textContent=c.filter(i=>i.checked).length+" / "+c.length;});
  let raw=[1,2,3].map(i=>$("target"+i).valueAsNumber),sum=raw.reduce((a,b)=>a+b,0);
  $("target-sum").textContent=raw.every(v=>v===33.33)?"100 % · équilibre exact 1:1:1":Number.isFinite(sum)?decimal(sum)+" %":"—";
  $("target-sum").classList.toggle("invalid",!raw.every(v=>v===33.33)&&(!Number.isFinite(sum)||Math.abs(sum-100)>1e-7));
  $("target-bar").innerHTML=raw.map((v,i)=>'<i style="width:'+Math.min(100,Math.max(0,Number.isFinite(v)?v:0))+'%;background:'+colors[i]+'"></i>').join("");
  updateBonus();
}
function updateBonus(){
  try{
    const t=target(),r=$("fill").valueAsNumber,c=$("coherence").valueAsNumber;
    if(!Number.isFinite(r)||r<0||!Number.isFinite(c)||c<0||c>100)throw Error();
    const b=FleetSolver.bonus(t,r,c);
    $("bonus-output").innerHTML=[["Structure",b.structure],["Ciblage",b.targeting],["Attaque",b.attack]].map(([label,v])=>'<div><small>'+label+'</small><strong>'+decimal(v)+' %</strong></div>').join("");
  }catch{$("bonus-output").innerHTML='<span class="muted tiny">Paramètres invalides</span>';}
}
const vertices=[[220,30],[35,350],[405,350]];
function point(profile){const total=profile.reduce((a,b)=>a+b,0);return [0,1].map(k=>profile.reduce((a,p,i)=>a+p*vertices[i][k]/total,0));}
function convexHull(points) {
  const unique=[...new Map(points.map(p=>[p.join(","),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(unique.length<3)return unique;
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const chain=ps=>{const out=[];for(const p of ps){while(out.length>=2&&cross(out.at(-2),out.at(-1),p)<=1e-8)out.pop();out.push(p);}return out;};
  return [...chain(unique).slice(0,-1),...chain([...unique].reverse()).slice(0,-1)];
}
// Couleurs fixes : une faction conserve sa couleur lorsque les filtres changent.
const factionColors=new Map([
  ["Republique Corporatiste Adreane","#0072b2"],
  ["Duc","#b35c00"], ["Zetran","#009e73"], ["Amaranth","#aa4499"],
  ["leanth","#6f51b5"], ["Melrehns","#9c4938"], ["Thelios","#697b00"]
]);
const neutralProfileColor="#8b98a5";
const factionOf=ship=>typeof ship.faction==="string"&&ship.faction.trim().toLowerCase()!=="aucune"?ship.faction.trim():"";
function profileGroups(pool){
  const groups=new Map();
  for(const ship of pool){
    const key=ship.profile.join(",");
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(ship);
  }
  return [...groups.values()];
}
function profileDots(groups){
  return groups.map(ships=>{
    const [x,y]=point(ships[0].profile), factions=new Set(ships.map(factionOf));
    const color=factions.size===1?(factionColors.get([...factions][0])||neutralProfileColor):neutralProfileColor;
    const chosen=active?.items.some(i=>ships.some(s=>s.id===i.ship.id));
    const title=ships.map(s=>esc(s.name)+" — "+esc(factionOf(s)||"Sans faction")+" — "+s.profile.map(pct).join(" / ")).join("\n");
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(chosen?5:3.8)+'" fill="'+color+'" stroke="'+(chosen?"#222":"#fff")+'" stroke-width="'+(chosen?2:0.7)+'"><title>'+title+'</title></circle>';
  }).join("");
}
function factionLegend(){
  const present=new Set(currentPool.map(factionOf));
  $("faction-legend").innerHTML=[...factionColors].filter(([name])=>present.has(name)).map(([name,color])=>
    '<span><i class="legend-dot" style="background:'+color+'"></i>'+esc(name)+'</span>'
  ).join("")+'<span><i class="legend-dot"></i>Plusieurs factions / sans faction</span>';
}
function drawChart(){
  const lines=[];
  for(let i=1;i<5;i++){const f=i*2000; for(let k=0;k<3;k++){
    const a=[0,0,0],b=[0,0,0];a[k]=b[k]=f;a[(k+1)%3]=10000-f;b[(k+2)%3]=10000-f;
    const A=point(a),B=point(b);lines.push('<line x1="'+A[0]+'" y1="'+A[1]+'" x2="'+B[0]+'" y2="'+B[1]+'" stroke="#e1e5e9" stroke-width="1"/>');
  }}
  const hull=convexHull(currentPool.map(s=>point(s.profile))),coords=hull.map(p=>p.join(",")).join(" ");
  let shape=hull.length>=3?'<polygon points="'+coords+'" fill="#428bca20" stroke="#428bca" stroke-width="1.5"/>':hull.length===2?'<polyline points="'+coords+'" fill="none" stroke="#428bca" stroke-width="2"/>':"";
  let activeShape="";
  if(active){const h=convexHull(active.items.map(i=>point(i.ship.profile))),p=h.map(v=>v.join(",")).join(" ");activeShape=h.length>=3?'<polygon points="'+p+'" fill="#5cb85c38" stroke="#428bca" stroke-width="2.5"/>':h.length===2?'<polyline points="'+p+'" stroke="#428bca" stroke-width="3" fill="none"/>':"";}
  const groups=profileGroups(currentPool), dots=profileDots(groups);
  factionLegend();
  const t=currentTarget?point(currentTarget):null;
  $("ternary").innerHTML='<svg viewBox="0 0 440 382" xmlns="http://www.w3.org/2000/svg"><title>Diagramme ternaire de la chasse idéale</title>'+lines.join("")+'<path d="M220 30 L35 350 L405 350Z" stroke="#a5abb2" fill="none" stroke-width="1.5"/>'+shape+activeShape+(t?'<path d="M'+t[0]+' '+(t[1]-8)+' l8 8 -8 8 -8 -8Z" fill="#d9534f" stroke="#ffffff" stroke-width="2"><title>Cible '+currentTarget.map(v=>FleetSolver.balanced(currentTarget)?"33,333… %":pct(v)).join(" / ")+'</title></path>':"")+dots+'<text x="220" y="19" text-anchor="middle" fill="'+colors[0]+'" font-size="12" font-weight="600">T1 · 100 %</text><text x="29" y="369" fill="'+colors[1]+'" font-size="12" font-weight="600">T2 · 100 %</text><text x="411" y="369" text-anchor="end" fill="'+colors[2]+'" font-size="12" font-weight="600">T3 · 100 %</text></svg>';
  $("target-stats").innerHTML=labels.map((l,i)=>'<div><span style="color:'+colors[i]+'">'+l+'</span><strong>'+(currentTarget?(FleetSolver.balanced(currentTarget)?"33,333… %":pct(currentTarget[i])):"—")+'</strong></div>').join("");
  $("chart-count").textContent=groups.length+(groups.length===1?" profil":" profils")+" · "+currentPool.length+(currentPool.length===1?" vaisseau":" vaisseaux");
}
function renderCatalogue(){
  $("pool-count").textContent=currentPool.length;$("catalog-count").textContent="("+currentPool.length+")";
  $("catalog-rows").innerHTML=currentPool.map(s=>'<tr>'+[s.name,s.faction,s.type,s.chassis,fmt(s.capacity),...s.profile.map(pct)].map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("");
}
function renderResults(){
  const total=solutions.length, pages=Math.max(1,Math.ceil(total/pageSize));page=Math.min(page,pages-1);
  $("result-summary").innerHTML='<strong>'+fmt(total)+'</strong> solution'+(total===1?"":"s")+' exacte'+(total===1?"":"s")+' · '+fmt(nodes)+' nœuds entiers · '+(total?(optimal?'Minimum global de nef démontré':'Minimum de nef non certifié : limite de recherche atteinte'):'');
  if(!total){
    $("results").innerHTML='<div class="empty"><strong>'+(!currentTarget?"Cible invalide":currentPool.length?"Aucune solution exacte":"Pool vide")+'</strong>'+(!currentTarget?"Corrige les proportions de la cible.":currentPool.length?"La cible est hors de l’espace atteignable de ce pool. Élargis les filtres ou modifie la composition.":"Élargis les filtres pour inclure des vaisseaux.")+'</div>';
    $("pagination").innerHTML="";return;
  }
  $("results").innerHTML=solutions.slice(page*pageSize,(page+1)*pageSize).map((s,i)=>{
    const rank=page*pageSize+i,k=keyOf(s),added=selected.has(k);
    return '<article class="result-card '+(active===s?"active":"")+'"><header><span class="rank">SOLUTION '+String(rank+1).padStart(2,"0")+'</span><span class="badge">Exacte · '+s.types+' type'+(s.types>1?"s":"")+'</span></header>'+s.items.map(({ship,quantity})=>'<div class="ship-line"><span>'+esc(ship.name)+'</span><strong>'+fmt(quantity)+'</strong></div>').join("")+'<div class="metrics"><div><small>Cap. totale</small><strong>'+fmt(s.capacity)+'</strong></div><div><small>Cap. moyenne</small><strong>'+decimal(s.average)+'</strong></div><div><small>Nb vaisseaux</small><strong>'+fmt(s.count)+'</strong></div></div><div class="card-actions"><button class="secondary" data-view="'+rank+'">Voir le triangle</button><button class="secondary" data-add="'+rank+'" '+(added?"disabled":"")+'>'+(added?"Ajoutée ✓":"＋ Assembler")+'</button></div></article>';
  }).join("");
  $("results").querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{active=solutions[Number(b.dataset.view)];drawChart();renderResults();$("ternary").scrollIntoView({block:"nearest",behavior:"smooth"});});
  $("results").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const s=solutions[Number(b.dataset.add)];selected.set(keyOf(s),{solution:s,multiplier:1n});renderResults();renderAssembly();});
  $("pagination").innerHTML='<button class="secondary" id="prev" '+(page===0?"disabled":"")+'>← Précédent</button><span>Page '+(page+1)+' / '+fmt(pages)+'</span><button class="secondary" id="next" '+(page>=pages-1?"disabled":"")+'>Suivant →</button>';
  $("prev").onclick=()=>{page--;renderResults();};$("next").onclick=()=>{page++;renderResults();};
}
function renderAssembly(){
  let entries=[...selected.values()];
  $("export").disabled=$("copy").disabled=!entries.length;
  if(!entries.length){$("assembly").innerHTML='<div class="empty">Ajoute une ou plusieurs solutions pour composer une flotte.</div>';return;}
  $("assembly").innerHTML='<div id="selected-list">'+entries.map(({solution,multiplier},i)=>'<div class="selected-row"><span>'+esc(solution.items.map(a=>a.ship.name).join(" + "))+'</span><input aria-label="Multiplicateur solution '+(i+1)+'" type="number" min="1" step="1" max="1000000000" value="'+multiplier+'" data-mult="'+i+'"><button class="secondary" aria-label="Retirer solution '+(i+1)+'" data-remove="'+i+'">×</button></div>').join("")+'</div><div id="assembled-detail"></div>';
  $("assembly").querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{selected.delete(keyOf(entries[Number(b.dataset.remove)].solution));renderResults();renderAssembly();});
  $("assembly").querySelectorAll("[data-mult]").forEach(input=>input.onchange=()=>{
    if(!/^\d+$/.test(input.value)||BigInt(input.value)<1n||BigInt(input.value)>1000000000n){input.value=String(entries[Number(input.dataset.mult)].multiplier);return;}
    entries[Number(input.dataset.mult)].multiplier=BigInt(input.value);renderAssembledDetail();
  });
  renderAssembledDetail();
}
function assembled(){return FleetSolver.assemble([...selected.values()]);}
function renderAssembledDetail(){
  const m=assembled(),ok=FleetSolver.exact(m,currentTarget);
  $("assembled-detail").innerHTML='<div class="assembly-stats">'+[["Types",fmt(m.types)],["Vaisseaux",fmt(m.count)],["Capacité totale",fmt(m.capacity)],["Écart à la cible",ok?"0,00 %":"Invalide"]].map(([l,v])=>'<div><small>'+l+'</small><strong>'+v+'</strong></div>').join("")+'</div><div class="table-wrap"><table><thead><tr><th>Vaisseau</th><th>Cap. unitaire</th><th>Quantité</th><th>Cap. totale</th></tr></thead><tbody>'+m.items.map(({ship,quantity})=>'<tr><td>'+esc(ship.name)+'</td><td>'+fmt(ship.capacity)+'</td><td>'+fmt(quantity)+'</td><td>'+fmt(quantity*BigInt(ship.capacity))+'</td></tr>').join("")+'</tbody></table></div><p class="small muted" style="margin-top:10px">Chasse idéale : '+m.profile.map(pct).join(" / ")+' · Cap. moyenne '+decimal(m.average)+' · Cap. maximale '+fmt(m.max)+'</p>';
}
function compute(){
  clearTimeout(calculationTimer);updateStatus();
  try{
    currentPool=filterPool();renderCatalogue();currentTarget=target();
    const key=currentTarget.join(",")+"|"+currentPool.map(s=>s.id).join(",");
    if(lastKey!==key){selected.clear();active=null;lastKey=key;}
    const r=FleetSolver.solve(currentPool,currentTarget,$("sort").value);
    solutions=r.solutions;tested=r.tested;optimal=r.optimal;nodes=r.nodes;page=0;active=solutions[0]||null;$("input-error").textContent="";
  }catch(e){currentTarget=null;solutions=[];tested=0;optimal=false;nodes=0;active=null;selected.clear();lastKey="";$("input-error").textContent=e.message;}
  drawChart();renderResults();renderAssembly();
}
function schedule(){updateStatus();clearTimeout(calculationTimer);calculationTimer=setTimeout(compute,120);}
$("balance").onclick=()=>{if([1,2,3].every(i=>$("target"+i).valueAsNumber===33.33)){compute();return;}const v=100-$("target1").valueAsNumber-$("target2").valueAsNumber;if(Number.isFinite(v)&&v>=0&&v<=100)$("target3").value=String(Math.round(v*100)/100);compute();};
$("reset-filters").onclick=()=>{document.querySelectorAll("[data-filter]").forEach(e=>e.checked=true);for(let i=1;i<=3;i++){$("min"+i).value=0;$("max"+i).value=100;}$("max-cap").value="";compute();};
$("solve").onclick=compute;
$("sort").onchange=()=>{solutions.sort((a,b)=>FleetSolver.compare(a,b,$("sort").value));page=0;renderResults();};
$("clear-assembly").onclick=()=>{selected.clear();renderAssembly();renderResults();};
$("export").onclick=()=>{
  const m=assembled();const csvCell=v=>'"'+String(v).replace(/"/g,'""')+'"';
  const lines=[["Vaisseau","Faction","Type","Châssis","Capacité unitaire","Quantité","Capacité totale","T1 (%)","T2 (%)","T3 (%)"],...m.items.map(({ship,quantity})=>[ship.name,ship.faction,ship.type,ship.chassis,ship.capacity,quantity,quantity*BigInt(ship.capacity),...ship.profile.map(p=>(p/100).toFixed(2).replace(".",","))])];
  const url=URL.createObjectURL(new Blob(["\uFEFF"+lines.map(row=>row.map(csvCell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="flotte-chasse-ideale.csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$("copy").onclick=async()=>{const text=assembled().items.map(i=>i.quantity+" × "+i.ship.name).join("\n");try{await navigator.clipboard.writeText(text);$("copy").textContent="Copié ✓";setTimeout(()=>$("copy").textContent="Copier la flotte",1800);}catch{const t=document.createElement("textarea");t.value=text;document.body.append(t);t.select();const ok=document.execCommand("copy");t.remove();$("copy").textContent=ok?"Copié ✓":"Copie indisponible";setTimeout(()=>$("copy").textContent="Copier la flotte",1800);}};
document.querySelectorAll(".sidebar a[href^='#']").forEach(link=>link.addEventListener("click",()=>{
  const section=document.getElementById(link.hash.slice(1));
  if(section instanceof HTMLDetailsElement) section.open=true;
}));
makeFilters();
document.querySelectorAll(".parameters input").forEach(el=>{el.addEventListener("input",el.id==="fill"||el.id==="coherence"?updateBonus:schedule);});
$("catalog-total").textContent=CATALOGUE.length;compute();
