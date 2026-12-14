// Retain the exact release payload except for the gallery's scroll chaining rules.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),base='packages/product-catalog/2.8.5',target='packages/product-catalog/2.8.6';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v)+'\n');};
if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked');
const prior=spawnSync('git',['show','74ef907:src/catalog/gallery.css'],{cwd:root,encoding:'utf8'});if(prior.status!==0)throw Error('Reviewed source stylesheet missing');
const before=prior.stdout,after=fs.readFileSync(path.join(root,'src/catalog/gallery.css'),'utf8');
if(before===after)throw Error('No gallery fix to release');
const catalog=read('packages/catalog.json'),entry=catalog.packages.find(p=>p.packageKey==='product-catalog'&&p.version==='2.8.5');if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
const previous=read(base+'/manifest.json');let changed=0;
const items=previous.items.map(item=>{
 if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source payload differs: '+item.path);
 const d=read(base+'/'+item.path);let update=false;
 if(item.itemType==='component')for(const s of d.styles||[])if(s.content.includes(before)){s.content=s.content.replace(before,after);update=true;changed++;}
 if(update)write(target+'/'+item.path,d);else{const p=path.join(root,target,item.path);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,base,item.path),p);}
 return {...item,sha256:hash(target+'/'+item.path)};
});
if(changed!==3)throw Error('Expected exactly the list, selection and detail shared gallery styles');
write(target+'/manifest.json',{...previous,version:'2.8.6',description:'Jedna fotografija ne zadržava horizontalni potez: mobilni red proizvoda može da se pomera i preko slike.',items});
catalog.packages=catalog.packages.filter(p=>!(p.packageKey==='product-catalog'&&p.version==='2.8.6'));catalog.packages.push({packageKey:'product-catalog',version:'2.8.6',manifest:'product-catalog/2.8.6/manifest.json',sha256:hash(target+'/manifest.json')});write('packages/catalog.json',catalog);
const pins=read('packages/bootstrap.json');pins.packages.find(p=>p.packageKey==='product-catalog').version='2.8.6';write('packages/bootstrap.json',pins);
console.log('Built product-catalog 2.8.6: inactive gallery passes scrolling to its ancestor; active gallery stays contained.');
