// Bounded model parameters and deterministic random helpers.
(() => {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const now = () => performance.now();
  const avg = a => a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
  const totalLeft = s => (s.remaining||0)+(s.riverRemaining||0);
  function randomSeed(seed) {
    return () => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }
  function shuffle(a, random) {
    a=a.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }

  // Versioned, bounded weights. One profile per search (no mutable global tuning).
  const DEFAULT=Object.freeze({cityClose:1,roadClose:1,cityGrowth:1,roadGrowth:1,
    farmFuture:1,farmContact:1,farmMerge:1,projectMerge:1,monastery:1,
    supply:1,supplyScarcity:1,refund:1,aggression:1,tempo:1});
  function profile(input=CC.trainedProfile){
    if(input?.schema!==undefined&&input.schema!==1&&input.schema!==2)throw Error("Unsupported AI profile schema");
    if(input?.featureVersion!==undefined&&input.featureVersion!=="lite05-1")throw Error("Incompatible AI feature version");
    const raw=input?.weights||input||{},out={};
    for(const [k,v] of Object.entries(DEFAULT)){
      const n=raw[k]??v;
      if(!Number.isFinite(n)||n<.25||n>3)throw Error("Invalid AI weight: "+k);
      out[k]=n;
    }
    return out;
  }
  const {unseen,totalLeft:remaining}=CC.observation;
  CC.aiParameters={clamp,avg,now,totalLeft:remaining,randomSeed,shuffle,DEFAULT,profile,unseen};

})();
