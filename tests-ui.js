/* Contrôles de logique d'interface sans navigateur : calcul, pagination,
   validation et transmission de la cible. Le rendu CSS n'est pas testé ici. */
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=name=>fs.readFileSync(path.join(__dirname,"docs",name),"utf8");
const catalogue=vm.runInNewContext(source("catalogue.js")+"\nCATALOGUE");
const solver=require("./docs/solver.js");
function harness(search="",rounding=false){
  const elements=new Map(),links=[{dataset:{page:"index"}},{dataset:{page:"avance"}}];
  function element(value=""){
    return {value,textContent:"",innerHTML:"",hidden:false,classList:{toggle(){}},listeners:{},
      removeAttribute(name){(this.removedAttributes??=[]).push(name);},
      get valueAsNumber(){return this.value===""?NaN:Number(this.value);},
      addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);},
      click(){this.dispatch("click");},
      dispatch(name){(this.listeners[name]||[]).forEach(fn=>fn());this["on"+name]?.();}
    };
  }
  for(const id of ["target1","target2","target3","target-sum","target-bar","balance","solve","input-error","simple-table","empty-results","results","pagination","result-summary","prev","next","bonus-structure","bonus-targeting","bonus-attack","fill","coherence","bonus-search","bonus-search-status","bonus-total"])
    elements.set(id,element());
  [1,2,3].map(i=>source("index.html").match(new RegExp('id="target'+i+'"[^>]*value="([^\"]+)"'))[1]).forEach((value,i)=>elements.get("target"+(i+1)).value=value);
  for(const id of ["bonus-structure","bonus-targeting","bonus-attack","fill","coherence"])
    elements.get(id).value=source("index.html").match(new RegExp('id="'+id+'"[^>]*value="([^"]+)"'))[1];
  if(rounding){elements.set("bonus-rounding",element("2"));}
  const context=vm.createContext({document:{getElementById:id=>elements.get(id),querySelectorAll:()=>links},location:{search},URLSearchParams,queueMicrotask:fn=>queued.push(fn),CATALOGUE:catalogue,FleetSolver:solver,setTimeout:fn=>{fn();},clearTimeout(){}});
  const queued=[];
  vm.runInContext(source("target-navigation.js"),context);
  vm.runInContext(source("simple.js"),context);
  return {elements,links,queued};
}
// Rendu réel du diagramme avancé, sans lancer les autres panneaux.
const chartElements=new Map(["ternary","target-stats","chart-count","faction-legend"].map(id=>[id,{innerHTML:"",textContent:""}]));
const chartContext=vm.createContext({document:{getElementById:id=>chartElements.get(id)},FleetSolver:solver});
vm.runInContext(source("app.js").split("function renderCatalogue(){")[0],chartContext);
const chartShip=(id,name,faction,profile=[4500,1000,4500])=>({id,name,faction,profile});
function drawPool(pool,selectedId=null){
 chartContext.fixture=pool;chartContext.selectedId=selectedId;
 vm.runInContext('currentPool=fixture;active=selectedId===null?null:{items:[{ship:fixture.find(s=>s.id===selectedId)}]};currentTarget=[3333,3333,3333];drawChart();',chartContext);
 return chartElements.get("ternary").innerHTML;
}
const zetran=chartShip(1,"Ition","Zetran");
let chart=drawPool([zetran]);
assert.match(chart,/<circle[^>]*fill="#009e73"/);
assert.match(chart,/<title>Ition — Zetran — 45,00 % \/ 10,00 % \/ 45,00 %<\/title>/);
assert.match(chartElements.get("faction-legend").innerHTML,/Zetran/);
chart=drawPool([zetran,chartShip(2,"Autre Zetran","Zetran")]);
assert.equal((chart.match(/<circle /g)||[]).length,1);
assert.match(chart,/<circle[^>]*fill="#009e73"/);
assert.match(chart,/Autre Zetran/);
chart=drawPool([zetran,chartShip(3,"Autre faction","Duc")],1);
assert.equal((chart.match(/<circle /g)||[]).length,1);
assert.match(chart,/<circle[^>]*fill="#8b98a5"[^>]*stroke="#222"/);
assert.match(chart,/<title>Ition[\s\S]*Autre faction — Duc/);
assert.equal(chartElements.get("chart-count").textContent,"1 profil · 2 vaisseaux");
for(const faction of ["aucune","",null,undefined]){
 chart=drawPool([chartShip(4,"Neutre <&>",faction)]);
 assert.match(chart,/<circle[^>]*fill="#8b98a5"/);
 assert.match(chart,/Neutre &lt;&amp;&gt; — Sans faction/);
}
chart=drawPool([zetran,chartShip(4,"Neutre","aucune")]);
assert.match(chart,/<circle[^>]*fill="#8b98a5"/);
chart=drawPool([zetran,chartShip(5,"Rorkh","Melrehns",[3000,4000,3000])]);
assert.equal((chart.match(/<circle /g)||[]).length,2);
assert.match(chart,/<circle[^>]*fill="#009e73"/);
assert.match(chart,/<circle[^>]*fill="#9c4938"/);
assert.equal((drawPool([]).match(/<circle /g)||[]).length,0);
chart=drawPool(catalogue);
assert.equal((chart.match(/<circle /g)||[]).length,new Set(catalogue.map(s=>s.profile.join(","))).size);
for(const ship of catalogue)assert.ok(chart.includes(ship.name.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))));
console.log("Diagramme OK : couleurs par faction, profils regroupés, gris partagé/neutre, titres complets, sélection et filtres.");

