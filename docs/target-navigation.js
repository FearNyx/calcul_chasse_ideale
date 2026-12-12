/* Transmet uniquement la composition valide entre les deux pages, sans stockage ni serveur. */
(function () {
  "use strict";
  const inputs=[1,2,3].map(i=>document.getElementById("target"+i));
  const keys=["t1","t2","t3"];
  const basisPoints = values => {
    if(values.some(v=>!Number.isFinite(v)||v<0||v>100||Math.abs(v*100-Math.round(v*100))>1e-6))return null;
    const points=values.map(v=>Math.round(v*100));
    return points.reduce((a,b)=>a+b,0)===10000?points:null;
  };
  const query=new URLSearchParams(location.search);
  if(keys.every(k=>query.has(k)&&query.get(k).trim()!=="")) {
    const saved=basisPoints(keys.map(k=>Number(query.get(k))));
    if(saved)inputs.forEach((input,i)=>input.value=String(saved[i]/100));
  }
  function update() {
    const points=basisPoints(inputs.map(e=>e.valueAsNumber));
    const query=new URLSearchParams();
    if(points)keys.forEach((key,i)=>query.set(key,String(points[i]/100)));
    document.querySelectorAll(".sidebar a[data-page]").forEach(link=>{
      link.href=link.dataset.page+".html"+(points?"?"+query.toString():"");
    });
  }
  inputs.forEach(input=>input.addEventListener("input",update));
  // Le bouton de complément T3 modifie la valeur par programmation.
  document.getElementById("balance")?.addEventListener("click",()=>queueMicrotask(update));
  update();
})();
