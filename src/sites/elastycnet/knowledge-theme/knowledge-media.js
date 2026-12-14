(function () {
  'use strict';
  var readers = Array.from(document.querySelectorAll('.wf-kb-reading'));
  if (!readers.length || document.querySelector('[data-es-kb-media-ready]')) return;
  var english = /^en(?:-|$)/i.test(document.documentElement.lang);
  var groups = __ELASTYC_KB_MEDIA_GROUPS__;
  var key = 'elastyc.kb.media.v1';
  var components = [], suppressClickUntil = 0, opener = null, active = null;
  var theme = document.documentElement.getAttribute('data-elastyc-kb-theme') || 'light';
  function readMode() {
    var saved = null;
    try { saved = localStorage.getItem(key); } catch (_) {}
    var value = saved === 'web' || saved === 'mobile' ? saved : new URL(window.location.href).searchParams.get('kb_device');
    return value === 'mobile' ? 'mobile' : 'web';
  }
  var mode = readMode();
  function node(tag, cls, text) {
    var element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text) element.textContent = text;
    return element;
  }
  function isKbLink(link) {
    try {
      if (link.getAttribute('href').charAt(0) === '#') return null;
      var url = new URL(link.href, window.location.href);
      var route = url.pathname === '/webfront-admin-preview.php' ? url.searchParams.get('wf_path') || '' : url.pathname;
      return url.origin === window.location.origin && /^\/(elastyc-ai\/baza-znanja|en\/elastyc-ai\/knowledge-base)(\/|$)/.test(route) ? url : null;
    } catch (_) { return null; }
  }
  function prepareLink(link) {
    var url = isKbLink(link);
    if (!url) return;
    url.searchParams.set('kb_device', mode);
    url.searchParams.set('kb_theme', theme);
    link.href = url.toString();
  }
  function updateLinks() { document.querySelectorAll('a[href]').forEach(prepareLink); }
  function writeUrl(remembered) {
    var url = new URL(window.location.href);
    url.searchParams.set('kb_device', mode);
    try { history.replaceState(history.state, '', url.toString()); }
    catch (_) {
      // Protected Candidate keeps its opaque sandbox. Carry choice using the
      // existing page URL when storage and history are intentionally unavailable.
      if (!remembered && url.toString() !== window.location.href) window.location.replace(url.toString());
    }
  }
  function choose(value) {
    if (value !== 'web' && value !== 'mobile') return;
    mode = value;
    var remembered = false;
    try { localStorage.setItem(key, value); remembered = localStorage.getItem(key) === value; } catch (_) {}
    renderAll();
    writeUrl(remembered);
  }
  function variant(component) {
    var device = component.group[mode] ? mode : component.group.web ? 'web' : 'mobile';
    var versions = component.group[device];
    var actualTheme = versions[theme] ? theme : versions.dark ? 'dark' : 'light';
    return {asset:versions[actualTheme], device:device, theme:actualTheme, alt:component.alts[device] || ''};
  }
  function magnifier() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
    var circle = document.createElementNS(svg.namespaceURI,'circle');
    circle.setAttribute('cx','10'); circle.setAttribute('cy','10'); circle.setAttribute('r','6.5');
    var path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','m15 15 6 6M10 7v6M7 10h6');
    svg.append(circle,path); return svg;
  }
  function render(component) {
    var current = variant(component);
    component.current = current;
    component.buttons.forEach(function (entry) { entry.button.setAttribute('aria-pressed',String(entry.device === mode)); });
    var image = component.image;
    if (image.getAttribute('src') !== current.asset.preview) image.src = current.asset.preview;
    image.alt = current.alt;
    if (current.asset.width) image.width = current.asset.width;
    if (current.asset.height) image.height = current.asset.height;
    component.open.setAttribute('aria-label',(english ? 'Enlarge full screen: ' : 'Uvećaj preko celog ekrana: ') + current.alt);
    var fallback = current.theme !== theme;
    component.caption.textContent = current.alt + (fallback ? (english ? ' · Screenshot available in dark theme only.' : ' · Snimak je dostupan samo u tamnoj temi.') : '');
    component.status.textContent = english ? (mode === 'mobile' ? 'Mobile view selected' : 'Web view selected') : (mode === 'mobile' ? 'Izabran mobilni prikaz' : 'Izabran web prikaz');
  }
  function renderAll() {
    components.forEach(render); updateLinks();
    if (dialog.open && active) loadOriginal();
  }
  function bindSwipe(stage) {
    var start = null, pointers = new Set();
    stage.addEventListener('pointerdown',function (event) {
      if (event.pointerType === 'mouse') return;
      pointers.add(event.pointerId);
      if (pointers.size !== 1) { start = null; return; }
      start = {id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
    });
    stage.addEventListener('pointerup',function (event) {
      pointers.delete(event.pointerId);
      if (!start || start.id !== event.pointerId) return;
      var dx = event.clientX-start.x, dy = event.clientY-start.y, elapsed = performance.now()-start.time;
      start = null;
      if (elapsed < 1000 && Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.4) {
        suppressClickUntil = performance.now()+450;
        choose(dx < 0 ? 'mobile' : 'web');
      }
    });
    stage.addEventListener('pointercancel',function (event) { pointers.delete(event.pointerId);start=null; });
    stage.addEventListener('keydown',function (event) {
      if (event.key==='ArrowLeft'||event.key==='ArrowRight') { event.preventDefault();choose(event.key==='ArrowRight'?'mobile':'web'); }
    });
  }
  function createComponent(group, originals) {
    var figure = node('figure','es-kb-media');
    figure.setAttribute('data-es-kb-media',group.id);
    var controls = node('div','es-kb-media__devices');
    controls.setAttribute('role','group'); controls.setAttribute('aria-label',english?'Screenshot view':'Prikaz snimka');
    var buttons = [];
    if (group.web && group.mobile) ['web','mobile'].forEach(function (device) {
      var button = node('button','',device==='web'?'Web':english?'Mobile':'Mobilni');
      button.type='button'; button.setAttribute('data-es-kb-device',device);
      button.addEventListener('click',function () { choose(device); });
      controls.append(button);buttons.push({button:button,device:device});
    });
    var stage = node('div','es-kb-media__stage');stage.tabIndex=0;
    stage.setAttribute('aria-label',english?'Screenshot; left and right arrows select view':'Snimak; strelice levo i desno biraju prikaz');
    var open = node('button','es-kb-media__open');open.type='button';
    var image = node('img');image.loading='lazy';image.decoding='async';
    var cue = node('span','es-kb-media__zoom');cue.setAttribute('aria-hidden','true');
    cue.append(magnifier(),node('span','',english?'Enlarge':'Uvećaj'));
    open.append(image,cue);stage.append(open);
    var caption=node('figcaption','es-kb-media__caption');
    var status=node('span','es-kb-media__sr');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    if (buttons.length) figure.append(controls);
    figure.append(stage,caption,status);
    var component={group:group,figure:figure,buttons:buttons,image:image,open:open,caption:caption,status:status,alts:{}};
    originals.forEach(function (entry) { component.alts[entry.device]=entry.img.alt; });
    open.addEventListener('click',function (event) {
      if (performance.now()<suppressClickUntil) { event.preventDefault();return; }
      openViewer(component,open);
    });
    bindSwipe(stage); components.push(component); return figure;
  }
  function holder(img) {
    var parent=img.parentElement;
    return parent.tagName==='P' && parent.children.length===1 && parent.textContent.trim()==='' ? parent : img;
  }
  readers.forEach(function (reader) {
    var article=reader.querySelector('.wf-kb-reading__article'); if(!article)return;
    var singleViews = new Map();
    groups.forEach(function (group) {
      if (!group.mobile) {
        Object.values(group.web).forEach(function (asset) { singleViews.set(asset.original,group); });
        return;
      }
      function find(device) {
        var urls=Object.keys(group[device]).map(function (name) { return group[device][name].original; });
        return Array.from(article.querySelectorAll('img')).find(function (img) { return urls.indexOf(img.src)!==-1; });
      }
      var web=find('web'), mobile=find('mobile');
      // Only verified adjacent W/M assets form a scenario. Preserve all prose,
      // unrelated images and separately documented business states.
      while(web && mobile) {
        var first=holder(web), second=holder(mobile);
        if(first.nextElementSibling!==second) break;
        var figure=createComponent(group,[{device:'web',img:web},{device:'mobile',img:mobile}]);
        first.parentNode.insertBefore(figure,first);first.remove();second.remove();
        web=find('web');mobile=find('mobile');
      }
    });
    // Existing unpaired Markdown images still get the same full-screen viewer;
    // no device/theme counterpart is inferred from a filename or alt text.
    Array.from(article.querySelectorAll('img')).filter(function (img) { return !img.closest('.es-kb-media'); }).forEach(function (img,index) {
      var group=singleViews.get(img.src) || {id:'single-'+index,web:{light:{original:img.src,preview:img.src,width:img.naturalWidth,height:img.naturalHeight},dark:{original:img.src,preview:img.src,width:img.naturalWidth,height:img.naturalHeight}}};
      var figure=createComponent(group,[{device:'web',img:img}]);var target=holder(img);target.replaceWith(figure);
    });
  });
  document.documentElement.setAttribute('data-es-kb-media-ready','');
  var dialog=node('dialog','es-kb-viewer');dialog.id='es-kb-viewer';dialog.setAttribute('aria-labelledby','es-kb-viewer-title');
  var header=node('div','es-kb-viewer__head'), title=node('strong');title.id='es-kb-viewer-title';
  var actions=node('div','es-kb-viewer__actions');
  function action(label,aria,handler) { var button=node('button','',label);button.type='button';if(aria)button.setAttribute('aria-label',aria);button.addEventListener('click',handler);actions.append(button);return button; }
  action(english?'Fit':'Uklopi','',fit);action('100%','',function () { setZoom(1); });
  action('−',english?'Zoom out':'Umanji',function () { setZoom(zoom/1.25); });
  var percent=node('span','es-kb-viewer__percent');percent.setAttribute('aria-live','polite');actions.append(percent);
  action('+',english?'Zoom in':'Uvećaj',function () { setZoom(zoom*1.25); });
  var close=action('✕',english?'Close image':'Zatvori sliku',function () { dialog.close(); });
  header.append(title,actions);
  var viewport=node('div','es-kb-viewer__viewport'), original=node('img');original.draggable=false;viewport.append(original);
  var note=node('div','es-kb-viewer__note',english?'Pinch to zoom · drag to pan · Esc to close':'Dva prsta za zum · prevucite za pomeranje · Esc za zatvaranje');
  dialog.append(header,viewport,note);document.body.append(dialog);
  var zoom=1,offset={x:0,y:0},dimensions={width:1,height:1},pointers=new Map(),gesture=null,oldOverflow='';
  function loadOriginal() {
    var current=variant(active);dimensions={width:current.asset.width||1,height:current.asset.height||1};
    original.alt=current.alt;title.textContent=current.alt;
    original.onload=function () { dimensions={width:original.naturalWidth,height:original.naturalHeight};fit(); };
    original.src=current.asset.original;
  }
  function openViewer(component,button) {
    active=component;opener=button;resetPointers();oldOverflow=document.body.style.overflow;
    dialog.showModal();document.body.style.overflow='hidden';loadOriginal();close.focus();
  }
  function minZoom(){return Math.min(1,Math.max(1,viewport.clientWidth-32)/dimensions.width,Math.max(1,viewport.clientHeight-32)/dimensions.height);}
  function paint(){
    var width=dimensions.width*zoom,height=dimensions.height*zoom;
    offset.x=width<=viewport.clientWidth?(viewport.clientWidth-width)/2:Math.min(0,Math.max(viewport.clientWidth-width,offset.x));
    offset.y=height<=viewport.clientHeight?(viewport.clientHeight-height)/2:Math.min(0,Math.max(viewport.clientHeight-height,offset.y));
    original.style.width=dimensions.width+'px';original.style.height=dimensions.height+'px';
    original.style.transform='translate('+offset.x+'px,'+offset.y+'px) scale('+zoom+')';percent.textContent=Math.round(zoom*100)+'%';
  }
  function setZoom(value,anchor){anchor=anchor||{x:viewport.clientWidth/2,y:viewport.clientHeight/2};var next=Math.min(3,Math.max(minZoom(),value)),ratio=next/zoom;offset={x:anchor.x-(anchor.x-offset.x)*ratio,y:anchor.y-(anchor.y-offset.y)*ratio};zoom=next;paint();}
  function fit(){zoom=minZoom();offset={x:0,y:0};paint();}
  function point(event){var rect=viewport.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top};}
  function resetPointers(){pointers.clear();gesture=null;viewport.classList.remove('is-dragging');}
  function rebase(){var p=Array.from(pointers.values());if(p.length>=2){var mid={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};gesture={kind:'pinch',distance:Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),zoom:zoom,anchor:{x:(mid.x-offset.x)/zoom,y:(mid.y-offset.y)/zoom}};}else if(p.length===1){gesture={kind:'pan',point:p[0],offset:{x:offset.x,y:offset.y}};}else{gesture=null;viewport.classList.remove('is-dragging');}}
  viewport.addEventListener('pointerdown',function(event){if(event.pointerType==='mouse'&&event.button!==0)return;event.preventDefault();pointers.set(event.pointerId,point(event));viewport.setPointerCapture(event.pointerId);viewport.classList.add('is-dragging');rebase();});
  viewport.addEventListener('pointermove',function(event){if(!pointers.has(event.pointerId))return;event.preventDefault();pointers.set(event.pointerId,point(event));var p=Array.from(pointers.values());if(p.length>=2&&gesture&&gesture.kind==='pinch'){var mid={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2},dist=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);zoom=Math.min(3,Math.max(minZoom(),gesture.zoom*dist/gesture.distance));offset={x:mid.x-gesture.anchor.x*zoom,y:mid.y-gesture.anchor.y*zoom};paint();}else if(p.length===1&&gesture&&gesture.kind==='pan'){offset={x:gesture.offset.x+p[0].x-gesture.point.x,y:gesture.offset.y+p[0].y-gesture.point.y};paint();}});
  function release(event){pointers.delete(event.pointerId);if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);rebase();}
  viewport.addEventListener('pointerup',release);viewport.addEventListener('pointercancel',release);viewport.addEventListener('lostpointercapture',function(event){if(pointers.delete(event.pointerId))rebase();});
  viewport.addEventListener('wheel',function(event){event.preventDefault();setZoom(zoom*Math.exp(-event.deltaY*.002),point(event));},{passive:false});
  dialog.addEventListener('keydown',function(event){if(['+','=','-'].indexOf(event.key)!==-1){event.preventDefault();setZoom(event.key==='-'?zoom/1.25:zoom*1.25);}});
  dialog.addEventListener('close',function(){document.body.style.overflow=oldOverflow;resetPointers();if(opener&&opener.isConnected)opener.focus();active=null;});
  window.addEventListener('resize',function(){if(dialog.open){resetPointers();fit();}});
  window.addEventListener('storage',function(event){if(event.key===key||event.key===null){mode=readMode();renderAll();}});
  window.addEventListener('pageshow',function(){var remembered=readMode();if(remembered!==mode){mode=remembered;renderAll();}});
  document.addEventListener('es-kb-theme-change',function(event){theme=event.detail.theme;renderAll();});
  function clickedLink(event){var link=event.target.closest&&event.target.closest('a[href]');if(link)prepareLink(link);}
  document.addEventListener('click',clickedLink,true);document.addEventListener('auxclick',clickedLink,true);
  renderAll();
})();
