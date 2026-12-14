// Distributed runtime, synthetic responses; no real Siteverify or business submission.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const c=JSON.parse(fs.readFileSync(path.join(__dirname,'../packages/webfront-commerce/1.4.9/components/commerce-request.json'),'utf8'));
const tick=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setTimeout(r,0));};
(async()=>{
 const dom=new JSDOM('<style>'+c.styles.find(s=>s.name==='commerce.css').content+'</style><div data-wf-commerce-url="/page.php?wf_action=commerce"></div><section class="wf-shop"><div data-wf-shop-view="request"></div></section>',{url:'https://forms.example.invalid/upit?productId=P1&quantity=1',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,root=w.document.querySelector('[data-wf-shop-view]'),calls=[],widgets=[];let pending,resets=0;
 const state={view:'inquiry',revision:0,lines:[],favorites:[],cartCount:0,favoriteCount:0,favoritesEnabled:true,guestCheckout:true,authenticated:false,preview:false,mergeAvailable:false,paths:{request:'/upit',account:'/nalog',cart:'/korpa',favorites:'/favoriti'},customer:{contact:{},addresses:[]},deliveryOptions:[],pickupOptions:[],paymentOptions:[],protection:{provider:'turnstile',siteKey:'local-fixture'}};
 try{
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.fetch=(url,options={})=>{calls.push(options);return new Promise(resolve=>{pending=()=>resolve({ok:true,status:200,json:async()=>({ok:true,csrf:'a'.repeat(64),state:structuredClone(state)})});});};
  const common=process.env.PUBLIC_FORM_COMMON||path.resolve(__dirname,'../../common');
  w.eval(fs.readFileSync(path.join(common,'intl-tel-input/dist/js/intlTelInputWithUtils.min.js'),'utf8')+';window.intlTelInput=intlTelInput;');
  w.turnstile={render(target,options){const response=w.document.createElement('input');response.type='hidden';response.name='cf-turnstile-response';target.append(response);widgets.push({target,options,response});return 1;},reset(){resets++;widgets[0].response.value='';},remove(){}};
  w.eval(c.scripts.find(s=>s.name==='commerce.js').content);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));await tick();
  assert(!root.querySelector('form')&&root.getAttribute('aria-busy')==='true'&&root.querySelector('.wf-form-state-skeleton'));
  pending();await tick();const form=root.querySelector('form');assert(form.hasAttribute('data-wf-form-preparing')&&!root.querySelector('.iti'));
  w.document.querySelector('link[href*="intlTelInput"]').dispatchEvent(new w.Event('load'));await tick();
  assert.equal(root.querySelector('form'),form);assert(!form.hasAttribute('data-wf-form-preparing')&&root.querySelector('.iti'));
  assert.equal(widgets.length,1);assert.equal(widgets[0].options.appearance,'always');
  const status=form.querySelector('[data-wf-protection-status]'),send=form.querySelector('button[type=submit]');
  assert.equal(status.dataset.wfProtectionStatus,'pending');assert(send.disabled&&!status.hidden);
  widgets[0].response.value='local-token';widgets[0].options.callback('local-token');
  assert.equal(status.dataset.wfProtectionStatus,'verified');assert.equal(status.textContent,'Zaštita je potvrđena.');assert(!status.hidden&&!send.disabled);
  form.elements.firstName.value='Ana';form.elements.lastName.value='Pavlović';form.elements.email.value='ana@example.invalid';form.elements.firstName.focus();
  const input=form.elements.firstName;w.ElastycCommerce.scan();await tick();assert.equal(root.querySelector('form'),form);assert.equal(w.document.activeElement,input);assert.equal(input.value,'Ana');
  widgets[0].options['expired-callback']();assert(send.disabled&&status.dataset.wfProtectionStatus!=='verified');
  widgets[0].options['error-callback']('110200');assert.equal(status.dataset.wfProtectionStatus,'error');
  Array.from(form.querySelectorAll('button')).find(b=>b.textContent==='Ponovi proveru').click();assert.equal(resets,1);assert.equal(form.elements.firstName.value,'Ana');
  assert(calls.every(o=>!o.method||o.method==='GET'));assert.equal(form.elements.phone.value,'');assert.equal(form.elements.phone.placeholder,'');
  console.log('PASS distributed form: deferred CSS/data, stable fields, visible protection states, focus, retry and no business writes');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
