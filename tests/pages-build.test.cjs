const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {stageProject,validateStage,publishStage,assertOutputSafe,checkSdk}=require('../scripts/build.cjs');
const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-build-test-'));
try{
 const stage=path.join(temp,'stage'),output=path.join(temp,'dist');
 fs.mkdirSync(stage);stageProject(root,stage);validateStage(root,stage);
 for(const n of ['index.html','style.css','LICENSE','assets/LICENSE.md','assets/logo.svg','assets/i18n.csv','js/i18n-data.js','js/vendor/peerjs.min.js','js/vendor/mqtt.min.js','.nojekyll','docs/TRANSPORT.md'])assert(fs.existsSync(path.join(stage,n)),n);
 for(const n of ['node_modules','package.json','package-lock.json','scripts','tests','.git','js/vendor/goeasy-lite.min.js'])assert(!fs.existsSync(path.join(stage,n)),n);
 const bad=path.join(temp,'bad.js');fs.writeFileSync(bad,'<!doctype html>'+' '.repeat(5000));assert.throws(()=>checkSdk(bad),/Invalid/);
 const file=path.join(stage,'js/vendor/peerjs.min.js'),original=fs.readFileSync(file);
 fs.appendFileSync(file,'\n/* changed */');assert.throws(()=>validateStage(root,stage),/hash mismatch/);fs.writeFileSync(file,original);validateStage(root,stage);
 fs.mkdirSync(output);fs.writeFileSync(path.join(output,'valuable.txt'),'keep');assert.throws(()=>assertOutputSafe(output),/Refusing/);assert.equal(fs.readFileSync(path.join(output,'valuable.txt'),'utf8'),'keep');fs.rmSync(output,{recursive:true});
 publishStage(stage,output);assert(fs.existsSync(path.join(output,'.carcassonne-build.json')));
 const stage2=path.join(temp,'stage2');fs.cpSync(output,stage2,{recursive:true});publishStage(stage2,output);
 assert(fs.existsSync(path.join(output,'index.html')));assert(!fs.readdirSync(temp).some(x=>x.startsWith('dist.old-')));
 console.log('PASS: static allowlist, SDK checksum, safe output replacement, licenses, generated locale and offline entry.');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
