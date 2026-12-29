/* Vloží vlastní velké hry do index.html. Použití: npm i --no-save three@0.170.0 esbuild && node src/build.mjs */
import {readFileSync as rd, writeFileSync as wr} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const S=dirname(fileURLToPath(import.meta.url)), mods=process.env.MODS||resolve(S,'..','node_modules');
const es=createRequire(resolve(mods,'x.js'))('esbuild');
const GAMES=['rally','mesto','kralovstvi','ozvena','ninja','rpg'];
const js=(f,bundle)=>es.buildSync({entryPoints:[f],bundle,write:false,minify:true,format:'iife',target:'es2020',charset:'utf8',nodePaths:[mods],legalComments:'none'}).outputFiles[0].text;
const tag=(id,s)=>`<script type="application/json" id="hl-${id}">${JSON.stringify(s).replace(/<\/(script)/gi,'<\\/$1').replace(/<!--/g,'<\\u0021--')}</script>\n`;
let out='<!--HL-START-->\n'+tag('css',rd(S+'/hry/ui.css','utf8'))+tag('engine',js(S+'/hry/engine.js',true));
for (const g of GAMES) out+=tag(g,js(`${S}/hry/${g}.js`,true));
out+='<!--HL-END-->\n';
const F=resolve(S,'..','index.html'); let h=rd(F,'utf8');
const a=h.indexOf('<!--HL-START-->'), b=h.indexOf('<!--HL-END-->');
if (a>=0) h=h.slice(0,a)+out+h.slice(b+'<!--HL-END-->\n'.length);
else { const i=h.lastIndexOf('</body>'); h=h.slice(0,i)+out+h.slice(i); }
wr(F,h); console.log('index.html', (h.length/1e6).toFixed(1)+' MB, nové hry', (out.length/1e6).toFixed(2)+' MB');
