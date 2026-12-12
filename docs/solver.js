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
  // Marqueur historique de l’équilibre exact 1:1:1, indépendant de la précision.
  const balanced = p => Array.isArray(p) && p.length===3 && p.every(v=>v===3333);
  const milliTarget=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isSafeInteger(v)&&v>=0)&&p.reduce((a,b)=>a+b,0)===100000;
  const validTarget = p => validProfile(p) || balanced(p) || milliTarget(p);
  const compactMilli=p=>p.every(v=>v%10===0)?p.map(v=>v/10):p;
  const targetPercent=(p,i)=>p[i]/(milliTarget(p)?1000:100);
  function percentPoints(value,decimals=2){
    if(!Number.isInteger(decimals)||decimals<0||decimals>3)throw Error("Choisissez un arrondi entre 0 et 3 décimales.");
    const n=Number(value), scaled=n*10**decimals;
    if(value===""||!Number.isFinite(n)||n<0||n>100||Math.abs(scaled-Math.round(scaled))>1e-6)
      throw Error("Les proportions doivent être comprises entre 0 et 100 %, avec au plus "+decimals+" décimales.");
    return Math.round(scaled);
  }
  function targetFromPercent(values,decimals=2){
    const points=values.map(v=>percentPoints(v,decimals));
    if(points.length===3&&points.every(v=>v===33.33*10**decimals))return [3333,3333,3333];
    if(points.length!==3||points.reduce((a,b)=>a+b,0)!==100*10**decimals)throw Error("La composition cible doit totaliser exactement 100 %.");
    return decimals===3?compactMilli(points):points.map(v=>v*10**(2-decimals));
  }
  const targetScale = p => balanced(p) ? 3 : milliTarget(p) ? 10 : 1;
  const targetPoints = p => balanced(p) ? [10000,10000,10000] : p;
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
  function exact(m,target) {
    const scale=BigInt(targetScale(target)), goal=targetPoints(target);
    return m.capacity>0n && m.weighted.every((w,k)=>w*scale===m.capacity*BigInt(goal[k]));
  }
  function fromWeights(ships,weights) {
    const common=ships.reduce((a,s)=>lcm(a,BigInt(s.capacity)),1n);
    const raw=weights.map((w,i)=>w*(common/BigInt(ships[i].capacity)));
    const divisor=raw.reduce(gcd,0n);
    return measure(ships.map((ship,i)=>({ship,quantity:raw[i]/divisor})));
  }
  function compare(a,b,mode="capacity") {
    const max=()=>cmp(a.max,b.max), avg=()=>cmp(a.capacity*b.count,b.capacity*a.count);
    const kinds=()=>cmp(a.types,b.types), count=()=>cmp(a.count,b.count);
    const scores=mode==="count"?[count,max,avg,kinds]:mode==="types"?[kinds,max,avg,count]:[()=>cmp(a.capacity,b.capacity),kinds,count,max,avg];
    for(const score of scores) {const c=score(); if(c) return c;}
    return a.items.map(i=>i.ship.id).join(",").localeCompare(b.items.map(i=>i.ship.id).join(","));
  }
  function compact(ships,target,mode="capacity") {
    validate(ships);
    if(!validTarget(target)) throw new Error("La cible doit totaliser 100,00 %.");
    const results=[]; let tested=0;
    const add=(ss,ww)=>{const s=fromWeights(ss,ww); if(!exact(s,target)) throw new Error("Échec du contrôle exact"); results.push(s);};
    const scale=targetScale(target), goal=targetPoints(target);
    for(let i=0;i<ships.length;i++) {
      const a=ships[i], A=a.profile.map(v=>v*scale); tested++;
      if(A.every((v,k)=>v===goal[k])) add([a],[1n]);
      for(let j=i+1;j<ships.length;j++) {
        const b=ships[j], B=b.profile.map(v=>v*scale); tested++;
        const axis=A.findIndex((v,k)=>v!==B[k]);
        if(axis!==-1) {
          const d=BigInt(A[axis]-B[axis]), v=BigInt(goal[axis]-B[axis]);
          const u=v*(d<0n?-1n:1n), total=abs(d);
          if(u>0n && u<total && A.every((x,k)=>BigInt(x)*u+BigInt(B[k])*(total-u)===BigInt(goal[k])*total)) add([a,b],[u,total-u]);
        }
        for(let k=j+1;k<ships.length;k++) {
          const c=ships[k], C=c.profile.map(v=>v*scale); tested++;
          const det=cross(A,B,C); if(det===0n) continue;
          const sign=det<0n?-1n:1n;
          const wa=cross(goal,B,C)*sign, wb=cross(A,goal,C)*sign, wc=abs(det)-wa-wb;
          if(wa>0n && wb>0n && wc>0n) add([a,b,c],[wa,wb,wc]);
        }
      }
    }
    results.sort((a,b)=>compare(a,b,mode));
    return {solutions:results,tested};
  }
  // Integer linear optimization: branch on quantities, bound by incumbent
  // capacity and by the continuous convex hull of remaining residual vectors.
  // All pruning uses exact integer arithmetic, never floating point.
  function optimize(ships,target,seed,nodeLimit) {
    let best=seed, nodes=0, stopped=false;
    const scale=targetScale(target), goal=targetPoints(target);
    const improvements=[];
    // Large ships first; close profiles last, so they can repair residuals.
    const ss=[...ships].sort((a,b)=>b.capacity-a.capacity ||
      (Math.abs(b.profile[0]*scale-goal[0])+Math.abs(b.profile[1]*scale-goal[1]))-
      (Math.abs(a.profile[0]*scale-goal[0])+Math.abs(a.profile[1]*scale-goal[1])));
    const d=ss.map(s=>({c:BigInt(s.capacity),u:BigInt(s.profile[0]*scale-goal[0]),v:BigInt(s.profile[1]*scale-goal[1])}));
    const hull=points=>{
      const p=[...new Map(points.map(p=>[p.join(","),p])).values()].sort((a,b)=>cmp(a[0],b[0])||cmp(a[1],b[1]));
      if(p.length<2)return p;
      const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      const chain=ps=>{const out=[];for(const p of ps){while(out.length>=2&&turn(out.at(-2),out.at(-1),p)<=0n)out.pop();out.push(p);}return out;};
      return [...chain(p).slice(0,-1),...chain([...p].reverse()).slice(0,-1)];
    };
    const bounds=d.map((_,i)=>{
      const h=hull([[0n,0n],...d.slice(i).map(s=>[s.u,s.v])]);
      const axes=[[1n,0n],[-1n,0n],[0n,1n],[0n,-1n]];
      if(h.length>=2)for(let k=0;k<h.length;k++){
        const a=h[k],b=h[(k+1)%h.length];axes.push([b[1]-a[1],a[0]-b[0]]);
      }
      return axes.map(([a,b])=>[a,b,h.reduce((m,p)=>{const v=a*p[0]+b*p[1];return v>m?v:m;},0n)]);
    });
    const suffixGcd=d.map((_,i)=>d.slice(i).reduce(([a,b],s)=>[gcd(a,s.c*s.u),gcd(b,s.c*s.v)],[0n,0n]));
    const q=Array(d.length).fill(0n);
    function visit(i,c,x,y) {
      if(++nodes>nodeLimit){stopped=true;return;}
      if(c>0n&&x===0n&&y===0n){
        const m=measure(ss.flatMap((ship,k)=>q[k]>0n?[{ship,quantity:q[k]}]:[]));
        if(!exact(m,target))throw Error("Échec du contrôle entier");
        if(m.capacity<best.capacity){best=m;improvements.push(m);}
        return; // adding positive capacity cannot improve this branch
      }
      if(i===d.length)return;
      const budget=best.capacity-1n-c;
      if(budget<=0n)return;
      const [gx,gy]=suffixGcd[i];
      if((gx?x%gx!==0n:x!==0n)||(gy?y%gy!==0n:y!==0n))return;
      // -residual must belong to budget * convex hull(0, remaining profiles).
      for(const [a,b,m] of bounds[i])if(-a*x-b*y>budget*m)return;
      const {c:h,u,v}=d[i];
      if(i===d.length-1){
        const du=h*u,dv=h*v;
        const z=du?(-x)/du:dv?(-y)/dv:1n;
        if(z>=0n&&z*h<=budget&&x+z*du===0n&&y+z*dv===0n){
          q[i]=z;visit(i+1,c+z*h,0n,0n);q[i]=0n;
        }
        return;
      }
      // Zero first: inexpensive ships are explored before adding larger ones.
      for(let z=0n;z*h<=best.capacity-1n-c&&!stopped;z++){
        q[i]=z;visit(i+1,c+z*h,x+z*h*u,y+z*h*v);
      }
      q[i]=0n;
    }
    visit(0,0n,0n,0n);
    return {best,improvements,nodes,optimal:!stopped};
  }
  function solve(ships,target,mode="capacity",options={}) {
    const r=compact(ships,target,"capacity");
    if(!r.solutions.length)return {...r,nodes:0,optimal:true};
    const opt=optimize(ships,target,r.solutions[0],options.nodeLimit??50000);
    const solutions=[...opt.improvements,...r.solutions];
    solutions.sort((a,b)=>compare(a,b,mode));
    return {solutions,tested:r.tested,nodes:opt.nodes,optimal:opt.optimal,bestCapacity:opt.best.capacity};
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
    const b=25*(fill/100)*(1+coherence/100), [a,c,d]=profile.map(p=>balanced(profile)?1/3:p/(milliTarget(profile)?100000:10000));
    return {budget:b,structure:100+b*(2*a-c),targeting:100+b*(2*c-d),attack:100+b*(2*d-a)};
  }
  // M = [[2,-1,0],[0,2,-1],[-1,0,2]], det(M)=7.
  // M^-1 = [[4,2,1],[1,4,2],[2,1,4]] / 7.
  // Inversion numérique, puis projection documentée sur la grille des cibles.
  function inverseBonus(values,fill,coherence,decimals=2) {
    if(!Number.isInteger(decimals)||decimals<0||decimals>3)throw Error("Choisissez un arrondi entre 0 et 3 décimales.");
    const total=100*10**decimals;
    if(!Array.isArray(values)||values.length!==3||values.some(v=>!Number.isFinite(v)))
      throw Error("Renseignez les trois bonus finaux en pourcentage (100 % = valeur de base).");
    if(!Number.isFinite(fill)||fill<0||!Number.isFinite(coherence)||coherence<0||coherence>100)
      throw Error("Remplissage positif ou nul et cohérence entre 0 et 100 % requis.");
    const budget=25*(fill/100)*(1+coherence/100);
    if(!Number.isFinite(budget)||budget===0)throw Error("Un remplissage strictement positif est nécessaire pour retrouver une chasse unique.");
    const q=values.map(v=>(v-100)/budget);
    const raw=[[4,2,1],[1,4,2],[2,1,4]].map(row=>row.reduce((a,v,i)=>a+v*q[i],0)/7);
    const epsilon=1e-10;
    if(raw.some(v=>!Number.isFinite(v)||v < -epsilon||v > 1+epsilon)||Math.abs(raw.reduce((a,b)=>a+b,0)-1)>epsilon)
      throw Error("Bonus incompatibles : ils doivent correspondre à un profil non négatif de somme 100 % et totaliser "+(300+budget).toLocaleString("fr-FR")+" % avec ce remplissage et cette cohérence.");
    let target;
    if(raw.every(v=>Math.abs(v-1/3)<=epsilon))target=[3333,3333,3333];
    else {
      const points=raw.map(v=>Math.min(1,Math.max(0,v))*total);
      target=points.map(Math.floor);
      const order=[0,1,2].sort((a,b)=>(points[b]-target[b])-(points[a]-target[a])||a-b);
      const missing=total-target.reduce((a,b)=>a+b,0);
      for(let i=0;i<missing;i++)target[order[i%3]]++;
      target=decimals===3?compactMilli(target):target.map(v=>v*10**(2-decimals));
    }
    const achieved=bonus(target,fill,coherence);
    const actual=[achieved.structure,achieved.targeting,achieved.attack];
    return {target,profile:raw,achieved:actual,rounded:raw.some((v,i)=>Math.abs(v-(balanced(target)?1/3:targetPercent(target,i)/100))>epsilon)};
  }
  const api={solve,assemble,measure,exact,compare,bonus,inverseBonus,targetPercent,targetFromPercent,percentPoints,validProfile,validTarget,balanced,validate,gcd};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  else root.FleetSolver=api;
})(typeof window!=="undefined"?window:globalThis);