const {elements,links,queued}=harness("?t1=10&t2=20&t3=70");
const get=id=>elements.get(id);
assert.equal(get("result-summary").innerHTML,'<strong>461</strong> solutions exactes · Classement : capacité totale de nef.');
assert.match(get("results").innerHTML,/10.*Inquadia.*50.*Iokah/);
assert.equal((get("results").innerHTML.match(/<tr>/g)||[]).length,15);
assert.equal(links[1].href,"avance.html?t1=10&t2=20&t3=70");
get("next").onclick();assert.match(get("pagination").innerHTML,/Page 2/);
get("target1").value="20";get("target1").dispatch("input");
assert.match(get("input-error").textContent,/100/);assert.equal(get("simple-table").hidden,true);
get("balance").dispatch("click");queued.splice(0).forEach(fn=>fn());
assert.equal(get("target3").value,"60");assert.equal(get("input-error").textContent,"");
assert.equal(links[1].href,"avance.html?t1=20&t2=20&t3=60");
const restored=harness("?t1=17.5&t2=7.5&t3=75");
assert.equal(restored.elements.get("target1").value,"17.5");
assert.equal(restored.links[0].href,"index.html?t1=17.5&t2=7.5&t3=75");
const invalid=harness("?t1=100&t2=100&t3=100");
assert.equal(invalid.elements.get("target1").value,"33.33");
for(const name of ["index.html","avance.html"]){
  const html=source(name),nav=html.match(/<nav class="sidebar"[\s\S]*?<\/nav>/)[0];
  assert.equal((nav.match(/<a\b/g)||[]).length,2);
  assert.match(nav,/index\.html/);assert.match(nav,/avance\.html/);
}
assert.doesNotMatch(source("index.html"),/id="ternary"|id="method"|id="categorical-filters"/);
assert.match(source("avance.html"),/id="ternary"/);assert.match(source("avance.html"),/id="method"/);
console.log("Tests d'interface OK : 2 onglets, 461 solutions, pagination, validation, transfert de cible.");

const balanced=harness();
assert.equal(balanced.elements.get("input-error").textContent,"");
assert.match(balanced.elements.get("target-sum").textContent,/équilibre exact 1:1:1/);
assert.equal(balanced.links[1].href,"avance.html?t1=33.33&t2=33.33&t3=33.33");
balanced.elements.get("balance").dispatch("click");
assert.equal(balanced.elements.get("target3").value,"33.33");
assert.equal(balanced.elements.get("input-error").textContent,"");
const balancedRestored=harness("?t1=33.33&t2=33.33&t3=33.33");
assert.equal(balancedRestored.elements.get("input-error").textContent,"");
for(const name of ["index.html","avance.html"]){
 assert.equal((source(name).match(/value="33.33"/g)||[]).length,3);
}
console.log("Interface équilibre OK : défaut, validation, complément T3, navigation.");

const inverse=harness();
const inverseGet=id=>inverse.elements.get(id);
inverseGet("bonus-search").click();
assert.equal(inverseGet("target1").value,"33.33");
assert.equal(inverseGet("bonus-search-status").textContent,"");
assert.equal(inverseGet("bonus-search-status").hidden,true);
assert.equal(inverseGet("input-error").textContent,"");
["100","105","195"].forEach((value,i)=>inverseGet(["bonus-structure","bonus-targeting","bonus-attack"][i]).value=value);
inverseGet("bonus-search").click();
assert.deepEqual([1,2,3].map(i=>inverseGet("target"+i).value),["15","30","55"]);
assert.equal(inverse.links[1].href,"avance.html?t1=15&t2=30&t3=55");
assert.equal(inverseGet("input-error").textContent,"");
const prior=inverseGet("results").innerHTML;
inverseGet("bonus-structure").value="999";
inverseGet("bonus-search").click();
assert.match(inverseGet("input-error").textContent,/incompatibles/);
assert.equal(inverseGet("bonus-search-status").hidden,true);
assert.equal(inverseGet("target1").value,"15");
assert.equal(inverseGet("results").innerHTML,prior);
inverseGet("bonus-structure").value="100";inverseGet("bonus-structure").dispatch("input");
assert.equal(inverseGet("bonus-search-status").textContent,"");
["120","130","150"].forEach((value,i)=>inverseGet(["bonus-structure","bonus-targeting","bonus-attack"][i]).value=value);
inverseGet("bonus-search").click();
assert.match(inverseGet("bonus-search-status").textContent,/Profil arrondi/);
assert.match(inverseGet("bonus-search-status").textContent,/pas pour les bonus saisis/);
assert.equal(inverseGet("input-error").textContent,"");
for(const name of ["index.html","avance.html"]){
 for(const id of ["bonus-structure","bonus-targeting","bonus-attack","bonus-search","bonus-search-status","fill","coherence"])
  assert.equal((source(name).match(new RegExp('id="'+id+'"','g'))||[]).length,1);
}
console.log("Recherche inverse UI OK : équilibre, cible calculée, recherche, navigation, erreurs et arrondi explicite.");

