(function(){
  'use strict';
  if(!document.querySelector('.wf-kb-reading'))return;
  var root=document.documentElement;
  function apply(){var theme=root.getAttribute('data-wf-theme');if(theme!=='light'&&theme!=='dark')return;root.setAttribute('data-elastyc-kb-theme',theme);document.dispatchEvent(new CustomEvent('es-kb-theme-change',{detail:{theme:theme}}));}
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['data-wf-theme']});apply();
})();
