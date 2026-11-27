// No npm installation required. Run with any modern Node.js: node tools/verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html','products.html','product.html','procurement.html','logistics.html'];
let checked = 0;
function assert(ok, message) { if (!ok) throw new Error(message); checked++; }
function localRef(ref, file, attribute='src') {
  if (!ref || ref.startsWith('#') || ref.startsWith('data:')) return;
  if(attribute==='href' && /^(mailto:|tel:|https:\/\/gdstarparts\.com\/)/.test(ref)) return;
  assert(!/^(https?:|\/\/|\/|file:)/.test(ref), `Nonportable reference in ${file}: ${ref}`);
  const target = path.resolve(base,path.dirname(file),decodeURIComponent(ref.split(/[?#]/)[0]));
  assert(target.startsWith(base + path.sep), `Reference leaves package: ${ref}`);
  assert(fs.existsSync(target), `Missing local resource: ${file} -> ${ref}`);
}
const sandbox = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(base,'js/content.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(base,'js/company-content.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(base,'js/expanded-content.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(base,'js/site-content.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(base,'js/industrial-content.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(base,'js/english-content.js'),'utf8'),sandbox);
const dict=sandbox.window.YX_CONTENT;
assert(JSON.stringify(Object.keys(dict.ru).sort())===JSON.stringify(Object.keys(dict.zh).sort()), 'Translation key sets differ');
assert(JSON.stringify(Object.keys(dict.en).sort())===JSON.stringify(Object.keys(dict.zh).sort()), 'English translation keys differ');
for (const file of pages) {
  const html = fs.readFileSync(path.join(base,file),'utf8');
  assert(html.includes('<meta name="viewport"'),`Missing responsive metadata: ${file}`);
  assert(!/nanfu|南孚|battery|power bank/i.test(html),`Reference-brand content in ${file}`);
  for (const m of html.matchAll(/(src|href|poster|data-image-view)="([^"]+)"/g)) localRef(m[2],file,m[1]);
  for (const m of html.matchAll(/data-i18n(?:-aria|-placeholder|-alt)?="([^"]+)"/g)) assert(m[1] in dict.ru && m[1] in dict.zh && m[1] in dict.en,`Missing translation: ${m[1]}`);
}
for(const file of ['css/style.css','css/company.css','css/cinematic.css','css/experience.css','css/refinement.css','css/industrial.css','css/company-cinema.css','css/company-showroom.css','css/company-mechanics.css','css/company-continuity.css','css/company-flow.css','css/catalog.css','css/catalog-premium.css','css/catalog-brand.css','css/catalog-browse.css','css/catalog-cards-market.css','css/site-shell.css']){
  const css=fs.readFileSync(path.join(base,file),'utf8');
  for (const m of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) localRef(m[1],file);
}
const scripts=['js/catalog-category-photos.js','js/catalog-browse.js','js/catalog-media.js','js/catalog-languages.js','js/english-content.js','js/site-shell.js','js/content.js','js/company-content.js','js/app.js','js/company-cinema.js','js/company-continuity.js','js/company-flow.js','js/engineering.js','js/cinematic.js','js/expanded-content.js','js/experience.js','js/universe.js','js/site-content.js','js/scroll-director.js','js/site-scenes.js','js/warehouse.js','js/industrial-content.js','js/industrial-scenes.js','js/hero-photo.js'];
for(const file of scripts) {
  const source=fs.readFileSync(path.join(base,file),'utf8');
  assert(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|type=.?module/.test(source), `Network or module dependency: ${file}`);
  execFileSync(process.execPath,['--check',path.join(base,file)]);
}
assert(fs.statSync(path.join(base,'assets/company/company-film.mp4')).size>20000000,'Incomplete company video');
for(const name of ['bosch','schaeffler','nissens','motorservice','mahle','marelli','hella','corteco','dana','network-archive','brand-wall']) assert(fs.existsSync(path.join(base,'assets/company/history',name+'.webp')),`Missing archive image: ${name}`);
assert(fs.statSync(path.join(base,'assets/hero-assembly.webp')).size>10000,'Empty image');
assert(fs.statSync(path.join(base,'assets/vendor/three.min.js')).size>100000,'Incomplete Three.js');
for(const file of ['assets/vendor/THREE-LICENSE.txt','assets/fonts/OFL.txt']) assert(fs.existsSync(path.join(base,file)),`Missing license: ${file}`);
for(const language of ['ru','zh','en']){
  assert(!/nanfu|南孚|battery|power bank/i.test(Object.values(dict[language]).join(' ')),`Reference brand in ${language} copy`);
  assert(Object.values(dict[language]).every(value=>typeof value==='string'&&value.trim()),`Empty ${language} copy`);
}
console.log(`PASS: ${checked} portability, content and translation checks; ${scripts.length} JavaScript syntax checks.`);
execFileSync(process.execPath,['--check',path.join(base,'js/catalog.js')]);
const catalog=fs.readFileSync(path.join(base,'js/catalog.js'),'utf8');
assert(catalog.includes("const API = '/api/catalog'"),'Catalog must use the same-origin catalog API');
assert(!/api_secret|Authorization|localhost:8081|\/api\/resource\//.test(catalog),'ERP credentials or direct ERP endpoint in browser code');
console.log('Catalog JavaScript passed; existing presentation scripts remain offline. Product data requires the local Catalog service.');

for(const f of ['js/catalog-core.js','js/procurement.js']){execFileSync(process.execPath,['--check',path.join(base,f)]);assert(!/api_secret|Authorization|localhost:8081|\/api\/resource\//.test(fs.readFileSync(path.join(base,f),'utf8')),'Public script contains private ERP access: '+f)}
