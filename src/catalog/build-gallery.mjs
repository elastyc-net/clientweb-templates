// New immutable catalog media contract; prior packages retain their exact bytes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),text=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const from='2.6.1',to='2.7.0',base='packages/product-catalog/'+from,target='packages/product-catalog/'+to;
if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release is tracked');
const catalog=read('packages/catalog.json'),previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey==='product-catalog'&&p.version===from);
if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
const items=previous.items.map(item=>{
 if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source item differs');
 const d=read(base+'/'+item.path);
 if(item.itemType==='component'&&['product-list','product-selection'].includes(item.itemKey)){
  d.scripts.find(s=>s.name==='products.js').content=text('src/catalog/products.js');
  d.scripts.splice(d.scripts.findIndex(s=>s.name==='products.js'),0,{name:'gallery.js',content:text('src/catalog/gallery.js')});
  d.styles.find(s=>s.name==='products.css').content=['products.css','list-layout.css','controls.css','gallery.css'].map(n=>text('src/catalog/'+n)).join('\n');
  if(item.itemKey==='product-list'){
   Object.assign(d.settingsSchema.properties,{
    layout:{type:'string',maxLength:12,enum:['grid','list','gallery-card'],title:'Raspored proizvoda'},
    'gallery-position':{type:'string',maxLength:5,enum:['left','right'],default:'left',title:'Položaj galerije'},
    'card-image-mode':{type:'string',maxLength:10,enum:['auto','single','gallery'],default:'auto',title:'Prikaz slika'},
    'image-by-color':{type:'boolean',default:false,title:'Početna slika prema izabranoj boji'},
    'image-color-attribute':{type:'string',maxLength:80,default:'',title:'Atribut boje za fotografiju',description:'Izaberite atribut koji u varijantama određuje boju.'}
   });
  }
  d.htmlContent=d.htmlContent.replace('data-layout="{{setting:layout}}"','data-layout="{{setting:layout}}" data-gallery-position="{{setting:gallery-position}}" data-card-image-mode="{{setting:card-image-mode}}"');
  // Selection also uses this contract, with harmless fixed defaults and its existing grid/rail.
  if(item.itemKey==='product-selection')d.htmlContent=d.htmlContent.replace('{{setting:gallery-position}}','left').replace('{{setting:card-image-mode}}','single');
  const label='</div>\n</div>\n</header>';
  if(item.itemKey==='product-list'){
   const start=d.htmlContent.indexOf('<div class="wf-catalog__view"'),end=d.htmlContent.indexOf('</div>',start);
   if(start<0||end<0)throw Error('Missing view controls');
   d.htmlContent=d.htmlContent.slice(0,end)+'<button type="button" data-wf-view="gallery-card" aria-label="Kartice sa galerijom" title="Kartice sa galerijom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M12 4v16M5 17h5M15 8h4M15 12h4M15 16h3"/></svg></button>\n'+d.htmlContent.slice(end);
  }
 }
 if(item.itemType==='provider'&&item.itemKey==='catalog-products'){
  const props=d.outputSchema.properties.items.items.properties;
  props.gallery={type:'array',maxItems:12,items:{type:'object',additionalProperties:false,required:['id','url','original-url','alt'],properties:{id:{type:'string',maxLength:20},url:{type:'string',maxLength:2048,format:'safe-url'},'original-url':{type:'string',maxLength:2048,format:'safe-url'},alt:{type:'string',maxLength:240}}}};
  props['display-color']={type:'string',maxLength:160};
 }
 write(target+'/'+item.path,d);return {...item,sha256:hash(target+'/'+item.path)};
});
write(target+'/manifest.json',{...previous,version:to,description:'Tri prikaza, galerija sa sličicama i swipe-om i fotografija prema izabranoj boji.',items});
catalog.packages=catalog.packages.filter(p=>!(p.packageKey==='product-catalog'&&p.version===to));catalog.packages.push({packageKey:'product-catalog',version:to,manifest:'product-catalog/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});write('packages/catalog.json',catalog);
console.log('Built immutable product-catalog@'+to);
