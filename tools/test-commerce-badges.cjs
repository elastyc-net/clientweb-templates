const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const shell=JSON.parse(fs.readFileSync(path.join(root,'packages/webfront-commerce/1.4.7/components/commerce-shell.json')));
const script=shell.scripts.find(s=>s.name==='commerce.js').content;
for(const packagePath of ['webfront-commerce/1.4.7','product-catalog/2.8.2']){
  const folder=path.join(root,'packages',packagePath,'components');
  for(const file of fs.readdirSync(folder)){
    const definition=JSON.parse(fs.readFileSync(path.join(folder,file)));
    const shared=definition.scripts?.find(s=>s.name==='commerce.js');
    if(shared)assert.equal(shared.content,script,'Every component may initialize the same shared counter runtime');
  }
}
const paths={catalog:'/katalog',product:'/proizvod',cart:'/korpa',checkout:'/porudzbina',favorites:'/favoriti',request:'/upit',account:'/nalog'};
let server={revision:0,lines:[],favorites:[],cartCount:0,favoriteCount:0,favoritesEnabled:true,guestCheckout:false,authenticated:false,mergeAvailable:false,paths,customer:{contact:{},addresses:[]}};
const html=shell.htmlContent.replaceAll('{{setting:favorites-url}}','/favoriti').replaceAll('{{setting:cart-url}}','/korpa');
const dom=new JSDOM('<div data-wf-commerce-url="/page.php?wf_action=commerce">'+html+'</div><span data-wf-favorites-count hidden>0</span>',{url:'https://shop.example/katalog',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
const badges=()=>[...w.document.querySelectorAll('[data-wf-cart-count],[data-wf-favorite-count],[data-wf-favorites-count]')];
const settled=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setTimeout(r,0));};
let delayNext=false,releaseRead;
w.matchMedia=()=>({matches:false,addEventListener(){}});
w.BroadcastChannel=class{constructor(){w.counterChannel=this;}postMessage(){}};
w.fetch=async()=>{
  const payload={ok:true,csrf:'a'.repeat(64),state:structuredClone(server)};
  const response={ok:true,status:200,json:async()=>payload};
  if(delayNext){delayNext=false;return new Promise(resolve=>{releaseRead=()=>resolve(response);});}
  return response;
};
async function refresh(){server.revision++;w.counterChannel.onmessage({data:'refresh'});await settled();}
(async()=>{
  try{
    assert(badges().every(e=>e.hidden),'Zero badges start hidden before JavaScript or a response');
    w.eval(script);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));await settled();
    assert(badges().every(e=>e.hidden),'An empty confirmed cart/favorite list has no badge');
    assert([...w.document.querySelectorAll('.wf-shop-shell a')].every(e=>!e.hidden),'Empty badges do not remove the cart or favorites icons');
    server.cartCount=2;server.favoriteCount=1;await refresh();
    assert.equal(w.document.querySelector('[data-wf-cart-count]').textContent,'2');
    assert(badges().every(e=>!e.hidden),'Positive server counts reveal all supported badge forms');
    server.cartCount=0;server.favoriteCount=0;await refresh();
    assert(badges().every(e=>e.hidden),'Removing the last item hides the entire badge again');
    delete server.cartCount;delete server.favoriteCount;server.lines=[{}];server.favorites=[{}];await refresh();
    assert(badges().every(e=>!e.hidden&&e.textContent==='1'),'Older complete states retain their line/favorite-count fallback');
    server.cartCount=120;server.favoriteCount=15;await refresh();
    assert.equal(w.document.querySelector('[data-wf-cart-count]').textContent,'120','Larger counts retain their actual value');
    server.lines=[];server.favorites=[];server.cartCount=0;server.favoriteCount=0;delayNext=true;
    const switching=w.ElastycCommerce.authChanged(false);
    assert(badges().every(e=>e.hidden),'An account change hides old counts synchronously while its read is pending');
    await settled();releaseRead();await switching;await settled();
    assert(badges().every(e=>e.hidden),'The next empty identity does not restore a zero circle');
    console.log('PASS shared packaged badges: initial empty, positive, removal, legacy counts, large counts and identity refresh.');
  }finally{dom.window.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
