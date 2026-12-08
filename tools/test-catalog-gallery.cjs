const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const script=fs.readFileSync(path.join(__dirname,'../src/catalog/gallery.js'),'utf8');
const dom=new JSDOM('<div class="wf-instance"><section class="wf-catalog" data-layout="gallery-card" data-card-image-mode="auto"><article class="wf-product" data-wf-item-id="P"></article></section></div>',{url:'https://catalog.example/katalog',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,d=w.document;let checks=0;
function check(value,message){assert(value,message);checks++;}
w.HTMLElement.prototype.scrollTo=function(options){this.scrollLeft=options.left||0;};
let network=0;w.fetch=()=>{network++;throw Error('Media must not fetch a provider');};w.eval(script);
const host=d.querySelector('.wf-instance'),root=d.querySelector('.wf-catalog'),card=d.querySelector('.wf-product');
const item={id:'P',name:'Tepih <crveni>',gallery:Array.from({length:7},(_,i)=>({id:'image'+i,url:'/docs/thumb/i'+i+'.jpg','original-url':'/docs/i'+i+'.jpg',alt:'Crveni '+i}))};
const media=w.ElastycCatalogGallery.create(item,'/artikl?source=katalog&id=P');card.appendChild(media);const originalFirst=media.querySelector('.wf-gallery__slide img');
check(media.querySelectorAll('.wf-gallery__thumb').length===7,'All thumbnails are represented in the lower rail.');
check(media.querySelectorAll('.wf-gallery__slide img[src]').length===1,'Only the cover has a source before enhancement.');
w.ElastycCatalogGallery.mount(host,[item]);check(media.querySelector('.wf-gallery__slide img')===originalFirst,'Hydration preserves the SSR/initial cover node.');
check(media.dataset.wfGalleryEnabled==='true'&&media.dataset.wfActiveImage==='image0','Third layout enables the gallery at the server-selected cover.');
check(media.querySelectorAll('.wf-gallery__slide img[src]').length===2,'Enhancement loads at most the cover and its neighbor.');
media.querySelector('.wf-gallery__arrow--next').click();check(media.dataset.wfActiveImage==='image1'&&media.querySelector('.wf-gallery__counter').textContent==='2 / 7','Arrow updates the image ID and counter together.');
check(media.querySelectorAll('.wf-gallery__thumb')[1].getAttribute('aria-current')==='true','Arrow synchronizes the active thumbnail.');
media.querySelectorAll('.wf-gallery__thumb')[6].click();check(media.dataset.wfActiveImage==='image6'&&media.querySelector('.wf-gallery__arrow--next').disabled,'Thumbnail navigation reaches the end without looping.');
const track=media.querySelector('[data-wf-gallery-track]');track.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Home',bubbles:true}));check(media.dataset.wfActiveImage==='image0','Keyboard Home returns to the first image.');
track.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));check(media.dataset.wfActiveImage==='image1','Keyboard arrows share navigation state.');
root.dataset.layout='grid';w.ElastycCatalogGallery.refresh(host);check(media.dataset.wfGalleryEnabled==='false'&&media.dataset.wfActiveImage==='image1','Single grid mode retains the manually viewed image.');
root.dataset.cardImageMode='gallery';w.ElastycCatalogGallery.refresh(host);check(media.dataset.wfGalleryEnabled==='true','Author can enable gallery in the original grid.');
w.ElastycCatalogGallery.mount(host,[item]);check(media.dataset.wfActiveImage==='image1','Repeated mounting does not reset the current image or add duplicate listeners.');
media.querySelector('.wf-gallery__arrow--next').click();check(media.dataset.wfActiveImage==='image2','Repeated mount still advances once.');
const slide=track.querySelectorAll('a')[2];let navigationAllowed=false;
media.addEventListener('click',function(e){if(e.target.closest('.wf-gallery__slide')){navigationAllowed=!e.defaultPrevented;e.preventDefault();}});
slide.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));
check(navigationAllowed&&slide.getAttribute('href')==='/artikl?source=katalog&id=P','Photographs use the configured native detail link without intercepting navigation.');
check(!root.querySelector('dialog'),'A catalog photograph never creates an enlargement dialog.');
function pointer(type,x){const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{clientX:x,clientY:20,pointerId:1,pointerType:'mouse'});track.dispatchEvent(e);}
Object.defineProperty(track,'clientWidth',{value:300});pointer('pointerdown',200);pointer('pointermove',170);pointer('pointerup',170);
const afterDrag=new w.MouseEvent('click',{bubbles:true,cancelable:true});slide.dispatchEvent(afterDrag);check(afterDrag.defaultPrevented,'Dragging changes the photograph without following its product link.');
const thumb=media.querySelectorAll('.wf-gallery__thumb')[3],img=thumb.querySelector('img');img.dispatchEvent(new w.Event('error'));check(img.getAttribute('src')==='/docs/i3.jpg','Broken thumbnail retries its original exactly once.');img.dispatchEvent(new w.Event('error'));check(thumb.hidden&&media.querySelector('.wf-gallery__counter').textContent.endsWith('/ 6'),'Broken original removes the image from active navigation.');
check(!media.closest('a')&&!media.querySelector('a button'),'Gallery controls are separate from product links.');
check(network===0,'Gallery navigation and image failures do not call list/detail providers.');
const other=d.createElement('div');other.className='wf-instance';other.innerHTML='<section class="wf-catalog" data-layout="gallery-card"><article class="wf-product" data-wf-item-id="P"></article></section>';d.body.appendChild(other);other.querySelector('article').appendChild(w.ElastycCatalogGallery.create(item,'/artikl?source=katalog&id=P'));w.ElastycCatalogGallery.mount(other,[item]);check(other.querySelector('[data-wf-gallery]').dataset.wfActiveImage==='image0','Same product in a second instance starts with independent state.');
w.ElastycCatalogGallery.destroy(host);w.ElastycCatalogGallery.destroy(other);dom.window.close();console.log('Catalog gallery DOM: '+checks+' checks passed.');
// Exercise the actual list script with the new component and gallery asset together.
const definition=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/product-catalog/2.7.2/components/product-list.json'),'utf8'));
let markup=definition.htmlContent;const settings={title:'Katalog',layout:'gallery-card','card-image-mode':'auto','gallery-position':'right','gallery-mobile-layout':'split','show-brand':true,'show-category':false,'show-stock':false,'show-catalog-search':false,'show-category-select':false,'show-list-description':true};
for(const key of Object.keys(definition.settingsSchema.properties)){const schema=definition.settingsSchema.properties[key];let value=Object.hasOwn(settings,key)?settings[key]:schema.default??(schema.type==='boolean'?false:'');markup=markup.split('{{setting:'+key+'}}').join(String(value));}
const initial={items:[{...item,price:10,currency:'RSD'}],total:1,page:1,limit:24,filters:{ordered:[]}};
const base={category:'all',sort:'default',page:1,limit:24,filters:[],attributes:[],ranges:[]};const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const integrated=new JSDOM('<div class="wf-instance" data-wf-component="product-list" data-wf-instance="catalog" data-wf-provider-input="'+encode(base)+'" data-wf-initial-data="'+encode(initial)+'">'+markup+'</div>',{url:'https://catalog.example/katalog',runScripts:'outside-only',pretendToBeVisual:true});
const iw=integrated.window;let queries=0;iw.fetch=()=>{queries++;return Promise.reject(Error('Unexpected fetch'));};iw.scrollTo=()=>{};iw.HTMLElement.prototype.scrollTo=function(v){this.scrollLeft=v.left||0;};iw.eval(script);iw.eval(fs.readFileSync(path.join(__dirname,'../src/catalog/products.js'),'utf8'));
const ih=iw.document.querySelector('.wf-instance'),im=ih.querySelector('[data-wf-gallery]');check(!!im&&im.dataset.wfGalleryReady==='true','Actual new product-list mounts the gallery after initial data render.');
im.querySelector('.wf-gallery__arrow--next').click();for(const mode of ['grid','list','gallery-card']){ih.querySelector('[data-wf-view="'+mode+'"]').click();check(im.dataset.wfActiveImage==='image1','Changing to '+mode+' preserves the viewed image.');}
check(ih.querySelector('.wf-catalog').dataset.galleryMobileLayout==='split'&&ih.querySelector('.wf-catalog').dataset.galleryPosition==='right','The saved instance carries both its mobile layout and image position.');check(im.querySelector('a.wf-gallery__slide').getAttribute('href')===ih.querySelector('.wf-product h2 a').getAttribute('href'),'Image and title navigate to the same product detail.');
check(queries===0,'Initial hydration and all three view choices require no additional list request.');check(ih.querySelector('.wf-product h2 a').getAttribute('href').includes('id=P'),'Name remains a standard product detail link.');
iw.ElastycCatalogGallery.destroy(ih);integrated.window.close();console.log('Catalog gallery integrated list: 8 checks passed.');
