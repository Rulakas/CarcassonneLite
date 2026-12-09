// Authoritative full and incremental feature connectivity.
(() => {
  const {tiles,DIR,opposite,key,neighbor,rotated}=CC.geometry;
  // Each feature is a node identified by tile coordinate and local feature index.
  // Union-find joins corresponding ports. No diagonal connections.
  function graph(s) {
    // Integer union-find internally; exposed node IDs and component API unchanged.
    const nodes=new Map(), info=new Map(), list=[], parent=[], size=[];
    for(const [k,t] of Object.entries(s.board)){
      const [x,y]=k.split(",").map(Number), rot=rotated(t.id,t.r);
      const entry={k,x,y,rot,offset:list.length,adj:DIR.map((_,d)=>neighbor(x,y,d))};
      info.set(k,entry);
      for(let i=0;i<rot.features.length;i++){
        const f=tiles[t.id].features[i],id=k+"/"+i;
        const n={id,k,i,type:f.type,feature:f,ports:rot.features[i].ports,meeples:t.meeples.filter(m=>m.feature===i)};
        nodes.set(id,n);parent.push(list.length);size.push(1);list.push(n);
      }
    }
    function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
    function union(a,b){a=root(a);b=root(b);if(a===b)return;if(size[a]<size[b])[a,b]=[b,a];parent[b]=a;size[a]+=size[b];}
    for(const e of info.values()){
      e.neighbors=e.adj.map(k=>info.get(k));
      for(const d of [1,2]){
        const other=e.neighbors[d];if(!other)continue;
        for(const type of ["city","road","field"]){
          const a=e.rot.portsByType[type],b=other.rot.portsByType[type];
          if(type==="field"){
            for(let j=0;j<2;j++)if(a[2*d+j]!==undefined&&b[2*opposite(d)+1-j]!==undefined)union(e.offset+a[2*d+j],other.offset+b[2*opposite(d)+1-j]);
          }else if(a[d]!==undefined&&b[opposite(d)]!==undefined)union(e.offset+a[d],other.offset+b[opposite(d)]);
        }
      }
    }
    const ids=new Map(),components=new Map();
    for(let i=0;i<list.length;i++){
      const n=list[i],id=list[root(i)].id,e=info.get(n.k);ids.set(n.id,id);
      let c=components.get(id);
      if(!c){c={id,type:n.type,nodes:[],tileKeys:new Set(),meeples:[],shields:0,open:0,cityRoots:new Set()};components.set(id,c);}
      c.nodes.push(n);c.tileKeys.add(n.k);c.shields+=n.feature.shields||0;
      for(const m of n.meeples)c.meeples.push({player:m.player,k:n.k,feature:n.i});
      if(n.type==="city"||n.type==="road")for(const d of n.ports)if(!e.neighbors[d])c.open++;
    }
    const find=id=>ids.get(id);
    for(const c of components.values()){
      if(c.type==="monastery"){
        const e=info.get(c.nodes[0].k);c.monasteryCount=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(s.board[key(e.x+dx,e.y+dy)])c.monasteryCount++;
        c.complete=c.monasteryCount===9;
      }else c.complete=(c.type==="city"||c.type==="road")&&c.open===0;
      if(c.type==="field")for(const n of c.nodes)for(const i of n.feature.cities||[]){const id=n.k+"/"+i;if(nodes.get(id)?.type==="city")c.cityRoots.add(find(id));}
    }
    return {nodes,components,find,info};
  }
  // A candidate adds exactly one tile to a public board. Reuse the existing
  // components, union only touched roots and new nodes; clone affected features.
  // Read-only view for evaluation: do not mutate the old graph or its nodes.
  function graphAfterPlace(base,q,k){
    const tile=q.board[k],rot=rotated(tile.id,tile.r),[x,y]=k.split(",").map(Number);
    const entry={k,x,y,rot,adj:DIR.map((_,d)=>neighbor(x,y,d))};
    const info=new Map(base.info);info.set(k,entry);
    const nodes=new Map(base.nodes),components=new Map(base.components),parent=new Map(),fresh=new Map();
    const findLocal=id=>{let p=id;while(parent.has(p)&&parent.get(p)!==p)p=parent.get(p);return p;};
    const add=id=>{if(!parent.has(id))parent.set(id,id);};
    const union=(a,b)=>{add(a);add(b);a=findLocal(a);b=findLocal(b);if(a!==b)parent.set(b,a);};
    for(let i=0;i<rot.features.length;i++){
      const f=tiles[tile.id].features[i],id=k+"/"+i;
      const n={id,k,i,type:f.type,feature:f,ports:rot.features[i].ports,meeples:tile.meeples.filter(m=>m.feature===i)};
      nodes.set(id,n);fresh.set(id,n);add(id);
      for(const p of n.ports){
        const field=n.type==="field",d=field?Math.floor(p/2):p,other=base.info.get(entry.adj[d]);
        if(!other)continue;
        const oppositePort=field?2*opposite(d)+1-p%2:opposite(d),j=other.rot.portsByType[n.type]?.[oppositePort];
        if(j!==undefined)union(id,base.find(other.k+"/"+j));
      }
    }
    const groups=new Map(),redirect=new Map();
    for(const id of parent.keys()){
      const root=findLocal(id);redirect.set(id,root);if(!groups.has(root))groups.set(root,[]);
      groups.get(root).push(...(fresh.has(id)?[fresh.get(id)]:base.components.get(id).nodes));
      if(!fresh.has(id))components.delete(id);
    }
    const find=id=>fresh.has(id)?redirect.get(id):(redirect.get(base.find(id))||base.find(id));
    function build(id,list){
      const c={id,type:list[0].type,nodes:list,tileKeys:new Set(),meeples:[],shields:0,open:0,cityRoots:new Set()};
      for(const n of list){
        c.tileKeys.add(n.k);c.shields+=n.feature.shields||0;
        for(const m of n.meeples)c.meeples.push({player:m.player,k:n.k,feature:n.i});
        if(c.type==="city"||c.type==="road")for(const d of n.ports)if(!q.board[info.get(n.k).adj[d]])c.open++;
        if(c.type==="field")for(const i of n.feature.cities||[]){const id=n.k+"/"+i;if(nodes.get(id)?.type==="city")c.cityRoots.add(find(id));}
      }
      if(c.type==="monastery"){
        const e=info.get(list[0].k);c.monasteryCount=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(q.board[key(e.x+dx,e.y+dy)])c.monasteryCount++;
        c.complete=c.monasteryCount===9;
      }else c.complete=(c.type==="city"||c.type==="road")&&c.open===0;
      return c;
    }
    for(const [id,list] of groups)components.set(id,build(id,list));
    // Diagonal monastery adjacency and field->city references can change even
    // without a matching port on the newly placed tile.
    for(const [id,c] of components){
      if(groups.has(id))continue;
      if(c.type==="monastery"){
        const e=info.get(c.nodes[0].k);if(Math.abs(x-e.x)<=1&&Math.abs(y-e.y)<=1)components.set(id,build(id,c.nodes));
      }else if(c.type==="field"&&[...c.cityRoots].some(r=>redirect.has(r)))components.set(id,{...c,cityRoots:new Set([...c.cityRoots].map(r=>redirect.get(r)||r))});
    }
    return {nodes,components,find,info};
  }
  CC.topology={graph,graphAfterPlace};
})();
