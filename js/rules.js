if(typeof module!=="undefined"&&module.exports){require("./core/geometry.js");require("./core/topology.js");require("./core/scoring.js");require("./core/observation.js");}
// Standard game turn controller. Other rulesets may implement the same search adapter contract.
(() => {
  const {tiles,packs,DIR,opposite,key,neighbor,COLORS,TYPES,clone,rotatedEdge,rotated,shuffle,deckFor}=CC.geometry;
  const {graph}=CC.topology; const {scoreCompleted,finalScore}=CC.scoring;
  function makeGame(players,river=true,random=Math.random,options={}) {
    if(players.length<2||players.length>5) throw Error("需要 2–5 名玩家（可含电脑）。");
    const extra=[...new Set(options.packs||[])];
    if(extra.some(id=>id==="base"||id==="river"||!Object.hasOwn(packs,id)))throw Error("Unknown additional tile pack");
    const deck=deckFor("base").concat(extra.flatMap(deckFor));
    deck.splice(deck.indexOf(packs.base.start),1);
    shuffle(deck,random);
    const rdeck=river?shuffle(deckFor("river").filter(id=>id!==packs.river.start&&id!==packs.river.end),random).concat(packs.river.end):[];
    const s={
      format:1, players:players.map((p,i)=>({name:String(p.name||`玩家 ${i+1}`).slice(0,40),bot:!!p.bot,policy:p.bot?CC.observation.POLICY:null,color:COLORS[i],score:0,supply:7})),
      board:{"0,0":{id:river?packs.river.start:packs.base.start,r:0,meeples:[]}},
      turn:0,phase:"place",deck,rdeck,river:!!river,
      riverTip:river?{x:0,y:1,incoming:0,lastBend:0}:null,
      current:null,last:null,version:0,discarded:[],log:[],remaining:0,riverRemaining:0
    };
    if(extra.length){
      s.extraPacks=extra;
      s.inventory={};
      for(const id of [...deck,...rdeck,s.board["0,0"].id])s.inventory[id]=(s.inventory[id]||0)+1;
    }
    draw(s);
    return s;
  }
  function log(s,message) {
    s.log.push(message); if(s.log.length>200) s.log.shift();
  }
  function available(s) {
    const set=new Set();
    for(const k of Object.keys(s.board)) {
      const [x,y]=k.split(",").map(Number);
      DIR.forEach((_,d)=>{const n=neighbor(x,y,d); if(!s.board[n])set.add(n);});
    }
    return [...set].map(k=>k.split(",").map(Number));
  }
  // River I: continue the unique open end; successive bends must alternate
  // direction (2022 supplemental rule, including intervening straight tiles).
  function riverStep(s,id,x,y,r) {
    const t=s.riverTip;
    if(!t||x!==t.x||y!==t.y||rotatedEdge(id,r,t.incoming)!=="V") return null;
    const out=[0,1,2,3].find(d=>d!==t.incoming&&rotatedEdge(id,r,d)==="V");
    if(out===undefined) return id===packs.river.end?{end:true}:null;
    const straight=opposite(t.incoming);
    const delta=(out-straight+4)%4;
    const bend=delta===0?0:delta===1?1:delta===3?-1:2;
    if(bend===2||(bend!==0&&bend===t.lastBend))return null;
    const nx=x+DIR[out][0],ny=y+DIR[out][1];
    if(s.board[key(nx,ny)])return null;
    return {x:nx,y:ny,incoming:opposite(out),lastBend:bend||t.lastBend};
  }
  function canPlace(s,id,x,y,r) {
    if(!Object.hasOwn(tiles,id)||!Number.isInteger(x)||!Number.isInteger(y)||!Number.isInteger(r)||r<0||r>3||s.board[key(x,y)])return false;
    let touching=false;
    for(let d=0;d<4;d++){
      const n=s.board[neighbor(x,y,d)];
      if(n){touching=true;if(rotatedEdge(id,r,d)!==rotatedEdge(n.id,n.r,opposite(d)))return false;}
    }
    if(!touching)return false;
    if(tiles[id].pack==="river")return !!riverStep(s,id,x,y,r);
    return true;
  }
  function placements(s,id=s.current) {
    if(!id||!Object.hasOwn(tiles,id))return [];
    const isRiver=tiles[id].pack==="river";
    const positions=isRiver&&s.riverTip?[[s.riverTip.x,s.riverTip.y]]:available(s);
    const edges=[0,1,2,3].map(r=>rotated(id,r).edges),result=[];
    for(const [x,y] of positions){
      if(s.board[key(x,y)])continue;
      const adjacent=DIR.map((_,d)=>s.board[neighbor(x,y,d)]);
      const needed=adjacent.map((t,d)=>t?rotatedEdge(t.id,t.r,opposite(d)):null);
      if(needed.every(e=>e===null))continue;
      for(let r=0;r<4;r++)if(needed.every((e,d)=>e===null||edges[r][d]===e)&&(!isRiver||riverStep(s,id,x,y,r)))result.push({x,y,r});
    }
    return result;
  }
  function draw(s) {
    // Unplaceable tile is discarded and the same player draws again.
    while(s.rdeck.length||s.deck.length) {
      const id=(s.rdeck.length?s.rdeck:s.deck).shift();
      if(placements(s,id).length){
        s.current=id;s.phase="place";s.remaining=s.deck.length;s.riverRemaining=s.rdeck.length;return;
      }
      s.discarded.push(id);log(s,`无法放置 ${id}，弃置并重新抽取。`);
      if(id===packs.river.end)s.riverTip=null;
    }
    s.current=null;s.remaining=0;s.riverRemaining=0;
    finalScore(s);s.phase="end";
  }
  function claimable(s){
    if(s.phase!=="claim"||!s.last||!s.players[s.turn].supply)return [];
    const g=graph(s),k=s.last;
    return tiles[s.board[k].id].features.map((f,i)=>({f,i})).filter(({i})=>!g.components.get(g.find(`${k}/${i}`)).meeples.length).map(({i})=>i);
  }
  function act(s,actor,action){
    if(!Number.isInteger(actor)||actor!==s.turn||!s.players[actor]||s.phase==="end")throw Error("不是你的回合。");
    if(!action||typeof action!=="object")throw Error("无效操作。");
    if(action.type==="place"){
      if(s.phase!=="place"||!canPlace(s,s.current,action.x,action.y,action.r))throw Error("地块不能放在这里。");
      const {x,y,r}=action;
      const id=s.current;
      if(tiles[id].pack==="river"){
        const next=riverStep(s,id,x,y,r);s.riverTip=next.end?null:next;
      }
      s.last=key(x,y);s.board[s.last]={id,r,meeples:[]};
      s.phase="claim";
      log(s,`${s.players[actor].name} 放置 ${id} (${x}, ${y})`);
    } else if(action.type==="finish"){
      if(s.phase!=="claim")throw Error("请先放置地块。");
      if(action.feature!==null){
        if(!Number.isInteger(action.feature)||!claimable(s).includes(action.feature))throw Error("不能在此地形放置米宝。");
        s.board[s.last].meeples.push({player:actor,feature:action.feature});
        s.players[actor].supply--;
        log(s,`${s.players[actor].name} 放置米宝：${TYPES[tiles[s.board[s.last].id].features[action.feature].type]}`);
      }
      scoreCompleted(s);
      s.turn=(s.turn+1)%s.players.length;draw(s);
    } else throw Error("未知操作。");
    s.version++;return s;
  }

  // Commit a complete AI turn atomically. The caller retains the same state
  // identity, but failed placement/claim/draw cannot leave partial mutations.
  function applyJoint(s,move){
    if(!move||typeof move!=="object")throw Error("Invalid joint action");
    const candidate=clone(s),actor=candidate.turn;
    if(candidate.phase==="place"){
      if(!move.place)throw Error("Missing placement");
      act(candidate,actor,{type:"place",...move.place});
    }else if(candidate.phase!=="claim"||move.place!==null)throw Error("Invalid joint action phase");
    act(candidate,actor,{type:"finish",feature:move.feature});
    Object.assign(s,candidate);
    return s;
  }
  CC.rules={...CC.geometry,...CC.topology,...CC.scoring,...CC.observation,
    makeGame,canPlace,placements,claimable,act,applyJoint,riverStep};

})();
