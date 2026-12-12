"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm"), path=require("node:path");
const S=require("./docs/solver.js");
const catalogue=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"docs","catalogue.js"),"utf8")+"\nCATALOGUE");
const ship=(id,capacity,profile)=>({id,name:"V"+id,capacity,profile});
const a=ship(1,1,[4000,3500,2500]),b=ship(2,1,[2500,0,7500]);
let r=S.solve([a,b],[3000,1167,5833]);assert.equal(r.solutions.length,0,"cible arrondie non exacte");
r=S.solve([a,b],[3250,1750,5000]);assert.equal(r.solutions.length,1);assert.deepEqual(r.solutions[0].items.map(i=>i.quantity),[1n,1n]);
assert.equal(S.solve([a,b],a.profile).solutions[0].types,1);
assert.equal(S.solve([a,b],[0,0,10000]).solutions.length,0);
assert.equal(S.solve([], [10000,0,0]).solutions.length,0);
const b30=ship(2,30,b.profile);r=S.solve([a,b30],[3250,1750,5000]);assert.deepEqual(r.solutions[0].items.map(i=>i.quantity),[30n,1n]);
const target=[1000,2000,7000];r=S.solve(catalogue,target);
assert.equal(catalogue.length,58);assert.equal(r.tested,32567);assert.ok(r.solutions.length>3);
const best=r.solutions[0];assert.deepEqual(best.items.map(i=>[i.ship.name,String(i.quantity)]),[["Inquadia","10"],["Iokah","50"],["Glaive","1"]]);
assert.equal(best.capacity,90n);assert.equal(best.count,61n);assert.equal(best.max,30);
for(const s of r.solutions){assert.ok(S.exact(s,target));assert.equal(s.items.map(i=>i.quantity).reduce(S.gcd,0n),1n);assert.ok(s.items.every(i=>i.quantity>0n));}
const assembly=S.assemble(r.solutions.slice(0,3).map(solution=>({solution,multiplier:1n})));
assert.equal(assembly.types,5);assert.equal(assembly.count,270n);assert.equal(assembly.capacity,359n);assert.ok(S.exact(assembly,target));
assert.equal(r.optimal,true);
const four=[ship(1,1,[6000,0,4000]),ship(2,1,[0,3000,7000]),ship(3,1,[2000,6000,2000]),ship(4,1,[4000,2000,4000])];
const t4=[3000,2750,4250];
const r4=S.solve(four,t4);
assert.equal(r4.optimal,true);assert.equal(r4.solutions[0].capacity,4n);assert.equal(r4.solutions[0].types,4);
assert.ok(r4.solutions.some(s=>s.types<=3&&s.capacity>4n));
assert.equal(S.solve(four,t4,"capacity",{nodeLimit:0}).optimal,false);
for(const [profiles,t] of [
  [[[3600,600,5800],[0,4200,5800],[1200,1800,7000],[2400,1800,5800],[3600,1200,5200]],[2160,1920,5920]],
  [[[2400,2400,5200],[3600,0,6400],[0,0,10000],[1200,3600,5200],[2400,0,7600],[3600,600,5800]],[2200,1100,6700]]
]){
  const r=S.solve(profiles.map((p,i)=>ship(i,1,p)),t);
  assert.equal(r.optimal,true);assert.equal(r.solutions[0].types,profiles.length);
  assert.equal(r.solutions[0].capacity,BigInt(profiles.length));
}

// Independent exhaustive oracle for small capacity budgets.
let state=7;const rand=n=>((state=(state*1664525+1013904223)>>>0)%n);
for(let trial=0;trial<100;trial++){
  const pool=Array.from({length:6},(_,i)=>{const a=rand(8),b=rand(9-a);return ship(i,1+rand(3),[a*1000,b*1000,10000-(a+b)*1000]);});
  const t=pool[rand(pool.length)].profile;
  // Also test mixtures whose weighted mean is representable in basis points.
  const a=pool[0],b=pool[1],c=a.capacity+b.capacity;
  const mixed=a.profile.map((v,k)=>(v*a.capacity+b.profile[k]*b.capacity)/c);
  const target=S.validProfile(mixed)&&trial%2===0?mixed:t;
  let min=BigInt(S.validProfile(mixed)&&trial%2===0?c:pool.find(s=>s.profile===t).capacity);
  function brute(i,items,cap){
    if(cap>min)return;
    if(i===pool.length){const m=S.measure(items);if(S.exact(m,target)&&m.capacity<min)min=m.capacity;return;}
    const sh=pool[i];for(let q=0n;cap+q*BigInt(sh.capacity)<=min;q++)brute(i+1,[...items,{ship:sh,quantity:q}],cap+q*BigInt(sh.capacity));
  }
  brute(0,[],0n);const result=S.solve(pool,target);
  assert.equal(result.optimal,true);assert.equal(result.solutions[0].capacity,min);
}
const countSort=S.solve(catalogue,target,"count").solutions;
assert.ok(countSort.every((s,i)=>i===0||countSort[i-1].count<=s.count));
const bonus=S.bonus([1500,3000,5500],200,100);assert.equal(bonus.budget,100);assert.ok(Math.abs(bonus.structure-100)<1e-8);assert.ok(Math.abs(bonus.targeting-105)<1e-8);assert.ok(Math.abs(bonus.attack-195)<1e-8);
assert.throws(()=>S.solve(catalogue,[1,2,3]));
console.log("Tests OK :",r.tested,"ensembles examinés,",r.solutions.length,"solutions exactes ; assemblage",assembly.types,"types.");

