// Shared counters only. Never edits existing immutable releases.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const text=p=>fs.readFileSync(path.join(root,p),'utf8');
const read=p=>JSON.parse(text(p));
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const runtime=['src/commerce/guest-cart.js','src/catalog/detail-variants.js','src/commerce/commerce.js'].map(text).join('\n');
const css=text('src/commerce/commerce.css'),catalog=read('packages/catalog.json');
for(const [key,from,to] of [['webfront-commerce','1.4.6','1.4.7'],['product-catalog','2.8.1','2.8.2']]){
  const base='packages/'+key+'/'+from,target='packages/'+key+'/'+to;
  if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked: '+target);
  const previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey===key&&p.version===from);
  if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
  const items=previous.items.map(item=>{
    if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source payload differs: '+item.path);
    const definition=read(base+'/'+item.path);let changed=false;
    if(item.itemType==='component'){
      for(const script of definition.scripts||[])if(script.name==='commerce.js'){script.content=runtime;changed=true;}
      for(const style of definition.styles||[])if(style.name==='commerce.css'){style.content=css;changed=true;}
      if(item.itemKey==='commerce-shell'){
        definition.htmlContent=definition.htmlContent.replace(/<span (data-wf-(?:cart|favorite|favorites)-count)>0<\/span>/g,'<span $1 hidden>0</span>');changed=true;
      }
    }
    if(changed)write(target+'/'+item.path,definition);
    else {fs.mkdirSync(path.dirname(path.join(root,target,item.path)),{recursive:true});fs.copyFileSync(path.join(root,base,item.path),path.join(root,target,item.path));}
    return {...item,sha256:hash(target+'/'+item.path)};
  });
  const manifest={...previous,version:to,description:'Brojači korpe i favorita su skriveni kada su prazni, sa čitljivijim pozitivnim brojem.',items};
  if(key==='product-catalog')manifest.dependencies=manifest.dependencies.map(d=>d.packageKey==='webfront-commerce'?{...d,minimumVersion:'1.4.7'}:d);
  write(target+'/manifest.json',manifest);
  catalog.packages=catalog.packages.filter(p=>!(p.packageKey===key&&p.version===to));
  catalog.packages.push({packageKey:key,version:to,manifest:key+'/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});
}
write('packages/catalog.json',catalog);
const pins=read('packages/bootstrap.json');
for(const pin of pins.packages){if(pin.packageKey==='webfront-commerce')pin.version='1.4.7';if(pin.packageKey==='product-catalog')pin.version='2.8.2';}
write('packages/bootstrap.json',pins);
console.log('Built immutable commerce 1.4.7 and catalog 2.8.2 counter presentation.');
