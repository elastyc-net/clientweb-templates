// New immutable catalog media contract; prior packages retain their exact bytes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),text=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const from='2.7.1',to='2.7.2',base='packages/product-catalog/'+from,target='packages/product-catalog/'+to;
if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release is tracked');
const catalog=read('packages/catalog.json'),previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey==='product-catalog'&&p.version===from);
if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
const items=previous.items.map(item=>{
 if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source item differs');
 const d=read(base+'/'+item.path);
 if(item.itemType==='component'&&['product-list','product-selection'].includes(item.itemKey)){
  d.styles.find(s=>s.name==='products.css').content=['products.css','list-layout.css','controls.css','gallery.css'].map(n=>text('src/catalog/'+n)).join('\n');
 }
 write(target+'/'+item.path,d);return {...item,sha256:hash(target+'/'+item.path)};
});
write(target+'/manifest.json',{...previous,version:to,description:'Cele fotografije bez hover prelivanja i neutralne kontrole galerije.',items});
catalog.packages=catalog.packages.filter(p=>!(p.packageKey==='product-catalog'&&p.version===to));catalog.packages.push({packageKey:'product-catalog',version:to,manifest:'product-catalog/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});write('packages/catalog.json',catalog);
console.log('Built immutable product-catalog@'+to);
