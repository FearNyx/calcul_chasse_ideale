/* Moteur indépendant du DOM. Toutes les quantités et contraintes exactes
   utilisent BigInt ; les conversions décimales ne servent qu'à l'affichage. */
(function (root) {
  "use strict";
  const abs = n => n < 0n ? -n : n;
  const gcd = (a,b) => { a=abs(a); b=abs(b); while(b) [a,b]=[b,a%b]; return a; };
  const lcm = (a,b) => a/gcd(a,b)*b;
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const cross = (a,b,c) => BigInt(a[0]-c[0])*BigInt(b[1]-c[1])-BigInt(b[0]-c[0])*BigInt(a[1]-c[1]);
  const validProfile = p => Array.isArray(p) && p.length===3 && p.every(x=>Number.isSafeInteger(x)&&x>=0) && p.reduce((a,b)=>a+b,0)===10000;
  const validate = ships => {
    const ids = new Set();
    for(const s of ships) {
      if(ids.has(s.id)||!Number.isSafeInteger(s.capacity)||s.capacity<=0||!validProfile(s.profile)) throw new Error("Catalogue invalide : "+s.name);
      ids.add(s.id);
    }
  };
  function measure(items) {
    let count=0n, capacity=0n, weighted=[0n,0n,0n], max=0;
    for(const {ship,quantity} of items) {
      if(quantity<=0n) continue;
      const h=quantity*BigInt(ship.capacity);
      count+=quantity; capacity+=h; max=Math.max(max,ship.capacity);
      for(let k=0;k<3;k++) weighted[k]+=h*BigInt(ship.profile[k]);
    }
    return {items,count,capacity,weighted,max,types:items.filter(i=>i.quantity>0n).length,
      average:count?Number(capacity)/Number(count):0,
      profile:capacity?weighted.map(w=>Number(w)/Number(capacity)):null};
  }
  function exact(m,target) { return m.capacity>0n && m.weighted.every((w,k)=>w===m.capacity*BigInt(target[k])); }
  function fromWeights(ships,weights) {
    const common=ships.reduce((a,s)=>lcm(a,BigInt(s.capacity)),1n);
    const raw=weights.map((w,i)=>w*(common/BigInt(ships[i].capacity)));
    const divisor=raw.reduce(gcd,0n);
    return measure(ships.map((ship,i)=>({ship,quantity:raw[i]/divisor})));
  }
  function compare(a,b,mode="capacity") {
    const max=()=>cmp(a.max,b.max), avg=()=>cmp(a.capacity*b.count,b.capacity*a.count);
    const kinds=()=>cmp(a.types,b.types), count=()=>cmp(a.count,b.count);
    const scores=mode==="count"?[count,max,avg,kinds]:mode==="types"?[kinds,max,avg,count]:[max,avg,kinds,count];
    for(const score of scores) {const c=score(); if(c) return c;}
    return a.items.map(i=>i.ship.id).join(",").localeCompare(b.items.map(i=>i.ship.id).join(","));
  }
  function solve(ships,target,mode="capacity") {
    validate(ships);
    if(!validProfile(target)) throw new Error("La cible doit totaliser 100,00 %.");
    const results=[]; let tested=0;
    const add=(ss,ww)=>{const s=fromWeights(ss,ww); if(!exact(s,target)) throw new Error("Échec du contrôle exact"); results.push(s);};
    for(let i=0;i<ships.length;i++) {
      const a=ships[i], A=a.profile; tested++;
      if(A.every((v,k)=>v===target[k])) add([a],[1n]);
      for(let j=i+1;j<ships.length;j++) {
        const b=ships[j], B=b.profile; tested++;
        const axis=A.findIndex((v,k)=>v!==B[k]);
        if(axis!==-1) {
          const d=BigInt(A[axis]-B[axis]), v=BigInt(target[axis]-B[axis]);
          const u=v*(d<0n?-1n:1n), total=abs(d);
          if(u>0n && u<total && A.every((x,k)=>BigInt(x)*u+BigInt(B[k])*(total-u)===BigInt(target[k])*total)) add([a,b],[u,total-u]);
        }
        for(let k=j+1;k<ships.length;k++) {
          const c=ships[k], C=c.profile; tested++;
          const det=cross(A,B,C); if(det===0n) continue;
          const sign=det<0n?-1n:1n;
          const wa=cross(target,B,C)*sign, wb=cross(A,target,C)*sign, wc=abs(det)-wa-wb;
          if(wa>0n && wb>0n && wc>0n) add([a,b,c],[wa,wb,wc]);
        }
      }
    }
    results.sort((a,b)=>compare(a,b,mode));
    return {solutions:results,tested};
  }
  function assemble(entries) {
    const map=new Map();
    for(const {solution,multiplier} of entries) {
      if(multiplier<=0n) throw new Error("Le multiplicateur doit être strictement positif.");
      for(const {ship,quantity} of solution.items) {
        const old=map.get(ship.id); map.set(ship.id,{ship,quantity:(old?.quantity||0n)+quantity*multiplier});
      }
    }
    return measure([...map.values()].sort((a,b)=>a.ship.name.localeCompare(b.ship.name,"fr")));
  }
  function bonus(profile,fill,coherence) {
    const b=25*(fill/100)*(1+coherence/100), [a,c,d]=profile.map(p=>p/10000);
    return {budget:b,structure:100+b*(2*a-c),targeting:100+b*(2*c-d),attack:100+b*(2*d-a)};
  }
  const api={solve,assemble,measure,exact,compare,bonus,validProfile,validate,gcd};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  else root.FleetSolver=api;
})(typeof window!=="undefined"?window:globalThis);
