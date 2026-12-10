// Optional network SDKs. Same-origin pinned files first; retry only on demand.
globalThis.CC ||= {};
(()=>{
 const registry={
   peerjs:{global:'Peer',urls:['js/vendor/peerjs.min.js','https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js']},
   mqtt:{global:'mqtt',urls:['js/vendor/mqtt.min.js','https://cdn.jsdelivr.net/npm/mqtt@5.10.4/dist/mqtt.min.js']},
   goeasy:{global:'GoEasy',urls:['https://cdn.goeasy.io/goeasy-2.13.24.min.js']}
 };
 const pending=new Map();
 function script(src,name,integrity){return new Promise((ok,no)=>{
   const s=document.createElement('script');let done=false;
   const finish=e=>{if(done)return;done=true;clearTimeout(timer);s.onload=s.onerror=null;if(e){s.remove();no(e);}else ok(globalThis[name]);};
   const timer=setTimeout(()=>finish(Error('SDK 加载超时')),8000);
   s.src=src;if(integrity){s.integrity=integrity;s.crossOrigin='anonymous';}
   s.onload=()=>finish(globalThis[name]?null:Error('SDK 未加载'));
   s.onerror=()=>finish(Error('SDK 下载失败'));document.head.append(s);
 });}
 const integrity={"peerjs": "sha256-dgTYwxvsTxNLDRXC2AsdCV6hivAFNU9DnxQpH817QWg=", "mqtt": "sha256-DV0DWBXSpGLm7fD4arkfel1WOja0Dpdg5O5FJhj3xF4="};
 function load(id){const r=registry[id];if(!r)return Promise.reject(Error('未知 SDK'));
   if(globalThis[r.global])return Promise.resolve(globalThis[r.global]);
   if(!pending.has(id))pending.set(id,(async()=>{
     for(const src of r.urls){try{return await script(src,r.global,src.startsWith('https:')?integrity[id]:undefined);}catch{}}
     throw Error('无法加载联机组件，请检查网络后重试。');
   })().finally(()=>pending.delete(id)));
   return pending.get(id);
 }
 CC.sdk={load};
})();
