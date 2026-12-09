// LAN only: manual exchange of full WebRTC SDP, no signaling, STUN or TURN service.
(()=>{
 const T=CC.transport,E=T.Events,MAX_SDP=65536;
 const waitIce=pc=>new Promise((ok,no)=>{if(pc.iceGatheringState==='complete')return ok();const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);ok();};const check=()=>{if(pc.iceGatheringState==='complete')finish();};const timer=setTimeout(finish,8000);pc.addEventListener('icegatheringstatechange',check);});
 class DataConnection extends E{
   constructor(peer,id,pc){super();Object.assign(this,{peer,id,pc,open:false,closed:false});pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState))this.close();};this.timer=setTimeout(()=>{if(!this.open)this.close();},300000);}
   bind(dc){if(this.closed){dc.close();return;}this.dataChannel=dc;dc.onopen=()=>{if(this.closed)return;clearTimeout(this.timer);this.open=true;this.emit('open');};dc.onmessage=e=>{if(!this.open||typeof e.data!=='string'||e.data.length>524288)return;try{this.emit('data',JSON.parse(e.data));}catch{}};dc.onclose=()=>this.close();dc.onerror=()=>this.close();}
   send(m){if(!this.open)throw Error('局域网连接未建立');this.dataChannel.send(JSON.stringify(m));}
   close(){if(this.closed)return;this.closed=true;this.open=false;clearTimeout(this.timer);this.peer.links.delete(this.id);try{this.dataChannel?.close();this.pc.close();}catch{}this.emit('close');this.peer.changed();}
 }
 class ManualPeer extends E{
   constructor(ctx){super();if(!globalThis.RTCPeerConnection)throw Error('浏览器不支持 WebRTC');Object.assign(this,ctx,{destroyed:false,disconnected:false,links:new Map(),output:''});setTimeout(()=>{if(!this.destroyed)this.emit('open');},0);}
   changed(){if(!this.destroyed)this.onManualUpdate?.();}
   async serialize(c,type){await waitIce(c.pc);if(c.closed)throw Error('连接已关闭');const sdp=c.pc.localDescription?.sdp;if(!sdp||sdp.length>MAX_SDP)throw Error('连接信息无效');const x={v:1,room:this.roomId,id:c.id,type,sdp};x.mac=await T.hmac(this.invite,[x.v,x.room,x.id,x.type,x.sdp]);return 'CCLAN1.'+T.pack(x);}
   async parse(input,type){let s=String(input||'').trim();if(s.length>100000||!s.startsWith('CCLAN1.'))throw Error('请输入完整的局域网连接码');const x=T.unpack(s.slice(7));if(x.v!==1||x.room!==this.roomId||x.type!==type||!/^[a-f0-9]{32}$/.test(x.id)||typeof x.sdp!=='string'||x.sdp.length>MAX_SDP||!await T.verify(this.invite,[x.v,x.room,x.id,x.type,x.sdp],x.mac))throw Error('连接码与房间不匹配或已被修改');return x;}
   link(id){const pc=new RTCPeerConnection({iceServers:[]});const c=new DataConnection(this,id,pc);this.links.set(id,c);return c;}
   connect(){const c=this.link(T.token());this.output='';this.changed();Promise.resolve().then(async()=>{c.bind(c.pc.createDataChannel('cc-lite',{ordered:true}));await c.pc.setLocalDescription(await c.pc.createOffer());this.output=await this.serialize(c,'offer');this.changed();}).catch(e=>{if(!c.closed){c.emit('error',e);c.close();}});return c;}
   async submit(input){if(this.destroyed)throw Error('房间已关闭');
     if(this.host){const x=await this.parse(input,'offer');if(this.links.size>=12)throw Error('待连接人数过多');if(this.links.has(x.id))throw Error('该连接码已使用');const c=this.link(x.id);
       try{c.pc.ondatachannel=e=>{if(c.dataChannel){e.channel.close();return;}c.bind(e.channel);this.emit('connection',c);};await c.pc.setRemoteDescription({type:'offer',sdp:x.sdp});await c.pc.setLocalDescription(await c.pc.createAnswer());this.output=await this.serialize(c,'answer');this.changed();}catch(e){c.close();throw e;}
     }else{const x=await this.parse(input,'answer'),c=this.links.get(x.id);if(!c||c.closed||c.pc.signalingState!=='have-local-offer')throw Error('应答码已过期，请使用当前请求码');await c.pc.setRemoteDescription({type:'answer',sdp:x.sdp});this.changed();}
   }
   reconnect(){}
   destroy(){this.destroyed=true;for(const c of [...this.links.values()])c.close();}
 }
 CC.ManualPeer=ManualPeer;
})();
