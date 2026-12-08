// Keep prior immutable releases; patch only presentation and declarative instance settings.
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url),{minify}=require('terser');if(require('terser/package.json').version!=='5.44.0')throw Error('Use terser 5.44.0');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const text=p=>fs.readFileSync(path.join(root,p),'utf8'),read=p=>JSON.parse(text(p));
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const catalog=read('packages/catalog.json');
for(const[key,from,to]of[['product-catalog','2.8.0','2.8.1']]){
 const base='packages/'+key+'/'+from,target='packages/'+key+'/'+to;
 if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked');
 const previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey===key&&p.version===from);
 if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
 const items=[];for(const item of previous.items){
  if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source payload differs');
  const d=read(base+'/'+item.path);
  if(item.itemType==='component'){
   
   if(['product-list','product-selection'].includes(item.itemKey)){const css=d.styles.find(s=>s.name==='products.css'),start=css.content.indexOf('/* Third catalog layout');if(start<0)throw Error('Missing list gallery stylesheet');css.content=css.content.slice(0,start)+text('src/catalog/gallery.css');}
   if(item.itemKey==='product-detail'){
    d.scripts.find(s=>s.name==='product.js').content=text('src/catalog/product.js');d.scripts.splice(d.scripts.findIndex(s=>s.name==='product.js'),0,{name:'detail-presentation.js',content:text('src/catalog/detail-presentation.js')});
    const css=d.styles.find(s=>s.name==='product.css'),start=css.content.indexOf('/* Third catalog layout');if(start<0)throw Error('Missing gallery stylesheet');
    css.content=css.content.slice(0,start)+text('src/catalog/gallery.css')+'\n'+text('src/catalog/detail-variants.css');
    d.htmlContent=d.htmlContent.replace('data-variant-display="{{setting:variant-display}}"','data-variant-display="{{setting:variant-display}}" data-variant-picker="{{setting:variant-picker}}" data-variant-list="{{setting:variant-list}}" data-gallery-thumbnails="{{setting:gallery-thumbnails}}"');
    const setting=(title,values,value,description)=>({type:'string',maxLength:40,title,enum:values,default:value,description});
    Object.assign(d.settingsSchema.properties,{
     'variant-picker':setting('Izbor varijante pored slike',['Automatski','Sličice','Izbor','Isključeno'],'Automatski','Samostalan izbor sličica ili padajućeg menija. Automatski prati raniji prikaz varijanti.'),
     'variant-list':setting('Lista svih varijanti ispod',['Automatski','Prikaži','Sakrij'],'Automatski','Nezavisno prikažite ili sakrijte listu sa cenom i dostupnošću po šifri.'),
     'gallery-thumbnails':setting('Sličice ispod glavne slike',['Dodatne fotografije','Sve fotografije','Isključeno'],'Dodatne fotografije','Dodatne fotografije izostavlja dekore koji već imaju svoj izbor varijante. Galerija i swipe ostaju dostupni.')
    });
   }
  }
  if(item.itemType==='component')for(const script of d.scripts||[]){if(script.name==='commerce.js')continue;const result=await minify(script.content,{compress:{passes:3},mangle:true});if(result.error)throw result.error;script.content=result.code;}
  if(item.itemType==='provider'){fs.mkdirSync(path.dirname(path.join(root,target,item.path)),{recursive:true});fs.copyFileSync(path.join(root,base,item.path),path.join(root,target,item.path));}else write(target+'/'+item.path,d);items.push({...item,sha256:hash(target+'/'+item.path)});
 }
 const manifest={...previous,version:to,description:key==='product-catalog'?'Nezavisan izbor varijanti, lista i sličice galerije; poravnate kontrole.':'Uređene kontrole količine i kupovine varijanti.',items};
 if(key==='product-catalog')manifest.dependencies=manifest.dependencies.map(d=>d.packageKey==='webfront-commerce'?{...d,minimumVersion:'1.4.6'}:d);
 write(target+'/manifest.json',manifest);catalog.packages=catalog.packages.filter(p=>!(p.packageKey===key&&p.version===to));catalog.packages.push({packageKey:key,version:to,manifest:key+'/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});
}
fs.writeFileSync(path.join(root,'packages/catalog.json'),JSON.stringify(catalog,null,2)+'\n');console.log('Built product-catalog@2.8.1');
