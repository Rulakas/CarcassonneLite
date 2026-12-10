const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {parseCSV,catalog}=require('../scripts/build.cjs'),root=path.resolve(__dirname,'..');
assert.deepEqual(parseCSV('zh,en\r\n"中文,逗号","English ""quote"""\r\n"跨\n行","new\nline"\r\n'),[['zh','en'],['中文,逗号','English "quote"'],['跨\n行','new\nline']]);
assert.throws(()=>parseCSV('a,"broken'),/Unclosed/);
assert.equal(catalog(root),fs.readFileSync(path.join(root,'js/i18n-data.js'),'utf8'),'Run npm run i18n after editing CSV');
const ctx=vm.createContext({});for(const f of ['js/i18n-data.js','js/i18n.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const t=ctx.CC.i18n;assert.equal(t.language(),'zh');assert.equal(t.t('新游戏'),'新游戏');t.set('en');assert.equal(t.t('新游戏'),'New game');assert.equal(t.t('未抽地块：基础 10，河流 3 · 弃置 1'),'Tiles left: base 10, river 3 · discarded 1');assert.equal(t.t('{0}/5 名玩家 · {1}',2,'Local multiplayer'),'2/5 players · Local multiplayer');assert.equal(t.t('未翻译'), '未翻译');t.set('zh');assert.equal(t.t('新游戏'),'新游戏');
console.log('PASS: CSV parsing, generated dictionary, language switching, placeholders and Chinese fallback.');
