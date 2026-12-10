// Offline artwork regression checks, using Node.js built-ins only.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const root = path.join(__dirname, "..");

require("../js/tiles.js");
require("../js/assets.js");
const {tiles, art, meepleArt} = globalThis.CC;
const manifest = JSON.parse(fs.readFileSync(path.join(root, "assets/commons-manifest.json"), "utf8"));
const exists = file => fs.statSync(path.join(root, file)).isFile();

assert.equal(Object.keys(tiles).length, 34);
assert.deepEqual(Object.keys(art).sort(), Object.keys(tiles).sort());
assert.equal(manifest.length, 34);
for (const id of Object.keys(tiles)) {
  const entry = CC.assetFor(id);
  assert.ok(!/^(https?:|\/\/)/i.test(entry.path), id + ": not a local path");
  assert.ok(exists(entry.path), id + ": missing image");
  assert.ok(entry.rotation % 90 === 0, id + ": invalid artwork rotation");
}
for (const file of Object.values(meepleArt)) assert.ok(exists(file), file);
const originalPaths = new Set(manifest.map(entry => entry.localPath));
assert.equal(originalPaths.size, 33);
for (const entry of manifest) {
  assert.ok(exists(entry.localPath), entry.localPath);
  const bytes = fs.readFileSync(path.join(root, entry.localPath));
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), entry.sha256, entry.localPath);
}
assert.equal(manifest.find(e => e.id === "river-source").localPath,
             manifest.find(e => e.id === "river-lake").localPath);
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
assert.ok(!html.includes("commonsOnline"));
assert.ok(!html.includes("installed.js"));
assert.ok(!app.includes("commonsOnline"));
assert.ok(!app.includes("CC.tiles[id].url"));
const boardView = fs.readFileSync(path.join(root, "js/board-view.js"), "utf8");
assert.ok(!boardView.includes("commonsOnline")&&!boardView.includes("CC.tiles[id].url"));
assert.ok(/<h1>小小卡卡颂<\/h1>/.test(html));
assert.ok(exists("assets/logo.svg"));
assert.ok(html.includes('class="credits"'));
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (!/^https?:/.test(match[1])) assert.ok(exists(match[1]), match[1]);
}
console.log("Asset checks passed: 34 IDs, 33 original SVGs, 5 meeples, local page references.");