// La cible spéciale conserve un tiers exact ; le catalogue reste en points de base.
const balancedPool=catalogue.filter(s=>["Ition","Rorkh"].includes(s.name));
const balancedTarget=[3333,3333,3333];
assert.equal(S.validProfile(balancedTarget),false);
assert.equal(S.validTarget(balancedTarget),true);
assert.equal(S.validTarget([3333,3333,3332]),false);
const balancedResult=S.solve(balancedPool,balancedTarget);
assert.equal(balancedResult.optimal,true);
assert.equal(balancedResult.solutions[0].capacity,9n);
assert.deepEqual(balancedResult.solutions[0].items.map(i=>[i.ship.name,String(i.quantity)]),[["Ition","2"],["Rorkh","7"]]);
assert.ok(S.exact(balancedResult.solutions[0],balancedTarget));
assert.equal(S.exact(balancedResult.solutions[0],[3333,3333,3334]),false);
const doubled=S.assemble([{solution:balancedResult.solutions[0],multiplier:2n}]);
assert.ok(S.exact(doubled,balancedTarget));
assert.equal(doubled.capacity,18n);
assert.equal(S.solve([balancedPool[0]],balancedTarget).solutions.length,0);
const symmetric=[ship(100,1,[10000,0,0]),ship(101,1,[0,10000,0]),ship(102,1,[0,0,10000])];
const triangle=S.solve(symmetric,balancedTarget);
assert.equal(triangle.solutions[0].capacity,3n);
assert.ok(S.exact(triangle.solutions[0],balancedTarget));
assert.ok(S.solve(catalogue,balancedTarget).solutions.some(s=>s.items.length===2&&s.items.some(i=>i.ship.name==="Ition"&&i.quantity===2n)&&s.items.some(i=>i.ship.name==="Rorkh"&&i.quantity===7n)));
const balancedBonus=S.bonus(balancedTarget,200,100);
assert.ok(Math.abs(balancedBonus.structure-balancedBonus.targeting)<1e-10);
assert.ok(Math.abs(balancedBonus.structure-balancedBonus.attack)<1e-10);
console.log("Équilibre exact OK : Ition × 2 + Rorkh × 7, triangle, assemblage, bonus.");

// Inversion de la matrice des bonus : aller-retour, extrêmes et cas invalides.
for(const profile of [[1500,3000,5500],[10000,0,0],[0,10000,0],[0,0,10000],[3333,3333,3333]]){
 for(const [fill,coherence] of [[200,100],[150,70],[25,0]]){
  const forward=S.bonus(profile,fill,coherence);
  const inverse=S.inverseBonus([forward.structure,forward.targeting,forward.attack],fill,coherence);
  assert.deepEqual(inverse.target,profile);
  assert.equal(inverse.rounded,false);
 }
}
assert.throws(()=>S.inverseBonus([100,100,100],0,100),/strictement positif/);
assert.throws(()=>S.inverseBonus([100,100,100],200,100),/incompatibles/);
assert.throws(()=>S.inverseBonus([400,100,-100],200,100),/incompatibles/);
for(const params of [[[NaN,100,200],200,100],[[100,105,195],-1,100],[[100,105,195],200,101],[[100,105],200,100]])
 assert.throws(()=>S.inverseBonus(...params));
const inverseRounded=S.inverseBonus([120,130,150],200,100);
assert.equal(inverseRounded.rounded,true);
assert.ok(S.validTarget(inverseRounded.target));
assert.ok(inverseRounded.target.every((v,i)=>Math.abs(S.targetPercent(inverseRounded.target,i)/100-inverseRounded.profile[i])<=0.0001));
const roundForward=S.bonus(inverseRounded.target,200,100);
assert.deepEqual(inverseRounded.achieved,[roundForward.structure,roundForward.targeting,roundForward.attack]);
const inverseBalanced=S.inverseBonus([400/3,400/3,400/3],200,100);
assert.ok(S.solve(balancedPool,inverseBalanced.target).solutions.some(s=>s.capacity===9n));
console.log("Matrice inverse OK : aller-retour, équilibre exact, extrêmes, erreurs et arrondi documenté.");

// Retour à la précision de deux décimales, sans arrondir silencieusement la saisie.
assert.deepEqual(S.targetFromPercent([40.01,35,24.99]),[4001,3500,2499]);
assert.throws(()=>S.targetFromPercent([40.00125,35,24.99875]),/2 décimales/);
assert.equal(S.validTarget([4000125,3500000,2499875]),false);
assert.ok(S.validProfile(S.inverseBonus([120,130,150],200,100).target));

for(const decimals of [0,1,2,3]){
 const result=S.inverseBonus([120,130,150],200,100,decimals);
 const percentages=result.target.map((v,i)=>S.targetPercent(result.target,i));
 assert.ok(S.validTarget(result.target));
 assert.ok(percentages.every(v=>Math.abs(v*10**decimals-Math.round(v*10**decimals))<1e-6));
 assert.ok(percentages.every((v,i)=>Math.abs(v/100-result.profile[i])<=1/(100*10**decimals)));
 assert.deepEqual(S.inverseBonus([400/3,400/3,400/3],200,100,decimals).target,[3333,3333,3333]);
}
assert.throws(()=>S.inverseBonus([120,130,150],200,100,4),/entre 0 et 3/);
const milli=S.targetFromPercent([40.005,35,24.995],3);
const milliPool=[ship(201,1,[4001,3500,2499]),ship(202,1,[4000,3500,2500])];
const milliResult=S.solve(milliPool,milli);
assert.equal(milliResult.optimal,true);
assert.equal(milliResult.bestCapacity,2n);
assert.ok(S.exact(milliResult.solutions[0],milli));
const milliBonus=S.bonus(milli,200,100);
assert.deepEqual(S.inverseBonus([milliBonus.structure,milliBonus.targeting,milliBonus.attack],200,100,3).target,milli);
console.log("Arrondi 0 à 3 OK : précision choisie, équilibre exact, inversion et optimum entier.");
