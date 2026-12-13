// Preserve released bytes; add the mobile bar only to the catalog list component.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const text=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v)+'\n');};
const base='packages/product-catalog/2.8.3',target='packages/product-catalog/2.8.4';
if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked');
const catalog=read('packages/catalog.json'),entry=catalog.packages.find(p=>p.packageKey==='product-catalog'&&p.version==='2.8.3');
if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
const previous=read(base+'/manifest.json');
const items=previous.items.map(item=>{
 if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source payload differs: '+item.path);
 const destination=path.join(root,target,item.path);fs.mkdirSync(path.dirname(destination),{recursive:true});
 if(item.itemType==='component'&&item.itemKey==='product-list'){
  const definition=read(base+'/'+item.path);
  definition.styles.push({name:'mobile-filter-bar.css',content:text('src/catalog/mobile-filter-bar.css')});
  definition.scripts.push({name:'mobile-filter-bar.js',content:text('src/catalog/mobile-filter-bar.js')});
  write(target+'/'+item.path,definition);
 }else fs.copyFileSync(path.join(root,base,item.path),destination);
 return {...item,sha256:hash(target+'/'+item.path)};
});
write(target+'/manifest.json',{...previous,version:'2.8.4',description:'Mobilni mrežasti katalog zadržava naziv kategorije i Filteri pri skrolovanju.',items});
catalog.packages=catalog.packages.filter(p=>!(p.packageKey==='product-catalog'&&p.version==='2.8.4'));
catalog.packages.push({packageKey:'product-catalog',version:'2.8.4',manifest:'product-catalog/2.8.4/manifest.json',sha256:hash(target+'/manifest.json')});
fs.writeFileSync(path.join(root,'packages/catalog.json'),JSON.stringify(catalog,null,2)+'\n');
console.log('Built product-catalog@2.8.4');
