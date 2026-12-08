const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const def=require('../packages/product-catalog/2.8.0/components/product-detail.json');let checks=0;
function check(value,message){assert(value,message);checks++;}
const tick=()=>new Promise(r=>setImmediate(r));
async function scenario(mode){
 let markup=def.htmlContent;for(const [key,schema]of Object.entries(def.settingsSchema.properties))markup=markup.split('{{setting:'+key+'}}').join(String(key==='variant-display'?mode:key==='commerce-enabled'?true:schema.default??''));
 const dom=new JSDOM('<div class="wf-instance" data-wf-component="product-detail">'+markup+'</div>',{url:'https://catalog.example/proizvod?id=P',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,d=w.document,host=d.querySelector('.wf-instance'),root=d.querySelector('.wf-detail'),panel=root.querySelector('[data-wf-product]');panel.dataset.wfItemId='P';panel.hidden=false;
 w.HTMLElement.prototype.scrollTo=function(o){this.scrollLeft=o.left||0;};let scrolls=0;w.HTMLElement.prototype.scrollIntoView=function(){scrolls++;};
 const options=[{id:'sku:RED','variant-id':'sku:RED',sku:'RED',label:'Crveni','image-url':'/docs/thumb/red.jpg','original-url':'/docs/red.jpg',description:'Crvena'},{id:'sku:BLUE','variant-id':'sku:BLUE',sku:'BLUE',label:'Plavi','image-url':'/docs/thumb/blue.jpg','original-url':'/docs/blue.jpg',description:'Plava'},{id:'row:3','variant-id':'',sku:'',label:'Zeleni dekor','image-url':'/docs/thumb/green.jpg','original-url':'/docs/green.jpg',description:'Zelena'}];
 const item={id:'P',name:'Kolekcija',variants:options.slice(0,2).map(o=>({id:o.id,label:o.label})),'variant-options':options,gallery:[{id:'cover',url:'/images/thumb/room.jpg','original-url':'/images/room.jpg',alt:'Prostorija'}]};
 w.eval(fs.readFileSync('src/catalog/gallery.js','utf8'));w.eval(fs.readFileSync('src/catalog/detail-variants.js','utf8'));
 const prepared=w.ElastycCatalogGallery.detailItem(item),gallery=root.querySelector('[data-wf-gallery]');gallery.appendChild(w.ElastycCatalogGallery.create(prepared,null));w.ElastycCatalogGallery.mount(host,[prepared]);
 let reads=0,added=[],resolveRead;const api={ready:true,generation:0,paths:{request:'/upit'},actionFor:(i,q)=>i['stock-known']&&i.stock>=Number(q)?'buy':i['stock-known']?'inquiry':'unknown',url:(p,v)=>p+'?'+new URLSearchParams(v),read:()=>{reads++;return new Promise(r=>{resolveRead=r;});},add:data=>{added.push(data);return Promise.resolve();}};
 w.ElastycDetailVariants.mount(host,item,api);
 check(reads===1,'One bounded variants read per authentication generation.');
 check(root.querySelectorAll('.wf-detail-options .wf-detail-option').length===3,'Decor-only choices remain visible beside canonical SKUs.');
 check(root.querySelector('.wf-detail-choice__selected .wf-detail-option__stock').textContent==='Dostupnost na upit','A pending SKU never inherits the parent stock.');
 check(gallery.querySelector('[data-wf-active-image]').dataset.wfActiveImage==='decor-sku:RED','Initial selected decor and main photograph agree.');
 resolveRead([{variantId:'sku:RED',variantLabel:'Crveni',eligible:true,stockKnown:true,stock:5,priceKnown:true,unitPrice:120,currency:'RSD',unit:'M2',orderingMode:'Dozvoljeno kad je dostupno'},{variantId:'sku:BLUE',variantLabel:'Plavi',eligible:true,stockKnown:true,stock:0,priceKnown:true,unitPrice:150,currency:'RSD',unit:'M2',orderingMode:'Ponuda kad nije dostupno'}]);await tick();
 const rows=root.querySelectorAll('.wf-detail-options .wf-detail-option');
 check(rows[0].querySelector('.wf-detail-option__stock').textContent==='Na stanju'&&rows[1].querySelector('.wf-detail-option__stock').textContent==='Nema na stanju','Real positive and zero stock remain distinct per SKU.');
 check(rows[2].querySelector('.wf-detail-option__stock').textContent==='Dostupnost na upit','An unlinked decor never borrows another variant stock.');
 check(rows[2].querySelector('.wf-shop-btn').disabled,'A decor without SKU cannot be purchased as its parent in a mixed collection.');
 rows[1].querySelector('.wf-detail-option__select').click();check(rows[1].dataset.selected==='true'&&scrolls===0,'Choosing a row synchronizes its selection without jumping to the top.');
 check(root.querySelector('.wf-detail-choice__selected .wf-detail-option__sku').textContent==='Šifra: BLUE','Selected summary shows the actual variant SKU.');
 check(root.querySelector('.wf-detail-choice__selected .wf-detail-option__price').textContent.includes('150,00'),'Selection uses the chosen variant price.');
 check(gallery.querySelector('[data-wf-active-image]').dataset.wfActiveImage==='decor-sku:BLUE','Row selection changes the large photo.');
 rows[1].querySelector('.wf-detail-option__photo').click();check(scrolls===1,'Only the explicit photograph action scrolls to the gallery.');
 const main=rows[0].querySelector('.wf-shop-btn');main.click();await tick();check(added.length===1&&added[0].variantId==='sku:RED','Purchase forwards the canonical SKU identity through the existing cart API.');
 const currentImage=gallery.querySelector('.wf-gallery__slide img');check(currentImage.getAttribute('src')==='/images/room.jpg','Main gallery uses the original instead of a 200px thumbnail.');
 w.ElastycCatalogGallery.selectOriginal(host,'/docs/green.jpg');check(rows[2].dataset.selected==='true','Gallery navigation selects its matching decor.');
 check(!root.querySelector('dialog')&&!gallery.querySelector('a'),'Detail gallery has no enlargement popup.');
 check(root.querySelector('.wf-detail-options').hidden===(mode==='Sličice'||mode==='Izbor'),'The saved mode controls visibility of the full list.');
 check(root.querySelector('.wf-detail-choice__picker').hidden===(mode==='Lista'),'The saved mode independently controls the visual picker.');
 w.ElastycDetailVariants.mount(host,item,api);check(reads===1,'Offer refreshes do not restart the read or reset the selection.');
 api.generation=1;w.ElastycDetailVariants.mount(host,item,api);check(reads===2&&rows[0].querySelector('.wf-detail-option__price').textContent==='Cena na upit','Authentication change clears previous buyer prices before the new read.');
 dom.window.close();
}
(async()=>{for(const mode of ['Oba','Lista','Sličice','Izbor'])await scenario(mode);console.log('Detail variants DOM: '+checks+' checks passed.');})().catch(e=>{console.error(e);process.exitCode=1;});
