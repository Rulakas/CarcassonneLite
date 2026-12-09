// Public puzzle snapshots; import never trusts a supplied hidden deck order.
(() => {
  const R=CC.rules,A=CC.ai,T=CC.tiles;
  function validate(input){
    const s=R.publicState(input);
    if(s.ruleset&&s.ruleset!=="standard")throw Error("This browser scenario loader supports standard rules only");
    if(s.format!==1||!Array.isArray(s.players)||s.players.length<2||s.players.length>5||!s.board||Array.isArray(s.board)||!Object.keys(s.board).length||Object.keys(s.board).length>512)throw Error("Invalid scenario structure");
    if(!["place","claim","end"].includes(s.phase)||!Number.isInteger(s.turn)||s.turn<0||s.turn>=s.players.length)throw Error("Invalid scenario phase/turn");
    s.players=s.players.map((p,i)=>{
      if(!Number.isInteger(p.score)||p.score<0||!Number.isInteger(p.supply)||p.supply<0||p.supply>7)throw Error("Invalid score/meeple supply");
      return {name:String(p.name||`P${i+1}`).slice(0,40),color:R.COLORS[i],bot:!!p.bot,policy:p.bot?R.POLICY:null,score:p.score,supply:p.supply};
    });
    const counts=s.players.map(()=>0),keys=Object.keys(s.board);
    for(const k of keys){
      if(!/^-?\d+,-?\d+$/.test(k))throw Error("Invalid coordinate");
      const [x,y]=k.split(",").map(Number);if(R.key(x,y)!==k||Math.abs(x)>512||Math.abs(y)>512)throw Error("Out-of-range coordinate");
      const t=s.board[k];if(!Object.hasOwn(T,t.id)||!Number.isInteger(t.r)||t.r<0||t.r>3||!Array.isArray(t.meeples))throw Error("Invalid tile");
      const features=new Set();
      for(const m of t.meeples){
        if(!Number.isInteger(m.player)||!s.players[m.player]||!Number.isInteger(m.feature)||!T[t.id].features[m.feature]||features.has(m.feature))throw Error("Invalid meeple");
        features.add(m.feature);counts[m.player]++;
      }
      for(let d=0;d<4;d++){const other=s.board[R.neighbor(x,y,d)];if(other&&R.rotatedEdge(t.id,t.r,d)!==R.rotatedEdge(other.id,other.r,(d+2)%4))throw Error("Mismatched edges: "+k);}
    }
    const connected=new Set([keys[0]]),queue=[keys[0]];
    while(queue.length){const [x,y]=queue.pop().split(",").map(Number);for(let d=0;d<4;d++){const k=R.neighbor(x,y,d);if(s.board[k]&&!connected.has(k)){connected.add(k);queue.push(k);}}}
    if(connected.size!==keys.length||counts.some((n,i)=>n+s.players[i].supply!==7))throw Error("Disconnected board or inconsistent meeple inventory");
    if(!Array.isArray(s.discarded)||s.discarded.some(id=>!Object.hasOwn(T,id))||![s.remaining,s.riverRemaining].every(n=>Number.isInteger(n)&&n>=0&&n<=512))throw Error("Invalid public tile counts");
    if(s.inventory&&(typeof s.inventory!=="object"||Array.isArray(s.inventory)||!Object.values(s.inventory).every(n=>Number.isInteger(n)&&n>=0&&n<=512)||Object.values(s.inventory).reduce((a,b)=>a+b,0)>1024))throw Error("Invalid scenario inventory");
    if(s.phase==="place"&&(!Object.hasOwn(T,s.current)||!R.placements(s).length))throw Error("Current tile has no legal placement");
    if(s.phase==="claim"&&(!s.board[s.last]||s.current!==s.board[s.last].id||s.board[s.last].meeples.length))throw Error("Invalid claim phase");
    if(s.phase==="end"&&(s.current!==null||s.remaining||s.riverRemaining||counts.some(Boolean)))throw Error("Invalid finished scenario");
    if(s.last!==null&&s.last!==undefined&&!s.board[s.last])throw Error("Invalid last tile");
    const bag=R.unseen(s);
    if(bag.base.length!==s.remaining||bag.river.length!==s.riverRemaining)throw Error("Public remaining counts do not match inventory");
    s.log=Array.isArray(s.log)?s.log.filter(x=>typeof x==="string").slice(-200):[];
    s.version=Number.isInteger(s.version)&&s.version>=0?s.version:0;
    return s;
  }
  function serialize(s){const result={schema:1,kind:"carcassonne-public-scenario",state:R.publicState(s)};
    const defs=CC.extensions?.definitions().filter(d=>s.extraPacks?.includes(d.id)||d.tiles.some(t=>Object.hasOwn(s.inventory||{},t.id)))||[];
    if(defs.length)result.packDefinitions=defs;return result;}
  function read(raw){
    if(raw?.kind&&(raw.kind!=="carcassonne-public-scenario"||raw.schema!==1))throw Error("Unsupported scenario format");
    const check=()=>validate(raw?.state||raw);
    if(raw?.packDefinitions){
      if(!CC.extensions)throw Error("Unsupported pack definitions");
      return CC.extensions.transaction(raw.packDefinitions,check);
    }
    return check();
  }
  function instantiate(raw,random=Math.random){
    const s=read(raw),q=A.sampleState(s,R.unseen(s),random);q.log=s.log.slice();return q;
  }
  function restore(raw){
    if(!raw||!Array.isArray(raw.deck)||!Array.isArray(raw.rdeck))throw Error("Invalid local save");
    const check=()=>{
      const state=validate(raw),bag=R.unseen(state);
      const same=(a,b)=>JSON.stringify(a.slice().sort())===JSON.stringify(b.slice().sort());
      if(!same(raw.deck,bag.base)||!same(raw.rdeck,bag.river))throw Error("Save deck does not match public inventory");
      if(raw.rdeck.includes(CC.packs.river.end)&&raw.rdeck.at(-1)!==CC.packs.river.end)throw Error("Invalid river draw order");
      return {...state,deck:raw.deck.slice(),rdeck:raw.rdeck.slice()};
    };
    return raw._packDefinitions?CC.extensions.transaction(raw._packDefinitions,check):check();
  }
  CC.scenario={validate,serialize,read,instantiate,restore};
})();
