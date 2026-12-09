// Candidate generation, topology deduplication and multi-player utility.
(() => {
  const R=CC.rules,T=CC.tiles;const {avg,profile,shuffle}=CC.aiParameters;const {evaluator}=CC.aiEvaluation;
  const {utility}=CC.aiUtility;
  // A rotated topology signature ignores decoration and feature indices,
  // but preserves all connections, shields and field-to-city adjacency.
  const symmetry=new Map();let revision=-1;
  function rotationClass(id,r) {
    const current=CC.extensions?.revision()??0;if(current!==revision){symmetry.clear();revision=current;}
    const key=id+"/"+r;
    if(symmetry.has(key))return symmetry.get(key);
    const features=T[id].features;
    const signature=f=>`${f.type}:${f.ports.map(p=>R.rotatePort(p,r,f.type)).sort((a,b)=>a-b).join(",")}:${f.shields||0}`;
    const result=[0,1,2,3].map(d=>R.rotatedEdge(id,r,d)).join("")+"/"+features.map(f=>
      signature(f)+(f.type==="field"?":"+ (f.cities||[]).map(i=>signature(features[i])).sort().join(";"):"")
    ).sort().join("|");
    symmetry.set(key,result);return result;
  }
  function uniquePositions(s,positions) {
    const seen=new Set();
    return positions.filter(p=>{
      const key=`${p.x},${p.y}/${rotationClass(s.current,p.r)}`;
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
  }
  function localInterest(s,p,graph) {
    let v=0;
    const used=new Set();
    for(let d=0;d<4;d++){
      const k=R.neighbor(p.x,p.y,d),other=s.board[k];
      if(!other)continue;
      v+=.3;
      for(let i=0;i<T[other.id].features.length;i++){
        const id=graph.find(`${k}/${i}`),c=graph.components.get(id);
        if(used.has(id)||!c.meeples.length)continue;
        used.add(id);
        const mine=c.meeples.some(m=>m.player===s.turn);
        v+=(mine?1.2:.65)*(c.type==="field" ? .55 : 1+Math.min(2,c.tileKeys.size*.2));
      }
    }
    return v;
  }
  function shortlist(s,positions,limit,random) {
    if(!limit||positions.length<=limit)return positions;
    const g=R.graph(s);
    const ordered=positions.map(p=>({p,v:localInterest(s,p,g)+random()*.65})).sort((a,b)=>b.v-a.v);
    const top=Math.ceil(limit*.7);
    return ordered.slice(0,top).map(x=>x.p)
      .concat(shuffle(ordered.slice(top).map(x=>x.p),random).slice(0,limit-top));
  }

  // Joint tile + meeple decision. The board graph is built once per placement,
  // then reused for every legal claim including "skip".
  // Yield between placements so a browser can keep painting and cancel.
  function* rank(s,{limit=0,random=Math.random,aggression=1,deduplicate=true,weights,onCandidate}={}) {
    if(s.phase==="end")return [];
    const e=evaluator(s,weights),remaining=e.remaining,actor=s.turn;
    aggression*=profile(weights).aggression;
    const result=[],baseGraph=R.graph(s);
    const all=s.phase==="place"?R.placements(s):[null];
    const positions=s.phase==="place"?shortlist(s,deduplicate?uniquePositions(s,all):all,limit,random):all;
    for(const place of positions){
      let q=s;
      if(place){
        const last=R.key(place.x,place.y);
        q={...s,last,phase:"claim",board:{...s.board,[last]:{id:s.current,r:place.r,meeples:[]}}};
      }
      const d=e.describe(q,place?R.graphAfterPlace(baseGraph,q,q.last):baseGraph);
      const claims=[null];
      if(q.players[actor].supply>0){
        T[q.board[q.last].id].features.forEach((_,i)=>{
          if(!d.g.components.get(d.g.find(`${q.last}/${i}`)).meeples.length)claims.push(i);
        });
      }
      for(const feature of claims){
        const values=e.afterClaim(q,d,feature);
        const value=utility(values,actor,remaining,aggression);
        const ownGain=values[actor]-s.players[actor].score;
        const target=feature===null?null:d.g.components.get(d.g.find(`${q.last}/${feature}`));
        const category=feature===null?"reserve":target.type;
        const move={place,feature,value,values,category,ownGain};result.push(move);onCandidate?.(move);
      }
      yield;
    }
    result.sort((a,b)=>b.value-a.value);
    return result;
  }

  CC.aiCandidates={utility,rank,rotationClass,uniquePositions};
})();
