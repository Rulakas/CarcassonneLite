/* Dedicated browser worker. No network or actual deck. */
importScripts('tiles.js','extensions.js','core/geometry.js','core/topology.js','core/scoring.js','core/observation.js','rules.js','ai-profile.js','ai/parameters.js','ai/probabilities.js','ai/projects.js','ai/resources.js','ai/ownership.js','ai/evaluation.js','ai/utility.js','ai/candidates.js','ai.js','ai-search.js');
self.onmessage=e=>{
  try{
    const {state,options,packs,requestId,deadline}=e.data;
    const remaining=Math.max(1,deadline-Date.now());
    options.settings={...options.settings,budgetMs:Math.min(remaining,options.settings?.budgetMs??4250)};
    for(const def of packs||[])if(!CC.packs[def.id])CC.extensions.register(def);
    let last=0;
    const move=CC.ai.choose(state,{...options,onProgress:m=>{const t=performance.now();if(t-last>=75){last=t;self.postMessage({kind:'progress',move:m,requestId});}}});
    self.postMessage({kind:'done',move,requestId});
  }catch(error){self.postMessage({kind:'error',message:error.message||String(error),requestId:e.data?.requestId});}
};
