// Additive detail variant contract. Published package bytes are immutable.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),text=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const runtime=['src/commerce/guest-cart.js','src/catalog/detail-variants.js','src/commerce/commerce.js'].map(text).join('\n');
const catalog=read('packages/catalog.json');
for(const[key,from,to]of[['webfront-commerce','1.4.5','1.4.6'],['product-catalog','2.7.2','2.8.0']]){
 const base='packages/'+key+'/'+from,target='packages/'+key+'/'+to;
 if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release already tracked');
 const previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey===key&&p.version===from);
 if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
 const items=previous.items.map(item=>{
  if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source payload differs');
  const d=read(base+'/'+item.path);
  if(item.itemType==='component'){
   const shared=d.scripts?.find(s=>s.name==='commerce.js');if(shared)shared.content=runtime;
   if(['product-list','product-selection'].includes(item.itemKey)){
    d.scripts.find(s=>s.name==='gallery.js').content=text('src/catalog/gallery.js');
    d.scripts.find(s=>s.name==='products.js').content=text('src/catalog/products.js');
   }
   if(item.itemKey==='product-detail'){
    d.scripts.find(s=>s.name==='product.js').content=text('src/catalog/product.js');
    d.scripts.splice(1,0,{name:'gallery.js',content:text('src/catalog/gallery.js')});
    d.styles.find(s=>s.name==='product.css').content+='\n'+text('src/catalog/gallery.css')+'\n'+text('src/catalog/detail-variants.css');
    d.settingsSchema.properties['variant-display'].enum=['Izbor','Sličice','Lista','Oba'];
    d.settingsSchema.properties['variant-display'].description='Sličice, izdvojena lista sa dostupnošću po šifri ili oba prikaza. Izbor zadržava raniji padajući meni.';
    d.htmlContent=d.htmlContent.replace('<section class="wf-detail__specs"','<section class="wf-detail-options" data-wf-variant-options hidden></section>\n<section class="wf-detail__specs"');
   }
  }
  if(item.itemType==='provider'&&item.itemKey==='catalog-product'){
   d.outputSchema.properties.gallery=read('packages/product-catalog/2.7.2/providers/catalog-products.json').outputSchema.properties.items.items.properties.gallery;
   const string=n=>({type:'string',maxLength:n}),url={type:'string',maxLength:2048,format:'safe-url'};
   d.outputSchema.properties['variant-options']={type:'array',maxItems:100,items:{type:'object',additionalProperties:false,required:['id','label','sku','variant-id','image-url','original-url','description'],properties:{id:{...string(80),minLength:1},label:{...string(200),minLength:1},sku:string(80),'variant-id':string(80),'image-url':url,'original-url':{...url,nullable:true},description:string(330)}}};
  }
  write(target+'/'+item.path,d);return {...item,sha256:hash(target+'/'+item.path)};
 });
 const manifest={...previous,version:to,description:key==='product-catalog'?'Fotografije dekora i varijante sa cenom i dostupnošću po šifri.':'Povezani izbor varijanti na detalju proizvoda.',items};
 if(key==='product-catalog')manifest.dependencies=manifest.dependencies.map(d=>d.packageKey==='webfront-commerce'?{...d,minimumVersion:'1.4.6'}:d);
 write(target+'/manifest.json',manifest);catalog.packages=catalog.packages.filter(p=>!(p.packageKey===key&&p.version===to));catalog.packages.push({packageKey:key,version:to,manifest:key+'/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});
}
write('packages/catalog.json',catalog);
console.log('Built product-catalog@2.8.0 and webfront-commerce@1.4.6');
