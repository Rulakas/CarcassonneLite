// Expected city, road, monastery and field value, with finite-bag constraints.
(() => {
  const R=CC.rules;const {clamp}=CC.aiParameters;
  function createProjectModel(s,w,context){
    const {fits,patternAt,counts,bagSize,hit}=context;
    const remaining=R.totalLeft(s);
    function cityRoad(c,board) {
      const size=c.tileKeys.size, raw=size+c.shields;
      if(c.complete)return {p:1,worth:R.points(c,null),growth:0};
      if(!remaining)return {p:0,worth:raw,growth:0};
      const holes=new Map();
      for(const n of c.nodes){
        const [x,y]=n.k.split(",").map(Number);
        for(const d of n.ports){
          const k=R.neighbor(x,y,d);
          if(!board[k])holes.set(k,(holes.get(k)||0)|(1<<((d+2)%4)));
        }
      }
      let p=1, growth=0, wait=0;const closureSets=[];
      for(const [k,mask] of holes){
        const {any,close,closingIds}=fits(patternAt(board,k),c.type,mask);closureSets.push(closingIds);
        // With no fitting ordinary tile the feature is normally permanently
        // blocked. During the river phase retain a tiny allowance for river tiles.
        // Other players are not guaranteed to finish our project. The
        // horizon represents usable opportunities, not merely all future draws.
        const horizon=Math.min(bagSize,Math.max(1,Math.ceil(bagSize*(.42+.48/s.players.length))));
        const possibility=any?hit(bagSize,any,horizon):s.riverRemaining>0?.06:0;
        const closure=hit(bagSize,close,horizon);
        const weight=c.type==="city"?w.cityClose:w.roadClose;
        const oldAny=any?1-Math.exp(-.35*any):s.riverRemaining>0?.08:0;
        const oldClose=close?1-Math.exp(-.38*close):0;
        // Blend the inherited empirical prior with finite-inventory evidence.
        // Matching tiles are opportunities, not guaranteed placements.
        const prior=Math.min(.98,.84*oldClose+.23*oldAny);
        const probability=clamp((.45*prior+.55*(.77*closure+.22*possibility))*weight,0,.98);
        p*=probability;
        growth+=.45*oldAny+.55*possibility;
        wait=Math.max(wait,(bagSize+1)/(Math.max(1,close)+1));
      }
      // Several holes can compete for the same scarce closing tile.
      // A bounded scarcity correction, not an exact multi-hole probability.
      if(closureSets.length>1){
        const demand=new Map();
        for(const ids of closureSets)if(ids.length===1)demand.set(ids[0],(demand.get(ids[0])||0)+1);
        for(const [id,n] of demand)if(n>(counts[id]||0))p*=Math.pow(.45,n-(counts[id]||0));
      }
      p*=Math.pow(.86,Math.max(0,holes.size-1));
      // With many players, other players may finish or steal a project; the
      // chance to complete is public, but actual placement remains uncertain.
      p=clamp(p,0,1);
      const expansion=Math.min(growth*(c.type==="city"?1.15*w.cityGrowth:.75*w.roadGrowth),remaining*.18);
      const worth=c.type==="city"?raw+p*(raw+2*expansion)+(1-p)*expansion*.25:
        size+expansion*(.65+.35*p);
      return {p,worth,growth:expansion,wait};
    }
    function monastery(c,board) {
      if(c.complete)return {p:1,worth:9};
      if(!remaining)return {p:0,worth:c.monasteryCount};
      const [x,y]=c.nodes[0].k.split(",").map(Number);
      let p=1,extra=0;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const k=R.key(x+dx,y+dy);
        if(board[k])continue;
        const {any}=fits(patternAt(board,k),"monastery",0);
        const prior=(1-Math.exp(-.13*any))*Math.min(1,remaining/15)*.9;
        const horizon=hit(bagSize,any,Math.min(bagSize,Math.ceil(bagSize*.65)))*Math.min(1,remaining/12)*.85;
        const chance=clamp((.85*prior+.15*horizon)*w.monastery,0,.98);
        extra+=chance;p*=chance;
      }
      return {p,worth:c.monasteryCount+extra,wait:Math.max(1,9-c.monasteryCount)*2};
    }
    function field(c,g,estimates,board) {
      const completed=[...c.cityRoots].filter(id=>g.components.get(id)?.complete).length;
      if(!remaining)return {p:0,worth:3*completed};
      const potential=[...c.cityRoots].filter(id=>!g.components.get(id)?.complete)
        .reduce((sum,id)=>sum+.78*w.farmContact*(estimates.get(id)?.p||0),0);
      const frontier=new Set();
      for(const n of c.nodes){
        const [x,y]=n.k.split(",").map(Number);
        for(const port of n.ports){
          const k=R.neighbor(x,y,Math.floor(port/2));
          if(!board[k])frontier.add(k);
        }
      }
      // Open farmland can acquire future cities; cap this speculative bonus.
      // This deliberately values a large accessible farm over a tiny isolated one.
      // Accessible frontier and board centrality approximate long-term farm growth.
      const reachable=[...frontier].filter(k=>fits(patternAt(board,k),"field",0).any>0).length;
      const prior=Math.min(2.7,Math.sqrt(frontier.size)*.43,remaining/18)*Math.min(1,remaining/25);
      const expansion=Math.min(5,Math.sqrt(reachable)*.59+Math.log1p(c.tileKeys.size)*.24,remaining/12)*Math.min(1,remaining/22);
      const future=w.farmFuture*(.87*prior+.13*expansion);
      return {p:0,worth:3*(completed+potential+future)};
    }
    return {cityRoad,monastery,field};
  }
  CC.aiProjects={createProjectModel};

})();
