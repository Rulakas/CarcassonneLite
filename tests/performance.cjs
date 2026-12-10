// Optional actual-time smoke test, not a physical-phone benchmark.
const assert=require('node:assert/strict');
require('../js/tiles.js');require('../js/extensions.js');require('../js/rules.js');require('../js/ai.js');
const R=CC.rules,A=CC.ai;
for(const [n,river,turns] of [[2,false,0],[3,true,23],[4,false,42],[5,true,50]]){
  const rng=A.randomSeed(901+n);
  const s=R.makeGame(Array.from({length:n},()=>({bot:true})),river,A.randomSeed(700+n));
  for(let i=0;i<turns&&s.phase!=='end';i++){
    const options=R.placements(s),place=options[Math.floor(rng()*options.length)];
    R.act(s,s.turn,{type:'place',...place});
    const claims=[null,...R.claimable(s)];
    R.act(s,s.turn,{type:'finish',feature:claims[Math.floor(rng()*claims.length)]});
  }
  const start=performance.now(),m=A.choose(s,{random:A.randomSeed(11+n)});
  R.applyJoint(s,m);
  const ms=performance.now()-start;
  console.log(JSON.stringify({players:n,river,turns,ms:Math.round(ms),diagnostics:m.diagnostics}));
  assert(m.diagnostics.level==='lite0.5');
}
