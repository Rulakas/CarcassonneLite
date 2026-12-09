// Potential one-tile connections, shared scoring rights and strategic access.
(() => {
  const R=CC.rules;const {clamp}=CC.aiParameters;
  function createOwnershipModel(s,w,context){
    const {counts,activeCounts,bagSize,activeSize,memo,matching,patternAt,hit}=context;
    const remaining=R.totalLeft(s),connectionCache=new WeakMap();
    // Possible one-tile merges. Check the *same* rotated feature touches both
    // components; merely matching edge colours is not enough. Use only public bag.
    function bridges(c,q,g){
      if(!remaining||c.complete||c.type==="monastery")return new Map();
      let cached=connectionCache.get(g);if(!cached){cached=new Map();connectionCache.set(g,cached);}
      if(cached.has(c.id))return cached.get(c.id);
      const holes=new Map(),field=c.type==="field";
      for(const n of c.nodes){
        const ent=g.info.get(n.k);
        for(const port of n.ports){
          const d=field?Math.floor(port/2):port,k=ent.adj[d];
          if(q.board[k])continue;
          const p=field?2*((d+2)%4)+1-port%2:(d+2)%4;
          holes.set(k,(holes.get(k)||0)|(1<<p));
        }
      }
      const targets=new Map();
      for(const [k,mask] of holes){
        const [x,y]=k.split(",").map(Number),other=new Map();
        for(let d=0;d<4;d++){
          const ent=g.info.get(R.neighbor(x,y,d));if(!ent)continue;
          const a=ent.rot.portsByType[c.type];
          for(const p of field?[2*d,2*d+1]:[d]){
            const opp=field?2*((d+2)%4)+1-p%2:(d+2)%4,i=a[opp];
            if(i===undefined)continue;
            const id=g.find(ent.k+"/"+i),target=g.components.get(id);
            if(id!==c.id&&target.meeples.length)other.set(id,(other.get(id)||0)|(1<<p));
          }
        }
        if(!other.size)continue;
        const pattern=patternAt(q.board,k);
        for(const [id,mask2] of other){
          const key="bridge/"+pattern+"/"+c.type+"/"+Math.min(mask,mask2)+"/"+Math.max(mask,mask2);
          let ids=memo.get(key);
          if(ids===undefined){ids=Object.keys({...counts,...activeCounts}).filter(tile=>matching(pattern,tile).some(rot=>rot.features.some(f=>f.type===c.type&&f.ports.some(p=>mask&(1<<p))&&f.ports.some(p=>mask2&(1<<p)))));memo.set(key,ids);}
          if(ids.length){if(!targets.has(id))targets.set(id,new Set());for(const tile of ids)targets.get(id).add(tile);}
        }
      }
      const result=new Map();
      for(const [id,ids] of targets){
        const matchingNow=[...ids].reduce((sum,tile)=>sum+(activeCounts[tile]||0),0);
        const matchingLater=[...ids].reduce((sum,tile)=>sum+(counts[tile]||0),0);
        const immediate=activeSize?matchingNow/activeSize:0;
        const future=hit(bagSize,matchingLater,Math.min(bagSize,Math.ceil(bagSize*.30)));
        const probability=clamp((.55*immediate+.27*future)*(field?w.farmMerge:w.projectMerge),0,.62);
        if(probability>0)result.set(id,probability);
      }
      cached.set(c.id,result);return result;
    }
    function mergeAdjustment(q,g,estimates,c,actor=null){
      const delta=q.players.map(()=>0), own=actor===null?c.meeples:[{player:actor}];
      if(!own.length)return delta;
      const routes=bridges(c,q,g);
      const totalProbability=[...routes.values()].reduce((a,b)=>a+b,0);
      for(const [id,rawProbability] of routes){
        const prob=rawProbability*Math.min(1,.75/Math.max(.75,totalProbability));
        const target=g.components.get(id),other=target.meeples;
        // Existing pairs counted once; new claim comparisons are independent.
        if(actor===null&&c.id>id)continue;
        const ca=R.winners({meeples:own}),cb=R.winners(target),win=R.winners({meeples:own.concat(other)});
        const a=estimates.get(c.id).worth,b=estimates.get(id).worth;
        // Shared cities count once in a merged farm; conservative overlap discount.
        let overlap=0;
        if(c.type==="field")for(const city of c.cityRoots)if(target.cityRoots.has(city))overlap+=g.components.get(city)?.complete?3:3*(estimates.get(city)?.p||0);
        for(let i=0;i<delta.length;i++)delta[i]+=prob*((win.includes(i)?Math.max(0,a+b-overlap):0)-(ca.includes(i)?a:0)-(cb.includes(i)?b:0));
      }
      return delta.map(v=>clamp(v,-12,12));
    }
    return {bridges,mergeAdjustment};
  }
  CC.aiOwnership={createOwnershipModel};

})();
