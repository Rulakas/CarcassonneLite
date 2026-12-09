// Standard-rule scoring and majority ownership.
(() => {
  const {TYPES}=CC.geometry; const {graph}=CC.topology;
  function winners(c){
    const counts=new Map();
    for(const m of c.meeples)counts.set(m.player,(counts.get(m.player)||0)+1);
    const max=Math.max(0,...counts.values());
    return [...counts].filter(([,v])=>v===max).map(([i])=>i);
  }
  function points(c,g,end=false){
    if(c.type==="monastery")return c.monasteryCount;
    if(c.type==="road")return c.tileKeys.size;
    if(c.type==="city")return (c.tileKeys.size+c.shields)*(c.complete?2:1);
    if(c.type==="field")return end?3*[...c.cityRoots].filter(id=>g.components.get(id)?.complete).length:0;
    return 0;
  }
  function log(s,message){s.log.push(message);if(s.log.length>200)s.log.shift();}
  function award(s,c,g,end){
    if(!c.meeples.length)return;
    const pts=points(c,g,end), win=winners(c);
    for(const i of win)s.players[i].score+=pts;
    log(s,`${win.map(i=>s.players[i].name).join("、")}：${TYPES[c.type]} +${pts}${end?"（终局）":""}`);
    for(const m of c.meeples){
      s.board[m.k].meeples=s.board[m.k].meeples.filter(x=>!(x.player===m.player&&x.feature===m.feature));
      s.players[m.player].supply++;
    }
  }
  function scoreCompleted(s){
    const g=graph(s);
    for(const c of g.components.values())if(c.complete)award(s,c,g,false);
  }
  function finalScore(s){
    // Completed features are normally already empty. This also handles custom test states.
    const g=graph(s);
    for(const c of g.components.values())award(s,c,g,true);
    const high=Math.max(...s.players.map(p=>p.score));
    log(s,`游戏结束：${s.players.filter(p=>p.score===high).map(p=>p.name).join("、")}获胜（${high} 分）`);
  }
  CC.scoring={winners,points,scoreCompleted,finalScore};
})();
