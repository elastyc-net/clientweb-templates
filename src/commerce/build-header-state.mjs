// Release only shared header presentation; retain all previous immutable bytes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const text=p=>fs.readFileSync(path.join(root,p),'utf8'),read=p=>JSON.parse(text(p));
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v)+'\n');};
const runtime=['src/commerce/guest-cart.js','src/catalog/detail-variants.js','src/commerce/commerce.js'].map(text).join('\n'),css=text('src/commerce/commerce.css');
const catalog=read('packages/catalog.json');
for(const [key,from,to] of [['webfront-commerce','1.4.6','1.4.8'],['product-catalog','2.8.4','2.8.5']]){
 const base='packages/'+key+'/'+from,target='packages/'+key+'/'+to;
 if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked');
 const entry=catalog.packages.find(p=>p.packageKey===key&&p.version===from);if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
 const previous=read(base+'/manifest.json');
 const items=previous.items.map(item=>{
  if(item.sha256!==hash(base+'/'+item.path))throw Error('Source item differs: '+item.path);
  const definition=read(base+'/'+item.path);let changed=false;
  if(item.itemType==='component'){
   for(const script of definition.scripts||[])if(script.name==='commerce.js'){script.content=runtime;changed=true;}
   for(const style of definition.styles||[])if(style.name==='commerce.css'){style.content=css;changed=true;}
   if(item.itemKey==='commerce-shell'){
    definition.htmlContent=definition.htmlContent.replace('data-wf-favorites-link aria-label','data-wf-favorites-link hidden aria-label').replace(/<span (data-wf-(?:cart|favorite|favorites)-count)>0<\/span>/g,'<span $1 hidden>0</span>');changed=true;
   }
  }
  if(changed)write(target+'/'+item.path,definition);
  else{const dest=path.join(root,target,item.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,base,item.path),dest);}
  return {...item,sha256:hash(target+'/'+item.path)};
 });
 const manifest={...previous,version:to,description:'Prazni favoriti su skriveni u zaglavlju; korpa ostaje bez nule, a pozitivan broj je čitljiv u boji sajta.',items};
 if(key==='product-catalog')manifest.dependencies=manifest.dependencies.map(d=>d.packageKey==='webfront-commerce'?{...d,minimumVersion:'1.4.8'}:d);
 write(target+'/manifest.json',manifest);catalog.packages=catalog.packages.filter(p=>!(p.packageKey===key&&p.version===to));catalog.packages.push({packageKey:key,version:to,manifest:key+'/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});
}
write('packages/catalog.json',catalog);const pins=read('packages/bootstrap.json');for(const p of pins.packages){if(p.packageKey==='webfront-commerce')p.version='1.4.8';if(p.packageKey==='product-catalog')p.version='2.8.5';}write('packages/bootstrap.json',pins);
console.log('Built commerce 1.4.8 and catalog 2.8.5; previous releases retained.');
