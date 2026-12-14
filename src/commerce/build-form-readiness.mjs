// New immutable public-form releases; retain every previously published byte.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),common=path.resolve(root,'../common');
const text=p=>fs.readFileSync(path.join(root,p),'utf8'),read=p=>JSON.parse(text(p));
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v)+'\n');};
const shared=file=>{const p='Elastyc/'+file,bytes=fs.readFileSync(path.join(common,p),'utf8'),committed=spawnSync('git',['-C',common,'show','HEAD:'+p],{encoding:'utf8'});if(committed.status!==0||bytes!==committed.stdout)throw Error('Commit shared source before packaging: '+p);return bytes;};
const state=shared('CaseForm/form-state.js'),account=shared('FrontAuth/commerce-account.js'),caseCss=shared('CaseForm/case-form.css');
const runtime=[state,text('src/commerce/guest-cart.js'),text('src/catalog/detail-variants.js'),text('src/commerce/commerce.js')].join('\n'),css=text('src/commerce/commerce.css');
const catalog=read('packages/catalog.json');
const changes=[['webfront-commerce','1.4.8','1.4.9'],['product-catalog','2.8.6','2.8.7'],['repository-components','1.0.5','1.0.6']];
for(const[key,from,to]of changes){
 const base='packages/'+key+'/'+from,target='packages/'+key+'/'+to;
 if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Release already tracked: '+target);
 const entry=catalog.packages.find(p=>p.packageKey===key&&p.version===from);if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest changed');
 const previous=read(base+'/manifest.json');
 const items=previous.items.map(item=>{
  if(item.sha256!==hash(base+'/'+item.path))throw Error('Source item changed: '+item.path);
  const d=read(base+'/'+item.path);let changed=false;
  if(item.itemType==='component'){
   for(const script of d.scripts||[]){
    if(script.name==='commerce.js'){script.content=runtime;changed=true;}
    if(script.name==='commerce-account.js'){script.content=account;changed=true;}
    if(script.name==='case-form.js'){script.content=script.content.replace('case-form.js?v=20261118-acquisition-copy','case-form.js?v=20261214-form-readiness');changed=true;}
   }
   for(const style of d.styles||[]){
    if(style.name==='commerce.css'){style.content=css;changed=true;}
    if(item.itemKey==='case-form'&&style.name==='case-form.css'){style.content=caseCss;changed=true;}
   }
  }
  if(changed)write(target+'/'+item.path,d);else{const dest=path.join(root,target,item.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,base,item.path),dest);}
  return {...item,sha256:hash(target+'/'+item.path)};
 });
 const manifest={...previous,version:to,description:'Stabilno učitavanje javnih formi i kontakt kontrola; vidljiv status zaštite upita.',items};
 if(key==='product-catalog')manifest.dependencies=manifest.dependencies.map(d=>d.packageKey==='webfront-commerce'?{...d,minimumVersion:'1.4.9'}:d);
 write(target+'/manifest.json',manifest);catalog.packages=catalog.packages.filter(p=>!(p.packageKey===key&&p.version===to));catalog.packages.push({packageKey:key,version:to,manifest:key+'/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});
}
write('packages/catalog.json',catalog);const pins=read('packages/bootstrap.json');for(const p of pins.packages){const change=changes.find(c=>c[0]===p.packageKey);if(change)p.version=change[2];}write('packages/bootstrap.json',pins);
console.log('Built commerce1.4.9, catalog2.8.7 and repository-components1.0.6; history is unchanged.');
