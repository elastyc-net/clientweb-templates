// Exercise the distributed bar with the actual distributed catalog controller.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const definition=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/product-catalog/2.8.4/components/product-list.json'),'utf8'));
let html=definition.htmlContent.replace(/\{\{setting:([^}]+)\}\}/g,(_,key)=>String(definition.settingsDefaults[key]??definition.settingsSchema.properties[key]?.default??''));
const dom=new JSDOM('<header data-wf-header></header><main><div class="wf-instance" data-wf-component="product-list" data-wf-instance="test-catalog">'+html+'</div></main>',{url:'https://catalog.test/itisoni',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,d=w.document,host=d.querySelector('.wf-instance'),root=d.querySelector('.wf-catalog'),heading=root.querySelector('.wf-catalog__header'),title=root.querySelector('[data-wf-catalog-title]'),toggle=root.querySelector('[data-wf-filters-toggle]'),siteHeader=d.querySelector('header[data-wf-header]');
let width=1440,scroll=0,headingBottom=180,catalogBottom=2400,siteBottom=0,frames=[];
const rect=(top,bottom,wide=width)=>({top,bottom,width:wide,height:bottom-top,left:0,right:wide,x:0,y:top});
Object.defineProperty(w,'innerWidth',{get:()=>width});Object.defineProperty(w,'scrollY',{get:()=>scroll});
w.scrollTo=(_x,y)=>{scroll=y;};w.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};
w.matchMedia=()=>({matches:width<=960,addEventListener(){},addListener(){}});
root.getBoundingClientRect=()=>rect(headingBottom-180,catalogBottom);
heading.getBoundingClientRect=()=>rect(headingBottom-180,headingBottom);
siteHeader.getBoundingClientRect=()=>rect(0,siteBottom);
toggle.getBoundingClientRect=()=>rect(0,44,102);
host.dataset.wfInitialData=Buffer.from(JSON.stringify({items:[],total:0,page:1,limit:24,filters:{ordered:[{kind:'attribute',name:'Boja',label:'Boja',values:[{value:'Bela',count:1}]}]}})).toString('base64url');
host.dataset.wfProviderInput=Buffer.from(JSON.stringify({category:'Itisoni'})).toString('base64url');
root.dataset.layout='grid';title.textContent='Itisoni';
w.eval(definition.scripts.find(s=>s.name==='products.js').content);
const script=definition.scripts.find(s=>s.name==='mobile-filter-bar.js').content;
w.eval(script);
const bar=root.querySelector('.wf-catalog__mobile-filter-bar');
async function flush(){for(let i=0;i<5;i++){await Promise.resolve();const pending=frames;frames=[];pending.forEach(fn=>fn());}}
async function resize(value){width=value;w.dispatchEvent(new w.Event('resize'));await flush();}
async function move(bottom=headingBottom){headingBottom=bottom;w.dispatchEvent(new w.Event('scroll'));await flush();}
(async()=>{
 await flush();assert.equal(bar.hidden,true,'desktop has no compact bar');
 await resize(390);assert.equal(bar.hidden,true,'initial mobile controls remain in their original header');
 scroll=650;await move(-80);
 assert.equal(bar.hidden,false);assert.equal(toggle.parentNode,bar,'reuse the original toggle with its real event handlers');
 assert.equal(root.querySelectorAll('[data-wf-filters-toggle]').length,1,'no duplicate button or filter controller');
 assert.equal(bar.textContent.trim(),'ItisoniFilteri','only category and filter control, no product count');
 assert.equal(root.querySelector('.wf-catalog__filter-toggle-placeholder').hidden,false,'reserve the original header geometry');
 const checkbox=root.querySelector('.wf-catalog__filter input[type="checkbox"]');checkbox.checked=true;
 toggle.click();await flush();assert.equal(root.dataset.filtersOpen,'true');
 assert.equal(root.querySelector('[data-wf-filters]').getAttribute('role'),'dialog','existing modal opens');
 scroll=0;await move(400);assert.equal(toggle.parentNode,bar,'body scroll locking cannot move the modal trigger');
 headingBottom=-80;root.querySelector('.wf-catalog__filters-close').click();await flush();
 assert.equal(scroll,650,'closing restores the same page position');assert.equal(d.activeElement,toggle,'focus returns to the same visible trigger');assert.equal(checkbox.checked,true,'filter values survive opening/closing');
 for(const layout of ['list','gallery-card']){root.dataset.layout=layout;await flush();assert.equal(bar.hidden,true);assert.equal(toggle.parentNode,heading);}
 root.dataset.layout='';await flush();assert.equal(bar.hidden,false,'unspecified layout uses the standard grid');
 root.dataset.layout='grid';await flush();assert.equal(bar.hidden,false);
 title.textContent='Tepisi';await flush();assert.equal(bar.querySelector('span').textContent,'Tepisi','category title stays synchronized');
 siteHeader.style.position='sticky';siteBottom=64;await move(50);assert.equal(bar.hidden,false);assert.equal(bar.style.getPropertyValue('--wf-catalog-filter-bar-top'),'64px','respect the visible sticky site header');
 await move(140);assert.equal(bar.hidden,true,'restore full controls when scrolling back');
 await move(-80);catalogBottom=90;await move();assert.equal(bar.hidden,true,'do not float past the end of this catalog');catalogBottom=2400;
 root.dataset.displayMode='selection';await flush();assert.equal(bar.hidden,true,'featured selections have no filter bar');root.dataset.displayMode='catalog';await flush();
 await resize(1440);assert.equal(bar.hidden,true);assert.equal(toggle.parentNode,heading,'desktop restores the original DOM location');
 w.eval(script);assert.equal(root.querySelectorAll('.wf-catalog__mobile-filter-bar').length,1,'hydration is idempotent');
 dom.window.close();console.log('PASS distributed mobile filter bar: grid-only visibility, same modal/focus/scroll, category updates, sticky header, layout/viewport changes and catalog bounds.');
})().catch(error=>{dom.window.close();console.error(error);process.exitCode=1;});
