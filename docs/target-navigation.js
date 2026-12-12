/* Transmet uniquement la composition valide entre les deux pages, sans stockage ni serveur. */
(function () {
  "use strict";
  const inputs=[1,2,3].map(i=>document.getElementById("target"+i));
  const keys=["t1","t2","t3"];
  const parseTarget = values => {
    try{return FleetSolver.targetFromPercent(values,3);}catch{return null;}
  };
  const query=new URLSearchParams(location.search);
  if(keys.every(k=>query.has(k)&&query.get(k).trim()!=="")) {
    const saved=parseTarget(keys.map(k=>Number(query.get(k))));
    if(saved)inputs.forEach((input,i)=>input.value=String(FleetSolver.targetPercent(saved,i)));
  }
  function update() {
    const points=parseTarget(inputs.map(e=>e.valueAsNumber));
    const query=new URLSearchParams();
    if(points)keys.forEach((key,i)=>query.set(key,String(FleetSolver.targetPercent(points,i))));
    document.querySelectorAll(".sidebar a[data-page]").forEach(link=>{
      link.href=link.dataset.page+".html"+(points?"?"+query.toString():"");
    });
  }
  inputs.forEach(input=>input.addEventListener("input",update));
  // Le bouton de complément T3 modifie la valeur par programmation.
  document.getElementById("balance")?.addEventListener("click",()=>queueMicrotask(update));
  const bonusButton=document.getElementById("bonus-search");
  if(bonusButton){
    const status=document.getElementById("bonus-search-status");
    const bonusInputs=["bonus-structure","bonus-targeting","bonus-attack","fill","coherence"].map(id=>document.getElementById(id));
    // Sans min, l'attribut value sert de base au pas HTML : 133,333…
    // décalerait tous les incréments. Garder la valeur courante, mais ancrer
    // les flèches sur les centièmes de zéro, sans arrondir la cible initiale.
    bonusInputs.slice(0,3).forEach(input=>{
      const initial=input.value;
      input.removeAttribute("value");
      input.value=initial;
    });
    function updateBonusTotal(){
      const totalField=document.getElementById("bonus-total"), hint=document.getElementById("bonus-total-status");
      const values=bonusInputs.slice(0,3).map(e=>e.valueAsNumber);
      const total=values.reduce((a,b)=>a+b,0);
      if(!values.every(Number.isFinite)||!Number.isFinite(total)){
        totalField.value="—";hint.textContent="Renseignez les trois bonus pour afficher leur total.";return;
      }
      const difference=total-400, reached=Math.abs(difference)<1e-10;
      const format=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:12});
      totalField.value=format(reached?400:total)+" %";
      hint.textContent=reached?"Total de 400 % atteint.":difference<0?"Il manque "+format(-difference)+" point(s) pour atteindre 400 %.":"Le total dépasse 400 % de "+format(difference)+" point(s).";
      hint.textContent+=" Repère valable pour un remplissage de 200 % et une cohérence de 100 %.";
    }
    bonusInputs.slice(0,3).forEach(input=>input.addEventListener("input",updateBonusTotal));
    updateBonusTotal();
    [...inputs,...bonusInputs].forEach(input=>input.addEventListener("input",()=>{status.textContent="";}));
    const rounding=document.getElementById("bonus-rounding");
    rounding?.addEventListener("change",()=>{status.textContent="";});
    bonusButton.addEventListener("click",()=>{
      updateBonusTotal();
      try{
        const decimals=rounding?Number(rounding.value):2;
        const result=FleetSolver.inverseBonus(bonusInputs.slice(0,3).map(e=>e.valueAsNumber),bonusInputs[3].valueAsNumber,bonusInputs[4].valueAsNumber,decimals);
        inputs.forEach((input,i)=>input.value=String(FleetSolver.targetPercent(result.target,i)));
        update();
        document.getElementById("solve").click();
        const format=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:Math.max(2,decimals)});
        const profile=FleetSolver.balanced(result.target)?"équilibre exact 1:1:1":result.target.map((v,i)=>format(FleetSolver.targetPercent(result.target,i))+" %").join(" / ");
        status.textContent=(result.rounded?"Profil arrondi à "+decimals+" décimale(s) de pourcentage : ":"Profil calculé : ")+profile+". Bonus "+(result.rounded?"réellement visés":"correspondants")+" (structure / ciblage / attaque) : "+result.achieved.map(v=>format(v)+" %").join(" / ")+". Les solutions sont exactes pour ce profil"+(result.rounded?", pas pour les bonus saisis.":".");
        status.classList.toggle("error",false);
      }catch(error){status.textContent=error.message;status.classList.toggle("error",true);}
    });
  }
  update();
})();
