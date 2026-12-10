const assert=require("node:assert/strict");
require("../js/tiles.js");require("../js/rules.js");require("../js/ai.js");
const R=CC.rules,A=CC.ai;
let count=0;
function test(name,fn){fn();console.log("PASS",name);count++;}
const players=n=>Array.from({length:n},(_,i)=>({name:`P${i}`,bot:true}));
function valid(s,m){
  assert(m);
  if(s.phase==="place"){
    assert(R.canPlace(s,s.current,m.place.x,m.place.y,m.place.r));
    const q=R.clone(s);R.act(q,q.turn,{type:"place",...m.place});
    assert(m.feature===null||R.claimable(q).includes(m.feature));
  }else assert(m.place===null&&(m.feature===null||R.claimable(s).includes(m.feature)));
}
test("public unseen inventory equals actual multiset, not order, both phases and both packs",()=>{
  for(const river of [false,true]){
    const s=R.makeGame(players(3),river,A.randomSeed(13));
    while(s.phase!=="end"){
      const b=A.unseen(R.publicState(s));
      assert.deepEqual(b.base.sort(),s.deck.slice().sort());
      assert.deepEqual(b.river.sort(),s.rdeck.slice().sort());
      const p=R.placements(s)[0];R.act(s,s.turn,{type:"place",...p});
      const c=A.unseen(R.publicState(s));
      assert.deepEqual(c.base.sort(),s.deck.slice().sort());
      assert.deepEqual(c.river.sort(),s.rdeck.slice().sort());
      R.act(s,s.turn,{type:"finish",feature:null});
    }
  }
});
test("AI cannot use hidden deck order; full state and public snapshot make identical seeded choices",()=>{
  const s=R.makeGame(players(3),true,A.randomSeed(11));
  const t=R.clone(s);t.deck.reverse();t.rdeck.reverse();
  const opts=()=>({random:A.randomSeed(71),settings:{budgetMs:Infinity,samples:2}});
  const m=A.choose(s,opts()),n=A.choose(t,opts()),o=A.choose(R.publicState(s),opts());
  assert.deepEqual(m,n);assert.deepEqual(m,o);
  valid(s,m);
});
test("lite0.5 returns legal complete decisions for 2–5 players, including claim-only old saves",()=>{
  for(let n=2;n<=5;n++){
    const s=R.makeGame(players(n),n%2===1,A.randomSeed(n));
    for(let j=0;j<10;j++)A.apply(s,A.choose(s,{random:A.randomSeed(j),settings:{samples:0,budgetMs:Infinity}}));
    {
      const m=A.choose(s,{random:A.randomSeed(n),settings:{budgetMs:Infinity,samples:1,replyLimit:6,horizon:1,candidates:3}});
      valid(s,m);
      const q=R.clone(s);R.act(q,q.turn,{type:"place",...m.place});
      const next=A.choose(q,{random:A.randomSeed(n),settings:{samples:0}});
      valid(q,next);
    }
  }
});
test("last tile maximizes exact terminal multi-player win/margin utility",()=>{
  for(const n of [2,3,5]){
    const s=R.makeGame(players(n),false,A.randomSeed(n+77));
    while(s.remaining>0&&s.phase!=="end")A.apply(s,A.choose(s,{random:A.randomSeed(s.version),settings:{samples:0,budgetMs:Infinity}}));
    assert.equal(s.phase,"place");
    const actor=s.turn;
    let optimum=-Infinity;
    for(const p of R.placements(s)){
      const q=R.clone(s);R.act(q,q.turn,{type:"place",...p});
      for(const feature of [null,...R.claimable(q)]){
        const end=R.clone(q);R.act(end,end.turn,{type:"finish",feature});
        assert.equal(end.phase,"end");
        optimum=Math.max(optimum,A.utility(end.players.map(x=>x.score),actor,0));
      }
    }
    const m=A.choose(s,{random:A.randomSeed(n)});
    valid(s,m);A.apply(s,m);
    assert.equal(A.utility(s.players.map(x=>x.score),actor,0),optimum);
  }
});
test("single policy and private observation allowlist, old difficulty metadata ignored",()=>{
  const s=R.makeGame([{name:"human"},{name:"bot",bot:true,difficulty:"adaptive"}],false,A.randomSeed(55));
  assert.equal(s.players[1].policy,"lite0.5");
  assert(!("difficulty" in s.players[1]));
  s.hiddenExtensionSecret=["secret"];s.players[0].privateCards=["secret"];
  const view=R.publicState(s);
  assert(!("hiddenExtensionSecret" in view));assert(!("privateCards" in view.players[0]));
  assert(!("deck" in view));assert(!("rdeck" in view));
  const m=A.choose(s,{random:A.randomSeed(1),settings:{samples:0,budgetMs:Infinity}});
  const before=R.clone(s);
  assert.throws(()=>A.apply(s,{place:m.place,feature:999}));
  assert.deepEqual(s,before);
});
test("complete 2–5 player AI games conserve meeples and finish, single policy",()=>{
  for(let n=2;n<=5;n++)for(const river of [false,true]){
    const s=R.makeGame(players(n),river,A.randomSeed(n+100+(river?1000:0)));
    let turns=0;
    while(s.phase!=="end"){
      const m=A.choose(s,{random:A.randomSeed(n*1000+turns),settings:{samples:0}});
      valid(s,m);A.apply(s,m);
      assert(++turns<=82);
      for(let i=0;i<n;i++){
        const placed=Object.values(s.board).flatMap(t=>t.meeples).filter(x=>x.player===i).length;
        assert.equal(s.players[i].supply+placed,7);
      }
    }
    assert(s.players.every(p=>p.supply===7&&Number.isInteger(p.score)));
  }
});
test("rotation signatures preserve symmetrical tile topology",()=>{
  assert.equal(A.rotationClass("B",0),A.rotationClass("B",1));
  assert.equal(A.rotationClass("U",0),A.rotationClass("U",2));
  assert.notEqual(A.rotationClass("D",0),A.rotationClass("D",1));
});
test("resource and multiplayer utility invariants",()=>{
  const game=R.makeGame(players(5),false,A.randomSeed(123));
  const model=CC.aiResources.createResourceModel(game,A.profile());
  const marginals=Array.from({length:7},(_,i)=>model.supplyValue(i+1)-model.supplyValue(i));
  assert(marginals.every((value,i)=>i===0||value<=marginals[i-1]+1e-10));
  const liquid={free:1,soon:0,later:0},promised={free:0,soon:1,later:0};
  assert(model.resourceValue(liquid)>model.resourceValue(promised));
  const a=[80,90,50,60,40],b=a.slice();b[2]+=10;
  assert(A.utility(b,0,20,1)<A.utility(a,0,20,1));
  assert(A.terminalUtility([20,20,10],0)>A.terminalUtility([10,20,20],0));
  assert(A.terminalUtility([20,19,10],0)>A.terminalUtility([20,20,10],0));
});
(async()=>{
  const s=R.makeGame(players(2),false,A.randomSeed(3));
  assert.equal(await A.chooseAsync(s,{cancelled:()=>true}),null);
  const m=await A.chooseAsync(s,{random:A.randomSeed(8),settings:{samples:0}});
  valid(s,m);console.log("PASS cooperative asynchronous decision and cancellation");
  console.log(`${count+1} AI test groups passed.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
