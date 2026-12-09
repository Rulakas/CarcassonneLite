if(typeof module!=="undefined"&&module.exports){require("./ai-profile.js");require("./ai/parameters.js");require("./ai/probabilities.js");require("./ai/projects.js");require("./ai/resources.js");require("./ai/ownership.js");require("./ai/evaluation.js");require("./ai/utility.js");require("./ai/candidates.js");}
// lite0.5 policy entry point, shared by the browser and future offline trainer.
(() => {
  const R=CC.rules;
  const {now,shuffle}=CC.aiParameters;
  const ID="lite0.5";
  // One production policy. Settings are development/benchmark overrides,
  // not user-facing difficulty levels.
  function config(playerCount=2){
    return {noise:0,aggression:1,budgetMs:4250,samples:48,horizon:Math.min(6,playerCount+1),candidates:6,replyLimit:6,exactTiles:2,exactNodeCap:18000};
  }
  function apply(s,move){return R.applyJoint(s,move);}
  function sampleState(s,bag,random) {
    // Only a freshly sampled possible order is passed to the rules simulator.
    const q=R.clone(s);
    q.deck=shuffle(bag.base,random);
    q.rdeck=shuffle(bag.river.filter(x=>x!==CC.packs.river.end),random);
    if(bag.river.includes(CC.packs.river.end))q.rdeck.push(CC.packs.river.end);
    q.log=[];
    return q;
  }
  function decideGenerator(s,options={}) {
    if(!CC.search)throw Error("AI search module is not loaded");
    return CC.search.decide(s,options);
  }
  function choose(s,options={}) {
    const g=decideGenerator(s,options);
    let next=g.next();while(!next.done)next=g.next();
    return next.value;
  }
  async function chooseAsync(s,options={}) {
    const g=decideGenerator(s,options);
    for(;;){
      const start=now();
      do{
        if(options.cancelled?.())return null;
        const next=g.next();if(next.done)return next.value;
      }while(now()-start<12);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  CC.ai={ID,...CC.aiParameters,...CC.aiEvaluation,...CC.aiUtility,...CC.aiCandidates,config,choose,chooseAsync,apply,sampleState};

})();
if(typeof module!=="undefined"&&module.exports){require("./ai-search.js");}
