(function(global){
'use strict';
if(global.ElastycDetailPresentation)return;
var mounted=new WeakSet();
function mount(host,item){
 var root=host.querySelector('.wf-detail');if(!root||mounted.has(host))return;mounted.add(host);
 var options=item['variant-options']||[],photos=root.dataset.galleryThumbnails||'Dodatne fotografije',decor=new Set(options.map(function(o){return o['original-url'];}).filter(Boolean));
 root.querySelectorAll('.wf-gallery__thumbs').forEach(function(rail){var buttons=Array.from(rail.querySelectorAll('button[data-wf-image-id]'));buttons.forEach(function(b){var image=(item.gallery||[]).find(function(i){return i.id===b.dataset.wfImageId;}),option=options.find(function(o){return 'decor-'+o.id===b.dataset.wfImageId;}),url=image&&(image['original-url']||image.url)||option&&option['original-url'];if(photos==='Dodatne fotografije'&&decor.has(url))b.hidden=true;});rail.hidden=photos==='Isključeno'||!buttons.some(function(b){return !b.hidden;});});
 var mode=root.dataset.variantPicker||'Automatski',panel=root.querySelector('.wf-detail-choice'),picker=null;
 function rows(){return Array.from(root.querySelectorAll('.wf-detail-options [role="listitem"]'));}
 function choose(index){var b=rows()[index]?.querySelector('.wf-detail-option__select');if(b)b.click();}
 if(panel&&mode!=='Automatski'){
  var old=panel.querySelector('.wf-detail-choice__picker');if(old)old.classList.add('wf-detail-choice__picker--legacy');
  if(mode!=='Isključeno'){
   picker=document.createElement('div');picker.className='wf-detail-choice__picker';
   if(mode==='Izbor'){
    var select=document.createElement('select');select.setAttribute('aria-label','Varijanta');options.forEach(function(o,index){select.append(new Option(o.label,String(index)));});select.addEventListener('change',function(){choose(Number(select.value));});picker.append(select);
   }else options.forEach(function(o,index){var b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');b.type='button';b.className='wf-detail-choice__thumb';b.setAttribute('aria-label','Izaberi varijantu '+o.label);img.src=o['image-url'];img.alt='';img.loading='lazy';label.textContent=o.label;b.append(img,label);b.addEventListener('click',function(){choose(index);});picker.append(b);});
   panel.querySelector('h2').after(picker);
  }
 }
 var observer=null;
 function update(){
  if(!global.document||!root.isConnected){if(observer)observer.disconnect();return;}
  root.querySelectorAll('.wf-detail-option__controls').forEach(function(controls){var qty=controls.querySelector('.wf-shop-qty');if(!qty)return;var label=qty.closest('.wf-detail-option__quantity');if(!label){label=document.createElement('label');label.className='wf-detail-option__quantity';var text=document.createElement('span');text.textContent='Količina';qty.before(label);label.append(text,qty);}if(label.hidden!==qty.hidden)label.hidden=qty.hidden;});
  if(picker){var selected=rows().findIndex(function(r){return r.dataset.selected==='true';}),select=picker.querySelector('select');if(select)select.value=String(Math.max(0,selected));picker.querySelectorAll('button').forEach(function(b,index){var value=index===selected?'true':'false';if(b.getAttribute('aria-pressed')!==value)b.setAttribute('aria-pressed',value);});}
 }
 update();observer=new MutationObserver(update);observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
}
global.ElastycDetailPresentation={mount:mount};
})(window);
