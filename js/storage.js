// Storage namespaces are deliberately separate; no network secrets enter public exports.
(()=>{
  const keys={local:'carcassonne-lite-local-v1',settings:'cc-lite-settings-v1',tutorial:'cc-lite-tutorial-v1',host:'cc-lite-host-v4',guest:'cc-lite-guest-v4'};
  const cache=new Map();
  function get(kind){if(cache.has(kind))return cache.get(kind);let v=null;try{v=JSON.parse((kind==='guest'?sessionStorage:localStorage).getItem(keys[kind]));}catch{}cache.set(kind,v);return v;}
  function set(kind,v){cache.set(kind,v);try{const storage=kind==='guest'?sessionStorage:localStorage;if(v===null)storage.removeItem(keys[kind]);else storage.setItem(keys[kind],JSON.stringify(v));return true;}catch{return false;}}
  function saveGame(s){const defs=CC.scenario.serialize(s).packDefinitions;return set('local',defs?.length?{...s,_packDefinitions:defs}:CC.rules.clone(s));}
  CC.storage={get,set,saveGame,keys};
})();
