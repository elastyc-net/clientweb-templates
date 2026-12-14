// Verify the released CSS cascade on the actual gallery DOM/controller, not a second gesture implementation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'../packages/product-catalog');let checked=0;
for(const name of ['product-list','product-selection','product-detail']){
 const prior=JSON.parse(fs.readFileSync(path.join(root,'2.8.5/components',name+'.json'),'utf8')),released=JSON.parse(fs.readFileSync(path.join(root,'2.8.6/components',name+'.json'),'utf8'));
 assert.deepEqual(released.scripts,prior.scripts,'gallery, commerce and catalog scripts retain their bytes');
 const style=released.styles.find(s=>s.content.includes('.wf-gallery__track{'));
 const rules=style.content.match(/\.wf-gallery__track\{[^}]+\}|\.wf-gallery\[data-wf-gallery-ready="true"\]\[data-wf-gallery-enabled="true"\] \.wf-gallery__track\{[^}]+\}/g).filter(s=>s.includes('overscroll-behavior-x:'));assert.equal(rules.length,2);
 const dom=new JSDOM('<style>'+rules.join('\n')+'</style><div class="wf-instance"><section class="wf-catalog" data-display-mode="selection" data-layout="grid" data-card-image-mode="single"><div class="wf-catalog__results"><article class="wf-product" data-wf-item-id="P"></article></div></section></div>',{url:'https://shop.test/megapod',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,d=w.document,host=d.querySelector('.wf-instance'),catalog=d.querySelector('.wf-catalog'),item={id:'P',name:'Akcija',gallery:[{id:'one',url:'/one.jpg'},{id:'two',url:'/two.jpg'}]};w.HTMLElement.prototype.scrollTo=function(o){this.scrollLeft=o.left||0;};w.eval(released.scripts.find(s=>s.name==='gallery.js').content);
 const media=w.ElastycCatalogGallery.create(item,'/proizvod?id=P');d.querySelector('article').appendChild(media);const track=media.querySelector('.wf-gallery__track');
 const chain=()=>w.getComputedStyle(track).getPropertyValue('overscroll-behavior-x');assert.equal(chain(),'auto','unenhanced cover does not trap a product-rail gesture');
 w.ElastycCatalogGallery.mount(host,[item]);assert.equal(media.dataset.wfGalleryEnabled,'false');assert.equal(chain(),'auto','single-photo mode delegates to the product rail');assert.equal(w.getComputedStyle(track).overflow,'hidden','preserve programmatic selection and cover clipping');
 let blocked=false;track.addEventListener('pointermove',e=>{blocked=e.defaultPrevented;});function pointer(type,x){const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{clientX:x,clientY:10,pointerId:1,pointerType:'touch'});track.dispatchEvent(e);}pointer('pointerdown',200);pointer('pointermove',100);pointer('pointercancel',100);assert.equal(blocked,false,'touch movement is not canceled by the photo controller');
 catalog.dataset.cardImageMode='gallery';w.ElastycCatalogGallery.refresh(host);assert.equal(chain(),'contain','explicitly enabled photo gallery remains independent');w.ElastycCatalogGallery.selectId(host,'two');assert.equal(media.dataset.wfActiveImage,'two');
 catalog.dataset.cardImageMode='single';w.ElastycCatalogGallery.refresh(host);assert.equal(chain(),'auto');assert.equal(media.dataset.wfActiveImage,'two','switching mode preserves the viewed image');
 catalog.classList.replace('wf-catalog','wf-detail');w.ElastycCatalogGallery.refresh(host);assert.equal(chain(),'contain','detail galleries retain their photo navigation');
 w.ElastycCatalogGallery.destroy(host);dom.window.close();checked++;
 const a=structuredClone(prior),b=structuredClone(released);a.styles=a.styles.filter(s=>s.name!==style.name);b.styles=b.styles.filter(s=>s.name!==style.name);assert.deepEqual(a,b,'only the shared gallery style changed');
}
console.log('PASS '+checked+' actual distributed components: inactive/unready scroll chaining, uncanceled touch, active/detail isolation and preserved image selection; all scripts unchanged.');
