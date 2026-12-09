// Pure, interruptible public-information search. Shared by Node and browser.
(() => {
  const A=CC.ai,R=CC.rules;
  const now=()=>performance.now(), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const key=m=>m.place?`${m.place.x},${m.place.y},${m.place.r}`:"claim";
  const left=s=>A.totalLeft(s);
  function strategicUtility(values,actor,remaining,terminal=false){
    const others=values.filter((_,i)=>i!==actor),margin=values[actor]-Math.max(...others);
    if(terminal)return A.terminalUtility(values,actor);
    // A smooth probability proxy, not a calibrated probability; same units
    // at every simulated depth. Avoid mixing the legacy 200-point win bonus
    // with nonterminal point evaluations.
    const temperature=2.8+1.65*Math.sqrt(Math.max(1,remaining));
    return 1/(1+Math.exp(-margin/temperature))+.001*Math.tanh(margin/50);
  }
  function diverse(ranked,n,moveKey=key,claimKey=m=>m.feature){
    if(!n)return [];
    const selected=[],seen=new Set(),features=new Set();
    const add=m=>{if(m&&!selected.includes(m)&&selected.length<n){selected.push(m);seen.add(moveKey(m));features.add(claimKey(m));}};
    add(ranked[0]);
    // Reserve claim/no-claim alternatives at the best placement and globally
    // competitive alternatives of each feature type, not only top positions.
    const alternative=ranked.find(m=>moveKey(m)===moveKey(ranked[0])&&claimKey(m)!==claimKey(ranked[0]));
    if(n>=4)add(alternative);
    if(n>=4)add(ranked.find(m=>claimKey(m)==="reserve"));
    for(const m of ranked){if(selected.length>=Math.ceil(n*.65))break;if(!seen.has(moveKey(m)))add(m);}
    for(const m of ranked){if(selected.length>=n)break;if(!features.has(claimKey(m)))add(m);}
    for(const m of ranked){if(selected.length>=n)break;add(m);}
    return selected;
  }
  // Weighted permutations of a tiny multiset; equal tile IDs are not distinct.
  function orders(ids){
    const counts=new Map();for(const id of ids)counts.set(id,(counts.get(id)||0)+1);
    const out=[];
    function rec(prefix,n,p){
      if(!n){out.push({ids:prefix,prob:p});return;}
      for(const [id,k] of counts)if(k){counts.set(id,k-1);rec(prefix.concat(id),n-1,p*k/n);counts.set(id,k);}
    }
    rec([],ids.length,1);return out;
  }
  function drawOrders(bag){
    const lake=CC.packs.river.end,hasLake=bag.river.includes(lake);
    return orders(bag.base).flatMap(b=>orders(bag.river.filter(id=>id!==lake)).map(r=>({base:b.ids,river:r.ids.concat(hasLake?[lake]:[]),prob:b.prob*r.prob})));
  }
  function stateKey(s){
    return JSON.stringify([s.turn,s.phase,s.current,s.last,s.riverTip,s.remaining,s.riverRemaining,
      [...(s.discarded||[])].sort(),s.players.map(p=>[p.score,p.supply]),
      Object.entries(s.board).sort(([a],[b])=>a.localeCompare(b)).map(([k,t])=>[k,t.id,t.r,t.meeples])]);
  }
  // Search-facing rules adapter. New mechanics can supply different legal
  // actions and transitions without changing the budget/sampling controller.
  // Built-in browser UI still understands only standard placement/claim moves.
  const standard={
    publicState:R.publicState,remaining:left,terminal:s=>s.phase==="end",
    pending:s=>s.phase==="place",lastActionExact:s=>left(s)===0,
    rank:(s,o)=>A.rank(s,o),evaluate:(s,w)=>A.evaluator(s,w).describe(s).final,
    terminalValues:s=>s.players.map(p=>p.score),profile:w=>A.profile(w),
    fallback:s=>({place:s.phase==="place"?R.placements(s)[0]:null,feature:null,value:-Infinity}),
    inventory:A.unseen,sample:A.sampleState,apply:A.apply,moveKey:key,claimKey:m=>m.category??m.feature,
    output:(m,diagnostics)=>({place:m.place,feature:m.feature,diagnostics}),stateKey,
    canEnumerate:(s,bag)=>bag.base.length+bag.river.length===left(s),
    chanceTransitions(q,m){
      const outcomes=new Map();
      for(const o of drawOrders(A.unseen(q))){
        const child=R.publicState(q);child.deck=o.base.slice();child.rdeck=o.river.slice();child.log=[];
        A.apply(child,m);const k=stateKey(child),v=outcomes.get(k);
        if(v)v.prob+=o.prob;else outcomes.set(k,{child,prob:o.prob});
      }
      return [...outcomes.values()];
    }
  };
  const adapters=new Map([["standard",standard]]);
  function registerAdapter(id,adapter){
    if(typeof id!=="string"||!id||adapters.has(id))throw Error("Duplicate/invalid search adapter ID");
    const required=["publicState","remaining","terminal","pending","lastActionExact","rank","evaluate","terminalValues","profile","fallback","inventory","sample","apply","moveKey","claimKey","output","stateKey"];
    for(const name of required)if(typeof adapter[name]!=="function")throw Error("Missing adapter method: "+name);
    adapters.set(id,Object.freeze({...adapter}));
  }
  // Exact expectimax / MaxN for very small bags. Future actions depend only on
  // the next revealed tile and public state, NEVER on a pre-sampled future order.
  function* exact(s,ranked,ctx){
    const D=ctx.adapter||standard,memo=new Map();let nodes=0;
    const abort=Symbol("exact budget");
    function guard(){if(now()>=ctx.deadline||nodes>=ctx.cap)throw abort;}
    const utilities=values=>values.map((_,i)=>strategicUtility(values,i,0,true));
    function* solve(q,rootRank=null){
      guard();nodes++;
      if(D.terminal(q))return {values:utilities(D.terminalValues(q))};
      const id=D.stateKey(q);if(!rootRank&&memo.has(id))return memo.get(id);
      let moves=rootRank;
      if(!moves){const g=D.rank(q,{deduplicate:true,weights:ctx.weights});let next=g.next();while(!next.done){guard();yield;next=g.next();}moves=next.value;}
      if(!moves.length)throw Error("No legal endgame move");
      if(D.lastActionExact(q)){const result={move:moves[0],values:utilities(moves[0].values)};memo.set(id,result);return result;}
      let best=null;
      for(const m of moves){
        guard();const outcomes=D.chanceTransitions(q,m);nodes+=outcomes.length;guard();
        const values=q.players.map(()=>0);
        for(const {child,prob} of outcomes){
          const result=yield* solve(child);result.values.forEach((v,i)=>values[i]+=prob*v);
        }
        if(!best||values[q.turn]>best.values[q.turn]+1e-12)best={move:m,values};
        yield;
      }
      memo.set(id,best);return best;
    }
    try{const result=yield* solve(s,ranked);return {...result,nodes,complete:true};}
    catch(e){if(e!==abort)throw e;return {complete:false,nodes};}
  }
  function* decide(input,options={}){
    const D=options.adapter||adapters.get(input.ruleset||"standard");
    if(!D)throw Error("Unknown search adapter: "+input.ruleset);
    const s=D.publicState(input);if(D.terminal(s))return null;
    if(D===standard&&s.phase!=="place"&&s.phase!=="claim")throw Error("Unsupported decision phase");
    const actor=s.turn,level=A.ID;
    const cfg={...A.config(s.players.length),...options.settings},weights=D.profile(options.weights),random=options.random||Math.random;
    const start=now(),requested=cfg.budgetMs;
    const deadline=requested===Infinity?Infinity:start+clamp(Number(requested)||0,1,4250);
    const diag={level,rootMoves:0,samples:0,searchNodes:0,exact:false,exactNodes:0,rounds:0,stageSamples:0,stageHorizon:0,initialCandidates:0,horizon:0,rootComplete:false,searchOverride:false,pairedAdvantage:null,pairedUncertainty:null};
    let best=D.fallback(s);
    if(!best||(D===standard&&s.phase==="place"&&!best.place))throw Error("No legal move");
    const finish=()=>D.output(best,{...diag,heuristic:Number.isFinite(best.value)?best.value:null});
    const report=()=>options.onProgress?.(finish());
    const rankStart=now();
    const root=D.rank(s,{random,aggression:cfg.aggression,deduplicate:true,weights,onCandidate:m=>{diag.rootMoves++;if(m.value>best.value)best=m;}});
    let next=root.next();
    while(!next.done){report();yield;if(now()>=deadline)return finish();next=root.next();}
    const ranked=next.value;diag.rootComplete=true;diag.rootMoves=ranked.length;
    if(!ranked.length)return finish();best=ranked[0];report();
    if(D.lastActionExact(s)){diag.exact=true;return finish();}
    if(cfg.noise>0){
      let high=-Infinity;
      for(const m of ranked.filter(m=>m.value>=ranked[0].value-cfg.noise*2.4).slice(0,24)){
        const v=m.value-cfg.noise*Math.log(-Math.log(clamp(random(),1e-8,1-1e-8)));
        if(v>high){high=v;best=m;}
      }
    }
    if(!cfg.samples||now()>=deadline)return finish();
    const bag=D.inventory(s);
    // Explicit complete endgame enumeration with time/node guard. Never claim
    // exactness if it aborts. Leave time for approximate search if necessary.
    if(D.chanceTransitions&&D.canEnumerate?.(s,bag)&&D.remaining(s)<=Math.min(3,cfg.exactTiles||0)){
      const endDeadline=deadline===Infinity?Infinity:Math.min(deadline,start+(deadline-start)*.63);
      const result=yield* exact(s,ranked,{deadline:endDeadline,cap:cfg.exactNodeCap??24000,weights,adapter:D});
      diag.exactNodes=result.nodes;
      if(result.complete){best=result.move;diag.exact=true;report();return finish();}
    }
    const elapsed=Math.max(.1,now()-rankStart),rootPositions=Math.max(1,new Set(ranked.map(D.moveKey)).size);
    const initialDepth=Math.max(1,Math.min(cfg.horizon,2)),replyLimit=Math.max(0,cfg.replyLimit||0);
    // Estimate cost per reply from root scanning. Keep first matched sample
    // affordable; in finite time prefer breadth first, then deeper survivors.
    const perReply=Math.max(.25,elapsed/rootPositions*Math.max(2,replyLimit||rootPositions)*1.3);
    const affordable=deadline===Infinity?cfg.candidates:Math.floor(Math.max(0,deadline-now())/(perReply*initialDepth*2.5));
    const count=Math.max(2,Math.min(cfg.candidates,Math.max(2,affordable),ranked.length));
    let beam=diverse(ranked,count,D.moveKey,D.claimKey).map(m=>({m,sum:0,n:0,diff:0,diffSq:0,root:strategicUtility(m.values,actor,D.remaining(s),false)}));
    const anchor=beam[0];
    diag.initialCandidates=beam.length;
    if(beam.length<2)return finish();
    let stage=0,confirmed=anchor.m,confirmedEvidence=null;
    function combined(c){const mean=c.n?c.sum/c.n:c.root;const prior=2;return (prior*c.root+c.n*mean)/(prior+c.n);}
    function evidence(c){
      const n=c.n,mean=n?c.diff/n:0;
      const variance=n>1?Math.max(0,(c.diffSq-c.diff*c.diff/n)/(n-1)):1;
      const se=Math.sqrt(Math.max(.0001,variance)/Math.max(1,n));
      const advantage=(c.diff+2*(c.root-anchor.root))/(n+2);
      return {advantage,se,credible:n>=3&&advantage>Math.max(.008,.85*se)};
    }
    function select(){
      // Comparisons at a new depth are independent of shallower rollouts.
      // Retain the last confirmed move until there is enough new evidence.
      if(anchor.n>=3){
        const challengers=beam.filter(c=>c!==anchor).map(c=>({c,...evidence(c)})).filter(e=>e.credible).sort((a,b)=>b.advantage-a.advantage);
        if(challengers.length){
          const e=challengers[0];confirmed=e.c.m;confirmedEvidence=e;
        }else{confirmed=anchor.m;confirmedEvidence=null;}
      }
      best=confirmed;
      diag.searchOverride=confirmed!==anchor.m;
      diag.pairedAdvantage=confirmedEvidence?.advantage??null;
      diag.pairedUncertainty=confirmedEvidence?.se??null;
    }
    outer:while(diag.samples<cfg.samples&&now()<deadline){
      const horizon=Math.min(Math.max(1,cfg.horizon),initialDepth+stage*2);
      const roundTarget=Math.min(cfg.samples-diag.samples,Math.min(12,3*2**stage));
      // Compare evidence within a single horizon. Repeated rounds at the
      // same depth strengthen the estimate instead of discarding it.
      if(diag.stageHorizon!==horizon){
        for(const c of beam){c.sum=0;c.n=0;c.diff=0;c.diffSq=0;}
        diag.stageSamples=0;diag.stageHorizon=horizon;
      }
      let matched=0;
      for(let row=0;row<roundTarget;row++){
        const seed=(random()*4294967296)>>>0,scores=[];
        for(const c of beam){
          if(now()>=deadline)break outer;
          const rng=A.randomSeed(seed),q=D.sample(s,bag,rng);
          D.apply(q,c.m);
          // All replies are selected with public information; sampled hidden
          // order is used only by the authoritative draw transition.
          for(let ply=0;ply<horizon&&!D.terminal(q);ply++){
            const replies=D.rank(q,{limit:D.remaining(q)<=1?0:replyLimit,random:rng,aggression:1,deduplicate:true,weights});
            let step=replies.next();while(!step.done){diag.searchNodes++;yield;if(now()>=deadline)break outer;step=replies.next();}
            const reply=step.value[0];if(!reply)throw Error("No legal rollout reply");
            D.apply(q,reply);
          }
          // At a leaf with the last tile drawn but not played, resolve that
          // last action rather than evaluating it as a terminal board.
          let vals,terminal=D.terminal(q);
          if(terminal)vals=D.terminalValues(q);
          else if(D.lastActionExact(q)){
            const last=D.rank(q,{deduplicate:true,weights});let step=last.next();while(!step.done){diag.searchNodes++;yield;if(now()>=deadline)break outer;step=last.next();}
            vals=step.value[0].values;terminal=true;
          }else vals=D.evaluate(q,weights);
          scores.push(strategicUtility(vals,actor,D.remaining(q)+(D.pending(q)?1:0),terminal));
        }
        // Atomic matched row: never commit unequal sample counts.
        const baseline=scores[beam.indexOf(anchor)];
        scores.forEach((v,i)=>{const c=beam[i],d=v-baseline;c.sum+=v;c.n++;c.diff+=d;c.diffSq+=d*d;});
        diag.samples++;matched++;diag.stageSamples++;diag.horizon=Math.max(diag.horizon,horizon);
        beam.sort((a,b)=>combined(b)-combined(a));select();report();yield;
      }
      if(!matched)break;
      diag.rounds++;
      // Keep two finalists; continue sampling them with increasing depth.
      if(beam.length>2&&matched>=3){
        const n=Math.max(2,Math.ceil(beam.length/2));
        const incumbent=beam.find(c=>c.m===confirmed);
        const retained=[anchor];
        if(incumbent&&incumbent!==anchor)retained.push(incumbent);
        for(const c of beam)if(retained.length<n&&!retained.includes(c))retained.push(c);
        beam=retained;
      }
      stage++;
    }
    return finish();
  }
  CC.search={decide,exact,orders,drawOrders,strategicUtility,diverse,registerAdapter,standardAdapter:Object.freeze(standard)};
})();
