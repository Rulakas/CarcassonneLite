// Append-only declarative catalogue extension for standard-rule tile packs.
// New mechanics (special followers, scoring modifiers, extra turns) require
// an explicit rules/AI adapter; do not silently treat them as ordinary tiles.
(() => {
  const definitions=new Map();let revision=0;
  function register(def){
    if(!def||typeof def.id!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(def.id)||Object.hasOwn(CC.packs,def.id))throw Error("Invalid/duplicate pack ID");
    if(Object.keys(def).some(k=>!["id","rules","tiles"].includes(k))||def.rules!=="standard"||!Array.isArray(def.tiles)||!def.tiles.length)throw Error("Only standard scoring/claim mechanics supported by the declarative adapter");
    const ids=new Set(),built=[];
    for(const t of def.tiles){
      if(!t||typeof t.id!=="string"||!/^[a-zA-Z0-9_-]{1,64}$/.test(t.id)||Object.hasOwn(CC.tiles,t.id)||ids.has(t.id)||["__proto__","prototype","constructor"].includes(t.id))throw Error("Invalid/duplicate tile ID");
      if(!Number.isInteger(t.count)||t.count<1||t.count>99||!/^([CRF]){4}$/.test(t.edges)||!Array.isArray(t.features)||!t.features.length)throw Error("Invalid standard tile: "+t.id);
      if(Object.keys(t).some(k=>!["id","count","edges","features","art","pack"].includes(k)))throw Error("Unsupported tile mechanics: "+t.id);
      const used={city:new Set(),road:new Set(),field:new Set()};
      for(const f of t.features){
        if(!["city","road","field","monastery"].includes(f.type)||!Array.isArray(f.ports)||Object.keys(f).some(k=>!["type","ports","shields","cities","at"].includes(k)))throw Error("Unsupported feature");
        if(!Array.isArray(f.at)||f.at.length!==2||f.at.some(n=>!Number.isFinite(n)||n<0||n>100))throw Error("Invalid feature anchor");
        if(f.type==="monastery"&&f.ports.length)throw Error("Monastery has no ports");
        if(f.shields!==undefined&&(f.type!=="city"||!Number.isInteger(f.shields)||f.shields<0))throw Error("Invalid shields");
        if(f.cities!==undefined&&(f.type!=="field"||!Array.isArray(f.cities)||f.cities.some(i=>!Number.isInteger(i)||t.features[i]?.type!=="city")))throw Error("Invalid field adjacency");
        for(const p of f.ports){
          const max=f.type==="field"?7:3;if(!Number.isInteger(p)||p<0||p>max||used[f.type].has(p))throw Error("Duplicate/invalid port");
          used[f.type].add(p);
        }
      }
      for(let d=0;d<4;d++){
        const e=t.edges[d];
        if(used.city.has(d)!==(e==="C")||used.road.has(d)!==(e==="R")||[2*d,2*d+1].some(p=>used.field.has(p)!==(e!=="C")))throw Error("Ports do not match edges: "+t.id);
      }
      if(t.art&&(typeof t.art.path!=="string"||!t.art.path.startsWith("assets/")||t.art.path.includes("..")||/[\\:]/.test(t.art.path)||!Number.isFinite(t.art.rotation||0)))throw Error("Art must be a relative local asset");
      const clean=JSON.parse(JSON.stringify(t));clean.pack=def.id;ids.add(t.id);built.push(clean);
    }
    const clean={id:def.id,rules:"standard",tiles:built};
    for(const t of built){const {art,...tile}=t;CC.tiles[t.id]=tile;if(art&&CC.art)CC.art[t.id]=art;}
    CC.packs[def.id]={ids:[...ids]};definitions.set(def.id,clean);
    revision++;return def.id;
  }
  function transaction(incoming,validate){
    if(!Array.isArray(incoming)||incoming.length>32)throw Error("Invalid pack definitions");
    const added=[];
    try{
      for(const def of incoming){
        const existing=definitions.get(def?.id);
        if(existing){
          // Stored definitions include the canonical pack identifier on each tile.
          const canonical={id:def.id,rules:def.rules,tiles:def.tiles.map(t=>({...t,pack:def.id}))};
          if(JSON.stringify(existing)!==JSON.stringify(canonical))throw Error("Pack definition mismatch: "+def.id);
        }else{register(def);added.push(def.id);}
      }
      return validate();
    }catch(error){
      for(const id of added.reverse()){
        const def=definitions.get(id);
        for(const tile of def.tiles){delete CC.tiles[tile.id];if(CC.art)delete CC.art[tile.id];}
        delete CC.packs[id];definitions.delete(id);
      }
      if(added.length)revision++;
      throw error;
    }
  }
  CC.extensions={register,transaction,revision:()=>revision,definitions:()=>JSON.parse(JSON.stringify([...definitions.values()]))};
})();
