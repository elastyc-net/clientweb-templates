// New immutable catalog media contract; prior packages retain their exact bytes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),text=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,v)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const from='2.7.0',to='2.7.1',base='packages/product-catalog/'+from,target='packages/product-catalog/'+to;
if(spawnSync('git',['ls-files','--error-unmatch',target+'/manifest.json'],{cwd:root,stdio:'ignore'}).status===0)throw Error('Immutable release is tracked');
const catalog=read('packages/catalog.json'),previous=read(base+'/manifest.json'),entry=catalog.packages.find(p=>p.packageKey==='product-catalog'&&p.version===from);
if(!entry||entry.sha256!==hash(base+'/manifest.json'))throw Error('Source manifest differs');
const items=previous.items.map(item=>{
 if(hash(base+'/'+item.path)!==item.sha256)throw Error('Source item differs');
 const d=read(base+'/'+item.path);
 if(item.itemType==='component'&&['product-list','product-selection'].includes(item.itemKey)){
  d.scripts.find(s=>s.name==='products.js').content=text('src/catalog/products.js');
  d.scripts.find(s=>s.name==='gallery.js').content=text('src/catalog/gallery.js');
  d.styles.find(s=>s.name==='products.css').content=['products.css','list-layout.css','controls.css','gallery.css'].map(n=>text('src/catalog/'+n)).join('\n');
  if(item.itemKey==='product-list'){
   Object.assign(d.settingsSchema.properties,{
    layout:{type:'string',maxLength:12,enum:['grid','list','gallery-card'],title:'Raspored proizvoda'},
    'gallery-mobile-layout':{type:'string',maxLength:7,enum:['stacked','split'],default:'stacked',title:'Raspored kartice na telefonu',description:'Slika iznad podataka ili slika i podaci u dve kolone.'},
    'gallery-position':{type:'string',maxLength:5,enum:['left','right'],default:'left',title:'Položaj galerije'},
    'card-image-mode':{type:'string',maxLength:10,enum:['auto','single','gallery'],default:'auto',title:'Prikaz slika'},
    'image-by-color':{type:'boolean',default:false,title:'Početna slika prema izabranoj boji'},
    'image-color-attribute':{type:'string',maxLength:80,default:'',title:'Atribut boje za fotografiju',description:'Izaberite atribut koji u varijantama određuje boju.'}
   });
  }
  d.htmlContent=d.htmlContent.replace('data-gallery-position="','data-gallery-mobile-layout="'+(item.itemKey==='product-list'?'{{setting:gallery-mobile-layout}}':'stacked')+'" data-gallery-position="');

 }
 write(target+'/'+item.path,d);return {...item,sha256:hash(target+'/'+item.path)};
});
write(target+'/manifest.json',{...previous,version:to,description:'Raspored kataloga po stranici, mobilna kartica u jednoj ili dve kolone i fotografije koje vode na detalj.',items});
catalog.packages=catalog.packages.filter(p=>!(p.packageKey==='product-catalog'&&p.version===to));catalog.packages.push({packageKey:'product-catalog',version:to,manifest:'product-catalog/'+to+'/manifest.json',sha256:hash(target+'/manifest.json')});write('packages/catalog.json',catalog);
console.log('Built immutable product-catalog@'+to);
