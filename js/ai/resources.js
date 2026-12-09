// Liquid meeples and discounted short/long term refunds.
(() => {
  const {clamp}=CC.aiParameters;
  function createResourceModel(s,w){
    const turns=CC.rules.totalLeft(s)/s.players.length;
    function supplyValue(supply) {
      // Early in the game an exhausted supply is much more expensive than
      // committing one of seven free meeples. At the last turn it is worth zero.
      const factor=Math.min(1,turns/5);
      // Enforce diminishing marginal value even after parameter optimization.
      const marginal=[10.5*w.supplyScarcity,6.6*Math.sqrt(w.supplyScarcity),4.5,3.2,2.3,1.65,1.15];
      for(let i=marginal.length-2;i>=0;i--)marginal[i]=Math.max(marginal[i],marginal[i+1]);
      let value=0;
      for(let i=0;i<marginal.length;i++)value+=clamp(supply-i,0,1)*marginal[i];
      return factor*value*w.supply;
    }
    function refundOf(component,estimate){
      if(component.complete)return {now:1,soon:0,later:0};
      if(component.type==="field")return {now:0,soon:0,later:0};
      const probability=clamp(estimate.p*w.refund,0,.95);
      const wait=Math.max(1,estimate.wait||3)/s.players.length;
      const soon=probability*(1-Math.exp(-3/(wait*w.tempo)));
      return {now:0,soon,later:probability-soon};
    }
    function addRefund(resource,refund){
      resource.free+=refund.now;
      resource.soon+=refund.soon;
      resource.later+=refund.later;
    }
    function resourceValue(resource){
      const free=resource.free;
      // Future returns are discounted independently from immediate inventory.
      // A trapped last meeple is costly even with promising long-run refunds.
      const near=supplyValue(free+resource.soon)-supplyValue(free);
      const distant=supplyValue(free+resource.soon+resource.later)-supplyValue(free+resource.soon);
      return supplyValue(free)+.55*near+.18*distant;
    }
    return {supplyValue,refundOf,addRefund,resourceValue};
  }
  CC.aiResources={createResourceModel};

})();
