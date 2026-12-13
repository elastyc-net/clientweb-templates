import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {componentTheme} from './component-theme.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Use prepare.mjs <fresh CMS snapshot JSON> <new output directory>; requires supported native darkMode/ThemeRuntime. No CMS writes.');
const raw=JSON.parse(await readFile(input,'utf8')),snapshot=raw.elastycnet||raw;
const items=snapshot.items;if(!Array.isArray(items))throw Error('Expected a fresh CMS snapshot with items');
const get=(type,key)=>{const item=items.find(x=>x.itemType===type&&x.itemKey===key);if(!item)throw Error('Missing '+type+'/'+key);return item};
const site=get('site-config','site'),theme=JSON.parse(await readFile(path.join(dir,'theme.json'),'utf8'));
let changes=[];
const components=componentTheme(snapshot,theme.brand);
const componentCss=components.css+'\n'+await readFile(path.join(dir,'component-theme.css'),'utf8');
changes.push(...components.changes);
const config=structuredClone(site.definition);config.theme=theme;changes.push({itemType:'site-config',itemKey:'site',expectedRevision:site.draftRevision,definition:config});
const css=await readFile(path.join(dir,'site-theme.css'),'utf8'),js=await readFile(path.join(dir,'site-theme.js'),'utf8'),bridge=await readFile(path.join(dir,'knowledge-bridge.js'),'utf8');
const kb=path.join(dir,'../knowledge-theme');
function nativeCss(value){
 const marker='@media(prefers-color-scheme:dark)';const start=value.indexOf(marker);
 if(start>=0){let depth=0,end=start;for(let i=value.indexOf('{',start);i<value.length;i++){if(value[i]==='{')depth++;if(value[i]==='}'&&--depth===0){end=i+1;break}}if(end===start)throw Error('Unbalanced legacy KB media rule');value=value.slice(0,start)+value.slice(end);}
 return value.replaceAll('data-elastyc-kb-theme','data-wf-theme');
}
const kbCss=nativeCss(await readFile(path.join(kb,'knowledge-theme.css'),'utf8'))+'\n'+await readFile(path.join(kb,'knowledge-media.css'),'utf8');

const pairs=JSON.parse(await readFile(path.join(kb,'media-groups.json'),'utf8'));
let media=(await readFile(path.join(kb,'knowledge-media.js'),'utf8')).replace('__ELASTYC_KB_MEDIA_GROUPS__',JSON.stringify(pairs));
media=media.replace("    url.searchParams.set('kb_theme', theme);","    url.searchParams.delete('kb_theme');");
for(const key of ['main-layout','elastyc-main-en']){
 const item=get('layout',key),definition=structuredClone(item.definition),english=key.endsWith('-en');
 const label=english?'Theme':'Tema',names=english?['System','Light','Dark']:['Po uređaju','Svetla','Tamna'];
 const control=`<div data-es-site-theme-source><label class="wf-theme-switcher wf-theme-switcher--menu es-site-theme" data-wf-theme-menu-control><span>${label}</span><select data-wf-theme-choice disabled aria-label="${english?'Site theme':'Tema sajta'}"><option value="system">${names[0]}</option><option value="light">${names[1]}</option><option value="dark">${names[2]}</option></select></label></div>`;
 if(!definition.htmlContent.includes('data-es-site-theme-source')){
  const marker='{{region:header}}</div></header>';if(!definition.htmlContent.includes(marker))throw Error('Review changed header markup: '+key);
  definition.htmlContent=definition.htmlContent.replace(marker,'{{region:header}}'+control+'</div></header>');
 }
 function asset(field,name,content){const index=definition[field].findIndex(x=>x.name===name);if(index<0)definition[field].push({name,content});else definition[field][index]={name,content};}
 asset('styles','elastyc-site-theme.css',css);asset('scripts','elastyc-site-theme.js',js);
 asset('styles','elastyc-component-theme.css',componentCss);
 // Replace the KB-owned selector with a consumer of the native site theme.
 asset('scripts','elastyc-kb-appearance.js',bridge+'\n'+media);asset('styles','elastyc-kb-appearance.css',kbCss);
 changes.push({itemType:'layout',itemKey:key,expectedRevision:item.draftRevision,definition});
}
// Production Help Desk requires the original B2B group policy. Keep it in
// Draft too, so rebuilding a theme cannot regress the published access contract.
for(const key of ['b2b-help-desk','b2b-help-desk-en']){
 const item=get('page',key),definition=structuredClone(item.definition);
 definition.access={visibility:'permission',permissions:['group.b2b-odgovorna-osoba','group.b2b-korisnik']};
 changes.push({itemType:'page',itemKey:key,expectedRevision:item.draftRevision,definition});
}
changes=changes.filter(change=>!isDeepStrictEqual(change.definition,get(change.itemType,change.itemKey).definition));
await mkdir(output,{recursive:true});
await writeFile(path.join(output,'theme-coverage.json'),JSON.stringify(components.coverage,null,2)+'\n');
for(const change of changes)await writeFile(path.join(output,change.itemKey+'.json'),JSON.stringify(change.definition,null,2)+'\n');
await writeFile(path.join(output,'operations.json'),JSON.stringify(changes.map(({definition,...meta})=>meta),null,2)+'\n');
console.log(JSON.stringify({status:'prepared-only',changes:changes.map(({definition,...meta})=>meta),nativeRuntimeRequired:true}));
