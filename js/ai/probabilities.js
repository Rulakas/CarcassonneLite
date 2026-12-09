// Public finite-inventory and local placement probability helpers.
(() => {
  const R=CC.rules;const {clamp}=CC.aiParameters;
  // Hypergeometric probability: at least one matching tile in a finite horizon.
  function hit(n,k,h){
    n=Math.max(0,n);k=Math.min(n,Math.max(0,k));h=Math.min(n,Math.max(0,Math.round(h)));
    if(!k||!h)return 0;if(h>n-k)return 1;
    let miss=1;for(let i=0;i<h;i++)miss*=(n-k-i)/(n-i);return 1-miss;
  }
  const matchCache=new Map();let revision=-1;
  function matching(pattern,id){
    const current=CC.extensions?.revision()??0;if(current!==revision){matchCache.clear();revision=current;}
    const key=pattern+"/"+id;
    if(matchCache.has(key))return matchCache.get(key);
    const list=[];
    for(let r=0;r<4;r++){
      const t=R.rotated(id,r);
      if([...pattern].every((e,d)=>e==="?"||t.edges[d]===e))list.push(t);
    }
    matchCache.set(key,list);return list;
  }
  // Expected completion / growth. Count future tiles that can fit the exact
  // neighboring edges, and those that terminate the target road/city here.
  // Cache by local edge pattern, terrain and component's incoming-port mask.
  function createProbabilityContext(state){
    const bag=R.unseen(state),counts=Object.create(null);
    for(const id of bag.base)counts[id]=(counts[id]||0)+1;
    const activeCounts=Object.create(null);
    for(const id of (bag.river.length?bag.river:bag.base))activeCounts[id]=(activeCounts[id]||0)+1;
    const bagSize=bag.base.length,activeSize=bag.river.length||bagSize,memo=new Map();
    function fits(pattern,type,incoming) {
      const cacheKey=pattern+"/"+type+"/"+incoming;
      if(memo.has(cacheKey))return memo.get(cacheKey);
      let any=0, close=0;const closingIds=[];
      for(const [id,n] of Object.entries(counts)){
        let matches=false, ends=false;
        for(const rot of matching(pattern,id)){
          matches=true;
          if(type!=="city"&&type!=="road"){ends=true;break;}
          const relevant=rot.features.filter(f=>f.type===type&&f.ports.some(p=>incoming&(1<<p)));
          if(relevant.length&&relevant.every(f=>f.ports.every(p=>pattern[p]!=="?"))){ends=true;break;}
        }
        if(matches)any+=n;
        if(ends){close+=n;closingIds.push(id);}
      }
      const result={any,close,closingIds};memo.set(cacheKey,result);return result;
    }
    function patternAt(board,k) {
      const [x,y]=k.split(",").map(Number);
      return R.DIR.map((_,d)=>{
        const other=board[R.neighbor(x,y,d)];
        return other?R.rotatedEdge(other.id,other.r,(d+2)%4):"?";
      }).join("");
    }
    return {bag,counts,activeCounts,bagSize,activeSize,memo,fits,patternAt,matching,hit};
  }
  CC.aiProbability={hit,createProbabilityContext};

})();
