// Transport registry. A transport is a Peer-like object; Room owns the game protocol.
(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),providers=new Map();
 const hex=(s,n=32)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
 const token=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 const b64=b=>{let s='';const a=new Uint8Array(b);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
 const un64=s=>{if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('无效编码');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));};
 const pack=o=>b64(enc.encode(JSON.stringify(o))),unpack=s=>JSON.parse(dec.decode(un64(s)));
 const str=(x,max=512)=>{if(typeof x!=='string'||x.length>max)throw Error('无效联机配置');return x;};
 const clean=(x,max=512)=>str(x??'',max).trim();
 const method=n=>n?.method||'emqx';
 const labels={emqx:'EMQX Serverless',goeasy:'GoEasy',peerjs:'PeerJS',lan:'局域网手动直连',custom:'自定义'};
 function normalize(raw={},required=true){
   const m=method(raw);if(!Object.hasOwn(labels,m))throw Error('未知联机方式');
   if(m==='emqx'){
     let url=clean(raw.url,1024);if(url&&!url.includes('://'))url='wss://'+url+(url.includes(':')?'':':8084')+'/mqtt';
     if(url){const u=new URL(url);if(u.protocol!=='wss:'||u.username||u.password||u.hash||u.search)throw Error('EMQX 请填写 wss:// 地址');if(u.pathname==='/')u.pathname='/mqtt';url=u.href;}
     const username=clean(raw.username,256),password=str(raw.password??'',512);
     if(required&&(!url||!username||!password))throw Error('请先在设置 → 网络与联机填写 EMQX Serverless 地址、用户名和密码。');
     return {method:m,url,username,password};
   }
   if(m==='goeasy'){const host=clean(raw.goeasyHost,128)||'hangzhou.goeasy.io',appkey=clean(raw.appkey,256);
     if(!['hangzhou.goeasy.io','singapore.goeasy.io'].includes(host))throw Error('无效 GoEasy 节点');
     if(required&&!appkey)throw Error('请先填写 GoEasy Common Key。');return {method:m,goeasyHost:host,appkey};}
   if(m==='lan')return {method:m};
   if(m==='custom'){const adapter=clean(raw.adapter,64),params=raw.params??{};if(adapter&&!/^[a-zA-Z0-9_-]+$/.test(adapter))throw Error('无效自定义适配器 ID');
     if(!params||typeof params!=='object'||Array.isArray(params)||JSON.stringify(params).length>8192)throw Error('自定义配置须为 JSON 对象，最多 8 KB');
     if(required&&!providers.has(adapter))throw Error('自定义适配器未安装：'+adapter);
     return {method:m,adapter,params};}
   const o={method:m,host:clean(raw.host,253),port:Number(raw.port||443),path:clean(raw.path,256)||'/',secure:raw.secure!==false,relay:!!raw.relay,ice:raw.ice||[]};
   CC.roomProtocol.options(o);return o;
 }
 function register(id,factory){if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id)||typeof factory!=='function'||providers.has(id)||Object.hasOwn(labels,id))throw Error('无效或重复适配器');providers.set(id,factory);}
 // Portable invitation. The old 64-hex code is still accepted with local settings.
 // Only explicit copy actions export shared access credentials; no provider admin keys.
 function encodeInvite(code,network){CC.roomProtocol.decode(code);return 'CC7.'+pack({v:1,code,network:normalize(network,false)});}
 function parseInvite(input,fallback={}){
   let s=String(input||'').trim();if(s.length>32768)throw Error('邀请信息过长');
   if(/^https?:\/\/|^file:\/\//i.test(s)){const u=new URL(s);s=new URLSearchParams(u.hash.slice(1)).get('room')||u.searchParams.get('room')||'';}
   if(s.startsWith('CC7.')){const x=unpack(s.slice(4));if(x.v!==1)throw Error('未知邀请版本');const c=CC.roomProtocol.decode(x.code);const n=normalize(x.network,false);return {code:c.roomId+c.invite,network:n};}
   const c=CC.roomProtocol.decode(s);return {code:c.roomId+c.invite,network:normalize(fallback,false)};
 }
 function inviteUrl(code,network,href){const u=new URL(href);u.search='';u.hash=new URLSearchParams({room:encodeInvite(code,network)}).toString();return u.href;}
 const secrets=n=>n?.method==='emqx'||n?.method==='goeasy'||n?.method==='custom'||n?.ice?.some(x=>x.credential||x.username);
 class Events{
   constructor(){this.events=new Map();}
   on(k,f){if(!this.events.has(k))this.events.set(k,new Set());this.events.get(k).add(f);return this;}
   emit(k,...a){for(const f of this.events.get(k)||[])f(...a);}
 }
 const loads=new Map();
 function load(globalName,urls){if(globalThis[globalName])return Promise.resolve(globalThis[globalName]);
   if(!loads.has(globalName)){const attempt=async()=>{for(const src of urls){try{await new Promise((resolve,reject)=>{const s=document.createElement('script');const t=setTimeout(()=>{s.remove();reject(Error('加载超时'));},8000);s.src=src;s.onload=()=>{clearTimeout(t);globalThis[globalName]?resolve():reject(Error('SDK 未加载'));};s.onerror=()=>{clearTimeout(t);s.remove();reject(Error('SDK 下载失败'));};document.head.append(s);});return globalThis[globalName];}catch{}}throw Error('无法加载 '+globalName+'，请安装本地 SDK 或检查 CDN');};loads.set(globalName,attempt().catch(e=>{loads.delete(globalName);throw e;}));}return loads.get(globalName);}
 async function hmac(secret,parts){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',k,enc.encode(JSON.stringify(parts))));}
 async function verify(secret,parts,mac){try{const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);return crypto.subtle.verify('HMAC',k,un64(mac),enc.encode(JSON.stringify(parts)));}catch{return false;}}
 async function keypair(){const k=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);return {privateKey:k.privateKey,pub:b64(await crypto.subtle.exportKey('raw',k.publicKey))};}
 async function keys(k,remote,context){
   const other=await crypto.subtle.importKey('raw',un64(remote),{name:'ECDH',namedCurve:'P-256'},false,[]);
   const bits=await crypto.subtle.deriveBits({name:'ECDH',public:other},k.privateKey,256);
   const base=await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']);
   const derive=dir=>crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(context),info:enc.encode('cc7-'+dir)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   return {up:await derive('up'),down:await derive('down')};
 }
 // Broker interfaces send strings to one exact address; ready is emitted only after subscription.
 class MQTTBus extends Events{
   constructor(sdk,n,address){super();this.address=address;this.chunk=12000;this.client=sdk.connect(n.url,{username:n.username,password:n.password,clientId:'cc7-'+token(10),clean:true,keepalive:45,reconnectPeriod:2000,connectTimeout:10000,resubscribe:false,queueQoSZero:false});
     this.client.on('connect',()=>this.client.subscribe(address,{qos:1},(e,granted)=>{if(e||granted?.some(x=>x.qos===128))this.emit('error',e||Error('MQTT 订阅被拒绝'));else this.emit('ready');}));
     this.client.on('message',(topic,payload)=>{if(topic===address)this.emit('message',payload.toString());});
     this.client.on('close',()=>this.emit('down'));this.client.on('error',e=>this.emit('error',e));
   }
   send(address,msg){return new Promise((ok,no)=>{if(!this.client.connected)return no(Error('MQTT 未连接'));this.client.publish(address,msg,{qos:1,retain:false},e=>e?no(e):ok());});}
   close(){this.client.end(true);}
 }
 class GoBus extends Events{
   constructor(sdk,n,address){super();this.address=address;this.chunk=1000;this.closed=false;this.g=sdk.getInstance({host:n.goeasyHost,appkey:n.appkey,modules:['pubsub']});
     const error=e=>{if(!this.closed)this.emit('error',Error('GoEasy: '+(e?.content||e?.code||'连接失败')));};
     this.g.connect({onSuccess:()=>{if(this.closed)return;this.g.pubsub.subscribe({channel:address,onMessage:m=>{if(!this.closed)this.emit('message',m.content);},onSuccess:()=>{if(!this.closed)this.emit('ready');},onFailed:error});},onFailed:error,onProgress:()=>{if(!this.closed)this.emit('down');},onDisconnected:()=>{if(!this.closed)this.emit('down');},onConnectFailed:error});
   }
   send(address,msg){return new Promise((ok,no)=>{if(this.closed)return no(Error('GoEasy 已关闭'));this.g.pubsub.publish({channel:address,message:msg,qos:0,onSuccess:ok,onFailed:e=>no(Error('GoEasy 发送失败：'+(e?.content||e?.code||'')))});});}
   close(){this.closed=true;try{this.g.pubsub.unsubscribe({channel:this.address});this.g.disconnect({});}catch{}}
 }
 const MAX_WIRE=760000,MAX_FRAME=16000;
 class VirtualConnection extends Events{
   constructor(peer,id,remote,host){super();Object.assign(this,{peer,id,remote,host,open:false,closed:false,seq:0,highest:0,seen:new Set(),fragments:new Map(),sendQueue:Promise.resolve(),recvQueue:Promise.resolve()});}
   async init(pair,remotePub,hostPub,guestPub){this.context=JSON.stringify([this.peer.roomId,this.id,this.host?this.remote:this.peer.address,hostPub,guestPub]);const k=await keys(pair,remotePub,this.context);this.sendKey=this.host?k.down:k.up;this.recvKey=this.host?k.up:k.down;}
   ready(){if(this.closed||this.open)return;this.open=true;this.emit('open');}
   send(m){if(!this.open||this.closed)throw Error('连接未打开');const plain=enc.encode(JSON.stringify(m));if(plain.length>512*1024)throw Error('消息过大');this.enqueue('data',plain);}
   enqueue(kind,plain){const seq=++this.seq;this.sendQueue=this.sendQueue.then(async()=>{
     if(this.closed&&kind!=='close')return;const iv=crypto.getRandomValues(new Uint8Array(12));
     const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify([this.context,seq,kind]))},this.sendKey,plain);
     const blob=b64(cipher),size=this.peer.bus.chunk||1000,total=Math.ceil(blob.length/size);
     for(let i=0;i<total;i++)await this.peer.send(this.remote,{t:'box',id:this.id,s:seq,k:kind,iv:b64(iv),i,n:total,b:blob.slice(i*size,(i+1)*size)});
   }).catch(e=>{if(!this.closed){this.emit('error',e);this.close(false);}});}
   receive(f){if(this.closed||!this.recvKey||!Number.isSafeInteger(f.s)||f.s<1||f.s<=this.highest-128||this.seen.has(f.s)||!['data','close'].includes(f.k)||!Number.isInteger(f.i)||!Number.isInteger(f.n)||f.n<1||f.n>1024||f.i<0||f.i>=f.n||typeof f.b!=='string'||f.b.length>MAX_FRAME||typeof f.iv!=='string'||f.iv.length!==16)return;
     for(const [s,a] of this.fragments)if(Date.now()-a.at>20000)this.fragments.delete(s);
     let a=this.fragments.get(f.s);if(!a){if(this.fragments.size>=12)return;a={at:Date.now(),n:f.n,iv:f.iv,k:f.k,parts:new Map(),len:0};this.fragments.set(f.s,a);}
     if(a.n!==f.n||a.iv!==f.iv||a.k!==f.k||a.parts.has(f.i))return;a.parts.set(f.i,f.b);a.len+=f.b.length;if(a.len>MAX_WIRE){this.fragments.delete(f.s);return;}if(a.parts.size!==a.n)return;
     this.fragments.delete(f.s);this.recvQueue=this.recvQueue.then(async()=>{if(this.closed||this.seen.has(f.s)||f.s<=this.highest-128)return;let plain;
       try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(a.iv),additionalData:enc.encode(JSON.stringify([this.context,f.s,a.k]))},this.recvKey,un64(Array.from({length:a.n},(_,i)=>a.parts.get(i)).join('')));}catch{return;}
       if(this.closed)return;this.seen.add(f.s);this.highest=Math.max(this.highest,f.s);for(const s of this.seen)if(s<=this.highest-128)this.seen.delete(s);
       if(a.k==='close')this.close(false);else{let m;try{m=JSON.parse(dec.decode(plain));}catch{return;}this.emit('data',m);}
     }).catch(e=>this.emit('error',e));
   }
   close(notify=true){if(this.closed)return;if(notify&&this.open&&this.sendKey)this.enqueue('close',enc.encode(''));this.closed=true;this.open=false;clearTimeout(this.timer);this.peer.connections.delete(this.id);this.fragments.clear();this.emit('close');}
 }
 class RelayPeer extends Events{
   constructor(ctx,makeBus){super();Object.assign(this,ctx,{destroyed:false,disconnected:true,connections:new Map()});this.prefix=ctx.network?.method==='emqx'?'cc7/'+ctx.roomId+'/':'cc7-'+ctx.roomId+'-';this.address=this.prefix+(ctx.host?'host':token());
     // defer start so Room can register handlers first
     setTimeout(()=>{if(this.destroyed)return;try{const bus=makeBus(this.address);this.bus=bus;bus.on('ready',()=>{if(this.destroyed)return;this.disconnected=false;this.emit('open');});bus.on('down',()=>{if(this.destroyed||this.disconnected)return;this.disconnected=true;this.emit('disconnected');for(const c of [...this.connections.values()])c.close(false);});bus.on('error',e=>{if(!this.destroyed)this.emit('error',e);});bus.on('message',s=>{if(!this.destroyed)this.receive(s).catch(()=>{});});}catch(e){if(!this.destroyed)this.emit('error',e);}},0);
   }
   send(address,f){if(this.destroyed||this.disconnected||!this.bus)return Promise.reject(Error('中继未连接'));const bus=this.bus;return new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('中继发送超时')),12000);Promise.resolve().then(()=>bus.send(address,JSON.stringify(f))).then(v=>{clearTimeout(timer);ok(v);},e=>{clearTimeout(timer);no(e);});});}
   connect(){const id=token(),c=new VirtualConnection(this,id,this.prefix+'host',false);this.connections.set(id,c);c.timer=setTimeout(()=>c.close(false),10000);
     Promise.resolve().then(async()=>{c.pair=await keypair();const parts=['dial',this.roomId,id,this.address,c.pair.pub];const mac=await hmac(this.invite,parts);if(!c.closed)await this.send(c.remote,{t:'dial',id,from:this.address,pub:c.pair.pub,mac});}).catch(e=>{if(!c.closed){c.emit('error',e);c.close(false);}});return c;}
   async receive(raw){if(typeof raw!=='string'||raw.length>MAX_FRAME+512||this.disconnected)return;let f;try{f=JSON.parse(raw);}catch{return;}if(!f||!hex(f.id))return;
     if(f.t==='dial'&&this.host){if(this.connections.size>=12||this.connections.has(f.id)||typeof f.from!=='string'||!f.from.startsWith(this.prefix)||!hex(f.from.slice(this.prefix.length))||typeof f.pub!=='string'||f.pub.length!==87)return;
       if(!await verify(this.invite,['dial',this.roomId,f.id,f.from,f.pub],f.mac)||this.destroyed||this.disconnected||this.connections.has(f.id)||this.connections.size>=12)return;
       const c=new VirtualConnection(this,f.id,f.from,true);this.connections.set(f.id,c);c.timer=setTimeout(()=>c.close(false),10000);
       try{const pair=await keypair();await c.init(pair,f.pub,pair.pub,f.pub);const mac=await hmac(this.invite,['accept',this.roomId,f.id,f.from,f.pub,pair.pub]);if(c.closed)return;
         this.emit('connection',c);if(c.closed)return;c.ready();clearTimeout(c.timer);await this.send(f.from,{t:'accept',id:f.id,pub:pair.pub,mac});
       }catch{c.close(false);}return;
     }
     const c=this.connections.get(f.id);if(!c||c.closed)return;
     if(f.t==='accept'&&!this.host&&!c.open&&!c.accepting&&c.pair&&typeof f.pub==='string'&&f.pub.length===87){c.accepting=true;try{if(!await verify(this.invite,['accept',this.roomId,c.id,this.address,c.pair.pub,f.pub],f.mac))return;await c.init(c.pair,f.pub,f.pub,c.pair.pub);if(!c.closed){clearTimeout(c.timer);c.ready();}}finally{c.accepting=false;}return;}
     if(f.t==='box')c.receive(f);
   }
   reconnect(){} // SDK reconnects automatically; Room retries logical links.
   destroy(){this.destroyed=true;for(const c of [...this.connections.values()])c.close(false);this.bus?.close();}
 }
 async function create(ctx,loadPeer){
   if(!globalThis.crypto?.subtle)throw Error('联机需要 HTTPS、localhost 或支持安全上下文的本地文件页面。');const n=normalize(ctx.network);ctx={...ctx,network:n};
   if(n.method==='peerjs'){const Peer=await loadPeer();return ctx.host?new Peer('cc-lite4-'+ctx.roomId,CC.roomProtocol.options(n)):new Peer(CC.roomProtocol.options(n));}
   if(n.method==='emqx'){const sdk=await load('mqtt',['js/vendor/mqtt.min.js','https://cdn.jsdelivr.net/npm/mqtt@5.10.4/dist/mqtt.min.js','https://unpkg.com/mqtt@5.10.4/dist/mqtt.min.js']);return new RelayPeer(ctx,address=>new MQTTBus(sdk,n,address));}
   if(n.method==='goeasy'){const sdk=await load('GoEasy',['js/vendor/goeasy-lite.min.js','https://cdn.jsdelivr.net/npm/goeasy-lite@2.13.24','https://cdn.goeasy.io/goeasy-2.13.24.min.js']);return new RelayPeer(ctx,address=>new GoBus(sdk,n,address));}
   if(n.method==='lan')return new CC.ManualPeer(ctx);
   return await providers.get(n.adapter)(ctx);
 }
 CC.transport={normalize,method,labels,register,encodeInvite,parseInvite,inviteUrl,secrets,create,Events,RelayPeer,MQTTBus,GoBus,pack,unpack,token,hmac,verify};
})();
