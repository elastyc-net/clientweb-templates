(function(){
  'use strict';
  var source=document.querySelector('[data-es-site-theme-source]');
  if(!source)return;
  var control=source.querySelector('[data-wf-theme-menu-control]');
  var mobile=document.querySelector('.wf-site-header .es-nav-account');
  var media=window.matchMedia('(max-width:980px)');
  var english=/^en(?:-|$)/i.test(document.documentElement.lang);
  var select=control.querySelector('select');
  control.querySelector('span').textContent=english?'Theme':'Tema';
  select.setAttribute('aria-label',english?'Site theme':'Tema sajta');
  ['system','light','dark'].forEach(function(value,index){select.options[index].textContent=english?['System','Light','Dark'][index]:['Po uređaju','Svetla','Tamna'][index];});
  function place(){var target=media.matches&&mobile?mobile:source;if(control.parentElement!==target)target.appendChild(control);source.hidden=target!==source;}
  place();if(media.addEventListener)media.addEventListener('change',place);else media.addListener(place);
  var pairedLogos=Array.from(document.querySelectorAll('[data-es-theme-logo]'));
  var logos=Array.from(document.querySelectorAll('.wf-site-header .es-brand img')).filter(function(img){return /\/common\/Elastyc\/Forms\/Main\/assets\/elastyc-logo-(light|dark)\.svg$/.test(img.src);});
  function apply(){var theme=document.documentElement.getAttribute('data-wf-theme');if(theme!=='light'&&theme!=='dark')return;pairedLogos.forEach(function(img){var next=img.getAttribute('data-es-logo-'+theme);if(next&&img.getAttribute('src')!==next)img.setAttribute('src',next);});logos.forEach(function(img){var next=img.src.replace(/elastyc-logo-(light|dark)\.svg$/,'elastyc-logo-'+theme+'.svg');if(img.src!==next)img.src=next;});}
  new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-theme']});apply();
})();
