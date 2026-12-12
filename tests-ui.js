/* Contrôles de logique d'interface sans navigateur : calcul, pagination,
   validation et transmission de la cible. Le rendu CSS n'est pas testé ici. */
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=name=>fs.readFileSync(path.join(__dirname,"docs",name),"utf8");
const catalogue=vm.runInNewContext(source("catalogue.js")+"\nCATALOGUE");
const solver=require("./docs/solver.js");
function harness(search=""){
  const elements=new Map(),links=[{dataset:{page:"index"}},{dataset:{page:"avance"}}];
  function element(value=""){
    return {value,textContent:"",innerHTML:"",hidden:false,classList:{toggle(){}},listeners:{},
      get valueAsNumber(){return this.value===""?NaN:Number(this.value);},
      addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);},
      dispatch(name){(this.listeners[name]||[]).forEach(fn=>fn());this["on"+name]?.();}
    };
  }
  for(const id of ["target1","target2","target3","target-sum","target-bar","balance","solve","input-error","simple-table","empty-results","results","pagination","result-summary","prev","next"])
    elements.set(id,element());
  [1,2,3].map(i=>source("index.html").match(new RegExp('id="target'+i+'"[^>]*value="([^\"]+)"'))[1]).forEach((value,i)=>elements.get("target"+(i+1)).value=value);
  const context=vm.createContext({document:{getElementById:id=>elements.get(id),querySelectorAll:()=>links},location:{search},URLSearchParams,queueMicrotask:fn=>queued.push(fn),CATALOGUE:catalogue,FleetSolver:solver,setTimeout:fn=>{fn();},clearTimeout(){}});
  const queued=[];
  vm.runInContext(source("target-navigation.js"),context);
  vm.runInContext(source("simple.js"),context);
  return {elements,links,queued};
}
const {elements,links,queued}=harness("?t1=10&t2=20&t3=70");
const get=id=>elements.get(id);
assert.match(get("result-summary").innerHTML,/461/);assert.match(get("result-summary").innerHTML,/Minimum global démontré/);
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
