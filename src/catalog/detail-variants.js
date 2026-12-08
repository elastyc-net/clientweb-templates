(function(global){
'use strict';
if(global.ElastycDetailVariants)return;
var widgets=new WeakMap(),placeholder='/commonAssets/Images/coming_soon_transparent.png';
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function control(text,action,cls){var b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b;}
function money(v,c){return new Intl.NumberFormat('sr-RS',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v)||0)+' '+(c||'RSD');}
function mount(host,item,api){
 var root=host.querySelector('.wf-detail'),options=item['variant-options'];if(!root||!Array.isArray(options)||!options.length)return;
 var widget=widgets.get(host);
 if(widget&&widget.id===item.id){widget.api=api||widget.api;widget.refresh();return;}
 if(widget)widget.destroy();
 root.dataset.hasVariantOptions='true';
 var summary=root.querySelector('.wf-detail__summary'),mode=root.dataset.variantDisplay||'Izbor',selected=options[0],offers=new Map(),generation=null,readStatus='idle',dead=false,apiCurrent=api;
 var panel=el('section','wf-detail-choice'),heading=el('h2','','Odabrana varijanta'),picker=el('div','wf-detail-choice__picker'),feedback=el('p','wf-detail-choice__feedback'),selectedHost=el('div','wf-detail-choice__selected');
 panel.setAttribute('aria-label','Izbor varijante');feedback.setAttribute('role','status');panel.append(heading,picker,selectedHost,feedback);
 var name=summary.querySelector('[data-wf-name]');if(name)name.after(panel);else summary.prepend(panel);
 var section=root.querySelector('[data-wf-variant-options]');if(!section){section=el('section','wf-detail-options');section.setAttribute('data-wf-variant-options','');root.querySelector('.wf-detail__layout').after(section);}
 section.replaceChildren(el('h2','','Sve varijante'));var list=el('div','wf-detail-options__list');list.setAttribute('role','list');section.appendChild(list);
 section.hidden=mode==='Sličice'||mode==='Izbor';picker.hidden=mode==='Lista';
 var cards=[],thumbs=[];
 function currentApi(){return widget?widget.api:apiCurrent;}
 function photo(option){if(global.ElastycCatalogGallery)global.ElastycCatalogGallery.selectOriginal(host,option['original-url']);}
 function select(option,changePhoto){selected=option;selectedHost.replaceChildren(makeCard(option,true));mark();if(changePhoto)photo(option);}
 function mark(){var input=picker.querySelector('select');if(input)input.value=selected.id;cards.forEach(function(c){c.node.dataset.selected=c.option.id===selected.id?'true':'false';c.select.setAttribute('aria-pressed',c.option.id===selected.id?'true':'false');});thumbs.forEach(function(t){t.node.setAttribute('aria-pressed',t.option.id===selected.id?'true':'false');});}
 function stockText(row){if(!row||!row.stockKnown)return 'Dostupnost na upit';if(Number(row.stock)<=0)return 'Nema na stanju';return root.dataset.stockDisplay==='quantity'?'Na stanju: '+new Intl.NumberFormat('sr-RS',{maximumFractionDigits:3}).format(row.stock)+(row.unit?' '+row.unit:''):'Na stanju';}
 function makeCard(option,compact){
  var line=el('div',compact?'wf-detail-option wf-detail-option--selected':'wf-detail-option'),info=el('div','wf-detail-option__info'),selectButton=control('',function(){select(option,true);},'wf-detail-option__select'),img=el('img'),title=el(compact?'h3':'span','wf-detail-option__name',option.label);
  img.src=option['image-url']||placeholder;img.alt='';img.loading='lazy';selectButton.append(img);selectButton.setAttribute('aria-label','Izaberi varijantu '+option.label);info.append(title);if(option.description)info.append(el('p','wf-detail-option__description',option.description));
  info.append(el('p','wf-detail-option__sku',option.sku?'Šifra: '+option.sku:'Šifra: —'));
  var price=el('strong','wf-detail-option__price'),stock=el('p','wf-detail-option__stock'),controls=el('div','wf-detail-option__controls'),qty=el('input','wf-shop-qty'),main=control('',function(){
   var a=currentApi(),row=offers.get(option['variant-id']);if(!a||!a.ready||main.disabled||!qty.reportValidity())return;
   if(row&&row.eligible){var data={productId:item.id,variantId:row.variantId,quantity:qty.value};if(a.actionFor({'ordering-mode':row.orderingMode,'stock-known':row.stockKnown,stock:row.stock},qty.value)==='inquiry'){global.location.assign(a.url(a.paths.request,data));return;}main.disabled=true;a.add(data).then(function(){notice.textContent='Dodato u korpu.';}).catch(function(error){notice.textContent=error.message;}).finally(update);}
   else if(!option['variant-id']&&!(item.variants||[]).length){global.location.assign(a.url(a.paths.request,{productId:item.id,quantity:qty.value,note:'Dekor: '+option.label+(option.sku?' · Šifra: '+option.sku:'')}));}
  },'wf-shop-btn'),notice=el('p','wf-detail-option__notice');
  notice.setAttribute('role','status');qty.type='number';qty.min='0.001';qty.max='100000';qty.step='0.001';qty.value='1';qty.inputMode='decimal';qty.setAttribute('aria-label','Količina — '+option.label);qty.addEventListener('input',update);
  info.append(price,stock);controls.append(qty,main);line.append(selectButton,info,controls,notice);if(!compact){line.addEventListener("click",function(e){if(!e.target.closest("button,input,a,select"))select(option,true);});line.setAttribute('role','listitem');cards.push({option:option,node:line,select:selectButton});var show=control('Prikaži fotografiju',function(){select(option,true);root.querySelector('[data-wf-gallery]').scrollIntoView({behavior:global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});},'wf-detail-option__photo');show.hidden=!option['original-url'];controls.append(show);}
  function update(){var a=currentApi(),row=offers.get(option['variant-id']),action=row&&a?a.actionFor({'ordering-mode':row.orderingMode,'stock-known':row.stockKnown,stock:row.stock},qty.value):'unknown';price.textContent=row&&row.priceKnown?money(row.unitPrice,row.currency)+(row.unit?' / '+row.unit:''):'Cena na upit';price.hidden=root.dataset.showPrice==='false';stock.textContent=stockText(row);stock.hidden=root.dataset.showStock==='false';stock.dataset.state=!row||!row.stockKnown?'unknown':Number(row.stock)>0?'available':'empty';
   var decorInquiry=!option['variant-id']&&!(item.variants||[]).length;main.textContent=decorInquiry||action==='inquiry'?'Pošalji upit':action==='buy'?'Dodaj u korpu':'Trenutno nedostupno';main.disabled=!a||!a.ready||!decorInquiry&&(!row||!row.eligible||action!=='inquiry'&&(action!=='buy'||!row.priceKnown));main.setAttribute('aria-label',main.textContent+' — '+option.label);controls.hidden=root.dataset.commerceEnabled!=='true';qty.hidden=main.disabled;}
  line._wfUpdate=update;update();return line;
 }
 options.forEach(function(option){var b=control('',function(){select(option,true);},'wf-detail-choice__thumb'),img=el('img'),label=el('span','',option.label);img.src=option['image-url']||placeholder;img.alt='';img.loading='lazy';b.append(img,label);b.setAttribute('aria-label','Izaberi varijantu '+option.label);picker.append(b);thumbs.push({node:b,option:option});list.append(makeCard(option,false));});
 if(mode==='Izbor'){picker.replaceChildren();var input=el('select');input.setAttribute('aria-label','Varijanta');options.forEach(function(o){input.append(new Option(o.label,o.id));});input.addEventListener('change',function(){select(options.find(function(o){return o.id===input.value;}),true);});picker.append(input);}
 function galleryChanged(event){var matches=options.filter(function(o){return o['original-url']&&o['original-url']===event.detail.originalUrl;});if(matches.length&&!matches.some(function(o){return o.id===selected.id;}))select(matches[0],false);}
 host.addEventListener('wf-gallery-change',galleryChanged);
 widget={id:item.id,api:apiCurrent,refresh:function(){
  if(dead)return;var a=currentApi();if(a&&a.ready&&generation!==a.generation)offers.clear();root.querySelectorAll('.wf-detail-option').forEach(function(c){if(c._wfUpdate)c._wfUpdate();});
  if(!a||!a.ready||!options.some(function(o){return !!o['variant-id'];}))return;
  if(generation===a.generation)return;generation=a.generation;offers.clear();readStatus='loading';feedback.textContent='Provera cena i dostupnosti…';var expected=generation;
  a.read().then(function(rows){if(dead||expected!==generation)return;offers=new Map(rows.map(function(r){return [r.variantId,r];}));readStatus='ready';feedback.textContent='';widget.refresh();}).catch(function(error){if(dead||expected!==generation)return;readStatus='error';feedback.replaceChildren(document.createTextNode('Provera dostupnosti trenutno nije uspela. '));feedback.append(control('Pokušaj ponovo',function(){generation=null;widget.refresh();},'wf-detail-option__photo'));widget.refresh();});
 },destroy:function(){dead=true;host.removeEventListener('wf-gallery-change',galleryChanged);panel.remove();section.remove();}};widgets.set(host,widget);select(selected,true);widget.refresh();
 var chosen=new URLSearchParams(global.location.search).get('image');if(chosen&&global.ElastycCatalogGallery)global.ElastycCatalogGallery.selectId(host,chosen);
}
global.ElastycDetailVariants={mount:mount};
})(window);
