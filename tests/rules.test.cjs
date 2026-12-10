const assert = require("node:assert/strict");
require("../js/tiles.js");
require("../js/rules.js");
const R=CC.rules,T=CC.tiles;
let passed=0;
function test(name,fn){fn();passed++;console.log("PASS",name);}
function fixture(board){
  const s=R.makeGame([{name:"红"},{name:"蓝"},{name:"绿"}],false,()=>0.42);
  s.board=board;s.log=[];s.players.forEach(p=>{p.score=0;p.supply=7;});
  for(const t of Object.values(board))for(const m of t.meeples)s.players[m.player].supply--;
  return s;
}
const t=(id,r=0,meeples=[])=>({id,r,meeples:meeples.map(([player,feature])=>({player,feature}))});
const counts={A:2,B:4,C:1,D:4,E:5,F:2,G:1,H:3,I:2,J:3,K:3,L:3,M:2,N:3,O:2,P:3,Q:1,R:3,S:2,T:1,U:8,V:9,W:4,X:1};
test("base tile inventory 24 types / 72 tiles, River I 12",()=>{
  assert.equal(R.deckFor("base").length,72);assert.equal(R.deckFor("river").length,12);
  for(const [id,n] of Object.entries(counts))assert.equal(T[id].count,n);
  const s=R.makeGame([{name:"1"},{name:"2"}],true);
  assert.equal(s.deck.length,71);assert.equal(s.rdeck.length,10);assert.equal(s.rdeck.at(-1),"river-lake");
  assert.equal(s.board["0,0"].id,"river-source");
});
test("every city, road and field half-edge is represented exactly once, all rotations",()=>{
  for(const def of Object.values(T))for(let r=0;r<4;r++)for(let d=0;d<4;d++){
    const e=R.rotatedEdge(def.id,r,d);
    for(const [ty,want] of [["city",e==="C"],["road",e==="R"]]){
      assert.equal(def.features.filter(f=>f.type===ty&&f.ports.map(p=>R.rotatePort(p,r,ty)).includes(d)).length,+want,def.id);
    }
    for(let p=2*d;p<2*d+2;p++){
      assert.equal(def.features.filter(f=>f.type==="field"&&f.ports.map(q=>R.rotatePort(q,r,"field")).includes(p)).length,+(e!=="C"),def.id);
    }
  }
});
test("edge mismatch / detached / occupied placement rejected",()=>{
  const s=fixture({"0,0":t("E")});
  assert.equal(R.canPlace(s,"B",0,-1,0),false);
  assert.equal(R.canPlace(s,"E",0,-1,2),true);
  assert.equal(R.canPlace(s,"E",0,0,0),false);
  assert.equal(R.canPlace(s,"E",99,99,0),false);
});
test("small two-tile city: 4 points, tied players each receive full score",()=>{
  const s=fixture({"0,0":t("E",2,[[0,0]]),"0,1":t("E",0,[[1,0]])});
  R.scoreCompleted(s);assert.deepEqual(s.players.map(p=>p.score),[4,4,0]);assert.deepEqual(s.players.map(p=>p.supply),[7,7,7]);
  R.scoreCompleted(s);assert.deepEqual(s.players.map(p=>p.score),[4,4,0]);
});
test("completed city with shield / three tiles = 8, majority winner only",()=>{
  const s=fixture({"0,0":t("F",0,[[0,0]]),"-1,0":t("E",1,[[0,0]]),"1,0":t("E",3,[[1,0]])});
  R.scoreCompleted(s);assert.deepEqual(s.players.map(p=>p.score),[8,0,0]);assert.deepEqual(s.players.map(p=>p.supply),[7,7,7]);
});
test("village road ends are independent; four-tile closed loop scores 4",()=>{
  const s=fixture({"0,0":t("X")});const g=R.graph(s);
  assert.equal([...g.components.values()].filter(c=>c.type==="road").length,4);
  const loop=fixture({"0,0":t("V",3,[[0,0]]),"1,0":t("V",0),"1,1":t("V",1),"0,1":t("V",2)});
  R.scoreCompleted(loop);assert.equal(loop.players[0].score,4);
});
test("two disconnected city caps on one tile are distinct",()=>{
  const s=fixture({"0,0":t("H")});const g=R.graph(s);
  assert.notEqual(g.find("0,0/0"),g.find("0,0/1"));
});
test("road separates fields; monastery dead end does not",()=>{
  for(const [id,n] of [["U",2],["A",1],["W",3],["X",4],["river-bridge",4],["river-bend",2]]){
    const g=R.graph(fixture({"0,0":t(id)}));
    assert.equal([...g.components.values()].filter(c=>c.type==="field").length,n,id);
  }
});
test("field half-edges connect reversed sides; no crossing road",()=>{
  const s=fixture({"0,0":t("U"),"1,0":t("U")});
  const g=R.graph(s);
  assert.equal(g.find("0,0/1"),g.find("1,0/1"));
  assert.equal(g.find("0,0/2"),g.find("1,0/2"));
  assert.notEqual(g.find("0,0/1"),g.find("1,0/2"));
});
test("existing occupant prevents claim, wrong actor and second place rejected",()=>{
  const s=fixture({"0,0":t("E",2,[[1,0]])});s.current="E";s.phase="place";s.turn=0;
  assert.throws(()=>R.act(s,1,{type:"place",x:0,y:1,r:0}));
  R.act(s,0,{type:"place",x:0,y:1,r:0});
  assert(!R.claimable(s).includes(0));assert.throws(()=>R.act(s,0,{type:"finish",feature:0}));
  assert.throws(()=>R.act(s,0,{type:"place",x:0,y:2,r:0}));
});
test("monastery: surrounding 8 counts diagonal, completed = 9",()=>{
  const board={};
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)board[`${x},${y}`]=t("B",0,x===0&&y===0?[[0,0]]:[]);
  const s=fixture(board);R.scoreCompleted(s);assert.equal(s.players[0].score,9);
});
test("farmers score only at end, one completed city counted once per field",()=>{
  const s=fixture({"0,0":t("E",2,[[0,1]]),"0,1":t("E",0,[[1,1]]),"-1,0":t("B"),"-1,1":t("B")});
  R.scoreCompleted(s);assert.deepEqual(s.players.map(p=>p.score),[0,0,0]);
  assert.equal(s.players[0].supply,6);R.finalScore(s);
  assert.deepEqual(s.players.map(p=>p.score),[3,3,0]);
});
test("final scoring incomplete city shield, partial monastery and road",()=>{
  const s=fixture({"0,0":t("C",0,[[0,0]]),"4,0":t("A",0,[[1,0],[2,1]])});
  R.finalScore(s);assert.deepEqual(s.players.map(p=>p.score),[2,1,1]);
});
test("river tip only; no successive same-direction bends",()=>{
  const s=R.makeGame([{name:"1"},{name:"2"}],true,()=>0.5);
  const allowed=R.placements(s,"river-bend");assert.equal(allowed.length,2);
  const first=allowed[0];s.current="river-bend";R.act(s,0,{type:"place",...first});
  assert.equal(R.placements(s,"river-bend").length,1);
  const p=R.placements(s,"river-straight")[0];
  assert.equal(R.riverStep(s,"river-straight",p.x,p.y,p.r).lastBend,s.riverTip.lastBend);
});
test("public snapshot does not expose future deck",()=>{
  const s=R.makeGame([{name:"1"},{name:"2"}]);const p=R.publicState(s);
  assert(!("deck" in p));assert(!("rdeck" in p));assert(p.current);assert.equal(p.remaining,71);
});
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};}
test("60 seeded complete games: 30 base / 30 river, conservation, no illegal edges",()=>{
  let discarded=0;
  for(let j=0;j<60;j++){
    const random=rng(j+7),river=j%2===0,n=2+j%4;
    const s=R.makeGame(Array.from({length:n},(_,i)=>({name:`P${i}`})),river,random);
    let turns=0;
    while(s.phase!=="end"){
      assert.equal(s.phase,"place");
      const opts=R.placements(s);assert(opts.length);
      const p=opts[Math.floor(random()*opts.length)];
      R.act(s,s.turn,{type:"place",...p});
      const legal=R.claimable(s),feature=legal.length&&random()<.7?legal[Math.floor(random()*legal.length)]:null;
      R.act(s,s.turn,{type:"finish",feature});
      assert(++turns<=82);
      for(let i=0;i<n;i++){
        const placed=Object.values(s.board).flatMap(t=>t.meeples).filter(m=>m.player===i).length;
        assert.equal(s.players[i].supply+placed,7);
      }
    }
    const actual={};
    for(const t of Object.values(s.board))actual[t.id]=(actual[t.id]||0)+1;
    for(const id of s.discarded)actual[id]=(actual[id]||0)+1;
    const expect={...counts};
    if(river){expect.D--;for(const id of CC.packs.river.ids)expect[id]=T[id].count;assert.equal(s.riverTip,null);assert(!s.discarded.some(id=>T[id].pack==="river"));}
    assert.deepEqual(actual,expect);
    assert(s.players.every(p=>p.supply===7&&Number.isInteger(p.score)&&p.score>=0));
    for(const [k,t] of Object.entries(s.board)){
      const [x,y]=k.split(",").map(Number);
      for(let d=0;d<4;d++){const nt=s.board[R.neighbor(x,y,d)];if(nt)assert.equal(R.rotatedEdge(t.id,t.r,d),R.rotatedEdge(nt.id,nt.r,(d+2)%4));}
    }
    discarded+=s.discarded.length;
  }
  console.log("   60 games finished; discarded tiles:",discarded);
});
console.log(`${passed} test groups passed.`);
