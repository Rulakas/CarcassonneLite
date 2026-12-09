// Reusable dedicated worker with an end-to-end deadline and cancellable fallback.
(() => {
  const A=CC.ai,R=CC.rules,cooperative=A.chooseAsync;
  let worker=null,active=null,sequence=0;
  function closeWorker(){if(worker)worker.terminate();worker=null;}
  A.chooseAsync=async function(input,options={}){
    if(options.cancelled?.())return null;
    const started=performance.now(),state=R.publicState(input);
    if(state.phase==="end")return null;
    const budget=Math.max(1,Math.min(4250,Number(options.settings?.budgetMs??4250)||4250));
    const remaining=()=>Math.max(1,budget-(performance.now()-started));
    const local=()=>cooperative(state,{...options,settings:{...options.settings,budgetMs:remaining()}});
    if(typeof Worker==="undefined"||typeof location==="undefined"||location.protocol==="file:"||options.random||options.adapter||(input.ruleset&&input.ruleset!=="standard"))return local();
    if(active)return local(); // independent local analysis cannot replace another request
    if(!worker){
      try{worker=new Worker(new URL('js/ai-worker.js',document.baseURI));}
      catch{return local();}
    }
    return new Promise(resolve=>{
      const requestId=++sequence;
      let settled=false,gotProgress=false;
      let latest={place:state.phase==="place"?R.placements(state)[0]:null,feature:null,diagnostics:{level:A.ID,rootComplete:false,exact:false}};
      const settle=(move,terminate=false)=>{
        if(settled)return;settled=true;clearTimeout(timer);clearInterval(cancel);
        active=null;if(terminate)closeWorker();resolve(move);
      };
      const fallback=(reason)=>({...latest,diagnostics:{...latest.diagnostics,exact:false,[reason]:true}});
      const timer=setTimeout(()=>settle(fallback("watchdog"),true),Math.min(4600,budget+350));
      const cancel=setInterval(()=>{if(options.cancelled?.())settle(null,true);},40);
      active=requestId;
      worker.onmessage=event=>{
        if(settled||event.data?.requestId!==requestId)return;
        if(options.cancelled?.()){settle(null,true);return;}
        const data=event.data;
        if(data.kind==="progress"&&data.move){latest=data.move;gotProgress=true;options.onProgress?.(latest);}
        else if(data.kind==="done")settle(data.move);
        else if(data.kind==="error")settle(fallback("workerError"),true);
      };
      worker.onerror=()=>{
        if(settled)return;
        if(!gotProgress&&remaining()>200){
          // Consume only the remainder of the original budget.
          settle(local().catch(()=>fallback("workerError")),true);
        }else settle(fallback("workerError"),true);
      };
      const {cancelled,onProgress,random,adapter,...serial}=options;
      try{worker.postMessage({requestId,state,options:serial,packs:CC.extensions?.definitions()||[],deadline:Date.now()+remaining()});}
      catch{settle(local().catch(()=>fallback("workerError")),true);}
    });
  };
})();
