(function(global){
'use strict';
if(global.ElastycCatalogGallery)return;
var mounted=new WeakMap(),placeholder='/commonAssets/Images/coming_soon_transparent.png';
function node(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(cls,label,text){var b=node('button',cls,text);b.type='button';b.setAttribute('aria-label',label);return b;}
function images(item){return Array.isArray(item.gallery)&&item.gallery.length?item.gallery.slice(0,item._detailGallery?112:12):[{id:'cover',url:item['image-url']||placeholder,'original-url':item['image-url']||placeholder,alt:item.name||''}];}
function create(item,href){
 var media=node('div','wf-product__media wf-gallery');media.setAttribute('data-wf-gallery','');media.setAttribute('role','group');media.setAttribute('aria-label','Fotografije: '+(item.name||''));
 var viewport=node('div','wf-gallery__viewport'),track=node('div','wf-gallery__track');track.setAttribute('data-wf-gallery-track','');track.tabIndex=0;
 var list=images(item);list.forEach(function(image,index){
  var slide=node(href?'a':'div','wf-gallery__slide'),img=node('img');if(href)slide.href=href;slide.setAttribute('aria-label',(item.name||item.id||'Proizvod')+' — detaljan prikaz, fotografija '+(index+1)+' od '+list.length);slide.dataset.wfImageId=image.id;img.alt=image.alt||item.name||'';img.decoding='async';img.loading='lazy';if(index===0)img.src=image['original-url']||image.url;else img.dataset.wfSrc=image['original-url']||image.url;slide.appendChild(img);track.appendChild(slide);
 });
 viewport.appendChild(track);viewport.appendChild(button('wf-gallery__arrow wf-gallery__arrow--prev','Prethodna fotografija','‹'));viewport.appendChild(button('wf-gallery__arrow wf-gallery__arrow--next','Sledeća fotografija','›'));var counter=node('span','wf-gallery__counter','1 / '+list.length);counter.setAttribute('aria-live','polite');counter.setAttribute('aria-atomic','true');viewport.appendChild(counter);media.appendChild(viewport);
 var thumbs=node('div','wf-gallery__thumbs');thumbs.setAttribute('aria-label','Izbor fotografije');list.forEach(function(image,index){var b=button('wf-gallery__thumb','Prikaži fotografiju '+(index+1)+' od '+list.length),img=node('img');b.dataset.wfImageId=image.id;if(index===0)b.setAttribute('aria-current','true');img.src=image.url;img.alt='';img.loading='lazy';img.decoding='async';b.appendChild(img);thumbs.appendChild(b);});media.appendChild(thumbs);return media;
}
function bind(media,item,root){
 if(media.dataset.wfGalleryReady==='true')return null;
 media.dataset.wfGalleryReady='true';var list=images(item),track=media.querySelector('[data-wf-gallery-track]'),thumbs=media.querySelector('.wf-gallery__thumbs'),previous=media.querySelector('.wf-gallery__arrow--prev'),next=media.querySelector('.wf-gallery__arrow--next'),counter=media.querySelector('.wf-gallery__counter');
 if(!track||!thumbs)return null;
 var notified='',index=0,frame=0,dead=false,drag=null,suppressUntil=0,observer=null,failed=new Set();
 function enabled(){if(root.classList.contains('wf-detail'))return true;return root.dataset.cardImageMode==='gallery'||root.dataset.cardImageMode!=='single'&&root.dataset.layout==='gallery-card';}
 function reduced(){return global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches;}
 function visibleList(){return list.filter(function(image){return !failed.has(image.id);});}
 function slides(){return Array.from(track.querySelectorAll('.wf-gallery__slide')).filter(function(s){return !s.hidden;});}
 function load(img,image,original){if(!img)return;var target=image['original-url']||image.url;img.removeAttribute('data-wf-src');if(img.getAttribute('src')!==target)img.src=target;}
 function update(){
  var current=visibleList();if(!current.length)return;index=Math.max(0,Math.min(index,current.length-1));media.dataset.wfActiveImage=current[index].id;media.dataset.wfGalleryEnabled=enabled()?'true':'false';media.dataset.wfGalleryMultiple=current.length>1?'true':'false';track.tabIndex=enabled()?0:-1;
  if(notified!==current[index].id){notified=current[index].id;media.dispatchEvent(new CustomEvent('wf-gallery-change',{bubbles:true,detail:{id:notified,originalUrl:current[index]['original-url']||current[index].url}}));}previous.disabled=index===0;next.disabled=index===current.length-1;counter.textContent=(index+1)+' / '+current.length;
  slides().forEach(function(slide,i){slide.tabIndex=i===index?0:-1;if(Math.abs(i-index)<=1)load(slide.querySelector('img'),current[i],false);});
  thumbs.querySelectorAll('button').forEach(function(b){var active=b.dataset.wfImageId===current[index].id;b.setAttribute('aria-current',active?'true':'false');if(active&&thumbs.clientWidth){var left=b.offsetLeft-thumbs.offsetLeft;if(left<thumbs.scrollLeft)thumbs.scrollLeft=left;else if(left+b.offsetWidth>thumbs.scrollLeft+thumbs.clientWidth)thumbs.scrollLeft=left+b.offsetWidth-thumbs.clientWidth;}});
 }
 function select(value,smooth){var current=visibleList();index=Math.max(0,Math.min(value,current.length-1));update();var x=index*track.clientWidth;if(track.scrollTo)track.scrollTo({left:x,behavior:smooth&&!reduced()?'smooth':'auto'});else track.scrollLeft=x;}
 function onScroll(){if(frame)return;frame=global.requestAnimationFrame(function(){frame=0;if(dead||!track.clientWidth)return;index=Math.round(track.scrollLeft/track.clientWidth);update();});}
 function onError(event){var img=event.target;if(img.tagName!=='IMG')return;var owner=img.closest('[data-wf-image-id]');if(!owner)return;var image=list.find(function(i){return i.id===owner.dataset.wfImageId;});if(!image)return;if(image.url===placeholder){img.hidden=true;return;}if(img.dataset.wfOriginalTried!=='true'&&image['original-url']!==img.getAttribute('src')){img.dataset.wfOriginalTried='true';load(img,image,true);return;}
  failed.add(image.id);media.querySelectorAll('[data-wf-image-id]').forEach(function(n){if(n.dataset.wfImageId===image.id)n.hidden=true;});if(!visibleList().length){failed.delete(image.id);image.url=image['original-url']=placeholder;media.querySelectorAll('[data-wf-image-id]').forEach(function(n){if(n.dataset.wfImageId===image.id){n.hidden=false;var p=n.querySelector('img');p.onerror=null;p.src=placeholder;}});}select(index,false);
 }
 function onKey(event){if(!enabled()||event.target.closest('.wf-gallery__thumbs'))return;var value=event.key==='ArrowRight'?index+1:event.key==='ArrowLeft'?index-1:event.key==='Home'?0:event.key==='End'?visibleList().length-1:null;if(value!==null){event.preventDefault();select(value,true);}}
 previous.addEventListener('click',function(){select(index-1,true);});next.addEventListener('click',function(){select(index+1,true);});thumbs.addEventListener('click',function(e){var b=e.target.closest('button[data-wf-image-id]');if(!b)return;select(visibleList().findIndex(function(i){return i.id===b.dataset.wfImageId;}),true);});track.addEventListener('click',function(e){if(Date.now()<suppressUntil&&e.target.closest('.wf-gallery__slide')){e.preventDefault();e.stopPropagation();}});
 track.addEventListener('scroll',onScroll,{passive:true});track.addEventListener('keydown',onKey);media.addEventListener('error',onError,true);
 // Touch uses native overflow scrolling; only desktop mouse drag needs a pointer layer.
 track.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,scroll:track.scrollLeft,pointer:e.pointerId,mouse:e.pointerType==='mouse',moved:false};});
 track.addEventListener('pointermove',function(e){if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){drag.moved=true;suppressUntil=Date.now()+350;if(drag.mouse&&enabled()){if(track.setPointerCapture)track.setPointerCapture(drag.pointer);track.scrollLeft=drag.scroll-dx;e.preventDefault();}}});
 function endDrag(){if(drag&&drag.moved){suppressUntil=Date.now()+350;if(drag.mouse)select(Math.round(track.scrollLeft/Math.max(1,track.clientWidth)),true);}drag=null;}
 track.addEventListener('pointerup',endDrag);track.addEventListener('pointercancel',endDrag);track.addEventListener('dragstart',function(e){e.preventDefault();});
 if(global.ResizeObserver){observer=new ResizeObserver(function(){select(index,false);});observer.observe(track);}
 update();return {media:media,selectId:function(id){var n=visibleList().findIndex(function(i){return i.id===id;});if(n>=0)select(n,true);},selectOriginal:function(url){var n=visibleList().findIndex(function(i){return (i['original-url']||i.url)===url;});if(n>=0)select(n,true);},refresh:function(){select(index,false);},destroy:function(){dead=true;if(frame)global.cancelAnimationFrame(frame);if(observer)observer.disconnect();}};
}
function destroy(host){var old=mounted.get(host)||[];old.forEach(function(s){s.destroy();});mounted.delete(host);}
function mount(host,items){var old=mounted.get(host)||[],nodes=Array.from(host.querySelectorAll('.wf-gallery[data-wf-gallery]'));if(old.length&&old.length===nodes.length&&old.every(function(s){return nodes.indexOf(s.media)>=0;})){old.forEach(function(s){s.refresh();});return;}destroy(host);var root=host.querySelector('.wf-catalog,.wf-detail');if(!root)return;var byId=new Map((items||[]).map(function(i){return [String(i.id),i];})),states=[];host.querySelectorAll('.wf-product[data-wf-item-id],.wf-detail [data-wf-product][data-wf-item-id]').forEach(function(card){var item=byId.get(card.dataset.wfItemId),media=card.querySelector('.wf-gallery[data-wf-gallery]');if(!item||!media)return;var state=bind(media,item,root);if(state)states.push(state);});mounted.set(host,states);}
function detailItem(item){var list=(item.gallery||[]).slice(),seen=new Set(list.map(function(i){return i['original-url']||i.url;}));(item['variant-options']||[]).forEach(function(o){var url=o['original-url'];if(!url||seen.has(url))return;seen.add(url);list.push({id:'decor-'+o.id,url:o['image-url'],"original-url":url,alt:(item.name||'')+' — '+o.label});});return Object.assign({},item,{gallery:list,_detailGallery:true});}
global.ElastycCatalogGallery={create:create,detailItem:detailItem,selectId:function(host,id){(mounted.get(host)||[]).forEach(function(s){s.selectId(id);});},selectOriginal:function(host,url){(mounted.get(host)||[]).forEach(function(s){s.selectOriginal(url);});},mount:mount,destroy:destroy,refresh:function(host){(mounted.get(host)||[]).forEach(function(s){s.refresh();});}};
})(window);
