#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..'),OUTPUT='dist',MARKER='.carcassonne-build.json';
const exists=p=>fs.existsSync(p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const version=root=>JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
// RFC 4180-style CSV: quoted commas, doubled quotes, CRLF and multiline values.
function parseCSV(input){
 const rows=[];let row=[],field='',quoted=false,afterQuote=false;
 const s=input.replace(/^\uFEFF/,'');
 function endField(){row.push(field);field='';afterQuote=false;}
 function endRow(){endField();if(row.some(x=>x!==''))rows.push(row);row=[];}
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=c;continue;}
  if(c===','){endField();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;endRow();continue;}
  if(afterQuote)throw Error('Unexpected text after CSV quote');
  if(c==='"'){if(field)throw Error('Unexpected CSV quote');quoted=true;}else field+=c;
 }
 if(quoted)throw Error('Unclosed CSV quote');if(field||row.length||afterQuote)endRow();
 return rows;
}
function catalog(root){
 const [header,...rows]=parseCSV(fs.readFileSync(path.join(root,'assets/i18n.csv'),'utf8'));
 if(JSON.stringify(header)!=='["zh","en"]')throw Error('Expected zh,en CSV header');
 const data=Object.create(null);
 for(const r of rows){
  if(r.length!==2||!r[0]||!r[1]||Object.hasOwn(data,r[0]))throw Error('Missing, duplicate or malformed translation: '+r[0]);
  const placeholders=s=>[...s.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort().join(',');
  if(placeholders(r[0])!==placeholders(r[1]))throw Error('Placeholder mismatch: '+r[0]);
  data[r[0]]=r[1];
 }
 return 'globalThis.CC ||= {}; CC.i18nData = '+JSON.stringify(data,null,2)+';\n';
}
function metadata(root=ROOT){
 fs.writeFileSync(path.join(root,'js/i18n-data.js'),catalog(root));
 fs.writeFileSync(path.join(root,'js/version.js'),'globalThis.CC ||= {}; CC.version = '+JSON.stringify(version(root))+';\n');
}
function copyTree(src,dest){
 const st=fs.lstatSync(src);if(st.isSymbolicLink())throw Error('Refusing symlink: '+src);
 if(st.isDirectory()){
  fs.mkdirSync(dest,{recursive:true});
  for(const n of fs.readdirSync(src))if(!n.startsWith('.')&&!['node_modules','__pycache__'].includes(n))copyTree(path.join(src,n),path.join(dest,n));
 }else if(st.isFile()){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(src,dest);}
 else throw Error('Unsupported file: '+src);
}
function stageProject(root,stage){
 for(const n of ['index.html','style.css','js','assets','LICENSE'])copyTree(path.join(root,n),path.join(stage,n));
 for(const n of ['NETWORK.md','TRANSPORT.md','LICENSE-HISTORY.md','I18N.md','DEPLOYMENT.md'])if(exists(path.join(root,'docs',n)))copyTree(path.join(root,'docs',n),path.join(stage,'docs',n));
 fs.writeFileSync(path.join(stage,'.nojekyll'),'');
 fs.writeFileSync(path.join(stage,'js/i18n-data.js'),catalog(root));
 fs.writeFileSync(path.join(stage,'js/version.js'),'globalThis.CC ||= {}; CC.version = '+JSON.stringify(version(root))+';\n');
 fs.writeFileSync(path.join(stage,'使用说明.txt'),'小小卡卡颂 / Carcassonne Lite v'+version(root)+'\n解压完整目录，打开 index.html。本地游戏无需联网。好友联机建议使用 HTTPS 网站或 localhost。\nExtract all files and open index.html. Local play works offline. For multiplayer use HTTPS or localhost.\nhttps://github.com/Rulakas/CarcassonneLite\n');
}
function checkSdk(file){const s=fs.readFileSync(file,'utf8');if(Buffer.byteLength(s)<4096||/^\s*(?:<!doctype|<html|<\?xml)/i.test(s))throw Error('Invalid SDK: '+file);new vm.Script(s,{filename:path.basename(file)});}
function validateStage(root,stage){
 const vendor=path.join(stage,'js/vendor'),manifest=JSON.parse(fs.readFileSync(path.join(vendor,'manifest.json'),'utf8'));
 for(const n of ['peerjs.min.js','mqtt.min.js']){
  const file=path.join(vendor,n);checkSdk(file);if(hash(file)!==manifest[n]?.sha256)throw Error('SDK hash mismatch: '+n);
 }
 if(exists(path.join(vendor,'goeasy-lite.min.js')))throw Error('Unapproved GoEasy bundle');
 const html=fs.readFileSync(path.join(stage,'index.html'),'utf8');
 for(const m of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  const ref=m[1];if(/^(?:[a-z]+:|#|\/\/)/i.test(ref))continue;
  const n=ref.split(/[?#]/)[0];if(n&&!exists(path.join(stage,n)))throw Error('Missing static resource: '+n);
 }
 if(hash(path.join(root,'index.html'))!==hash(path.join(stage,'index.html'))||hash(path.join(root,'style.css'))!==hash(path.join(stage,'style.css')))throw Error('Unexpected source change');
 fs.writeFileSync(path.join(stage,MARKER),JSON.stringify({project:'Carcassonne Lite',generatedBy:'build.cjs',version:version(root),sdk:manifest},null,2)+'\n');
}
function assertOutputSafe(output){
 if(!exists(output))return;
 const st=fs.lstatSync(output),marker=path.join(output,MARKER);
 if(st.isSymbolicLink()||!st.isDirectory()||!exists(marker)||fs.lstatSync(marker).isSymbolicLink())throw Error('Refusing to overwrite unrecognized output: '+output);
 const m=JSON.parse(fs.readFileSync(marker,'utf8'));if(m.project!=='Carcassonne Lite'||m.generatedBy!=='build.cjs')throw Error('Refusing to overwrite unrecognized output: '+output);
}
function publishStage(stage,output){
 assertOutputSafe(output);const backup=output+'.old-'+crypto.randomBytes(6).toString('hex');let moved=false;
 try{if(exists(output)){fs.renameSync(output,backup);moved=true;}fs.renameSync(stage,output);}
 catch(e){if(moved&&!exists(output))fs.renameSync(backup,output);throw e;}
 if(moved)fs.rmSync(backup,{recursive:true,force:true});
}
function main(){
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--i18n'){metadata();return;}
 if(args.length)throw Error('Usage: node scripts/build.cjs [--i18n]');
 const output=path.join(ROOT,OUTPUT);assertOutputSafe(output);const stage=fs.mkdtempSync(path.join(ROOT,'.cc-stage-'));
 try{stageProject(ROOT,stage);validateStage(ROOT,stage);publishStage(stage,output);console.log('Built '+output+' (no network dependencies).');}
 finally{if(exists(stage))fs.rmSync(stage,{recursive:true,force:true});}
}
if(require.main===module){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={parseCSV,catalog,metadata,stageProject,validateStage,publishStage,assertOutputSafe,checkSdk};
