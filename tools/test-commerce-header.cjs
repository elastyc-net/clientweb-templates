const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const definition=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/webfront-commerce/1.4.8/components/commerce-shell.json'),'utf8'));
const runtime=definition.scripts.find(s=>s.name==='commerce.js').content;
const html=definition.htmlContent.replace(/\{\{setting:favorites-url\}\}/g,'/favoriti').replace(/\{\{setting:cart-url\}\}/g,'/korpa');
const paths={cart:'/korpa',favorites:'/favoriti',account:'/nalog',product:'/proizvod',catalog:'/katalog',checkout:'/porudzbina',request:'/upit'};
const tick=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setTimeout(r,0));};
async function fixture(guest){
 const state={view:'catalog',revision:0,lines:[],favorites:[],cartCount:0,favoriteCount:0,favoritesEnabled:true,authenticated:false,mergeAvailable:false,preview:false,paths,customer:{contact:{},addresses:[]},deliveryOptions:[],pickupOptions:[],paymentOptions:[]};
 const bootstrap=Buffer.from(JSON.stringify({version:1,siteKey:'header-test',channel:'candidate',authenticated:false,retentionDays:30,state})).toString('base64url');
 const d=new JSDOM(html+'<div data-wf-commerce-url="/api?channel=candidate"'+(guest?' data-wf-commerce-bootstrap="'+bootstrap+'"':'')+'></div><div class="wf-instance"><section class="wf-catalog" data-commerce-enabled="true" data-list-cart-enabled="true"><article class="wf-product" data-wf-item-id="A"></article></section></div>',{url:'https://shop.test/katalog',runScripts:'outside-only',pretendToBeVisual:true}),w=d.window;
 w.TextEncoder=TextEncoder;w.matchMedia=()=>({matches:false,addEventListener(){}});w.BroadcastChannel=class{postMessage(){}};
 w.fetch=async(url,options={})=>{const body=options.body?JSON.parse(options.body):null,op=body?body.action:new URL(url).searchParams.get('operation');if(op==='favorite'){state.favorites=body.selected?[{productId:'A'}]:[];state.favoriteCount=state.favorites.length;state.revision++;}if(op==='add'){state.cartCount++;state.revision++;}return{ok:true,status:200,json:async()=>({ok:true,csrf:'x'.repeat(64),state:structuredClone(state)})};};
 const doc=w.document,fav=doc.querySelector('[data-wf-favorites-link]'),cart=doc.querySelector('[data-wf-cart-link]'),cartCount=cart.querySelector('[data-wf-cart-count]');
 assert(fav.hidden&&cartCount.hidden&&!cart.hidden,'immutable markup has no zero flash and preserves ordering entry');
 w.eval(runtime);doc.dispatchEvent(new w.Event('DOMContentLoaded'));await tick();
 const host=doc.querySelector('.wf-instance');w.ElastycCommerce.mount(host,[{id:'A',name:'Itison',variants:[],'variant-count':0,unit:'KOM','commerce-known':true,'ordering-mode':'Dozvoljeno','stock-known':true,stock:10,'price-known':true,price:100,currency:'RSD'}]);await tick();
 return {d,w,doc,host,state,fav,cart,cartCount};
}
(async()=>{
 for(const guest of [false,true]){
  const f=await fixture(guest);try{
   assert(f.fav.hidden&&f.cartCount.hidden&&!f.cart.hidden,'empty state hides whole favorites link and only cart badge');
   let heart=f.host.querySelector('.wf-shop-heart');assert(heart,'product favorite remains available');heart.click();await tick();
   assert(!f.fav.hidden,'first real favorite reveals header link');assert.equal(f.fav.querySelector('span').textContent,'1');assert.equal(f.fav.getAttribute('aria-label'),'Favoriti, broj stavki: 1');
   f.host.querySelector('.wf-shop-heart').click();await tick();assert(f.fav.hidden,'removing the last favorite hides the header link again');
   f.host.querySelector('button.wf-shop-btn').click();await tick();assert(!f.cartCount.hidden&&!f.cart.hidden);assert.equal(f.cartCount.textContent,'1','actual add mutation updates shared header');
   if(!guest){
    f.state.cartCount=12;f.state.favoriteCount=105;await f.w.ElastycCommerce.authChanged(false);await tick();assert.equal(f.cartCount.textContent,'12');assert.equal(f.fav.querySelector('span').textContent,'99+');assert.equal(f.fav.getAttribute('aria-label'),'Favoriti, broj stavki: 105');
    f.state.cartCount=0;f.state.favoriteCount=0;const pending=f.w.ElastycCommerce.authChanged(false);assert(f.cartCount.hidden&&f.fav.hidden,'auth transition clears previous user counters immediately');await pending;await tick();assert(f.cartCount.hidden&&f.fav.hidden&&!f.cart.hidden);
    f.state.favoriteCount=2;f.state.favoritesEnabled=false;await f.w.ElastycCommerce.authChanged(false);await tick();assert(f.fav.hidden,'disabled favorites cannot be exposed by a positive count');
   }
  }finally{f.d.window.close();}
 }
 const cat=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/product-catalog/2.8.5/components/product-list.json'),'utf8'));
 assert.equal(cat.scripts.find(s=>s.name==='commerce.js').content,runtime,'catalog and header use the exact same runtime');
 console.log('PASS distributed header: zero initial state, server/guest first and last favorite, actual cart add, 12/99+ and exact accessible count, auth transition and capability.');
})().catch(e=>{console.error(e);process.exitCode=1;});
