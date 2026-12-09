// All UIs consume the same read-only public state and dispatch interface.
(()=>{
 const R=CC.rules,A=CC.ai;let activeSearch=null;
 class Session{
  constructor(mode){this.mode=mode;this.listeners=new Set();this.closed=false;this.paused=false;this.delay=100;this._view=null;this._legal=null;this.error='';}
  subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
  notify(){if(this.closed)return;for(const fn of this.listeners)fn(this);this.schedule();}
  fail(e){this.error=e?.message||String(e);this.notify();}
  authority(){return this.room?(this.room.host?this.room.game:null):this.game;}
  getState(){if(this.room)return this.room.snapshot;const s=this.game;if(!s)return null;if(!this._view||this._source!==s||this._view.version!==s.version){this._source=s;this._view=R.publicState(s);}return this._view;}
  getSeats(){return this.room?this.room.members:(this.getState()?.players||[]).map(p=>({name:p.name,type:p.bot?'bot':'local',online:true,bot:p.bot}));}
  canAct(){const s=this.getState();return !!s&&s.phase!=='end'&&!s.players[s.turn].bot&&(!this.room||(this.room.connected&&!this.room.pending&&(this.room.host?this.room.members[s.turn]?.type==='local':this.room.seat===s.turn)))&&!this.lesson?.done;}
  getLegalActions(){const s=this.getState(),allowed=this.canAct();if(!s)return {placements:[],claims:[]};if(!this._legal||this._legal.s!==s||this._legal.allowed!==allowed)this._legal={s,allowed,placements:allowed&&s.phase==='place'?R.placements(s):[],claims:allowed&&s.phase==='claim'?R.claimable(s):[]};return this._legal;}
  dispatch(a){if(!this.canAct())throw Error('当前不可操作');this.error='';this.cancelAnalysis();if(this.lesson)this.lesson.before(a);if(this.room)this.room.action(a);else{R.act(this.game,this.game.turn,a);if(this.lesson)this.lesson.after(a,this.game);this.commit();}}
  commit(){if(this.mode==='local'&&this.game&&!CC.storage.saveGame(this.game))this.error='无法持久保存本地存档（浏览器存储不可用）';this.notify();}
  connect(){return this.begin?this.begin():Promise.resolve();}
  start(){if(this.room)this.room.start();else this.notify();}
  exportScenario(){return CC.scenario.serialize(this.getState());}
  get allBots(){const s=this.getState();return !!s&&s.players.every(p=>p.bot)&&!this.room;}
  setPaused(p){if(!this.allBots)return;this.paused=!!p;this.cancelBot();this.notify();}
  step(){if(!this.allBots||this.job||this.getState().phase==='end')return;this.paused=true;this.runBot(true);}
  cancelBot(){clearTimeout(this.timer);this.timer=null;if(this.job)this.job.cancelled=true;this.job=null;}
  cancelAnalysis(){if(this.analysis)this.analysis.cancelled=true;this.analysis=null;}
  async analyze(){const s=this.getState();if(this.room||!this.canAct()||this.analysis||this.lesson)throw Error('当前不可分析');const job={cancelled:false};this.analysis=job;this.notify();try{const m=await this.search(s,()=>job.cancelled||this.closed||this.getState()!==s);return m;}finally{if(this.analysis===job){this.analysis=null;this.notify();}}}
  async search(s,cancelled){while(activeSearch){await activeSearch.catch(()=>{});if(cancelled())return null;}if(cancelled())return null;const work=Promise.resolve().then(()=>A.chooseAsync(s,{cancelled}));activeSearch=work;try{return await work;}finally{if(activeSearch===work)activeSearch=null;}}
  schedule(){const s=this.authority();if(!s||s.phase==='end'||!s.players[s.turn].bot||this.paused||this.job||this.closed||this.botFailed)return;this.runBot(false);}
  runBot(single){const s=this.authority();if(!s||this.job||!s.players[s.turn]?.bot||s.phase==='end')return;this.cancelAnalysis();const job={s,version:s.version,cancelled:false};this.job=job;const cancelled=()=>this.closed||job.cancelled||this.job!==job||this.authority()!==s||s.version!==job.version;this.timer=setTimeout(async()=>{this.timer=null;if(cancelled())return;this.listeners.forEach(fn=>fn(this));try{const move=await this.search(R.publicState(s),cancelled);if(cancelled())return;if(!move)throw Error('电脑未返回动作');if(this.room){this.job=null;this.room.botMove(move);}else{A.apply(s,move);this.job=null;this.commit();}}catch(e){if(!this.closed&&!job.cancelled&&this.authority()===s&&s.version===job.version){this.job=null;this.botFailed=true;this.fail('电脑操作失败：'+e.message);}}},single?0:this.delay);}
  retryBot(){this.botFailed=false;this.error='';this.notify();}
  resetLesson(step){if(!this.lesson)throw Error('不是教学会话');this.game=this.lesson.reset(step);this._view=null;this.notify();}
  close(){this.closed=true;this.cancelBot();this.cancelAnalysis();this.room?.close();this.listeners.clear();}
 }
 function create(q,network={}){q=CC.roomProtocol.config(q);if(q.remote){const s=roomSession(q.name,network,true);s.begin=()=>s.room.create(q);return s;}const s=new Session('local');s.game=R.makeGame(CC.roomProtocol.seats(q),q.river);return s;}
 function restore(raw){const s=new Session('local');s.game=CC.scenario.restore(raw);return s;}
 function fromScenario(raw){const s=new Session('local');s.game=CC.scenario.instantiate(raw);return s;}
 function tutorial(id){const s=new Session('tutorial');s.lesson=CC.tutorial.create(id);s.game=s.lesson.reset(s.lesson.resumeIndex);return s;}
 function roomSession(name,network,host){if(CC.transport)network=CC.transport.normalize(network);const s=new Session('online');s.room=new CC.Room({name,network,guestRecord:CC.storage.get('guest'),onUpdate:()=>s.notify(),onError:e=>s.fail(e),onPersist:r=>CC.storage.set(host?'host':'guest',r)});return s;}
 function join(code,name,network={}){if(CC.transport){const p=CC.transport.parseInvite(code,network);code=p.code;network=p.network;}const s=roomSession(name,network,false);s.begin=()=>s.room.join(code);return s;}
 function recover(record,name,network={}){if(!record)throw Error('无房主恢复记录');const s=roomSession(name,record.network||{...network,method:"peerjs"},true);s.begin=()=>s.room.create(record.config,record);return s;}
 CC.session={create,restore,fromScenario,tutorial,join,recover,Session};
})();
