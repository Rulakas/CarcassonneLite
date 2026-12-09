// Declarative lessons. Goals are whitelisted, never evaluated as source code.
(() => {
  const R=CC.rules, registry=new Map();
  const kinds=new Set(['place','finish','claim','score','end']);
  function register(course){
    if(!course||typeof course.id!=='string'||!/^[-a-z0-9]{1,48}$/.test(course.id)||registry.has(course.id)||typeof course.title!=='string'||!Array.isArray(course.steps)||!course.steps.length)throw Error('Invalid lesson');
    for(const s of course.steps){if(typeof s.text!=='string'||!kinds.has(s.goal)||!s.setup)throw Error('Invalid lesson step');}
    registry.set(course.id,R.clone(course));
  }
  function force(s,id){
    if(id===s.current)return;
    const deck=CC.tiles[id]?.pack==='river'?s.rdeck:s.deck,i=deck.indexOf(id);
    if(i<0)throw Error('Teaching tile unavailable: '+id);
    deck[i]=s.current;s.current=id;
  }
  function setup(def){
    const s=R.makeGame([{name:'学员'},{name:'示范玩家'}],!!def.river,()=>.5,{packs:def.packs||[]});
    if(def.current)force(s,def.current);
    for(const move of def.moves||[]){if(move.current)force(s,move.current);R.applyJoint(s,{place:move.place,feature:move.feature??null});}
    if(def.finalCurrent)force(s,def.finalCurrent);
    // Small, explicit teaching inventories are useful for terminal scoring.
    // They are isolated from the regular game and still use real draw/score rules.
    if(def.shortDeck){
      if(s.rdeck.length||def.shortDeck.some(id=>!Object.hasOwn(CC.tiles,id)))throw Error('Invalid teaching inventory');
      s.deck=def.shortDeck.slice();s.remaining=s.deck.length;s.inventory={};
      for(const id of [...Object.values(s.board).map(t=>t.id),s.current,...s.deck,...s.discarded])s.inventory[id]=(s.inventory[id]||0)+1;
    }
    if(def.phase==='claim'){const p=def.place||R.placements(s)[0];R.act(s,s.turn,{type:'place',...p});}
    return s;
  }
  function create(id){
    const course=registry.get(id);if(!course)throw Error('课程不存在');
    const progress=CC.storage.get('tutorial')?.[id];
    const lesson={course,index:0,done:false,complete:false,resumeIndex:progress&&progress!==true&&!progress.complete?Math.min(course.steps.length-1,Math.max(0,Number(progress.index)||0)):0,
      get step(){return course.steps[this.index];},
      reset(i=0){this.index=Math.max(0,Math.min(course.steps.length-1,i));this.done=false;this.complete=false;const s=setup(this.step.setup);this.state=s;this.score=s.players.map(p=>p.score);return s;},
      before(a){
        if(this.done)throw Error('请进入下一步');
        if(this.step.goal==='claim'&&a.type==='finish'&&a.feature===null)throw Error('本步骤需要放置米宝');
        if(this.step.featureType&&a.type==='finish'&&(a.feature===null||CC.tiles[this.state.board[this.state.last]?.id]?.features[a.feature]?.type!==this.step.featureType))throw Error('请选择指定地形');
      },
      after(a,s){
        this.state=s;const goal=this.step.goal;
        const delta=s.players.map((p,i)=>p.score-this.score[i]);
        this.done=goal==='place'?a.type==='place':goal==='finish'?a.type==='finish':goal==='claim'?a.type==='finish'&&a.feature!==null:goal==='score'?(this.step.scoreDelta?delta.every((n,i)=>n===this.step.scoreDelta[i]):delta.some(n=>n>0)):s.phase==='end';
        if(this.done){this.complete=this.index===course.steps.length-1;const old=CC.storage.get('tutorial')||{};CC.storage.set('tutorial',{...old,[id]:{index:this.complete?0:this.index+1,complete:this.complete||old[id]?.complete||old[id]===true}});}
      }
    };return lesson;
  }
  CC.tutorial={register,create,list:()=>[...registry.values()].map(c=>({id:c.id,title:c.title,description:c.description,requires:c.requires||[],steps:c.steps.length}))};
})();
