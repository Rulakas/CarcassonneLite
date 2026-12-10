// CSV-derived bilingual catalog. No fetch is required, even under file://.
(()=>{
 let lang='zh';try{if(localStorage.getItem('cc-lite-language')==='en')lang='en';}catch{}
 const map=CC.i18nData, exact=new Map(Object.entries(map));
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const patterns=Object.keys(map).filter(k=>/\{\d+\}/.test(k)).map(k=>{
   const parts=k.split(/(\{\d+\})/), indices=[];
   const re=new RegExp('^'+parts.map(x=>{if(/^\{\d+\}$/.test(x)){indices.push(+x.slice(1,-1));return '(.+?)';}return escape(x);}).join('')+'$','s');
   return {re,indices,template:map[k]};
 });
 function t(value,...args){
   if(typeof value!=='string')return value;
   const format=(s,a)=>s.replace(/\{(\d+)\}/g,(m,i)=>a[i]??m);
   if(args.length)return format(lang==='en'?(exact.get(value)||value):value,args);
   if(lang!=='en')return value;
   if(exact.has(value))return exact.get(value);
   for(const {re,indices,template} of patterns){const m=value.match(re);if(m){const a=[];indices.forEach((i,j)=>a[i]=t(m[j+1]));return format(template,a);}}
   return value;
 }
 const originals=new WeakMap(), attrs=new WeakMap();
 // Translate static markup only. Dynamic renderers use t() explicitly.
 let nodes=[],elements=[],initialized=false;
 function apply(root){
   if(!initialized){
     const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
     while(walker.nextNode()){const n=walker.currentNode;if(!['SCRIPT','STYLE'].includes(n.parentElement?.tagName)&&n.nodeValue.trim()){nodes.push(n);originals.set(n,n.nodeValue);}}
     for(const el of root.querySelectorAll('[placeholder],[aria-label],[title]')){
       const a={};for(const k of ['placeholder','aria-label','title'])if(el.hasAttribute(k))a[k]=el.getAttribute(k);
       elements.push(el);attrs.set(el,a);
     }initialized=true;
   }
   for(const n of nodes)if(n.isConnected){const s=originals.get(n);n.nodeValue=s.replace(s.trim(),t(s.trim()));}
   for(const el of elements)if(el.isConnected)for(const [k,s] of Object.entries(attrs.get(el)))el.setAttribute(k,t(s));
   document.documentElement.lang=lang==='en'?'en':'zh-CN';document.title=t('小小卡卡颂 · Carcassonne Lite');
 }
 function set(l){lang=l==='en'?'en':'zh';try{localStorage.setItem('cc-lite-language',lang);}catch{}}
 CC.i18n={t,apply,set,language:()=>lang};
})();
