// Combine independent strategic models into a per-player evaluation vector.
(() => {
  const R=CC.rules;
  const {profile}=CC.aiParameters;
  function evaluator(s,weights){
    const w=profile(weights),remaining=R.totalLeft(s),turns=remaining/s.players.length;
    const context=CC.aiProbability.createProbabilityContext(s);
    const {cityRoad,monastery,field}=CC.aiProjects.createProjectModel(s,w,context);
    const {refundOf,addRefund,resourceValue}=CC.aiResources.createResourceModel(s,w);
    const {mergeAdjustment}=CC.aiOwnership.createOwnershipModel(s,w,context);
    function describe(q,g=R.graph(q)) {
      const estimates=new Map();
      for(const c of g.components.values()){
        if(c.type==="city"||c.type==="road")estimates.set(c.id,cityRoad(c,q.board));
        else if(c.type==="monastery")estimates.set(c.id,monastery(c,q.board));
      }
      for(const c of g.components.values())if(c.type==="field")estimates.set(c.id,field(c,g,estimates,q.board));
      const values=q.players.map(p=>p.score), resources=q.players.map(p=>({free:p.supply,soon:0,later:0}));
      for(const c of g.components.values()){
        if(!c.meeples.length)continue;
        const e=estimates.get(c.id);
        const win=R.winners(c);
        for(const i of win)values[i]+=e.worth;
        const adjustment=mergeAdjustment(q,g,estimates,c);
        adjustment.forEach((v,i)=>values[i]+=v);
        // Completion probability returns a fraction of the worker's future
        // availability. Discount distant returns, not immediate completions.
        const refund=refundOf(c,e);
        for(const m of c.meeples)addRefund(resources[m.player],refund);
      }
      const final=values.map((v,i)=>v+resourceValue(resources[i]));
      return {g,estimates,values,resources,final};
    }
    function afterClaim(q,description,feature) {
      const {g,estimates,resources,final}=description;
      if(feature===null)return final;
      const c=g.components.get(g.find(`${q.last}/${feature}`)), e=estimates.get(c.id);
      const actor=q.turn, result=final.slice();
      const refund=refundOf(c,e);
      const before=resources[actor],after={...before,free:before.free-1};
      addRefund(after,refund);
      result[actor]+=e.worth+resourceValue(after)-resourceValue(before);
      mergeAdjustment(q,g,estimates,c,actor).forEach((v,i)=>result[i]+=v);
      return result;
    }
    return {describe,afterClaim,remaining,turns};
  }
  CC.aiEvaluation={evaluator,hit:CC.aiProbability.hit};

})();
