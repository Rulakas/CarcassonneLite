// Public information contract shared by game, AI, scenario loader and network.
(() => {
  const T=CC.tiles;
  const clone=CC.geometry.clone;
  const POLICY="lite0.5";
  const publicKeys=["format","ruleset","board","turn","phase","river","riverTip","current","last","version","discarded","log","remaining","riverRemaining","extraPacks","inventory"];
  // Allowlist, including player fields. Hidden extension data is never copied by default.
  function publicState(state){
    if(!state||typeof state!=="object"||!Array.isArray(state.players))throw Error("Invalid game state");
    const visible={};
    for(const name of publicKeys)if(Object.hasOwn(state,name))visible[name]=state[name];
    visible.players=state.players.map(p=>({name:p.name,bot:!!p.bot,policy:p.bot?POLICY:null,color:p.color,score:p.score,supply:p.supply}));
    if(state.board&&typeof state.board==="object"&&!Array.isArray(state.board)){
      visible.board=Object.fromEntries(Object.entries(state.board).map(([key,t])=>[key,{id:t.id,r:t.r,meeples:Array.isArray(t.meeples)?t.meeples.map(m=>({player:m.player,feature:m.feature})):t.meeples}]));
    }
    return clone(visible);
  }
  function totalLeft(s){return (s.remaining||0)+(s.riverRemaining||0);}
  // Infer unseen multiset from public inventory; never inspect actual draw order.
  function unseen(s) {
    const counts=Object.assign(Object.create(null),s.inventory||{});
    if(!s.inventory){
      for(const t of Object.values(T))if(t.pack==="base"||(s.river&&t.pack==="river"))counts[t.id]=t.count;
      if(s.river)counts[CC.packs.base.start]--;
    }
    const use=id=>{if(Object.hasOwn(counts,id))counts[id]--;else throw Error("Tile outside public inventory: "+id);};
    for(const t of Object.values(s.board))use(t.id);
    for(const id of s.discarded||[])use(id);
    if(s.phase==="place"&&s.current)use(s.current);
    const base=[],river=[];
    for(const [id,n] of Object.entries(counts)){
      if(!Object.hasOwn(T,id)||!Number.isInteger(n)||n<0)throw Error("Invalid public inventory: "+id);
      for(let i=0;i<n;i++)(T[id].pack==="river"?river:base).push(id);
    }
    return {base,river};
  }
  CC.observation={POLICY,publicState,unseen,totalLeft};

})();
