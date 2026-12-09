// Board coordinates, immutable rotated topology, and catalogue utilities.
(() => {
  const {tiles, packs} = CC;
  const DIR = [[0,-1],[1,0],[0,1],[-1,0]];
  const opposite = d => (d+2)%4;
  const key = (x,y) => `${x},${y}`;
  const neighbor = (x,y,d) => key(x+DIR[d][0],y+DIR[d][1]);
  const COLORS = ["red","blue","green","yellow","black"];
  const TYPES = {city:"城市", road:"道路", field:"农田", monastery:"修道院"};
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const rotatedEdge = (id,r,d) => tiles[id].edges[(d-r+4)%4];
  // Catalogue is append-only. Cache immutable rotated feature descriptors.
  const rotations=new Map(); let catalogueRevision=-1;
  function rotated(id,r){
    const revision=CC.extensions?.revision()??0;
    if(revision!==catalogueRevision){rotations.clear();catalogueRevision=revision;}
    const key=id+"/"+r;
    if(!rotations.has(key)){
      const fs=tiles[id].features, portsByType={city:Array(4),road:Array(4),field:Array(8)};
      const features=fs.map((f,i)=>{
        const ps=f.ports.map(p=>rotatePort(p,r,f.type));
        for(const p of ps)if(portsByType[f.type])portsByType[f.type][p]=i;
        return {...f,ports:ps};
      });
      rotations.set(key,{edges:[0,1,2,3].map(d=>rotatedEdge(id,r,d)).join(""),features,portsByType});
    }
    return rotations.get(key);
  }
  const rotatePort = (p,r,type) => type==="field" ? (p+2*r)%8 : (p+r)%4;
  function shuffle(a, random=Math.random) {
    for(let i=a.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function deckFor(pack) {
    return packs[pack].ids.flatMap(id=>Array(tiles[id].count).fill(id));
  }

  CC.geometry={tiles,packs,DIR,opposite,key,neighbor,COLORS,TYPES,clone,rotatedEdge,rotated,rotatePort,shuffle,deckFor};
})();