const precise=harness("?t1=40.01&t2=35&t3=24.99");
assert.equal(precise.elements.get("target1").value,"40.01");
assert.equal(precise.elements.get("input-error").textContent,"");
assert.equal(precise.links[1].href,"avance.html?t1=40.01&t2=35&t3=24.99");
precise.elements.get("balance").click();
assert.equal(precise.elements.get("target3").value,"24.99");
precise.elements.get("target1").value="40.00125";
precise.elements.get("target1").dispatch("input");
assert.match(precise.elements.get("input-error").textContent,/2 décimales/);
assert.equal((source("index.html").match(/id="target[123]"[^>]*step="0.01"/g)||[]).length,3);
assert.equal((source("avance.html").match(/id="target[123]"[^>]*step="0.001"/g)||[]).length,3);
console.log("Précision UI OK : deux décimales et rejet des saisies plus précises.");

const roundingControls=harness("",true);
const roundingGet=id=>roundingControls.elements.get(id);
for(const digits of [0,1,2,3]){
 roundingGet("bonus-rounding").value=String(digits);
 ["120","130","150"].forEach((value,i)=>roundingGet(["bonus-structure","bonus-targeting","bonus-attack"][i]).value=value);
 roundingGet("bonus-search").click();
 assert.match(roundingGet("bonus-search-status").textContent,new RegExp("arrondi à "+digits));
 assert.ok([1,2,3].every(i=>Math.abs(Number(roundingGet("target"+i).value)*10**digits-Math.round(Number(roundingGet("target"+i).value)*10**digits))<1e-6));
}
[1,2,3].forEach(i=>chartElements.set("target"+i,{valueAsNumber:Number(roundingGet("target"+i).value)}));
const advancedRounded=vm.runInContext('target()',chartContext);
assert.ok(solver.validTarget(Array.from(advancedRounded)));
vm.runInContext('currentTarget=target();drawChart()',chartContext);
assert.match(chartElements.get("target-stats").innerHTML,/27,143/);
assert.match(roundingControls.links[1].href,/27.143/);
assert.doesNotMatch(source("index.html"),/id="bonus-rounding"/);
assert.match(source("avance.html"),/value="2" selected/);
roundingGet("bonus-rounding").dispatch("change");
assert.equal(roundingGet("bonus-search-status").textContent,"");
console.log("Arrondi avancé OK : choix 0 à 3, cible, diagramme et navigation.");

const totalHarness=harness();
const totalGet=id=>totalHarness.elements.get(id);
assert.equal(totalGet("bonus-total").value,"400 %");
function setBonuses(values){
 ["bonus-structure","bonus-targeting","bonus-attack"].forEach((id,i)=>totalGet(id).value=values[i]);
 totalGet("bonus-attack").dispatch("input");
}
setBonuses(["100","105","194.99"]);
assert.equal(totalGet("bonus-total").value,"399,99 %");
setBonuses(["100","105","195.01"]);
assert.equal(totalGet("bonus-total").value,"400,01 %");
setBonuses(["100","105","194.999"]);
assert.equal(totalGet("bonus-total").value,"399,999 %");
setBonuses(["100","105",""]);
assert.equal(totalGet("bonus-total").value,"—");
setBonuses(["100","105","195"]);
assert.equal(totalGet("bonus-total").value,"400 %");
for(const page of ["index.html","avance.html"])
 assert.match(source(page),/id="bonus-total"[^>]*readonly/);
console.log("Total des bonus OK : initialisation, mise à jour immédiate, précision et champ en lecture seule dans les deux pages.");

const spinner=harness();
for(const id of ["bonus-structure","bonus-targeting","bonus-attack"]){
 assert.ok(spinner.elements.get(id).removedAttributes.includes("value"));
 assert.equal(spinner.elements.get(id).value,"133.33333333333333");
 for(const page of ["index.html","avance.html"])
  assert.match(source(page),new RegExp('id="'+id+'" step="0.01"'));
}
assert.equal(spinner.elements.get("bonus-total").value,"400 %");
for(const page of ["index.html","avance.html"]){
 assert.match(source(page),/id="fill"[^>]*step="1"/);
 assert.match(source(page),/id="coherence"[^>]*step="1"/);
}
console.log("Configuration des flèches OK : pas explicites, base à zéro et équilibre initial préservé.");

for(const page of ["index.html","avance.html"]){
 const section=source(page).split('<details class="bonus inverse-bonus">')[1].split('</details>')[0];
 assert.equal((section.match(/<p\b/g)||[]).length,1);
 assert.match(section,/id="bonus-search-status" hidden/);
 assert.doesNotMatch(section,/bonus-total-status/);
}
assert.equal(inverseGet("bonus-search-status").hidden,false);
console.log("Messages allégés OK : seul l’arrondi est affiché dans la recherche par bonus.");
