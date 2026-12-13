(function(){
  'use strict';
  document.querySelectorAll('.wf-instance[data-wf-component="product-list"]').forEach(function(host){
    var root=host.querySelector('.wf-catalog');
    var heading=root&&root.querySelector('.wf-catalog__header');
    var title=heading&&heading.querySelector('[data-wf-catalog-title]');
    var toggle=heading&&heading.querySelector('[data-wf-filters-toggle]');
    if(!root||!heading||!title||!toggle||host.hasAttribute('data-wf-mobile-filter-bar-ready'))return;
    host.setAttribute('data-wf-mobile-filter-bar-ready','true');

    var bar=document.createElement('div');
    bar.className='wf-catalog__mobile-filter-bar';
    bar.setAttribute('role','region');
    bar.setAttribute('aria-label','Kategorija i filteri');
    bar.hidden=true;
    var label=document.createElement('span');
    label.className='wf-catalog__mobile-filter-title';
    bar.appendChild(label);
    root.appendChild(bar);
    var placeholder=document.createElement('span');
    placeholder.className='wf-catalog__filter-toggle-placeholder';
    placeholder.setAttribute('aria-hidden','true');
    placeholder.hidden=true;
    toggle.before(placeholder);
    var frame=0,compact=false;
    var siteHeader=document.querySelector('header[data-wf-header],.wf-managed-header,body>header');

    function headerOffset(){
      if(!siteHeader)return 0;
      var position=window.getComputedStyle(siteHeader).position;
      var box=siteHeader.getBoundingClientRect();
      return (position==='fixed'||position==='sticky')&&box.top<=0&&box.bottom>0
        ?Math.min(box.bottom,window.innerHeight/2):0;
    }
    function place(active){
      if(active===compact)return;
      if(active){
        var size=toggle.getBoundingClientRect();
        placeholder.style.width=size.width+'px';
        placeholder.style.height=size.height+'px';
        placeholder.hidden=false;
        bar.hidden=false;
        // Move the real control: drawer handlers, filter count and focus return
        // continue to belong to the existing catalog controller.
        bar.appendChild(toggle);
      }else{
        placeholder.after(toggle);
        placeholder.hidden=true;
        bar.hidden=true;
      }
      compact=active;
    }
    function update(){
      frame=0;
      if(!root.isConnected)return;
      var text=title.textContent.trim();
      if(label.textContent!==text){label.textContent=text;label.title=text;}
      // Body scroll locking changes viewport coordinates while the modal is
      // open. Keep its trigger in place until the controller restores scroll.
      if(root.dataset.filtersOpen==='true')return;
      var top=headerOffset(),box=root.getBoundingClientRect();
      bar.style.setProperty('--wf-catalog-filter-bar-top',top+'px');
      var active=window.innerWidth<=960&&(root.dataset.layout||'grid')==='grid'
        &&root.dataset.displayMode!=='selection'&&!root.hidden&&text
        &&box.width>0&&box.bottom>top+(bar.offsetHeight||60)
        &&heading.getBoundingClientRect().bottom<=top;
      place(!!active);
    }
    function schedule(){if(!frame)frame=window.requestAnimationFrame(update);}
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    window.addEventListener('pageshow',schedule);
    if(window.MutationObserver){
      new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['data-layout','data-display-mode','data-filters-open','hidden']});
      new MutationObserver(schedule).observe(title,{childList:true,subtree:true,characterData:true});
    }
    if(window.ResizeObserver){
      var observer=new ResizeObserver(schedule);
      observer.observe(heading);
      observer.observe(root);
      if(siteHeader)observer.observe(siteHeader);
    }
    update();
  });
})();
