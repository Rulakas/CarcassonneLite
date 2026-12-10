const assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
for(const f of ['tiles','extensions','rules','ai','scenario','sdk','transport','transport-lan','network'])require('../js/'+f+'.js');
const T=CC.transport,R=CC.rules,rooms=[],frames=[],mqttClients=new Set(),goClients=new Set();
const wait=ms=>new Promise(r=>setTimeout(r,ms));async function until(f,ms=5000){const end=Date.now()+ms;while(Date.now()<end){if(f())return;await wait(10);}throw Error('transport wait timeout');}
class MQTT extends EventEmitter{
 constructor(url,opt){super();this.opt=opt;this.connected=true;this.topics=new Set();mqttClients.add(this);setTimeout(()=>this.emit('connect'),0);}
 subscribe(t,o,cb){this.topics.add(t);queueMicrotask(()=>cb(null,[{qos:1}]));}
 publish(t,m,o,cb){assert.equal(o.retain,false);frames.push({t,m});for(const c of mqttClients)if(c.connected&&c.topics.has(t))queueMicrotask(()=>c.emit('message',t,Buffer.from(m)));queueMicrotask(()=>cb());}
 end(){this.connected=false;mqttClients.delete(this);}
}
globalThis.mqtt={connect:(url,opt)=>new MQTT(url,opt)};
globalThis.GoEasy={getInstance(options){const g={channels:new Map(),active:false,connect(o){this.opts=o;this.active=true;goClients.add(this);setTimeout(o.onSuccess,0);},disconnect(){this.active=false;goClients.delete(this);},pubsub:{subscribe(o){g.channels.set(o.channel,o);queueMicrotask(o.onSuccess);},unsubscribe(o){g.channels.delete(o.channel);},publish(o){assert.equal(o.qos,0);assert(o.message.length<1400);frames.push({t:o.channel,m:o.message});for(const c of goClients){const sub=c.channels.get(o.channel);if(c.active&&sub)queueMicrotask(()=>sub.onMessage({content:o.message}));}queueMicrotask(o.onSuccess);}}};return g;}};
const emqx={method:'emqx',url:'wss://example.invalid:8084/mqtt',username:'test-user',password:'test-password'},goeasy={method:'goeasy',goeasyHost:'hangzhou.goeasy.io',appkey:'test-common-key'};
const make=(network,name,record)=>{const r=new CC.Room({name,network,guestRecord:record,onError:e=>r.errors.push(e),onPersist:x=>r.saved=JSON.parse(JSON.stringify(x))});r.errors=[];rooms.push(r);return r;};
async function run(n){
 const h=make(n,'Host'),g=make(n,'Guest'),g2=make(n,'Guest2');
 await h.create({local:1,remote:2,bots:0,river:false});await until(()=>h.connected);
 const code=T.encodeInvite(h.code,n),url=T.inviteUrl(h.code,n,'https://example.invalid/game/?other=1');
 assert.deepEqual(T.parseInvite(code).network,n);assert.deepEqual(T.parseInvite(url).network,n);assert.equal(T.parseInvite(url).code,h.code);assert(!new URL(url).search);
 await g.join(h.code);await until(()=>g.connected);
 await g2.join(h.code);await until(()=>g2.connected&&h.canStart());
 h.start();await until(()=>g.snapshot&&g2.snapshot);
 assert(!('deck' in g.snapshot));assert.deepEqual(g.snapshot,h.snapshot);
 h.action({type:'place',...R.placements(h.snapshot)[0]});h.action({type:'finish',feature:null});await until(()=>g.snapshot.turn===g.seat);
 const ver=h.game.version;g.action({type:'place',...R.placements(g.snapshot)[0]});await until(()=>h.game.version===ver+1&&!g.pending);
 g.action({type:'finish',feature:null});await until(()=>h.game.version===ver+2&&!g.pending&&g2.snapshot.version===h.game.version);
 // Directly send a large payload over the real virtual connection, including fragmentation.
 const sample={kind:'transport-test',text:'大'.repeat(6000)};let received;
 const hostConn=h.members[g.seat].conn;g.connection.on('data',m=>{if(m.kind==='transport-test')received=m;});hostConn.send(sample);await until(()=>received);assert.deepEqual(received,sample);
 const captured=frames.filter(f=>{const x=JSON.parse(f.m);return x.t==='box'&&x.id===g.connection.id;});assert(captured.length);assert(!frames.some(f=>f.m.includes(g.guestId)||f.m.includes('transport-test')||f.m.includes('大'.repeat(10))));
 // Replaying captured encrypted packets must not deliver a second message.
 let duplicate=0;g.connection.on('data',m=>{if(m.kind==='transport-test')duplicate++;});
 for(const f of captured)await g.peer.receive(f.m);await wait(100);assert.equal(duplicate,0);
 // Authenticated close + rejoin; explicit close the connection before shutting down the bus.
 const saved=g.saved;g.connection.close();await until(()=>!h.members[g.seat].online);g.close();
 const again=make(n,'Guest',saved);await again.join(h.code);await until(()=>again.connected);assert.equal(again.seat,g.seat);assert.deepEqual(again.snapshot,h.snapshot);
 const recovery=h.saved;h.close();again.close();g2.close();
 const h2=make(n,'Host'),g3=make(n,'Guest',saved);await h2.create(recovery.config,recovery);await until(()=>h2.connected);await g3.join(h2.code);await until(()=>g3.connected);assert.deepEqual(g3.snapshot,h2.snapshot);
 h2.close();g3.close();
 console.log('PASS '+n.method+' SDK mock: invites, game, encrypted fragmentation, replay, rejoin, recovery');
}
(async()=>{
 assert.equal(T.method({}),'peerjs');assert.equal(T.normalize({}).method,'peerjs');assert.throws(()=>T.normalize({method:'emqx',url:'ws://bad.invalid',username:'u',password:'p'}));
 for(const n of [{method:'lan'},{method:'peerjs'},{method:'custom',adapter:'example',params:{url:'wss://example.invalid'}}]){
   const code='a'.repeat(64);assert.equal(T.parseInvite(T.encodeInvite(code,n)).network.method,n.method);
 }
 await run(emqx);await run(goeasy);
 // LAN signaling tokens authenticate SDP and room. Test without requiring physical ICE/browser.
 const ctx={roomId:'a'.repeat(32),invite:'b'.repeat(32),host:true};const p=Object.create(CC.ManualPeer.prototype);Object.assign(p,ctx);
 const x={v:1,room:ctx.roomId,id:'c'.repeat(32),type:'offer',sdp:'v=0\r\n'};x.mac=await T.hmac(ctx.invite,[x.v,x.room,x.id,x.type,x.sdp]);
 assert.deepEqual(await p.parse('CCLAN1.'+T.pack(x),'offer'),x);await assert.rejects(()=>p.parse('CCLAN1.'+T.pack({...x,sdp:'tampered'}),'offer'));
 console.log('PASS manual signaling authentication and all invitation modes');
 // custom adapter contract 
 let called;T.register('example',ctx=>{called=ctx;return {destroy(){}}});const p2=await T.create({network:{method:'custom',adapter:'example',params:{url:'wss://example.invalid'}},host:true,roomId:'a'.repeat(32),invite:'b'.repeat(32)});assert(p2);assert.equal(called.network.params.url,'wss://example.invalid');console.log('PASS custom factory');
})().catch(e=>{console.error(e);console.error(rooms.map(r=>({name:r.name,method:r.network.method,phase:r.phase,errors:r.errors})));process.exitCode=1;}).finally(()=>rooms.reverse().forEach(r=>r.close()));
