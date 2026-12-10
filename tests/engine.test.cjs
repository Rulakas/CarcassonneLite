const assert=require('node:assert/strict'),fs=require('node:fs');
require('../js/tiles.js');require('../js/extensions.js');require('../js/rules.js');require('../js/ai.js');require('../js/scenario.js');
const R=CC.rules,A=CC.ai,S=CC.search,P=CC.scenario;const crypto=require('node:crypto');
let groups=0;function test(name,f){f();groups++;console.log('PASS',name);}
const players=(n=2)=>Array.from({length:n},(_,i)=>({name:`P${i}`,bot:true}));
const take=g=>{let x=g.next();while(!x.done)x=g.next();return x.value;};
function normalized(g){
  const ids=new Map([...g.components].map(([id,c])=>[id,c.nodes.map(n=>n.id).sort().join(';')]));
  return [...g.components].map(([id,c])=>({nodes:ids.get(id),type:c.type,tiles:[...c.tileKeys].sort(),meeples:c.meeples.map(m=>`${m.player}/${m.k}/${m.feature}`).sort(),shields:c.shields,open:c.open,complete:c.complete,monasteryCount:c.monasteryCount||0,cities:[...c.cityRoots].map(k=>ids.get(k)).sort()})).sort((a,b)=>a.nodes.localeCompare(b.nodes));
}
test('integer graph and incremental candidate graphs match frozen v0.4 topology fingerprint and full rebuilds',()=>{
  let positions=0;const fingerprint=crypto.createHash("sha256");
  for(let seed=1;seed<=6;seed++){
    const rng=A.randomSeed(seed),s=R.makeGame(players(2+seed%4),seed%2===0,rng);
    while(s.phase!=='end'){
      
      const full=R.graph(s);fingerprint.update(JSON.stringify([R.placements(s),normalized(full)]));
      const legal=R.placements(s);
      for(const p of [legal[0],legal[Math.floor(rng()*legal.length)]]){
        const q=R.clone(s);R.act(q,q.turn,{type:'place',...p});
        assert.deepEqual(normalized(R.graphAfterPlace(full,q,q.last)),normalized(R.graph(q)));positions++;
      }
      const p=legal[Math.floor(rng()*legal.length)];R.act(s,s.turn,{type:'place',...p});
      const opts=[null,...R.claimable(s)];R.act(s,s.turn,{type:'finish',feature:opts[Math.floor(rng()*opts.length)]});
    }
  }
  assert.equal(fingerprint.digest('hex'),'86a22352d26b64a91a55fc79598f5ee3184dbbce037f7bca51d6cd162fc63d1a');assert.equal(positions,918);
});
test('public scenario roundtrip, claim stage, no real deck order, invalid snapshot rejected',()=>{
  const s=R.makeGame(players(),true,A.randomSeed(112));
  for(let i=0;i<12;i++)A.apply(s,A.choose(s,{random:A.randomSeed(i),settings:{samples:0,budgetMs:Infinity}}));
  const raw=P.serialize(s);assert(!('deck' in raw.state));assert(!('rdeck' in raw.state));
  const q=P.instantiate(raw,A.randomSeed(15));assert.deepEqual(q.deck.slice().sort(),s.deck.slice().sort());assert.deepEqual(q.board,s.board);
  const copy=R.clone(raw);copy.state.remaining++;assert.throws(()=>P.read(copy),/counts/);
  const m=R.placements(q)[0];R.act(q,q.turn,{type:'place',...m});assert.equal(P.read(P.serialize(q)).phase,'claim');
  const bad=P.serialize(q);bad.state.players[0].supply=99;assert.throws(()=>P.read(bad));
});
function puzzle(n=2){
  // Small arbitrary public puzzle with two possible future tile IDs.
  const s=R.makeGame(players(n),false,A.randomSeed(17));
  s.board={'0,0':{id:'D',r:0,meeples:[]}};s.current='E';s.deck=['E','B'];s.rdeck=[];s.remaining=2;s.riverRemaining=0;s.discarded=[];s.last=null;s.turn=0;s.phase='place';s.inventory={D:1,E:2,B:1};
  return s;
}
// Independent brute force: enumerate all legal rotations and claims, then
// branch on the next observed tile. Never choose based on the hidden order.
function brute(s){
  const actor=s.turn,n=s.players.length;
  if(s.phase==='end')return {v:s.players.map((p,i)=>S.strategicUtility(s.players.map(p=>p.score),i,0,true))};
  const bag=A.unseen(s).base;
  let best=null;
  for(const p of s.phase==='place'?R.placements(s):[null]){
    const placed=R.clone(s);if(p)R.act(placed,actor,{type:'place',...p});
    for(const feature of [null,...R.claimable(placed)]){
      let v=Array(n).fill(0);
      const variants=bag.length===2&&bag[0]!==bag[1]?[bag,bag.slice().reverse()]:[bag];
      for(const order of variants){
        const q=R.clone(placed);q.deck=order.slice();q.rdeck=[];
        R.act(q,actor,{type:'finish',feature});
        // With <=2 unseen, each distinct next observed tile fixes the rest.
        const child=brute(q);child.v.forEach((x,i)=>v[i]+=x/variants.length);
      }
      if(!best||v[actor]>best.v[actor]+1e-12)best={p,feature,v};
    }
  }
  return best;
}
test('exact chance-aware two-tile puzzle agrees with independent exhaustive minimax/MaxN',()=>{
  for(const n of [2,3]){
    const s=puzzle(n);assert.equal(P.read(P.serialize(s)).remaining,2);
    const ranked=take(A.rank(s,{deduplicate:true})),exact=take(S.exact(R.publicState(s),ranked,{deadline:Infinity,cap:1000000,weights:A.profile()}));
    assert(exact.complete);const b=brute(s);assert(Math.abs(exact.values[0]-b.v[0])<1e-9,`${n}: ${exact.values[0]} vs ${b.v[0]}`);
    const m=A.choose(s,{random:A.randomSeed(8),settings:{budgetMs:Infinity,samples:1,exactTiles:2,exactNodeCap:1000000}});
    assert(m.diagnostics.exact);const t=R.clone(s);t.deck.reverse();assert.deepEqual(m,A.choose(t,{random:A.randomSeed(8),settings:{budgetMs:Infinity,samples:1,exactTiles:2,exactNodeCap:1000000}}));
  }
});
test('multiset probabilities, endgame budget fallback and exact last draw',()=>{
  const o=S.orders(['A','A','B']);assert.equal(o.length,3);assert(Math.abs(o.reduce((a,x)=>a+x.prob,0)-1)<1e-12);assert(o.every(x=>Math.abs(x.prob-1/3)<1e-12));
  const s=puzzle();let m=A.choose(s,{settings:{budgetMs:100,samples:2,exactNodeCap:1}});assert(!m.diagnostics.exact);A.apply(s,m);
  assert(s.phase==='place');m=A.choose(s,{settings:{budgetMs:Infinity,samples:0}});assert(m);A.apply(s,m);
  if(s.phase!=='end'){assert.equal(s.remaining,0);m=A.choose(s,{settings:{budgetMs:Infinity,samples:1}});assert(m.diagnostics.exact);A.apply(s,m);assert.equal(s.phase,'end');}
});
test('declarative standard-rule DLC registers, conserves inventory and searches full game',()=>{
  const def=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../examples/standard-tile-pack.json')));
  CC.extensions.register(def);assert.throws(()=>CC.extensions.register(def));
  assert.throws(()=>CC.extensions.register({id:'bad',rules:'new-scoring',tiles:def.tiles}));
  const s=R.makeGame(players(),true,A.randomSeed(177),{packs:[def.id]});assert.equal(s.inventory['demo-cap'],2);
  let turns=0;while(s.phase!=='end'){
    const bag=A.unseen(s);assert.deepEqual(bag.base.slice().sort(),s.deck.slice().sort());assert.deepEqual(bag.river.slice().sort(),s.rdeck.slice().sort());
    if(turns===10){const q=P.instantiate(P.serialize(s),A.randomSeed(8));assert.deepEqual(q.deck.slice().sort(),s.deck.slice().sort());}
    A.apply(s,A.choose(s,{random:A.randomSeed(turns++),settings:{samples:0,budgetMs:Infinity}}));assert(turns<=85);
  }
  assert(s.players.every(p=>p.supply===7));
});
test('search adapter can solve another action type without modifying the search controller',()=>{
  // Toy take-one/take-two game; arbitrary action IDs rather than place/feature.
  const clone=s=>JSON.parse(JSON.stringify(s));
  const adapter={publicState:clone,remaining:s=>s.tokens-1,terminal:s=>s.tokens===0,pending:()=>false,
    lastActionExact:s=>s.tokens===1,profile:()=>({}),fallback:s=>({take:1,value:-100}),inventory:s=>s.tokens,sample:clone,
    apply(s,m){s.tokens-=m.take;if(s.tokens===0)s.players[s.turn].score=1;else s.turn=1-s.turn;return s;},
    terminalValues:s=>s.players.map(p=>p.score),evaluate:s=>s.players.map(p=>p.score),
    moveKey:m=>String(m.take),claimKey:()=>null,output:(m,diagnostics)=>({take:m.take,diagnostics}),stateKey:s=>JSON.stringify(s),canEnumerate:()=>true,
    *rank(s,o){const ms=[1,2].filter(n=>n<=s.tokens).map(take=>({take,value:take,values:s.players.map((p,i)=>s.tokens===take&&i===s.turn?1:p.score)}));for(const m of ms){o.onCandidate?.(m);yield;}return ms.sort((a,b)=>b.value-a.value);},
    chanceTransitions(s,m){const q=clone(s);this.apply(q,m);return [{child:q,prob:1}];}
  };
  S.registerAdapter('toy-take',adapter);
  const s={ruleset:'toy-take',tokens:2,turn:0,players:players().map(p=>({...p,score:0}))};
  const m=A.choose(s,{settings:{budgetMs:Infinity,samples:1,exactTiles:2}});assert.equal(m.take,2);assert(m.diagnostics.exact);
});
test('root time budget and safe fallback are bounded on late middle game',()=>{
  const s=R.makeGame(players(5),false,A.randomSeed(921));
  for(let i=0;i<45;i++)A.apply(s,A.choose(s,{random:A.randomSeed(i),settings:{samples:0,budgetMs:Infinity}}));
  const t=performance.now(),m=A.choose(s,{random:A.randomSeed(12),settings:{budgetMs:80}}),ms=performance.now()-t;
  assert(ms<1000,`80ms budget unexpectedly took ${ms}`);assert(R.canPlace(s,s.current,m.place.x,m.place.y,m.place.r));A.apply(s,m);console.log('  budget smoke ms:',ms.toFixed(1));
});
test('save migration preserves actual draw order, rejects corrupt saves and rolls back invalid DLC imports',()=>{
  const s=R.makeGame(players(5),true,A.randomSeed(156));
  for(let i=0;i<5;i++)A.apply(s,A.choose(s,{settings:{samples:0,budgetMs:Infinity}}));
  s.players.forEach(p=>{delete p.policy;p.difficulty="adaptive";p.aiStrength=.72;});
  s.aiHumanSkill={0:{quality:.7}};s.aiObservation={secret:true};
  const migrated=P.restore(s);
  assert.deepEqual(migrated.deck,s.deck);assert.deepEqual(migrated.rdeck,s.rdeck);
  assert.deepEqual(migrated.board,s.board);
  assert(migrated.players.every(p=>p.policy==="lite0.5"&&!Object.hasOwn(p,"difficulty")));
  assert(!Object.hasOwn(migrated,"aiHumanSkill"));
  const broken=R.clone(s);broken.deck.pop();assert.throws(()=>P.restore(broken),/deck/);
  const original=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../examples/standard-tile-pack.json')));
  const def={...original,id:"rollback-test",tiles:original.tiles.map(t=>({...t,id:"rollback-"+t.id}))};
  const before=CC.extensions.definitions();
  const invalid=P.serialize(s);invalid.packDefinitions=[def];invalid.state.remaining++;
  assert.throws(()=>P.read(invalid));
  assert.deepEqual(CC.extensions.definitions(),before);
  assert(!Object.hasOwn(CC.packs,def.id));
  for(const tile of def.tiles)assert(!Object.hasOwn(CC.tiles,tile.id));
});
console.log(`${groups} v0.5 engine groups passed.`);
